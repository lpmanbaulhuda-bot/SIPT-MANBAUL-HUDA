import React, { useMemo, useState } from 'react';
import { Plus, Upload, Download, Search, Pencil, History, X } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { validateStudentImportRows, type StudentImportValidationResult } from '../domain/financeEngine';
import {
  canEditSettings,
  canManageMasterStudents,
  canManageUnits,
  filterByUserScope,
  isFoundationWideRole,
} from '../domain/rbac';
import { downloadStudentImportTemplate, parseStudentExcelFile } from '../utils/exportUtils';
import type { Kelas, Siswa, TahunPelajaran, UnitPendidikan } from '../domain/types';

export function MasterYayasanView() {
  const { data, currentUser, updateYayasan } = useAppStore();
  const [form, setForm] = useState(data.yayasan);
  const canEdit = currentUser ? canEditSettings(currentUser.role) : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    await updateYayasan(form);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-base font-bold text-slate-900">Identitas Yayasan Pendidikan</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Informasi yayasan tampil otomatis pada kop bukti pembayaran, buku tabungan, dan laporan keuangan resmi.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="yayasan-nama" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Yayasan
            </label>
            <input
              id="yayasan-nama"
              type="text"
              required
              disabled={!canEdit}
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label htmlFor="yayasan-singkatan" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Singkatan / Nama Singkat
            </label>
            <input
              id="yayasan-singkatan"
              type="text"
              disabled={!canEdit}
              value={form.singkatan}
              onChange={(e) => setForm({ ...form, singkatan: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label htmlFor="yayasan-pimpinan" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Pimpinan Yayasan
            </label>
            <input
              id="yayasan-pimpinan"
              type="text"
              required
              disabled={!canEdit}
              value={form.pimpinan}
              onChange={(e) => setForm({ ...form, pimpinan: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label htmlFor="yayasan-telp" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nomor Telepon
            </label>
            <input
              id="yayasan-telp"
              type="text"
              required
              disabled={!canEdit}
              value={form.telepon}
              onChange={(e) => setForm({ ...form, telepon: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label htmlFor="yayasan-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Resmi
            </label>
            <input
              id="yayasan-email"
              type="email"
              required
              disabled={!canEdit}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="yayasan-alamat" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alamat Lengkap
            </label>
            <textarea
              id="yayasan-alamat"
              rows={3}
              required
              disabled={!canEdit}
              value={form.alamat}
              onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
        </div>

        {canEdit && (
          <div className="pt-2">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg transition-colors"
            >
              Simpan Profil Yayasan
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

export function MasterUnitView() {
  const { data, currentUser, saveUnit } = useAppStore();
  const [editing, setEditing] = useState<UnitPendidikan | null>(null);
  const [showForm, setShowForm] = useState(false);
  const canEdit = currentUser ? canManageUnits(currentUser.role) : false;

  const openNew = () => {
    setEditing({
      id: '',
      kode: '',
      nama: '',
      jenis: '',
      alamat: '',
      kepalaUnit: '',
      telepon: '',
      aktif: true,
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await saveUnit({ ...editing, kode: editing.kode.trim().toUpperCase() });
    setShowForm(false);
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Daftar Unit Pendidikan</h2>
          <p className="text-xs text-slate-500">Satu database terpusat dengan pemisahan operasional berdasarkan unit_id.</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Tambah Unit
          </button>
        )}
      </div>

      {showForm && editing && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-slate-900">
            {editing.id ? 'Edit Unit Pendidikan' : 'Tambah Unit Pendidikan Baru'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="unit-kode" className="block text-xs font-semibold text-slate-700 mb-1">Kode Unit</label>
              <input
                id="unit-kode"
                required
                value={editing.kode}
                onChange={(e) => setEditing({ ...editing, kode: e.target.value })}
                placeholder="mis. MTS"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="unit-nama" className="block text-xs font-semibold text-slate-700 mb-1">Nama Unit Pendidikan</label>
              <input
                id="unit-nama"
                required
                value={editing.nama}
                onChange={(e) => setEditing({ ...editing, nama: e.target.value })}
                placeholder="mis. MTs Manbaul Huda"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="unit-jenis" className="block text-xs font-semibold text-slate-700 mb-1">Jenis Pendidikan</label>
              <input
                id="unit-jenis"
                required
                value={editing.jenis}
                onChange={(e) => setEditing({ ...editing, jenis: e.target.value })}
                placeholder="Madrasah Tsanawiyah"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="unit-kepala" className="block text-xs font-semibold text-slate-700 mb-1">Kepala Unit</label>
              <input
                id="unit-kepala"
                required
                value={editing.kepalaUnit}
                onChange={(e) => setEditing({ ...editing, kepalaUnit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="unit-telp" className="block text-xs font-semibold text-slate-700 mb-1">Nomor Telepon</label>
              <input
                id="unit-telp"
                required
                value={editing.telepon}
                onChange={(e) => setEditing({ ...editing, telepon: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="unit-alamat" className="block text-xs font-semibold text-slate-700 mb-1">Alamat Unit</label>
              <input
                id="unit-alamat"
                required
                value={editing.alamat}
                onChange={(e) => setEditing({ ...editing, alamat: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-end">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 pb-2">
                <input
                  type="checkbox"
                  checked={editing.aktif}
                  onChange={(e) => setEditing({ ...editing, aktif: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Unit berstatus aktif
              </label>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">
              Simpan Unit
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Kode</th>
                <th className="py-3 px-4 font-semibold">Nama & Jenis Unit</th>
                <th className="py-3 px-4 font-semibold">Kepala Unit</th>
                <th className="py-3 px-4 font-semibold">Telepon</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.units.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F2140]">{u.kode}</td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{u.nama}</p>
                    <p className="text-xs text-slate-500">{u.jenis} · {u.alamat}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{u.kepalaUnit}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{u.telepon}</td>
                  <td className="py-3 px-4">
                    <span className={`text-xs font-semibold ${u.aktif ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {u.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(u);
                          setShowForm(true);
                        }}
                        aria-label={`Edit unit ${u.nama}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2140] hover:underline"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function MasterTahunView() {
  const { data, currentUser, selectedUnitId, saveTahunPelajaran } = useAppStore();
  const [form, setForm] = useState<TahunPelajaran | null>(null);

  const scoped = useMemo(
    () => (currentUser ? filterByUserScope(data.tahunPelajaran, currentUser, selectedUnitId) : []),
    [currentUser, data.tahunPelajaran, selectedUnitId],
  );

  const accessibleUnits = currentUser && isFoundationWideRole(currentUser.role)
    ? data.units
    : data.units.filter((u) => currentUser?.unitIds.includes(u.id));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    await saveTahunPelajaran(form);
    setForm(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Data Tahun Pelajaran</h2>
          <p className="text-xs text-slate-500">Mendukung beberapa tahun pelajaran serta penyimpanan riwayat tahun sebelumnya.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setForm({
              id: '',
              nama: '2027/2028',
              unitId: accessibleUnits[0]?.id ?? 'unit-mi',
              tanggalMulai: '2027-07-12',
              tanggalSelesai: '2028-06-18',
              aktif: false,
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Tambah Tahun Pelajaran
        </button>
      </div>

      {form && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="tp-nama" className="block text-xs font-semibold text-slate-700 mb-1">Tahun Pelajaran</label>
              <input
                id="tp-nama"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="tp-unit" className="block text-xs font-semibold text-slate-700 mb-1">Unit Pendidikan</label>
              <select
                id="tp-unit"
                value={form.unitId}
                onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {accessibleUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tp-mulai" className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Mulai</label>
              <input
                id="tp-mulai"
                type="date"
                required
                value={form.tanggalMulai}
                onChange={(e) => setForm({ ...form, tanggalMulai: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="tp-selesai" className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Selesai</label>
              <input
                id="tp-selesai"
                type="date"
                required
                value={form.tanggalSelesai}
                onChange={(e) => setForm({ ...form, tanggalSelesai: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.aktif}
              onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
            />
            Tetapkan sebagai tahun pelajaran aktif pada unit ini
          </label>
          <div className="flex items-center gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">
              Simpan
            </button>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Tahun Pelajaran</th>
                <th className="py-3 px-4 font-semibold">Unit Pendidikan</th>
                <th className="py-3 px-4 font-semibold">Periode</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scoped.map((tp) => {
                const unit = data.units.find((u) => u.id === tp.unitId);
                return (
                  <tr key={tp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">{tp.nama}</td>
                    <td className="py-3 px-4 text-slate-700">{unit?.nama ?? '-'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                      {tp.tanggalMulai} s/d {tp.tanggalSelesai}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs font-semibold ${tp.aktif ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {tp.aktif ? 'Aktif' : 'Arsip / Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setForm(tp)}
                        className="text-xs font-semibold text-[#0F2140] hover:underline"
                      >
                        Edit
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

export function MasterKelasView() {
  const { data, currentUser, selectedUnitId, saveKelas } = useAppStore();
  const [form, setForm] = useState<Kelas | null>(null);
  const canEdit = currentUser ? canManageMasterStudents(currentUser.role) : false;

  const scoped = useMemo(
    () => (currentUser ? filterByUserScope(data.kelas, currentUser, selectedUnitId) : []),
    [currentUser, data.kelas, selectedUnitId],
  );

  const accessibleUnits = currentUser && isFoundationWideRole(currentUser.role)
    ? data.units
    : data.units.filter((u) => currentUser?.unitIds.includes(u.id));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    await saveKelas(form);
    setForm(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Data Kelas & Rombongan Belajar</h2>
          <p className="text-xs text-slate-500">Pengaturan rombongan belajar, wali kelas, dan kapasitas per unit dan tahun pelajaran.</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              const uId = accessibleUnits[0]?.id ?? 'unit-mi';
              const tp = data.tahunPelajaran.find((t) => t.unitId === uId && t.aktif) ?? data.tahunPelajaran[0];
              setForm({
                id: '',
                nama: '',
                tingkat: '',
                unitId: uId,
                tahunPelajaranId: tp?.id ?? '',
                waliKelas: '',
                kapasitas: 28,
              });
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Tambah Kelas
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="kls-unit" className="block text-xs font-semibold text-slate-700 mb-1">Unit Pendidikan</label>
              <select
                id="kls-unit"
                value={form.unitId}
                onChange={(e) => {
                  const uId = e.target.value;
                  const tp = data.tahunPelajaran.find((t) => t.unitId === uId);
                  setForm({ ...form, unitId: uId, tahunPelajaranId: tp?.id ?? '' });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {accessibleUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="kls-tp" className="block text-xs font-semibold text-slate-700 mb-1">Tahun Pelajaran</label>
              <select
                id="kls-tp"
                value={form.tahunPelajaranId}
                onChange={(e) => setForm({ ...form, tahunPelajaranId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {data.tahunPelajaran
                  .filter((t) => t.unitId === form.unitId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>{t.nama}</option>
                  ))}
              </select>
            </div>
            <div>
              <label htmlFor="kls-nama" className="block text-xs font-semibold text-slate-700 mb-1">Nama Kelas</label>
              <input
                id="kls-nama"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="mis. Kelas 4A"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="kls-tingkat" className="block text-xs font-semibold text-slate-700 mb-1">Tingkat</label>
              <input
                id="kls-tingkat"
                required
                value={form.tingkat}
                onChange={(e) => setForm({ ...form, tingkat: e.target.value })}
                placeholder="mis. Kelas 4"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="kls-wali" className="block text-xs font-semibold text-slate-700 mb-1">Wali Kelas</label>
              <input
                id="kls-wali"
                required
                value={form.waliKelas}
                onChange={(e) => setForm({ ...form, waliKelas: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="kls-kapasitas" className="block text-xs font-semibold text-slate-700 mb-1">Kapasitas</label>
              <input
                id="kls-kapasitas"
                type="number"
                min={1}
                max={200}
                required
                value={form.kapasitas}
                onChange={(e) => setForm({ ...form, kapasitas: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">
              Simpan Kelas
            </button>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Nama Kelas · Tingkat</th>
                <th className="py-3 px-4 font-semibold">Unit · Tahun Pelajaran</th>
                <th className="py-3 px-4 font-semibold">Wali Kelas</th>
                <th className="py-3 px-4 font-semibold text-right">Terisi / Kapasitas</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scoped.map((k) => {
                const unit = data.units.find((u) => u.id === k.unitId);
                const tp = data.tahunPelajaran.find((t) => t.id === k.tahunPelajaranId);
                const terisi = data.penempatanSiswa.filter((p) => p.kelasId === k.id && p.status === 'aktif').length;
                return (
                  <tr key={k.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{k.nama}</p>
                      <p className="text-xs text-slate-500">{k.tingkat}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {unit?.kode} · {tp?.nama ?? '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{k.waliKelas}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {terisi} / {k.kapasitas}
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setForm(k)}
                          className="text-xs font-semibold text-[#0F2140] hover:underline"
                        >
                          Edit
                        </button>
                      </td>
                    )}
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

export function MasterSiswaView() {
  const { data, currentUser, selectedUnitId, saveSiswaWithPlacement, importSiswaBatch, savePenempatan, pushToast } =
    useAppStore();
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [historySiswa, setHistorySiswa] = useState<Siswa | null>(null);
  const [editingSiswa, setEditingSiswa] = useState<Siswa | null>(null);
  const [placementKelasId, setPlacementKelasId] = useState('');
  const [placementTpId, setPlacementTpId] = useState('');

  // Import state
  const [importUnitId, setImportUnitId] = useState('unit-mi');
  const [importKelasId, setImportKelasId] = useState('kls-mi-1a');
  const [importResult, setImportResult] = useState<StudentImportValidationResult | null>(null);

  const canEdit = currentUser ? canManageMasterStudents(currentUser.role) : false;

  const studentClassMap = useMemo(() => {
    const map = new Map<string, string>();
    data.penempatanSiswa.forEach((p) => {
      if (p.status === 'aktif') map.set(p.siswaId, p.kelasId);
    });
    return map;
  }, [data.penempatanSiswa]);

  const scopedSiswa = useMemo(() => {
    if (!currentUser) return [];
    const base = filterByUserScope(data.siswa, currentUser, selectedUnitId, {
      entityType: 'siswa',
      studentClassMap,
    });
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.namaLengkap.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q),
    );
  }, [currentUser, data.siswa, search, selectedUnitId, studentClassMap]);

  const accessibleUnits = currentUser && isFoundationWideRole(currentUser.role)
    ? data.units
    : data.units.filter((u) => currentUser?.unitIds.includes(u.id));

  const openCreateStudent = () => {
    const uId = selectedUnitId !== 'ALL' ? selectedUnitId : accessibleUnits[0]?.id ?? 'unit-mi';
    const tp = data.tahunPelajaran.find((t) => t.unitId === uId && t.aktif) ?? data.tahunPelajaran[0];
    const kls = data.kelas.find((k) => k.unitId === uId && k.tahunPelajaranId === tp?.id);
    setEditingSiswa({
      id: '',
      nis: '',
      nisn: '',
      namaLengkap: '',
      jenisKelamin: 'L',
      tempatLahir: 'Bandung',
      tanggalLahir: '2019-01-01',
      alamat: '',
      namaAyah: '',
      namaIbu: '',
      teleponWali: '',
      status: 'aktif',
      unitId: uId,
      waliUserId: '',
    });
    setPlacementTpId(tp?.id ?? '');
    setPlacementKelasId(kls?.id ?? '');
    setShowAddModal(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSiswa) return;
    // Duplicate NIS guard
    const dupNis = data.siswa.some(
      (s) => s.id !== editingSiswa.id && s.nis.toLowerCase() === editingSiswa.nis.trim().toLowerCase(),
    );
    if (dupNis) {
      pushToast('error', 'NIS Duplikat', `NIS ${editingSiswa.nis} sudah terdaftar di database.`);
      return;
    }

    await saveSiswaWithPlacement(
      { ...editingSiswa, nis: editingSiswa.nis.trim(), namaLengkap: editingSiswa.namaLengkap.trim() },
      !editingSiswa.id && placementKelasId && placementTpId
        ? {
            unitId: editingSiswa.unitId,
            tahunPelajaranId: placementTpId,
            kelasId: placementKelasId,
            tanggalDaftar: new Date().toISOString().slice(0, 10),
          }
        : undefined,
    );
    setShowAddModal(false);
    setEditingSiswa(null);
  };

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const rawRows = await parseStudentExcelFile(file);
    const mapped = rawRows.map((r) => ({
      nis: r['nis'] || '',
      nisn: r['nisn'] || '',
      namaLengkap: r['nama lengkap'] || r['nama'] || '',
      jenisKelamin: r['jenis kelamin (l/p)'] || r['jenis kelamin'] || r['jk'] || '',
      tempatLahir: r['tempat lahir'] || '',
      tanggalLahir: r['tanggal lahir (yyyy-mm-dd)'] || r['tanggal lahir'] || '',
      alamat: r['alamat'] || '',
      namaAyah: r['nama ayah'] || '',
      namaIbu: r['nama ibu'] || '',
      teleponWali: r['nomor telepon wali'] || r['telepon wali'] || '',
    }));
    const validated = validateStudentImportRows(mapped, data.siswa);
    setImportResult(validated);
  };

  const confirmImportExcel = async () => {
    if (!importResult || importResult.validRows.length === 0) return;
    const tp = data.tahunPelajaran.find((t) => t.unitId === importUnitId && t.aktif) ?? data.tahunPelajaran[0];
    await importSiswaBatch(importResult.validRows, importUnitId, tp?.id ?? '', importKelasId);
    setShowImportModal(false);
    setImportResult(null);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari siswa berdasarkan NIS, NISN, atau nama..."
            aria-label="Cari siswa"
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2140]/20"
          />
        </div>
        {canEdit && (
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setImportResult(null);
                setShowImportModal(true);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              Import Excel
            </button>
            <button
              type="button"
              onClick={openCreateStudent}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Siswa
            </button>
          </div>
        )}
      </div>

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">NIS · NISN</th>
                <th className="py-3 px-4 font-semibold">Nama Lengkap · JK</th>
                <th className="py-3 px-4 font-semibold">Unit · Kelas Aktif</th>
                <th className="py-3 px-4 font-semibold">Orang Tua / Wali</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedSiswa.map((sw) => {
                const unit = data.units.find((u) => u.id === sw.unitId);
                const activePnp = data.penempatanSiswa.find((p) => p.siswaId === sw.id && p.status === 'aktif');
                const kls = data.kelas.find((k) => k.id === activePnp?.kelasId);
                return (
                  <tr key={sw.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-mono text-xs font-semibold text-slate-900">{sw.nis}</p>
                      <p className="font-mono text-[11px] text-slate-500">{sw.nisn || '-'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{sw.namaLengkap}</p>
                      <p className="text-xs text-slate-500">
                        {sw.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'} · {sw.tempatLahir}, {sw.tanggalLahir}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800">{unit?.kode ?? '-'} — {kls?.nama ?? 'Belum ditempatkan'}</p>
                      <p className="text-xs text-slate-500">{unit?.nama ?? '-'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-800">{sw.namaAyah} / {sw.namaIbu}</p>
                      <p className="font-mono text-xs text-slate-500">{sw.teleponWali}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs font-semibold capitalize ${sw.status === 'aktif' ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {sw.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setHistorySiswa(sw)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0F2140]"
                      >
                        <History className="w-3.5 h-3.5" />
                        Penempatan
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSiswa(sw);
                            setShowAddModal(true);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2140] hover:underline"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {scopedSiswa.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                    Tidak ada data siswa yang cocok dengan filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {showAddModal && editingSiswa && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingSiswa.id ? 'Edit Data Induk Siswa' : 'Pendaftaran Siswa Baru'}
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)} aria-label="Tutup modal" className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sw-nis" className="block text-xs font-semibold text-slate-700 mb-1">NIS *</label>
                  <input id="sw-nis" required value={editingSiswa.nis} onChange={(e) => setEditingSiswa({ ...editingSiswa, nis: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="sw-nisn" className="block text-xs font-semibold text-slate-700 mb-1">NISN</label>
                  <input id="sw-nisn" value={editingSiswa.nisn} onChange={(e) => setEditingSiswa({ ...editingSiswa, nisn: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="sw-nama" className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                  <input id="sw-nama" required value={editingSiswa.namaLengkap} onChange={(e) => setEditingSiswa({ ...editingSiswa, namaLengkap: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="sw-jk" className="block text-xs font-semibold text-slate-700 mb-1">Jenis Kelamin</label>
                  <select id="sw-jk" value={editingSiswa.jenisKelamin} onChange={(e) => setEditingSiswa({ ...editingSiswa, jenisKelamin: e.target.value as 'L' | 'P' })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sw-status" className="block text-xs font-semibold text-slate-700 mb-1">Status Siswa</label>
                  <select id="sw-status" value={editingSiswa.status} onChange={(e) => setEditingSiswa({ ...editingSiswa, status: e.target.value as Siswa['status'] })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                    <option value="aktif">Aktif</option>
                    <option value="lulus">Lulus</option>
                    <option value="pindah">Pindah</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sw-tempat" className="block text-xs font-semibold text-slate-700 mb-1">Tempat Lahir</label>
                  <input id="sw-tempat" value={editingSiswa.tempatLahir} onChange={(e) => setEditingSiswa({ ...editingSiswa, tempatLahir: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="sw-tgllahir" className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Lahir</label>
                  <input id="sw-tgllahir" type="date" value={editingSiswa.tanggalLahir} onChange={(e) => setEditingSiswa({ ...editingSiswa, tanggalLahir: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="sw-ayah" className="block text-xs font-semibold text-slate-700 mb-1">Nama Ayah</label>
                  <input id="sw-ayah" value={editingSiswa.namaAyah} onChange={(e) => setEditingSiswa({ ...editingSiswa, namaAyah: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="sw-ibu" className="block text-xs font-semibold text-slate-700 mb-1">Nama Ibu</label>
                  <input id="sw-ibu" value={editingSiswa.namaIbu} onChange={(e) => setEditingSiswa({ ...editingSiswa, namaIbu: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="sw-telp" className="block text-xs font-semibold text-slate-700 mb-1">Nomor Telepon Wali</label>
                  <input id="sw-telp" value={editingSiswa.teleponWali} onChange={(e) => setEditingSiswa({ ...editingSiswa, teleponWali: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="sw-unit" className="block text-xs font-semibold text-slate-700 mb-1">Unit Pendidikan</label>
                  <select
                    id="sw-unit"
                    value={editingSiswa.unitId}
                    onChange={(e) => {
                      const uId = e.target.value;
                      setEditingSiswa({ ...editingSiswa, unitId: uId });
                      const tp = data.tahunPelajaran.find((t) => t.unitId === uId && t.aktif) ?? data.tahunPelajaran.find((t) => t.unitId === uId);
                      const kls = data.kelas.find((k) => k.unitId === uId);
                      setPlacementTpId(tp?.id ?? '');
                      setPlacementKelasId(kls?.id ?? '');
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    {accessibleUnits.map((u) => (
                      <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>
                    ))}
                  </select>
                </div>
                {!editingSiswa.id && (
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                    <div>
                      <label htmlFor="sw-tp" className="block text-xs font-semibold text-slate-700 mb-1">Penempatan Tahun Pelajaran</label>
                      <select id="sw-tp" value={placementTpId} onChange={(e) => setPlacementTpId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                        {data.tahunPelajaran.filter((t) => t.unitId === editingSiswa.unitId).map((t) => (
                          <option key={t.id} value={t.id}>{t.nama}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="sw-kls" className="block text-xs font-semibold text-slate-700 mb-1">Penempatan Kelas Awal</label>
                      <select id="sw-kls" value={placementKelasId} onChange={(e) => setPlacementKelasId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                        {data.kelas.filter((k) => k.unitId === editingSiswa.unitId).map((k) => (
                          <option key={k.id} value={k.id}>{k.nama}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label htmlFor="sw-alamat" className="block text-xs font-semibold text-slate-700 mb-1">Alamat</label>
                  <input id="sw-alamat" value={editingSiswa.alamat} onChange={(e) => setEditingSiswa({ ...editingSiswa, alamat: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg">
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">
                  Simpan Data Siswa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Placement History Modal */}
      {historySiswa && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">Riwayat Penempatan Kelas</h3>
                <p className="text-xs text-slate-500">{historySiswa.namaLengkap} · NIS {historySiswa.nis}</p>
              </div>
              <button type="button" onClick={() => setHistorySiswa(null)} aria-label="Tutup riwayat" className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {data.penempatanSiswa
                .filter((p) => p.siswaId === historySiswa.id)
                .map((p) => {
                  const unit = data.units.find((u) => u.id === p.unitId);
                  const tp = data.tahunPelajaran.find((t) => t.id === p.tahunPelajaranId);
                  const kls = data.kelas.find((k) => k.id === p.kelasId);
                  return (
                    <div key={p.id} className="p-3.5 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{unit?.kode} — {kls?.nama ?? '-'}</p>
                        <p className="text-xs text-slate-500">Tahun Pelajaran {tp?.nama ?? '-'} · Daftar {p.tanggalDaftar}</p>
                      </div>
                      <span className={`text-xs font-semibold capitalize ${p.status === 'aktif' ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {p.status.replace('_', ' ')}
                      </span>
                    </div>
                  );
                })}
            </div>
            {canEdit && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const klsId = String(fd.get('kelasId') ?? '');
                  const tpId = String(fd.get('tpId') ?? '');
                  if (!klsId || !tpId) return;
                  await savePenempatan({
                    id: '',
                    siswaId: historySiswa.id,
                    unitId: historySiswa.unitId,
                    tahunPelajaranId: tpId,
                    kelasId: klsId,
                    tanggalDaftar: new Date().toISOString().slice(0, 10),
                    status: 'aktif',
                  });
                }}
                className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Pelajaran</label>
                  <select name="tpId" className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg">
                    {data.tahunPelajaran.filter((t) => t.unitId === historySiswa.unitId).map((t) => (
                      <option key={t.id} value={t.id}>{t.nama}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas Baru / Kenaikan</label>
                  <select name="kelasId" className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg">
                    {data.kelas.filter((k) => k.unitId === historySiswa.unitId).map((k) => (
                      <option key={k.id} value={k.id}>{k.nama}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="px-3 py-2 text-xs font-semibold text-white bg-[#0F2140] rounded-lg">
                  Simpan Penempatan
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Import Data Siswa Excel Modal */}
      {showImportModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">Import Data Siswa dari Excel (.xlsx)</h3>
                <p className="text-xs text-slate-500">Validasi otomatis kolom wajib dan pencegahan NIS/NISN duplikat sebelum disimpan.</p>
              </div>
              <button type="button" onClick={() => setShowImportModal(false)} aria-label="Tutup import" className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-900">Langkah 1: Unduh Template Excel Resmi</p>
                <p className="mt-0.5">Isi data siswa sesuai kolom template lalu unggah kembali di bawah ini.</p>
              </div>
              <button
                type="button"
                onClick={downloadStudentImportTemplate}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F2140] bg-white border border-slate-300 hover:bg-slate-100 rounded-lg whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download Template Excel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="imp-unit" className="block text-xs font-semibold text-slate-700 mb-1">Unit Tujuan</label>
                <select
                  id="imp-unit"
                  value={importUnitId}
                  onChange={(e) => {
                    const uId = e.target.value;
                    setImportUnitId(uId);
                    const firstKls = data.kelas.find((k) => k.unitId === uId);
                    setImportKelasId(firstKls?.id ?? '');
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {accessibleUnits.map((u) => (
                    <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="imp-kelas" className="block text-xs font-semibold text-slate-700 mb-1">Penempatan Kelas</label>
                <select
                  id="imp-kelas"
                  value={importKelasId}
                  onChange={(e) => setImportKelasId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {data.kelas.filter((k) => k.unitId === importUnitId).map((k) => (
                    <option key={k.id} value={k.id}>{k.nama}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="imp-file" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Langkah 2: Pilih File Excel (.xlsx / .xls)
              </label>
              <input
                id="imp-file"
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelFile}
                className="w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0F2140] file:text-white hover:file:bg-[#162D54]"
              />
            </div>

            {importResult && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center gap-6 text-xs font-semibold">
                  <span className="text-emerald-700">Siap Diimpor: {importResult.validRows.length} baris</span>
                  <span className="text-red-700">Gagal Validasi: {importResult.failedRows.length} baris</span>
                </div>

                {importResult.failedRows.length > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-1.5">
                    <p className="text-xs font-bold text-red-800">Daftar Baris Gagal & Alasannya:</p>
                    {importResult.failedRows.map((f) => (
                      <p key={`${f.rowNumber}-${f.nis}`} className="text-xs text-red-700">
                        Baris {f.rowNumber} ({f.nis} / {f.nama}): {f.alasan}
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowImportModal(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={importResult.validRows.length === 0}
                    onClick={() => void confirmImportExcel()}
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] disabled:opacity-50 rounded-lg"
                  >
                    Simpan {importResult.validRows.length} Data Valid
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
