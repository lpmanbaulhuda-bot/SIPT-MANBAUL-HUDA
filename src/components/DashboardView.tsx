import React, { useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { ArrowRight, Download } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggalIndonesia } from '../domain/financeEngine';
import { filterByUserScope, isFoundationWideRole, ROLE_LABELS } from '../domain/rbac';
import { exportPaymentReceiptPDF } from '../utils/exportUtils';
import type { NavModuleId } from '../domain/types';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

interface DashboardViewProps {
  onNavigate: (moduleId: NavModuleId) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { data, currentUser, selectedUnitId } = useAppStore();

  const studentClassMap = useMemo(() => {
    const map = new Map<string, string>();
    data.penempatanSiswa.forEach((p) => {
      if (p.status === 'aktif') map.set(p.siswaId, p.kelasId);
    });
    return map;
  }, [data.penempatanSiswa]);

  const scopedSiswa = useMemo(
    () =>
      currentUser
        ? filterByUserScope(data.siswa, currentUser, selectedUnitId, {
            entityType: 'siswa',
            studentClassMap,
          })
        : [],
    [currentUser, data.siswa, selectedUnitId, studentClassMap],
  );

  const scopedTagihan = useMemo(
    () =>
      currentUser
        ? filterByUserScope(data.tagihan, currentUser, selectedUnitId, { studentClassMap })
        : [],
    [currentUser, data.tagihan, selectedUnitId, studentClassMap],
  );

  const scopedTransaksi = useMemo(
    () =>
      currentUser
        ? filterByUserScope(data.transaksiPembayaran, currentUser, selectedUnitId, { studentClassMap }).sort(
            (a, b) =>
              b.tanggalTransaksi.localeCompare(a.tanggalTransaksi) ||
              b.nomorTransaksi.localeCompare(a.nomorTransaksi),
          )
        : [],
    [currentUser, data.transaksiPembayaran, selectedUnitId, studentClassMap],
  );

  const scopedRekening = useMemo(
    () =>
      currentUser
        ? filterByUserScope(data.rekeningTabungan, currentUser, selectedUnitId, { studentClassMap })
        : [],
    [currentUser, data.rekeningTabungan, selectedUnitId, studentClassMap],
  );

  const scopedMutasiTabungan = useMemo(
    () =>
      currentUser
        ? filterByUserScope(data.transaksiTabungan, currentUser, selectedUnitId, { studentClassMap })
        : [],
    [currentUser, data.transaksiTabungan, selectedUnitId, studentClassMap],
  );

  const scopedKelas = useMemo(
    () => (currentUser ? filterByUserScope(data.kelas, currentUser, selectedUnitId) : []),
    [currentUser, data.kelas, selectedUnitId],
  );

  if (!currentUser) return null;

  const validPayments = scopedTransaksi.filter((t) => t.status === 'berhasil');
  const totalPenerimaan = validPayments.reduce((acc, t) => acc + t.nominalBayar, 0);
  const totalTunggakan = scopedTagihan.reduce((acc, t) => acc + t.sisaTagihan, 0);
  const totalSaldoTabungan = scopedRekening.reduce((acc, r) => acc + r.saldoAkhir, 0);
  const totalSetoranTabungan = scopedMutasiTabungan
    .filter((m) => m.status === 'berhasil' && m.jenis === 'setoran')
    .reduce((acc, m) => acc + m.nominal, 0);
  const totalPenarikanTabungan = scopedMutasiTabungan
    .filter((m) => m.status === 'berhasil' && m.jenis === 'penarikan')
    .reduce((acc, m) => acc + m.nominal, 0);

  const siswaBelumLunasCount = new Set(
    scopedTagihan.filter((t) => t.status !== 'lunas').map((t) => t.siswaId),
  ).size;

  // Chart 1: Penerimaan per Bulan (Sep - Des 2026)
  const months = [
    { key: '2026-09', label: 'Sep 2026' },
    { key: '2026-10', label: 'Okt 2026' },
    { key: '2026-11', label: 'Nov 2026' },
    { key: '2026-12', label: 'Des 2026' },
  ];
  const monthlyRevenue = months.map((m) =>
    validPayments
      .filter((t) => t.tanggalTransaksi.startsWith(m.key))
      .reduce((acc, t) => acc + t.nominalBayar, 0),
  );

