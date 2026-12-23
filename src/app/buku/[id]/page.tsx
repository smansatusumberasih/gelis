import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { fetchBukuDetail } from "@/lib/queries/catalog";
import { BookDetailClient } from "@/components/reader/book-detail-client";
import type { JurnalLiterasi } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const [buku, jurnalRes] = await Promise.all([
    fetchBukuDetail(supabase, id).catch(() => null),
    supabase
      .from("jurnal_literasi")
      .select(
        "id, user_id, buku_id, judul_resensi, isi_resensi, kutipan_favorit, rating, status_verifikasi, catatan_guru, created_at, profiles:user_id(nama_lengkap, kelas)"
      )
      .eq("buku_id", id)
      .eq("status_verifikasi", "disetujui")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (!buku) {
    notFound();
  }

  return (
    <BookDetailClient
      buku={buku}
      initialJurnals={(jurnalRes.data as unknown as JurnalLiterasi[]) ?? []}
    />
  );
}
