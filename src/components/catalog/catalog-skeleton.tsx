export function CatalogSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="aspect-[3/4] w-full animate-pulse bg-slate-200 dark:bg-slate-800" />
          <div className="space-y-2 p-3.5">
            <div className="h-4 w-5/6 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="flex justify-between pt-2">
              <div className="h-3 w-12 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-3 w-10 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
