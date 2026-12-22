"use client";

import { useState } from "react";
import useSWR from "swr";
import * as XLSX from "xlsx";
import { Download, Loader2, Search, Upload, UserPlus } from "lucide-react";
import { useToast } from "@/components/providers/toast-provider";
import type { UserRole } from "@/types/database";

interface MemberRow {
  id: string;
  nama_lengkap: string;
  nis_nip: string | null;
  kelas: string | null;
  role: UserRole;
  created_at: string;
}

export function MembersManager({ currentRole }: { currentRole: UserRole }) {
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Smansasih123!");
  const [nisNip, setNisNip] = useState("");
  const [kelas, setKelas] = useState("X-1");
  const [role, setRole] = useState<UserRole>("siswa");
  const [savingAdd, setSavingAdd] = useState(false);

  const { data, isLoading, mutate } = useSWR(
    ["admin-members", page, search],
    async () => {
      const res = await fetch(
        `/api/admin/users?page=${page}&search=${encodeURIComponent(search)}`
      );
      if (!res.ok) throw new Error("Gagal memuat daftar anggota.");
      return (await res.json()) as { items: MemberRow[]; total: number };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  async function handleRoleChange(id: string, nextRole: UserRole) {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, role: nextRole }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || "Gagal mengubah peran anggota.", "error");
      return;
    }
    showToast("Peran anggota diperbarui.", "success");
    mutate();
  }

  async function handleAddSingle(e: React.FormEvent) {
    e.preventDefault();
    setSavingAdd(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          users: [
            {
              nama_lengkap: nama,
              email,
              password,
              nis_nip: nisNip,
              kelas: role === "siswa" ? kelas : "",
              role,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok || json.created === 0) {
        throw new Error(json.errors?.[0] || json.error || "Gagal menambah akun.");
      }
      showToast("Akun anggota berhasil dibuat!", "success");
      setNama("");
      setEmail("");
      setNisNip("");
      setShowAdd(false);
      mutate();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal membuat akun.",
        "error"
      );
    } finally {
      setSavingAdd(false);
    }
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      const mapped = rows
        .map((r) => ({
          nama_lengkap: String(r.nama_lengkap ?? r.Nama ?? r.nama ?? "").trim(),
          email: String(r.email ?? r.Email ?? "").trim(),
          password: String(r.password ?? r.Password ?? "Smansasih123!").trim(),
          nis_nip: String(r.nis_nip ?? r.NIS ?? r.NIP ?? "").trim(),
          kelas: String(r.kelas ?? r.Kelas ?? "").trim(),
          role: String(r.role ?? r.Role ?? "siswa").trim().toLowerCase(),
        }))
        .filter((r) => r.nama_lengkap || r.nis_nip || r.email);

      if (mapped.length === 0) {
        throw new Error("Berkas Excel/CSV kosong atau format kolom tidak sesuai.");
      }

      const BATCH_SIZE = 50;
      let totalCreated = 0;
      let totalSkipped = 0;

      setImportProgress({ done: 0, total: mapped.length });

      for (let i = 0; i < mapped.length; i += BATCH_SIZE) {
        const chunk = mapped.slice(i, i + BATCH_SIZE);
        const res = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ users: chunk }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Gagal mengimpor anggota.");

        totalCreated += Number(json.created ?? 0);
        totalSkipped += Array.isArray(json.errors) ? json.errors.length : 0;
        setImportProgress({
          done: Math.min(i + chunk.length, mapped.length),
          total: mapped.length,
        });
      }

      showToast(
        `Berhasil mengimpor ${totalCreated} dari ${mapped.length} akun.${
          totalSkipped ? ` (${totalSkipped} dilewati)` : ""
        }`,
        totalCreated > 0 ? "success" : "info"
      );
      mutate();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal membaca berkas Excel/CSV.",
        "error"
      );
    } finally {
      setImporting(false);
      setImportProgress(null);
      e.target.value = "";
    }
  }

  function handleDownloadTemplate() {
    const sample = [
      {
        nama_lengkap: "Budi Santoso",
        nis_nip: "20241001",
        password: "Password123!",
        kelas: "X-1",
        role: "siswa",
        email: "",
      },
      {
        nama_lengkap: "Siti Aminah, S.Pd",
        nis_nip: "198501012010012001",
        password: "Password123!",
        kelas: "",
        role: "guru",
        email: "",
      },
      {
        nama_lengkap: "Drs. Ahmad Hidayat, M.Pd",
        nis_nip: "197205121998021002",
        password: "Password123!",
        kelas: "",
        role: "kepala_sekolah",
        email: "",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Anggota");
    XLSX.writeFile(wb, "template-impor-anggota-gelis.xlsx");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, NIS/NIP, atau kelas..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Template Excel
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
            {importing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {importProgress
              ? `Mengimpor ${importProgress.done}/${importProgress.total}...`
              : "Impor Excel/CSV"}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileImport}
              disabled={importing}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Tambah Anggota
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddSingle}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <input
            type="text"
            required
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Nama Lengkap *"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            required
            value={nisNip}
            onChange={(e) => setNisNip(e.target.value)}
            placeholder="NIS (siswa) / NIP (guru & kepsek) *"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (opsional, otomatis dari NIS/NIP)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Kata Sandi *"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            value={kelas}
            onChange={(e) => setKelas(e.target.value)}
            placeholder="Kelas (misal X-1)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <div className="flex gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="siswa">Siswa</option>
              <option value="guru">Guru</option>
              <option value="kepala_sekolah">Kepala Sekolah</option>
              <option value="pustakawan">Pustakawan</option>
              {currentRole === "admin" && <option value="admin">Admin</option>}
            </select>
            <button
              type="submit"
              disabled={savingAdd}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {savingAdd ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Nama Lengkap</th>
              <th className="px-4 py-3">NIS / NIP</th>
              <th className="px-4 py-3">Kelas</th>
              <th className="px-4 py-3">Peran (RBAC)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                  Memuat daftar anggota...
                </td>
              </tr>
            ) : !data?.items.length ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                  Belum ada data anggota.
                </td>
              </tr>
            ) : (
              data.items.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                    {m.nama_lengkap}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {m.nis_nip || "-"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {m.kelas || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={m.role}
                      disabled={m.role === "admin" && currentRole !== "admin"}
                      onChange={(e) =>
                        handleRoleChange(m.id, e.target.value as UserRole)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <option value="siswa">Siswa</option>
                      <option value="guru">Guru</option>
                      <option value="kepala_sekolah">Kepala Sekolah</option>
                      <option value="pustakawan">Pustakawan</option>
                      {currentRole === "admin" && (
                        <option value="admin">Admin</option>
                      )}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {(data?.total ?? 0) > 25 && (
        <div className="flex justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={page * 25 >= (data?.total ?? 0)}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
          >
            Berikutnya
          </button>
        </div>
      )}
    </div>
  );
}
