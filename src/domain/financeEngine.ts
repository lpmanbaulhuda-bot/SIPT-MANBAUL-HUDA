import type {
  PotonganSiswa,
  RekeningTabungan,
  Siswa,
  StatusTagihan,
  Tagihan,
  TransaksiPembayaran,
  TransaksiTabungan,
} from './types';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const prefix = safe < 0 ? '-Rp' : 'Rp';
  const formatted = Math.abs(safe).toLocaleString('id-ID');
  return `${prefix}${formatted}`;
}

export function formatTanggalIndonesia(
  isoDate: string,
  format: 'DD/MM/YYYY' | 'DD MMM YYYY' | 'YYYY-MM-DD' = 'DD MMM YYYY',
): string {
  if (!isoDate) return '-';
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, monthStr, dayStr] = parts;
  const monthIdx = Number(monthStr) - 1;
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  if (format === 'YYYY-MM-DD') return `${year}-${monthStr}-${dayStr}`;
  if (format === 'DD/MM/YYYY') return `${dayStr}/${monthStr}/${year}`;
  return `${dayStr} ${bulan[monthIdx] ?? monthStr} ${year}`;
}

export function generateTransactionNumber(prefix: string, dateStr: string, sequence: number): string {
  const cleanDate = dateStr.slice(0, 10).replace(/-/g, '');
  const seq = String(sequence).padStart(4, '0');
  return `${prefix}-${cleanDate}-${seq}`;
}

export function calculateDiscountAmount(tarif: number, potongan?: Pick<PotonganSiswa, 'tipePotongan' | 'nilai' | 'statusPersetujuan'> | null): number {
  const safeTarif = Math.max(0, Math.round(tarif));
  if (!potongan || potongan.statusPersetujuan !== 'disetujui') return 0;

  let discount = 0;
  if (potongan.tipePotongan === 'pembebasan') {
    discount = safeTarif;
  } else if (potongan.tipePotongan === 'persentase' || potongan.tipePotongan === 'beasiswa') {
    const pct = Math.min(100, Math.max(0, potongan.nilai));
    discount = Math.round((safeTarif * pct) / 100);
  } else {
    discount = Math.max(0, Math.round(potongan.nilai));
  }

  return Math.min(safeTarif, discount);
}

export function calculateBillAmounts(tarif: number, potonganNominal: number): {
  nominalTarif: number;
  nominalPotongan: number;
  totalTagihan: number;
} {
  const nominalTarif = Math.max(0, Math.round(tarif));
  const nominalPotongan = Math.min(nominalTarif, Math.max(0, Math.round(potonganNominal)));
  const totalTagihan = Math.max(0, nominalTarif - nominalPotongan);
  return { nominalTarif, nominalPotongan, totalTagihan };
}

export function deriveBillStatus(totalTagihan: number, totalTerbayar: number): StatusTagihan {
  if (totalTagihan <= 0 || totalTerbayar >= totalTagihan) return 'lunas';
  if (totalTerbayar > 0) return 'belum_lunas';
  return 'belum_bayar';
}

export interface InstallmentResult {
  ok: boolean;
  error?: string;
  updatedTagihan?: Tagihan;
}

export function applyInstallmentPayment(tagihan: Tagihan, nominalBayar: number): InstallmentResult {
  const bayar = Math.round(nominalBayar);
  if (!Number.isFinite(bayar) || bayar <= 0) {
    return { ok: false, error: 'Nominal pembayaran harus lebih dari Rp0.' };
  }
  if (tagihan.sisaTagihan <= 0 || tagihan.status === 'lunas') {
    return { ok: false, error: 'Tagihan ini sudah berstatus Lunas.' };
  }
  if (bayar > tagihan.sisaTagihan) {
    return {
      ok: false,
      error: `Nominal bayar (${formatRupiah(bayar)}) melebihi sisa tagihan (${formatRupiah(tagihan.sisaTagihan)}).`,
    };
  }

  const totalTerbayar = tagihan.totalTerbayar + bayar;
  const sisaTagihan = Math.max(0, tagihan.totalTagihan - totalTerbayar);
  const status = deriveBillStatus(tagihan.totalTagihan, totalTerbayar);

  return {
    ok: true,
    updatedTagihan: {
      ...tagihan,
      totalTerbayar,
      sisaTagihan,
      status,
    },
  };
}

export interface VoidPaymentResult {
  ok: boolean;
  error?: string;
  updatedTransaksi?: TransaksiPembayaran;
  updatedTagihan?: Tagihan;
}

export function voidPaymentTransaction(
  transaksi: TransaksiPembayaran,
  tagihan: Tagihan,
  alasan: string,
  voidOleh: string,
  voidWaktu: string,
): VoidPaymentResult {
  const cleanReason = alasan.trim();
  if (transaksi.status === 'void') {
    return { ok: false, error: 'Transaksi ini sudah dibatalkan (Void) sebelumnya.' };
  }
  if (cleanReason.length < 5) {
    return { ok: false, error: 'Alasan pembatalan wajib diisi minimal 5 karakter.' };
  }

  const totalTerbayar = Math.max(0, tagihan.totalTerbayar - transaksi.nominalBayar);
  const sisaTagihan = Math.max(0, tagihan.totalTagihan - totalTerbayar);
  const status = deriveBillStatus(tagihan.totalTagihan, totalTerbayar);

  return {
    ok: true,
    updatedTransaksi: {
      ...transaksi,
      status: 'void',
      voidAlasan: cleanReason,
      voidOleh,
      voidWaktu,
    },
    updatedTagihan: {
      ...tagihan,
      totalTerbayar,
      sisaTagihan,
      status,
    },
  };
}

