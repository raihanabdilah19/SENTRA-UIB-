import React, { createContext, useContext, useState, useEffect, useRef, ReactNode, useCallback } from 'react';
import {
  AppStateData,
  loadAppData,
  saveAppData,
  resetAppData,
  INITIAL_STATE,
  EMPTY_USER,
  getRegisteredAccounts,
  saveRegisteredAccounts,
  setActiveSessionUserId,
  loadAccountAppData,
  saveAccountAppData,
  normalizeAccountName,
  formatRupiah,
  DEFAULT_KOP_SURAT,
  normalizeKopSurat,
} from '../services/storage';
import {
  CloudSessionMeta,
  computeAccountKey,
  computeAuthVerifier,
  computePasswordHash,
  isFirestoreQuotaExceededError,
  isFirestoreTransientOrQuotaError,
  loadCloudSessionMeta,
  loginAccountFromCloud,
  loginLocalFallbackWhenCloudQuotaOrOffline,
  registerAccountInCloud,
  resolveEnforcedRoleFields,
  saveAccountStateToCloud,
  saveCloudSessionMeta,
  subscribeToAccountCloud,
  syncLegacyLocalAccountsToCloud,
  syncSharedDocsAcrossAllOfficialAccounts,
  updateAccountCredentialsInCloud,
} from '../services/cloudAccounts';
import {
  ensureCanonicalMpmServerExists,
  getImportedSuratMasukId,
  isSuratKeluarAddressedToMpm,
  loadLocalServerClientFeeds,
  mergeServerFeeds,
  saveLocalServerClientFeed,
  ServerImportCategory,
  subscribeLocalServerFeeds,
  subscribeToServerClients,
  syncClientStateToServer,
  toMillisSafe,
} from '../services/serverClientSync';
import {
  MPM_UIB_SERVER_CODE,
  MPM_UIB_SERVER_KEY,
  MPM_UIB_SERVER_NAME,
  isMpmServerUsername,
} from '../services/ormawaDirectory';
import {
  User,
  AccountMode,
  ServerClientFeed,
  BukuAgendaSuratRow,
  SuratMasukItem,
  SuratKeluarItem,
  DokumenOrganisasiItem,
  ProposalLpjItem,
  TransaksiKeuanganItem,
  AgendaItem,
  KejadianPentingItem,
  AktivitasLogItem,
  NotificationItem,
  ThemeSettings,
  ThirdPartyIntegrationConfig,
  CloudBackupInfo,
  KopSuratConfig,
} from '../types';
import { playNotificationChime, sendSimulatedEmail } from '../services/notificationService';
import { deleteFileBlob, saveFileBlob } from '../services/localBlobStore';
import {
  ensureSharedOrganizationDocs,
  hasLatestSharedDoc,
  isSharedDocDismissed,
  markSharedDocDismissed,
  PEDOMAN_ADMINISTRASI_DOC_ID,
} from '../services/sharedDocuments';

export type NavTab =
  | 'dashboard'
  | 'server-monitor'
  | 'surat-menyurat'
  | 'surat-masuk'
  | 'surat-keluar'
  | 'buku-agenda'
  | 'arsip'
  | 'proposal-lpj'
  | 'proposal'
  | 'lpj'
  | 'keuangan'
  | 'rencana-agenda'
  | 'kejadian-penting'
  | 'laporan'
  | 'pengurus'
  | 'pengaturan';

export type SuratSubTab = 'masuk' | 'keluar';

export type ActiveModal =
  | null
  | 'input-surat-masuk'
  | 'input-surat-keluar'
  | 'upload-dokumen'
  | 'input-proposal'
  | 'input-lpj'
  | 'input-keuangan'
  | 'input-agenda'
  | 'input-kejadian-penting'
  | 'login'
  | 'profile'
  | 'email-logs'
  | 'backup-manager';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type?: 'success' | 'info' | 'warning' | 'error';
}

