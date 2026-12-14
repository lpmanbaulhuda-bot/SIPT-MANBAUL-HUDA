export type UserRole =
  | 'super_admin'
  | 'admin_yayasan'
  | 'kepala_unit'
  | 'bendahara'
  | 'operator'
  | 'wali_kelas'
  | 'wali_murid';

export type NavModuleId =
  | 'dashboard'
  | 'master_yayasan'
  | 'master_unit'
  | 'master_tahun'
  | 'master_kelas'
  | 'master_siswa'
  | 'jenis_pembayaran'
  | 'tarif_pembayaran'
  | 'potongan_biaya'
  | 'transaksi_pembayaran'
  | 'riwayat_pembayaran'
  | 'tabungan_siswa'
  | 'setoran_tabungan'
  | 'penarikan_tabungan'
  | 'laporan_keuangan'
  | 'manajemen_pengguna'
  | 'pengaturan_aplikasi'
  | 'profil_pengguna';

export interface UserProfile {
  id: string;
  uid: string;
  nama: string;
  email: string;
  telepon: string;
  role: UserRole;
  unitIds: string[];
  kelasId: string;
  siswaIds: string[];
  aktif: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Yayasan {
  id: string;
  nama: string;
  singkatan: string;
  alamat: string;
  telepon: string;
  email: string;
  pimpinan: string;
  prefixPembayaran: string;
  prefixTabungan: string;
  formatTanggal: 'DD/MM/YYYY' | 'DD MMM YYYY' | 'YYYY-MM-DD';
  metodePembayaranAktif: MetodePembayaran[];
  updatedAt?: string;
}

export interface UnitPendidikan {
  id: string;
  kode: string;
  nama: string;
  jenis: string;
  alamat: string;
  kepalaUnit: string;
  telepon: string;
  aktif: boolean;
}

export interface TahunPelajaran {
  id: string;
  nama: string;
  unitId: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  aktif: boolean;
}

export interface Kelas {
  id: string;
  nama: string;
  tingkat: string;
  unitId: string;
  tahunPelajaranId: string;
  waliKelas: string;
  kapasitas: number;
}

export type StatusSiswa = 'aktif' | 'lulus' | 'pindah' | 'nonaktif';

export interface Siswa {
  id: string;
  nis: string;
  nisn: string;
  namaLengkap: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  alamat: string;
  namaAyah: string;
  namaIbu: string;
  teleponWali: string;
  status: StatusSiswa;
  unitId: string;
  waliUserId: string;
}

export interface PenempatanSiswa {
  id: string;
  siswaId: string;
  unitId: string;
  tahunPelajaranId: string;
  kelasId: string;
  tanggalDaftar: string;
  status: 'aktif' | 'naik_kelas' | 'lulus' | 'pindah';
}

export type KategoriPembayaran = 'rutin' | 'nonrutin';
export type PeriodePembayaran = 'bulanan' | 'semester' | 'tahunan' | 'sekali';

export interface JenisPembayaran {
  id: string;
  kode: string;
  nama: string;
  unitId: string;
  tahunPelajaranId: string;
  nominalTarif: number;
  kategori: KategoriPembayaran;
  periode: PeriodePembayaran;
  tanggalJatuhTempo: number;
  aktif: boolean;
}

export interface TarifPembayaran {
  id: string;
  jenisPembayaranId: string;
  unitId: string;
  tahunPelajaranId: string;
  kelasId: string; // 'ALL' atau ID kelas spesifik
  nominal: number;
}

export type TipePotongan =
  | 'persentase'
  | 'nominal'
  | 'beasiswa'
  | 'subsidi_yayasan'
  | 'pembebasan'
  | 'khusus';

export type StatusPersetujuan = 'menunggu' | 'disetujui' | 'ditolak';

export interface PotonganSiswa {
  id: string;
  siswaId: string;
  unitId: string;
  jenisPembayaranId: string; // 'ALL' atau ID jenis spesifik
  tipePotongan: TipePotongan;
  nilai: number; // persentase (0-100) jika persentase/beasiswa/pembebasan, nominal jika nominal/subsidi/khusus
  berlakuMulai: string;
  berlakuSelesai: string;
  keterangan: string;
  statusPersetujuan: StatusPersetujuan;
  disetujuiOleh: string;
}

export type StatusTagihan = 'belum_bayar' | 'belum_lunas' | 'lunas';

export interface Tagihan {
  id: string;
  siswaId: string;
  unitId: string;
  tahunPelajaranId: string;
  kelasId: string;
  jenisPembayaranId: string;
  periodeLabel: string;
  nominalTarif: number;
  nominalPotongan: number;
  totalTagihan: number;
  totalTerbayar: number;
  sisaTagihan: number;
  status: StatusTagihan;
  jatuhTempo: string;
}

export type MetodePembayaran = 'Tunai' | 'Transfer Bank' | 'QRIS' | 'Lainnya';

export interface TransaksiPembayaran {
  id: string;
  nomorTransaksi: string;
  tagihanId: string;
  siswaId: string;
  unitId: string;
  tahunPelajaranId: string;
  kelasId: string;
  jenisPembayaranId: string;
  tanggalTransaksi: string;
  nominalTarif: number;
  potonganBiaya: number;
  nominalBayar: number;
  metodePembayaran: MetodePembayaran;
  keterangan: string;
  petugasUid: string;
  petugasNama: string;
  status: 'berhasil' | 'void';
  voidAlasan?: string;
  voidOleh?: string;
  voidWaktu?: string;
}

export interface RekeningTabungan {
  id: string;
  nomorRekening: string;
  siswaId: string;
  unitId: string;
  tanggalPembukaan: string;
  saldoAwal: number;
  saldoAkhir: number;
  status: 'aktif' | 'nonaktif';
}

export interface TransaksiTabungan {
  id: string;
  nomorTransaksi: string;
  rekeningId: string;
  siswaId: string;
  unitId: string;
  jenis: 'setoran' | 'penarikan';
  tanggalTransaksi: string;
  nominal: number;
  saldoSebelum: number;
  saldoSesudah: number;
  namaPengambil?: string;
  relasiWali?: string;
  persetujuanPetugas?: string;
  keterangan: string;
  petugasUid: string;
  petugasNama: string;
  status: 'berhasil' | 'void';
}

export interface AuditLog {
  id: string;
  aksi: string;
  modul: string;
  entitasId: string;
  unitId: string;
  userUid: string;
  userNama: string;
  detail: string;
  waktu: string;
}

export interface AppDatabaseState {
  yayasan: Yayasan;
  units: UnitPendidikan[];
  tahunPelajaran: TahunPelajaran[];
  kelas: Kelas[];
  siswa: Siswa[];
  penempatanSiswa: PenempatanSiswa[];
  jenisPembayaran: JenisPembayaran[];
  tarifPembayaran: TarifPembayaran[];
  potonganSiswa: PotonganSiswa[];
  tagihan: Tagihan[];
  transaksiPembayaran: TransaksiPembayaran[];
  rekeningTabungan: RekeningTabungan[];
  transaksiTabungan: TransaksiTabungan[];
  users: UserProfile[];
  auditLogs: AuditLog[];
}
