export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-5 text-center text-xs text-slate-500 sm:px-6 dark:text-slate-400">
        <p>
          &copy; {new Date().getFullYear()} Mufazpedia. Seluruh hak cipta
          dilindungi.
        </p>
      </div>
    </footer>
  );
}
