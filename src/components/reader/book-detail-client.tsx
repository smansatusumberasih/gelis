"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calendar,
  FileText,
  Loader2,
  NotebookPen,
  Star,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getGuestSession,
  subscribeGuestSession,
  type GuestSession,
} from "@/lib/cache/guest-session";
import {
  formatTanggalIndonesia,
  normalizePdfViewerUrl,
} from "@/lib/utils/pdf-url";
import { isManagerRole, normalizeUserRole } from "@/lib/utils/role";
import { useToast } from "@/components/providers/toast-provider";
import type { BukuDetail, JurnalLiterasi, UserRole } from "@/types/database";

// Lazy load komponen berat PDF Reader di sisi klien
const PdfReader = dynamic(
  () => import("./pdf-reader").then((mod) => mod.PdfReader),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-96 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-700 dark:text-teal-400" />
        Memuat pembaca e-book PDF...
      </div>
    ),
  }
);

interface BookDetailClientProps {
  buku: BukuDetail;
  initialJurnals: JurnalLiterasi[];
}

export function BookDetailClient({
  buku,
  initialJurnals,
}: BookDetailClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [guestSession, setGuestSession] = useState<GuestSession | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [initialPage, setInitialPage] = useState(1);
  const [readingStatus, setReadingStatus] = useState<
    "sedang_dibaca" | "selesai" | null
  >(null);
  const [showReader, setShowReader] = useState(false);
  const [coverError, setCoverError] = useState(false);
  const [jurnals, setJurnals] = useState<JurnalLiterasi[]>(initialJurnals);

  // Hangatkan koneksi DNS/TLS ke host PDF eksternal begitu halaman detail dibuka
  useEffect(() => {
    const origins = new Set<string>();
    for (const raw of [buku.pdf_url, buku.cover_url]) {
      if (!raw) continue;
      try {
        const parsed = new URL(raw);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          origins.add(parsed.origin);
        }
      } catch {
        // Abaikan URL relatif
      }
    }

    const injected: HTMLLinkElement[] = [];
    origins.forEach((origin) => {
      if (origin === window.location.origin) return;
      const preconnect = document.createElement("link");
      preconnect.rel = "preconnect";
      preconnect.href = origin;
      preconnect.crossOrigin = "anonymous";
      document.head.appendChild(preconnect);
      injected.push(preconnect);

      const dns = document.createElement("link");
      dns.rel = "dns-prefetch";
      dns.href = origin;
      document.head.appendChild(dns);
      injected.push(dns);
    });

    return () => {
      injected.forEach((el) => el.remove());
    };
  }, [buku.cover_url, buku.pdf_url]);

  function preloadPdfReader() {
    void import("./pdf-reader");
    const { embedUrl, isGoogleDrive } = normalizePdfViewerUrl(buku.pdf_url);
    if (!embedUrl || isGoogleDrive) return;
    if (document.querySelector(`link[rel="prefetch"][href="${embedUrl}"]`)) {
      return;
    }
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.href = embedUrl;
    document.head.appendChild(link);
  }

  // State form jurnal literasi
  const [judulResensi, setJudulResensi] = useState("");
  const [isiResensi, setIsiResensi] = useState("");
  const [kutipan, setKutipan] = useState("");
  const [rating, setRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  useEffect(() => {
    const syncGuest = () => setGuestSession(getGuestSession());
    syncGuest();
    return subscribeGuestSession(syncGuest);
  }, []);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      setUserId(user.id);

      // Jalankan query profil, bookmark & progres secara paralel
      const [profileRes, bmRes, progRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("bookmark")
          .select("id")
          .eq("user_id", user.id)
          .eq("buku_id", buku.id)
          .maybeSingle(),
        supabase
          .from("progres_baca")
          .select("halaman_terakhir, status")
          .eq("user_id", user.id)
          .eq("buku_id", buku.id)
          .maybeSingle(),
      ]);

      const normalizedRole = normalizeUserRole(profileRes.data?.role);
      setUserRole(normalizedRole);
      if (isManagerRole(normalizedRole)) {
        setIsBookmarked(false);
        return;
      }
      setIsBookmarked(Boolean(bmRes.data));
      if (progRes.data?.status === "selesai") {
        setReadingStatus("selesai");
        setInitialPage(1);
      } else if (progRes.data?.halaman_terakhir) {
        setReadingStatus("sedang_dibaca");
        setInitialPage(progRes.data.halaman_terakhir);
      }
    });
  }, [buku.id]);

  async function toggleBookmark() {
    if (!userId) {
      showToast("Silakan masuk terlebih dahulu untuk menyimpan favorit.", "info");
      return;
    }

    const supabase = createClient();
    if (isBookmarked) {
      const { error } = await supabase
        .from("bookmark")
        .delete()
        .eq("user_id", userId)
        .eq("buku_id", buku.id);
      if (error) {
        showToast("Gagal menghapus dari favorit.", "error");
        return;
      }
      setIsBookmarked(false);
      showToast("Dihapus dari daftar favorit.", "info");
    } else {
      const { error } = await supabase
        .from("bookmark")
        .insert({ user_id: userId, buku_id: buku.id });
      if (error) {
        showToast("Gagal menyimpan ke favorit.", "error");
        return;
      }
      setIsBookmarked(true);
      showToast("Disimpan ke daftar favorit!", "success");
    }
  }

  async function handleSubmitJurnal(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    setSubmitting(true);
    setFormMsg(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("jurnal_literasi")
        .insert({
          user_id: userId,
          buku_id: buku.id,
          judul_resensi: judulResensi.trim(),
          isi_resensi: isiResensi.trim(),
          kutipan_favorit: kutipan.trim() || null,
          rating,
        })
        .select(
          "id, user_id, buku_id, judul_resensi, isi_resensi, kutipan_favorit, rating, status_verifikasi, catatan_guru, created_at"
        )
        .single();

      if (error) throw error;

      setJurnals((prev) => [data as JurnalLiterasi, ...prev]);
      setJudulResensi("");
      setIsiResensi("");
      setKutipan("");
      setRating(5);
      showToast("Jurnal literasi berhasil dikirim!", "success");
      setFormMsg(
        "Jurnal literasi berhasil dikirim dan menunggu verifikasi pustakawan/guru."
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal menyimpan jurnal literasi.";
      setFormMsg(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  const isAdmin = isManagerRole(userRole);
  const isGuest = !userId && Boolean(guestSession);
  const canRead = Boolean(userId || isGuest);

  return (
    <div className="space-y-8">
      <Link
        href="/"
        prefetch={false}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke Katalog
      </Link>

      {/* Kartu Detail Buku */}
      <section className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-[220px_1fr] sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div
          onContextMenu={(e) => {
            if (!isAdmin) e.preventDefault();
          }}
          className="relative mx-auto aspect-[3/4] w-40 select-none overflow-hidden rounded-2xl bg-slate-100 shadow-sm sm:w-full dark:bg-slate-800"
        >
          {buku.cover_url && !coverError ? (
            <Image
              src={buku.cover_url}
              alt={`Sampul ${buku.judul}`}
              fill
              sizes="(max-width: 640px) 160px, 220px"
              unoptimized
              priority
              loading="eager"
              fetchPriority="high"
              decoding="async"
              draggable={isAdmin}
              onError={() => setCoverError(true)}
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-700 to-emerald-900 p-4 text-center text-white">
              <BookOpen className="mb-2 h-12 w-12 opacity-85" />
              <span className="text-xs font-semibold">{buku.judul}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            {buku.kategori && (
              <span
                className="rounded-full px-3 py-0.5 text-xs font-semibold text-white"
                style={{ backgroundColor: buku.kategori.warna || "#0f766e" }}
              >
                {buku.kategori.nama}
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {buku.kelas_target}
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {buku.judul}
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">
            Oleh {buku.penulis}
            {buku.penerbit ? ` • ${buku.penerbit}` : ""}
          </p>

          <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              {buku.jumlah_halaman > 0
                ? `${buku.jumlah_halaman} Halaman`
                : "E-Book PDF"}
            </span>
            {buku.tahun_terbit && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Tahun {buku.tahun_terbit}
              </span>
            )}
            {buku.isbn && <span>ISBN: {buku.isbn}</span>}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {buku.sinopsis || "Belum ada sinopsis untuk koleksi buku ini."}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onMouseEnter={preloadPdfReader}
              onFocus={preloadPdfReader}
              onClick={() => {
                if (!canRead) {
                  showToast(
                    "Silakan masuk akun anggota atau pilih Tamu untuk membaca e-book.",
                    "info"
                  );
                  router.push("/masuk");
                  return;
                }
                setShowReader((prev) => !prev);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 sm:w-auto"
            >
              <BookOpen className="h-4 w-4" />
              {showReader
                ? "Tutup Pembaca"
                : isAdmin
                  ? "Pratinjau E-Book"
                  : canRead
                    ? readingStatus === "selesai"
                      ? "Baca Ulang E-Book"
                      : "Baca E-Book Sekarang"
                    : "Masuk untuk Membaca"}
            </button>

            {!isAdmin && (
              <button
                type="button"
                onClick={toggleBookmark}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors sm:w-auto ${
                  isBookmarked
                    ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${isBookmarked ? "fill-amber-500 text-amber-500" : ""}`}
                />
                {isBookmarked ? "Tersimpan di Favorit" : "Simpan Favorit"}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Lazy-Loaded PDF Reader */}
      {showReader && (
        <PdfReader
          bukuId={buku.id}
          judul={buku.judul}
          pdfUrl={buku.pdf_url}
          totalHalamanDefault={buku.jumlah_halaman}
          userId={userId}
          isAdmin={isAdmin}
          initialPage={initialPage}
          initialStatus={readingStatus}
          onClose={() => setShowReader(false)}
        />
      )}

      {/* Bagian Jurnal Literasi & Resensi */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            <NotebookPen className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            Tulis Jurnal Literasi
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Bagikan ringkasan atau pesan moral setelah membaca buku ini.
          </p>

          {formMsg && (
            <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
              {formMsg}
            </div>
          )}

          {!userId ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center dark:border-slate-700 dark:bg-slate-800/50">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Masuk dengan akun siswa untuk mengirim jurnal literasi.
              </p>
              <Link
                href="/masuk"
                prefetch={false}
                className="mt-3 inline-block rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Masuk Sekarang
              </Link>
            </div>
          ) : isAdmin ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
              Akun Administrator / Pustakawan berperan sebagai pengelola
              perpustakaan, bukan pembaca atau peminjam, sehingga tidak perlu
              mengisi jurnal literasi. Verifikasi jurnal siswa dapat dilakukan
              melalui Panel Pengelola.
            </div>
          ) : (
            <form onSubmit={handleSubmitJurnal} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Judul Resensi
                </label>
                <input
                  type="text"
                  required
                  value={judulResensi}
                  onChange={(e) => setJudulResensi(e.target.value)}
                  placeholder="Contoh: Pelajaran Berharga dari Bab 3"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ringkasan / Resensi Singkat
                </label>
                <textarea
                  required
                  rows={4}
                  value={isiResensi}
                  onChange={(e) => setIsiResensi(e.target.value)}
                  placeholder="Tuliskan poin penting yang kamu pelajari..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Kutipan Favorit (Opsional)
                  </label>
                  <input
                    type="text"
                    value={kutipan}
                    onChange={(e) => setKutipan(e.target.value)}
                    placeholder="Kalimat paling berkesan..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Penilaian (1–5 Bintang)
                  </label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Bintang
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Kirim Jurnal Literasi
              </button>
            </form>
          )}
        </div>

        {/* Daftar Resensi Siswa */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Resensi Pembaca ({jurnals.length})
          </h2>

          {jurnals.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Belum ada resensi untuk buku ini. Jadilah yang pertama menulis!
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {jurnals.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.judul_resensi}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      {item.status_verifikasi === "menunggu" && (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                          Menunggu Verifikasi
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        {item.rating}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {item.isi_resensi}
                  </p>
                  {item.kutipan_favorit && (
                    <blockquote className="mt-2 border-l-2 border-teal-600 pl-2.5 text-xs italic text-slate-600 dark:text-slate-400">
                      &ldquo;{item.kutipan_favorit}&rdquo;
                    </blockquote>
                  )}
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {item.profiles?.nama_lengkap || "Siswa"}{" "}
                      {item.profiles?.kelas ? `(${item.profiles.kelas})` : ""}
                    </span>
                    <span>{formatTanggalIndonesia(item.created_at)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
