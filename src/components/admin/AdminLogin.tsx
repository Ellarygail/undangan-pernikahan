"use client";

import { useState } from "react";
import type { AdminRole } from "@/lib/types";

interface AdminLoginProps {
  demoPinsHint: boolean;
  onSuccess: () => void;
}

export function AdminLogin({ demoPinsHint, onSuccess }: AdminLoginProps) {
  const [role, setRole] = useState<AdminRole>("HOST");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, pin }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? "PIN tidak sesuai.");
        return;
      }
      onSuccess();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[420px] flex-col justify-center px-6 py-12">
      <div className="rounded-lg border border-hairline bg-paper p-7">
        <h1 className="font-serif text-3xl font-medium text-ink">
          Dashboard Atelier Invite
        </h1>
        <p className="mt-2 text-sm text-stone">
          Pilih peran pengelola lalu masukkan PIN untuk membuka data acara.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <fieldset>
            <legend className="text-sm font-medium text-ink">Peran masuk</legend>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {[
                { value: "HOST" as const, label: "Mempelai (Host)" },
                { value: "COMMITTEE" as const, label: "Panitia / WO" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={`min-h-[44px] rounded-md border px-3 text-sm font-medium transition-colors cursor-pointer ${
                    role === opt.value
                      ? "border-ink bg-ink text-paper"
                      : "border-hairline bg-paper text-ink hover:bg-ivory"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="admin-pin" className="block text-sm font-medium text-ink">
              PIN akses
            </label>
            <input
              id="admin-pin"
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan 6 digit PIN"
              required
              className="mt-2 min-h-[44px] w-full rounded-md border border-hairline bg-paper px-3 font-mono text-base text-ink focus:border-gold focus:outline-none"
            />
          </div>

          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-md bg-ink px-5 text-sm font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Memverifikasi..." : "Masuk dashboard"}
          </button>
        </form>

        {demoPinsHint ? (
          <div className="mt-6 rounded-md border border-hairline bg-ivory px-3.5 py-3 text-xs leading-relaxed text-stone">
            PIN demo lokal aktif. Host: <span className="font-mono text-ink">123456</span>, Panitia:{" "}
            <span className="font-mono text-ink">654321</span>. Ubah lewat variabel{" "}
            <span className="font-mono">ADMIN_ACCESS_PIN</span> saat produksi.
          </div>
        ) : null}
      </div>
    </main>
  );
}
