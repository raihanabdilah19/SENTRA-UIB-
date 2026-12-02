import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { db, handleFirestoreError, OperationType } from './firebase';
import { AppStateData } from './storage';
import { sha256Hex } from './cloudAccounts';
import { ServerClientFeed } from '../types';
import {
  MPM_UIB_OWNER_ACCOUNT_KEY,
  MPM_UIB_SERVER_CODE,
  MPM_UIB_SERVER_KEY,
  MPM_UIB_SERVER_NAME,
} from './ormawaDirectory';
import { ensureSharedOrganizationDocs } from './sharedDocuments';

const MAX_FEED_BYTES = 750_000;
const LOCAL_SERVER_FEEDS_KEY = 'siaksi_local_server_feeds_v1';
const LOCAL_FEED_CHANNEL = 'siaksi_server_feeds_channel_v1';

let canonicalServerVerified = false;
const knownExistingFeedKeys = new Set<string>();

export const normalizeServerCode = (code: string): string =>
  code
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toUpperCase();

export const computeServerKey = async (serverCode: string): Promise<string> =>
  sha256Hex(`siaksi_server_v1:${normalizeServerCode(serverCode)}`);

export const generateReadableServerCode = (ownerName: string): string => {
  const prefix = ownerName
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || 'UIB';
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `SRV-${prefix}-${suffix}`;
};

const stripUndefinedDeep = <T>(val: T): T => {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (val !== null && typeof val === 'object') {
    const cleanObj: Record<string, unknown> = {};
    Object.entries(val as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        cleanObj[k] = stripUndefinedDeep(v);
      }
    });
    return cleanObj as T;
  }
  return val;
};

export interface ServerActivationResult {
  ok: boolean;
  serverKey?: string;
  serverCode?: string;
  serverName?: string;
  error?: string;
}

