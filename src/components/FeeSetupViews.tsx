import React, { useMemo, useState } from 'react';
import { Plus, Check, X as XIcon, Layers } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah } from '../domain/financeEngine';
import {
  canApproveDiscount,
  canManagePayments,
  filterByUserScope,
  isFoundationWideRole,
} from '../domain/rbac';
import type { JenisPembayaran, PotonganSiswa, TarifPembayaran } from '../domain/types';

export function JenisPembayaranView() {
  const { data, currentUser, selectedUnitId, saveJenisPembayaran } = useAppStore();
  const [form, setForm] = useState<JenisPembayaran | null>(null);
  const canEdit = currentUser ? canManagePayments(currentUser.role) || currentUser.role === 'admin_yayasan' : false;

  const scoped = useMemo(
    () => (currentUser ? filterByUserScope(data.jenisPembayaran, currentUser, selectedUnitId) : []),
    [currentUser, data.jenisPembayaran, selectedUnitId],
  );

  const accessibleUnits = currentUser && isFoundationWideRole(currentUser.role)
    ? data.units
    : data.units.filter((u) => currentUser?.unitIds.includes(u.id));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    await saveJenisPembayaran({ ...form, kode: form.kode.trim().toUpperCase() });
    setForm(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Master Jenis Pembayaran</h2>
          <p className="text-xs text-slate-500">Pembayaran rutin (SPP bulanan, infaq) dan nonrutin (pendaftaran, seragam, buku, ujian, kegiatan).</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              const uId = selectedUnitId !== 'ALL' ? selectedUnitId : accessibleUnits[0]?.id ?? 'unit-mi';
              const tp = data.tahunPelajaran.find((t) => t.unitId === uId && t.aktif) ?? data.tahunPelajaran[0];
              setForm({
                id: '',
                kode: '',
                nama: '',
                unitId: uId,
                tahunPelajaranId: tp?.id ?? '',
                nominalTarif: 100000,
                kategori: 'rutin',
                periode: 'bulanan',
                tanggalJatuhTempo: 10,
                aktif: true,
              });
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Tambah Jenis Pembayaran
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="jp-kode" className="block text-xs font-semibold text-slate-700 mb-1">Kode Pembayaran</label>
              <input id="jp-kode" required value={form.kode} onChange={(e) => setForm({ ...form, kode: e.target.value })} placeholder="MI-EKS" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="jp-nama" className="block text-xs font-semibold text-slate-700 mb-1">Nama Pembayaran</label>
              <input id="jp-nama" required value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="Uang Ekstrakurikuler" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label htmlFor="jp-unit" className="block text-xs font-semibold text-slate-700 mb-1">Unit Pendidikan</label>
              <select id="jp-unit" value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                {accessibleUnits.map((u) => <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="jp-kategori" className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
              <select id="jp-kategori" value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value as JenisPembayaran['kategori'] })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option value="rutin">Pembayaran Rutin</option>
                <option value="nonrutin">Pembayaran Nonrutin</option>
              </select>
            </div>
            <div>
              <label htmlFor="jp-periode" className="block text-xs font-semibold text-slate-700 mb-1">Periode</label>
              <select id="jp-periode" value={form.periode} onChange={(e) => setForm({ ...form, periode: e.target.value as JenisPembayaran['periode'] })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option value="bulanan">Bulanan</option>
                <option value="semester">Semester</option>
                <option value="tahunan">Tahunan</option>
                <option value="sekali">Sekali Bayar</option>
              </select>
            </div>
            <div>
              <label htmlFor="jp-nominal" className="block text-xs font-semibold text-slate-700 mb-1">Nominal Tarif Standar (Rp)</label>
              <input id="jp-nominal" type="number" min={0} step={1000} required value={form.nominalTarif} onChange={(e) => setForm({ ...form, nominalTarif: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label htmlFor="jp-tempo" className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Jatuh Tempo (1-31)</label>
              <input id="jp-tempo" type="number" min={1} max={31} required value={form.tanggalJatuhTempo} onChange={(e) => setForm({ ...form, tanggalJatuhTempo: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
            </div>
          </div>
          <div className="flex gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">Simpan</button>
            <button type="button" onClick={() => setForm(null)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg">Batal</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Kode</th>
                <th className="py-3 px-4 font-semibold">Nama Pembayaran</th>
                <th className="py-3 px-4 font-semibold">Unit · Kategori · Periode</th>
                <th className="py-3 px-4 font-semibold text-right">Tarif Default</th>
                <th className="py-3 px-4 font-semibold text-right">Jatuh Tempo</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scoped.map((jp) => {
                const unit = data.units.find((u) => u.id === jp.unitId);
                return (
                  <tr key={jp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F2140]">{jp.kode}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{jp.nama}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 capitalize">
                      {unit?.kode} · {jp.kategori} · {jp.periode}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(jp.nominalTarif)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600">Tgl {jp.tanggalJatuhTempo}</td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right">
                        <button type="button" onClick={() => setForm(jp)} className="text-xs font-semibold text-[#0F2140] hover:underline">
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

export function TarifPembayaranView() {
  const { data, currentUser, selectedUnitId, saveTarifPembayaran, generateMassTagihan } = useAppStore();
  const [tarifForm, setTarifForm] = useState<TarifPembayaran | null>(null);
  const [massUnitId, setMassUnitId] = useState('unit-mi');
  const [massKelasId, setMassKelasId] = useState('ALL');
  const [massJenisId, setMassJenisId] = useState('jp-mi-spp');
  const [massPeriode, setMassPeriode] = useState('Januari 2027');
  const [massJatuhTempo, setMassJatuhTempo] = useState('2027-01-10');

  const canEdit = currentUser ? canManagePayments(currentUser.role) || currentUser.role === 'admin_yayasan' : false;
  const scopedTarif = useMemo(
    () => (currentUser ? filterByUserScope(data.tarifPembayaran, currentUser, selectedUnitId) : []),
    [currentUser, data.tarifPembayaran, selectedUnitId],
  );
  const accessibleUnits = currentUser && isFoundationWideRole(currentUser.role)
    ? data.units
    : data.units.filter((u) => currentUser?.unitIds.includes(u.id));

  const handleSaveTarif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tarifForm) return;
    await saveTarifPembayaran(tarifForm);
    setTarifForm(null);
  };

  const handleGenerateMass = async (e: React.FormEvent) => {
    e.preventDefault();
    const tp = data.tahunPelajaran.find((t) => t.unitId === massUnitId && t.aktif) ?? data.tahunPelajaran[0];
    await generateMassTagihan({
      unitId: massUnitId,
      tahunPelajaranId: tp?.id ?? '',
      kelasId: massKelasId,
      jenisPembayaranId: massJenisId,
      periodeLabel: massPeriode,
      jatuhTempo: massJatuhTempo,
    });
  };

  return (
    <div className="space-y-6">
      {/* Generate Tagihan Massal */}
      {canEdit && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[#0F2140]" />
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">Terbitkan Tagihan Massal (Otomatis Hitung Tarif & Potongan)</h2>
              <p className="text-xs text-slate-500">
                Sistem menghitung Total Tagihan = Tarif Kelas − Potongan Disetujui untuk seluruh siswa aktif pada unit/kelas terpilih.
              </p>
            </div>
          </div>
          <form onSubmit={handleGenerateMass} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label htmlFor="mass-unit" className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
              <select
                id="mass-unit"
                value={massUnitId}
                onChange={(e) => {
                  const uId = e.target.value;
                  setMassUnitId(uId);
                  setMassKelasId('ALL');
                  const firstJp = data.jenisPembayaran.find((j) => j.unitId === uId);
                  setMassJenisId(firstJp?.id ?? '');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {accessibleUnits.map((u) => <option key={u.id} value={u.id}>{u.kode}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="mass-kelas" className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
              <select id="mass-kelas" value={massKelasId} onChange={(e) => setMassKelasId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option value="ALL">Semua Kelas</option>
                {data.kelas.filter((k) => k.unitId === massUnitId).map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="mass-jenis" className="block text-xs font-semibold text-slate-700 mb-1">Jenis Pembayaran</label>
              <select id="mass-jenis" value={massJenisId} onChange={(e) => setMassJenisId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                {data.jenisPembayaran.filter((j) => j.unitId === massUnitId).map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="mass-periode" className="block text-xs font-semibold text-slate-700 mb-1">Periode Label</label>
              <input id="mass-periode" required value={massPeriode} onChange={(e) => setMassPeriode(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label htmlFor="mass-tempo" className="block text-xs font-semibold text-slate-700 mb-1">Jatuh Tempo</label>
              <input id="mass-tempo" type="date" required value={massJatuhTempo} onChange={(e) => setMassJatuhTempo(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg whitespace-nowrap">
              Terbitkan Tagihan
            </button>
          </form>
        </section>
      )}

      {/* Pengaturan Tarif Fleksibel */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">Pengaturan Tarif per Unit, Kelas & Tahun Pelajaran</h2>
            <p className="text-xs text-slate-500">Menimpa tarif standar apabila kelas tertentu memiliki besaran biaya khusus.</p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                const uId = accessibleUnits[0]?.id ?? 'unit-mi';
                const tp = data.tahunPelajaran.find((t) => t.unitId === uId && t.aktif) ?? data.tahunPelajaran[0];
                const jp = data.jenisPembayaran.find((j) => j.unitId === uId) ?? data.jenisPembayaran[0];
                setTarifForm({
                  id: '',
                  jenisPembayaranId: jp?.id ?? '',
                  unitId: uId,
                  tahunPelajaranId: tp?.id ?? '',
                  kelasId: 'ALL',
                  nominal: jp?.nominalTarif ?? 150000,
                });
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Tarif
            </button>
          )}
        </div>

        {tarifForm && (
          <form onSubmit={handleSaveTarif} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
              <select value={tarifForm.unitId} onChange={(e) => setTarifForm({ ...tarifForm, unitId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                {accessibleUnits.map((u) => <option key={u.id} value={u.id}>{u.kode}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Pembayaran</label>
              <select value={tarifForm.jenisPembayaranId} onChange={(e) => setTarifForm({ ...tarifForm, jenisPembayaranId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                {data.jenisPembayaran.filter((j) => j.unitId === tarifForm.unitId).map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
              <select value={tarifForm.kelasId} onChange={(e) => setTarifForm({ ...tarifForm, kelasId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option value="ALL">Semua Kelas di Unit</option>
                {data.kelas.filter((k) => k.unitId === tarifForm.unitId).map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal Tarif (Rp)</label>
              <input type="number" min={0} step={1000} required value={tarifForm.nominal} onChange={(e) => setTarifForm({ ...tarifForm, nominal: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
            </div>
            <div className="sm:col-span-4 flex gap-3">
              <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">Simpan Tarif</button>
              <button type="button" onClick={() => setTarifForm(null)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg">Batal</button>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Jenis Pembayaran</th>
                  <th className="py-3 px-4 font-semibold">Unit · Tahun Pelajaran</th>
                  <th className="py-3 px-4 font-semibold">Target Kelas</th>
                  <th className="py-3 px-4 font-semibold text-right">Nominal Tarif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedTarif.map((trf) => {
                  const jp = data.jenisPembayaran.find((j) => j.id === trf.jenisPembayaranId);
                  const unit = data.units.find((u) => u.id === trf.unitId);
                  const tp = data.tahunPelajaran.find((t) => t.id === trf.tahunPelajaranId);
                  const kls = trf.kelasId === 'ALL' ? null : data.kelas.find((k) => k.id === trf.kelasId);
                  return (
                    <tr key={trf.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">{jp?.nama ?? '-'}</td>
                      <td className="py-3 px-4 text-slate-600">{unit?.kode} · {tp?.nama ?? '-'}</td>
                      <td className="py-3 px-4 text-slate-700">{kls ? kls.nama : 'Semua Kelas'}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(trf.nominal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

export function PotonganBiayaView() {
  const { data, currentUser, selectedUnitId, savePotonganSiswa, approvePotonganSiswa } = useAppStore();
  const [form, setForm] = useState<PotonganSiswa | null>(null);
  const canCreate = currentUser ? canManagePayments(currentUser.role) || currentUser.role === 'admin_yayasan' : false;
  const canApprove = currentUser ? canApproveDiscount(currentUser.role) : false;

  const scoped = useMemo(
    () => (currentUser ? filterByUserScope(data.potonganSiswa, currentUser, selectedUnitId) : []),
    [currentUser, data.potonganSiswa, selectedUnitId],
  );

  const scopedSiswa = useMemo(
    () => (currentUser ? filterByUserScope(data.siswa, currentUser, selectedUnitId, { entityType: 'siswa' }) : []),
    [currentUser, data.siswa, selectedUnitId],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    await savePotonganSiswa(form);
    setForm(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Potongan Biaya, Beasiswa & Subsidi Siswa</h2>
          <p className="text-xs text-slate-500">
            Total Tagihan = Tarif Pembayaran − Potongan Biaya. Riwayat potongan tersimpan tanpa mengubah transaksi lama.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              const firstSw = scopedSiswa[0] ?? data.siswa[0];
              const firstJp = data.jenisPembayaran.find((j) => j.unitId === firstSw?.unitId);
              setForm({
                id: '',
                siswaId: firstSw?.id ?? '',
                unitId: firstSw?.unitId ?? 'unit-mi',
                jenisPembayaranId: firstJp?.id ?? 'ALL',
                tipePotongan: 'persentase',
                nilai: 25,
                berlakuMulai: '2026-07-01',
                berlakuSelesai: '2027-06-30',
                keterangan: '',
                statusPersetujuan: canApprove ? 'disetujui' : 'menunggu',
                disetujuiOleh: canApprove ? (currentUser?.nama ?? '') : '',
              });
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Ajukan Potongan / Subsidi
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Siswa</label>
              <select
                value={form.siswaId}
                onChange={(e) => {
                  const sw = data.siswa.find((s) => s.id === e.target.value);
                  setForm({ ...form, siswaId: e.target.value, unitId: sw?.unitId ?? form.unitId });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {scopedSiswa.map((s) => <option key={s.id} value={s.id}>{s.nis} — {s.namaLengkap}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Pembayaran</label>
              <select
                value={form.jenisPembayaranId}
                onChange={(e) => setForm({ ...form, jenisPembayaranId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="ALL">Semua Jenis Pembayaran</option>
                {data.jenisPembayaran.filter((j) => j.unitId === form.unitId).map((j) => (
                  <option key={j.id} value={j.id}>{j.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipe Keringanan</label>
              <select
                value={form.tipePotongan}
                onChange={(e) => setForm({ ...form, tipePotongan: e.target.value as PotonganSiswa['tipePotongan'] })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="persentase">Potongan Persentase (%)</option>
                <option value="nominal">Potongan Nominal (Rp)</option>
                <option value="beasiswa">Beasiswa (%)</option>
                <option value="subsidi_yayasan">Subsidi Yayasan (Rp)</option>
                <option value="pembebasan">Pembebasan Biaya (100%)</option>
                <option value="khusus">Potongan Khusus Siswa (Rp)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {form.tipePotongan === 'persentase' || form.tipePotongan === 'beasiswa'
                  ? 'Nilai Persentase (%)'
                  : form.tipePotongan === 'pembebasan'
                    ? 'Nilai (Otomatis 100%)'
                    : 'Nominal Potongan (Rp)'}
              </label>
              <input
                type="number"
                min={0}
                max={form.tipePotongan === 'persentase' || form.tipePotongan === 'beasiswa' ? 100 : undefined}
                disabled={form.tipePotongan === 'pembebasan'}
                value={form.tipePotongan === 'pembebasan' ? 100 : form.nilai}
                onChange={(e) => setForm({ ...form, nilai: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Berlaku Mulai</label>
              <input type="date" value={form.berlakuMulai} onChange={(e) => setForm({ ...form, berlakuMulai: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Berlaku Selesai</label>
              <input type="date" value={form.berlakuSelesai} onChange={(e) => setForm({ ...form, berlakuSelesai: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan Pemberian Potongan</label>
              <input required value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} placeholder="Alasan beasiswa, subsidi yatim/dhuafa, atau kebijakan yayasan" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="flex gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">Simpan Potongan</button>
            <button type="button" onClick={() => setForm(null)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg">Batal</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Siswa · Unit</th>
                <th className="py-3 px-4 font-semibold">Jenis Pembayaran</th>
                <th className="py-3 px-4 font-semibold">Tipe & Nilai</th>
                <th className="py-3 px-4 font-semibold">Masa Berlaku · Keterangan</th>
                <th className="py-3 px-4 font-semibold">Persetujuan</th>
                {canApprove && <th className="py-3 px-4 font-semibold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scoped.map((ptg) => {
                const sw = data.siswa.find((s) => s.id === ptg.siswaId);
                const un = data.units.find((u) => u.id === ptg.unitId);
                const jp = ptg.jenisPembayaranId === 'ALL' ? null : data.jenisPembayaran.find((j) => j.id === ptg.jenisPembayaranId);
                const nilaiLabel =
                  ptg.tipePotongan === 'pembebasan'
                    ? '100% (Bebas Biaya)'
                    : ptg.tipePotongan === 'persentase' || ptg.tipePotongan === 'beasiswa'
                      ? `${ptg.nilai}%`
                      : formatRupiah(ptg.nilai);

                return (
                  <tr key={ptg.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{sw?.namaLengkap ?? '-'}</p>
                      <p className="text-xs text-slate-500">{sw?.nis} · {un?.kode}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{jp ? jp.nama : 'Semua Jenis Pembayaran'}</td>
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-[#0F2140] tabular-nums">{nilaiLabel}</p>
                      <p className="text-xs text-slate-500 capitalize">{ptg.tipePotongan.replace('_', ' ')}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-mono text-slate-600">{ptg.berlakuMulai} s/d {ptg.berlakuSelesai}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{ptg.keterangan}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p
                        className={`text-xs font-semibold capitalize ${
                          ptg.statusPersetujuan === 'disetujui'
                            ? 'text-emerald-700'
                            : ptg.statusPersetujuan === 'ditolak'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {ptg.statusPersetujuan}
                      </p>
                      {ptg.disetujuiOleh && <p className="text-[11px] text-slate-500">{ptg.disetujuiOleh}</p>}
                    </td>
                    {canApprove && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {ptg.statusPersetujuan === 'menunggu' ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void approvePotonganSiswa(ptg.id, 'disetujui')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => void approvePotonganSiswa(ptg.id, 'ditolak')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md"
                            >
                              <XIcon className="w-3.5 h-3.5" />
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Selesai</span>
                        )}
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
