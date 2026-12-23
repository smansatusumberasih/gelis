"use client";

import { useEffect, useState } from "react";
import { Loader2, Save, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getMasterCache, setMasterCache } from "@/lib/cache/local-master";
import { useToast } from "@/components/providers/toast-provider";
import type { InfoSekolah } from "@/types/database";

export function SystemSettings() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [namaSekolah, setNamaSekolah] = useState("SMA Negeri 1 Sumberasih");
  const [namaAplikasi, setNamaAplikasi] = useState(
    "GELIS (Gerakan Literasi Sekolah)"
  );
  const [portalUrl, setPortalUrl] = useState("https://smansasihsmart.online");
  const [targetSemester, setTargetSemester] = useState(4);

  useEffect(() => {
    let active = true;
    const cached = getMasterCache<InfoSekolah>("info_sekolah");
    if (cached) {
      Promise.resolve().then(() => {
        if (!active) return;
        setNamaSekolah(cached.nama_sekolah || "SMA Negeri 1 Sumberasih");
        setNamaAplikasi(
          cached.nama_aplikasi || "GELIS (Gerakan Literasi Sekolah)"
        );
        setPortalUrl(cached.portal_url || "https://smansasihsmart.online");
        setTargetSemester(Number(cached.target_baca_semester) || 4);
      });
    }

    const supabase = createClient();
    supabase
      .from("pengaturan_umum")
      .select("nilai")
      .eq("kunci", "info_sekolah")
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const info = data?.nilai as InfoSekolah | undefined;
        if (info) {
          setNamaSekolah(info.nama_sekolah || "SMA Negeri 1 Sumberasih");
          setNamaAplikasi(
            info.nama_aplikasi || "GELIS (Gerakan Literasi Sekolah)"
          );
          setPortalUrl(info.portal_url || "https://smansasihsmart.online");
          setTargetSemester(Number(info.target_baca_semester) || 4);
          setMasterCache("info_sekolah", info);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: InfoSekolah = {
        nama_sekolah: namaSekolah.trim(),
        nama_aplikasi: namaAplikasi.trim(),
        portal_url: portalUrl.trim(),
        target_baca_semester: Math.max(1, Number(targetSemester) || 4),
      };
      const supabase = createClient();
      const { error } = await supabase
        .from("pengaturan_umum")
        .upsert(
          { kunci: "info_sekolah", nilai: payload },
          { onConflict: "kunci" }
        );
      if (error) throw error;
      setMasterCache("info_sekolah", payload);
      showToast("Pengaturan sistem berhasil disimpan.", "success");
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan pengaturan sistem.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
          <Settings className="h-5 w-5 text-teal-700 dark:text-teal-400" />
          Pengaturan Sistem (Khusus Administrator)
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Konfigurasi identitas sekolah, portal utama, dan target baca semester
          siswa.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Nama Sekolah
          </label>
          <input
            type="text"
            required
            value={namaSekolah}
            onChange={(e) => setNamaSekolah(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Nama Aplikasi
          </label>
          <input
            type="text"
            required
            value={namaAplikasi}
            onChange={(e) => setNamaAplikasi(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            URL Portal Sekolah
          </label>
          <input
            type="url"
            required
            value={portalUrl}
            onChange={(e) => setPortalUrl(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Target Baca per Semester (Buku)
          </label>
          <input
            type="number"
            min={1}
            max={50}
            required
            value={targetSemester}
            onChange={(e) => setTargetSemester(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Simpan Pengaturan Sistem
        </button>
      </div>
    </form>
  );
}