  const monthlyBarData = {
    labels: months.map((m) => m.label),
    datasets: [
      {
        label: 'Penerimaan Pembayaran (Rp)',
        data: monthlyRevenue,
        backgroundColor: '#0F2140',
        borderRadius: 6,
      },
    ],
  };

  // Chart 2: Perbandingan Penerimaan Antarunit
  const unitComparisonLabels = data.units.map((u) => u.kode);
  const unitRevenueValues = data.units.map((u) =>
    data.transaksiPembayaran
      .filter((t) => t.status === 'berhasil' && t.unitId === u.id)
      .reduce((acc, t) => acc + t.nominalBayar, 0),
  );

  const unitDoughnutData = {
    labels: unitComparisonLabels,
    datasets: [
      {
        data: unitRevenueValues,
        backgroundColor: ['#0F2140', '#1E3A6D', '#3B66A8', '#648DC9', '#94B4E0'],
        borderWidth: 1,
        borderColor: '#ffffff',
      },
    ],
  };

  // ==================== DASHBOARD WALI MURID ====================
  if (currentUser.role === 'wali_murid') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Portal Wali Murid · {data.yayasan.nama}</p>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-1">{currentUser.nama}</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Terhubung dengan {scopedSiswa.length} siswa aktif lintas unit pendidikan.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('riwayat_pembayaran')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg whitespace-nowrap"
            >
              Riwayat & Bukti Bayar
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tabungan_siswa')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              Buku Tabungan
            </button>
          </div>
        </div>

