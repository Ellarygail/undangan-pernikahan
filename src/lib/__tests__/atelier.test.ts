import { createEvents } from "ics";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { LocalJsonRepository } from "../db/local-repo";
import { buildRsvpWhatsappUrl } from "../format";
import { resolveActiveRundownId, resolveEventPhase } from "../phase";
import { getManualCheckinCode, hashDeviceToken, safeEqual } from "../security";

const tempDirs: string[] = [];

function createTempRepo(): LocalJsonRepository {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "atelier-test-"));
  tempDirs.push(dir);
  return new LocalJsonRepository(path.join(dir, "store.json"));
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("Atelier Invite Core Requirements", () => {
  it("FR-01: binds first device hash, rejects mismatch, and resets via admin", async () => {
    const repo = createTempRepo();
    const ctx = await repo.getInviteContextByToken("nadia-vip-01");
    expect(ctx).not.toBeNull();
    expect(ctx!.guest.device_hash).toBeNull();

    const hashA = hashDeviceToken("device-token-A", "iPhone Safari");
    const hashB = hashDeviceToken("device-token-B", "Android Chrome");

    await repo.bindDeviceHash(ctx!.guest.id, hashA);
    const afterLock = await repo.getInviteContextByToken("nadia-vip-01");
    expect(afterLock!.guest.device_hash).toBe(hashA);
    expect(safeEqual(afterLock!.guest.device_hash!, hashA)).toBe(true);
    expect(safeEqual(afterLock!.guest.device_hash!, hashB)).toBe(false);

    // Second bind attempt does not overwrite the existing lock
    await repo.bindDeviceHash(ctx!.guest.id, hashB);
    const stillLocked = await repo.getInviteContextByToken("nadia-vip-01");
    expect(stillLocked!.guest.device_hash).toBe(hashA);

    // Admin reset clears lock
    await repo.resetDeviceLock(ctx!.guest.id);
    const afterReset = await repo.getInviteContextByToken("nadia-vip-01");
    expect(afterReset!.guest.device_hash).toBeNull();
  });

  it("FR-02 & FR-05: filters sessions per guest, caps RSVP pax at max_pax, saves song request, builds WA url", async () => {
    const repo = createTempRepo();
    const resOnly = await repo.getInviteContextByToken("nadia-res-02");
    expect(resOnly!.sessions.map((s) => s.name)).toEqual(["Resepsi"]);

    const vip = await repo.getInviteContextByToken("nadia-vip-01");
    expect(vip!.sessions.map((s) => s.name)).toEqual(["Akad Nikah", "Resepsi"]);

    // Attempting to RSVP above max_pax gets clamped to max_pax at repository layer
    const { guest, songRequest } = await repo.updateRsvp(vip!.guest.id, {
      status: "ATTENDING",
      pax: 99,
      message: "Selamat berbahagia!",
      songTitle: "Akad",
      artistName: "Payung Teduh",
    });

    expect(guest.rsvp_status).toBe("ATTENDING");
    expect(guest.rsvp_pax).toBe(vip!.guest.max_pax);
    expect(songRequest?.song_title).toBe("Akad");

    const waUrl = buildRsvpWhatsappUrl({
      whatsappNumber: vip!.event.whatsapp_rsvp_number,
      coupleNames: vip!.event.couple_names,
      guestName: guest.full_name,
      salutation: guest.salutation,
      status: guest.rsvp_status,
      pax: guest.rsvp_pax,
      sessions: vip!.sessions.map((s) => s.name),
      message: guest.rsvp_message,
      songTitle: songRequest?.song_title,
      artistName: songRequest?.artist_name,
    });

    expect(waUrl).toContain("https://wa.me/6281234567890?text=");
    expect(decodeURIComponent(waUrl)).toContain("Hendra Wijaya");
    expect(decodeURIComponent(waUrl)).toContain("Akad - Payung Teduh");
  });

  it("FR-04: resolves PRE_EVENT, LIVE_EVENT, POST_EVENT automatically and honors manual override", async () => {
    const repo = createTempRepo();
    const ctx = await repo.getInviteContextByToken("nadia-vip-01");
    const { event, sessions, rundown } = ctx!;

    const pre = resolveEventPhase(event, sessions, new Date("2027-02-10T00:00:00Z"));
    expect(pre).toBe("PRE_EVENT");

    const live = resolveEventPhase(event, sessions, new Date("2027-02-14T01:30:00Z"));
    expect(live).toBe("LIVE_EVENT");
    const activeId = resolveActiveRundownId(rundown, live, new Date("2027-02-14T01:30:00Z"));
    expect(activeId).toBe("33333333-3333-4333-8333-333333333302"); // Prosesi Akad Nikah

    const post = resolveEventPhase(event, sessions, new Date("2027-02-15T12:00:00Z"));
    expect(post).toBe("POST_EVENT");

    const overridden = resolveEventPhase(
      { ...event, phase_override: "LIVE_EVENT" },
      sessions,
      new Date("2026-12-01T00:00:00Z")
    );
    expect(overridden).toBe("LIVE_EVENT");
  });

  it("FR-08: prevents double check-in under concurrent requests (atomic lock)", async () => {
    const repo = createTempRepo();
    const ctx = await repo.getInviteContextByToken("nadia-frd-06");
    expect(ctx!.guest.is_checked_in).toBe(false);

    const [first, second] = await Promise.all([
      repo.atomicCheckin({ guestId: ctx!.guest.id, pax: 2, method: "QR_SELF_SCAN" }),
      repo.atomicCheckin({ guestId: ctx!.guest.id, pax: 2, method: "QR_SELF_SCAN" }),
    ]);

    const okCount = [first, second].filter((r) => r.ok).length;
    const rejected = [first, second].find((r) => !r.ok);

    expect(okCount).toBe(1);
    expect(rejected?.reason).toBe("ALREADY_CHECKED_IN");
  });

  it("FR-06: produces valid RFC-5545 .ics calendar payload containing only guest sessions", async () => {
    const repo = createTempRepo();
    const ctx = await repo.getInviteContextByToken("nadia-res-02");
    const { error, value } = createEvents(
      ctx!.sessions.map((s) => {
        const start = new Date(s.start_time);
        const end = new Date(s.end_time);
        return {
          title: s.name,
          start: [
            start.getUTCFullYear(),
            start.getUTCMonth() + 1,
            start.getUTCDate(),
            start.getUTCHours(),
            start.getUTCMinutes(),
          ],
          startInputType: "utc",
          end: [
            end.getUTCFullYear(),
            end.getUTCMonth() + 1,
            end.getUTCDate(),
            end.getUTCHours(),
            end.getUTCMinutes(),
          ],
          endInputType: "utc",
          location: ctx!.event.venue_name,
        };
      })
    );

    expect(error).toBeFalsy();
    expect(value).toContain("BEGIN:VCALENDAR");
    expect(value).toContain("SUMMARY:Resepsi");
    expect(value).not.toContain("SUMMARY:Akad Nikah");
  });

  it("Admin backup code & rundown override: populates manual_code and updates rundown items", async () => {
    const repo = createTempRepo();
    const snapshot = await repo.getAdminSnapshot();
    const vip = snapshot.guests.find((g) => g.invite_token === "nadia-vip-01");
    expect(vip).toBeDefined();
    expect(vip!.manual_code).toBe(getManualCheckinCode("nadia-vip-01"));
    expect(vip!.manual_code).toHaveLength(6);

    const target = snapshot.rundown[1];
    const updated = await repo.updateRundownItem(target.id, {
      title: "Prosesi Akad Nikah (diundur 15 menit)",
      start_time: "2027-02-14T01:15:00.000Z",
      end_time: "2027-02-14T02:30:00.000Z",
      notes: "Mohon menunggu di beranda utama.",
    });

    expect(updated?.title).toBe("Prosesi Akad Nikah (diundur 15 menit)");
    expect(updated?.start_time).toBe("2027-02-14T01:15:00.000Z");
    expect(updated?.notes).toBe("Mohon menunggu di beranda utama.");
  });

  it("FR-12: updates guest quota/sessions and deletes guest cleanly", async () => {
    const repo = createTempRepo();
    const snapshot = await repo.getAdminSnapshot();
    const resepsiOnlySession = snapshot.sessions.find((s) => s.name === "Resepsi")!;

    const created = await repo.createGuest(snapshot.event.id, {
      full_name: "Sinta Maharani",
      salutation: "Ibu",
      phone_number: "6281199988877",
      group_label: "Sahabat",
      max_pax: 4,
      session_ids: snapshot.sessions.map((s) => s.id),
    });

    const updated = await repo.updateGuest(created.id, {
      full_name: "Sinta Maharani Putri",
      max_pax: 2,
      session_ids: [resepsiOnlySession.id],
    });
    expect(updated?.full_name).toBe("Sinta Maharani Putri");
    expect(updated?.max_pax).toBe(2);
    expect(updated?.sessions.map((s) => s.name)).toEqual(["Resepsi"]);

    const deleted = await repo.deleteGuest(created.id);
    expect(deleted).toBe(true);
    expect(await repo.getGuestById(created.id)).toBeNull();
  });
});
