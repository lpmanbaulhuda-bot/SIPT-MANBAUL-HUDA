import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { computeSavingsBalance, formatRupiah, formatTanggalIndonesia } from '../domain/financeEngine';
import { filterByUserScope, isFoundationWideRole } from '../domain/rbac';
import { exportReportPDF, exportToExcel } from '../utils/exportUtils';

type ReportTab = 'pembayaran' | 'tunggakan' | 'tabungan' | 'rekap_yayasan';

export function ReportsView() {
  const { data, currentUser, selectedUnitId } = useAppStore();
  const [activeTab, setActiveTab] = useState<ReportTab>('pembayaran');
  const [unitFilter, setUnitFilter] = useState<string>(selectedUnitId || 'ALL');
  const [kelasFilter, setKelasFilter] = useState<string>('ALL');
  const [jenisFilter, setJenisFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('2026-07-01');
  const [dateTo, setDateTo] = useState<string>('2027-06-30');

  if (!currentUser) return null;

  const accessibleUnits = isFoundationWideRole(currentUser.role)
    ? data.units
    : data.units.filter((u) => currentUser.unitIds.includes(u.id));

  const effectiveUnitId = isFoundationWideRole(currentUser.role)
    ? unitFilter
    : currentUser.unitIds.includes(unitFilter)
      ? unitFilter
      : currentUser.unitIds[0] || 'ALL';

  const unitLabel =
    effectiveUnitId === 'ALL'
      ? 'Semua Unit Pendidikan'
      : data.units.find((u) => u.id === effectiveUnitId)?.nama ?? '-';

  const periodeLabel = `${formatTanggalIndonesia(dateFrom, data.yayasan.formatTanggal)} s/d ${formatTanggalIndonesia(dateTo, data.yayasan.formatTanggal)}`;

  // 1. Filtered Payment Transactions
  const filteredPayments = useMemo(() => {
    const scoped = filterByUserScope(data.transaksiPembayaran, currentUser, effectiveUnitId);
    return scoped
      .filter((t) => {
        if (t.status !== 'berhasil') return false;
        if (kelasFilter !== 'ALL' && t.kelasId !== kelasFilter) return false;
        if (jenisFilter !== 'ALL' && t.jenisPembayaranId !== jenisFilter) return false;
        if (dateFrom && t.tanggalTransaksi < dateFrom) return false;
        if (dateTo && t.tanggalTransaksi > dateTo) return false;
        return true;
      })
      .sort(
        (a, b) =>
          b.tanggalTransaksi.localeCompare(a.tanggalTransaksi) ||
          b.nomorTransaksi.localeCompare(a.nomorTransaksi),
      );
  }, [currentUser, data.transaksiPembayaran, dateFrom, dateTo, effectiveUnitId, jenisFilter, kelasFilter]);

  // 2. Filtered Arrears (Tunggakan)
  const filteredArrears = useMemo(() => {
    const scoped = filterByUserScope(data.tagihan, currentUser, effectiveUnitId);
    return scoped.filter((t) => {
      if (t.sisaTagihan <= 0) return false;
      if (kelasFilter !== 'ALL' && t.kelasId !== kelasFilter) return false;
      if (jenisFilter !== 'ALL' && t.jenisPembayaranId !== jenisFilter) return false;
      return true;
    });
  }, [currentUser, data.tagihan, effectiveUnitId, jenisFilter, kelasFilter]);

  // 3. Filtered Savings (Strictly separated from education payments)
  const filteredSavings = useMemo(() => {
    const scopedRek = filterByUserScope(data.rekeningTabungan, currentUser, effectiveUnitId);
    return scopedRek.map((rek) => {
      const mutasi = data.transaksiTabungan.filter(
        (m) =>
          m.rekeningId === rek.id &&
          (!dateFrom || m.tanggalTransaksi >= dateFrom) &&
          (!dateTo || m.tanggalTransaksi <= dateTo),
      );
      const calc = computeSavingsBalance(rek.saldoAwal, mutasi);
      return { rek, ...calc };
    });
  }, [currentUser, data.rekeningTabungan, data.transaksiTabungan, dateFrom, dateTo, effectiveUnitId]);

  // 4. Foundation Recap per Unit
  const recapRows = useMemo(() => {
    const targetUnits = effectiveUnitId === 'ALL' ? accessibleUnits : accessibleUnits.filter((u) => u.id === effectiveUnitId);
    return targetUnits.map((u) => {
      const jmlSiswa = data.siswa.filter((s) => s.unitId === u.id).length;
      const penerimaan = data.transaksiPembayaran
        .filter((t) => t.unitId === u.id && t.status === 'berhasil' && t.tanggalTransaksi >= dateFrom && t.tanggalTransaksi <= dateTo)
        .reduce((a, b) => a + b.nominalBayar, 0);
      const tunggakan = data.tagihan.filter((t) => t.unitId === u.id).reduce((a, b) => a + b.sisaTagihan, 0);
      const saldoTabungan = data.rekeningTabungan.filter((r) => r.unitId === u.id).reduce((a, b) => a + b.saldoAkhir, 0);
      return { unit: u, jmlSiswa, penerimaan, tunggakan, saldoTabungan };
    });
  }, [accessibleUnits, data.rekeningTabungan, data.siswa, data.tagihan, data.transaksiPembayaran, dateFrom, dateTo, effectiveUnitId]);

  const handleExport = (format: 'excel' | 'pdf') => {
    if (activeTab === 'pembayaran') {
      const headers = ['No. Transaksi', 'Tanggal', 'Unit', 'Siswa', 'Jenis Pembayaran', 'Metode', 'Nominal (Rp)', 'Petugas'];
      const rows = filteredPayments.map((t) => [
        t.nomorTransaksi,
        t.tanggalTransaksi,
        data.units.find((u) => u.id === t.unitId)?.kode ?? '-',
        data.siswa.find((s) => s.id === t.siswaId)?.namaLengkap ?? '-',
        data.jenisPembayaran.find((j) => j.id === t.jenisPembayaranId)?.nama ?? '-',
        t.metodePembayaran,
        format === 'excel' ? t.nominalBayar : formatRupiah(t.nominalBayar),
        t.petugasNama,
      ]);
      const total = filteredPayments.reduce((a, b) => a + b.nominalBayar, 0);
      if (format === 'excel') {
        exportToExcel('Laporan_Pembayaran', 'Laporan_Pembayaran_SIPTS', headers, rows, [
          data.yayasan.nama,
          `Laporan Penerimaan Pembayaran — ${unitLabel} (${periodeLabel})`,
          `Total Penerimaan: ${formatRupiah(total)}`,
        ]);
      } else {
        exportReportPDF({
          yayasan: data.yayasan,
          judul: 'LAPORAN PENERIMAAN PEMBAYARAN PENDIDIKAN',
          periode: periodeLabel,
          unitLabel,
          headers,
          rows,
          summaryLines: [`Total Transaksi: ${filteredPayments.length}   |   Total Penerimaan: ${formatRupiah(total)}`],
          fileName: 'Laporan_Pembayaran_SIPTS',
        });
      }
      return;
    }

    if (activeTab === 'tunggakan') {
      const headers = ['NIS', 'Nama Siswa', 'Unit', 'Kelas', 'Jenis Pembayaran', 'Periode', 'Total Tagihan', 'Terbayar', 'Sisa Tunggakan'];
      const rows = filteredArrears.map((t) => {
        const sw = data.siswa.find((s) => s.id === t.siswaId);
        return [
          sw?.nis ?? '-',
          sw?.namaLengkap ?? '-',
          data.units.find((u) => u.id === t.unitId)?.kode ?? '-',
          data.kelas.find((k) => k.id === t.kelasId)?.nama ?? '-',
          data.jenisPembayaran.find((j) => j.id === t.jenisPembayaranId)?.nama ?? '-',
          t.periodeLabel,
          format === 'excel' ? t.totalTagihan : formatRupiah(t.totalTagihan),
          format === 'excel' ? t.totalTerbayar : formatRupiah(t.totalTerbayar),
          format === 'excel' ? t.sisaTagihan : formatRupiah(t.sisaTagihan),
        ];
      });
      const total = filteredArrears.reduce((a, b) => a + b.sisaTagihan, 0);
      if (format === 'excel') {
        exportToExcel('Laporan_Tunggakan', 'Laporan_Tunggakan_SIPTS', headers, rows, [
          data.yayasan.nama,
          `Laporan Tunggakan Siswa — ${unitLabel}`,
          `Total Tunggakan: ${formatRupiah(total)}`,
        ]);
      } else {
        exportReportPDF({
          yayasan: data.yayasan,
          judul: 'LAPORAN TUNGGAKAN PEMBAYARAN SISWA',
          periode: periodeLabel,
          unitLabel,
          headers,
          rows,
          summaryLines: [`Jumlah Tagihan Menunggak: ${filteredArrears.length}   |   Total Tunggakan: ${formatRupiah(total)}`],
          fileName: 'Laporan_Tunggakan_SIPTS',
        });
      }
      return;
    }

    if (activeTab === 'tabungan') {
      const headers = ['No. Rekening', 'NIS', 'Nama Siswa', 'Unit', 'Saldo Awal', 'Total Setoran', 'Total Penarikan', 'Saldo Akhir'];
      const rows = filteredSavings.map((item) => {
        const sw = data.siswa.find((s) => s.id === item.rek.siswaId);
        return [
          item.rek.nomorRekening,
          sw?.nis ?? '-',
          sw?.namaLengkap ?? '-',
          data.units.find((u) => u.id === item.rek.unitId)?.kode ?? '-',
          format === 'excel' ? item.rek.saldoAwal : formatRupiah(item.rek.saldoAwal),
          format === 'excel' ? item.totalSetoran : formatRupiah(item.totalSetoran),
          format === 'excel' ? item.totalPenarikan : formatRupiah(item.totalPenarikan),
          format === 'excel' ? item.saldoAkhir : formatRupiah(item.saldoAkhir),
        ];
      });
      const totalSaldo = filteredSavings.reduce((a, b) => a + b.saldoAkhir, 0);
      if (format === 'excel') {
        exportToExcel('Laporan_Tabungan', 'Laporan_Tabungan_Siswa_SIPTS', headers, rows, [
          data.yayasan.nama,
          `Laporan Tabungan Siswa (Terpisah dari SPP) — ${unitLabel}`,
          `Total Saldo Tabungan: ${formatRupiah(totalSaldo)}`,
        ]);
      } else {
        exportReportPDF({
          yayasan: data.yayasan,
          judul: 'LAPORAN TABUNGAN SISWA (TERPISAH DARI PEMBAYARAN PENDIDIKAN)',
          periode: periodeLabel,
          unitLabel,
          headers,
          rows,
          summaryLines: [`Total Rekening: ${filteredSavings.length}   |   Total Saldo Tabungan: ${formatRupiah(totalSaldo)}`],
          fileName: 'Laporan_Tabungan_Siswa_SIPTS',
        });
      }
      return;
    }

    // Rekapitulasi Yayasan
    const headers = ['Kode Unit', 'Nama Unit Pendidikan', 'Jumlah Siswa', 'Penerimaan Pembayaran', 'Total Tunggakan', 'Saldo Tabungan Siswa'];
    const rows = recapRows.map((r) => [
      r.unit.kode,
      r.unit.nama,
      r.jmlSiswa,
      format === 'excel' ? r.penerimaan : formatRupiah(r.penerimaan),
      format === 'excel' ? r.tunggakan : formatRupiah(r.tunggakan),
      format === 'excel' ? r.saldoTabungan : formatRupiah(r.saldoTabungan),
    ]);
    const totTerima = recapRows.reduce((a, b) => a + b.penerimaan, 0);
    const totTunggak = recapRows.reduce((a, b) => a + b.tunggakan, 0);
    const totTab = recapRows.reduce((a, b) => a + b.saldoTabungan, 0);

    if (format === 'excel') {
      exportToExcel('Rekapitulasi_Yayasan', 'Rekapitulasi_Keuangan_Yayasan_SIPTS', headers, rows, [
        data.yayasan.nama,
        `Laporan Rekapitulasi Keuangan Yayasan (${periodeLabel})`,
        `Total Penerimaan: ${formatRupiah(totTerima)} | Tunggakan: ${formatRupiah(totTunggak)} | Saldo Tabungan: ${formatRupiah(totTab)}`,
      ]);
    } else {
      exportReportPDF({
        yayasan: data.yayasan,
        judul: 'LAPORAN REKAPITULASI KEUANGAN YAYASAN MULTI-UNIT',
        periode: periodeLabel,
        unitLabel,
        headers,
        rows,
        summaryLines: [
          `Total Penerimaan: ${formatRupiah(totTerima)}   |   Total Tunggakan: ${formatRupiah(totTunggak)}   |   Total Saldo Tabungan: ${formatRupiah(totTab)}`,
        ],
        fileName: 'Rekapitulasi_Keuangan_Yayasan_SIPTS',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Segmented Report Tabs & Export Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div role="tablist" aria-label="Kategori laporan keuangan" className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {[
            { id: 'pembayaran', label: 'Laporan Pembayaran' },
            { id: 'tunggakan', label: 'Laporan Tunggakan' },
            { id: 'tabungan', label: 'Laporan Tabungan' },
            { id: 'rekap_yayasan', label: 'Rekapitulasi Yayasan' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as ReportTab)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleExport('excel')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-lg whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] rounded-lg whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <div>
          <label htmlFor="lap-unit" className="block text-[11px] font-semibold text-slate-500 mb-1">Unit Pendidikan</label>
          <select
            id="lap-unit"
            value={effectiveUnitId}
            onChange={(e) => {
              setUnitFilter(e.target.value);
              setKelasFilter('ALL');
              setJenisFilter('ALL');
            }}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          >
            {isFoundationWideRole(currentUser.role) && <option value="ALL">Semua Unit</option>}
            {accessibleUnits.map((u) => <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="lap-kelas" className="block text-[11px] font-semibold text-slate-500 mb-1">Kelas</label>
          <select id="lap-kelas" value={kelasFilter} onChange={(e) => setKelasFilter(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg">
            <option value="ALL">Semua Kelas</option>
            {data.kelas
              .filter((k) => effectiveUnitId === 'ALL' || k.unitId === effectiveUnitId)
              .map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="lap-jenis" className="block text-[11px] font-semibold text-slate-500 mb-1">Jenis Pembayaran</label>
          <select id="lap-jenis" value={jenisFilter} onChange={(e) => setJenisFilter(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg">
            <option value="ALL">Semua Jenis</option>
            {data.jenisPembayaran
              .filter((j) => effectiveUnitId === 'ALL' || j.unitId === effectiveUnitId)
              .map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="lap-from" className="block text-[11px] font-semibold text-slate-500 mb-1">Dari Tanggal</label>
          <input id="lap-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label htmlFor="lap-to" className="block text-[11px] font-semibold text-slate-500 mb-1">Sampai Tanggal</label>
          <input id="lap-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
        </div>
      </div>

      {/* Report Content Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              {activeTab === 'pembayaran' && 'Laporan Penerimaan Pembayaran Pendidikan'}
              {activeTab === 'tunggakan' && 'Laporan Tunggakan Pembayaran Siswa'}
              {activeTab === 'tabungan' && 'Laporan Tabungan Siswa (Terpisah dari Pembayaran Pendidikan)'}
              {activeTab === 'rekap_yayasan' && 'Laporan Rekapitulasi Keuangan Yayasan Multi-Unit'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {data.yayasan.nama} · {unitLabel} · Periode {periodeLabel}
            </p>
          </div>
          <p className="font-mono text-sm font-bold text-[#0F2140] tabular-nums">
            {activeTab === 'pembayaran' && `Total: ${formatRupiah(filteredPayments.reduce((a, b) => a + b.nominalBayar, 0))}`}
            {activeTab === 'tunggakan' && `Total Tunggakan: ${formatRupiah(filteredArrears.reduce((a, b) => a + b.sisaTagihan, 0))}`}
            {activeTab === 'tabungan' && `Total Saldo: ${formatRupiah(filteredSavings.reduce((a, b) => a + b.saldoAkhir, 0))}`}
            {activeTab === 'rekap_yayasan' && `Total Penerimaan: ${formatRupiah(recapRows.reduce((a, b) => a + b.penerimaan, 0))}`}
          </p>
        </div>

        <div className="overflow-x-auto">
          {activeTab === 'pembayaran' && (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">No. Transaksi</th>
                  <th className="py-3 px-4 font-semibold">Tanggal</th>
                  <th className="py-3 px-4 font-semibold">Siswa · Unit</th>
                  <th className="py-3 px-4 font-semibold">Jenis Pembayaran</th>
                  <th className="py-3 px-4 font-semibold">Metode · Petugas</th>
                  <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4 font-mono text-xs">{t.nomorTransaksi}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatTanggalIndonesia(t.tanggalTransaksi, data.yayasan.formatTanggal)}</td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-900">{data.siswa.find((s) => s.id === t.siswaId)?.namaLengkap ?? '-'}</span>
                      <span className="text-xs text-slate-500"> · {data.units.find((u) => u.id === t.unitId)?.kode}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{data.jenisPembayaran.find((j) => j.id === t.jenisPembayaranId)?.nama ?? '-'}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{t.metodePembayaran} · {t.petugasNama}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">{formatRupiah(t.nominalBayar)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'tunggakan' && (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Siswa · NIS</th>
                  <th className="py-3 px-4 font-semibold">Unit · Kelas</th>
                  <th className="py-3 px-4 font-semibold">Jenis · Periode</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Tagihan</th>
                  <th className="py-3 px-4 font-semibold text-right">Terbayar</th>
                  <th className="py-3 px-4 font-semibold text-right">Sisa Tunggakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredArrears.map((t) => {
                  const sw = data.siswa.find((s) => s.id === t.siswaId);
                  return (
                    <tr key={t.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{sw?.namaLengkap ?? '-'}</p>
                        <p className="font-mono text-xs text-slate-500">{sw?.nis}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {data.units.find((u) => u.id === t.unitId)?.kode} · {data.kelas.find((k) => k.id === t.kelasId)?.nama ?? '-'}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {data.jenisPembayaran.find((j) => j.id === t.jenisPembayaranId)?.nama ?? '-'} ({t.periodeLabel})
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatRupiah(t.totalTagihan)}</td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums">{formatRupiah(t.totalTerbayar)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-red-700 tabular-nums">{formatRupiah(t.sisaTagihan)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {activeTab === 'tabungan' && (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">No. Rekening</th>
                  <th className="py-3 px-4 font-semibold">Siswa · Unit</th>
                  <th className="py-3 px-4 font-semibold text-right">Saldo Awal</th>
                  <th className="py-3 px-4 font-semibold text-right">Setoran Periode</th>
                  <th className="py-3 px-4 font-semibold text-right">Penarikan Periode</th>
                  <th className="py-3 px-4 font-semibold text-right">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSavings.map((item) => {
                  const sw = data.siswa.find((s) => s.id === item.rek.siswaId);
                  return (
                    <tr key={item.rek.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#0F2140] font-semibold">{item.rek.nomorRekening}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{sw?.namaLengkap ?? '-'}</p>
                        <p className="text-xs text-slate-500">{sw?.nis} · {data.units.find((u) => u.id === item.rek.unitId)?.kode}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatRupiah(item.rek.saldoAwal)}</td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums">{formatRupiah(item.totalSetoran)}</td>
                      <td className="py-3 px-4 text-right font-mono text-red-700 tabular-nums">{formatRupiah(item.totalPenarikan)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">{formatRupiah(item.saldoAkhir)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {activeTab === 'rekap_yayasan' && (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Unit Pendidikan</th>
                  <th className="py-3 px-4 font-semibold text-right">Jumlah Siswa</th>
                  <th className="py-3 px-4 font-semibold text-right">Penerimaan Pembayaran</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Tunggakan</th>
                  <th className="py-3 px-4 font-semibold text-right">Saldo Tabungan Siswa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recapRows.map((r) => (
                  <tr key={r.unit.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{r.unit.nama}</p>
                      <p className="text-xs text-slate-500">{r.unit.kode} · Kepala: {r.unit.kepalaUnit}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{r.jmlSiswa}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">{formatRupiah(r.penerimaan)}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-red-700 tabular-nums">{formatRupiah(r.tunggakan)}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F2140] tabular-nums">{formatRupiah(r.saldoTabungan)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
