import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatRupiah, formatTanggalIndonesia } from '../domain/financeEngine';
import type {
  JenisPembayaran,
  Kelas,
  RekeningTabungan,
  Siswa,
  TransaksiPembayaran,
  TransaksiTabungan,
  UnitPendidikan,
  Yayasan,
} from '../domain/types';

export function exportToExcel(
  sheetName: string,
  fileName: string,
  headers: string[],
  rows: (string | number)[][],
  metaLines?: string[],
): void {
  const aoa: (string | number)[][] = [];
  if (metaLines && metaLines.length > 0) {
    metaLines.forEach((line) => aoa.push([line]));
    aoa.push([]);
  }
  aoa.push(headers);
  rows.forEach((r) => aoa.push(r));

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

export function downloadStudentImportTemplate(): void {
  const headers = [
    'NIS',
    'NISN',
    'Nama Lengkap',
    'Jenis Kelamin (L/P)',
    'Tempat Lahir',
    'Tanggal Lahir (YYYY-MM-DD)',
    'Alamat',
    'Nama Ayah',
    'Nama Ibu',
    'Nomor Telepon Wali',
  ];
  const sampleRows = [
    [
      'MI-2026-101',
      '0198881101',
      'Sulaiman Al-Fatih',
      'L',
      'Bandung',
      '2019-06-15',
      'Jl. Cileunyi Raya No. 12',
      'H. Rahmat Hidayat',
      'Siti Halimah',
      '0813-2200-9901',
    ],
    [
      'MI-2026-102',
      '0198881102',
      'Khadijah Humaira',
      'P',
      'Bandung',
      '2019-08-20',
      'Perum Griya Indah Blok B2',
      'Dede Kurniawan',
      'Nining Yuningsih',
      '0813-2200-9902',
    ],
  ];
  exportToExcel('Template_Siswa', 'Template_Import_Data_Siswa_SIPTS', headers, sampleRows);
}

export async function parseStudentExcelFile(file: File): Promise<Record<string, string>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const sheet = workbook.Sheets[firstSheet];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return jsonRows.map((row) => {
    const mapped: Record<string, string> = {};
    for (const [key, val] of Object.entries(row)) {
      mapped[key.trim().toLowerCase()] = String(val ?? '').trim();
    }
    return mapped;
  });
}

export function exportReportPDF(options: {
  yayasan: Yayasan;
  judul: string;
  periode: string;
  unitLabel: string;
  headers: string[];
  rows: (string | number)[][];
  summaryLines?: string[];
  fileName: string;
}): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 33, 64);
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(options.yayasan.nama.toUpperCase(), 14, 11);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`${options.yayasan.alamat} | Telp: ${options.yayasan.telepon} | Email: ${options.yayasan.email}`, 14, 18);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(options.judul, 14, 35);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const today = formatTanggalIndonesia(new Date().toISOString().slice(0, 10), options.yayasan.formatTanggal);
  doc.text(`Unit: ${options.unitLabel}   |   Periode: ${options.periode}   |   Tanggal Cetak: ${today}`, 14, 41);

  autoTable(doc, {
    startY: 46,
    head: [options.headers],
    body: options.rows,
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 33, 64], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 120;
  if (options.summaryLines && options.summaryLines.length > 0) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    let y = finalY + 8;
    options.summaryLines.forEach((line) => {
      doc.text(line, 14, y);
      y += 5.5;
    });
  }

  doc.save(`${options.fileName}.pdf`);
}