export function computeSavingsBalance(
  saldoAwal: number,
  mutasi: Pick<TransaksiTabungan, 'jenis' | 'nominal' | 'status'>[],
): {
  totalSetoran: number;
  totalPenarikan: number;
  saldoAkhir: number;
} {
  let totalSetoran = 0;
  let totalPenarikan = 0;
  for (const m of mutasi) {
    if (m.status !== 'berhasil') continue;
    if (m.jenis === 'setoran') totalSetoran += Math.max(0, Math.round(m.nominal));
    if (m.jenis === 'penarikan') totalPenarikan += Math.max(0, Math.round(m.nominal));
  }
  const saldoAkhir = Math.max(0, Math.round(saldoAwal) + totalSetoran - totalPenarikan);
  return { totalSetoran, totalPenarikan, saldoAkhir };
}

export interface SavingsMutationResult {
  ok: boolean;
  error?: string;
  saldoSebelum?: number;
  saldoSesudah?: number;
  updatedRekening?: RekeningTabungan;
}

export function applySavingsMutation(
  rekening: RekeningTabungan,
  existingMutasi: TransaksiTabungan[],
  jenis: 'setoran' | 'penarikan',
  nominal: number,
): SavingsMutationResult {
  if (rekening.status !== 'aktif') {
    return { ok: false, error: 'Rekening tabungan berstatus nonaktif.' };
  }
  const amount = Math.round(nominal);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Nominal transaksi tabungan harus lebih dari Rp0.' };
  }

  const { saldoAkhir: saldoSebelum } = computeSavingsBalance(rekening.saldoAwal, existingMutasi);
  if (jenis === 'penarikan' && amount > saldoSebelum) {
    return {
      ok: false,
      error: `Penarikan ditolak: nominal (${formatRupiah(amount)}) melebihi saldo tersedia (${formatRupiah(saldoSebelum)}). Saldo tidak boleh negatif.`,
    };
  }

  const saldoSesudah = jenis === 'setoran' ? saldoSebelum + amount : saldoSebelum - amount;
  return {
    ok: true,
    saldoSebelum,
    saldoSesudah,
    updatedRekening: {
      ...rekening,
      saldoAkhir: saldoSesudah,
    },
  };
}

export interface StudentImportInputRow {
  nis?: string;
  nisn?: string;
  namaLengkap?: string;
  jenisKelamin?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  alamat?: string;
  namaAyah?: string;
  namaIbu?: string;
  teleponWali?: string;
}

export interface StudentImportValidationResult {
  validRows: Omit<Siswa, 'id' | 'unitId' | 'waliUserId'>[];
  failedRows: { rowNumber: number; nis: string; nama: string; alasan: string }[];
}

export function validateStudentImportRows(
  rows: StudentImportInputRow[],
  existingSiswa: Pick<Siswa, 'nis' | 'nisn'>[],
): StudentImportValidationResult {
  const existingNis = new Set(existingSiswa.map((s) => s.nis.trim().toLowerCase()));
  const existingNisn = new Set(
    existingSiswa.map((s) => s.nisn.trim().toLowerCase()).filter(Boolean),
  );
  const batchNis = new Set<string>();
  const batchNisn = new Set<string>();

  const validRows: Omit<Siswa, 'id' | 'unitId' | 'waliUserId'>[] = [];
  const failedRows: { rowNumber: number; nis: string; nama: string; alasan: string }[] = [];

  rows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // Excel row (header = row 1)
    const nis = String(raw.nis ?? '').trim();
    const nisn = String(raw.nisn ?? '').trim();
    const namaLengkap = String(raw.namaLengkap ?? '').trim();
    const jkRaw = String(raw.jenisKelamin ?? '').trim().toUpperCase();
    const jenisKelamin = jkRaw === 'P' || jkRaw === 'PEREMPUAN' ? 'P' : jkRaw === 'L' || jkRaw === 'LAKI-LAKI' ? 'L' : '';

    const reasons: string[] = [];
    if (nis.length < 3) reasons.push('NIS wajib minimal 3 karakter');
    if (namaLengkap.length < 2) reasons.push('Nama lengkap wajib diisi');
    if (!jenisKelamin) reasons.push('Jenis kelamin harus L atau P');
    if (nis && (existingNis.has(nis.toLowerCase()) || batchNis.has(nis.toLowerCase()))) {
      reasons.push(`NIS "${nis}" duplikat`);
    }
    if (nisn && (existingNisn.has(nisn.toLowerCase()) || batchNisn.has(nisn.toLowerCase()))) {
      reasons.push(`NISN "${nisn}" duplikat`);
    }

    if (reasons.length > 0) {
      failedRows.push({
        rowNumber,
        nis: nis || '-',
        nama: namaLengkap || '-',
        alasan: reasons.join('; '),
      });
      return;
    }

    batchNis.add(nis.toLowerCase());
    if (nisn) batchNisn.add(nisn.toLowerCase());

    validRows.push({
      nis,
      nisn,
      namaLengkap,
      jenisKelamin: jenisKelamin as 'L' | 'P',
      tempatLahir: String(raw.tempatLahir ?? '').trim() || '-',
      tanggalLahir: String(raw.tanggalLahir ?? '').trim() || '2015-01-01',
      alamat: String(raw.alamat ?? '').trim() || '-',
      namaAyah: String(raw.namaAyah ?? '').trim() || '-',
      namaIbu: String(raw.namaIbu ?? '').trim() || '-',
      teleponWali: String(raw.teleponWali ?? '').trim() || '-',
      status: 'aktif',
    });
  });

  return { validRows, failedRows };
}
