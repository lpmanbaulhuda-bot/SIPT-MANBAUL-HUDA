import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyInstallmentPayment,
  applySavingsMutation,
  calculateBillAmounts,
  calculateDiscountAmount,
  computeSavingsBalance,
  formatRupiah,
  formatTanggalIndonesia,
  generateTransactionNumber,
  validateStudentImportRows,
  voidPaymentTransaction,
} from './financeEngine';
import { canAccessModule, canManagePayments, filterByUserScope } from './rbac';
import { createInitialSeedData } from './seedData';

test('formatRupiah and Indonesian date formatting', () => {
  assert.equal(formatRupiah(150000), 'Rp150.000');
  assert.equal(formatRupiah(0), 'Rp0');
  assert.equal(formatTanggalIndonesia('2026-12-14', 'DD MMM YYYY'), '14 Des 2026');
  assert.equal(formatTanggalIndonesia('2026-12-14', 'DD/MM/YYYY'), '14/12/2026');
  assert.equal(generateTransactionNumber('BYR', '2026-12-14', 12), 'BYR-20261214-0012');
});

test('discount and bill calculation respects approval and never goes negative', () => {
  const approvedPct = calculateDiscountAmount(170000, {
    tipePotongan: 'beasiswa',
    nilai: 50,
    statusPersetujuan: 'disetujui',
  });
  assert.equal(approvedPct, 85000);

  const pendingDiscount = calculateDiscountAmount(170000, {
    tipePotongan: 'persentase',
    nilai: 50,
    statusPersetujuan: 'menunggu',
  });
  assert.equal(pendingDiscount, 0);

  const fullWaiver = calculateDiscountAmount(150000, {
    tipePotongan: 'pembebasan',
    nilai: 0,
    statusPersetujuan: 'disetujui',
  });
  assert.equal(fullWaiver, 150000);

  const capped = calculateBillAmounts(150000, 200000);
  assert.equal(capped.nominalPotongan, 150000);
  assert.equal(capped.totalTagihan, 0);
});

test('installment payments transition Belum Bayar -> Belum Lunas -> Lunas and reject overpayment', () => {
  const seed = createInitialSeedData();
  const bill = { ...seed.tagihan.find((t) => t.id === 'tgh-002')! };
  assert.equal(bill.totalTagihan, 150000);
  assert.equal(bill.status, 'belum_bayar');

  const p1 = applyInstallmentPayment(bill, 50000);
  assert.equal(p1.ok, true);
  assert.equal(p1.updatedTagihan!.status, 'belum_lunas');
  assert.equal(p1.updatedTagihan!.sisaTagihan, 100000);

  const p2 = applyInstallmentPayment(p1.updatedTagihan!, 50000);
  assert.equal(p2.ok, true);
  assert.equal(p2.updatedTagihan!.status, 'belum_lunas');
  assert.equal(p2.updatedTagihan!.sisaTagihan, 50000);

  const overpay = applyInstallmentPayment(p2.updatedTagihan!, 75000);
  assert.equal(overpay.ok, false);

  const p3 = applyInstallmentPayment(p2.updatedTagihan!, 50000);
  assert.equal(p3.ok, true);
  assert.equal(p3.updatedTagihan!.status, 'lunas');
  assert.equal(p3.updatedTagihan!.sisaTagihan, 0);
});

test('voidPaymentTransaction reverses bill totals cleanly without deleting transaction', () => {
  const seed = createInitialSeedData();
  const trx = seed.transaksiPembayaran.find((t) => t.id === 'trx-004')!;
  const bill = seed.tagihan.find((t) => t.id === 'tgh-004')!;

  const shortReason = voidPaymentTransaction(trx, bill, 'err', 'Kepala Unit', '2026-12-14 10:00:00');
  assert.equal(shortReason.ok, false);

  const res = voidPaymentTransaction(trx, bill, 'Salah input nominal setoran tunai', 'Kepala Unit', '2026-12-14 10:00:00');
  assert.equal(res.ok, true);
  assert.equal(res.updatedTransaksi!.status, 'void');
  assert.equal(res.updatedTagihan!.totalTerbayar, 0);
  assert.equal(res.updatedTagihan!.sisaTagihan, 150000);
  assert.equal(res.updatedTagihan!.status, 'belum_bayar');
});

test('savings balance derives strictly from saldoAwal + setoran - penarikan and prevents negative balance', () => {
  const seed = createInitialSeedData();
  const rek = seed.rekeningTabungan.find((r) => r.id === 'rek-001')!;
  const mutasi = seed.transaksiTabungan.filter((m) => m.rekeningId === rek.id);

  const summary = computeSavingsBalance(rek.saldoAwal, mutasi);
  assert.equal(summary.totalSetoran, 225000);
  assert.equal(summary.totalPenarikan, 50000);
  assert.equal(summary.saldoAkhir, 225000);

  const overdraft = applySavingsMutation(rek, mutasi, 'penarikan', 300000);
  assert.equal(overdraft.ok, false);

  const deposit = applySavingsMutation(rek, mutasi, 'setoran', 50000);
  assert.equal(deposit.ok, true);
  assert.equal(deposit.saldoSesudah, 275000);

  const withdraw = applySavingsMutation(rek, mutasi, 'penarikan', 100000);
  assert.equal(withdraw.ok, true);
  assert.equal(withdraw.saldoSesudah, 125000);
});

test('student Excel import detects duplicate NIS/NISN and invalid rows', () => {
  const seed = createInitialSeedData();
  const result = validateStudentImportRows(
    [
      { nis: 'MI-2026-099', nisn: '0199999999', namaLengkap: 'Umar Faruq', jenisKelamin: 'L', namaAyah: 'Ali', namaIbu: 'Fatimah' },
      { nis: 'MI-2026-001', nisn: '0199999998', namaLengkap: 'Duplikat NIS', jenisKelamin: 'L' },
      { nis: 'MI-2026-098', nisn: '0198471002', namaLengkap: 'Duplikat NISN', jenisKelamin: 'P' },
      { nis: '12', nisn: '', namaLengkap: '', jenisKelamin: 'X' },
    ],
    seed.siswa,
  );
  assert.equal(result.validRows.length, 1);
  assert.equal(result.validRows[0].nis, 'MI-2026-099');
  assert.equal(result.failedRows.length, 3);
  assert.match(result.failedRows[0].alasan, /duplikat/i);
});

test('RBAC isolates units, classes, and wali murid children strictly', () => {
  const seed = createInitialSeedData();
  const wali = seed.users.find((u) => u.role === 'wali_murid')!;
  const kepalaMi = seed.users.find((u) => u.role === 'kepala_unit')!;
  const waliKelas1a = seed.users.find((u) => u.role === 'wali_kelas')!;

  assert.equal(canManagePayments('wali_kelas'), false);
  assert.equal(canManagePayments('wali_murid'), false);
  assert.equal(canManagePayments('bendahara'), true);
  assert.equal(canAccessModule('wali_murid', 'pengaturan_aplikasi'), false);

  const waliChildren = filterByUserScope(seed.siswa, wali, 'ALL', { entityType: 'siswa' });
  assert.deepEqual(waliChildren.map((s) => s.id), ['sw-001', 'sw-005']);

  const miBillsForKepala = filterByUserScope(seed.tagihan, kepalaMi, 'ALL');
  assert.equal(miBillsForKepala.every((t) => t.unitId === 'unit-mi'), true);

  const classBillsForWaliKelas = filterByUserScope(seed.tagihan, waliKelas1a, 'ALL');
  assert.equal(classBillsForWaliKelas.every((t) => t.kelasId === 'kls-mi-1a'), true);
});