export const ensureCanonicalMpmServerExists = async (): Promise<void> => {
  if (canonicalServerVerified) return;
  const docPath = `servers/${MPM_UIB_SERVER_KEY}`;
  try {
    const serverRef = doc(db, 'servers', MPM_UIB_SERVER_KEY);
    const snap = await getDoc(serverRef);
    if (snap.exists()) {
      canonicalServerVerified = true;
      return;
    }
    await setDoc(serverRef, {
      serverKey: MPM_UIB_SERVER_KEY,
      serverCode: MPM_UIB_SERVER_CODE,
      serverName: MPM_UIB_SERVER_NAME,
      ownerAccountKey: MPM_UIB_OWNER_ACCOUNT_KEY,
      ownerName: 'Majelis Permusyawaratan Mahasiswa',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    canonicalServerVerified = true;
  } catch (error) {
    const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
    if (msg.includes('quota') || msg.includes('resource-exhausted')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
};

export const activateServerHub = async (params: {
  serverCode: string;
  serverName?: string;
  ownerAccountKey: string;
  ownerName: string;
}): Promise<ServerActivationResult> => {
  const cleanCode = normalizeServerCode(params.serverCode);
  if (cleanCode.length < 2 || cleanCode.length > 64) {
    return {
      ok: false,
      error: 'Kode Server minimal 2 karakter (huruf/angka/tanda hubung).',
    };
  }

  const serverKey = await computeServerKey(cleanCode);
  const cleanServerName = (
    params.serverName?.trim() || `Server Pusat ${params.ownerName.trim()}`
  ).slice(0, 160);
  const cleanOwnerName = (params.ownerName.trim() || 'Admin Server').slice(0, 160);
  const docPath = `servers/${serverKey}`;

  try {
    const serverRef = doc(db, 'servers', serverKey);
    const existingSnap = await getDoc(serverRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Record<string, unknown>;
      if (existingData.ownerAccountKey !== params.ownerAccountKey) {
        return {
          ok: false,
          error: `Kode Server "${cleanCode}" sudah dipakai akun Server lain. Silakan pilih kode lain.`,
        };
      }
      await updateDoc(serverRef, {
        serverName: cleanServerName,
        ownerName: cleanOwnerName,
        updatedAt: serverTimestamp(),
      });
      return {
        ok: true,
        serverKey,
        serverCode: String(existingData.serverCode || cleanCode),
        serverName: cleanServerName,
      };
    }

    await setDoc(serverRef, {
      serverKey,
      serverCode: cleanCode,
      serverName: cleanServerName,
      ownerAccountKey: params.ownerAccountKey,
      ownerName: cleanOwnerName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      serverKey,
      serverCode: cleanCode,
      serverName: cleanServerName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
};

export interface ServerLookupResult {
  ok: boolean;
  serverKey?: string;
  serverCode?: string;
  serverName?: string;
  ownerName?: string;
  error?: string;
}

export const verifyAndJoinServer = async (
  serverCode: string
): Promise<ServerLookupResult> => {
  const cleanCode = normalizeServerCode(serverCode);
  if (cleanCode.length < 2) {
    return { ok: false, error: 'Masukkan Kode Server yang valid (minimal 2 karakter).' };
  }

  const serverKey = await computeServerKey(cleanCode);
  const docPath = `servers/${serverKey}`;

  try {
    const snap = await getDoc(doc(db, 'servers', serverKey));
    if (!snap.exists()) {
      return {
        ok: false,
        error: `Kode Server "${cleanCode}" tidak ditemukan. Pastikan akun Server sudah diaktifkan.`,
      };
    }
    const data = snap.data() as Record<string, unknown>;
    return {
      ok: true,
      serverKey,
      serverCode: String(data.serverCode || cleanCode),
      serverName: String(data.serverName || `Server ${cleanCode}`),
      ownerName: String(data.ownerName || 'Admin Server'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
};

export const buildClientFeedPayload = (params: {
  serverKey: string;
  clientKey: string;
  state: AppStateData;
  lastAction?: string;
}): Omit<ServerClientFeed, 'createdAt' | 'updatedAt'> => {
  const { serverKey, clientKey, state, lastAction } = params;

  const proposalList = state.proposalLpj || [];
  const mergedDokumen = ensureSharedOrganizationDocs(state.dokumen || []);
  const basePayload = stripUndefinedDeep({
    serverKey,
    clientKey,
    clientName: (state.currentUser.name || 'Client').trim().slice(0, 160),
    clientDivision: (state.currentUser.division || 'SIAKSI').trim().slice(0, 120),
    lastAction: (lastAction || 'Sinkronisasi data Client').trim().slice(0, 240),
    counts: {
      suratMasuk: (state.suratMasuk || []).length,
      suratKeluar: (state.suratKeluar || []).length,
      dokumen: mergedDokumen.length,
      proposal: proposalList.filter((p) => p.jenis === 'Proposal').length,
      lpj: proposalList.filter((p) => p.jenis === 'LPJ').length,
      transaksi: (state.transaksi || []).length,
      agenda: (state.agenda || []).length,
      kejadianPenting: (state.kejadianPenting || []).length,
    },
    suratMasuk: (state.suratMasuk || []).slice(0, 500),
    suratKeluar: (state.suratKeluar || []).slice(0, 500),
    dokumen: mergedDokumen.slice(0, 500),
    proposalLpj: proposalList.slice(0, 500),
    transaksi: (state.transaksi || []).slice(0, 1000),
    agenda: (state.agenda || []).slice(0, 500),
    kejadianPenting: (state.kejadianPenting || []).slice(0, 500),
  });

  const byteSize = () => new TextEncoder().encode(JSON.stringify(basePayload)).length;
  if (byteSize() > MAX_FEED_BYTES) {
    // Strip oldest large attachments first so the newest client uploads stay intact for mpm_uib to view/download
    const stripOldestFirst = (arr: Array<{ fileData?: string }>) => {
      for (let i = arr.length - 1; i >= 0 && byteSize() > MAX_FEED_BYTES; i--) {
        if (arr[i]?.fileData && arr[i].fileData!.length > 15_000) {
          arr[i] = { ...arr[i], fileData: '' };
        }
      }
    };

    stripOldestFirst(basePayload.dokumen as Array<{ fileData?: string }>);
    stripOldestFirst(basePayload.proposalLpj as Array<{ fileData?: string }>);
    stripOldestFirst(basePayload.suratMasuk as Array<{ fileData?: string }>);
    stripOldestFirst(basePayload.suratKeluar as Array<{ fileData?: string }>);

    const trimTextOldestFirst = (arr: Array<{ textContent?: string }>) => {
      for (let i = arr.length - 1; i >= 0 && byteSize() > MAX_FEED_BYTES; i--) {
        if (arr[i]?.textContent && arr[i].textContent!.length > 50_000) {
          arr[i] = { ...arr[i], textContent: arr[i].textContent!.slice(0, 50_000) };
        }
      }
    };

    if (byteSize() > MAX_FEED_BYTES) {
      trimTextOldestFirst(basePayload.dokumen as Array<{ textContent?: string }>);
      trimTextOldestFirst(basePayload.proposalLpj as Array<{ textContent?: string }>);
      trimTextOldestFirst(basePayload.suratMasuk as Array<{ textContent?: string }>);
      trimTextOldestFirst(basePayload.suratKeluar as Array<{ textContent?: string }>);
    }
  }

  return basePayload;
};

export const saveLocalServerClientFeed = (params: {
  serverKey: string;
  clientKey: string;
  state: AppStateData;
  lastAction?: string;
}): ServerClientFeed => {
  const cleanFeed = buildClientFeedPayload(params);
  const nowMs = Date.now();
  const localFeed: ServerClientFeed = {
    ...cleanFeed,
    createdAt: nowMs,
    updatedAt: nowMs,
  };

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_SERVER_FEEDS_KEY);
      const map: Record<string, ServerClientFeed> = raw ? JSON.parse(raw) : {};
      const existing = map[params.clientKey];
      map[params.clientKey] = {
        ...localFeed,
        createdAt: existing?.createdAt || nowMs,
      };
      localStorage.setItem(LOCAL_SERVER_FEEDS_KEY, JSON.stringify(map));

      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(LOCAL_FEED_CHANNEL);
        ch.postMessage({ type: 'FEED_UPDATED', serverKey: params.serverKey, clientKey: params.clientKey });
        ch.close();
      }
    } catch {
      // Ignore storage quota / restriction errors for oversized local mirror
    }
  }

  return localFeed;
};

export const loadLocalServerClientFeeds = (serverKey: string): ServerClientFeed[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_SERVER_FEEDS_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, ServerClientFeed>;
    return Object.values(map)
      .filter((f) => f && f.serverKey === serverKey && f.clientKey)
      .map((data) => {
        const mergedDokumen = ensureSharedOrganizationDocs(data.dokumen || []);
        return {
          ...data,
          counts: {
            ...data.counts,
            dokumen: mergedDokumen.length,
          },
          suratMasuk: data.suratMasuk || [],
          suratKeluar: data.suratKeluar || [],
          dokumen: mergedDokumen,
          proposalLpj: data.proposalLpj || [],
          transaksi: data.transaksi || [],
          agenda: data.agenda || [],
          kejadianPenting: data.kejadianPenting || [],
        };
      });
  } catch {
    return [];
  }
};

export const subscribeLocalServerFeeds = (
  serverKey: string,
  onLocalFeeds: (feeds: ServerClientFeed[]) => void
): Unsubscribe => {
  if (typeof window === 'undefined') return () => {};

  const emit = () => {
    onLocalFeeds(loadLocalServerClientFeeds(serverKey));
  };

  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_SERVER_FEEDS_KEY) emit();
  };
  window.addEventListener('storage', handleStorage);

  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    ch = new BroadcastChannel(LOCAL_FEED_CHANNEL);
    ch.onmessage = (evt) => {
      if (evt.data?.serverKey === serverKey) emit();
    };
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    if (ch) ch.close();
  };
};

export const mergeServerFeeds = (
  remoteFeeds: ServerClientFeed[],
  localFeeds: ServerClientFeed[]
): ServerClientFeed[] => {
  const byClient = new Map<string, ServerClientFeed>();
  remoteFeeds.forEach((f) => byClient.set(f.clientKey, f));
  localFeeds.forEach((local) => {
    const remote = byClient.get(local.clientKey);
    if (!remote || toMillisSafe(local.updatedAt) > toMillisSafe(remote.updatedAt)) {
      byClient.set(local.clientKey, local);
    }
  });
  return Array.from(byClient.values()).sort(
    (a, b) => toMillisSafe(b.updatedAt) - toMillisSafe(a.updatedAt)
  );
};

export const syncClientStateToServer = async (params: {
  serverKey: string;
  clientKey: string;
  state: AppStateData;
  lastAction?: string;
}): Promise<void> => {
  const { serverKey, clientKey } = params;
  const docPath = `servers/${serverKey}/clients/${clientKey}`;
  const feedRef = doc(db, 'servers', serverKey, 'clients', clientKey);
  const cleanFeed = buildClientFeedPayload(params);

  // Always mirror locally for same-browser resilience
  saveLocalServerClientFeed(params);

  try {
    if (serverKey === MPM_UIB_SERVER_KEY && !canonicalServerVerified) {
      await ensureCanonicalMpmServerExists();
    }

    const updatePayload = {
      clientName: cleanFeed.clientName,
      clientDivision: cleanFeed.clientDivision,
      lastAction: cleanFeed.lastAction,
      counts: cleanFeed.counts,
      suratMasuk: cleanFeed.suratMasuk,
      suratKeluar: cleanFeed.suratKeluar,
      dokumen: cleanFeed.dokumen,
      proposalLpj: cleanFeed.proposalLpj,
      transaksi: cleanFeed.transaksi,
      agenda: cleanFeed.agenda,
      kejadianPenting: cleanFeed.kejadianPenting,
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(feedRef, updatePayload);
      knownExistingFeedKeys.add(clientKey);
    } catch (updateErr) {
      const msg = (updateErr instanceof Error ? updateErr.message : String(updateErr)).toLowerCase();
      if (msg.includes('not-found') || msg.includes('no document to update') || !knownExistingFeedKeys.has(clientKey)) {
        if (msg.includes('quota') || msg.includes('resource-exhausted')) {
          throw updateErr;
        }
        await setDoc(feedRef, {
          ...cleanFeed,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        knownExistingFeedKeys.add(clientKey);
      } else {
        throw updateErr;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
};

export const toMillisSafe = (ts: unknown): number => {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
};

export const subscribeToServerClients = (
  serverKey: string,
  onUpdate: (feeds: ServerClientFeed[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const colPath = `servers/${serverKey}/clients`;
  const q = query(collection(db, 'servers', serverKey, 'clients'), where('serverKey', '==', serverKey));

  return onSnapshot(
    q,
    (snapshot) => {
      const feeds: ServerClientFeed[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ServerClientFeed;
        const mergedDokumen = ensureSharedOrganizationDocs(data.dokumen || []);
        feeds.push({
          ...data,
          counts: {
            ...data.counts,
            dokumen: mergedDokumen.length,
          },
          suratMasuk: data.suratMasuk || [],
          suratKeluar: data.suratKeluar || [],
          dokumen: mergedDokumen,
          proposalLpj: data.proposalLpj || [],
          transaksi: data.transaksi || [],
          agenda: data.agenda || [],
          kejadianPenting: data.kejadianPenting || [],
        });
      });
      feeds.sort((a, b) => toMillisSafe(b.updatedAt) - toMillisSafe(a.updatedAt));
      onUpdate(feeds);
    },
    (error) => {
      if (onError) onError(error);
      const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
      if (msg.includes('quota') || msg.includes('resource-exhausted')) {
        return;
      }
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
};

export const exportServerClientsToExcel = (
  feeds: ServerClientFeed[],
  serverCode: string
): void => {
  const wb = XLSX.utils.book_new();

  const suratMasukRows = feeds.flatMap((f) =>
    f.suratMasuk.map((s) => ({
      'Nama Client': f.clientName,
      'No. Surat': s.nomorSurat,
      'Pengirim': s.pengirim,
      'Perihal': s.perihal,
      'Tanggal Masuk': s.tanggalTerima || s.tanggalSurat,
      'Keterangan': s.keterangan || s.status,
    }))
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(suratMasukRows.length ? suratMasukRows : [{ Info: 'Belum ada data Surat Masuk dari Client' }]),
    'Surat Masuk Client'
  );

  const suratKeluarRows = feeds.flatMap((f) =>
    f.suratKeluar.map((s) => ({
      'Nama Client': f.clientName,
      'No. Surat': s.nomorSurat,
      'Tujuan': s.tujuan,
      'Perihal': s.perihal,
      'Tanggal Surat': s.tanggalSurat || s.tanggalKirim,
      'Keterangan': s.keterangan || '-',
    }))
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(suratKeluarRows.length ? suratKeluarRows : [{ Info: 'Belum ada data Surat Keluar dari Client' }]),
    'Surat Keluar Client'
  );

  const proposalLpjRows = feeds.flatMap((f) =>
    f.proposalLpj.map((p) => ({
      'Nama Client': f.clientName,
      'Jenis': p.jenis,
      'Judul': p.judul,
      'Tanggal Diajukan': p.tanggalDiajukan,
      'Anggaran Diajukan': p.anggaranDiajukan,
      'Status': p.status,
      'Penanggung Jawab': p.penanggungJawab,
    }))
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(proposalLpjRows.length ? proposalLpjRows : [{ Info: 'Belum ada Proposal / LPJ dari Client' }]),
    'Proposal & LPJ Client'
  );

  const keuanganRows = feeds.flatMap((f) =>
    f.transaksi.map((t) => ({
      'Nama Client': f.clientName,
      'Tanggal': t.tanggal,
      'Jenis': t.jenis,
      'Sumber Dana': t.keterangan,
      'Alokasi': t.kategori,
      'Nominal': t.nominal,
      'Penanggung Jawab': t.penanggungJawab,
    }))
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(keuanganRows.length ? keuanganRows : [{ Info: 'Belum ada data Keuangan dari Client' }]),
    'Keuangan Client'
  );

  const agendaRows = feeds.flatMap((f) => [
    ...f.agenda.map((a) => ({
      'Nama Client': f.clientName,
      'Tipe': 'Rencana Agenda',
      'Judul': a.judul,
      'Tanggal': a.tanggal,
      'Lokasi / Detail': a.lokasi,
      'Penanggung Jawab': a.penanggungJawab,
    })),
    ...f.kejadianPenting.map((k) => ({
      'Nama Client': f.clientName,
      'Tipe': 'Kejadian Penting',
      'Judul': k.namaAgenda || k.namaKegiatan || '-',
      'Tanggal': k.tanggal || k.tanggalAcara || '-',
      'Lokasi / Detail': k.kendala || k.keterangan || '-',
      'Penanggung Jawab': `${k.jumlahPeserta} peserta`,
    })),
  ]);
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(agendaRows.length ? agendaRows : [{ Info: 'Belum ada Agenda / Kejadian Penting dari Client' }]),
    'Agenda & Kejadian Client'
  );

  const dokumenRows = feeds.flatMap((f) =>
    f.dokumen.map((d) => ({
      'Nama Client': f.clientName,
      'Judul Dokumen': d.judul,
      'Tanggal Upload': d.tanggalUpload,
      'Kategori': d.kategori || '-',
      'Nama File': d.fileName || '-',
      'Ukuran': d.ukuranFile || '-',
    }))
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(dokumenRows.length ? dokumenRows : [{ Info: 'Belum ada Arsip Dokumen dari Client' }]),
    'Arsip Dokumen Client'
  );

  const fileName = `Rekap_Data_Client_Server_${serverCode || 'MPM-UIB'}_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(wb, fileName);
};

export type ServerImportCategory =
  | 'suratMasuk'
  | 'suratKeluar'
  | 'dokumen'
  | 'proposalLpj'
  | 'transaksi'
  | 'agenda'
  | 'kejadianPenting';

export const isSuratKeluarAddressedToMpm = (tujuan?: string): boolean => {
  const normalized = (tujuan || '').trim().toLowerCase();
  if (!normalized) return false;
  return (
    /(^|[^a-z0-9])mpm/i.test(normalized) ||
    normalized.includes('majelis permusyawaratan') ||
    normalized.includes('server pusat')
  );
};

export const getImportedSuratMasukId = (clientKey: string, itemId: string): string => {
  const prefix = (clientKey || 'client').slice(0, 8);
  return `sm-from-${prefix}-${itemId}`;
};

export const isClientRecordImportedToServer = (
  state: AppStateData,
  feed: ServerClientFeed,
  category: ServerImportCategory,
  itemId: string
): boolean => {
  if (category === 'suratKeluar') {
    const sk = (feed.suratKeluar || []).find((x) => x.id === itemId);
    if (sk && isSuratKeluarAddressedToMpm(sk.tujuan)) {
      const convertedId = getImportedSuratMasukId(feed.clientKey, itemId);
      return (state.suratMasuk || []).some((sm) => sm.id === convertedId || sm.id === itemId);
    }
  }
  const list = (state[category] || []) as Array<{ id: string }>;
  return list.some((item) => item.id === itemId);
};

