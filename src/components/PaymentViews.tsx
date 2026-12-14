import React, { useMemo, useState } from 'react';
import { Search, Printer, Download, Ban, CheckCircle2, X } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggalIndonesia } from '../domain/financeEngine';
import { canApproveOrVoid, canManagePayments, filterByUserScope } from '../domain/rbac';
import { exportPaymentReceiptPDF } from '../utils/exportUtils';
import { ConfirmModal } from './ToastContainer';
import type { MetodePembayaran, Tagihan, TransaksiPembayaran } from '../domain/types';

export function PaymentReceiptModal({
  transaksi,
  onClose,
}: {
  transaksi: TransaksiPembayaran | null;
  onClose: () => void;
}) {
  const { data } = useAppStore();
  if (!transaksi) return null;

  const siswa = data.siswa.find((s) => s.id === transaksi.siswaId);
  const unit = data.units.find((u) => u.id === transaksi.unitId);
  const kelas = data.kelas.find((k) => k.id === transaksi.kelasId);
  const jenis = data.jenisPembayaran.find((j) => j.id === transaksi.jenisPembayaranId);

  return (
    <div role="dialog" aria-modal="true" aria-label="Bukti Pembayaran" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
        {/* Receipt Kop */}
        <div className="bg-[#0F2140] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-sm font-bold">{data.yayasan.nama}</p>
            <p className="text-xs text-slate-300 mt-0.5">{unit?.nama ?? '-'} · {data.yayasan.telepon}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup bukti pembayaran" className="text-slate-300 hover:text-white p-1 no-print">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">Bukti Pembayaran Pendidikan</h3>
              <p className="font-mono text-xs text-slate-500 mt-0.5">{transaksi.nomorTransaksi}</p>
            </div>
            <span className={`text-xs font-bold ${transaksi.status === 'berhasil' ? 'text-emerald-700' : 'text-red-700'}`}>
              {transaksi.status === 'berhasil' ? 'SAH / BERHASIL' : 'VOID / DIBATALKAN'}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
            <div>
              <dt className="text-slate-500">Tanggal Transaksi</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {formatTanggalIndonesia(transaksi.tanggalTransaksi, data.yayasan.formatTanggal)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Metode Pembayaran</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{transaksi.metodePembayaran}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Nama Siswa</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{siswa?.namaLengkap ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">NIS / Kelas</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{siswa?.nis ?? '-'} / {kelas?.nama ?? '-'}</dd>
            </div>
          </dl>

          <div className="bg-slate-50 border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
            <div className="px-4 py-2.5 flex justify-between">
              <span className="text-slate-600">Jenis Pembayaran</span>
              <span className="font-semibold text-slate-900">{jenis?.nama ?? '-'}</span>
            </div>
            <div className="px-4 py-2.5 flex justify-between">
              <span className="text-slate-600">Nominal Tarif</span>
              <span className="font-mono tabular-nums text-slate-800">{formatRupiah(transaksi.nominalTarif)}</span>
            </div>
            <div className="px-4 py-2.5 flex justify-between">
              <span className="text-slate-600">Potongan Biaya</span>
              <span className="font-mono tabular-nums text-slate-800">{formatRupiah(transaksi.potonganBiaya)}</span>
            </div>
            <div className="px-4 py-3 flex justify-between bg-white">
              <span className="font-bold text-slate-900">Total Pembayaran</span>
              <span className="font-mono font-bold text-emerald-700 tabular-nums">{formatRupiah(transaksi.nominalBayar)}</span>
            </div>
          </div>

          <div className="text-xs text-slate-600 flex items-center justify-between pt-1">
            <span>Keterangan: {transaksi.keterangan || '-'}</span>
            <span>Petugas: <strong className="text-slate-900">{transaksi.petugasNama}</strong></span>
          </div>

          {transaksi.status === 'void' && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              Dibatalkan oleh <strong>{transaksi.voidOleh}</strong> ({transaksi.voidWaktu}) — Alasan: {transaksi.voidAlasan}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </button>
            <button
              type="button"
              onClick={() =>
                exportPaymentReceiptPDF({
                  yayasan: data.yayasan,
                  unit,
                  siswa,
                  kelas,
                  jenis,
                  transaksi,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TransaksiPembayaranView() {
  const { data, currentUser, selectedUnitId, recordPayment } = useAppStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSiswaId, setSelectedSiswaId] = useState<string>('sw-001');
  const [selectedTagihanId, setSelectedTagihanId] = useState<string>('');
  const [nominalBayar, setNominalBayar] = useState<string>('');
  const [metode, setMetode] = useState<MetodePembayaran>('Tunai');
  const [tanggal, setTanggal] = useState<string>(new Date().toISOString().slice(0, 10));
  const [keterangan, setKeterangan] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [receiptTrx, setReceiptTrx] = useState<TransaksiPembayaran | null>(null);

  const canTransact = currentUser ? canManagePayments(currentUser.role) : false;

  const scopedSiswa = useMemo(() => {
    if (!currentUser) return [];
    const base = filterByUserScope(data.siswa, currentUser, selectedUnitId, { entityType: 'siswa' });
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((s) => s.namaLengkap.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q));
  }, [currentUser, data.siswa, searchQuery, selectedUnitId]);

  const activeSiswa = scopedSiswa.find((s) => s.id === selectedSiswaId) ?? scopedSiswa[0] ?? null;

  const siswaBills = useMemo(
    () => (activeSiswa ? data.tagihan.filter((t) => t.siswaId === activeSiswa.id) : []),
    [activeSiswa, data.tagihan],
  );

  const activeBill: Tagihan | null =
    siswaBills.find((b) => b.id === selectedTagihanId) ??
    siswaBills.find((b) => b.status !== 'lunas') ??
    null;

  const nominalNumber = Number(nominalBayar || 0);
  const previewSisa = activeBill ? Math.max(0, activeBill.sisaTagihan - nominalNumber) : 0;

  const handleSelectBill = (bill: Tagihan) => {
    setSelectedTagihanId(bill.id);
    setNominalBayar(String(bill.sisaTagihan));
    setFormError('');
  };

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!activeBill) {
      setFormError('Pilih tagihan siswa yang belum lunas terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(nominalNumber) || nominalNumber <= 0) {
      setFormError('Nominal pembayaran harus lebih dari Rp0.');
      return;
    }
    if (nominalNumber > activeBill.sisaTagihan) {
      setFormError(`Nominal bayar (${formatRupiah(nominalNumber)}) tidak boleh melebihi sisa tagihan (${formatRupiah(activeBill.sisaTagihan)}).`);
      return;
    }
    setConfirmOpen(true);
  };

  const handleExecutePayment = async () => {
    if (!activeBill) return;
    setConfirmOpen(false);
    const res = await recordPayment({
      tagihanId: activeBill.id,
      nominalBayar: nominalNumber,
      metodePembayaran: metode,
      tanggalTransaksi: tanggal,
      keterangan,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Gagal mencatat pembayaran.');
      return;
    }
    setNominalBayar('');
    setKeterangan('');
    if (res.transaksi) {
      setReceiptTrx(res.transaksi);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Student Selector & Bills */}
      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">1. Cari & Pilih Siswa</h2>
              <p className="text-xs text-slate-500">Cari berdasarkan NIS atau nama untuk menampilkan seluruh tagihan siswa.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik NIS atau nama siswa..."
                aria-label="Cari siswa pembayaran"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="kasir-select-siswa" className="sr-only">Pilih Siswa</label>
              <select
                id="kasir-select-siswa"
                value={activeSiswa?.id ?? ''}
                onChange={(e) => {
                  setSelectedSiswaId(e.target.value);
                  setSelectedTagihanId('');
                  setNominalBayar('');
                  setFormError('');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-medium"
              >
                {scopedSiswa.map((s) => {
                  const u = data.units.find((x) => x.id === s.unitId);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.nis} — {s.namaLengkap} ({u?.kode})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {activeSiswa && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900 text-sm">{activeSiswa.namaLengkap}</p>
                <p className="text-slate-600 mt-0.5">
                  NIS <span className="font-mono">{activeSiswa.nis}</span> · Unit{' '}
                  {data.units.find((u) => u.id === activeSiswa.unitId)?.nama ?? '-'} · Wali: {activeSiswa.namaAyah}
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-500">Total Sisa Tagihan</p>
                <p className="font-mono text-sm font-bold text-red-700 tabular-nums">
                  {formatRupiah(siswaBills.reduce((a, b) => a + b.sisaTagihan, 0))}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bills List */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-900">2. Daftar Tagihan Siswa (Mendukung Cicilan / Bertahap)</h2>
            <span className="text-xs text-slate-500">{siswaBills.length} tagihan</span>
          </div>
          <div className="divide-y divide-slate-100">
            {siswaBills.map((bill) => {
              const jp = data.jenisPembayaran.find((j) => j.id === bill.jenisPembayaranId);
              const isSelected = activeBill?.id === bill.id;
              return (
                <div
                  key={bill.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/50'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm text-slate-900">
                        {jp?.nama ?? '-'} — {bill.periodeLabel}
                      </p>
                      <span
                        className={`text-xs font-semibold ${
                          bill.status === 'lunas'
                            ? 'text-emerald-700'
                            : bill.status === 'belum_lunas'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        · {bill.status === 'lunas' ? 'Lunas' : bill.status === 'belum_lunas' ? 'Belum Lunas' : 'Belum Bayar'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      Tarif {formatRupiah(bill.nominalTarif)} − Potongan {formatRupiah(bill.nominalPotongan)} = Tagihan{' '}
                      {formatRupiah(bill.totalTagihan)} · Terbayar {formatRupiah(bill.totalTerbayar)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Sisa Tagihan</p>
                      <p className={`font-mono text-sm font-bold tabular-nums ${bill.sisaTagihan > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                        {formatRupiah(bill.sisaTagihan)}
                      </p>
                    </div>
                    {bill.status !== 'lunas' ? (
                      <button
                        type="button"
                        onClick={() => handleSelectBill(bill)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                          isSelected
                            ? 'bg-[#0F2140] text-white'
                            : 'bg-white text-[#0F2140] border border-[#0F2140] hover:bg-[#0F2140] hover:text-white'
                        }`}
                      >
                        {isSelected ? 'Dipilih' : 'Pilih Bayar'}
                      </button>
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                    )}
                  </div>
                </div>
              );
            })}
            {siswaBills.length === 0 && (
              <p className="p-6 text-center text-sm text-slate-500">Siswa ini belum memiliki tagihan tercatat.</p>
            )}
          </div>
        </div>
      </div>

      {/* Right: Payment Input Form */}
      <div className="lg:col-span-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 sticky top-24">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">3. Input Pembayaran Kasir</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Input nominal penuh atau cicilan sebagian. Sisa tagihan dan status diperbarui otomatis.
            </p>
          </div>

          {!canTransact ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
              Peran Anda tidak memiliki izin untuk mencatat transaksi pembayaran.
            </div>
          ) : !activeBill ? (
            <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
              Seluruh tagihan siswa terpilih sudah berstatus <strong>Lunas</strong>.
            </div>
          ) : (
            <form onSubmit={handleOpenConfirm} className="space-y-4">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-xs">
                <p className="font-semibold text-slate-900">
                  {data.jenisPembayaran.find((j) => j.id === activeBill.jenisPembayaranId)?.nama} — {activeBill.periodeLabel}
                </p>
                <div className="flex justify-between text-slate-600 pt-1">
                  <span>Total Tagihan</span>
                  <span className="font-mono font-semibold text-slate-900">{formatRupiah(activeBill.totalTagihan)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Sudah Dibayar</span>
                  <span className="font-mono text-emerald-700">{formatRupiah(activeBill.totalTerbayar)}</span>
                </div>
                <div className="flex justify-between text-slate-900 font-semibold border-t border-slate-200 pt-1.5">
                  <span>Sisa Tagihan Saat Ini</span>
                  <span className="font-mono text-red-700">{formatRupiah(activeBill.sisaTagihan)}</span>
                </div>
              </div>

              <div>
                <label htmlFor="bayar-nominal" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nominal Pembayaran (Rp) *
                </label>
                <input
                  id="bayar-nominal"
                  type="number"
                  min={1}
                  max={activeBill.sisaTagihan}
                  required
                  value={nominalBayar}
                  onChange={(e) => {
                    setNominalBayar(e.target.value);
                    setFormError('');
                  }}
                  placeholder={`Maksimal ${activeBill.sisaTagihan}`}
                  className="w-full px-3.5 py-2.5 text-base font-mono font-semibold border border-slate-300 rounded-lg"
                />
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setNominalBayar(String(activeBill.sisaTagihan))}
                    className="px-2.5 py-1 text-xs font-medium text-[#0F2140] bg-slate-100 hover:bg-slate-200 rounded-md"
                  >
                    Lunasi ({formatRupiah(activeBill.sisaTagihan)})
                  </button>
                  {activeBill.sisaTagihan >= 100000 && (
                    <button
                      type="button"
                      onClick={() => setNominalBayar('50000')}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                    >
                      Cicil Rp50.000
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bayar-metode" className="block text-xs font-semibold text-slate-700 mb-1">
                    Metode Pembayaran
                  </label>
                  <select
                    id="bayar-metode"
                    value={metode}
                    onChange={(e) => setMetode(e.target.value as MetodePembayaran)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    {data.yayasan.metodePembayaranAktif.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bayar-tanggal" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Transaksi
                  </label>
                  <input
                    id="bayar-tanggal"
                    type="date"
                    required
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="bayar-ket" className="block text-xs font-semibold text-slate-700 mb-1">
                  Keterangan
                </label>
                <input
                  id="bayar-ket"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="mis. Cicilan tahap 1 / Transfer BRI a.n Wali"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {nominalNumber > 0 && nominalNumber <= activeBill.sisaTagihan && (
                <div className="flex items-center justify-between text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-slate-600">Estimasi Sisa Setelah Bayar</span>
                  <span className={`font-mono font-bold ${previewSisa === 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {formatRupiah(previewSisa)} ({previewSisa === 0 ? 'Lunas' : 'Belum Lunas'})
                  </span>
                </div>
              )}

              {formError && (
                <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg transition-colors"
              >
                Proses Pembayaran
              </button>
            </form>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Konfirmasi Transaksi Pembayaran"
        description="Pastikan nominal pembayaran dan siswa sudah sesuai sebelum kuitansi diterbitkan."
        details={[
          { label: 'Siswa', value: activeSiswa?.namaLengkap ?? '-' },
          {
            label: 'Pembayaran',
            value: activeBill
              ? `${data.jenisPembayaran.find((j) => j.id === activeBill.jenisPembayaranId)?.nama ?? '-'} (${activeBill.periodeLabel})`
              : '-',
          },
          { label: 'Nominal Bayar', value: formatRupiah(nominalNumber) },
          { label: 'Metode', value: metode },
          { label: 'Sisa Tagihan Baru', value: formatRupiah(previewSisa) },
        ]}
        confirmLabel="Simpan & Terbitkan Bukti"
        onConfirm={() => void handleExecutePayment()}
        onCancel={() => setConfirmOpen(false)}
      />

      <PaymentReceiptModal transaksi={receiptTrx} onClose={() => setReceiptTrx(null)} />
    </div>
  );
}

export function RiwayatPembayaranView() {
  const { data, currentUser, selectedUnitId, voidPayment } = useAppStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'berhasil' | 'void'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [receiptTrx, setReceiptTrx] = useState<TransaksiPembayaran | null>(null);
  const [voidTarget, setVoidTarget] = useState<TransaksiPembayaran | null>(null);
  const [voidAlasan, setVoidAlasan] = useState('');
  const [voidError, setVoidError] = useState('');

  const canVoid = currentUser ? canApproveOrVoid(currentUser.role) : false;

  const studentClassMap = useMemo(() => {
    const map = new Map<string, string>();
    data.penempatanSiswa.forEach((p) => {
      if (p.status === 'aktif') map.set(p.siswaId, p.kelasId);
    });
    return map;
  }, [data.penempatanSiswa]);

  const filtered = useMemo(() => {
    if (!currentUser) return [];
    const scoped = filterByUserScope(data.transaksiPembayaran, currentUser, selectedUnitId, { studentClassMap });
    const q = search.trim().toLowerCase();
    return scoped
      .filter((t) => {
        if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
        if (dateFrom && t.tanggalTransaksi < dateFrom) return false;
        if (dateTo && t.tanggalTransaksi > dateTo) return false;
        if (q) {
          const sw = data.siswa.find((s) => s.id === t.siswaId);
          const match =
            t.nomorTransaksi.toLowerCase().includes(q) ||
            (sw?.namaLengkap.toLowerCase().includes(q) ?? false) ||
            (sw?.nis.toLowerCase().includes(q) ?? false);
          if (!match) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.tanggalTransaksi.localeCompare(a.tanggalTransaksi) ||
          b.nomorTransaksi.localeCompare(a.nomorTransaksi),
      );
  }, [currentUser, data.siswa, data.transaksiPembayaran, dateFrom, dateTo, search, selectedUnitId, statusFilter, studentClassMap]);

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    const res = await voidPayment(voidTarget.id, voidAlasan);
    if (!res.ok) {
      setVoidError(res.error ?? 'Gagal membatalkan transaksi.');
      return;
    }
    setVoidTarget(null);
    setVoidAlasan('');
    setVoidError('');
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. transaksi, NIS, atau nama siswa..."
            aria-label="Cari riwayat pembayaran"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="riwayat-status" className="sr-only">Filter Status</label>
          <select
            id="riwayat-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'berhasil' | 'void')}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          >
            <option value="ALL">Semua Status</option>
            <option value="berhasil">Berhasil</option>
            <option value="void">Dibatalkan (Void)</option>
          </select>
        </div>
        <input
          type="date"
          aria-label="Dari tanggal"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <input
          type="date"
          aria-label="Sampai tanggal"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">No. Transaksi · Tanggal</th>
                <th className="py-3 px-4 font-semibold">Siswa · Unit · Kelas</th>
                <th className="py-3 px-4 font-semibold">Pembayaran · Metode</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                <th className="py-3 px-4 font-semibold">Petugas · Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((trx) => {
                const sw = data.siswa.find((s) => s.id === trx.siswaId);
                const un = data.units.find((u) => u.id === trx.unitId);
                const kls = data.kelas.find((k) => k.id === trx.kelasId);
                const jp = data.jenisPembayaran.find((j) => j.id === trx.jenisPembayaranId);

                return (
                  <tr key={trx.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-mono text-xs font-semibold text-slate-900">{trx.nomorTransaksi}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatTanggalIndonesia(trx.tanggalTransaksi, data.yayasan.formatTanggal)}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{sw?.namaLengkap ?? '-'}</p>
                      <p className="text-xs text-slate-500">{sw?.nis} · {un?.kode} · {kls?.nama ?? '-'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-800">{jp?.nama ?? '-'}</p>
                      <p className="text-xs text-slate-500">{trx.metodePembayaran}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatRupiah(trx.nominalBayar)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs text-slate-700">{trx.petugasNama}</p>
                      <p className={`text-xs font-semibold ${trx.status === 'berhasil' ? 'text-emerald-700' : 'text-red-700'}`}>
                        {trx.status === 'berhasil' ? 'Berhasil' : `Void (${trx.voidAlasan})`}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        aria-label={`Lihat bukti PDF ${trx.nomorTransaksi}`}
                        onClick={() => setReceiptTrx(trx)}
                        className="text-xs font-semibold text-[#0F2140] hover:underline"
                      >
                        Bukti / PDF
                      </button>
                      {canVoid && trx.status === 'berhasil' && (
                        <button
                          type="button"
                          aria-label={`Void transaksi ${trx.nomorTransaksi}`}
                          onClick={() => {
                            setVoidTarget(trx);
                            setVoidAlasan('');
                            setVoidError('');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          Void
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                    Tidak ada riwayat transaksi yang sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Void / Koreksi Modal */}
      {voidTarget && (
        <div role="dialog" aria-modal="true" aria-label="Pembatalan Transaksi" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmVoid} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-slate-900">Pembatalan / Koreksi Transaksi (Void)</h3>
              <p className="text-xs text-slate-600">
                Transaksi <strong>{voidTarget.nomorTransaksi}</strong> ({formatRupiah(voidTarget.nominalBayar)}) tidak dihapus permanen, melainkan ditandai Void dengan audit trail dan mengembalikan sisa tagihan siswa.
              </p>
            </div>
            <div>
              <label htmlFor="void-alasan" className="block text-xs font-semibold text-slate-700 mb-1">
                Alasan Pembatalan *
              </label>
              <textarea
                id="void-alasan"
                rows={3}
                required
                value={voidAlasan}
                onChange={(e) => {
                  setVoidAlasan(e.target.value);
                  setVoidError('');
                }}
                placeholder="Jelaskan alasan koreksi/pembatalan secara rinci..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            {voidError && <p className="text-xs text-red-700 font-medium">{voidError}</p>}
            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={() => setVoidTarget(null)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg">
                Konfirmasi Void
              </button>
            </div>
          </form>
        </div>
      )}

      <PaymentReceiptModal transaksi={receiptTrx} onClose={() => setReceiptTrx(null)} />
    </div>
  );
}
