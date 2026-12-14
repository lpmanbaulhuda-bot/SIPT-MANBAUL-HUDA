import type { NavModuleId, UserProfile, UserRole } from './types';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Administrator',
  admin_yayasan: 'Administrator Yayasan',
  kepala_unit: 'Kepala Unit',
  bendahara: 'Bendahara',
  operator: 'Operator',
  wali_kelas: 'Wali Kelas',
  wali_murid: 'Wali Murid',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  super_admin: 'Akses penuh seluruh yayasan, unit, pengguna, transaksi, laporan gabungan, dan konfigurasi.',
  admin_yayasan: 'Mengelola unit pendidikan, tahun pelajaran, pengguna, dan monitoring laporan seluruh unit.',
  kepala_unit: 'Memantau dashboard unit, siswa, pembayaran, tabungan, laporan unit, serta persetujuan koreksi.',
  bendahara: 'Mengelola jenis & tarif pembayaran, potongan biaya, transaksi pembayaran, tabungan, dan laporan unit.',
  operator: 'Mengelola data induk siswa, penempatan kelas, import Excel, kelas, tahun pelajaran, dan wali murid.',
  wali_kelas: 'Melihat data siswa pada kelasnya, status pembayaran, tagihan, dan info tabungan (hanya baca).',
  wali_murid: 'Melihat profil anak terhubung, tagihan, riwayat pembayaran, saldo & mutasi tabungan, serta unduh kuitansi.',
};

const ROLE_MODULES: Record<UserRole, NavModuleId[]> = {
  super_admin: [
    'dashboard',
    'master_yayasan',
    'master_unit',
    'master_tahun',
    'master_kelas',
    'master_siswa',
    'jenis_pembayaran',
    'tarif_pembayaran',
    'potongan_biaya',
    'transaksi_pembayaran',
    'riwayat_pembayaran',
    'tabungan_siswa',
    'setoran_tabungan',
    'penarikan_tabungan',
    'laporan_keuangan',
    'manajemen_pengguna',
    'pengaturan_aplikasi',
    'profil_pengguna',
  ],
  admin_yayasan: [
    'dashboard',
    'master_yayasan',
    'master_unit',
    'master_tahun',
    'master_kelas',
    'master_siswa',
    'jenis_pembayaran',
    'tarif_pembayaran',
    'potongan_biaya',
    'riwayat_pembayaran',
    'tabungan_siswa',
    'laporan_keuangan',
    'manajemen_pengguna',
    'profil_pengguna',
  ],
  kepala_unit: [
    'dashboard',
    'master_siswa',
    'master_kelas',
    'potongan_biaya',
    'riwayat_pembayaran',
    'tabungan_siswa',
    'laporan_keuangan',
    'profil_pengguna',
  ],
  bendahara: [
    'dashboard',
    'master_siswa',
    'jenis_pembayaran',
    'tarif_pembayaran',
    'potongan_biaya',
    'transaksi_pembayaran',
    'riwayat_pembayaran',
    'tabungan_siswa',
    'setoran_tabungan',
    'penarikan_tabungan',
    'laporan_keuangan',
    'profil_pengguna',
  ],
  operator: [
    'dashboard',
    'master_tahun',
    'master_kelas',
    'master_siswa',
    'manajemen_pengguna',
    'profil_pengguna',
  ],
  wali_kelas: [
    'dashboard',
    'master_siswa',
    'riwayat_pembayaran',
    'tabungan_siswa',
    'profil_pengguna',
  ],
  wali_murid: [
    'dashboard',
    'riwayat_pembayaran',
    'tabungan_siswa',
    'profil_pengguna',
  ],
};

export function canAccessModule(role: UserRole, moduleId: NavModuleId): boolean {
  return ROLE_MODULES[role].includes(moduleId);
}

export function isFoundationWideRole(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin_yayasan';
}

export function canManagePayments(role: UserRole): boolean {
  return role === 'super_admin' || role === 'bendahara';
}

export function canApproveOrVoid(role: UserRole): boolean {
  return role === 'super_admin' || role === 'kepala_unit' || role === 'bendahara';
}

export function canApproveDiscount(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin_yayasan' || role === 'kepala_unit';
}

export function canManageSavings(role: UserRole): boolean {
  return role === 'super_admin' || role === 'bendahara';
}

export function canManageMasterStudents(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin_yayasan' || role === 'operator';
}

export function canManageUnits(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin_yayasan';
}

export function canManageUsers(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin_yayasan' || role === 'operator';
}

export function canEditSettings(role: UserRole): boolean {
  return role === 'super_admin';
}

export function isUnitAllowed(user: UserProfile, unitId: string): boolean {
  if (isFoundationWideRole(user.role)) return true;
  return user.unitIds.includes(unitId);
}

export function filterByUserScope<T extends { unitId?: string; siswaId?: string; id?: string; kelasId?: string }>(
  items: T[],
  user: UserProfile,
  selectedUnitId: string,
  options?: { entityType?: 'siswa' | 'default'; studentClassMap?: Map<string, string> },
): T[] {
  return items.filter((item) => {
    if (user.role === 'wali_murid') {
      const targetSiswaId = options?.entityType === 'siswa' ? item.id : item.siswaId;
      if (!targetSiswaId) return false;
      return user.siswaIds.includes(targetSiswaId);
    }

    if (user.role === 'wali_kelas' && user.kelasId) {
      if (item.kelasId && item.kelasId !== user.kelasId) return false;
      if (options?.entityType === 'siswa' && item.id && options.studentClassMap) {
        const sClass = options.studentClassMap.get(item.id);
        if (sClass && sClass !== user.kelasId) return false;
      }
      if (item.siswaId && options?.studentClassMap) {
        const sClass = options.studentClassMap.get(item.siswaId);
        if (sClass && sClass !== user.kelasId) return false;
      }
    }

    if (!isFoundationWideRole(user.role)) {
      if (item.unitId && !user.unitIds.includes(item.unitId)) return false;
    }

    if (selectedUnitId && selectedUnitId !== 'ALL') {
      if (item.unitId && item.unitId !== selectedUnitId) return false;
    }

    return true;
  });
}
