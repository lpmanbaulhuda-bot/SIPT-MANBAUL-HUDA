import React, { useState } from 'react';
import { Plus, Download, Upload, Shield, RotateCcw } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../domain/rbac';
import type { AppDatabaseState, MetodePembayaran, UserProfile, UserRole } from '../domain/types';

const ALL_METHODS: MetodePembayaran[] = ['Tunai', 'Transfer Bank', 'QRIS', 'Lainnya'];

export function ManajemenPenggunaView() {
  const { data, saveUserProfile } = useAppStore();
  const [editing, setEditing] = useState<UserProfile | null>(null);

  const openNew = () => {
    setEditing({
      id: '',
      uid: '',
      nama: '',
      email: '',
      telepon: '',
      role: 'bendahara',
      unitIds: [data.units[0]?.id ?? 'unit-mi'],
      kelasId: '',
      siswaIds: [],
      aktif: true,
    });
  };

  const toggleItem = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await saveUserProfile(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Manajemen Pengguna & Hak Akses (RBAC 7 Peran)</h2>
          <p className="text-xs text-slate-500">
            Atur peran pengguna, batasan akses per unit pendidikan, dan tautan multi-anak untuk akun Wali Murid.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Tambah Pengguna
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-slate-900">
            {editing.id ? 'Edit Hak Akses Pengguna' : 'Tambah Akun Pengguna Baru'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
              <input required value={editing.nama} onChange={(e) => setEditing({ ...editing, nama: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input type="email" required value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Telepon</label>
              <input value={editing.telepon} onChange={(e) => setEditing({ ...editing, telepon: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Peran RBAC</label>
              <select value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value as UserRole })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-700">Akses Unit Pendidikan ({editing.unitIds.length} dipilih)</p>
            <div className="flex flex-wrap gap-3">
              {data.units.map((u) => (
                <label key={u.id} className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={editing.unitIds.includes(u.id)}
                    onChange={() => setEditing({ ...editing, unitIds: toggleItem(editing.unitIds, u.id) })}
                  />
                  {u.kode} — {u.nama}
                </label>
              ))}
            </div>
          </div>

          {editing.role === 'wali_kelas' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas Binaan (Wali Kelas)</label>
              <select value={editing.kelasId} onChange={(e) => setEditing({ ...editing, kelasId: e.target.value })} className="w-full max-w-sm px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option value="">Pilih Kelas</option>
                {data.kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </div>
          )}

          {editing.role === 'wali_murid' && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">Tautkan Anak / Siswa (Mendukung Lebih dari 1 Siswa Lintas Unit)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-3 bg-slate-50 border border-slate-200 rounded-lg">
                {data.siswa.map((s) => (
                  <label key={s.id} className="inline-flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={editing.siswaIds.includes(s.id)}
                      onChange={() => setEditing({ ...editing, siswaIds: toggleItem(editing.siswaIds, s.id) })}
                    />
                    {s.namaLengkap} ({s.nis})
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">Simpan Pengguna</button>
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg">Batal</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Nama · Email</th>
                <th className="py-3 px-4 font-semibold">Peran RBAC</th>
                <th className="py-3 px-4 font-semibold">Cakupan Unit / Anak Terhubung</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.users.map((u) => {
                const unitCodes = u.unitIds
                  .map((id) => data.units.find((x) => x.id === id)?.kode)
                  .filter(Boolean)
                  .join(', ');
                const anakNames = u.siswaIds
                  .map((id) => data.siswa.find((x) => x.id === id)?.namaLengkap)
                  .filter(Boolean)
                  .join(', ');
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{u.nama}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0F2140]">{ROLE_LABELS[u.role]}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {u.role === 'wali_murid'
                        ? anakNames || 'Belum ditautkan'
                        : unitCodes || 'Semua Unit'}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs font-semibold ${u.aktif ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {u.aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => setEditing(u)} className="text-xs font-semibold text-[#0F2140] hover:underline">
                        Atur Akses
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function PengaturanAplikasiView() {
  const { data, authMode, updateYayasan, restoreFromBackup, resetDemoDatabase, pushToast } = useAppStore();
  const [form, setForm] = useState(data.yayasan);

  const toggleMethod = (m: MetodePembayaran) => {
    const exists = form.metodePembayaranAktif.includes(m);
    const next = exists
      ? form.metodePembayaranAktif.filter((x) => x !== m)
      : [...form.metodePembayaranAktif, m];
    if (next.length === 0) return;
    setForm({ ...form, metodePembayaranAktif: next });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateYayasan(form);
  };

  const handleDownloadBackup = () => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SIPTS_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Backup Database Diunduh', 'File cadangan JSON lengkap seluruh unit berhasil disimpan.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppDatabaseState;
      if (!parsed.yayasan || !Array.isArray(parsed.units) || !Array.isArray(parsed.siswa)) {
        pushToast('error', 'Format Backup Tidak Valid', 'Pastikan file berasal dari fitur Backup Database SIPTS.');
        return;
      }
      await restoreFromBackup(parsed);
    } catch {
      pushToast('error', 'Gagal Membaca File Backup', 'File JSON tidak dapat diproses.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Konfigurasi Penomoran & Format */}
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">Konfigurasi Penomoran, Metode & Format</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-pref-byr" className="block text-xs font-semibold text-slate-700 mb-1">Prefix Nomor Pembayaran</label>
              <input id="cfg-pref-byr" required value={form.prefixPembayaran} onChange={(e) => setForm({ ...form, prefixPembayaran: e.target.value.toUpperCase() })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label htmlFor="cfg-pref-tab" className="block text-xs font-semibold text-slate-700 mb-1">Prefix Nomor Tabungan</label>
              <input id="cfg-pref-tab" required value={form.prefixTabungan} onChange={(e) => setForm({ ...form, prefixTabungan: e.target.value.toUpperCase() })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div>
            <label htmlFor="cfg-tgl" className="block text-xs font-semibold text-slate-700 mb-1">Format Tanggal Aplikasi</label>
            <select
              id="cfg-tgl"
              value={form.formatTanggal}
              onChange={(e) => setForm({ ...form, formatTanggal: e.target.value as typeof form.formatTanggal })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              <option value="DD MMM YYYY">14 Des 2026 (DD MMM YYYY)</option>
              <option value="DD/MM/YYYY">14/12/2026 (DD/MM/YYYY)</option>
              <option value="YYYY-MM-DD">2026-12-14 (YYYY-MM-DD)</option>
            </select>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Metode Pembayaran Aktif</p>
            <div className="flex flex-wrap gap-4">
              {ALL_METHODS.map((m) => (
                <label key={m} className="inline-flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.metodePembayaranAktif.includes(m)}
                    onChange={() => toggleMethod(m)}
                  />
                  {m}
                </label>
              ))}
            </div>
          </div>

          <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg">
            Simpan Pengaturan
          </button>
        </form>

        {/* Backup & Pemulihan Database */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">Backup & Pemulihan Database</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unduh salinan lengkap seluruh tabel yayasan (master data, transaksi, tabungan, audit log) atau pulihkan dari arsip cadangan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg"
            >
              <Download className="w-4 h-4" />
              Unduh Backup Database (.json)
            </button>
            {authMode === 'demo' && (
              <button
                type="button"
                onClick={resetDemoDatabase}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Data Demo
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200">
            <label htmlFor="restore-json" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pulihkan Database dari File Backup (.json)
            </label>
            <div className="flex items-center gap-3">
              <Upload className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                id="restore-json"
                type="file"
                accept=".json"
                onChange={handleRestoreFile}
                className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-white file:text-slate-700 hover:file:bg-slate-50"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Audit Trail Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#0F2140]" />
          <h2 className="font-display text-sm font-bold text-slate-900">Audit Trail Transaksi & Aktivitas Sistem</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Waktu</th>
                <th className="py-3 px-4 font-semibold">Pengguna</th>
                <th className="py-3 px-4 font-semibold">Modul · Aksi</th>
                <th className="py-3 px-4 font-semibold">Detail Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.auditLogs.slice(0, 20).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">{log.waktu}</td>
                  <td className="py-2.5 px-4 font-semibold text-slate-800 whitespace-nowrap">{log.userNama}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap text-[#0F2140] font-medium">{log.modul} · {log.aksi}</td>
                  <td className="py-2.5 px-4 text-slate-600">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ProfilPenggunaView() {
  const { data, currentUser, updateOwnProfile } = useAppStore();
  const [nama, setNama] = useState(currentUser?.nama ?? '');
  const [telepon, setTelepon] = useState(currentUser?.telepon ?? '');

  if (!currentUser) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateOwnProfile(nama, telepon);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-6">
      <div>
        <h2 className="font-display text-base font-bold text-slate-900">Profil Pengguna & Hak Akses</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Peran aktif: <strong className="text-[#0F2140]">{ROLE_LABELS[currentUser.role]}</strong> — {ROLE_DESCRIPTIONS[currentUser.role]}
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-700 mb-1">Email Akun</label>
          <input id="prof-email" disabled value={currentUser.email} className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-500" />
        </div>
        <div>
          <label htmlFor="prof-nama" className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
          <input id="prof-nama" required value={nama} onChange={(e) => setNama(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label htmlFor="prof-telp" className="block text-xs font-semibold text-slate-700 mb-1">Nomor Telepon</label>
          <input id="prof-telp" value={telepon} onChange={(e) => setTelepon(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-800">Unit Pendidikan Diizinkan:</p>
          <p>
            {currentUser.unitIds.length === 0
              ? 'Semua Unit Pendidikan Yayasan'
              : currentUser.unitIds
                  .map((id) => data.units.find((u) => u.id === id)?.nama)
                  .filter(Boolean)
                  .join(' · ')}
          </p>
        </div>
        <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg">
          Simpan Perubahan Profil
        </button>
      </form>
    </div>
  );
}
