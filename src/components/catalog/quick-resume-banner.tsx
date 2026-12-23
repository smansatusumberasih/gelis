"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { normalizeUserRole } from "@/lib/utils/role";
import type { ProgresBaca } from "@/types/database";

export function QuickResumeBanner() {
  const [recent, setRecent] = useState<ProgresBaca | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user || !active) return;

      const [profileRes, progressRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("progres_baca")
          .select(
            "id, user_id, buku_id, halaman_terakhir, total_halaman, persentase, status, terakhir_dibaca_at, buku:buku_id(id, judul, penulis, cover_url, jumlah_halaman)"
          )
          .eq("user_id", user.id)
          .eq("status", "sedang_dibaca")
          .order("terakhir_dibaca_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      if (!active) return;
      if (normalizeUserRole(profileRes.data?.role) === "admin") {
        setRecent(null);
        return;
      }

      if (progressRes.data) {
        setRecent(progressRes.data as unknown as ProgresBaca);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  if (!recent || !recent.buku) return null;

  return (
    <section className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50 to-emerald-50 p-4 shadow-xs dark:border-teal-900 dark:from-teal-950/60 dark:to-emerald-950/60">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
              Lanjutkan Membaca
            </p>
            <h2 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
              {recent.buku.judul}
            </h2>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-teal-200/70 dark:bg-teal-900">
                <div
                  className="h-full rounded-full bg-teal-700 dark:bg-teal-400"
                  style={{ width: `${recent.persentase}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Hlm {recent.halaman_terakhir} ({recent.persentase}%)
              </span>
            </div>
          </div>
        </div>

        <Link
          href={`/buku/${recent.buku_id}`}
          prefetch={false}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          Lanjut Baca
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
