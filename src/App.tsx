import React, { useEffect, useState } from 'react';
import { AppStoreProvider, useAppStore } from './context/AppStoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import {
  MasterKelasView,
  MasterSiswaView,
  MasterTahunView,
  MasterUnitView,
  MasterYayasanView,
} from './components/MasterDataViews';
import {
  JenisPembayaranView,
  PotonganBiayaView,
  TarifPembayaranView,
} from './components/FeeSetupViews';
import { RiwayatPembayaranView, TransaksiPembayaranView } from './components/PaymentViews';
import { SavingsMutationFormView, TabunganSiswaView } from './components/SavingsViews';
import { ReportsView } from './components/ReportsView';
import {
  ManajemenPenggunaView,
  PengaturanAplikasiView,
  ProfilPenggunaView,
} from './components/UsersAndSettingsViews';
import { canAccessModule } from './domain/rbac';
import type { NavModuleId } from './domain/types';

function MainApplication() {
  const { currentUser, authReady } = useAppStore();
  const [activeModule, setActiveModule] = useState<NavModuleId>('dashboard');

  useEffect(() => {
    if (currentUser && !canAccessModule(currentUser.role, activeModule)) {
      setActiveModule('dashboard');
    }
  }, [currentUser, activeModule]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-600">Memuat Sistem Informasi Pembayaran & Tabungan Sekolah...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginScreen />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView onNavigate={setActiveModule} />;
      case 'master_yayasan':
        return <MasterYayasanView />;
      case 'master_unit':
        return <MasterUnitView />;
      case 'master_tahun':
        return <MasterTahunView />;
      case 'master_kelas':
        return <MasterKelasView />;
      case 'master_siswa':
        return <MasterSiswaView />;
      case 'jenis_pembayaran':
        return <JenisPembayaranView />;
      case 'tarif_pembayaran':
        return <TarifPembayaranView />;
      case 'potongan_biaya':
        return <PotonganBiayaView />;
      case 'transaksi_pembayaran':
        return <TransaksiPembayaranView />;
      case 'riwayat_pembayaran':
        return <RiwayatPembayaranView />;
      case 'tabungan_siswa':
        return <TabunganSiswaView />;
      case 'setoran_tabungan':
        return <SavingsMutationFormView mode="setoran" />;
      case 'penarikan_tabungan':
        return <SavingsMutationFormView mode="penarikan" />;
      case 'laporan_keuangan':
        return <ReportsView />;
      case 'manajemen_pengguna':
        return <ManajemenPenggunaView />;
      case 'pengaturan_aplikasi':
        return <PengaturanAplikasiView />;
      case 'profil_pengguna':
        return <ProfilPenggunaView />;
      default:
        return <DashboardView onNavigate={setActiveModule} />;
    }
  };

  return (
    <AppShell activeModule={activeModule} onSelectModule={setActiveModule}>
      {renderModule()}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppStoreProvider>
        <MainApplication />
        <ToastContainer />
      </AppStoreProvider>
    </ErrorBoundary>
  );
}
