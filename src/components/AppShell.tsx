import React, { useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  School,
  CalendarRange,
  Layers,
  Users,
  ReceiptText,
  Tags,
  Percent,
  CreditCard,
  History,
  PiggyBank,
  ArrowDownToLine,
  ArrowUpFromLine,
  FileBarChart2,
  UserCog,
  Settings,
  UserCircle,
  LogOut,
  Menu,
  X,
  Database,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { canAccessModule, isFoundationWideRole, ROLE_LABELS } from '../domain/rbac';
import type { NavModuleId, UserRole } from '../domain/types';

interface NavGroup {
  label: string;
  items: { id: NavModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Master Data',
    items: [
      { id: 'master_yayasan', label: 'Data Yayasan', icon: Building2 },
      { id: 'master_unit', label: 'Unit Pendidikan', icon: School },
      { id: 'master_tahun', label: 'Tahun Pelajaran', icon: CalendarRange },
      { id: 'master_kelas', label: 'Data Kelas', icon: Layers },
      { id: 'master_siswa', label: 'Data Siswa', icon: Users },
    ],
  },
  {
    label: 'Pembayaran Pendidikan',
    items: [
      { id: 'jenis_pembayaran', label: 'Jenis Pembayaran', icon: ReceiptText },
      { id: 'tarif_pembayaran', label: 'Tarif & Tagihan', icon: Tags },
      { id: 'potongan_biaya', label: 'Potongan & Subsidi', icon: Percent },
      { id: 'transaksi_pembayaran', label: 'Transaksi Pembayaran', icon: CreditCard },
      { id: 'riwayat_pembayaran', label: 'Riwayat Pembayaran', icon: History },
    ],
  },
  {
    label: 'Tabungan Siswa',
    items: [
      { id: 'tabungan_siswa', label: 'Rekening & Buku Tabungan', icon: PiggyBank },
      { id: 'setoran_tabungan', label: 'Setoran Tabungan', icon: ArrowDownToLine },
      { id: 'penarikan_tabungan', label: 'Penarikan Tabungan', icon: ArrowUpFromLine },
    ],
  },
  {
    label: 'Laporan & Sistem',
    items: [
      { id: 'laporan_keuangan', label: 'Laporan Keuangan', icon: FileBarChart2 },
      { id: 'manajemen_pengguna', label: 'Manajemen Pengguna', icon: UserCog },
      { id: 'pengaturan_aplikasi', label: 'Pengaturan Aplikasi', icon: Settings },
      { id: 'profil_pengguna', label: 'Profil Pengguna', icon: UserCircle },
    ],
  },
];

const MODULE_TITLES: Record<NavModuleId, string> = {
  dashboard: 'Dashboard',
  master_yayasan: 'Data Yayasan',
  master_unit: 'Data Unit Pendidikan',
  master_tahun: 'Data Tahun Pelajaran',
  master_kelas: 'Data Kelas & Rombongan Belajar',
  master_siswa: 'Data Siswa & Penempatan',
  jenis_pembayaran: 'Jenis Pembayaran',
  tarif_pembayaran: 'Tarif Pembayaran & Tagihan',
  potongan_biaya: 'Potongan Biaya & Subsidi Siswa',
  transaksi_pembayaran: 'Transaksi Pembayaran',
  riwayat_pembayaran: 'Riwayat Pembayaran',
  tabungan_siswa: 'Tabungan Siswa & Buku Tabungan',
  setoran_tabungan: 'Setoran Tabungan',
  penarikan_tabungan: 'Penarikan Tabungan',
  laporan_keuangan: 'Laporan Keuangan & Rekapitulasi',
  manajemen_pengguna: 'Manajemen Pengguna & Hak Akses',
  pengaturan_aplikasi: 'Pengaturan Aplikasi',
  profil_pengguna: 'Profil Pengguna',
};

interface AppShellProps {
  activeModule: NavModuleId;
  onSelectModule: (id: NavModuleId) => void;
  children: React.ReactNode;
}

export function AppShell({ activeModule, onSelectModule, children }: AppShellProps) {
  const {
    data,
    currentUser,
    authMode,
    cloudNeedsSeed,
    isLoadingCloud,
    seedCloudDatabase,
    selectedUnitId,
    setSelectedUnitId,
    loginAsDemoRole,
    logout,
  } = useAppStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!currentUser) return null;

  const accessibleUnits = isFoundationWideRole(currentUser.role)
    ? data.units
    : data.units.filter((u) => currentUser.unitIds.includes(u.id));

  const handleNavClick = (id: NavModuleId) => {
    onSelectModule(id);
    setMobileMenuOpen(false);
  };

  const renderSidebarNav = () => (
    <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => canAccessModule(currentUser.role, item.id));
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.label} className="space-y-0.5">
            <p className="px-3 pb-0.5 text-[11px] font-semibold tracking-wider text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#0F2140] font-semibold'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0F2140]' : 'text-slate-300'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0F2140] text-white no-print">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white truncate">SIPTS Yayasan</p>
            <p className="text-[11px] text-slate-300 truncate">{data.yayasan.singkatan}</p>
          </div>
        </div>
        {renderSidebarNav()}
        <div className="p-4 border-t border-white/10 text-xs text-slate-300 space-y-2">
          <div className="min-w-0">
            <p className="font-semibold text-white truncate">{currentUser.nama}</p>
            <p className="text-slate-400 truncate">{ROLE_LABELS[currentUser.role]}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-[#0F2140] text-white flex flex-col z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="w-5 h-5 text-white shrink-0" />
                <span className="font-display text-sm font-bold truncate">SIPTS Yayasan</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu navigasi"
                className="p-2 text-slate-300 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarNav()}
            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white/10 text-sm font-medium text-white"
              >
                <LogOut className="w-4 h-4" />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base lg:text-lg font-bold text-slate-900 truncate">
                {MODULE_TITLES[activeModule]}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {data.yayasan.nama} · Tahun Pelajaran 2026/2027
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Unit Selector for Multi-Unit Roles */}
            {currentUser.role !== 'wali_murid' && accessibleUnits.length > 0 && (
              <div className="flex items-center">
                <label htmlFor="global-unit-filter" className="sr-only">
                  Filter Unit Pendidikan
                </label>
                <select
                  id="global-unit-filter"
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="text-xs sm:text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0F2140]/20 focus:border-[#0F2140] max-w-[160px] sm:max-w-[200px]"
                >
                  {isFoundationWideRole(currentUser.role) && (
                    <option value="ALL">Semua Unit ({data.units.length})</option>
                  )}
                  {accessibleUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.kode} — {u.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Demo Role Quick Switcher */}
            {authMode === 'demo' && (
              <div className="hidden md:flex items-center">
                <label htmlFor="demo-role-switcher" className="sr-only">
                  Ganti Peran Demo
                </label>
                <select
                  id="demo-role-switcher"
                  value={currentUser.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    loginAsDemoRole(nextRole);
                    onSelectModule('dashboard');
                  }}
                  className="text-xs font-medium text-[#0F2140] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#0F2140]/20"
                >
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                    <option key={r} value={r}>
                      Peran: {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => onSelectModule('profil_pengguna')}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
            >
              <UserCircle className="w-4 h-4 text-[#0F2140]" />
              <span className="max-w-[130px] truncate">{currentUser.nama}</span>
            </button>
          </div>
        </header>

        {/* Cloud First-Time Seed Prompt */}
        {authMode === 'firebase' && cloudNeedsSeed && (
          <div className="mx-4 lg:mx-8 mt-6 p-5 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-[#0F2140] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Database Cloud Masih Kosong</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Muat data contoh Yayasan Pendidikan Islam Manbaul Huda (5 unit, siswa, tagihan, dan tabungan) ke Firestore agar seluruh modul dapat langsung dioperasikan.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isLoadingCloud}
              onClick={() => void seedCloudDatabase()}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
            >
              {isLoadingCloud ? 'Menyimpan...' : 'Muat Data Contoh ke Cloud'}
            </button>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
