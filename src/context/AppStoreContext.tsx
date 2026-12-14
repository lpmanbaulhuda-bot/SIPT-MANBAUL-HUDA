import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  logOutFirebase,
  OperationType,
  signInWithGoogle,
  testFirestoreConnection,
} from '../lib/firebase';
import { createInitialSeedData } from '../domain/seedData';
import {
  applyInstallmentPayment,
  applySavingsMutation,
  calculateBillAmounts,
  calculateDiscountAmount,
  generateTransactionNumber,
  voidPaymentTransaction,
} from '../domain/financeEngine';
import { isFoundationWideRole } from '../domain/rbac';
import type {
  AppDatabaseState,
  AuditLog,
  JenisPembayaran,
  Kelas,
  MetodePembayaran,
  PenempatanSiswa,
  PotonganSiswa,
  RekeningTabungan,
  Siswa,
  Tagihan,
  TahunPelajaran,
  TarifPembayaran,
  TransaksiPembayaran,
  TransaksiTabungan,
  UnitPendidikan,
  UserProfile,
  UserRole,
  Yayasan,
} from '../domain/types';

const DEMO_STORAGE_KEY = 'sipts_demo_database_v1';

export type NotificationTone = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  tone: NotificationTone;
  title: string;
  message?: string;
}

interface AppStoreContextValue {
  data: AppDatabaseState;
  currentUser: UserProfile | null;
  authMode: 'none' | 'firebase' | 'demo';
  authReady: boolean;
  isLoadingCloud: boolean;
  cloudNeedsSeed: boolean;
  selectedUnitId: string;
  setSelectedUnitId: (unitId: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (tone: NotificationTone, title: string, message?: string) => void;
  loginWithGoogle: () => Promise<void>;
  loginAsDemoRole: (role: UserRole) => void;
  logout: () => Promise<void>;
  seedCloudDatabase: () => Promise<void>;
  resetDemoDatabase: () => void;

  // CRUD & Financial Actions
  updateYayasan: (payload: Yayasan) => Promise<void>;
  saveUnit: (unit: UnitPendidikan) => Promise<void>;
  saveTahunPelajaran: (tp: TahunPelajaran) => Promise<void>;
  saveKelas: (kls: Kelas) => Promise<void>;
  saveSiswaWithPlacement: (
    siswa: Siswa,
    placement?: { unitId: string; tahunPelajaranId: string; kelasId: string; tanggalDaftar: string },
  ) => Promise<void>;
  importSiswaBatch: (
    rows: Omit<Siswa, 'id' | 'unitId' | 'waliUserId'>[],
    unitId: string,
    tahunPelajaranId: string,
    kelasId: string,
  ) => Promise<number>;
  savePenempatan: (pnp: PenempatanSiswa) => Promise<void>;
  saveJenisPembayaran: (jp: JenisPembayaran) => Promise<void>;
  saveTarifPembayaran: (trf: TarifPembayaran) => Promise<void>;
  savePotonganSiswa: (ptg: PotonganSiswa) => Promise<void>;
  approvePotonganSiswa: (potonganId: string, status: 'disetujui' | 'ditolak') => Promise<void>;
  createTagihan: (params: {
    siswaId: string;
    unitId: string;
    tahunPelajaranId: string;
    kelasId: string;
    jenisPembayaranId: string;
    periodeLabel: string;
    jatuhTempo: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  generateMassTagihan: (params: {
    unitId: string;
    tahunPelajaranId: string;
    kelasId: string;
    jenisPembayaranId: string;
    periodeLabel: string;
    jatuhTempo: string;
  }) => Promise<number>;
  recordPayment: (params: {
    tagihanId: string;
    nominalBayar: number;
    metodePembayaran: MetodePembayaran;
    tanggalTransaksi: string;
    keterangan: string;
  }) => Promise<{ ok: boolean; error?: string; transaksi?: TransaksiPembayaran }>;
  voidPayment: (transaksiId: string, alasan: string) => Promise<{ ok: boolean; error?: string }>;
  openSavingsAccount: (siswaId: string, unitId: string, saldoAwal: number) => Promise<{ ok: boolean; error?: string }>;
  recordSavingsMutation: (params: {
    rekeningId: string;
    jenis: 'setoran' | 'penarikan';
    nominal: number;
    tanggalTransaksi: string;
    keterangan: string;
    namaPengambil?: string;
    relasiWali?: string;
    persetujuanPetugas?: string;
  }) => Promise<{ ok: boolean; error?: string; transaksi?: TransaksiTabungan }>;
  saveUserProfile: (profile: UserProfile) => Promise<void>;
  updateOwnProfile: (nama: string, telepon: string) => Promise<void>;
  restoreFromBackup: (snapshot: AppDatabaseState) => Promise<void>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

function loadDemoFromStorage(): AppDatabaseState {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createInitialSeedData();
    const parsed = JSON.parse(raw) as AppDatabaseState;
    if (!parsed || !parsed.yayasan || !Array.isArray(parsed.units)) {
      return createInitialSeedData();
    }
    return parsed;
  } catch {
    return createInitialSeedData();
  }
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppDatabaseState>(() => loadDemoFromStorage());
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authMode, setAuthMode] = useState<'none' | 'firebase' | 'demo'>('none');
  const [authReady, setAuthReady] = useState(false);
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [cloudNeedsSeed, setCloudNeedsSeed] = useState(false);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((tone: NotificationTone, title: string, message?: string) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, tone, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist demo changes to localStorage
  useEffect(() => {
    if (authMode === 'demo' || authMode === 'none') {
      try {
        window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [data, authMode]);

  // Helper to sync a single doc to Firestore when in firebase mode
  const syncDocToCloud = useCallback(
    async (collectionName: string, docId: string, payload: Record<string, unknown>) => {
      if (authMode !== 'firebase') return;
      try {
        const clean: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(payload)) {
          if (k === 'id' || v === undefined) continue;
          clean[k] = v;
        }
        await setDoc(doc(db, collectionName, docId), clean);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `${collectionName}/${docId}`);
      }
    },
    [authMode],
  );

  // Load cloud collections after Firebase sign-in
  const loadCloudData = useCallback(async (fbUser: FirebaseUser) => {
    setIsLoadingCloud(true);
    try {
      const fetchCol = async <T,>(name: string): Promise<(T & { id: string })[]> => {
        try {
          const snap = await getDocs(query(collection(db, name), limit(250)));
          return snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, name);
        }
      };

      const isBootstrap = fbUser.email === 'lp.manbaulhuda@gmail.com';
      const userRef = doc(db, 'users', fbUser.uid);
      let activeProfile: UserProfile | null = null;

      try {
        const usersSnap = await getDocs(query(collection(db, 'users'), limit(100)));
        const existingUsers = usersSnap.docs.map((d) => ({ ...(d.data() as UserProfile), id: d.id }));
        activeProfile = existingUsers.find((u) => u.uid === fbUser.uid) ?? null;
      } catch {
        // Non-admin cannot list /users; construct or read own profile
      }

      if (!activeProfile) {
        activeProfile = {
          id: fbUser.uid,
          uid: fbUser.uid,
          nama: fbUser.displayName || (isBootstrap ? 'Super Admin Yayasan' : 'Pengguna Baru'),
          email: fbUser.email || '',
          telepon: '',
          role: isBootstrap ? 'super_admin' : 'wali_murid',
          unitIds: [],
          kelasId: '',
          siswaIds: [],
          aktif: true,
        };
        try {
          const { id: _id, ...profilePayload } = activeProfile;
          await setDoc(userRef, profilePayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${fbUser.uid}`);
        }
      }

      const unitsList = await fetchCol<UnitPendidikan>('units');
      if (unitsList.length === 0) {
        setCloudNeedsSeed(true);
        setCurrentUser(activeProfile);
        setAuthMode('firebase');
        setSelectedUnitId(isFoundationWideRole(activeProfile.role) ? 'ALL' : activeProfile.unitIds[0] || 'ALL');
        return;
      }

      const [
        yayasanDocs,
        tahunPelajaran,
        kelas,
        siswa,
        penempatanSiswa,
        jenisPembayaran,
        tarifPembayaran,
        potonganSiswa,
        tagihan,
        transaksiPembayaran,
        rekeningTabungan,
        transaksiTabungan,
        auditLogs,
      ] = await Promise.all([
        fetchCol<Yayasan>('yayasan'),
        fetchCol<TahunPelajaran>('tahunPelajaran'),
        fetchCol<Kelas>('kelas'),
        fetchCol<Siswa>('siswa'),
        fetchCol<PenempatanSiswa>('penempatanSiswa'),
        fetchCol<JenisPembayaran>('jenisPembayaran'),
        fetchCol<TarifPembayaran>('tarifPembayaran'),
        fetchCol<PotonganSiswa>('potonganSiswa'),
        fetchCol<Tagihan>('tagihan'),
        fetchCol<TransaksiPembayaran>('transaksiPembayaran'),
        fetchCol<RekeningTabungan>('rekeningTabungan'),
        fetchCol<TransaksiTabungan>('transaksiTabungan'),
        fetchCol<AuditLog>('auditLogs'),
      ]);

      let usersList: UserProfile[] = [activeProfile];
      if (isFoundationWideRole(activeProfile.role)) {
        usersList = await fetchCol<UserProfile>('users');
      }

      const fallbackSeed = createInitialSeedData();
      setData({
        yayasan: yayasanDocs[0] ?? fallbackSeed.yayasan,
        units: unitsList,
        tahunPelajaran,
        kelas,
        siswa,
        penempatanSiswa,
        jenisPembayaran,
        tarifPembayaran,
        potonganSiswa,
        tagihan,
        transaksiPembayaran,
        rekeningTabungan,
        transaksiTabungan,
        users: usersList,
        auditLogs,
      });
      setCloudNeedsSeed(false);
      setCurrentUser(activeProfile);
      setAuthMode('firebase');
      setSelectedUnitId(isFoundationWideRole(activeProfile.role) ? 'ALL' : activeProfile.unitIds[0] || 'ALL');
    } finally {
      setIsLoadingCloud(false);
    }
  }, []);

  // Boot: test Firestore connection + listen to auth state + handle ?autostart=1
  useEffect(() => {
    void testFirestoreConnection();

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        void loadCloudData(fbUser).finally(() => setAuthReady(true));
      } else {
        if (autostart) {
          const demoState = loadDemoFromStorage();
          const superAdmin = demoState.users.find((u) => u.role === 'super_admin') ?? demoState.users[0];
          setData(demoState);
          setCurrentUser(superAdmin);
          setAuthMode('demo');
          setSelectedUnitId('ALL');
        }
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [loadCloudData]);

  const appendAuditLog = useCallback(
    async (aksi: string, modul: string, entitasId: string, unitId: string, detail: string) => {
      const log: AuditLog = {
        id: makeId('log'),
        aksi,
        modul,
        entitasId,
        unitId,
        userUid: currentUser?.uid ?? 'system',
        userNama: currentUser?.nama ?? 'Sistem',
        detail,
        waktu: nowTimestamp(),
      };
      setData((prev) => ({ ...prev, auditLogs: [log, ...prev.auditLogs].slice(0, 200) }));
      await syncDocToCloud('auditLogs', log.id, log as unknown as Record<string, unknown>);
    },
    [currentUser, syncDocToCloud],
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      if (cred.user) {
        await loadCloudData(cred.user);
        pushToast('success', 'Berhasil Masuk', `Selamat datang, ${cred.user.displayName || cred.user.email}`);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal masuk dengan Google.';
      pushToast('error', 'Autentikasi Gagal', msg);
    }
  }, [loadCloudData, pushToast]);

  const loginAsDemoRole = useCallback(
    (role: UserRole) => {
      const demoState = loadDemoFromStorage();
      const targetUser = demoState.users.find((u) => u.role === role) ?? demoState.users[0];
      setData(demoState);
      setCurrentUser(targetUser);
      setAuthMode('demo');
      setSelectedUnitId(isFoundationWideRole(targetUser.role) ? 'ALL' : targetUser.unitIds[0] || 'ALL');
      pushToast('success', 'Berhasil Masuk', `Aktif sebagai ${targetUser.nama}`);
    },
    [pushToast],
  );

  const logout = useCallback(async () => {
    if (authMode === 'firebase') {
      await logOutFirebase();
    }
    setCurrentUser(null);
    setAuthMode('none');
    setCloudNeedsSeed(false);
    pushToast('info', 'Keluar dari Sistem', 'Sesi Anda telah diakhiri dengan aman.');
  }, [authMode, pushToast]);

  const seedCloudDatabase = useCallback(async () => {
    if (authMode !== 'firebase' || !currentUser) return;
    setIsLoadingCloud(true);
    try {
      const seed = createInitialSeedData();
      const batch = writeBatch(db);
      const stripId = (obj: Record<string, unknown>) => {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(obj)) {
          if (k !== 'id' && v !== undefined) out[k] = v;
        }
        return out;
      };

      batch.set(doc(db, 'yayasan', seed.yayasan.id), stripId(seed.yayasan as unknown as Record<string, unknown>));
      seed.units.forEach((u) => batch.set(doc(db, 'units', u.id), stripId(u as unknown as Record<string, unknown>)));
      seed.tahunPelajaran.forEach((t) => batch.set(doc(db, 'tahunPelajaran', t.id), stripId(t as unknown as Record<string, unknown>)));
      seed.kelas.forEach((k) => batch.set(doc(db, 'kelas', k.id), stripId(k as unknown as Record<string, unknown>)));
      seed.siswa.forEach((s) => batch.set(doc(db, 'siswa', s.id), stripId(s as unknown as Record<string, unknown>)));
      seed.penempatanSiswa.forEach((p) => batch.set(doc(db, 'penempatanSiswa', p.id), stripId(p as unknown as Record<string, unknown>)));
      seed.jenisPembayaran.forEach((j) => batch.set(doc(db, 'jenisPembayaran', j.id), stripId(j as unknown as Record<string, unknown>)));
      seed.tarifPembayaran.forEach((t) => batch.set(doc(db, 'tarifPembayaran', t.id), stripId(t as unknown as Record<string, unknown>)));
      seed.potonganSiswa.forEach((p) => batch.set(doc(db, 'potonganSiswa', p.id), stripId(p as unknown as Record<string, unknown>)));
      seed.tagihan.forEach((t) => batch.set(doc(db, 'tagihan', t.id), stripId(t as unknown as Record<string, unknown>)));
      seed.transaksiPembayaran.forEach((t) =>
        batch.set(doc(db, 'transaksiPembayaran', t.id), stripId({ ...t, petugasUid: currentUser.uid } as unknown as Record<string, unknown>)),
      );
      seed.rekeningTabungan.forEach((r) => batch.set(doc(db, 'rekeningTabungan', r.id), stripId(r as unknown as Record<string, unknown>)));
      seed.transaksiTabungan.forEach((t) =>
        batch.set(doc(db, 'transaksiTabungan', t.id), stripId({ ...t, petugasUid: currentUser.uid } as unknown as Record<string, unknown>)),
      );

      await batch.commit();
      setData(seed);
      setCloudNeedsSeed(false);
      pushToast('success', 'Data Yayasan Tersimpan di Cloud', 'Seluruh unit, siswa, tagihan, dan tabungan contoh berhasil dimuat.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
    } finally {
      setIsLoadingCloud(false);
    }
  }, [authMode, currentUser, pushToast]);

  const resetDemoDatabase = useCallback(() => {
    const fresh = createInitialSeedData();
    setData(fresh);
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    pushToast('info', 'Data Demo Direset', 'Seluruh data kembali ke kondisi awal Yayasan Manbaul Huda.');
  }, [pushToast]);

  const updateYayasan = useCallback(
    async (payload: Yayasan) => {
      const updated = { ...payload, updatedAt: new Date().toISOString() };
      setData((prev) => ({ ...prev, yayasan: updated }));
      await syncDocToCloud('yayasan', updated.id, updated as unknown as Record<string, unknown>);
      await appendAuditLog('UPDATE_YAYASAN', 'Pengaturan', updated.id, 'ALL', `Memperbarui profil & pengaturan yayasan ${updated.nama}`);
      pushToast('success', 'Profil Yayasan Disimpan', 'Perubahan profil dan konfigurasi aplikasi berhasil diterapkan.');
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const saveUnit = useCallback(
    async (unit: UnitPendidikan) => {
      const target = unit.id ? unit : { ...unit, id: makeId('unit') };
      setData((prev) => {
        const exists = prev.units.some((u) => u.id === target.id);
        return {
          ...prev,
          units: exists ? prev.units.map((u) => (u.id === target.id ? target : u)) : [...prev.units, target],
        };
      });
      await syncDocToCloud('units', target.id, target as unknown as Record<string, unknown>);
      await appendAuditLog('SIMPAN_UNIT', 'Master Unit', target.id, target.id, `Menyimpan data unit ${target.kode} - ${target.nama}`);
      pushToast('success', 'Unit Pendidikan Disimpan', `${target.nama} berhasil diperbarui.`);
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const saveTahunPelajaran = useCallback(
    async (tp: TahunPelajaran) => {
      const target = tp.id ? tp : { ...tp, id: makeId('tp') };
      setData((prev) => {
        const exists = prev.tahunPelajaran.some((x) => x.id === target.id);
        const list = exists
          ? prev.tahunPelajaran.map((x) => (x.id === target.id ? target : x))
          : [...prev.tahunPelajaran, target];
        // Jika diaktifkan, nonaktifkan tahun pelajaran lain di unit yang sama
        const normalized = target.aktif
          ? list.map((x) => (x.unitId === target.unitId && x.id !== target.id ? { ...x, aktif: false } : x))
          : list;
        return { ...prev, tahunPelajaran: normalized };
      });
      await syncDocToCloud('tahunPelajaran', target.id, target as unknown as Record<string, unknown>);
      await appendAuditLog('SIMPAN_TAHUN_PELAJARAN', 'Tahun Pelajaran', target.id, target.unitId, `Menyimpan tahun pelajaran ${target.nama}`);
      pushToast('success', 'Tahun Pelajaran Disimpan', `Tahun pelajaran ${target.nama} berhasil disimpan.`);
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const saveKelas = useCallback(
    async (kls: Kelas) => {
      const target = kls.id ? kls : { ...kls, id: makeId('kls') };
      setData((prev) => {
        const exists = prev.kelas.some((k) => k.id === target.id);
        return {
          ...prev,
          kelas: exists ? prev.kelas.map((k) => (k.id === target.id ? target : k)) : [...prev.kelas, target],
        };
      });
      await syncDocToCloud('kelas', target.id, target as unknown as Record<string, unknown>);
      await appendAuditLog('SIMPAN_KELAS', 'Master Kelas', target.id, target.unitId, `Menyimpan data kelas ${target.nama}`);
      pushToast('success', 'Data Kelas Disimpan', `Kelas ${target.nama} berhasil disimpan.`);
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const saveSiswaWithPlacement = useCallback(
    async (
      siswaInput: Siswa,
      placement?: { unitId: string; tahunPelajaranId: string; kelasId: string; tanggalDaftar: string },
    ) => {
      const isNew = !siswaInput.id;
      const target: Siswa = isNew ? { ...siswaInput, id: makeId('sw') } : siswaInput;
      let newPlacement: PenempatanSiswa | null = null;
      if (placement && placement.kelasId && placement.tahunPelajaranId) {
        newPlacement = {
          id: makeId('pnp'),
          siswaId: target.id,
          unitId: placement.unitId,
          tahunPelajaranId: placement.tahunPelajaranId,
          kelasId: placement.kelasId,
          tanggalDaftar: placement.tanggalDaftar,
          status: 'aktif',
        };
      }

      setData((prev) => {
        const exists = prev.siswa.some((s) => s.id === target.id);
        const nextSiswa = exists ? prev.siswa.map((s) => (s.id === target.id ? target : s)) : [target, ...prev.siswa];
        const nextPenempatan = newPlacement ? [newPlacement, ...prev.penempatanSiswa] : prev.penempatanSiswa;
        return { ...prev, siswa: nextSiswa, penempatanSiswa: nextPenempatan };
      });

      await syncDocToCloud('siswa', target.id, target as unknown as Record<string, unknown>);
      if (newPlacement) {
        await syncDocToCloud('penempatanSiswa', newPlacement.id, newPlacement as unknown as Record<string, unknown>);
      }
      await appendAuditLog(
        isNew ? 'TAMBAH_SISWA' : 'UPDATE_SISWA',
        'Data Siswa',
        target.id,
        target.unitId,
        `${isNew ? 'Menambahkan' : 'Memperbarui'} siswa ${target.namaLengkap} (${target.nis})`,
      );
      pushToast('success', 'Data Siswa Disimpan', `${target.namaLengkap} (${target.nis}) berhasil disimpan.`);
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const importSiswaBatch = useCallback(
    async (
      rows: Omit<Siswa, 'id' | 'unitId' | 'waliUserId'>[],
      unitId: string,
      tahunPelajaranId: string,
      kelasId: string,
    ): Promise<number> => {
      const today = new Date().toISOString().slice(0, 10);
      const newStudents: Siswa[] = [];
      const newPlacements: PenempatanSiswa[] = [];

      for (const r of rows) {
        const id = makeId('sw');
        newStudents.push({ ...r, id, unitId, waliUserId: '' });
        if (tahunPelajaranId && kelasId) {
          newPlacements.push({
            id: makeId('pnp'),
            siswaId: id,
            unitId,
            tahunPelajaranId,
            kelasId,
            tanggalDaftar: today,
            status: 'aktif',
          });
        }
      }

      setData((prev) => ({
        ...prev,
        siswa: [...newStudents, ...prev.siswa],
        penempatanSiswa: [...newPlacements, ...prev.penempatanSiswa],
      }));

      for (const s of newStudents) {
        await syncDocToCloud('siswa', s.id, s as unknown as Record<string, unknown>);
      }
      for (const p of newPlacements) {
        await syncDocToCloud('penempatanSiswa', p.id, p as unknown as Record<string, unknown>);
      }
      await appendAuditLog(
        'IMPORT_EXCEL_SISWA',
        'Data Siswa',
        unitId,
        unitId,
        `Berhasil mengimpor ${newStudents.length} data siswa baru dari file Excel.`,
      );
      pushToast('success', 'Import Excel Berhasil', `${newStudents.length} siswa baru berhasil ditambahkan.`);
      return newStudents.length;
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const savePenempatan = useCallback(
    async (pnp: PenempatanSiswa) => {
      const target = pnp.id ? pnp : { ...pnp, id: makeId('pnp') };
      setData((prev) => ({
        ...prev,
        penempatanSiswa: [
          target,
          ...prev.penempatanSiswa.map((p) =>
            p.siswaId === target.siswaId && p.status === 'aktif' && target.status === 'aktif'
              ? { ...p, status: 'naik_kelas' as const }
              : p,
          ),
        ],
      }));
      await syncDocToCloud('penempatanSiswa', target.id, target as unknown as Record<string, unknown>);
      await appendAuditLog('PENEMPATAN_SISWA', 'Penempatan Kelas', target.id, target.unitId, `Memperbarui riwayat penempatan kelas siswa ${target.siswaId}`);
      pushToast('success', 'Penempatan Kelas Disimpan', 'Riwayat penempatan kelas siswa berhasil diperbarui.');
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const saveJenisPembayaran = useCallback(
    async (jp: JenisPembayaran) => {
      const target = jp.id ? jp : { ...jp, id: makeId('jp') };
      setData((prev) => {
        const exists = prev.jenisPembayaran.some((x) => x.id === target.id);
        return {
          ...prev,
          jenisPembayaran: exists
            ? prev.jenisPembayaran.map((x) => (x.id === target.id ? target : x))
            : [...prev.jenisPembayaran, target],
        };
      });
      await syncDocToCloud('jenisPembayaran', target.id, target as unknown as Record<string, unknown>);
      pushToast('success', 'Jenis Pembayaran Disimpan', `${target.nama} berhasil disimpan.`);
    },
    [pushToast, syncDocToCloud],
  );

  const saveTarifPembayaran = useCallback(
    async (trf: TarifPembayaran) => {
      const target = trf.id ? trf : { ...trf, id: makeId('trf') };
      setData((prev) => {
        const exists = prev.tarifPembayaran.some((x) => x.id === target.id);
        return {
          ...prev,
          tarifPembayaran: exists
            ? prev.tarifPembayaran.map((x) => (x.id === target.id ? target : x))
            : [...prev.tarifPembayaran, target],
        };
      });
      await syncDocToCloud('tarifPembayaran', target.id, target as unknown as Record<string, unknown>);
      pushToast('success', 'Tarif Pembayaran Disimpan', 'Pengaturan tarif berhasil diperbarui.');
    },
    [pushToast, syncDocToCloud],
  );

  const savePotonganSiswa = useCallback(
    async (ptg: PotonganSiswa) => {
      const target = ptg.id ? ptg : { ...ptg, id: makeId('ptg') };
      setData((prev) => {
        const exists = prev.potonganSiswa.some((x) => x.id === target.id);
        return {
          ...prev,
          potonganSiswa: exists
            ? prev.potonganSiswa.map((x) => (x.id === target.id ? target : x))
            : [target, ...prev.potonganSiswa],
        };
      });
      await syncDocToCloud('potonganSiswa', target.id, target as unknown as Record<string, unknown>);
      await appendAuditLog('SIMPAN_POTONGAN', 'Potongan Biaya', target.id, target.unitId, `Menyimpan potongan/subsidi (${target.tipePotongan}) untuk siswa ${target.siswaId}`);
      pushToast('success', 'Potongan Biaya Disimpan', 'Data keringanan biaya siswa berhasil dicatat.');
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const approvePotonganSiswa = useCallback(
    async (potonganId: string, status: 'disetujui' | 'ditolak') => {
      const existing = data.potonganSiswa.find((p) => p.id === potonganId);
      if (!existing) return;
      const updated: PotonganSiswa = {
        ...existing,
        statusPersetujuan: status,
        disetujuiOleh: currentUser?.nama ?? 'Pimpinan',
      };
      setData((prev) => ({
        ...prev,
        potonganSiswa: prev.potonganSiswa.map((p) => (p.id === potonganId ? updated : p)),
      }));
      await syncDocToCloud('potonganSiswa', updated.id, updated as unknown as Record<string, unknown>);
      await appendAuditLog(
        status === 'disetujui' ? 'SETUJUI_POTONGAN' : 'TOLAK_POTONGAN',
        'Potongan Biaya',
        updated.id,
        updated.unitId,
        `${status === 'disetujui' ? 'Menyetujui' : 'Menolak'} potongan biaya siswa ${updated.siswaId}`,
      );
      pushToast('success', 'Status Potongan Diperbarui', `Potongan biaya telah ${status}.`);
    },
    [appendAuditLog, currentUser, data.potonganSiswa, pushToast, syncDocToCloud],
  );

  const resolveTarifAndDiscount = useCallback(
    (siswaId: string, unitId: string, tahunPelajaranId: string, kelasId: string, jenisPembayaranId: string) => {
      const jenis = data.jenisPembayaran.find((j) => j.id === jenisPembayaranId);
      const specificTarif = data.tarifPembayaran.find(
        (t) =>
          t.jenisPembayaranId === jenisPembayaranId &&
          t.unitId === unitId &&
          t.tahunPelajaranId === tahunPelajaranId &&
          (t.kelasId === kelasId || t.kelasId === 'ALL'),
      );
      const baseTarif = specificTarif ? specificTarif.nominal : jenis?.nominalTarif ?? 0;

      const activePotongan = data.potonganSiswa.find(
        (p) =>
          p.siswaId === siswaId &&
          p.statusPersetujuan === 'disetujui' &&
          (p.jenisPembayaranId === jenisPembayaranId || p.jenisPembayaranId === 'ALL'),
      );
      const discountNominal = calculateDiscountAmount(baseTarif, activePotongan);
      return calculateBillAmounts(baseTarif, discountNominal);
    },
    [data.jenisPembayaran, data.potonganSiswa, data.tarifPembayaran],
  );

  const createTagihan = useCallback(
    async (params: {
      siswaId: string;
      unitId: string;
      tahunPelajaranId: string;
      kelasId: string;
      jenisPembayaranId: string;
      periodeLabel: string;
      jatuhTempo: string;
    }) => {
      const duplicate = data.tagihan.find(
        (t) =>
          t.siswaId === params.siswaId &&
          t.jenisPembayaranId === params.jenisPembayaranId &&
          t.periodeLabel.toLowerCase() === params.periodeLabel.trim().toLowerCase(),
      );
      if (duplicate) {
        return { ok: false, error: 'Tagihan untuk siswa, jenis pembayaran, dan periode ini sudah ada.' };
      }

      const amounts = resolveTarifAndDiscount(
        params.siswaId,
        params.unitId,
        params.tahunPelajaranId,
        params.kelasId,
        params.jenisPembayaranId,
      );
      const newBill: Tagihan = {
        id: makeId('tgh'),
        siswaId: params.siswaId,
        unitId: params.unitId,
        tahunPelajaranId: params.tahunPelajaranId,
        kelasId: params.kelasId,
        jenisPembayaranId: params.jenisPembayaranId,
        periodeLabel: params.periodeLabel.trim(),
        nominalTarif: amounts.nominalTarif,
        nominalPotongan: amounts.nominalPotongan,
        totalTagihan: amounts.totalTagihan,
        totalTerbayar: 0,
        sisaTagihan: amounts.totalTagihan,
        status: amounts.totalTagihan === 0 ? 'lunas' : 'belum_bayar',
        jatuhTempo: params.jatuhTempo,
      };
      setData((prev) => ({ ...prev, tagihan: [newBill, ...prev.tagihan] }));
      await syncDocToCloud('tagihan', newBill.id, newBill as unknown as Record<string, unknown>);
      pushToast('success', 'Tagihan Dibuat', `Tagihan periode ${newBill.periodeLabel} berhasil diterbitkan.`);
      return { ok: true };
    },
    [data.tagihan, pushToast, resolveTarifAndDiscount, syncDocToCloud],
  );

  const generateMassTagihan = useCallback(
    async (params: {
      unitId: string;
      tahunPelajaranId: string;
      kelasId: string;
      jenisPembayaranId: string;
      periodeLabel: string;
      jatuhTempo: string;
    }): Promise<number> => {
      const placements = data.penempatanSiswa.filter(
        (p) =>
          p.status === 'aktif' &&
          p.unitId === params.unitId &&
          p.tahunPelajaranId === params.tahunPelajaranId &&
          (params.kelasId === 'ALL' || p.kelasId === params.kelasId),
      );
      const created: Tagihan[] = [];
      for (const p of placements) {
        const exists = data.tagihan.some(
          (t) =>
            t.siswaId === p.siswaId &&
            t.jenisPembayaranId === params.jenisPembayaranId &&
            t.periodeLabel.toLowerCase() === params.periodeLabel.trim().toLowerCase(),
        );
        if (exists) continue;
        const amounts = resolveTarifAndDiscount(
          p.siswaId,
          params.unitId,
          params.tahunPelajaranId,
          p.kelasId,
          params.jenisPembayaranId,
        );
        created.push({
          id: makeId('tgh'),
          siswaId: p.siswaId,
          unitId: params.unitId,
          tahunPelajaranId: params.tahunPelajaranId,
          kelasId: p.kelasId,
          jenisPembayaranId: params.jenisPembayaranId,
          periodeLabel: params.periodeLabel.trim(),
          nominalTarif: amounts.nominalTarif,
          nominalPotongan: amounts.nominalPotongan,
          totalTagihan: amounts.totalTagihan,
          totalTerbayar: 0,
          sisaTagihan: amounts.totalTagihan,
          status: amounts.totalTagihan === 0 ? 'lunas' : 'belum_bayar',
          jatuhTempo: params.jatuhTempo,
        });
      }
      if (created.length > 0) {
        setData((prev) => ({ ...prev, tagihan: [...created, ...prev.tagihan] }));
        for (const t of created) {
          await syncDocToCloud('tagihan', t.id, t as unknown as Record<string, unknown>);
        }
        pushToast('success', 'Tagihan Massal Diterbitkan', `${created.length} tagihan baru berhasil dibuat.`);
      } else {
        pushToast('info', 'Tidak Ada Tagihan Baru', 'Semua siswa pada kelas tersebut sudah memiliki tagihan periode ini.');
      }
      return created.length;
    },
    [data.penempatanSiswa, data.tagihan, pushToast, resolveTarifAndDiscount, syncDocToCloud],
  );

  const recordPayment = useCallback(
    async (params: {
      tagihanId: string;
      nominalBayar: number;
      metodePembayaran: MetodePembayaran;
      tanggalTransaksi: string;
      keterangan: string;
    }) => {
      const tagihan = data.tagihan.find((t) => t.id === params.tagihanId);
      if (!tagihan) return { ok: false, error: 'Tagihan tidak ditemukan.' };

      const calc = applyInstallmentPayment(tagihan, params.nominalBayar);
      if (!calc.ok || !calc.updatedTagihan) {
        return { ok: false, error: calc.error || 'Validasi pembayaran gagal.' };
      }

      const seq = data.transaksiPembayaran.length + 1;
      const nomorTransaksi = generateTransactionNumber(data.yayasan.prefixPembayaran || 'BYR', params.tanggalTransaksi, seq);
      const newTrx: TransaksiPembayaran = {
        id: makeId('trx'),
        nomorTransaksi,
        tagihanId: tagihan.id,
        siswaId: tagihan.siswaId,
        unitId: tagihan.unitId,
        tahunPelajaranId: tagihan.tahunPelajaranId,
        kelasId: tagihan.kelasId,
        jenisPembayaranId: tagihan.jenisPembayaranId,
        tanggalTransaksi: params.tanggalTransaksi,
        nominalTarif: tagihan.nominalTarif,
        potonganBiaya: tagihan.nominalPotongan,
        nominalBayar: Math.round(params.nominalBayar),
        metodePembayaran: params.metodePembayaran,
        keterangan: params.keterangan.trim() || `Pembayaran ${tagihan.periodeLabel}`,
        petugasUid: currentUser?.uid ?? 'system',
        petugasNama: currentUser?.nama ?? 'Bendahara',
        status: 'berhasil',
      };

      const updatedTagihan = calc.updatedTagihan;
      setData((prev) => ({
        ...prev,
        tagihan: prev.tagihan.map((t) => (t.id === updatedTagihan.id ? updatedTagihan : t)),
        transaksiPembayaran: [newTrx, ...prev.transaksiPembayaran],
      }));

      await syncDocToCloud('tagihan', updatedTagihan.id, updatedTagihan as unknown as Record<string, unknown>);
      await syncDocToCloud('transaksiPembayaran', newTrx.id, newTrx as unknown as Record<string, unknown>);
      await appendAuditLog(
        'PEMBAYARAN_BERHASIL',
        'Transaksi Pembayaran',
        newTrx.nomorTransaksi,
        newTrx.unitId,
        `Mencatat pembayaran ${newTrx.nomorTransaksi} sebesar Rp${newTrx.nominalBayar.toLocaleString('id-ID')} (${newTrx.metodePembayaran}).`,
      );
      pushToast('success', 'Pembayaran Berhasil Dicatat', `No. Transaksi: ${newTrx.nomorTransaksi}`);
      return { ok: true, transaksi: newTrx };
    },
    [appendAuditLog, currentUser, data.tagihan, data.transaksiPembayaran.length, data.yayasan.prefixPembayaran, pushToast, syncDocToCloud],
  );

  const voidPayment = useCallback(
    async (transaksiId: string, alasan: string) => {
      const trx = data.transaksiPembayaran.find((t) => t.id === transaksiId);
      if (!trx) return { ok: false, error: 'Transaksi tidak ditemukan.' };
      const tagihan = data.tagihan.find((t) => t.id === trx.tagihanId);
      if (!tagihan) return { ok: false, error: 'Tagihan terkait tidak ditemukan.' };

      const res = voidPaymentTransaction(trx, tagihan, alasan, currentUser?.nama ?? 'Petugas', nowTimestamp());
      if (!res.ok || !res.updatedTransaksi || !res.updatedTagihan) {
        return { ok: false, error: res.error };
      }

      setData((prev) => ({
        ...prev,
        transaksiPembayaran: prev.transaksiPembayaran.map((t) => (t.id === trx.id ? res.updatedTransaksi! : t)),
        tagihan: prev.tagihan.map((t) => (t.id === tagihan.id ? res.updatedTagihan! : t)),
      }));

      await syncDocToCloud('transaksiPembayaran', trx.id, res.updatedTransaksi as unknown as Record<string, unknown>);
      await syncDocToCloud('tagihan', tagihan.id, res.updatedTagihan as unknown as Record<string, unknown>);
      await appendAuditLog(
        'VOID_PEMBAYARAN',
        'Transaksi Pembayaran',
        trx.nomorTransaksi,
        trx.unitId,
        `Membatalkan (Void) transaksi ${trx.nomorTransaksi}. Alasan: ${alasan.trim()}`,
      );
      pushToast('info', 'Transaksi Dibatalkan (Void)', `${trx.nomorTransaksi} telah dikoreksi dan tercatat pada audit trail.`);
      return { ok: true };
    },
    [appendAuditLog, currentUser, data.tagihan, data.transaksiPembayaran, pushToast, syncDocToCloud],
  );

  const openSavingsAccount = useCallback(
    async (siswaId: string, unitId: string, saldoAwal: number) => {
      const existing = data.rekeningTabungan.find((r) => r.siswaId === siswaId);
      if (existing) {
        return { ok: false, error: 'Siswa ini sudah memiliki rekening tabungan aktif.' };
      }
      const cleanSaldo = Math.max(0, Math.round(saldoAwal));
      const unit = data.units.find((u) => u.id === unitId);
      const seq = String(data.rekeningTabungan.length + 1).padStart(4, '0');
      const newRek: RekeningTabungan = {
        id: makeId('rek'),
        nomorRekening: `TAB-${unit?.kode ?? 'SCH'}-${seq}`,
        siswaId,
        unitId,
        tanggalPembukaan: new Date().toISOString().slice(0, 10),
        saldoAwal: cleanSaldo,
        saldoAkhir: cleanSaldo,
        status: 'aktif',
      };

      setData((prev) => ({ ...prev, rekeningTabungan: [newRek, ...prev.rekeningTabungan] }));
      await syncDocToCloud('rekeningTabungan', newRek.id, newRek as unknown as Record<string, unknown>);
      await appendAuditLog('BUKA_REKENING', 'Tabungan Siswa', newRek.nomorRekening, unitId, `Membuka rekening tabungan ${newRek.nomorRekening} dengan saldo awal Rp${cleanSaldo.toLocaleString('id-ID')}`);
      pushToast('success', 'Rekening Tabungan Dibuka', `No. Rekening: ${newRek.nomorRekening}`);
      return { ok: true };
    },
    [appendAuditLog, data.rekeningTabungan, data.units, pushToast, syncDocToCloud],
  );

  const recordSavingsMutation = useCallback(
    async (params: {
      rekeningId: string;
      jenis: 'setoran' | 'penarikan';
      nominal: number;
      tanggalTransaksi: string;
      keterangan: string;
      namaPengambil?: string;
      relasiWali?: string;
      persetujuanPetugas?: string;
    }) => {
      const rekening = data.rekeningTabungan.find((r) => r.id === params.rekeningId);
      if (!rekening) return { ok: false, error: 'Rekening tabungan tidak ditemukan.' };
      if (params.jenis === 'penarikan') {
        if (!params.namaPengambil?.trim()) return { ok: false, error: 'Nama pengambil wajib diisi untuk penarikan.' };
        if (!params.relasiWali?.trim()) return { ok: false, error: 'Relasi dengan wali murid wajib diisi.' };
        if (!params.persetujuanPetugas?.trim()) return { ok: false, error: 'Persetujuan petugas berwenang wajib diisi.' };
      }

      const existingMutasi = data.transaksiTabungan.filter((t) => t.rekeningId === rekening.id);
      const res = applySavingsMutation(rekening, existingMutasi, params.jenis, params.nominal);
      if (!res.ok || !res.updatedRekening) {
        return { ok: false, error: res.error };
      }

      const seq = data.transaksiTabungan.length + 1;
      const nomorTransaksi = generateTransactionNumber(data.yayasan.prefixTabungan || 'TAB', params.tanggalTransaksi, seq);
      const newMutasi: TransaksiTabungan = {
        id: makeId('ttab'),
        nomorTransaksi,
        rekeningId: rekening.id,
        siswaId: rekening.siswaId,
        unitId: rekening.unitId,
        jenis: params.jenis,
        tanggalTransaksi: params.tanggalTransaksi,
        nominal: Math.round(params.nominal),
        saldoSebelum: res.saldoSebelum ?? 0,
        saldoSesudah: res.saldoSesudah ?? 0,
        namaPengambil: params.namaPengambil?.trim() || '',
        relasiWali: params.relasiWali?.trim() || '',
        persetujuanPetugas: params.persetujuanPetugas?.trim() || '',
        keterangan: params.keterangan.trim() || (params.jenis === 'setoran' ? 'Setoran tabungan siswa' : 'Penarikan tabungan siswa'),
        petugasUid: currentUser?.uid ?? 'system',
        petugasNama: currentUser?.nama ?? 'Bendahara',
        status: 'berhasil',
      };

      setData((prev) => ({
        ...prev,
        rekeningTabungan: prev.rekeningTabungan.map((r) => (r.id === rekening.id ? res.updatedRekening! : r)),
        transaksiTabungan: [newMutasi, ...prev.transaksiTabungan],
      }));

      await syncDocToCloud('rekeningTabungan', rekening.id, res.updatedRekening as unknown as Record<string, unknown>);
      await syncDocToCloud('transaksiTabungan', newMutasi.id, newMutasi as unknown as Record<string, unknown>);
      await appendAuditLog(
        params.jenis === 'setoran' ? 'SETORAN_TABUNGAN' : 'PENARIKAN_TABUNGAN',
        'Tabungan Siswa',
        newMutasi.nomorTransaksi,
        rekening.unitId,
        `${params.jenis === 'setoran' ? 'Setoran' : 'Penarikan'} Rp${newMutasi.nominal.toLocaleString('id-ID')} pada rekening ${rekening.nomorRekening}. Saldo akhir: Rp${newMutasi.saldoSesudah.toLocaleString('id-ID')}.`,
      );
      pushToast(
        'success',
        params.jenis === 'setoran' ? 'Setoran Tabungan Tercatat' : 'Penarikan Tabungan Tercatat',
        `No. Mutasi: ${newMutasi.nomorTransaksi}`,
      );
      return { ok: true, transaksi: newMutasi };
    },
    [appendAuditLog, currentUser, data.rekeningTabungan, data.transaksiTabungan, data.yayasan.prefixTabungan, pushToast, syncDocToCloud],
  );

  const saveUserProfile = useCallback(
    async (profile: UserProfile) => {
      const target: UserProfile = profile.id ? profile : { ...profile, id: makeId('usr'), uid: makeId('usr') };
      setData((prev) => {
        const exists = prev.users.some((u) => u.id === target.id);
        return {
          ...prev,
          users: exists ? prev.users.map((u) => (u.id === target.id ? target : u)) : [...prev.users, target],
        };
      });
      await syncDocToCloud('users', target.uid, target as unknown as Record<string, unknown>);
      await appendAuditLog('SIMPAN_PENGGUNA', 'Manajemen Pengguna', target.uid, 'ALL', `Memperbarui akun ${target.nama} (${target.role})`);
      pushToast('success', 'Pengguna Disimpan', `Akun ${target.nama} berhasil diperbarui.`);
    },
    [appendAuditLog, pushToast, syncDocToCloud],
  );

  const updateOwnProfile = useCallback(
    async (nama: string, telepon: string) => {
      if (!currentUser) return;
      const updated: UserProfile = {
        ...currentUser,
        nama: nama.trim(),
        telepon: telepon.trim(),
        updatedAt: new Date().toISOString(),
      };
      setCurrentUser(updated);
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.uid === updated.uid ? updated : u)),
      }));
      await syncDocToCloud('users', updated.uid, updated as unknown as Record<string, unknown>);
      pushToast('success', 'Profil Diperbarui', 'Informasi profil akun Anda berhasil disimpan.');
    },
    [currentUser, pushToast, syncDocToCloud],
  );

  const restoreFromBackup = useCallback(
    async (snapshot: AppDatabaseState) => {
      setData(snapshot);
      try {
        window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // ignore
      }
      await appendAuditLog('RESTORE_BACKUP', 'Pengaturan', 'backup', 'ALL', 'Memulihkan database dari file cadangan JSON.');
      pushToast('success', 'Pemulihan Database Berhasil', 'Seluruh data dari file cadangan berhasil dimuat.');
    },
    [appendAuditLog, pushToast],
  );

  const value = useMemo<AppStoreContextValue>(
    () => ({
      data,
      currentUser,
      authMode,
      authReady,
      isLoadingCloud,
      cloudNeedsSeed,
      selectedUnitId,
      setSelectedUnitId,
      toasts,
      dismissToast,
      pushToast,
      loginWithGoogle,
      loginAsDemoRole,
      logout,
      seedCloudDatabase,
      resetDemoDatabase,
      updateYayasan,
      saveUnit,
      saveTahunPelajaran,
      saveKelas,
      saveSiswaWithPlacement,
      importSiswaBatch,
      savePenempatan,
      saveJenisPembayaran,
      saveTarifPembayaran,
      savePotonganSiswa,
      approvePotonganSiswa,
      createTagihan,
      generateMassTagihan,
      recordPayment,
      voidPayment,
      openSavingsAccount,
      recordSavingsMutation,
      saveUserProfile,
      updateOwnProfile,
      restoreFromBackup,
    }),
    [
      data,
      currentUser,
      authMode,
      authReady,
      isLoadingCloud,
      cloudNeedsSeed,
      selectedUnitId,
      toasts,
      dismissToast,
      pushToast,
      loginWithGoogle,
      loginAsDemoRole,
      logout,
      seedCloudDatabase,
      resetDemoDatabase,
      updateYayasan,
      saveUnit,
      saveTahunPelajaran,
      saveKelas,
      saveSiswaWithPlacement,
      importSiswaBatch,
      savePenempatan,
      saveJenisPembayaran,
      saveTarifPembayaran,
      savePotonganSiswa,
      approvePotonganSiswa,
      createTagihan,
      generateMassTagihan,
      recordPayment,
      voidPayment,
      openSavingsAccount,
      recordSavingsMutation,
      saveUserProfile,
      updateOwnProfile,
      restoreFromBackup,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