export function exportPaymentReceiptPDF(params: {
  yayasan: Yayasan;
  unit?: UnitPendidikan;
  siswa?: Siswa;
  kelas?: Kelas;
  jenis?: JenisPembayaran;
  transaksi: TransaksiPembayaran;
}): void {
  const { yayasan, unit, siswa, kelas, jenis, transaksi } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  doc.setFillColor(15, 33, 64);
  doc.rect(0, 0, 148, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(yayasan.nama, 10, 11);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(unit?.nama ?? 'Unit Pendidikan', 10, 17);
  doc.text(`${yayasan.alamat.slice(0, 70)}`, 10, 23);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('BUKTI PEMBAYARAN PENDIDIKAN', 10, 38);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  const tgl = formatTanggalIndonesia(transaksi.tanggalTransaksi, yayasan.formatTanggal);
  doc.text(`No. Transaksi : ${transaksi.nomorTransaksi}`, 10, 45);
  doc.text(`Tanggal       : ${tgl}`, 10, 50);
  doc.text(`Status        : ${transaksi.status === 'berhasil' ? 'BERHASIL / SAH' : 'DIBATALKAN (VOID)'}`, 10, 55);

  doc.text(`Nama Siswa    : ${siswa?.namaLengkap ?? '-'}`, 10, 64);
  doc.text(`NIS           : ${siswa?.nis ?? '-'}`, 10, 69);
  doc.text(`Kelas / Unit  : ${kelas?.nama ?? '-'} / ${unit?.kode ?? '-'}`, 10, 74);

  autoTable(doc, {
    startY: 80,
    head: [['Rincian Pembayaran', 'Nominal']],
    body: [
      ['Jenis Pembayaran', jenis?.nama ?? '-'],
      ['Nominal Tarif', formatRupiah(transaksi.nominalTarif)],
      ['Potongan / Subsidi', formatRupiah(transaksi.potonganBiaya)],
      ['Total Dibayarkan', formatRupiah(transaksi.nominalBayar)],
      ['Metode Pembayaran', transaksi.metodePembayaran],
      ['Keterangan', transaksi.keterangan || '-'],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 33, 64], textColor: [255, 255, 255] },
    columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' } },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 150;
  doc.setFontSize(8.5);
  doc.text('Petugas Penerima,', 96, finalY + 12);
  doc.setFont('helvetica', 'bold');
  doc.text(transaksi.petugasNama, 96, finalY + 28);

  doc.save(`Kuitansi_${transaksi.nomorTransaksi}.pdf`);
}

export function exportSavingsReceiptPDF(params: {
  yayasan: Yayasan;
  unit?: UnitPendidikan;
  siswa?: Siswa;
  rekening?: RekeningTabungan;
  transaksi: TransaksiTabungan;
}): void {
  const { yayasan, unit, siswa, rekening, transaksi } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  doc.setFillColor(15, 33, 64);
  doc.rect(0, 0, 148, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(yayasan.nama, 10, 11);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Tabungan Siswa — ${unit?.nama ?? '-'}`, 10, 18);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(
    transaksi.jenis === 'setoran' ? 'BUKTI SETORAN TABUNGAN SISWA' : 'BUKTI PENARIKAN TABUNGAN SISWA',
    10,
    36,
  );

  const rows: [string, string][] = [
    ['Nomor Transaksi', transaksi.nomorTransaksi],
    ['Tanggal Transaksi', formatTanggalIndonesia(transaksi.tanggalTransaksi, yayasan.formatTanggal)],
    ['Nomor Rekening', rekening?.nomorRekening ?? '-'],
    ['Nama Siswa / NIS', `${siswa?.namaLengkap ?? '-'} (${siswa?.nis ?? '-'})`],
    ['Jenis Mutasi', transaksi.jenis === 'setoran' ? 'Setoran Tabungan' : 'Penarikan Tabungan'],
    ['Saldo Sebelumnya', formatRupiah(transaksi.saldoSebelum)],
    ['Nominal Transaksi', formatRupiah(transaksi.nominal)],
    ['Saldo Akhir', formatRupiah(transaksi.saldoSesudah)],
  ];
  if (transaksi.jenis === 'penarikan') {
    rows.push(['Nama Pengambil', transaksi.namaPengambil || '-']);
    rows.push(['Relasi dengan Wali', transaksi.relasiWali || '-']);
    rows.push(['Persetujuan Petugas', transaksi.persetujuanPetugas || '-']);
  }
  rows.push(['Keterangan', transaksi.keterangan || '-']);

  autoTable(doc, {
    startY: 42,
    head: [['Informasi Mutasi', 'Detail']],
    body: rows,
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 33, 64], textColor: [255, 255, 255] },
    columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' } },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 150;
  doc.setFontSize(8.5);
  doc.text('Petugas Tabungan,', 96, finalY + 12);
  doc.setFont('helvetica', 'bold');
  doc.text(transaksi.petugasNama, 96, finalY + 28);

  doc.save(`Tabungan_${transaksi.nomorTransaksi}.pdf`);
}
