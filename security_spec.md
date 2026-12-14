# Security Specification — SIPTS (Sistem Informasi Pembayaran & Tabungan Sekolah)

## 1. Data Invariants
1. **Multi-Unit Isolation**: Staff roles (`kepala_unit`, `bendahara`, `operator`, `wali_kelas`) may only access documents whose `unitId` is included in their profile's `unitIds` list. Only `super_admin` and `admin_yayasan` may access cross-unit data.
2. **Wali Murid Child Isolation**: `wali_murid` may only read `siswa`, `tagihan`, `transaksiPembayaran`, `rekeningTabungan`, and `transaksiTabungan` records whose `siswaId` is present in their profile's `siswaIds` array, and can never write financial records.
3. **No Permanent Deletion of Financial Ledgers**: `transaksiPembayaran`, `transaksiTabungan`, and `auditLogs` strictly forbid `delete` (`allow delete: if false`). Corrections use status transition `berhasil -> void` with `voidAlasan`, `voidOleh`, and `voidWaktu`.
4. **Non-Negative Savings Balance**: `rekeningTabungan.saldoAkhir >= 0` and `transaksiTabungan.saldoSesudah >= 0` on every write.
5. **Immutable Identity & Audit Fields**: `petugasUid` on transactions must match `request.auth.uid` on create and cannot be altered on update. Users cannot self-escalate `role`, `unitIds`, or `siswaIds` in `/users/{userId}`.
6. **Verified Email Requirement**: All writes and admin overrides verify `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Privilege Escalation**: Unprivileged user updates `/users/{uid}` changing `role` to `super_admin`.
2. **Shadow Field Injection**: Bendahara creates `/transaksiPembayaran/{id}` with extra field `isOverride: true`.
3. **Cross-Unit Data Snooping**: Bendahara assigned to `unit-mi` attempts to read or create `/tagihan/{id}` with `unitId: "unit-tpq"`.
4. **Wali Murid Cross-Student Read**: Wali Murid linked to `siswa-1` attempts to read `/tagihan/{id}` belonging to `siswa-2`.
5. **Wali Kelas Financial Mutation**: Wali Kelas attempts to create a `/transaksiPembayaran/{id}` document.
6. **Permanent Financial Ledger Deletion**: Super Admin or Bendahara attempts `delete` on `/transaksiPembayaran/{id}` or `/transaksiTabungan/{id}`.
7. **Negative Savings Balance**: Bendahara attempts to update `/rekeningTabungan/{id}` setting `saldoAkhir: -50000`.
8. **Void Transaction Tampering**: Attempt to update a `transaksiPembayaran` already in terminal status `void` back to `berhasil`.
9. **Spoofed Petugas UID**: Bendahara creates `/transaksiPembayaran/{id}` with `petugasUid` set to another user's UID.
10. **Unverified Email Admin Spoof**: Token with `email: "lp.manbaulhuda@gmail.com"` and `email_verified: false` attempts admin write.
11. **Oversized ID / String Poisoning**: Document creation with 200-char invalid ID or 10KB `keterangan` string.
12. **Blanket User PII List**: Non-admin user attempts `list` on `/users` collection to harvest staff/parent emails and phone numbers.