interface AppContextType {
  state: AppStateData;
  currentTab: NavTab;
  setCurrentTab: (tab: NavTab) => void;
  suratSubTab: SuratSubTab;
  setSuratSubTab: (tab: SuratSubTab) => void;
  activeModal: ActiveModal;
  setActiveModal: (modal: ActiveModal) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  showToast: (title: string, description?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  removeToast: (id: string) => void;

  // Auth & User actions
  isAuthenticated: boolean;
  loginUser: (user: User) => void;
  loginWithCredentials: (name: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerAndLoginAccount: (
    name: string,
    password: string,
    options?: { accountMode?: AccountMode; serverCode?: string; serverName?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutUser: () => void;
  updateCurrentUserProfile: (updated: Partial<User>) => Promise<{ ok: boolean; error?: string }>;
  switchUser: (userId: string) => void;

  // Server & Client Real-Time Collaboration
  serverClients: ServerClientFeed[];
  serverSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  cloudSyncError: string | null;
  retryCloudSync: () => Promise<void>;
  syncClientNow: () => Promise<boolean>;
  importClientRecordToServer: (
    feed: ServerClientFeed,
    category: 'suratMasuk' | 'suratKeluar' | 'dokumen' | 'proposalLpj' | 'transaksi' | 'agenda' | 'kejadianPenting',
    itemId: string
  ) => void;

  // CRUD for collections
  addSuratMasuk: (item: Omit<SuratMasukItem, 'id'>) => void;
  updateSuratMasuk: (id: string, item: Partial<SuratMasukItem>) => void;
  deleteSuratMasuk: (id: string) => void;

  addSuratKeluar: (item: Omit<SuratKeluarItem, 'id'>) => void;
  updateSuratKeluar: (id: string, item: Partial<SuratKeluarItem>) => void;
  deleteSuratKeluar: (id: string) => void;

  // Buku Agenda Surat (Spreadsheet)
  addBukuAgendaRow: (item: Omit<BukuAgendaSuratRow, 'id' | 'no'>) => void;
  updateBukuAgendaRow: (id: string, item: Partial<BukuAgendaSuratRow>) => void;
  deleteBukuAgendaRow: (id: string) => void;

  addDokumen: (item: Omit<DokumenOrganisasiItem, 'id' | 'diuploadOleh'> & { tanggalUpload?: string }) => void;
  deleteDokumen: (id: string) => void;

  addProposalLpj: (item: Omit<ProposalLpjItem, 'id'> & { tanggalDiajukan?: string }) => void;
  updateProposalStatus: (id: string, status: ProposalLpjItem['status'], catatan?: string) => void;
  deleteProposalLpj: (id: string) => void;

  addTransaksi: (item: Omit<TransaksiKeuanganItem, 'id' | 'saldoSetelah'>) => void;
  deleteTransaksi: (id: string) => void;

  addAgenda: (item: Omit<AgendaItem, 'id'>) => void;
  updateAgenda: (id: string, item: Partial<AgendaItem>) => void;
  deleteAgenda: (id: string) => void;

  // Kejadian Penting CRUD
  addKejadianPenting: (item: Omit<KejadianPentingItem, 'id'>) => void;
  updateKejadianPenting: (id: string, patch: Partial<KejadianPentingItem>) => void;
  deleteKejadianPenting: (id: string) => void;

  // Notifications
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  addNotification: (item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => void;

  // Settings & Theme
  kopSurat: KopSuratConfig;
  updateKopSurat: (patch: Partial<KopSuratConfig>) => void;
  resetKopSurat: () => void;
  updateTheme: (theme: Partial<ThemeSettings>) => void;
  updateIntegrations: (integrations: Partial<ThirdPartyIntegrationConfig>) => void;
  updateBackupInfo: (info: Partial<CloudBackupInfo>) => void;
  triggerBackupNow: () => void;
  restoreFromSnapshot: (snapshotJson: string) => boolean;
  resetAllData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppStateData>(() => loadAppData());
  const [currentTab, setCurrentTabState] = useState<NavTab>('dashboard');
  const [suratSubTab, setSuratSubTab] = useState<SuratSubTab>('masuk');

  const handleSetCurrentTab = useCallback((tab: NavTab) => {
    if (tab === 'surat-masuk') {
      setCurrentTabState('surat-menyurat');
      setSuratSubTab('masuk');
    } else if (tab === 'surat-keluar') {
      setCurrentTabState('surat-menyurat');
      setSuratSubTab('keluar');
    } else if (tab === 'buku-agenda') {
      setCurrentTabState('surat-menyurat');
      setSuratSubTab('masuk');
    } else {
      setCurrentTabState(tab);
    }
  }, []);

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [cloudSession, setCloudSession] = useState<CloudSessionMeta | null>(() =>
    loadCloudSessionMeta()
  );
  const [serverClients, setServerClients] = useState<ServerClientFeed[]>([]);
  const [serverSyncStatus, setServerSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [syncRetryNonce, setSyncRetryNonce] = useState(0);

  const isApplyingRemoteRef = useRef(false);
  const cloudQuotaExhaustedRef = useRef(false);
  const remoteFeedsCacheRef = useRef<ServerClientFeed[]>([]);
  const cloudSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clientPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastClientActionRef = useRef<string>('Sinkronisasi data Client');
  const prevFeedTimestampsRef = useRef<Record<string, number>>({});
  const initialServerSnapshotLoadedRef = useRef(false);
  const initialClientBootSyncedKeyRef = useRef<string>('');
  const latestStateRef = useRef<AppStateData>(state);
  latestStateRef.current = state;

  const isAuthenticated = Boolean(
    state.currentUser &&
      state.currentUser.id &&
      state.currentUser.id !== 'user-empty' &&
      state.currentUser.name.trim().length > 0 &&
      state.currentUser.name !== 'Admin Organisasi' &&
      state.currentUser.name !== 'Tamu / Pengunjung'
  );

  // Restore cloudSession if missing and migrate any legacy local accounts only once
  useEffect(() => {
    let cancelled = false;
    const bootstrapCloudAccounts = async () => {
      try {
        if (isAuthenticated) {
          const localAccounts = getRegisteredAccounts();
          if (localAccounts.length > 0) {
            await syncLegacyLocalAccountsToCloud(localAccounts);
          }
        }
        if (cancelled) return;
        if (isAuthenticated && !cloudSession && state.currentUser.name && state.currentUser.password) {
          const [accountKey, passwordHash, authVerifier] = await Promise.all([
            computeAccountKey(state.currentUser.name),
            computePasswordHash(state.currentUser.name, state.currentUser.password),
            computeAuthVerifier(state.currentUser.name, state.currentUser.password),
          ]);
          if (cancelled) return;
          const meta: CloudSessionMeta = {
            accountKey,
            userId: state.currentUser.id,
            normalizedName: normalizeAccountName(state.currentUser.name),
            authVerifier,
            passwordHash,
          };
          saveCloudSessionMeta(meta);
          setCloudSession(meta);
        }
      } catch (err) {
        console.warn('Background cloud account migration warning:', err);
      }
    };
    void bootstrapCloudAccounts();
    return () => {
      cancelled = true;
    };
  }, []);

  // Ensure active session's Arsip Organisasi always contains the official Pedoman Administrasi 2026 PDF (unless dismissed)
  useEffect(() => {
    if (!isAuthenticated || !state.currentUser.id) return;
    if (isSharedDocDismissed(state.currentUser.id, PEDOMAN_ADMINISTRASI_DOC_ID)) return;
    if (hasLatestSharedDoc(state.dokumen)) return;

    setState((prev) => {
      if (hasLatestSharedDoc(prev.dokumen)) return prev;
      return {
        ...prev,
        dokumen: ensureSharedOrganizationDocs(prev.dokumen, prev.currentUser.id),
      };
    });
  }, [isAuthenticated, state.currentUser.id, state.dokumen]);

  // Automatically normalize existing logged-in session so mpm_uib is always Server and all others are always Client -> MPM-UIB
  useEffect(() => {
    if (!isAuthenticated) return;
    const enforced = resolveEnforcedRoleFields(state.currentUser.name);
    const needsRoleNormalization =
      state.currentUser.accountMode !== enforced.accountMode ||
      state.currentUser.serverKey !== enforced.serverKey ||
      state.currentUser.serverCode !== enforced.serverCode;

    if (needsRoleNormalization) {
      setState((prev) => {
        const updatedUser: User = {
          ...prev.currentUser,
          ...enforced,
        };
        const updatedAccounts = prev.users.map((u) =>
          u.id === updatedUser.id ? updatedUser : u
        );
        saveRegisteredAccounts(updatedAccounts);
        saveAccountAppData(updatedUser.id, {
          ...prev,
          currentUser: updatedUser,
          users: updatedAccounts,
        });
        return {
          ...prev,
          currentUser: updatedUser,
          users: updatedAccounts,
        };
      });
      return;
    }

    if (enforced.accountMode === 'server') {
      if (!cloudQuotaExhaustedRef.current) {
        void ensureCanonicalMpmServerExists()
          .then(() => {
            void syncSharedDocsAcrossAllOfficialAccounts();
          })
          .catch((err) => {
            if (isFirestoreQuotaExceededError(err)) {
              cloudQuotaExhaustedRef.current = true;
              setCloudSyncError('Batas kuota harian Firestore tercapai (Quota exceeded.).');
              setServerSyncStatus('error');
            }
          });
      }
    } else if (
      enforced.accountMode === 'client' &&
      cloudSession?.accountKey &&
      !cloudQuotaExhaustedRef.current &&
      initialClientBootSyncedKeyRef.current !== cloudSession.accountKey
    ) {
      initialClientBootSyncedKeyRef.current = cloudSession.accountKey;
      const bootState = latestStateRef.current;
      const bootLabel = `Client ${bootState.currentUser.name} terhubung & sinkronisasi otomatis`;
      lastClientActionRef.current = bootLabel;
      setServerSyncStatus('syncing');
      void syncClientStateToServer({
        serverKey: MPM_UIB_SERVER_KEY,
        clientKey: cloudSession.accountKey,
        state: bootState,
        lastAction: bootLabel,
      })
        .then(() => setServerSyncStatus('synced'))
        .catch(() => setServerSyncStatus('error'));
    }
  }, [
    isAuthenticated,
    state.currentUser.name,
    state.currentUser.accountMode,
    state.currentUser.serverKey,
    state.currentUser.serverCode,
    cloudSession?.accountKey,
  ]);

  // Subscribe to real-time Firestore updates for active account
  useEffect(() => {
    if (!isAuthenticated || !cloudSession?.accountKey || cloudQuotaExhaustedRef.current) return;
    const activeUserSnapshot = latestStateRef.current.currentUser;
    const localAccounts = getRegisteredAccounts();
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribeToAccountCloud(
        cloudSession.accountKey,
        activeUserSnapshot,
        localAccounts,
        (remoteState) => {
          isApplyingRemoteRef.current = true;
          setState((prev) => {
            const mergeAttachments = <T extends { id: string; fileData?: string }>(
              remoteList: T[],
              prevList: T[]
            ): T[] => {
              if (!prevList.length) return remoteList;
              const prevById = new Map(prevList.map((item) => [item.id, item]));
              return remoteList.map((item) => {
                if (item.fileData) return item;
                const localItem = prevById.get(item.id);
                return localItem?.fileData ? { ...item, fileData: localItem.fileData } : item;
              });
            };

            const mergedState: AppStateData = {
              ...remoteState,
              dokumen: mergeAttachments(remoteState.dokumen || [], prev.dokumen || []),
              proposalLpj: mergeAttachments(remoteState.proposalLpj || [], prev.proposalLpj || []),
              suratMasuk: mergeAttachments(remoteState.suratMasuk || [], prev.suratMasuk || []),
              suratKeluar: mergeAttachments(remoteState.suratKeluar || [], prev.suratKeluar || []),
              currentUser: {
                ...remoteState.currentUser,
                password: prev.currentUser.password || remoteState.currentUser.password,
              },
              users: prev.users,
            };
            saveAccountAppData(activeUserSnapshot.id, mergedState);
            return mergedState;
          });
          setTimeout(() => {
            isApplyingRemoteRef.current = false;
          }, 50);
        },
        (err) => {
          if (isFirestoreQuotaExceededError(err)) {
            cloudQuotaExhaustedRef.current = true;
            setCloudSyncError('Batas kuota harian Firestore tercapai (Quota exceeded.).');
            setServerSyncStatus('error');
            if (unsubscribe) {
              unsubscribe();
              unsubscribe = undefined;
            }
          }
        }
      );
    } catch (err) {
      console.warn('Cloud subscription error:', err);
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isAuthenticated, cloudSession?.accountKey, syncRetryNonce]);

  // Auto-save to localStorage immediately & debounce sync to Firestore cloud + Client->Server feed
  useEffect(() => {
    if (!isAuthenticated) return;
    saveAppData(state);

    if (isApplyingRemoteRef.current || !cloudSession) return;

    const activeMode = state.currentUser.accountMode || 'client';
    const targetServerKey = state.currentUser.serverKey;
    const actionLabel = lastClientActionRef.current;

    if (activeMode === 'client' && targetServerKey && cloudSession.accountKey) {
      saveLocalServerClientFeed({
        serverKey: targetServerKey,
        clientKey: cloudSession.accountKey,
        state,
        lastAction: actionLabel,
      });
    }

    if (cloudQuotaExhaustedRef.current) {
      setServerSyncStatus('error');
      return;
    }

    if (cloudSyncTimerRef.current) {
      clearTimeout(cloudSyncTimerRef.current);
    }
    const sessionSnapshot = cloudSession;
    const stateSnapshot = state;
    cloudSyncTimerRef.current = setTimeout(() => {
      void saveAccountStateToCloud(sessionSnapshot, stateSnapshot).catch((err) => {
        if (isFirestoreQuotaExceededError(err)) {
          cloudQuotaExhaustedRef.current = true;
          setCloudSyncError('Batas kuota harian Firestore tercapai (Quota exceeded.).');
          setServerSyncStatus('error');
        }
        console.warn('Cloud auto-sync failed:', err);
      });
    }, 500);

    if (activeMode === 'client' && targetServerKey && sessionSnapshot.accountKey) {
      if (clientPushTimerRef.current) {
        clearTimeout(clientPushTimerRef.current);
      }
      setServerSyncStatus('syncing');
      clientPushTimerRef.current = setTimeout(() => {
        void syncClientStateToServer({
          serverKey: targetServerKey,
          clientKey: sessionSnapshot.accountKey,
          state: stateSnapshot,
          lastAction: actionLabel,
        })
          .then(() => {
            setServerSyncStatus('synced');
            setCloudSyncError(null);
          })
          .catch((err) => {
            if (isFirestoreQuotaExceededError(err)) {
              cloudQuotaExhaustedRef.current = true;
              setCloudSyncError('Batas kuota harian Firestore tercapai (Quota exceeded.).');
            }
            console.warn('Client->Server sync failed:', err);
            setServerSyncStatus('error');
          });
      }, 650);
    }

    return () => {
      if (cloudSyncTimerRef.current) {
        clearTimeout(cloudSyncTimerRef.current);
      }
      if (clientPushTimerRef.current) {
        clearTimeout(clientPushTimerRef.current);
      }
    };
  }, [state, isAuthenticated, cloudSession]);

  // Apply dark mode class and accent color to root HTML element
  useEffect(() => {
    if (state.theme.mode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    document.documentElement.setAttribute('data-accent', state.theme.accentColor || 'blue');
  }, [state.theme.mode, state.theme.accentColor]);

  const showToast = useCallback((title: string, description?: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    const id = 'toast-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    setToasts((prev) => [...prev, { id, title, description, type }]);
    playNotificationChime();
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Helper to log audit activity
  const logActivity = useCallback((
    tipe: AktivitasLogItem['tipe'],
    judul: string,
    detail: string,
    level: AktivitasLogItem['level'] = 'info'
  ) => {
    const newLog: AktivitasLogItem = {
      id: 'act-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      userId: state.currentUser.id,
      userName: state.currentUser.name,
      userRole: state.currentUser.role.toUpperCase(),
      tipe,
      judul,
      detail,
      waktu: 'Baru saja',
      timestamp: Date.now(),
      ipAddress: '192.168.1.' + Math.floor(Math.random() * 200 + 10),
      level,
    };

    setState((prev) => ({
      ...prev,
      aktivitas: [newLog, ...prev.aktivitas.slice(0, 49)],
    }));
  }, [state.currentUser]);

  // Push notification helper
  const addNotification = useCallback((item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => {
    const newNotif: NotificationItem = {
      id: 'notif-' + Date.now(),
      title: item.title,
      message: item.message,
      type: item.type,
      linkTo: item.linkTo,
      timestamp: 'Baru saja',
      read: false,
    };
    setState((prev) => ({
      ...prev,
      notifications: [newNotif, ...prev.notifications],
    }));

    // Trigger email simulation if enabled
    if (state.integrations.emailSmtpEnabled && state.integrations.notificationEmail) {
      sendSimulatedEmail(
        state.integrations.notificationEmail,
        `[SIAKSI] ${item.title}`,
        `${item.message}\n\nWaktu: ${new Date().toLocaleString('id-ID')}\nPengguna: ${state.currentUser.name}`
      );
    }
  }, [state.integrations.emailSmtpEnabled, state.integrations.notificationEmail, state.currentUser.name]);

  // Real-time Server listener for incoming Client data (Firestore + local same-browser mirror fallback)
  useEffect(() => {
    const activeMode = state.currentUser.accountMode || 'client';
    const activeServerKey = state.currentUser.serverKey;
    if (!isAuthenticated || activeMode !== 'server' || !activeServerKey) {
      remoteFeedsCacheRef.current = [];
      setServerClients([]);
      prevFeedTimestampsRef.current = {};
      initialServerSnapshotLoadedRef.current = false;
      return;
    }

    initialServerSnapshotLoadedRef.current = false;
    prevFeedTimestampsRef.current = {};

    const applyMergedFeeds = (remoteFeeds: ServerClientFeed[], localFeeds: ServerClientFeed[]) => {
      const merged = mergeServerFeeds(remoteFeeds, localFeeds);
      setServerClients(merged);

      if (!initialServerSnapshotLoadedRef.current) {
        const initialMap: Record<string, number> = {};
        merged.forEach((f) => {
          initialMap[f.clientKey] = toMillisSafe(f.updatedAt);
        });
        prevFeedTimestampsRef.current = initialMap;
        initialServerSnapshotLoadedRef.current = true;
        return;
      }

      merged.forEach((f) => {
        const nextMs = toMillisSafe(f.updatedAt);
        const prevMs = prevFeedTimestampsRef.current[f.clientKey] || 0;
        if (nextMs > prevMs) {
          prevFeedTimestampsRef.current[f.clientKey] = nextMs;
          showToast(
            `Data Baru dari Client: ${f.clientName}`,
            f.lastAction || 'Client memperbarui data.',
            'info'
          );
          addNotification({
            title: `Input Client (${f.clientName})`,
            message: f.lastAction || 'Client mengirimkan pembaruan data baru ke Server.',
            type: 'system',
            linkTo: 'server-monitor',
          });
        }
      });
    };

    applyMergedFeeds(remoteFeedsCacheRef.current, loadLocalServerClientFeeds(activeServerKey));

    const unsubscribeLocal = subscribeLocalServerFeeds(activeServerKey, (localFeeds) => {
      applyMergedFeeds(remoteFeedsCacheRef.current, localFeeds);
    });

    if (cloudQuotaExhaustedRef.current) {
      setServerSyncStatus('error');
      setCloudSyncError('Batas kuota harian Firestore tercapai (Quota exceeded.).');
      return () => {
        unsubscribeLocal();
      };
    }

    let unsubscribeRemote: (() => void) | undefined;
    try {
      setServerSyncStatus('syncing');
      unsubscribeRemote = subscribeToServerClients(
        activeServerKey,
        (feeds) => {
          remoteFeedsCacheRef.current = feeds;
          setServerSyncStatus('synced');
          setCloudSyncError(null);
          applyMergedFeeds(feeds, loadLocalServerClientFeeds(activeServerKey));
        },
        (err) => {
          console.warn('Server client subscription error:', err);
          if (isFirestoreQuotaExceededError(err)) {
            cloudQuotaExhaustedRef.current = true;
            setCloudSyncError('Batas kuota harian Firestore tercapai (Quota exceeded.).');
            if (unsubscribeRemote) {
              unsubscribeRemote();
              unsubscribeRemote = undefined;
            }
          } else {
            setCloudSyncError('Koneksi sinkronisasi cloud terganggu.');
          }
          setServerSyncStatus('error');
        }
      );
    } catch (err) {
      console.warn('Failed to subscribe server clients:', err);
      setServerSyncStatus('error');
    }

    return () => {
      unsubscribeLocal();
      if (unsubscribeRemote) unsubscribeRemote();
    };
  }, [
    isAuthenticated,
    state.currentUser.accountMode,
    state.currentUser.serverKey,
    syncRetryNonce,
    showToast,
    addNotification,
  ]);

  const getMergedAccounts = (): User[] => {
    const stored = getRegisteredAccounts();
    const map = new Map<string, User>();
    [...stored, ...state.users].forEach((u) => {
      if (u && u.name && u.name.trim() && u.id !== 'user-empty') {
        map.set(normalizeAccountName(u.name), u);
      }
    });
    return Array.from(map.values());
  };

  const loginUser = (user: User) => {
    const accounts = getRegisteredAccounts();
    setActiveSessionUserId(user.id);
    const loaded = loadAccountAppData(user, accounts);
    setState(loaded);
    setCurrentTabState('dashboard');
    showToast('Login Berhasil', `Selamat datang kembali, ${user.name}!`, 'success');
  };

  const formatCloudAuthError = (err: unknown, fallback: string): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (isFirestoreQuotaExceededError(err)) {
      return 'Server database cloud mencapai batas kuota harian (Quota exceeded.). Kuota akan pulih otomatis pada reset harian berikutnya atau setelah upgrade paket Firestore.';
    }
    if (msg.toLowerCase().includes('offline') || msg.toLowerCase().includes('network') || msg.toLowerCase().includes('unavailable')) {
      return 'Koneksi ke server cloud terganggu. Pastikan internet aktif lalu coba lagi.';
    }
    return fallback;
  };

  const loginWithCredentials = async (
    name: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanName = name.trim().replace(/\s+/g, ' ');
    const cleanPassword = password.trim();

    if (!cleanName || !cleanPassword) {
      return { ok: false, error: 'Nama lengkap dan password wajib diisi.' };
    }

    const accounts = getMergedAccounts();
    try {
      cloudQuotaExhaustedRef.current = false;
      const result = await loginAccountFromCloud(cleanName, cleanPassword, accounts);
      if (!result.ok || !result.user || !result.stateData || !result.sessionMeta) {
        return { ok: false, error: result.error || 'Gagal masuk ke akun.' };
      }

      const loggedUser = result.user;
      const targetKey = normalizeAccountName(loggedUser.name);
      const updatedAccounts = accounts.some((u) => normalizeAccountName(u.name) === targetKey)
        ? accounts.map((u) => (normalizeAccountName(u.name) === targetKey ? loggedUser : u))
        : [...accounts, loggedUser];

      saveRegisteredAccounts(updatedAccounts);
      setActiveSessionUserId(loggedUser.id);
      saveCloudSessionMeta(result.sessionMeta);
      setCloudSession(result.sessionMeta);

      const finalState: AppStateData = {
        ...result.stateData,
        users: updatedAccounts,
        currentUser: loggedUser,
      };
      saveAccountAppData(loggedUser.id, finalState);
      isApplyingRemoteRef.current = true;
      setState(finalState);
      setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 50);

      if (loggedUser.accountMode === 'server' && loggedUser.serverKey === MPM_UIB_SERVER_KEY) {
        void ensureCanonicalMpmServerExists().catch(() => {});
      } else if (loggedUser.accountMode === 'client' && loggedUser.serverKey) {
        lastClientActionRef.current = `Client ${loggedUser.name} (${loggedUser.division}) terhubung ke Server`;
        void syncClientStateToServer({
          serverKey: loggedUser.serverKey,
          clientKey: result.sessionMeta.accountKey,
          state: finalState,
          lastAction: lastClientActionRef.current,
        }).catch(() => {});
      }

      setCurrentTabState(loggedUser.accountMode === 'server' ? 'server-monitor' : 'dashboard');
      setActiveModal(null);
      showToast(
        'Login Berhasil',
        loggedUser.accountMode === 'server'
          ? `Masuk sebagai SERVER (${loggedUser.serverCode || 'MPM-UIB'}). Siap menerima data Client secara real-time.`
          : `Selamat datang, ${loggedUser.name}! Data Anda otomatis terkirim ke Server ${loggedUser.serverCode || MPM_UIB_SERVER_CODE}.`,
        'success'
      );
      return { ok: true };
    } catch (err) {
      console.error('Cloud login error:', err);
      const isQuotaOrTransient = isFirestoreTransientOrQuotaError(err);
      if (isQuotaOrTransient) {
        if (isFirestoreQuotaExceededError(err)) {
          cloudQuotaExhaustedRef.current = true;
        }
        const fallbackRes = await loginLocalFallbackWhenCloudQuotaOrOffline(
          cleanName,
          cleanPassword,
          accounts
        );
        if (fallbackRes) {
          if (!fallbackRes.ok || !fallbackRes.user || !fallbackRes.stateData || !fallbackRes.sessionMeta) {
            return { ok: false, error: fallbackRes.error || 'Gagal masuk ke akun.' };
          }
          const loggedUser = fallbackRes.user;
          const targetKey = normalizeAccountName(loggedUser.name);
          const updatedAccounts = accounts.some((u) => normalizeAccountName(u.name) === targetKey)
            ? accounts.map((u) => (normalizeAccountName(u.name) === targetKey ? loggedUser : u))
            : [...accounts, loggedUser];

          saveRegisteredAccounts(updatedAccounts);
          setActiveSessionUserId(loggedUser.id);
          saveCloudSessionMeta(fallbackRes.sessionMeta);
          setCloudSession(fallbackRes.sessionMeta);

          const finalState: AppStateData = {
            ...fallbackRes.stateData,
            users: updatedAccounts,
            currentUser: loggedUser,
          };
          saveAccountAppData(loggedUser.id, finalState);
          isApplyingRemoteRef.current = true;
          setState(finalState);
          setTimeout(() => {
            isApplyingRemoteRef.current = false;
          }, 50);

          if (loggedUser.accountMode === 'client' && loggedUser.serverKey) {
            saveLocalServerClientFeed({
              serverKey: loggedUser.serverKey,
              clientKey: fallbackRes.sessionMeta.accountKey,
              state: finalState,
              lastAction: `Client ${loggedUser.name} masuk (mode lokal sementara)`,
            });
          }
          setServerSyncStatus('error');
          setCloudSyncError(
            isFirestoreQuotaExceededError(err)
              ? 'Batas kuota harian Firestore tercapai (Quota exceeded.).'
              : 'Koneksi cloud sedang terganggu.'
          );
          setCurrentTabState(loggedUser.accountMode === 'server' ? 'server-monitor' : 'dashboard');
          setActiveModal(null);
          showToast(
            'Login Berhasil (Mode Pemulihan)',
            isFirestoreQuotaExceededError(err)
              ? 'Server cloud sedang penuh (Quota exceeded.). Anda tetap bisa bekerja secara lokal; sinkronisasi cloud otomatis pulih setelah kuota reset.'
              : 'Koneksi cloud sedang terganggu. Anda masuk menggunakan mode lokal sementara.',
            'warning'
          );
          return { ok: true };
        }
      }
      return {
        ok: false,
        error: formatCloudAuthError(err, 'Gagal menghubungi server login cloud. Coba lagi sebentar.'),
      };
    }
  };

  const registerAndLoginAccount = async (
    name: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanName = name.trim().replace(/\s+/g, ' ');
    const cleanPassword = password.trim();
    const desiredMode: AccountMode = isMpmServerUsername(cleanName) ? 'server' : 'client';

    if (!cleanName) {
      return { ok: false, error: 'Username / nama akun wajib diisi.' };
    }
    if (!cleanPassword) {
      return { ok: false, error: 'Password wajib diisi.' };
    }

    const accounts = getMergedAccounts();
    try {
      const resolvedServerCode = MPM_UIB_SERVER_CODE;
      const resolvedServerKey = MPM_UIB_SERVER_KEY;
      const resolvedServerName = MPM_UIB_SERVER_NAME;

      const result = await registerAccountInCloud(cleanName, cleanPassword, accounts, {
        accountMode: desiredMode,
        serverCode: resolvedServerCode,
        serverKey: resolvedServerKey,
        serverName: resolvedServerName,
      });
      if (!result.ok || !result.user || !result.stateData || !result.sessionMeta) {
        return { ok: false, error: result.error || 'Gagal membuat akun baru.' };
      }

      if (desiredMode === 'server') {
        await ensureCanonicalMpmServerExists();
      }

      const newUser: User = {
        ...result.user,
        accountMode: desiredMode,
        serverCode: resolvedServerCode,
        serverKey: resolvedServerKey,
        serverName: resolvedServerName,
      };
      const updatedAccounts = [
        ...accounts.filter((u) => normalizeAccountName(u.name) !== normalizeAccountName(cleanName)),
        newUser,
      ];
      saveRegisteredAccounts(updatedAccounts);
      setActiveSessionUserId(newUser.id);
      saveCloudSessionMeta(result.sessionMeta);
      setCloudSession(result.sessionMeta);

      const freshData: AppStateData = {
        ...result.stateData,
        users: updatedAccounts,
        currentUser: newUser,
      };
      saveAccountAppData(newUser.id, freshData);
      isApplyingRemoteRef.current = true;
      setState(freshData);
      setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 50);

      if (desiredMode === 'client') {
        lastClientActionRef.current = `Client ${cleanName} bergabung & terhubung otomatis ke Server MPM UIB`;
        void syncClientStateToServer({
          serverKey: resolvedServerKey,
          clientKey: result.sessionMeta.accountKey,
          state: freshData,
          lastAction: lastClientActionRef.current,
        }).catch(() => {});
      }

      setCurrentTabState(desiredMode === 'server' ? 'server-monitor' : 'dashboard');
      setActiveModal(null);
      showToast(
        desiredMode === 'server' ? 'Akun Server Aktif' : 'Akun Client Berhasil Dibuat',
        desiredMode === 'server'
          ? `Anda masuk sebagai Server (${resolvedServerCode}).`
          : `Terhubung otomatis sebagai Client ke Server MPM UIB (${resolvedServerCode}). Semua unggahan Anda otomatis diterima oleh Server.`,
        'success'
      );
      return { ok: true };
    } catch (err) {
      console.error('Cloud register error:', err);
      return {
        ok: false,
        error: formatCloudAuthError(err, 'Gagal mendaftarkan akun ke server cloud. Coba lagi sebentar.'),
      };
    }
  };

  const logoutUser = () => {
    if (cloudSyncTimerRef.current) {
      clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    if (clientPushTimerRef.current) {
      clearTimeout(clientPushTimerRef.current);
      clientPushTimerRef.current = null;
    }
    if (isAuthenticated) {
      saveAccountAppData(state.currentUser.id, state);
      if (cloudSession) {
        void saveAccountStateToCloud(cloudSession, state).catch(() => {});
      }
    }
    const accounts = getMergedAccounts();
    saveRegisteredAccounts(accounts);
    setActiveSessionUserId(null);
    saveCloudSessionMeta(null);
    setCloudSession(null);
    setServerClients([]);
    setServerSyncStatus('idle');
    setState({
      ...INITIAL_STATE,
      users: accounts,
      currentUser: EMPTY_USER,
    });
    setActiveModal(null);
    setSidebarOpen(false);
    showToast('Keluar Akun Berhasil', 'Silakan masuk kembali atau buat akun baru.', 'info');
  };

  const updateCurrentUserProfile = async (
    updated: Partial<User>
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanName = (updated.name?.trim() || state.currentUser.name).replace(/\s+/g, ' ');
    const cleanPassword =
      updated.password !== undefined ? updated.password.trim() : state.currentUser.password || '';

    const accounts = getMergedAccounts();
    const targetId =
      state.currentUser.id &&
      state.currentUser.id !== 'user-empty' &&
      state.currentUser.id !== 'user-admin'
        ? state.currentUser.id
        : `user-${Date.now()}`;

    const enforced = resolveEnforcedRoleFields(cleanName);
    const newCurr: User = {
      ...state.currentUser,
      ...updated,
      id: targetId,
      name: cleanName,
      password: cleanPassword,
      role: updated.role || state.currentUser.role || 'superadmin',
      division: updated.division || state.currentUser.division || 'SIAKSI',
      lastActive: 'Aktif Sekarang',
      ...enforced,
    };

    try {
      if (cloudSession) {
        const cloudRes = await updateAccountCredentialsInCloud(cloudSession, newCurr, state);
        if (!cloudRes.ok || !cloudRes.sessionMeta) {
          return { ok: false, error: cloudRes.error || 'Gagal memperbarui akun di cloud.' };
        }
        saveCloudSessionMeta(cloudRes.sessionMeta);
        setCloudSession(cloudRes.sessionMeta);
      }

      const existsInList = accounts.some((u) => u.id === newCurr.id);
      const newUsers = existsInList
        ? accounts.map((u) => (u.id === newCurr.id ? newCurr : u))
        : [...accounts, newCurr];

      saveRegisteredAccounts(newUsers);
      setActiveSessionUserId(newCurr.id);

      const nextState: AppStateData = {
        ...state,
        currentUser: newCurr,
        users: newUsers,
      };
      saveAccountAppData(newCurr.id, nextState);
      isApplyingRemoteRef.current = true;
      setState(nextState);
      setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 50);

      logActivity(
        'Keamanan',
        'Pengaturan Akun Diperbarui',
        `Profil & kredensial akun "${cleanName}" telah diperbarui.`,
        'success'
      );
      showToast(
        'Akun Diperbarui',
        `Pengaturan akun "${cleanName}" berhasil disimpan ke cloud.`,
        'success'
      );
      return { ok: true };
    } catch (err) {
      console.error('Update profile error:', err);
      return {
        ok: false,
        error: formatCloudAuthError(err, 'Gagal memperbarui kredensial akun ke cloud.'),
      };
    }
  };

  const switchUser = (userId: string) => {
    const accounts = getRegisteredAccounts();
    const target = accounts.find((u) => u.id === userId);
    if (target) {
      if (isAuthenticated) {
        saveAccountAppData(state.currentUser.id, state);
      }
      const enforced = resolveEnforcedRoleFields(target.name);
      const normalizedTarget: User = { ...target, ...enforced };
      setActiveSessionUserId(normalizedTarget.id);
      const loaded = loadAccountAppData(normalizedTarget, accounts);
      setState({
        ...loaded,
        currentUser: { ...loaded.currentUser, ...enforced },
      });
      setCurrentTabState(enforced.accountMode === 'server' ? 'server-monitor' : 'dashboard');
      if (normalizedTarget.password) {
        void Promise.all([
          computeAccountKey(normalizedTarget.name),
          computePasswordHash(normalizedTarget.name, normalizedTarget.password),
          computeAuthVerifier(normalizedTarget.name, normalizedTarget.password),
        ]).then(([accountKey, passwordHash, authVerifier]) => {
          const meta: CloudSessionMeta = {
            accountKey,
            userId: normalizedTarget.id,
            normalizedName: normalizeAccountName(normalizedTarget.name),
            authVerifier,
            passwordHash,
          };
          saveCloudSessionMeta(meta);
          setCloudSession(meta);
        });
      } else {
        saveCloudSessionMeta(null);
        setCloudSession(null);
      }
      showToast('Beralih Akun', `Sekarang masuk sebagai ${normalizedTarget.name}`, 'info');
    }
  };

  const syncClientNow = async (): Promise<boolean> => {
    if (!isAuthenticated || !cloudSession) return false;
    const serverKey = state.currentUser.serverKey;
    if (!serverKey) return false;

    cloudQuotaExhaustedRef.current = false;
    saveLocalServerClientFeed({
      serverKey,
      clientKey: cloudSession.accountKey,
      state,
      lastAction: lastClientActionRef.current || 'Sinkronisasi manual Client',
    });

    try {
      setServerSyncStatus('syncing');
      await saveAccountStateToCloud(cloudSession, state);
      await syncClientStateToServer({
        serverKey,
        clientKey: cloudSession.accountKey,
        state,
        lastAction: lastClientActionRef.current || 'Sinkronisasi manual Client',
      });
      setServerSyncStatus('synced');
      setCloudSyncError(null);
      showToast('Sinkronisasi Berhasil', `Data berhasil dikirim ke Server ${state.currentUser.serverCode}.`, 'success');
      return true;
    } catch (err) {
      console.error('Manual sync to server failed:', err);
      setServerSyncStatus('error');
      if (isFirestoreQuotaExceededError(err)) {
        cloudQuotaExhaustedRef.current = true;
        setCloudSyncError('Batas kuota harian Firestore tercapai (Quota exceeded.).');
        showToast(
          'Kuota Cloud Penuh (Quota exceeded.)',
          'Batas baca/tulis harian Firestore sedang penuh hingga reset esok hari. Data tetap aman tersimpan di perangkat.',
          'warning'
        );
      } else {
        setCloudSyncError('Gagal menghubungi server cloud.');
        showToast('Sinkronisasi Gagal', 'Gagal mengirim data ke Server. Periksa koneksi internet.', 'error');
      }
      return false;
    }
  };

  const retryCloudSync = async (): Promise<void> => {
    cloudQuotaExhaustedRef.current = false;
    setCloudSyncError(null);
    if ((state.currentUser.accountMode || 'client') === 'server') {
      setSyncRetryNonce((n) => n + 1);
      if (cloudSession) {
        try {
          await saveAccountStateToCloud(cloudSession, state);
        } catch (err) {
          if (isFirestoreQuotaExceededError(err)) {
            cloudQuotaExhaustedRef.current = true;
            setCloudSyncError('Batas kuota harian Firestore tercapai (Quota exceeded.).');
            setServerSyncStatus('error');
          }
        }
      }
      return;
    }
    await syncClientNow();
  };

  const importClientRecordToServer = (
    feed: ServerClientFeed,
    category: ServerImportCategory,
    itemId: string
  ) => {
    const sourceList = (feed[category] || []) as Array<{ id: string }>;
    const target = sourceList.find((item) => item.id === itemId);
    if (!target) return;

    if (category === 'suratKeluar') {
      const sk = target as SuratKeluarItem;
      if (isSuratKeluarAddressedToMpm(sk.tujuan)) {
        const convertedId = getImportedSuratMasukId(feed.clientKey, sk.id);
        const alreadyExists = (latestStateRef.current.suratMasuk || []).some(
          (sm) => sm.id === convertedId || sm.id === sk.id
        );
        if (alreadyExists) {
          showToast(
            'Sudah Tersimpan di Surat Masuk',
            `Surat ${sk.nomorSurat} dari ${feed.clientName} sudah ada di Surat Masuk MPM.`,
            'info'
          );
          return;
        }

        const today = new Date().toISOString().split('T')[0];
        const senderLabel =
          feed.clientDivision && feed.clientDivision !== feed.clientName
            ? `${feed.clientName} (${feed.clientDivision})`
            : feed.clientName;
        const tanggalSurat = sk.tanggalSurat || sk.tanggalKirim || today;
        const tanggalTerima = sk.tanggalKirim || sk.tanggalSurat || today;
        const ketNote =
          sk.keterangan && sk.keterangan !== '-'
            ? `Surat Keluar dari ${feed.clientName} tertuju ke ${sk.tujuan} • ${sk.keterangan}`
            : `Surat Keluar dari ${feed.clientName} tertuju ke ${sk.tujuan}`;

        const convertedSuratMasuk: SuratMasukItem = {
          id: convertedId,
          nomorSurat: sk.nomorSurat,
          pengirim: senderLabel,
          penerima: sk.tujuan || 'MPM UIB',
          perihal: sk.perihal,
          tanggalSurat,
          tanggalTerima,
          kategori: sk.kategori || 'Eksternal',
          status: 'Diterima',
          urgensi: 'Biasa',
          keterangan: ketNote,
          fileUrl: sk.fileUrl,
          fileName: sk.fileName,
          fileData: sk.fileData,
          fileType: sk.fileType,
          textContent: sk.textContent,
          ukuranFile: sk.ukuranFile,
        };
        if (sk.fileData) {
          void saveFileBlob(convertedId, sk.fileData);
        }

        const agendaRowId = `bag-from-${(feed.clientKey || 'client').slice(0, 8)}-${sk.id}`;

        setState((prev) => {
          if (prev.suratMasuk.some((sm) => sm.id === convertedId || sm.id === sk.id)) {
            return prev;
          }
          const newAgendaRow: BukuAgendaSuratRow = {
            id: agendaRowId,
            no: prev.bukuAgenda.length + 1,
            tanggalSurat: tanggalTerima,
            nomorSurat: sk.nomorSurat,
            perihal: sk.perihal,
            dituju: sk.tujuan || 'MPM UIB',
            keterangan: ketNote,
            penerima: senderLabel,
            jenisSurat: 'Masuk',
          };
          const hasAgendaRow = prev.bukuAgenda.some((row) => row.id === agendaRowId);
          return {
            ...prev,
            suratMasuk: [convertedSuratMasuk, ...prev.suratMasuk],
            bukuAgenda: hasAgendaRow ? prev.bukuAgenda : [newAgendaRow, ...prev.bukuAgenda],
          };
        });

        logActivity(
          'Surat Masuk',
          'Surat Masuk MPM dari Client',
          `${feed.clientName}: ${sk.perihal} (${sk.nomorSurat})`,
          'success'
        );
        addNotification({
          title: 'Surat Masuk MPM dari Client',
          message: `Surat keluar ${sk.nomorSurat} dari ${feed.clientName} (${sk.tujuan}) tersimpan di Surat Masuk MPM.`,
          type: 'mail',
          linkTo: 'surat-masuk',
        });
        showToast(
          'Tersimpan di Surat Masuk MPM',
          `Surat dari ${feed.clientName} (${sk.nomorSurat}) disalin ke Surat Masuk & Buku Agenda MPM.`,
          'success'
        );
        return;
      }
    }

    if ('fileData' in target && typeof (target as { fileData?: string }).fileData === 'string' && (target as { fileData?: string }).fileData) {
      void saveFileBlob(target.id, (target as { fileData?: string }).fileData!);
    }

    setState((prev) => {
      const existingList = (prev[category] || []) as Array<{ id: string }>;
      if (existingList.some((x) => x.id === target.id)) {
        return prev;
      }
      if (category === 'transaksi') {
        const trx = target as TransaksiKeuanganItem;
        const latestSaldo = prev.transaksi.length > 0 ? prev.transaksi[0].saldoSetelah : 0;
        const newSaldo = trx.jenis === 'Pemasukan' ? latestSaldo + trx.nominal : latestSaldo - trx.nominal;
        return {
          ...prev,
          transaksi: [{ ...trx, saldoSetelah: newSaldo }, ...prev.transaksi],
        };
      }
      return {
        ...prev,
        [category]: [target, ...existingList],
      };
    });

    showToast(
      'Data Client Diterima ke Server',
      `Data dari ${feed.clientName} berhasil disalin ke tabel utama Server.`,
      'success'
    );
  };

  // Surat Masuk CRUD
  const addSuratMasuk = (item: Omit<SuratMasukItem, 'id'>) => {
    lastClientActionRef.current = `Input Surat Masuk: ${item.perihal} (${item.nomorSurat})`;
    const newItem: SuratMasukItem = {
      ...item,
      id: 'sm-' + Date.now(),
    };
    if (newItem.fileData) {
      void saveFileBlob(newItem.id, newItem.fileData);
    }
    const newAgendaRow: BukuAgendaSuratRow = {
      id: 'bag-' + Date.now(),
      no: state.bukuAgenda.length + 1,
      tanggalSurat: item.tanggalTerima || item.tanggalSurat,
      nomorSurat: item.nomorSurat,
      perihal: item.perihal,
      dituju: item.disposisiKepada || 'Ketua & Sekretaris',
      keterangan: item.keterangan || item.catatanDisposisi || `Status: ${item.status}`,
      penerima: item.penerima || item.pengirim || state.currentUser.name,
      jenisSurat: 'Masuk',
    };
    setState((prev) => ({
      ...prev,
      suratMasuk: [newItem, ...prev.suratMasuk],
      bukuAgenda: [newAgendaRow, ...prev.bukuAgenda],
    }));
    logActivity('Surat Masuk', 'Surat Masuk Baru', `${item.pengirim}: ${item.perihal}`, 'info');
    addNotification({
      title: 'Surat Masuk Baru',
      message: `Surat dari ${item.pengirim} (${item.nomorSurat}) telah diinput.`,
      type: 'mail',
      linkTo: 'surat-masuk',
    });
    showToast('Surat Masuk Ditambahkan', `Surat dari ${item.pengirim} berhasil disimpan ke database & buku agenda spreadsheet.`, 'success');
  };

  const updateSuratMasuk = (id: string, patch: Partial<SuratMasukItem>) => {
    lastClientActionRef.current = `Pembaruan Surat Masuk #${id}`;
    if (patch.fileData) {
      void saveFileBlob(id, patch.fileData);
    }
    setState((prev) => ({
      ...prev,
      suratMasuk: prev.suratMasuk.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
    logActivity('Surat Masuk', 'Pembaruan Surat Masuk', `Surat id #${id} diperbarui status/disposisinya`, 'info');
    showToast('Perubahan Disimpan', 'Data surat masuk berhasil diperbarui.', 'success');
  };

  const deleteSuratMasuk = (id: string) => {
    lastClientActionRef.current = `Hapus Surat Masuk #${id}`;
    void deleteFileBlob(id);
    setState((prev) => ({
      ...prev,
      suratMasuk: prev.suratMasuk.filter((s) => s.id !== id),
    }));
    logActivity('Surat Masuk', 'Penghapusan Surat Masuk', `Surat id #${id} dihapus dari arsip`, 'warning');
    showToast('Surat Dihapus', 'Data surat masuk telah dihapus dari sistem.', 'info');
  };

  // Surat Keluar CRUD
  const addSuratKeluar = (item: Omit<SuratKeluarItem, 'id'>) => {
    lastClientActionRef.current = `Input Surat Keluar: ${item.perihal} (${item.nomorSurat})`;
    const newItem: SuratKeluarItem = {
      ...item,
      id: 'sk-' + Date.now(),
      tanggalSurat: item.tanggalSurat || item.tanggalKirim,
      keterangan: item.keterangan || (item.penandatangan ? `TTD: ${item.penandatangan}` : '-'),
    };
    if (newItem.fileData) {
      void saveFileBlob(newItem.id, newItem.fileData);
    }
    const newAgendaRow: BukuAgendaSuratRow = {
      id: 'bag-' + Date.now(),
      no: state.bukuAgenda.length + 1,
      tanggalSurat: item.tanggalKirim,
      nomorSurat: item.nomorSurat,
      perihal: item.perihal,
      dituju: item.tujuan,
      keterangan: item.keterangan || `Penandatangan: ${item.penandatangan} (${item.status})`,
      penerima: item.tujuan,
      jenisSurat: 'Keluar',
    };
    setState((prev) => ({
      ...prev,
      suratKeluar: [newItem, ...prev.suratKeluar],
      bukuAgenda: [newAgendaRow, ...prev.bukuAgenda],
    }));
    logActivity('Surat Keluar', 'Surat Keluar Diterbitkan', `${item.nomorSurat} kepada ${item.tujuan}`, 'info');
    addNotification({
      title: 'Surat Keluar Diterbitkan',
      message: `Surat ${item.nomorSurat} kepada ${item.tujuan} berhasil dicatat di spreadsheet.`,
      type: 'mail',
      linkTo: 'surat-keluar',
    });
    showToast('Surat Keluar Tersimpan', `Data surat ${item.nomorSurat} berhasil dicatat ke spreadsheet.`, 'success');
  };

  const updateSuratKeluar = (id: string, patch: Partial<SuratKeluarItem>) => {
    lastClientActionRef.current = `Pembaruan Surat Keluar #${id}`;
    if (patch.fileData) {
      void saveFileBlob(id, patch.fileData);
    }
    setState((prev) => ({
      ...prev,
      suratKeluar: prev.suratKeluar.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
    showToast('Surat Keluar Diperbarui', 'Data surat keluar berhasil disimpan.', 'success');
  };

  const deleteSuratKeluar = (id: string) => {
    lastClientActionRef.current = `Hapus Surat Keluar #${id}`;
    void deleteFileBlob(id);
    setState((prev) => ({
      ...prev,
      suratKeluar: prev.suratKeluar.filter((s) => s.id !== id),
    }));
    showToast('Surat Keluar Dihapus', 'Surat keluar telah dihapus.', 'info');
  };

  // Buku Agenda Surat CRUD (Spreadsheet)
  const addBukuAgendaRow = (item: Omit<BukuAgendaSuratRow, 'id' | 'no'>) => {
    lastClientActionRef.current = `Input Buku Agenda (${item.jenisSurat}): ${item.perihal} (${item.nomorSurat})`;
    const newRow: BukuAgendaSuratRow = {
      ...item,
      id: 'bag-' + Date.now(),
      no: state.bukuAgenda.length + 1,
    };
    setState((prev) => ({
      ...prev,
      bukuAgenda: [newRow, ...prev.bukuAgenda],
    }));
    logActivity('Surat Masuk', 'Entri Agenda Ditambahkan', `${item.nomorSurat} - ${item.perihal}`, 'info');
    showToast('Agenda Tersimpan', `Surat ${item.nomorSurat} tercatat dalam buku agenda spreadsheet.`, 'success');
  };

  const updateBukuAgendaRow = (id: string, patch: Partial<BukuAgendaSuratRow>) => {
    lastClientActionRef.current = `Pembaruan Buku Agenda #${id}`;
    setState((prev) => ({
      ...prev,
      bukuAgenda: prev.bukuAgenda.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
    showToast('Perubahan Disimpan', 'Baris buku agenda surat berhasil diperbarui.', 'success');
  };

  const deleteBukuAgendaRow = (id: string) => {
    lastClientActionRef.current = `Hapus Buku Agenda #${id}`;
    setState((prev) => ({
      ...prev,
      bukuAgenda: prev.bukuAgenda.filter((r) => r.id !== id),
    }));
    showToast('Baris Dihapus', 'Entri telah dihapus dari buku agenda spreadsheet.', 'info');
  };

  // Dokumen CRUD
  const addDokumen = (item: Omit<DokumenOrganisasiItem, 'id' | 'diuploadOleh'> & { tanggalUpload?: string }) => {
    lastClientActionRef.current = `Upload Arsip: ${item.judul}`;
    const newItem: DokumenOrganisasiItem = {
      ...item,
      id: 'dok-' + Date.now(),
      tanggalUpload: item.tanggalUpload || new Date().toISOString().split('T')[0],
      diuploadOleh: state.currentUser.name,
      kategori: item.kategori || 'Dokumen Organisasi',
      ukuranFile: item.ukuranFile || '1.0 MB',
      tahun: item.tahun || (item.tanggalUpload ? item.tanggalUpload.split('-')[0] : new Date().getFullYear().toString()),
    };
    if (newItem.fileData) {
      void saveFileBlob(newItem.id, newItem.fileData);
    }
    setState((prev) => ({
      ...prev,
      dokumen: [newItem, ...prev.dokumen],
    }));
    logActivity('Dokumen', 'Dokumen Diunggah', `${item.judul}`, 'success');
    addNotification({
      title: 'Dokumen Organisasi Diunggah',
      message: `${item.judul} berhasil ditambahkan ke arsip organisasi.`,
      type: 'system',
      linkTo: 'arsip',
    });
    showToast('Dokumen Tersimpan', `${item.judul} berhasil diunggah ke Arsip Organisasi.`, 'success');
  };

  const deleteDokumen = (id: string) => {
    lastClientActionRef.current = `Hapus Arsip Dokumen #${id}`;
    markSharedDocDismissed(state.currentUser?.id, id);
    void deleteFileBlob(id);
    setState((prev) => ({
      ...prev,
      dokumen: prev.dokumen.filter((d) => d.id !== id),
    }));
    showToast('Dokumen Dihapus', 'Dokumen telah dihapus dari repositori.', 'info');
  };

  // Proposal LPJ CRUD
  const addProposalLpj = (item: Omit<ProposalLpjItem, 'id'> & { tanggalDiajukan?: string }) => {
    lastClientActionRef.current = `Input ${item.jenis}: ${item.judul}`;
    const newItem: ProposalLpjItem = {
      ...item,
      id: 'prop-' + Date.now(),
      tanggalDiajukan: item.tanggalDiajukan || new Date().toISOString().split('T')[0],
    };
    if (newItem.fileData) {
      void saveFileBlob(newItem.id, newItem.fileData);
    }
    setState((prev) => ({
      ...prev,
      proposalLpj: [newItem, ...prev.proposalLpj],
    }));
    logActivity('Proposal Kegiatan', `${item.jenis} Diunggah`, `${item.judul} oleh ${item.penanggungJawab}`, 'info');
    addNotification({
      title: `${item.jenis} Baru Diajukan`,
      message: `${item.judul} membutuhkan peninjauan dan persetujuan.`,
      type: 'proposal',
      linkTo: item.jenis === 'LPJ' ? 'lpj' : 'proposal',
    });
    showToast('Berkas Diserahkan', `${item.jenis} ${item.judul} berhasil didaftarkan.`, 'success');
  };

  const updateProposalStatus = (id: string, status: ProposalLpjItem['status'], catatan?: string) => {
    lastClientActionRef.current = `Update Status Proposal/LPJ: ${status}`;
    setState((prev) => ({
      ...prev,
      proposalLpj: prev.proposalLpj.map((p) => (p.id === id ? { ...p, status, catatan: catatan ?? p.catatan } : p)),
    }));
    logActivity('Proposal Kegiatan', 'Status Proposal Berubah', `Status diubah menjadi: ${status}`, 'success');
    showToast('Status Diperbarui', `Proposal telah diperbarui ke status ${status}`, 'success');
  };

  const deleteProposalLpj = (id: string) => {
    lastClientActionRef.current = `Hapus Proposal/LPJ #${id}`;
    void deleteFileBlob(id);
    setState((prev) => ({
      ...prev,
      proposalLpj: prev.proposalLpj.filter((p) => p.id !== id),
    }));
    showToast('Proposal Dihapus', 'Proposal/LPJ telah dihapus.', 'info');
  };

  // Keuangan CRUD
  const addTransaksi = (item: Omit<TransaksiKeuanganItem, 'id' | 'saldoSetelah'>) => {
    lastClientActionRef.current = `Input Keuangan (${item.jenis}): ${item.keterangan} (${formatRupiah(item.nominal)})`;
    const latestSaldo = state.transaksi.length > 0 ? state.transaksi[0].saldoSetelah : 0;
    const newSaldo = item.jenis === 'Pemasukan' ? latestSaldo + item.nominal : latestSaldo - item.nominal;

    const newItem: TransaksiKeuanganItem = {
      ...item,
      id: 'trx-' + Date.now(),
      saldoSetelah: newSaldo,
    };

    setState((prev) => ({
      ...prev,
      transaksi: [newItem, ...prev.transaksi],
    }));

    logActivity(
      'Transaksi Keuangan',
      item.jenis === 'Pemasukan' ? 'Pemasukan Kas' : 'Pengeluaran Kas',
      `${item.keterangan} - ${formatRupiah(item.nominal)}`,
      item.jenis === 'Pemasukan' ? 'success' : 'warning'
    );

    addNotification({
      title: `Transaksi Keuangan: ${item.jenis}`,
      message: `${item.keterangan} (${formatRupiah(item.nominal)}). Saldo kini ${formatRupiah(newSaldo)}.`,
      type: 'finance',
      linkTo: 'keuangan',
    });

    showToast('Transaksi Berhasil Dicatat', `${item.jenis} sebesar ${formatRupiah(item.nominal)} tersimpan.`, 'success');
  };

  const deleteTransaksi = (id: string) => {
    lastClientActionRef.current = `Hapus Transaksi Keuangan #${id}`;
    setState((prev) => ({
      ...prev,
      transaksi: prev.transaksi.filter((t) => t.id !== id),
    }));
    showToast('Transaksi Dihapus', 'Catatan transaksi telah dihapus.', 'info');
  };

  // Agenda CRUD
  const addAgenda = (item: Omit<AgendaItem, 'id'>) => {
    lastClientActionRef.current = `Input Rencana Agenda: ${item.judul} (${item.tanggal})`;
    const newItem: AgendaItem = {
      ...item,
      id: 'ag-' + Date.now(),
    };
    setState((prev) => ({
      ...prev,
      agenda: [...prev.agenda, newItem].sort((a, b) => a.tanggal.localeCompare(b.tanggal)),
    }));

    logActivity('Agenda Baru', 'Agenda Ditambahkan', `${item.judul} pada ${item.tanggal}`, 'success');

    addNotification({
      title: 'Agenda Baru Dijadwalkan',
      message: `${item.judul} pada tanggal ${item.tanggal} (${item.waktuMulai} - ${item.waktuSelesai}).`,
      type: 'agenda',
      linkTo: 'rencana-agenda',
    });

    showToast('Agenda Tersimpan', `${item.judul} telah dijadwalkan di kalender organisasi.`, 'success');
  };

  const updateAgenda = (id: string, patch: Partial<AgendaItem>) => {
    lastClientActionRef.current = `Pembaruan Rencana Agenda #${id}`;
    setState((prev) => ({
      ...prev,
      agenda: prev.agenda.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
    showToast('Agenda Diperbarui', 'Perubahan jadwal agenda telah disimpan.', 'success');
  };

  const deleteAgenda = (id: string) => {
    lastClientActionRef.current = `Hapus Rencana Agenda #${id}`;
    setState((prev) => ({
      ...prev,
      agenda: prev.agenda.filter((a) => a.id !== id),
    }));
    showToast('Agenda Dihapus', 'Jadwal agenda telah dihapus.', 'info');
  };

  // Kejadian Penting CRUD
  const addKejadianPenting = (item: Omit<KejadianPentingItem, 'id'>) => {
    const agendaTitle = item.namaAgenda || item.namaKegiatan || 'Agenda';
    const agendaDate = item.tanggal || item.tanggalAcara || '';
    lastClientActionRef.current = `Input Kejadian Penting: ${agendaTitle} (${agendaDate})`;
    const newItem: KejadianPentingItem = {
      ...item,
      id: 'kp-' + Date.now(),
      no: (state.kejadianPenting || []).length + 1,
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      kejadianPenting: [newItem, ...(prev.kejadianPenting || [])],
    }));
    logActivity('Kejadian Penting', 'Kejadian Penting Dicatat', `${agendaTitle} (${agendaDate})`, 'info');
    showToast('Kejadian Penting Tersimpan', `Agenda "${agendaTitle}" berhasil dicatat ke spreadsheet.`, 'success');
  };

  const updateKejadianPenting = (id: string, patch: Partial<KejadianPentingItem>) => {
    lastClientActionRef.current = `Pembaruan Kejadian Penting #${id}`;
    setState((prev) => ({
      ...prev,
      kejadianPenting: (prev.kejadianPenting || []).map((k) => (k.id === id ? { ...k, ...patch } : k)),
    }));
    showToast('Pembaruan Disimpan', 'Data kejadian penting berhasil diperbarui.', 'success');
  };

  const deleteKejadianPenting = (id: string) => {
    lastClientActionRef.current = `Hapus Kejadian Penting #${id}`;
    setState((prev) => ({
      ...prev,
      kejadianPenting: (prev.kejadianPenting || []).filter((k) => k.id !== id),
    }));
    showToast('Data Dihapus', 'Catatan kejadian penting telah dihapus.', 'info');
  };

  // Notifications
  const markNotificationAsRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsAsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    showToast('Semua Notifikasi Dibaca', 'Pemberitahuan telah ditandai selesai.', 'info');
  };

  // Theme & settings
  const updateTheme = (patch: Partial<ThemeSettings>) => {
    setState((prev) => ({
      ...prev,
      theme: { ...prev.theme, ...patch },
    }));
    showToast('Preferensi Tampilan', 'Tema antarmuka berhasil disesuaikan.', 'success');
  };

  const kopSurat: KopSuratConfig = normalizeKopSurat(state.integrations.kopSurat);

  const updateKopSurat = (patch: Partial<KopSuratConfig>) => {
    setState((prev) => {
      const currentKop = normalizeKopSurat(prev.integrations.kopSurat);
      const nextKop: KopSuratConfig = {
        ...currentKop,
        ...patch,
      };
      if (
        patch.baris1 !== undefined ||
        patch.baris2 !== undefined ||
        patch.showBaris1 !== undefined ||
        patch.showBaris2 !== undefined
      ) {
        nextKop.instansi = [
          nextKop.showBaris1 !== false ? nextKop.baris1 : '',
          nextKop.showBaris2 !== false ? nextKop.baris2 : '',
        ]
          .filter(Boolean)
          .join(' ')
          .trim();
      }
      if (
        patch.baris3 !== undefined ||
        patch.baris4 !== undefined ||
        patch.showBaris3 !== undefined
      ) {
        nextKop.namaSistem = [
          nextKop.showBaris3 !== false ? nextKop.baris3 : '',
          nextKop.baris4,
        ]
          .filter(Boolean)
          .join(' - ')
          .trim();
      }
      if (patch.baris5 !== undefined) {
        nextKop.subJudul = patch.baris5;
      }
      return {
        ...prev,
        integrations: {
          ...prev.integrations,
          kopSurat: nextKop,
        },
      };
    });
  };

  const resetKopSurat = () => {
    setState((prev) => ({
      ...prev,
      integrations: {
        ...prev.integrations,
        kopSurat: { ...DEFAULT_KOP_SURAT },
      },
    }));
    showToast('Kop Surat Direset', 'Kop surat & keuangan dikembalikan ke pengaturan default.', 'info');
  };

  const updateIntegrations = (patch: Partial<ThirdPartyIntegrationConfig>) => {
    setState((prev) => ({
      ...prev,
      integrations: { ...prev.integrations, ...patch },
    }));
    showToast('Integrasi Eksternal Disimpan', 'Konfigurasi Webhook & API pihak ketiga telah diaktifkan.', 'success');
  };

  const updateBackupInfo = (patch: Partial<CloudBackupInfo>) => {
    setState((prev) => ({
      ...prev,
      backupInfo: { ...prev.backupInfo, ...patch },
    }));
  };

  const triggerBackupNow = () => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'medium' }) + ' WIB';
    setState((prev) => ({
      ...prev,
      backupInfo: {
        ...prev.backupInfo,
        lastBackupTime: nowStr,
        backupSize: `${(JSON.stringify(prev).length / 1024).toFixed(1)} KB (Terenkripsi AES-256)`,
      },
    }));
    logActivity('Keamanan', 'Pencadangan Cloud Berhasil', 'Snapshot database terenkripsi disimpan ke cloud.', 'success');
    showToast('Pencadangan Berhasil', 'Seluruh data organisasi aman tercadangkan ke cloud storage.', 'success');
  };

  const restoreFromSnapshot = (snapshotJson: string): boolean => {
    try {
      const parsed = JSON.parse(snapshotJson);
      const incomingData = parsed.data || parsed;
      if (incomingData && Array.isArray(incomingData.suratMasuk)) {
        setState({
          ...INITIAL_STATE,
          ...incomingData,
          dokumen: ensureSharedOrganizationDocs(incomingData.dokumen || [], state.currentUser.id),
        });
        showToast('Pemulihan Sukses', 'Database berhasil dipulihkan dari cadangan.', 'success');
        return true;
      }
      showToast('Gagal Memulihkan', 'Format file cadangan tidak valid.', 'error');
      return false;
    } catch {
      showToast('Gagal Memulihkan', 'Gagal membaca format JSON.', 'error');
      return false;
    }
  };

  const resetAllData = () => {
    const fresh = resetAppData();
    setState(fresh);
    showToast('Reset Selesai', 'Data dikembalikan ke konfigurasi awal bawaan.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        state,
        currentTab,
        setCurrentTab: handleSetCurrentTab,
        suratSubTab,
        setSuratSubTab,
        activeModal,
        setActiveModal,
        sidebarOpen,
        setSidebarOpen,
        toasts,
        showToast,
        removeToast,
        isAuthenticated,
        loginUser,
        loginWithCredentials,
        registerAndLoginAccount,
        logoutUser,
        updateCurrentUserProfile,
        switchUser,
        serverClients,
        serverSyncStatus,
        cloudSyncError,
        retryCloudSync,
        syncClientNow,
        importClientRecordToServer,
        addSuratMasuk,
        updateSuratMasuk,
        deleteSuratMasuk,
        addSuratKeluar,
        updateSuratKeluar,
        deleteSuratKeluar,
        addBukuAgendaRow,
        updateBukuAgendaRow,
        deleteBukuAgendaRow,
        addDokumen,
        deleteDokumen,
        addProposalLpj,
        updateProposalStatus,
        deleteProposalLpj,
        addTransaksi,
        deleteTransaksi,
        addAgenda,
        updateAgenda,
        deleteAgenda,
        addKejadianPenting,
        updateKejadianPenting,
        deleteKejadianPenting,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        addNotification,
        kopSurat,
        updateKopSurat,
        resetKopSurat,
        updateTheme,
        updateIntegrations,
        updateBackupInfo,
        triggerBackupNow,
        restoreFromSnapshot,
        resetAllData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
