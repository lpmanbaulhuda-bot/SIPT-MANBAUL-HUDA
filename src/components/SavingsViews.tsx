import React, { useMemo, useState } from 'react';
import { BookOpen, Plus, Download, Search, X } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { computeSavingsBalance, formatRupiah, formatTanggalIndonesia } from '../domain/financeEngine';
import { canManageSavings, filterByUserScope } from '../domain/rbac';
import { exportSavingsReceiptPDF } from '../utils/exportUtils';
import { ConfirmModal } from './ToastContainer';
import type { RekeningTabungan } from '../domain/types';

export function TabunganSiswaView() {
  const { data, currentUser, selectedUnitId, openSavingsAccount } = useAppStore();
  const [search, setSearch] = useState('');
  const [selectedRekening, setSelectedRekening] = useState<RekeningTabungan | null>(null);
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [newSiswaId, setNewSiswaId] = useState('');
  const [newSaldoAwal, setNewSaldoAwal] = useState('25000');
  const [openError, setOpenError] = useState('');

  const canManage = currentUser ? canManageSavings(currentUser.role) : false;

  const studentClassMap = useMemo(() => {
    const map = new Map<string, string>();
    data.penempatanSiswa.forEach((p) => {
      if (p.status === 'aktif') map.set(p.siswaId, p.kelasId);
    });
    return map;
  }, [data.penempatanSiswa]);

  const scopedRekening = useMemo(() => {
    if (!currentUser) return [];
    const base = filterByUserScope(data.rekeningTabungan, currentUser, selectedUnitId, { studentClassMap });
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((r) => {
      const sw = data.siswa.find((s) => s.id === r.siswaId);
      return (
        r.nomorRekening.toLowerCase().includes(q) ||
        (sw?.namaLengkap.toLowerCase().includes(q) ?? false) ||
        (sw?.nis.toLowerCase().includes(q) ?? false)
      );
    });
  }, [currentUser, data.rekeningTabungan, data.siswa, search, selectedUnitId, studentClassMap]);

  const studentsWithoutAccount = useMemo(() => {
    if (!currentUser) return [];
    const scopedSw = filterByUserScope(data.siswa, currentUser, selectedUnitId, { entityType: 'siswa' });
    const existingIds = new Set(data.rekeningTabungan.map((r) => r.siswaId));
    return scopedSw.filter((s) => !existingIds.has(s.id));
  }, [currentUser, data.rekeningTabungan, data.siswa, selectedUnitId]);

  const handleOpenAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpenError('');
    const sw = data.siswa.find((s) => s.id === newSiswaId);
    if (!sw) {
      setOpenError('Pilih siswa terlebih dahulu.');
      return;
    }
    const res = await openSavingsAccount(sw.id, sw.unitId, Number(newSaldoAwal || 0));
    if (!res.ok) {
      setOpenError(res.error ?? 'Gagal membuka rekening.');
      return;
    }
    setShowOpenModal(false);
    setNewSiswaId('');
    setNewSaldoAwal('25000');
  };

  const passbookEntries = useMemo(() => {
    if (!selectedRekening) return [];
    return data.transaksiTabungan
      .filter((t) => t.rekeningId === selectedRekening.id)
      .sort((a, b) => a.tanggalTransaksi.localeCompare(b.tanggalTransaksi));
  }, [data.transaksiTabungan, selectedRekening]);

  const totalSaldo = scopedRekening.reduce((acc, r) => acc + r.saldoAkhir, 0);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Total Saldo Tabungan Terkelola (Terpisah dari Kas SPP)</p>
          <p className="font-mono text-2xl font-bold text-[#0F2140] mt-1 tabular-nums">{formatRupiah(totalSaldo)}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Saldo akhir dihitung otomatis dari Saldo Awal + Total Setoran − Total Penarikan dan tidak dapat diedit bebas.
          </p>
        </div>
        {canManage && studentsWithoutAccount.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setNewSiswaId(studentsWithoutAccount[0]?.id ?? '');
              setOpenError('');
              setShowOpenModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Buka Rekening Siswa
          </button>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nomor rekening, NIS, atau nama siswa..."
          aria-label="Cari rekening tabungan"
          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">No. Rekening · Tgl Buka</th>
                <th className="py-3 px-4 font-semibold">Siswa · Unit</th>
                <th className="py-3 px-4 font-semibold text-right">Saldo Awal</th>
                <th className="py-3 px-4 font-semibold text-right">Total Setoran</th>
                <th className="py-3 px-4 font-semibold text-right">Total Penarikan</th>
                <th className="py-3 px-4 font-semibold text-right">Saldo Akhir</th>
                <th className="py-3 px-4 font-semibold text-right">Buku Tabungan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedRekening.map((rek) => {
                const sw = data.siswa.find((s) => s.id === rek.siswaId);
                const un = data.units.find((u) => u.id === rek.unitId);
                const mutasi = data.transaksiTabungan.filter((m) => m.rekeningId === rek.id);
                const derived = computeSavingsBalance(rek.saldoAwal, mutasi);

                return (
                  <tr key={rek.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-mono text-xs font-semibold text-[#0F2140]">{rek.nomorRekening}</p>
                      <p className="text-xs text-slate-500">{formatTanggalIndonesia(rek.tanggalPembukaan, data.yayasan.formatTanggal)}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{sw?.namaLengkap ?? '-'}</p>
                      <p className="text-xs text-slate-500">{sw?.nis} · {un?.kode}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">{formatRupiah(rek.saldoAwal)}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-emerald-700 tabular-nums">{formatRupiah(derived.totalSetoran)}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-red-700 tabular-nums">{formatRupiah(derived.totalPenarikan)}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">{formatRupiah(derived.saldoAkhir)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedRekening(rek)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2140] hover:underline whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Lihat Buku
                      </button>
                    </td>
                  </tr>
                );
              })}
              {scopedRekening.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-slate-500">
                    Belum ada rekening tabungan siswa pada cakupan filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Buka Rekening Baru */}
      {showOpenModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleOpenAccount} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Buka Rekening Tabungan Siswa</h3>
              <button type="button" onClick={() => setShowOpenModal(false)} aria-label="Tutup" className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label htmlFor="rek-siswa" className="block text-xs font-semibold text-slate-700 mb-1">Pilih Siswa</label>
              <select id="rek-siswa" value={newSiswaId} onChange={(e) => setNewSiswaId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                {studentsWithoutAccount.map((s) => (
                  <option key={s.id} value={s.id}>{s.nis} — {s.namaLengkap}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rek-saldo" className="block text-xs font-semibold text-slate-700 mb-1">Saldo Awal (Rp)</label>
              <input id="rek-saldo" type="number" min={0} step={1000} required value={newSaldoAwal} onChange={(e) => setNewSaldoAwal(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            {openError && <p className="text-xs text-red-700">{openError}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setShowOpenModal(false)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg">Batal</button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] rounded-lg">Buka Rekening</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Buku Tabungan Siswa */}
      {selectedRekening && (
        <div role="dialog" aria-modal="true" aria-label="Buku Tabungan Siswa" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="bg-[#0F2140] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold">Buku Tabungan Siswa</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {selectedRekening.nomorRekening} · {data.siswa.find((s) => s.id === selectedRekening.siswaId)?.namaLengkap}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedRekening(null)} aria-label="Tutup buku tabungan" className="p-1 text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                <div>
                  <p className="text-slate-500">Saldo Awal Pembukaan</p>
                  <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">{formatRupiah(selectedRekening.saldoAwal)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Jumlah Mutasi</p>
                  <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">{passbookEntries.length} transaksi</p>
                </div>
                <div>
                  <p className="text-slate-500">Saldo Akhir Tersedia</p>
                  <p className="font-mono text-sm font-bold text-emerald-700 mt-1 tabular-nums">{formatRupiah(selectedRekening.saldoAkhir)}</p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                      <th className="py-2.5 px-3 font-semibold">No. Transaksi</th>
                      <th className="py-2.5 px-3 font-semibold">Keterangan</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Setoran</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Penarikan</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Saldo Akhir</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Bukti</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-slate-50/40">
                      <td className="py-2.5 px-3 font-mono">{formatTanggalIndonesia(selectedRekening.tanggalPembukaan, data.yayasan.formatTanggal)}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">PEMBUKAAN</td>
                      <td className="py-2.5 px-3 text-slate-600">Saldo awal pembukaan rekening</td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-700">{formatRupiah(selectedRekening.saldoAwal)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">-</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">{formatRupiah(selectedRekening.saldoAwal)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-400">-</td>
                    </tr>
                    {passbookEntries.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 px-3 font-mono">{formatTanggalIndonesia(m.tanggalTransaksi, data.yayasan.formatTanggal)}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">{m.nomorTransaksi}</td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {m.keterangan}
                          {m.namaPengambil ? ` (Pengambil: ${m.namaPengambil} / ${m.relasiWali})` : ''}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700 tabular-nums">
                          {m.jenis === 'setoran' ? formatRupiah(m.nominal) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-red-700 tabular-nums">
                          {m.jenis === 'penarikan' ? formatRupiah(m.nominal) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatRupiah(m.saldoSesudah)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              exportSavingsReceiptPDF({
                                yayasan: data.yayasan,
                                unit: data.units.find((u) => u.id === selectedRekening.unitId),
                                siswa: data.siswa.find((s) => s.id === selectedRekening.siswaId),
                                rekening: selectedRekening,
                                transaksi: m,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[#0F2140] font-semibold hover:underline"
                          >
                            <Download className="w-3 h-3" />
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SavingsMutationFormView({ mode }: { mode: 'setoran' | 'penarikan' }) {
  const { data, currentUser, selectedUnitId, recordSavingsMutation } = useAppStore();
  const scopedRekening = useMemo(
    () => (currentUser ? filterByUserScope(data.rekeningTabungan, currentUser, selectedUnitId) : []),
    [currentUser, data.rekeningTabungan, selectedUnitId],
  );

  const [rekeningId, setRekeningId] = useState<string>(scopedRekening[0]?.id ?? '');
  const [nominal, setNominal] = useState<string>('');
  const [tanggal, setTanggal] = useState<string>(new Date().toISOString().slice(0, 10));
  const [keterangan, setKeterangan] = useState<string>('');
  const [namaPengambil, setNamaPengambil] = useState<string>('');
  const [relasiWali, setRelasiWali] = useState<string>('Orang Tua / Ibu Kandung');
  const [persetujuanPetugas, setPersetujuanPetugas] = useState<string>('Drs. H. Dedi Kusnadi, M.Pd');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const activeRekening = scopedRekening.find((r) => r.id === rekeningId) ?? scopedRekening[0] ?? null;
  const activeSiswa = activeRekening ? data.siswa.find((s) => s.id === activeRekening.siswaId) : null;
  const nominalNum = Number(nominal || 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!activeRekening) {
      setErrorMsg('Pilih rekening tabungan siswa terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(nominalNum) || nominalNum <= 0) {
      setErrorMsg('Nominal harus lebih dari Rp0.');
      return;
    }
    if (mode === 'penarikan') {
      if (nominalNum > activeRekening.saldoAkhir) {
        setErrorMsg(
          `Penarikan ditolak: nominal (${formatRupiah(nominalNum)}) melebihi saldo tersedia (${formatRupiah(activeRekening.saldoAkhir)}). Saldo tabungan tidak boleh negatif.`,
        );
        return;
      }
      if (!namaPengambil.trim()) {
        setErrorMsg('Nama pengambil wajib diisi.');
        return;
      }
    }
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    if (!activeRekening) return;
    setConfirmOpen(false);
    const res = await recordSavingsMutation({
      rekeningId: activeRekening.id,
      jenis: mode,
      nominal: nominalNum,
      tanggalTransaksi: tanggal,
      keterangan,
      namaPengambil: mode === 'penarikan' ? namaPengambil : undefined,
      relasiWali: mode === 'penarikan' ? relasiWali : undefined,
      persetujuanPetugas: mode === 'penarikan' ? persetujuanPetugas : undefined,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Transaksi gagal diproses.');
      return;
    }
    setNominal('');
    setKeterangan('');
    setNamaPengambil('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            {mode === 'setoran' ? 'Input Setoran Tabungan Siswa' : 'Input Penarikan Tabungan Siswa'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === 'setoran'
              ? 'Setiap setoran otomatis menerbitkan nomor mutasi dan menambah saldo rekening.'
              : 'Penarikan mewajibkan identitas pengambil, persetujuan petugas, dan tidak boleh melebihi saldo tersedia.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="tab-rek" className="block text-xs font-semibold text-slate-700 mb-1">
              Rekening Tabungan Siswa *
            </label>
            <select
              id="tab-rek"
              value={activeRekening?.id ?? ''}
              onChange={(e) => {
                setRekeningId(e.target.value);
                setErrorMsg('');
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {scopedRekening.map((r) => {
                const sw = data.siswa.find((s) => s.id === r.siswaId);
                return (
                  <option key={r.id} value={r.id}>
                    {r.nomorRekening} — {sw?.namaLengkap ?? '-'} (Saldo: {formatRupiah(r.saldoAkhir)})
                  </option>
                );
              })}
            </select>
          </div>

          {activeRekening && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-slate-900">{activeSiswa?.namaLengkap}</p>
                <p className="text-slate-500 font-mono">{activeRekening.nomorRekening} · NIS {activeSiswa?.nis}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-500">Saldo Tersedia</p>
                <p className="font-mono text-base font-bold text-[#0F2140] tabular-nums">
                  {formatRupiah(activeRekening.saldoAkhir)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tab-nominal" className="block text-xs font-semibold text-slate-700 mb-1">
                Nominal {mode === 'setoran' ? 'Setoran' : 'Penarikan'} (Rp) *
              </label>
              <input
                id="tab-nominal"
                type="number"
                min={1}
                required
                value={nominal}
                onChange={(e) => {
                  setNominal(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="mis. 50000"
                className="w-full px-3.5 py-2 text-sm font-mono font-semibold border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="tab-tgl" className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Transaksi *
              </label>
              <input
                id="tab-tgl"
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {mode === 'penarikan' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label htmlFor="tab-pengambil" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Pengambil *
                </label>
                <input
                  id="tab-pengambil"
                  required
                  value={namaPengambil}
                  onChange={(e) => setNamaPengambil(e.target.value)}
                  placeholder="Nama wali/siswa"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="tab-relasi" className="block text-xs font-semibold text-slate-700 mb-1">
                  Relasi dengan Wali *
                </label>
                <input
                  id="tab-relasi"
                  required
                  value={relasiWali}
                  onChange={(e) => setRelasiWali(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="tab-setuju" className="block text-xs font-semibold text-slate-700 mb-1">
                  Persetujuan Petugas *
                </label>
                <input
                  id="tab-setuju"
                  required
                  value={persetujuanPetugas}
                  onChange={(e) => setPersetujuanPetugas(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="tab-ket" className="block text-xs font-semibold text-slate-700 mb-1">Keterangan</label>
            <input
              id="tab-ket"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder={mode === 'setoran' ? 'Setoran rutin mingguan' : 'Keperluan pendidikan / pembelian alat tulis'}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className={`px-5 py-2.5 text-sm font-semibold text-white rounded-lg transition-colors ${
              mode === 'setoran' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-[#0F2140] hover:bg-[#162D54]'
            }`}
          >
            {mode === 'setoran' ? 'Simpan Setoran Tabungan' : 'Proses Penarikan Tabungan'}
          </button>
        </form>
      </div>

      {/* Recent Mutations Sidebar */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden self-start">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Mutasi {mode === 'setoran' ? 'Setoran' : 'Penarikan'} Terbaru
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {data.transaksiTabungan
            .filter((t) => t.jenis === mode)
            .slice(0, 6)
            .map((m) => {
              const sw = data.siswa.find((s) => s.id === m.siswaId);
              return (
                <div key={m.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{sw?.namaLengkap ?? '-'}</p>
                    <p className="font-mono text-slate-500 mt-0.5">
                      {m.nomorTransaksi} · {formatTanggalIndonesia(m.tanggalTransaksi, data.yayasan.formatTanggal)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-mono font-bold tabular-nums ${mode === 'setoran' ? 'text-emerald-700' : 'text-red-700'}`}>
                      {mode === 'setoran' ? '+' : '-'}{formatRupiah(m.nominal)}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">Saldo {formatRupiah(m.saldoSesudah)}</p>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title={mode === 'setoran' ? 'Konfirmasi Setoran Tabungan' : 'Konfirmasi Penarikan Tabungan'}
        description="Mutasi akan dicatat permanen pada buku tabungan siswa dan memperbarui saldo otomatis."
        details={[
          { label: 'Siswa', value: activeSiswa?.namaLengkap ?? '-' },
          { label: 'No. Rekening', value: activeRekening?.nomorRekening ?? '-' },
          { label: 'Saldo Sebelumnya', value: formatRupiah(activeRekening?.saldoAkhir ?? 0) },
          { label: mode === 'setoran' ? 'Nominal Setoran' : 'Nominal Penarikan', value: formatRupiah(nominalNum) },
          {
            label: 'Estimasi Saldo Akhir',
            value: formatRupiah(
              mode === 'setoran'
                ? (activeRekening?.saldoAkhir ?? 0) + nominalNum
                : Math.max(0, (activeRekening?.saldoAkhir ?? 0) - nominalNum),
            ),
          },
        ]}
        confirmLabel="Simpan Mutasi"
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
