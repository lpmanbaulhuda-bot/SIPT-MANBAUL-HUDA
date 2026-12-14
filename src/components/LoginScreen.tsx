import React, { useState } from 'react';
import { Building2, ShieldCheck, ArrowRight, LogIn } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../domain/rbac';
import type { UserRole } from '../domain/types';

const DEMO_ROLES: { role: UserRole; userHint: string; scope: string }[] = [
  { role: 'super_admin', userHint: 'Admin Manbaul Huda', scope: '5 Unit · Akses Penuh' },
  { role: 'admin_yayasan', userHint: 'H. Irfan Hakim', scope: 'Monitoring Yayasan' },
  { role: 'kepala_unit', userHint: 'Drs. Dedi Kusnadi', scope: 'Kepala Unit MI' },
  { role: 'bendahara', userHint: 'Siti Mariam, S.E', scope: 'Kasir & Tabungan MI' },
  { role: 'operator', userHint: 'Rizky Pratama', scope: 'Siswa & Kelas TPQ/MI' },
  { role: 'wali_kelas', userHint: 'Rina Marlina, S.Pd', scope: 'Kelas 1A MI (Baca)' },
  { role: 'wali_murid', userHint: 'Ahmad Fauzi', scope: 'Portal Orang Tua · 2 Anak Lintas Unit (MI & TPQ)' },
];

export function LoginScreen() {
  const { data, loginWithGoogle, loginAsDemoRole, isLoadingCloud } = useAppStore();
  const [selectedRole, setSelectedRole] = useState<UserRole>('super_admin');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand Panel (Navy) */}
      <aside className="lg:w-[44%] bg-[#0F2140] text-white p-8 lg:p-14 flex flex-col justify-between">
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div className="min-w-0">
              <span className="font-display text-lg font-bold tracking-tight block whitespace-nowrap">
                SIPTS Yayasan
              </span>
              <span className="text-xs text-slate-300 block truncate">{data.yayasan.nama}</span>
            </div>
          </div>

          <div className="space-y-4 pt-4">
            <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-balance">
              Sistem Informasi Pembayaran dan Tabungan Sekolah
            </h1>
            <p className="text-slate-300 text-sm lg:text-base leading-relaxed max-w-md">
              Pengelolaan keuangan pendidikan terpusat untuk seluruh unit TPQ, MADIN, KB, TK, dan MI dengan pencatatan pembayaran cicilan, potongan biaya, tabungan siswa terpisah, serta laporan yayasan yang transparan.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
            <div>
              <p className="text-xs text-slate-400">Unit Terintegrasi</p>
              <p className="font-mono text-2xl font-semibold text-white mt-1 tabular-nums">
                {data.units.length} Unit
              </p>
              <p className="text-xs text-slate-300 mt-0.5">TPQ · MADIN · KB · TK · MI</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Kontrol Akses</p>
              <p className="font-mono text-2xl font-semibold text-white mt-1 tabular-nums">
                7 Peran
              </p>
              <p className="text-xs text-slate-300 mt-0.5">RBAC & Pembatasan Unit</p>
            </div>
          </div>
        </div>

        <div className="pt-10 text-xs text-slate-400 space-y-1">
          <p className="text-slate-300 font-medium">{data.yayasan.nama}</p>
          <p>{data.yayasan.alamat}</p>
        </div>
      </aside>

      {/* Right Authentication Workspace */}
      <main className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-xl space-y-8">
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-slate-900">Masuk ke Aplikasi</h2>
            <p className="text-sm text-slate-600">
              Gunakan akun Google untuk sinkronisasi database Cloud Firebase, atau pilih peran di bawah untuk mencoba operasional multi-user secara langsung.
            </p>
          </div>

          {/* Real Firebase Google Sign-In */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Autentikasi Cloud Yayasan</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tersinkronisasi langsung dengan Firebase Auth & Firestore Multi-Unit
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#0F2140] shrink-0" />
            </div>
            <button
              type="button"
              disabled={isLoadingCloud}
              onClick={() => void loginWithGoogle()}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F2140] hover:bg-[#162D54] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              {isLoadingCloud ? 'Memuat Data Cloud...' : 'Masuk dengan Akun Google'}
            </button>
          </div>

          {/* 7-Role Operational Accounts */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Akses Akun Operasional (7 Role RBAC)</h3>
              <span className="text-xs text-slate-500">Data Contoh YPI Manbaul Huda</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Pilih peran pengguna">
              {DEMO_ROLES.map((item) => {
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedRole(item.role)}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      item.role === 'wali_murid' ? 'sm:col-span-2' : ''
                    } ${
                      active
                        ? 'border-[#0F2140] bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900">{ROLE_LABELS[item.role]}</p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {item.userHint} · {item.scope}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-800">{ROLE_LABELS[selectedRole]}: </span>
              {ROLE_DESCRIPTIONS[selectedRole]}
            </div>

            <button
              type="button"
              onClick={() => loginAsDemoRole(selectedRole)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F2140] bg-white border border-[#0F2140] hover:bg-[#0F2140] hover:text-white rounded-lg transition-colors whitespace-nowrap"
            >
              Masuk sebagai {ROLE_LABELS[selectedRole]}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