        {/* Ringkasan KPI Wali Murid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Total Sisa Tagihan Anak</p>
            <p className={`font-mono text-2xl font-bold mt-2 tabular-nums ${totalTunggakan > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
              {formatRupiah(totalTunggakan)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {scopedTagihan.filter((t) => t.status !== 'lunas').length} tagihan belum lunas
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Total Pembayaran Lunas</p>
            <p className="font-mono text-2xl font-bold text-emerald-700 mt-2 tabular-nums">
              {formatRupiah(totalPenerimaan)}
            </p>
            <p className="text-xs text-slate-500 mt-1">{validPayments.length} transaksi tercatat</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Total Saldo Tabungan Anak</p>
            <p className="font-mono text-2xl font-bold text-[#0F2140] mt-2 tabular-nums">
              {formatRupiah(totalSaldoTabungan)}
            </p>
            <p className="text-xs text-slate-500 mt-1">{scopedRekening.length} rekening tabungan aktif</p>
          </div>
        </div>

        {/* Daftar Anak & Ringkasan */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {scopedSiswa.map((anak) => {
            const unit = data.units.find((u) => u.id === anak.unitId);
            const kelasId = studentClassMap.get(anak.id);
            const kls = data.kelas.find((k) => k.id === kelasId);
            const anakTagihan = scopedTagihan.filter((t) => t.siswaId === anak.id);
            const sisaAnak = anakTagihan.reduce((acc, t) => acc + t.sisaTagihan, 0);
            const rekAnak = scopedRekening.find((r) => r.siswaId === anak.id);

            return (
              <div key={anak.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">{anak.namaLengkap}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      NIS <span className="font-mono">{anak.nis}</span> · {unit?.nama ?? '-'} · {kls?.nama ?? '-'}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold ${sisaAnak > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                    {sisaAnak > 0 ? 'Ada Tunggakan' : 'Semua Lunas'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">Sisa Tagihan</p>
                    <p className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">
                      {formatRupiah(sisaAnak)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Saldo Tabungan ({rekAnak?.nomorRekening ?? '-'})</p>
                    <p className="font-mono text-base font-bold text-[#0F2140] tabular-nums mt-0.5">
                      {formatRupiah(rekAnak?.saldoAkhir ?? 0)}
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-700 mb-2">Rincian Tagihan</p>
                  <div className="divide-y divide-slate-100">
                    {anakTagihan.map((t) => {
                      const jp = data.jenisPembayaran.find((j) => j.id === t.jenisPembayaranId);
                      return (
                        <div key={t.id} className="py-2 flex items-center justify-between text-xs gap-2">
                          <div>
                            <p className="font-medium text-slate-800">{jp?.nama ?? '-'} — {t.periodeLabel}</p>
                            <p className="text-slate-500">
                              Tagihan {formatRupiah(t.totalTagihan)} · Terbayar {formatRupiah(t.totalTerbayar)}
                            </p>
                          </div>
                          <span
                            className={`font-semibold whitespace-nowrap ${
                              t.status === 'lunas'
                                ? 'text-emerald-700'
                                : t.status === 'belum_lunas'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }`}
                          >
                            {t.status === 'lunas'
                              ? 'Lunas'
                              : t.status === 'belum_lunas'
                                ? `Sisa ${formatRupiah(t.sisaTagihan)}`
                                : 'Belum Bayar'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Riwayat Pembayaran Terbaru Anak */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">Riwayat Pembayaran Terbaru</h3>
            <span className="text-xs text-slate-500">Unduh bukti pembayaran PDF kapan saja</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">No. Transaksi</th>
                  <th className="py-3 px-4 font-semibold">Siswa</th>
                  <th className="py-3 px-4 font-semibold">Pembayaran</th>
                  <th className="py-3 px-4 font-semibold">Tanggal</th>
                  <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                  <th className="py-3 px-4 font-semibold text-right">Bukti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {validPayments.slice(0, 6).map((trx) => {
                  const sw = data.siswa.find((s) => s.id === trx.siswaId);
                  const un = data.units.find((u) => u.id === trx.unitId);
                  const kl = data.kelas.find((k) => k.id === trx.kelasId);
                  const jp = data.jenisPembayaran.find((j) => j.id === trx.jenisPembayaranId);
                  return (
                    <tr key={trx.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">{trx.nomorTransaksi}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{sw?.namaLengkap ?? '-'}</td>
                      <td className="py-3 px-4 text-slate-600">{jp?.nama ?? '-'}</td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums">
                        {formatTanggalIndonesia(trx.tanggalTransaksi, data.yayasan.formatTanggal)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatRupiah(trx.nominalBayar)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          aria-label={`Unduh bukti PDF ${trx.nomorTransaksi}`}
                          onClick={() =>
                            exportPaymentReceiptPDF({
                              yayasan: data.yayasan,
                              unit: un,
                              siswa: sw,
                              kelas: kl,
                              jenis: jp,
                              transaksi: trx,
                            })
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2140] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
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

  // ==================== DASHBOARD STAFF / ADMIN / BENDAHARA / KEPALA UNIT ====================
  const kpiCards =
    currentUser.role === 'bendahara'
      ? [
          {
            label: 'Total Penerimaan Pembayaran',
            value: formatRupiah(totalPenerimaan),
            sub: `${validPayments.length} transaksi berhasil`,
            tone: 'text-emerald-700',
          },
          {
            label: 'Total Setoran Tabungan',
            value: formatRupiah(totalSetoranTabungan),
            sub: `Penarikan: ${formatRupiah(totalPenarikanTabungan)}`,
            tone: 'text-[#0F2140]',
          },
          {
            label: 'Saldo Tabungan Aktif',
            value: formatRupiah(totalSaldoTabungan),
            sub: `${scopedRekening.length} rekening siswa`,
            tone: 'text-[#0F2140]',
          },
          {
            label: 'Total Tunggakan Unit',
            value: formatRupiah(totalTunggakan),
            sub: `${siswaBelumLunasCount} siswa belum lunas`,
            tone: 'text-red-700',
          },
        ]
      : [
          {
            label: isFoundationWideRole(currentUser.role) ? 'Siswa & Unit Yayasan' : 'Siswa & Kelas Unit',
            value: `${scopedSiswa.length} Siswa`,
            sub: isFoundationWideRole(currentUser.role)
              ? `${data.units.length} unit aktif · ${ROLE_LABELS[currentUser.role]}`
              : `${scopedKelas.length} kelas aktif · ${ROLE_LABELS[currentUser.role]}`,
            tone: 'text-slate-900',
          },
          {
            label: 'Total Penerimaan Pembayaran',
            value: formatRupiah(totalPenerimaan),
            sub: `${validPayments.length} transaksi tercatat`,
            tone: 'text-emerald-700',
          },
          {
            label: 'Total Tunggakan Pembayaran',
            value: formatRupiah(totalTunggakan),
            sub: `${siswaBelumLunasCount} siswa memiliki tunggakan`,
            tone: 'text-red-700',
          },
          {
            label: 'Total Saldo Tabungan Siswa',
            value: formatRupiah(totalSaldoTabungan),
            sub: `Terpisah dari kas SPP (${scopedRekening.length} rekening)`,
            tone: 'text-[#0F2140]',
          },
        ];

  return (
    <div className="space-y-6">
      {/* KPI Stat Strip */}
      <section aria-label="Ringkasan statistik keuangan" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`font-mono text-xl lg:text-2xl font-bold mt-2 tabular-nums ${card.tone}`}>
              {card.value}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">{card.sub}</p>
          </div>
        ))}
      </section>

      {/* Charts Section */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">Grafik Penerimaan Pembayaran per Bulan</h2>
              <p className="text-xs text-slate-500 mt-0.5">Akumulasi transaksi pembayaran pendidikan berstatus berhasil</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('laporan_keuangan')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2140] hover:underline whitespace-nowrap"
            >
              Lihat Laporan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            <Bar
              data={monthlyBarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    ticks: {
                      callback: (val) => `Rp${Number(val).toLocaleString('id-ID')}`,
                    },
                  },
                },
              }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display text-sm font-bold text-slate-900">Perbandingan Antarunit</h2>
            <p className="text-xs text-slate-500 mt-0.5">Distribusi penerimaan pembayaran per unit</p>
          </div>
          <div className="h-52 flex items-center justify-center">
            <Doughnut
              data={unitDoughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: { boxWidth: 10, font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </div>
      </section>

      {/* Ringkasan Per Unit (Foundation-Wide) */}
      {isFoundationWideRole(currentUser.role) && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">Ringkasan Keuangan Seluruh Unit Pendidikan</h2>
              <p className="text-xs text-slate-500 mt-0.5">Pemisahan data penerimaan pendidikan, tunggakan, dan saldo tabungan per unit</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transaksi_pembayaran')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg whitespace-nowrap"
            >
              Input Pembayaran
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Unit Pendidikan</th>
                  <th className="py-3 px-4 font-semibold text-right">Siswa</th>
                  <th className="py-3 px-4 font-semibold text-right">Penerimaan</th>
                  <th className="py-3 px-4 font-semibold text-right">Tunggakan</th>
                  <th className="py-3 px-4 font-semibold text-right">Saldo Tabungan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.units.map((u) => {
                  const jmlSiswa = data.siswa.filter((s) => s.unitId === u.id).length;
                  const terima = data.transaksiPembayaran
                    .filter((t) => t.unitId === u.id && t.status === 'berhasil')
                    .reduce((a, b) => a + b.nominalBayar, 0);
                  const tunggak = data.tagihan
                    .filter((t) => t.unitId === u.id)
                    .reduce((a, b) => a + b.sisaTagihan, 0);
                  const saldo = data.rekeningTabungan
                    .filter((r) => r.unitId === u.id)
                    .reduce((a, b) => a + b.saldoAkhir, 0);

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{u.nama}</p>
                        <p className="text-xs text-slate-500">{u.kode} · Kepala: {u.kepalaUnit}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">{jmlSiswa}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        {formatRupiah(terima)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-red-700">
                        {formatRupiah(tunggak)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0F2140]">
                        {formatRupiah(saldo)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Aktivitas Transaksi Terbaru */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-slate-900">Aktivitas Transaksi Pembayaran Terbaru</h2>
          <button
            type="button"
            onClick={() => onNavigate('riwayat_pembayaran')}
            className="text-xs font-semibold text-[#0F2140] hover:underline whitespace-nowrap"
          >
            Semua Riwayat
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">No. Transaksi</th>
                <th className="py-3 px-4 font-semibold">Siswa · Unit</th>
                <th className="py-3 px-4 font-semibold">Jenis Pembayaran</th>
                <th className="py-3 px-4 font-semibold">Tanggal · Metode</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                <th className="py-3 px-4 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedTransaksi.slice(0, 6).map((trx) => {
                const sw = data.siswa.find((s) => s.id === trx.siswaId);
                const un = data.units.find((u) => u.id === trx.unitId);
                const jp = data.jenisPembayaran.find((j) => j.id === trx.jenisPembayaranId);
                return (
                  <tr key={trx.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{trx.nomorTransaksi}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{sw?.namaLengkap ?? '-'}</p>
                      <p className="text-xs text-slate-500">{sw?.nis} · {un?.kode}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{jp?.nama ?? '-'}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                      {formatTanggalIndonesia(trx.tanggalTransaksi, data.yayasan.formatTanggal)} · {trx.metodePembayaran}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(trx.nominalBayar)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`text-xs font-semibold ${
                          trx.status === 'berhasil' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {trx.status === 'berhasil' ? 'Berhasil' : 'Void'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {scopedTransaksi.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                    Belum ada transaksi pembayaran pada cakupan filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
