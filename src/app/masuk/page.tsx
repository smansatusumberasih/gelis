"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Loader2, LogIn, UserCheck, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getMasterCache, setMasterCache } from "@/lib/cache/local-master";
import { saveGuestSession } from "@/lib/cache/guest-session";

const DEFAULT_KELAS = [
  "X-1", "X-2", "X-3", "X-4", "X-5", "X-6", "X-7", "X-8",
  "XI-1", "XI-2", "XI-3", "XI-4", "XI-5", "XI-6", "XI-7", "XI-8",
  "XII-1", "XII-2", "XII-3", "XII-4", "XII-5", "XII-6", "XII-7", "XII-8",
];

export default function MasukPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register" | "tamu">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [namaLengkap, setNamaLengkap] = useState("");
  const [alamatTamu, setAlamatTamu] = useState("");
  const [nisNip, setNisNip] = useState("");
  const [kelas, setKelas] = useState("X-1");
  const [daftarKelas, setDaftarKelas] = useState<string[]>(DEFAULT_KELAS);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const cached = getMasterCache<string[]>("daftar_kelas");
    if (cached && cached.length > 0) {
      Promise.resolve().then(() => {
        if (active) setDaftarKelas(cached);
      });
      return () => {
        active = false;
      };
    }

    const supabase = createClient();
    supabase
      .from("pengaturan_umum")
      .select("nilai")
      .eq("kunci", "daftar_kelas")
      .maybeSingle()
      .then(({ data }) => {
        if (active && Array.isArray(data?.nilai) && data.nilai.length > 0) {
          const list = data.nilai as string[];
          setDaftarKelas(list);
          setMasterCache("daftar_kelas", list);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const guestReady =
    namaLengkap.trim().length > 0 && alamatTamu.trim().length > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (mode === "tamu") {
        if (!guestReady) {
          throw new Error("Nama lengkap dan alamat wajib diisi.");
        }
        saveGuestSession({
          namaLengkap: namaLengkap.trim(),
          alamat: alamatTamu.trim(),
          createdAt: Date.now(),
        });
        router.push("/");
        router.refresh();
        return;
      }

      const supabase = createClient();

      if (mode === "login") {
        const rawIdentifier = email.trim().replace(/\s+/g, "");
        const loginEmail = rawIdentifier.includes("@")
          ? rawIdentifier.toLowerCase()
          : `${rawIdentifier.toLowerCase()}@smansasihsmart.online`;

        const { error } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
        });
        if (error) throw error;
        router.push("/");
        router.refresh();
      } else {
        const cleanNisNip = nisNip.trim().replace(/\s+/g, "");
        const cleanEmail = email.trim().toLowerCase();
        const registerEmail =
          cleanEmail ||
          (cleanNisNip ? `${cleanNisNip.toLowerCase()}@smansasihsmart.online` : "");

        if (!registerEmail) {
          throw new Error("NIS / NIP atau Email wajib diisi.");
        }

        const { error } = await supabase.auth.signUp({
          email: registerEmail,
          password,
          options: {
            data: {
              nama_lengkap: namaLengkap.trim(),
              nis_nip: cleanNisNip || null,
              kelas,
            },
          },
        });
        if (error) throw error;
        setSuccessMsg(
          `Pendaftaran berhasil! Gunakan ${
            cleanNisNip || registerEmail
          } sebagai username untuk masuk.`
        );
        setMode("login");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Terjadi kesalahan saat autentikasi."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image
            src="/icons/logo-gelis.webp"
            alt="Logo GELIS"
            width={56}
            height={56}
            unoptimized
            decoding="async"
            className="mb-3 h-14 w-14 rounded-2xl object-contain"
          />
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {mode === "login" ? "Masuk ke GELIS" : "Daftar Akun Siswa"}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Perpustakaan Digital SMA Negeri 1 Sumberasih
          </p>
        </div>

        {/* Switch Tab */}
        <div className="mb-5 grid grid-cols-3 rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 transition-colors ${
              mode === "login"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 transition-colors ${
              mode === "register"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Daftar Baru
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("tamu");
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 transition-colors ${
              mode === "tamu"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Tamu
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "tamu" ? (
            <>
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-800 dark:border-teal-800/70 dark:bg-teal-950/50 dark:text-teal-200">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <UserCheck className="h-3.5 w-3.5" />
                  Akses Pengunjung Tamu
                </span>
                <p className="mt-0.5 text-[11px] opacity-90">
                  Isi nama lengkap dan alamat untuk membaca koleksi buku tanpa
                  menyimpan progres atau mengirim jurnal.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  placeholder="Masukkan nama lengkap Anda"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Alamat *
                </label>
                <textarea
                  required
                  rows={2}
                  value={alamatTamu}
                  onChange={(e) => setAlamatTamu(e.target.value)}
                  placeholder="Masukkan alamat atau asal instansi/sekolah"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !guestReady}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <BookOpenCheck className="h-4 w-4" />
                )}
                Selamat Membaca
              </button>
            </>
          ) : (
            <>
              {mode === "register" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={namaLengkap}
                      onChange={(e) => setNamaLengkap(e.target.value)}
                      placeholder="Contoh: Ahmad Fauzi"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        NIS / NIP (Username) *
                      </label>
                      <input
                        type="text"
                        required
                        value={nisNip}
                        onChange={(e) => setNisNip(e.target.value)}
                        placeholder="NIS siswa / NIP guru"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Kelas
                      </label>
                      <select
                        value={kelas}
                        onChange={(e) => setKelas(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        {daftarKelas.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {mode === "login"
                    ? "Username (NIS / NIP) atau Email"
                    : "Email (Opsional jika pakai NIS/NIP)"}
                </label>
                <input
                  type={mode === "login" ? "text" : "email"}
                  required={mode === "login"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    mode === "login"
                      ? "NIS (siswa) atau NIP (guru / kepala sekolah)"
                      : "Opsional: nama@smansasihsmart.online"
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kata Sandi
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : mode === "login" ? (
                  <LogIn className="h-4 w-4" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                {mode === "login" ? "Masuk Sekarang" : "Daftar Akun"}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
