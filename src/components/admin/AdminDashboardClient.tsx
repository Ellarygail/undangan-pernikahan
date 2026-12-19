"use client";

import {
  Activity,
  Clock,
  LogOut,
  Music,
  QrCode,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { AdminDashboardSnapshot, AdminRole, AdminStreamEvent } from "@/lib/types";
import { AdminLogin } from "./AdminLogin";
import { EventPhasePanel } from "./EventPhasePanel";
import { GuestManagementPanel } from "./GuestManagementPanel";
import { LiveAttendancePanel } from "./LiveAttendancePanel";
import { SongRequestsPanel } from "./SongRequestsPanel";
import { VenueQrPanel } from "./VenueQrPanel";

type AdminTab = "attendance" | "guests" | "qr" | "phase" | "songs";

interface OverviewResponse extends AdminDashboardSnapshot {
  currentRole: AdminRole;
}

export function AdminDashboardClient() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [demoPinsHint, setDemoPinsHint] = useState(true);
  const [role, setRole] = useState<AdminRole>("HOST");
  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("attendance");
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((current) => (current === msg ? null : current));
    }, 3600);
  }, []);

  const fetchOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as OverviewResponse;
    setRole(data.currentRole);
    setSnapshot(data);
    setAuthenticated(true);
  }, []);

  useEffect(() => {
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((res) => res.json())
      .then(
        async (data: {
          authenticated: boolean;
          demoPinsHint: boolean;
          session?: { role: AdminRole };
        }) => {
          setDemoPinsHint(Boolean(data.demoPinsHint));
          if (data.authenticated) {
            setAuthenticated(true);
            if (data.session?.role) setRole(data.session.role);
            await fetchOverview();
          }
        }
      )
      .finally(() => setAuthChecked(true));
  }, [fetchOverview]);

  // Real-time sync: SSE in local mode, plus 5s visible-tab polling in Supabase mode
  // (keeps guests/checkin_logs private behind service_role API routes without exposing PII to anon JWT)
  useEffect(() => {
    if (!authenticated) return;
    if (snapshot?.storageMode === "supabase") {
      const interval = window.setInterval(() => {
        if (!document.hidden) {
          void fetchOverview();
        }
      }, 5000);
      return () => {
        window.clearInterval(interval);
      };
    }

    const source = new EventSource("/api/admin/stream");
    source.addEventListener("update", (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as AdminStreamEvent;
        if (payload.message) {
          showNotice(payload.message);
        }
      } catch {
        // Ignore parse issues
      }
      void fetchOverview();
    });
    return () => {
      source.close();
    };
  }, [authenticated, snapshot?.storageMode, fetchOverview, showNotice]);

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setSnapshot(null);
  }

  if (!authChecked) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-paper text-sm text-stone">
        Memuat dashboard...
      </main>
    );
  }

  if (!authenticated) {
    return (
      <AdminLogin
        demoPinsHint={demoPinsHint}
        onSuccess={async () => {
          await fetchOverview();
        }}
      />
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof Activity }[] = [
    { id: "attendance", label: "Kehadiran langsung", icon: Activity },
    { id: "guests", label: "Tamu & Link WA", icon: Users },
    { id: "qr", label: "QR Meja Tamu", icon: QrCode },
    { id: "phase", label: "Undangan Hidup", icon: Clock },
    { id: "songs", label: "Lagu & Ucapan", icon: Music },
  ];

  return (
    <div className="min-h-[100dvh] bg-paper md:flex">
      <aside className="border-b border-hairline bg-ivory md:fixed md:inset-y-0 md:left-0 md:flex md:w-[244px] md:flex-col md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 md:block md:border-b md:border-hairline md:py-6">
          <div>
            <p className="font-serif text-xl font-medium text-ink">Atelier Invite</p>
            <p className="mt-0.5 text-xs text-stone">
              {role === "HOST" ? "Mempelai (Host)" : "Panitia / WO"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-hairline bg-paper px-3 text-xs font-medium text-ink md:hidden cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>

        <nav
          aria-label="Navigasi dashboard"
          className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:gap-1 md:py-4"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-ink text-paper"
                    : "text-stone hover:bg-paper hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-hairline p-4 md:block">
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-hairline bg-paper px-3 text-xs font-medium text-ink hover:bg-ivory cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar sesi</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 px-5 py-6 md:ml-[244px] md:px-10 md:py-8">
        {notice ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 rounded-md border border-hairline bg-ivory px-4 py-2.5 text-sm text-ink"
          >
            {notice}
          </div>
        ) : null}

        {!snapshot ? (
          <p className="text-sm text-stone">Memuat data acara...</p>
        ) : (
          <>
            {activeTab === "attendance" ? (
              <LiveAttendancePanel
                snapshot={snapshot}
                onRefresh={fetchOverview}
                onNotify={showNotice}
              />
            ) : null}
            {activeTab === "guests" ? (
              <GuestManagementPanel
                snapshot={snapshot}
                role={role}
                onRefresh={fetchOverview}
                onNotify={showNotice}
              />
            ) : null}
            {activeTab === "qr" ? <VenueQrPanel event={snapshot.event} /> : null}
            {activeTab === "phase" ? (
              <EventPhasePanel
                snapshot={snapshot}
                onRefresh={fetchOverview}
                onNotify={showNotice}
              />
            ) : null}
            {activeTab === "songs" ? (
              <SongRequestsPanel snapshot={snapshot} onNotify={showNotice} />
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
