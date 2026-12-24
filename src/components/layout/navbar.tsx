"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookMarked,
  BookOpen,
  Compass,
  Home,
  LogIn,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  ShieldCheck,
  Sun,
  Trophy,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { clearGelisLocalCache } from "@/lib/cache/local-master";
import {
  clearGuestSession,
  getGuestSession,
  subscribeGuestSession,
  type GuestSession,
} from "@/lib/cache/guest-session";
import { isManagerRole, normalizeUserRole } from "@/lib/utils/role";
import { useTheme } from "@/components/providers/theme-provider";
import { useToast } from "@/components/providers/toast-provider";
import type { Profile } from "@/types/database";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [guestSession, setGuestSession] = useState<GuestSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function loadUser() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!user) {
          setProfile(null);
          setAuthChecked(true);
          return;
        }

        const { data } = await supabase
          .from("profiles")
          .select("id, nama_lengkap, nis_nip, kelas, role, avatar_url")
          .eq("id", user.id)
          .maybeSingle();

        if (active) {
          if (data) {
            const normalized = normalizeUserRole(data.role) ?? data.role;
            setProfile({ ...(data as Profile), role: normalized });
          } else {
            setProfile(null);
          }
          setAuthChecked(true);
        }
      } catch {
        if (active) setAuthChecked(true);
      }
    }

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setProfile(null);
      } else {
        loadUser();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const syncGuest = () => setGuestSession(getGuestSession());
    syncGuest();
    return subscribeGuestSession(syncGuest);
  }, []);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    clearGelisLocalCache();
    setProfile(null);
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  function handleGuestLogout() {
    clearGuestSession();
    setGuestSession(null);
    setMenuOpen(false);
    showToast("Terima kasih sudah berkunjung", "success");
    router.push("/");
    router.refresh();
  }

  const isStaff = profile?.role === "admin" || profile?.role === "pustakawan";

  const roleLabel =
    profile?.role === "admin"
      ? "Admin"
      : profile?.role === "pustakawan"
        ? "Pustakawan"
        : profile?.role === "kepala_sekolah"
          ? "Kepala Sekolah"
          : profile?.role === "guru"
            ? "Guru"
            : profile?.kelas || "Siswa";

  const navLinks = profile
    ? [
        { href: "/", label: "Beranda", icon: Home },
        { href: "/tentang-gls", label: "Tentang Gelis", icon: Compass },
        { href: "/koleksi", label: "Koleksi Buku", icon: BookOpen },
        ...(!isManagerRole(profile.role)
          ? [{ href: "/rak", label: "Rak Buku", icon: BookMarked }]
          : []),
        { href: "/jurnal", label: "Jurnal", icon: NotebookPen },
        { href: "/peringkat", label: "Peringkat", icon: Trophy },
      ]
    : [
        { href: "/", label: "Beranda", icon: Home },
        { href: "/tentang-gls", label: "Tentang Gelis", icon: Compass },
        { href: "/koleksi", label: "Koleksi Buku", icon: BookOpen },
      ];

  function isLinkActive(href: string) {
    if (href === "/koleksi") {
      return pathname === "/koleksi" || pathname.startsWith("/buku/");
    }
    return pathname === href;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href="/"
          prefetch={false}
          className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100"
        >
          <Image
            src="/icons/logo-gelis.webp"
            alt="Logo GELIS"
            width={36}
            height={36}
            unoptimized
            decoding="async"
            className="h-9 w-9 rounded-xl object-contain"
          />
          <div>
            <span className="block text-base font-bold leading-tight tracking-tight text-teal-800 dark:text-teal-400">
              GELIS
            </span>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              SMA NEGERI 1 SUMBERASIH
            </span>
          </div>
        </Link>

        {/* Navigasi Desktop */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Menu Utama">
          {navLinks.map(({ href, label, icon: Icon }) => {
            const active = isLinkActive(href);
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}

          {isStaff && (
            <Link
              href="/admin"
              prefetch={false}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname.startsWith("/admin")
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  : "text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              {profile?.role === "admin" ? "Admin" : "Pustakawan"}
            </Link>
          )}
        </nav>

        {/* Aksi Pengguna Desktop */}
        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ubah tema terang atau gelap"
            title={theme === "dark" ? "Mode Terang" : "Mode Gelap"}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          {!authChecked ? (
            <div className="h-9 w-24 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          ) : profile ? (
            <div className="flex items-center gap-2">
              <div className="text-right">
                <p className="max-w-[140px] truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {profile.nama_lengkap}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {roleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          ) : guestSession ? (
            <div className="flex items-center gap-2">
              <div className="text-right">
                <p className="max-w-[140px] truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {guestSession.namaLengkap}
                </p>
                <p className="text-[11px] text-teal-700 dark:text-teal-400">
                  Tamu
                </p>
              </div>
              <button
                type="button"
                onClick={handleGuestLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          ) : (
            <Link
              href="/masuk"
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              <LogIn className="h-4 w-4" />
              Masuk
            </Link>
          )}
        </div>

        {/* Tombol Tema & Menu Mobile */}
        <div className="flex items-center gap-1 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ubah tema terang atau gelap"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Buka menu navigasi"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Drawer Mobile */}
      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-slate-800 dark:bg-slate-900">
          <nav className="flex flex-col gap-1">
            {navLinks.map(({ href, label, icon: Icon }) => {
              const active = isLinkActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                    active
                      ? "bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
            {isStaff && (
              <Link
                href="/admin"
                prefetch={false}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
              >
                <ShieldCheck className="h-4 w-4" />
                {profile?.role === "admin"
                  ? "Panel Administrator"
                  : "Panel Pustakawan"}
              </Link>
            )}
          </nav>

          <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            {profile ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {profile.nama_lengkap}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {roleLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            ) : guestSession ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {guestSession.namaLengkap}
                  </p>
                  <p className="text-xs text-teal-700 dark:text-teal-400">
                    Tamu
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGuestLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            ) : (
              <Link
                href="/masuk"
                prefetch={false}
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
              >
                <LogIn className="h-4 w-4" />
                Masuk
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
