"use client";

interface StatBar {
  label: string;
  value: number;
  color: string;
}

export function LiteracyStatsChart({
  totalBuku,
  totalDibaca,
  totalJurnalDisetujui,
  totalJurnalMenunggu,
}: {
  totalBuku: number;
  totalDibaca: number;
  totalJurnalDisetujui: number;
  totalJurnalMenunggu: number;
}) {
  const bars: StatBar[] = [
    { label: "Koleksi Buku", value: totalBuku, color: "#0f766e" },
    { label: "Sesi Baca", value: totalDibaca, color: "#0284c7" },
    { label: "Jurnal Disetujui", value: totalJurnalDisetujui, color: "#059669" },
    { label: "Jurnal Menunggu", value: totalJurnalMenunggu, color: "#d97706" },
  ];

  const maxVal = Math.max(1, ...bars.map((b) => b.value));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
        Grafik Ringkasan Aktivitas Literasi
      </h3>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
        Distribusi koleksi buku, sesi baca, dan status verifikasi jurnal.
      </p>

      <div className="mt-4 space-y-3">
        {bars.map((bar) => {
          const widthPct = Math.max(4, Math.round((bar.value / maxVal) * 100));
          return (
            <div key={bar.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">{bar.label}</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">{bar.value}</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${widthPct}%`, backgroundColor: bar.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
