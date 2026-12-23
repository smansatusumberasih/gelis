import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left dark:text-slate-400">
        <p>
          &copy; {new Date().getFullYear()} GELIS — Gerakan Literasi Sekolah{" "}
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            SMA Negeri 1 Sumberasih
          </span>
        </p>
        <div className="flex items-center gap-4">
          <a
            href="https://smansasihsmart.online"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-teal-700 hover:underline dark:text-teal-400"
          >
            Portal SMANSASIH SMART
          </a>
          <Link href="/jurnal" prefetch={false} className="hover:underline">
            Jurnal Literasi
          </Link>
        </div>
      </div>
    </footer>
  );
}
