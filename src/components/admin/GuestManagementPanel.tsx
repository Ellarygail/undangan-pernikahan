"use client";

import { Check, Copy, Pencil, Plus, Send, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { buildGuestInviteWhatsappUrl, formatGuestGreeting } from "@/lib/format";
import type { AdminDashboardSnapshot, AdminRole, GuestWithSessions } from "@/lib/types";

interface GuestManagementPanelProps {
  snapshot: AdminDashboardSnapshot;
  role: AdminRole;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

interface ParsedImportRow {
  full_name: string;
  salutation: string;
  phone_number: string | null;
  group_label: string | null;
  max_pax: number;
  session_names: string;
}

export function GuestManagementPanel({
  snapshot,
  role,
  onRefresh,
  onNotify,
}: GuestManagementPanelProps) {
  const [fullName, setFullName] = useState("");
  const [salutation, setSalutation] = useState("Bapak/Ibu");
  const [phone, setPhone] = useState("");
  const [groupLabel, setGroupLabel] = useState("");
  const [maxPax, setMaxPax] = useState(2);
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>(
    snapshot.sessions.map((s) => s.id)
  );
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  // Inline edit state (HOST only)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSalutation, setEditSalutation] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editGroup, setEditGroup] = useState("");
  const [editMaxPax, setEditMaxPax] = useState(2);
  const [editSessionIds, setEditSessionIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isHost = role === "HOST";
  const baseOrigin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  function toggleSession(id: string) {
    setSelectedSessionIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  }

  function toggleEditSession(id: string) {
    setEditSessionIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  }

  function startEdit(guest: GuestWithSessions) {
    setEditingId(guest.id);
    setEditName(guest.full_name);
    setEditSalutation(guest.salutation);
    setEditPhone(guest.phone_number ?? "");
    setEditGroup(guest.group_label ?? "");
    setEditMaxPax(guest.max_pax);
    setEditSessionIds(guest.session_ids);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function saveEdit(guestId: string) {
    const cleanName = editName.trim();
    if (cleanName.length < 2) {
      onNotify("Nama lengkap minimal 2 karakter.");
      return;
    }
    setBusyId(guestId);
    try {
      const res = await fetch(`/api/admin/guests/${guestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: cleanName,
          salutation: editSalutation.trim() || "Bapak/Ibu/Saudara/i",
          phone_number: editPhone.trim() || null,
          group_label: editGroup.trim() || null,
          max_pax: editMaxPax,
          session_ids: editSessionIds,
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        onNotify(data.message ?? "Gagal memperbarui data tamu.");
        return;
      }
      setEditingId(null);
      onNotify(`Data tamu "${cleanName}" diperbarui.`);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(guest: GuestWithSessions) {
    const confirmed = window.confirm(
      `Hapus undangan atas nama "${formatGuestGreeting(guest.salutation, guest.full_name)}"? Tindakan ini juga menghapus riwayat RSVP dan check-in tamu tersebut.`
    );
    if (!confirmed) return;

    setBusyId(guest.id);
    try {
      const res = await fetch(`/api/admin/guests/${guest.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        onNotify(data.message ?? "Gagal menghapus tamu.");
        return;
      }
      onNotify(`Tamu "${guest.full_name}" telah dihapus.`);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddGuest(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/guests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          salutation,
          phone_number: phone || null,
          group_label: groupLabel || null,
          max_pax: maxPax,
          session_ids: selectedSessionIds,
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        onNotify(data.message ?? "Gagal menambahkan tamu.");
        return;
      }
      setFullName("");
      setPhone("");
      setGroupLabel("");
      onNotify("Tamu baru ditambahkan beserta tautan pribadinya.");
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  function normalizeCols(cols: unknown[]): ParsedImportRow {
    const str = (v: unknown) => String(v ?? "").trim().replace(/^"|"$/g, "");
    return {
      full_name: str(cols[0]),
      salutation: str(cols[1]) || "Bapak/Ibu",
      phone_number: str(cols[2]) || null,
      group_label: str(cols[3]) || null,
      max_pax: Math.max(1, Math.min(20, Number(str(cols[4])) || 2)),
      session_names: str(cols[5]),
    };
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      let rows: ParsedImportRow[] = [];
      const isXlsx = file.name.toLowerCase().endsWith(".xlsx");

      if (isXlsx) {
        const { readSheet } = await import("read-excel-file/browser");
        const sheetRows = await readSheet(file);
        rows = sheetRows
          .slice(1) // skip header row
          .map((cols) => normalizeCols(cols))
          .filter((r) => r.full_name.length >= 2);
      } else {
        const text = await file.text();
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        rows = lines
          .slice(1) // skip header row
          .map((line) => normalizeCols(line.split(",")))
          .filter((r) => r.full_name.length >= 2);
      }

      if (rows.length === 0) {
        onNotify("Tidak ada baris valid ditemukan di berkas CSV/Excel.");
        return;
      }

      const res = await fetch("/api/admin/guests/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const result = (await res.json()) as {
        createdCount?: number;
        skipped?: number;
        message?: string;
      };
      if (!res.ok) {
        onNotify(result.message ?? "Impor gagal.");
        return;
      }
      onNotify(
        `Impor ${isXlsx ? "Excel" : "CSV"} selesai: ${result.createdCount ?? 0} tamu ditambahkan, ${result.skipped ?? 0} dilewati.`
      );
      await onRefresh();
    } catch {
      onNotify("Berkas tidak dapat dibaca. Gunakan format .csv atau .xlsx yang valid.");
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  }

  async function copyLink(guestId: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(guestId);
      onNotify("Pesan undangan WhatsApp tersalin ke papan klip.");
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onNotify("Tidak dapat menyalin tautan secara otomatis.");
    }
  }

  function downloadSampleCsv() {
    const csv = [
      "full_name,salutation,phone_number,group_label,max_pax,session_names",
      "Dewi Anggraini,Ibu,6281299988877,Tamu VIP,2,Akad|Resepsi",
      "Reza Pratama,Bapak,6281377766655,Rekan Kerja,2,Resepsi",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "contoh-tamu-atelier.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-hairline pb-4">
        <h1 className="font-serif text-3xl font-medium text-ink">
          Kelola tamu dan link WhatsApp
        </h1>
        <p className="mt-1 text-sm text-stone">
          Atur sesi, batas kuota, impor daftar CSV/Excel, serta bagikan tautan personal ke WhatsApp tamu.
        </p>
      </div>

      {isHost ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleAddGuest}
            className="space-y-4 rounded-lg border border-hairline bg-paper p-5 lg:col-span-2"
          >
            <h2 className="text-base font-medium text-ink">Tambah tamu baru</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="guest-name" className="block text-xs text-stone">
                  Nama lengkap
                </label>
                <input
                  id="guest-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Nadia Saraswati"
                  className="mt-1 min-h-[42px] w-full rounded-md border border-hairline bg-paper px-3 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="guest-salutation" className="block text-xs text-stone">
                  Sapaan
                </label>
                <input
                  id="guest-salutation"
                  value={salutation}
                  onChange={(e) => setSalutation(e.target.value)}
                  placeholder="Bapak/Ibu"
                  className="mt-1 min-h-[42px] w-full rounded-md border border-hairline bg-paper px-3 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="guest-phone" className="block text-xs text-stone">
                  Nomor WhatsApp
                </label>
                <input
                  id="guest-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="62812..."
                  className="mt-1 min-h-[42px] w-full rounded-md border border-hairline bg-paper px-3 text-sm text-ink tabular-nums focus:border-gold focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="guest-group" className="block text-xs text-stone">
                    Kelompok
                  </label>
                  <input
                    id="guest-group"
                    value={groupLabel}
                    onChange={(e) => setGroupLabel(e.target.value)}
                    placeholder="VIP / Sahabat"
                    className="mt-1 min-h-[42px] w-full rounded-md border border-hairline bg-paper px-3 text-sm text-ink focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="guest-pax" className="block text-xs text-stone">
                    Kuota orang
                  </label>
                  <input
                    id="guest-pax"
                    type="number"
                    min={1}
                    max={20}
                    value={maxPax}
                    onChange={(e) => setMaxPax(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 min-h-[42px] w-full rounded-md border border-hairline bg-paper px-3 text-sm text-ink tabular-nums focus:border-gold focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs text-stone">Sesi yang diizinkan</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {snapshot.sessions.map((s) => {
                  const checked = selectedSessionIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleSession(s.id)}
                      className={`min-h-[38px] rounded-md border px-3 text-xs font-medium cursor-pointer ${
                        checked
                          ? "border-ink bg-ink text-paper"
                          : "border-hairline bg-paper text-stone hover:bg-ivory"
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-ink px-4 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{saving ? "Menyimpan..." : "Simpan tamu"}</span>
            </button>
          </form>

          <div className="flex flex-col justify-between rounded-lg border border-hairline bg-ivory p-5">
            <div>
              <h2 className="text-base font-medium text-ink">Impor CSV / Excel</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-stone">
                Mendukung berkas <span className="font-mono">.csv</span> dan{" "}
                <span className="font-mono">.xlsx</span> dengan urutan kolom: nama, sapaan, telepon,
                grup, kuota, dan sesi (contoh: <span className="font-mono">Akad|Resepsi</span>).
              </p>
              <label className="mt-4 inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-ivory/60">
                <Upload className="h-4 w-4" />
                <span>{importing ? "Mengimpor..." : "Pilih berkas CSV / XLSX"}</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={downloadSampleCsv}
              className="mt-4 min-h-[38px] text-left text-xs font-medium text-gold underline underline-offset-4 hover:text-ink cursor-pointer"
            >
              Unduh contoh format CSV
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-hairline bg-ivory px-4 py-3 text-sm text-stone">
          Anda masuk sebagai Panitia / WO. Anda dapat menyalin dan mengirim tautan undangan, namun
          penambahan, perubahan, dan penghapusan tamu hanya dapat dilakukan oleh Mempelai (Host).
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-hairline bg-paper">
        <table className="w-full min-w-[740px] text-left text-sm">
          <thead className="border-b border-hairline bg-ivory text-xs font-medium text-stone">
            <tr>
              <th className="px-4 py-3">Tamu</th>
              <th className="px-4 py-3">Sesi &amp; Kuota</th>
              <th className="px-4 py-3">Tautan pribadi</th>
              <th className="px-4 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {snapshot.guests.map((guest) => {
              const isEditing = editingId === guest.id;
              if (isEditing) {
                return (
                  <tr key={guest.id} className="bg-ivory/50">
                    <td className="px-4 py-3.5 align-top">
                      <div className="space-y-2">
                        <input
                          type="text"
                          aria-label="Ubah sapaan"
                          value={editSalutation}
                          onChange={(e) => setEditSalutation(e.target.value)}
                          placeholder="Sapaan"
                          className="min-h-[36px] w-full rounded-md border border-hairline bg-paper px-2.5 text-xs text-ink focus:border-gold focus:outline-none"
                        />
                        <input
                          type="text"
                          aria-label="Ubah nama tamu"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="min-h-[38px] w-full rounded-md border border-hairline bg-paper px-2.5 text-sm text-ink focus:border-gold focus:outline-none"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            aria-label="Ubah kelompok"
                            value={editGroup}
                            onChange={(e) => setEditGroup(e.target.value)}
                            placeholder="Kelompok"
                            className="min-h-[36px] rounded-md border border-hairline bg-paper px-2.5 text-xs text-ink focus:border-gold focus:outline-none"
                          />
                          <input
                            type="text"
                            aria-label="Ubah nomor WhatsApp"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            placeholder="62812..."
                            className="min-h-[36px] rounded-md border border-hairline bg-paper px-2.5 text-xs text-ink tabular-nums focus:border-gold focus:outline-none"
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {snapshot.sessions.map((s) => {
                            const active = editSessionIds.includes(s.id);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => toggleEditSession(s.id)}
                                className={`min-h-[32px] rounded-md border px-2.5 text-xs font-medium cursor-pointer ${
                                  active
                                    ? "border-ink bg-ink text-paper"
                                    : "border-hairline bg-paper text-stone"
                                }`}
                              >
                                {s.name}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-2">
                          <label htmlFor={`edit-pax-${guest.id}`} className="text-xs text-stone">
                            Kuota:
                          </label>
                          <input
                            id={`edit-pax-${guest.id}`}
                            type="number"
                            min={1}
                            max={20}
                            value={editMaxPax}
                            onChange={(e) =>
                              setEditMaxPax(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                            }
                            className="min-h-[34px] w-20 rounded-md border border-hairline bg-paper px-2 text-xs text-ink tabular-nums focus:border-gold focus:outline-none"
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-xs text-stone">
                      /u/{guest.invite_token}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyId === guest.id}
                          onClick={() => saveEdit(guest.id)}
                          className="min-h-[36px] rounded-md bg-ink px-3 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-60 cursor-pointer"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="min-h-[36px] rounded-md border border-hairline bg-paper px-3 text-xs font-medium text-ink hover:bg-ivory cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }

              const inviteUrl = `${baseOrigin}/u/${guest.invite_token}`;
              const wa = buildGuestInviteWhatsappUrl({
                phoneNumber: guest.phone_number,
                guestName: guest.full_name,
                salutation: guest.salutation,
                coupleNames: snapshot.event.couple_names,
                eventDate: snapshot.event.event_date,
                inviteUrl,
                sessions: guest.sessions.map((s) => s.name),
                maxPax: guest.max_pax,
              });
              const isCopied = copiedId === guest.id;
              return (
                <tr key={guest.id} className="hover:bg-ivory/40">
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-ink">
                      {formatGuestGreeting(guest.salutation, guest.full_name)}
                    </div>
                    <div className="text-xs text-muted">{guest.group_label ?? "Umum"}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-stone">
                    <div>{guest.sessions.map((s) => s.name).join(", ")}</div>
                    <div className="text-muted">Kuota {guest.max_pax} orang</div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-stone">
                    /u/{guest.invite_token}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => copyLink(guest.id, wa.text)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-hairline bg-paper px-3 text-xs font-medium text-ink hover:bg-ivory cursor-pointer"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{isCopied ? "Tersalin" : "Salin teks WA"}</span>
                      </button>
                      <a
                        href={wa.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-ink px-3 text-xs font-medium text-paper hover:opacity-90"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Kirim WA</span>
                      </a>
                      {isHost ? (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(guest)}
                            aria-label={`Ubah ${guest.full_name}`}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-hairline bg-paper px-2.5 text-xs font-medium text-ink hover:bg-ivory cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Ubah</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === guest.id}
                            onClick={() => handleDelete(guest)}
                            aria-label={`Hapus ${guest.full_name}`}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-hairline bg-paper px-2.5 text-xs font-medium text-danger hover:bg-ivory cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
