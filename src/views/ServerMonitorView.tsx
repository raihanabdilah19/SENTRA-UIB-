import React, { useMemo, useState } from 'react';
import {
  Server,
  Radio,
  Copy,
  Check,
  Download,
  Users,
  Mail,
  Send,
  FolderArchive,
  FileText,
  FileCheck,
  Wallet,
  CalendarDays,
  AlertCircle,
  ArrowDownToLine,
  CheckCircle2,
  Activity,
  Eye,
  X,
  Search,
  Paperclip,
  ArrowLeft,
  LayoutDashboard,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  exportServerClientsToExcel,
  isClientRecordImportedToServer,
  isSuratKeluarAddressedToMpm,
  toMillisSafe,
} from '../services/serverClientSync';
import {
  MPM_UIB_SERVER_KEY,
  ORMAWA_DIRECTORY,
  ORMAWA_DIRECTORY_BY_KEY,
} from '../services/ormawaDirectory';
import { ClientDashboardRecap } from '../components/ClientDashboardRecap';
import { DocumentContentViewer } from '../components/DocumentContentViewer';
import { formatRupiah } from '../services/storage';
import { getFileBlob } from '../services/localBlobStore';
import { PEDOMAN_ADMINISTRASI_DOC } from '../services/sharedDocuments';
import { ServerClientFeed } from '../types';

type CategoryTab =
  | 'rekapDashboard'
  | 'aktivitas'
  | 'suratMasuk'
  | 'suratKeluar'
  | 'dokumen'
  | 'proposal'
  | 'lpj'
  | 'transaksi'
  | 'agenda'
  | 'kejadianPenting';

type ImportCategory =
  | 'suratMasuk'
  | 'suratKeluar'
  | 'dokumen'
  | 'proposalLpj'
  | 'transaksi'
  | 'agenda'
  | 'kejadianPenting';

interface PreviewUploadData {
  feed: ServerClientFeed;
  importCategory: ImportCategory;
  moduleLabel: string;
  id: string;
  title: string;
  subtitle: string;
  date: string;
  fileName?: string;
  fileData?: string;
  fileType?: string;
  textContent?: string;
  externalUrl?: string;
  details: Array<{ label: string; value: string }>;
}

const formatSyncTime = (ts: unknown): string => {
  const ms = toMillisSafe(ts);
  if (!ms) return 'Baru saja';
  return new Date(ms).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const isSafeRasterImageDataUrl = (url?: string): boolean =>
  Boolean(url && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(url));

const isSafePdfDataUrl = (url?: string): boolean =>
  Boolean(url && /^data:application\/pdf;(charset=[^;]+;)?base64,/i.test(url));

const isSafeHttpUrl = (url?: string): boolean => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

const decodeTextDataUrl = (dataUrl?: string): string => {
  if (!dataUrl || !dataUrl.startsWith('data:text/')) return '';
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return '';
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    if (header.includes(';base64')) {
      return decodeURIComponent(escape(atob(body)));
    }
    return decodeURIComponent(body);
  } catch {
    return '';
  }
};

export const ServerMonitorView: React.FC = () => {
  const {
    state,
    serverClients,
    serverSyncStatus,
    cloudSyncError,
    retryCloudSync,
    importClientRecordToServer,
    setCurrentTab,
    showToast,
  } = useApp();

  const [selectedClientKey, setSelectedClientKey] = useState<string>('ALL');
  const [activeCategory, setActiveCategory] = useState<CategoryTab>('rekapDashboard');
  const [clientScope, setClientScope] = useState<'active' | 'all'>('active');
  const [clientSearch, setClientSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [previewItem, setPreviewItem] = useState<PreviewUploadData | null>(null);

  const isServerMode = (state.currentUser.accountMode || 'client') === 'server';
  const serverCode = state.currentUser.serverCode || 'MPM-UIB';
  const serverName = state.currentUser.serverName || `Server Pusat ${state.currentUser.name}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(serverCode);
      setCopiedCode(true);
      showToast('Kode Server Disalin', `Kode Server aktif: "${serverCode}".`, 'success');
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showToast('Kode Server', serverCode, 'info');
    }
  };

  const handleDownloadUpload = async (item: PreviewUploadData) => {
    const targetName =
      item.fileName ||
      `${item.moduleLabel.replace(/\s+/g, '_')}_${item.title.replace(/[/\\?%*:|"<>]/g, '_')}.txt`;

    const effectiveFileData = item.fileData || (await getFileBlob(item.id)) || '';

    if (
      effectiveFileData &&
      (isSafeRasterImageDataUrl(effectiveFileData) ||
        isSafePdfDataUrl(effectiveFileData) ||
        effectiveFileData.startsWith('data:'))
    ) {
      const link = document.createElement('a');
      link.href = effectiveFileData;
      link.download = targetName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Unduhan Berhasil', `Berkas "${targetName}" dari ${item.feed.clientName} berhasil diunduh.`, 'success');
      return;
    }

    if (item.externalUrl && item.externalUrl.startsWith('/')) {
      try {
        const resp = await fetch(item.externalUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = targetName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          showToast('Unduhan Berhasil', `Berkas "${targetName}" dari ${item.feed.clientName} berhasil diunduh.`, 'success');
          return;
        }
      } catch (err) {
        console.warn('Static asset download fallback:', err);
      }
    }

    const summaryLines = [
      `===============================================================`,
      `HASIL UNGGAHAN CLIENT SIAKSI (${item.moduleLabel.toUpperCase()})`,
      `===============================================================`,
      `Client Pengirim : ${item.feed.clientName} (${item.feed.clientDivision || 'SIAKSI'})`,
      `Judul / Perihal : ${item.title}`,
      `Tanggal         : ${item.date || '-'}`,
      ``,
      ...item.details.map((d) => `${d.label.padEnd(18, ' ')}: ${d.value}`),
    ];
    if (item.textContent) {
      summaryLines.push('', '---------------------------------------------------------------', item.textContent);
    }
    const blob = new Blob([summaryLines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = targetName.endsWith('.pdf') ? targetName.replace(/\.pdf$/i, '.txt') : targetName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Ringkasan Diunduh', `Detail unggahan "${item.title}" berhasil diunduh.`, 'success');
  };

  const officialOrmawaClients = useMemo(
    () => ORMAWA_DIRECTORY.filter((entry) => entry.accountMode === 'client'),
    []
  );

  const allClientDirectoryEntries = useMemo(() => {
    const liveMap = new Map<string, ServerClientFeed>(
      serverClients.map((f) => [f.clientKey, f])
    );

    const entries: Array<{
      feed: ServerClientFeed;
      username?: string;
      hasSyncedData: boolean;
      totalItems: number;
    }> = [];

    // 1. Live synced clients sorted by latest update first
    serverClients.forEach((feed) => {
      const ormawa = ORMAWA_DIRECTORY_BY_KEY[feed.clientKey];
      const totalItems =
        (feed.suratMasuk?.length || 0) +
        (feed.suratKeluar?.length || 0) +
        (feed.dokumen?.length || 0) +
        (feed.proposalLpj?.length || 0) +
        (feed.transaksi?.length || 0) +
        (feed.agenda?.length || 0) +
        (feed.kejadianPenting?.length || 0);
      entries.push({
        feed,
        username: ormawa?.username,
        hasSyncedData: true,
        totalItems,
      });
    });

    // 2. Remaining official Ormawa clients that have not synced yet
    officialOrmawaClients.forEach((ormawa) => {
      if (!liveMap.has(ormawa.accountKey)) {
        entries.push({
          feed: {
            serverKey: MPM_UIB_SERVER_KEY,
            clientKey: ormawa.accountKey,
            clientName: ormawa.instansi,
            clientDivision: ormawa.instansi,
            lastAction: 'Belum ada aktivitas unggahan',
            counts: {
              suratMasuk: 0,
              suratKeluar: 0,
              dokumen: 1,
              proposal: 0,
              lpj: 0,
              transaksi: 0,
              agenda: 0,
              kejadianPenting: 0,
            },
            suratMasuk: [],
            suratKeluar: [],
            dokumen: [PEDOMAN_ADMINISTRASI_DOC],
            proposalLpj: [],
            transaksi: [],
            agenda: [],
            kejadianPenting: [],
          },
          username: ormawa.username,
          hasSyncedData: false,
          totalItems: 1,
        });
      }
    });

    return entries;
  }, [serverClients, officialOrmawaClients]);

  const visibleDirectoryEntries = useMemo(() => {
    const base =
      clientScope === 'active'
        ? allClientDirectoryEntries.filter((e) => e.hasSyncedData)
        : allClientDirectoryEntries;

    const q = clientSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (e) =>
        e.feed.clientName.toLowerCase().includes(q) ||
        (e.username || '').toLowerCase().includes(q) ||
        (e.feed.clientDivision || '').toLowerCase().includes(q)
    );
  }, [allClientDirectoryEntries, clientScope, clientSearch]);

  const selectedRecapEntries = useMemo(() => {
    if (selectedClientKey === 'ALL') {
      return visibleDirectoryEntries;
    }
    return allClientDirectoryEntries.filter((e) => e.feed.clientKey === selectedClientKey);
  }, [selectedClientKey, visibleDirectoryEntries, allClientDirectoryEntries]);

  const filteredFeeds = useMemo(() => {
    if (selectedClientKey === 'ALL') {
      return clientScope === 'all'
        ? allClientDirectoryEntries.map((e) => e.feed)
        : serverClients;
    }
    const match = allClientDirectoryEntries.find((e) => e.feed.clientKey === selectedClientKey);
    return match ? [match.feed] : [];
  }, [serverClients, allClientDirectoryEntries, clientScope, selectedClientKey]);

  const totals = useMemo(() => {
    return serverClients.reduce(
      (acc, f) => {
        acc.surat += (f.suratMasuk?.length || 0) + (f.suratKeluar?.length || 0);
        acc.proposalLpj += f.proposalLpj?.length || 0;
        acc.transaksi += f.transaksi?.length || 0;
        acc.dokumenAgenda +=
          (f.dokumen?.length || 0) +
          (f.agenda?.length || 0) +
          (f.kejadianPenting?.length || 0);
        return acc;
      },
      { surat: 0, proposalLpj: 0, transaksi: 0, dokumenAgenda: 0 }
    );
  }, [serverClients]);

  const categoryCounts = useMemo(() => {
    return filteredFeeds.reduce(
      (acc, f) => {
        acc.suratMasuk += f.suratMasuk?.length || 0;
        acc.suratKeluar += f.suratKeluar?.length || 0;
        acc.dokumen += f.dokumen?.length || 0;
        acc.proposal += (f.proposalLpj || []).filter((p) => p.jenis === 'Proposal').length;
        acc.lpj += (f.proposalLpj || []).filter((p) => p.jenis === 'LPJ').length;
        acc.transaksi += f.transaksi?.length || 0;
        acc.agenda += f.agenda?.length || 0;
        acc.kejadianPenting += f.kejadianPenting?.length || 0;
        return acc;
      },
      {
        suratMasuk: 0,
        suratKeluar: 0,
        dokumen: 0,
        proposal: 0,
        lpj: 0,
        transaksi: 0,
        agenda: 0,
        kejadianPenting: 0,
      }
    );
  }, [filteredFeeds]);

  const allUploadsStream = useMemo<PreviewUploadData[]>(() => {
    const items: PreviewUploadData[] = [];

    filteredFeeds.forEach((feed) => {
      (feed.suratMasuk || []).forEach((s) => {
        items.push({
          feed,
          importCategory: 'suratMasuk',
          moduleLabel: 'Surat Masuk',
          id: s.id,
          title: s.perihal || '(Tanpa Perihal)',
          subtitle: `Pengirim: ${s.pengirim} • No: ${s.nomorSurat || '-'}`,
          date: s.tanggalTerima || s.tanggalSurat || '-',
          fileName: s.fileName,
          fileData: s.fileData,
          fileType: s.fileType,
          textContent: s.textContent,
          externalUrl: s.fileUrl,
          details: [
            { label: 'Nomor Surat', value: s.nomorSurat || '-' },
            { label: 'Pengirim', value: s.pengirim || '-' },
            { label: 'Kategori', value: s.kategori || '-' },
            { label: 'Tanggal Masuk', value: s.tanggalTerima || s.tanggalSurat || '-' },
            { label: 'Tanggal Acara', value: s.tanggalAcara || '-' },
            { label: 'Urgensi', value: s.urgensi || '-' },
            { label: 'Keterangan', value: s.keterangan || s.status || '-' },
          ],
        });
      });

      (feed.suratKeluar || []).forEach((s) => {
        items.push({
          feed,
          importCategory: 'suratKeluar',
          moduleLabel: 'Surat Keluar',
          id: s.id,
          title: s.perihal || '(Tanpa Perihal)',
          subtitle: `Tujuan: ${s.tujuan} • No: ${s.nomorSurat || '-'}`,
          date: s.tanggalSurat || s.tanggalKirim || '-',
          fileName: s.fileName,
          fileData: s.fileData,
          fileType: s.fileType,
          textContent: s.textContent,
          externalUrl: s.fileUrl,
          details: [
            { label: 'Nomor Surat', value: s.nomorSurat || '-' },
            { label: 'Tujuan', value: s.tujuan || '-' },
            { label: 'Kategori', value: s.kategori || '-' },
            { label: 'Tanggal Surat', value: s.tanggalSurat || s.tanggalKirim || '-' },
            { label: 'Keterangan', value: s.keterangan || '-' },
          ],
        });
      });

      (feed.dokumen || []).forEach((d) => {
        items.push({
          feed,
          importCategory: 'dokumen',
          moduleLabel: 'Arsip Dokumen',
          id: d.id,
          title: d.judul || '(Dokumen Tanpa Judul)',
          subtitle: `${d.kategori || 'Arsip'} • ${d.fileName || 'Berkas digital'}`,
          date: d.tanggalUpload || '-',
          fileName: d.fileName,
          fileData: d.fileData,
          fileType: d.fileType,
          textContent: d.textContent,
          externalUrl: d.fileUrl,
          details: [
            { label: 'Judul Dokumen', value: d.judul || '-' },
            { label: 'Tanggal Unggah', value: d.tanggalUpload || '-' },
            { label: 'Kategori', value: d.kategori || '-' },
            { label: 'Nama Berkas', value: d.fileName || '-' },
            { label: 'Ukuran File', value: d.ukuranFile || '-' },
            { label: 'Deskripsi', value: d.deskripsi || '-' },
          ],
        });
      });

      (feed.proposalLpj || []).forEach((p) => {
        items.push({
          feed,
          importCategory: 'proposalLpj',
          moduleLabel: p.jenis === 'LPJ' ? 'LPJ' : 'Proposal',
          id: p.id,
          title: p.judul || `(Tanpa Judul ${p.jenis})`,
          subtitle: `${formatRupiah(p.anggaranDiajukan)} • PJ: ${p.penanggungJawab || '-'}`,
          date: p.tanggalDiajukan || '-',
          fileName: p.fileName,
          fileData: p.fileData,
          fileType: p.fileType,
          textContent: p.textContent,
          externalUrl: p.fileUrl,
          details: [
            { label: 'Jenis Dokumen', value: p.jenis },
            { label: 'Judul', value: p.judul },
            { label: 'Tanggal Pengajuan', value: p.tanggalDiajukan || '-' },
            { label: 'Anggaran Diajukan', value: formatRupiah(p.anggaranDiajukan) },
            { label: 'Penanggung Jawab', value: p.penanggungJawab || '-' },
            { label: 'Status', value: p.status },
            { label: 'Nama Berkas', value: p.fileName || '-' },
            { label: 'Catatan', value: p.catatan || '-' },
          ],
        });
      });

      (feed.transaksi || []).forEach((t) => {
        items.push({
          feed,
          importCategory: 'transaksi',
          moduleLabel: 'Keuangan',
          id: t.id,
          title: t.keterangan || '(Transaksi)',
          subtitle: `${t.jenis} • ${formatRupiah(t.nominal)} • Alokasi: ${t.kategori || '-'}`,
          date: t.tanggal || '-',
          fileName: t.buktiName || undefined,
          externalUrl: t.buktiUrl,
          details: [
            { label: 'Jenis Transaksi', value: t.jenis },
            { label: 'Sumber Dana', value: t.keterangan || '-' },
            { label: 'Alokasi', value: t.kategori || '-' },
            { label: 'Nominal', value: formatRupiah(t.nominal) },
            { label: 'Tanggal', value: t.tanggal || '-' },
            { label: 'Penanggung Jawab', value: t.penanggungJawab || '-' },
          ],
        });
      });

      (feed.agenda || []).forEach((a) => {
        items.push({
          feed,
          importCategory: 'agenda',
          moduleLabel: 'Rencana Agenda',
          id: a.id,
          title: a.judul || '(Agenda)',
          subtitle: `Lokasi: ${a.lokasi || '-'} • PJ: ${a.penanggungJawab || '-'}`,
          date: a.tanggal || '-',
          details: [
            { label: 'Judul Agenda', value: a.judul },
            { label: 'Tanggal', value: a.tanggal || '-' },
            { label: 'Waktu', value: `${a.waktuMulai || '-'} - ${a.waktuSelesai || '-'}` },
            { label: 'Lokasi', value: a.lokasi || '-' },
            { label: 'Penanggung Jawab', value: a.penanggungJawab || '-' },
            { label: 'Status', value: a.status },
            { label: 'Deskripsi', value: a.deskripsi || '-' },
          ],
        });
      });

      (feed.kejadianPenting || []).forEach((k) => {
        items.push({
          feed,
          importCategory: 'kejadianPenting',
          moduleLabel: 'Kejadian Penting',
          id: k.id,
          title: k.namaAgenda || k.namaKegiatan || '(Kejadian Penting)',
          subtitle: `Kendala: ${k.kendala || '-'} • Peserta: ${k.jumlahPeserta || '-'}`,
          date: k.tanggal || k.tanggalAcara || '-',
          details: [
            { label: 'Nama Agenda', value: k.namaAgenda || k.namaKegiatan || '-' },
            { label: 'Tanggal', value: k.tanggal || k.tanggalAcara || '-' },
            { label: 'Kendala', value: k.kendala || '-' },
            { label: 'Jumlah Peserta', value: String(k.jumlahPeserta || '-') },
            { label: 'Keterangan', value: k.keterangan || '-' },
          ],
        });
      });
    });

    const q = searchTerm.trim().toLowerCase();
    const filtered = q
      ? items.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.subtitle.toLowerCase().includes(q) ||
            i.moduleLabel.toLowerCase().includes(q) ||
            i.feed.clientName.toLowerCase().includes(q) ||
            (i.fileName || '').toLowerCase().includes(q)
        )
      : items;

    return filtered.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [filteredFeeds, searchTerm]);

  const isAlreadyInServer = (feed: ServerClientFeed, category: ImportCategory, id: string): boolean =>
    isClientRecordImportedToServer(state, feed, category, id);

  if (!isServerMode) {
    return (
      <div className="space-y-6 pb-12 animate-in fade-in duration-200">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs max-w-xl mx-auto text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
            <Server className="w-6 h-6" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Halaman Khusus Server Pusat MPM UIB
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Akun Anda otomatis berperan sebagai <strong>Client</strong> yang mengirimkan setiap unggahan ke akun Server <strong>mpm_uib</strong> secara real-time.
          </p>
          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali ke Dashboard
          </button>
        </div>
      </div>
    );
  }

  const categoryTabs: Array<{
    id: CategoryTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    {
      id: 'rekapDashboard',
      label: 'Rekap Dashboard Per Client',
      icon: LayoutDashboard,
      count: selectedRecapEntries.length,
    },
    { id: 'aktivitas', label: 'Semua Hasil Unggahan', icon: Activity, count: allUploadsStream.length },
    { id: 'suratMasuk', label: 'Surat Masuk', icon: Mail, count: categoryCounts.suratMasuk },
    { id: 'suratKeluar', label: 'Surat Keluar', icon: Send, count: categoryCounts.suratKeluar },
    { id: 'dokumen', label: 'Arsip Dokumen', icon: FolderArchive, count: categoryCounts.dokumen },
    { id: 'proposal', label: 'Proposal', icon: FileText, count: categoryCounts.proposal },
    { id: 'lpj', label: 'LPJ', icon: FileCheck, count: categoryCounts.lpj },
    { id: 'transaksi', label: 'Keuangan', icon: Wallet, count: categoryCounts.transaksi },
    { id: 'agenda', label: 'Rencana Agenda', icon: CalendarDays, count: categoryCounts.agenda },
    { id: 'kejadianPenting', label: 'Kejadian Penting', icon: AlertCircle, count: categoryCounts.kejadianPenting },
  ];

  const renderCopyButton = (feed: ServerClientFeed, category: ImportCategory, itemId: string) => {
    const imported = isAlreadyInServer(feed, category, itemId);
    const isMpmInbound =
      category === 'suratKeluar' &&
      isSuratKeluarAddressedToMpm((feed.suratKeluar || []).find((sk) => sk.id === itemId)?.tujuan);
    if (imported) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-bold">
          <CheckCircle2 className="w-3.5 h-3.5" /> {isMpmInbound ? 'Tersalin (Surat Masuk)' : 'Tersalin'}
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => importClientRecordToServer(feed, category, itemId)}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-bold shadow-xs transition-colors cursor-pointer"
      >
        <ArrowDownToLine className="w-3.5 h-3.5" /> {isMpmInbound ? 'Salin ke Surat Masuk' : 'Salin'}
      </button>
    );
  };

  const renderPreviewContent = (item: PreviewUploadData) => {
    const hasFileOrText = Boolean(
      item.fileData || item.textContent || item.fileName || item.externalUrl
    );

    return (
      <div className="space-y-4 text-xs">
        {hasFileOrText && (
            <DocumentContentViewer
            doc={{
              id: item.id,
              judul: item.title,
              fileName: item.fileName,
              fileData: item.fileData,
              fileType: item.fileType,
              textContent: item.textContent,
              fileUrl: item.externalUrl,
              tanggalUpload: item.date,
            }}
            fullContent
            onDownload={() => handleDownloadUpload(item)}
          />
        )}

        {isSafeHttpUrl(item.externalUrl) && (
          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-blue-800 dark:text-blue-200 truncate">
              Tautan Berkas: {item.externalUrl}
            </span>
            <a
              href={item.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shrink-0"
            >
              Buka Tautan
            </a>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          {item.details.map((d) => (
            <div key={d.label} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <span className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                {d.label}
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 break-words">
                {d.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-10 sm:pb-12 animate-in fade-in duration-200">
      {/* Top Server Banner */}
      <div className="bg-gradient-to-br from-[#0a1738] via-[#102966] to-[#1746a2] text-white rounded-2xl p-5 sm:p-6 shadow-lg border border-blue-900/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${
                  serverSyncStatus === 'error'
                    ? 'bg-red-500/25 border-red-300/40 text-red-100'
                    : serverSyncStatus === 'syncing'
                    ? 'bg-amber-500/25 border-amber-300/40 text-amber-100'
                    : 'bg-emerald-400/20 border-emerald-300/30 text-emerald-200'
                }`}
              >
                <Radio
                  className={`w-3.5 h-3.5 ${
                    serverSyncStatus === 'error'
                      ? 'text-red-300'
                      : serverSyncStatus === 'syncing'
                      ? 'animate-pulse text-amber-300'
                      : 'animate-pulse text-emerald-300'
                  }`}
                />
                {serverSyncStatus === 'error'
                  ? cloudSyncError?.includes('Quota exceeded')
                    ? 'Kuota Cloud Penuh'
                    : 'Koneksi Terputus'
                  : serverSyncStatus === 'syncing'
                  ? 'Menghubungkan Cloud...'
                  : 'Real-Time Sync Aktif'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-blue-100 text-[11px] font-semibold">
                <Users className="w-3.5 h-3.5" />
                {serverClients.length} Client Terhubung
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
              {serverName}
            </h2>
            <p className="text-xs text-blue-100/85 max-w-2xl leading-relaxed">
              Seluruh unggahan dari akun Client di setiap menu sidebar (Surat Masuk, Surat Keluar, Arsip Dokumen, Proposal, LPJ, Keuangan, Rencana Agenda, dan Kejadian Penting) otomatis masuk dan dapat langsung dilihat atau diunduh di sini.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 backdrop-blur-xs">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-blue-200 font-semibold">
                  ID Server Pusat
                </span>
                <span className="font-mono text-sm sm:text-base font-extrabold tracking-wider text-amber-300">
                  {serverCode}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                title="Salin ID Server"
              >
                {copiedCode ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => exportServerClientsToExcel(serverClients, serverCode)}
              className="px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor Rekap Excel (.xlsx)</span>
            </button>
          </div>
        </div>
      </div>

      {(serverSyncStatus === 'error' || cloudSyncError) && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">
                {cloudSyncError || 'Sinkronisasi cloud antar-perangkat sementara terhenti.'}
              </p>
              <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
                Data dari Client pada perangkat/browser yang sama tetap langsung masuk. Sinkronisasi lintas-perangkat akan pulih otomatis saat kuota harian Firestore reset keesokan harinya.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void retryCloudSync()}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 cursor-pointer transition-colors"
          >
            Coba Hubungkan Ulang
          </button>
        </div>
      )}

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total Akun Client</p>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {serverClients.length}
          </p>
          <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 font-medium">Aktif mengirim ke Server</p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Surat Masuk &amp; Keluar</p>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {totals.surat}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-medium">Dari seluruh Client</p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Proposal &amp; LPJ</p>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {totals.proposalLpj}
          </p>
          <p className="text-[11px] text-purple-600 dark:text-purple-400 mt-1 font-medium">Pengajuan Client</p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Arsip, Keuangan &amp; Agenda</p>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {totals.transaksi + totals.dokumenAgenda}
          </p>
          <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1 font-medium">
            {totals.transaksi} transaksi • {totals.dokumenAgenda} arsip/agenda
          </p>
        </div>
      </div>

      {/* Connected Client Selector Cards */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" /> Pilih Client (Rekapitulasi Dipisah Per Client)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih satu Client untuk fokus ke dashboard-nya, atau pilih <strong>Semua Client (Dipisah)</strong> untuk melihat seluruh rekap dashboard client satu per satu.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setClientScope('active')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  clientScope === 'active'
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                Sudah Kirim ({serverClients.length})
              </button>
              <button
                type="button"
                onClick={() => setClientScope('all')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  clientScope === 'all'
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                Semua Ormawa ({allClientDirectoryEntries.length})
              </button>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Cari Ormawa / username..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {visibleDirectoryEntries.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2.5">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              {clientSearch.trim()
                ? 'Tidak ada akun Client yang sesuai pencarian'
                : 'Belum ada unggahan masuk dari akun Client'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Setiap kali akun selain <strong>mpm_uib</strong> login dan mengunggah surat, arsip, proposal, LPJ, keuangan, atau agenda dari sidebar, rekap dashboard-nya langsung tampil terpisah di sini.
            </p>
            {clientScope === 'active' && !clientSearch.trim() && (
              <button
                type="button"
                onClick={() => setClientScope('all')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                Lihat Daftar {allClientDirectoryEntries.length} Akun Ormawa Client
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedClientKey('ALL')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                selectedClientKey === 'ALL'
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Semua Client ({visibleDirectoryEntries.length})
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                  Dipisah
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Tampilkan dashboard terpisah untuk tiap Client
              </p>
            </button>

            {visibleDirectoryEntries.map(({ feed, username, hasSyncedData, totalItems }) => {
              const active = selectedClientKey === feed.clientKey;
              return (
                <button
                  key={feed.clientKey}
                  type="button"
                  onClick={() => setSelectedClientKey(feed.clientKey)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {feed.clientName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono tabular-nums shrink-0 ${
                        hasSyncedData
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {totalItems} data
                    </span>
                  </div>
                  <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium truncate mt-0.5">
                    {hasSyncedData ? feed.lastAction || 'Aktif tersinkron' : 'Belum mengirim data'}
                  </p>
                  <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-400">
                    <span className="truncate font-mono">
                      {username ? `@${username}` : feed.clientDivision || 'SIAKSI'}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {hasSyncedData ? formatSyncTime(feed.updatedAt) : 'Standby'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        {categoryTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Separated Per-Client Dashboard Recapitulation */}
      {activeCategory === 'rekapDashboard' ? (
        <div className="space-y-6">
          {selectedRecapEntries.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-8 text-center space-y-2.5">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Belum ada rekap dashboard Client yang ditampilkan
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Rekapitulasi dashboard per Client akan otomatis muncul segera setelah akun Client login atau mengunggah data dari menu sidebar.
              </p>
              {clientScope === 'active' && (
                <button
                  type="button"
                  onClick={() => setClientScope('all')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  Tampilkan Semua 22 Akun Ormawa Client
                </button>
              )}
            </div>
          ) : (
            selectedRecapEntries.map(({ feed, username, hasSyncedData }) => (
              <ClientDashboardRecap
                key={feed.clientKey}
                feed={feed}
                username={username}
                hasSyncedData={hasSyncedData}
                isAlreadyInServer={isAlreadyInServer}
                onOpenModule={(clientKey, target) => {
                  setSelectedClientKey(clientKey);
                  setActiveCategory(target);
                }}
                onPreviewUpload={(item) => setPreviewItem(item)}
                onDownloadUpload={handleDownloadUpload}
                onImportRecord={importClientRecordToServer}
              />
            ))
          )}
        </div>
      ) : (
        /* Category Content Area (Tables) */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-4 sm:p-5">
          {activeCategory === 'aktivitas' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Semua Hasil Unggahan Client (Seluruh Menu Sidebar)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Klik <strong>Lihat</strong> untuk membaca isi/berkas unggahan, atau <strong>Unduh</strong> untuk menyimpan berkasnya.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari unggahan, file, client..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {allUploadsStream.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                Belum ada hasil unggahan dari Client yang cocok.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-3 font-bold">Client</th>
                      <th className="py-2.5 pr-3 font-bold">Menu Sidebar</th>
                      <th className="py-2.5 pr-3 font-bold">Judul / Isi Unggahan</th>
                      <th className="py-2.5 pr-3 font-bold">Berkas Lampiran</th>
                      <th className="py-2.5 pr-3 font-bold">Tanggal</th>
                      <th className="py-2.5 font-bold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {allUploadsStream.map((item) => (
                      <tr
                        key={`${item.feed.clientKey}-${item.importCategory}-${item.id}`}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 pr-3 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {item.feed.clientName}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10.5px] font-bold">
                            {item.moduleLabel}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-slate-900 dark:text-white">{item.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          {item.fileName ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[10.5px] font-semibold max-w-[170px] truncate">
                              <Paperclip className="w-3 h-3 shrink-0" />
                              <span className="truncate">{item.fileName}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">Data Formulir</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{item.date}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10.5px] font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat
                            </button>
                            {(item.fileData || item.fileName || item.textContent) && (
                              <button
                                type="button"
                                onClick={() => handleDownloadUpload(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" /> Unduh
                              </button>
                            )}
                            {renderCopyButton(item.feed, item.importCategory, item.id)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeCategory === 'suratMasuk' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-bold">Nama Client</th>
                  <th className="py-2.5 pr-3 font-bold">Tanggal Masuk</th>
                  <th className="py-2.5 pr-3 font-bold">No. Surat</th>
                  <th className="py-2.5 pr-3 font-bold">Pengirim</th>
                  <th className="py-2.5 pr-3 font-bold">Perihal</th>
                  <th className="py-2.5 pr-3 font-bold">Berkas</th>
                  <th className="py-2.5 font-bold text-right">Aksi Server</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFeeds.flatMap((feed) =>
                  (feed.suratMasuk || []).map((item) => {
                    const previewData: PreviewUploadData = {
                      feed,
                      importCategory: 'suratMasuk',
                      moduleLabel: 'Surat Masuk',
                      id: item.id,
                      title: item.perihal,
                      subtitle: `${item.pengirim} • ${item.nomorSurat}`,
                      date: item.tanggalTerima || item.tanggalSurat,
                      fileName: item.fileName,
                      fileData: item.fileData,
                      fileType: item.fileType,
                      textContent: item.textContent,
                      externalUrl: item.fileUrl,
                      details: [
                        { label: 'Nomor Surat', value: item.nomorSurat || '-' },
                        { label: 'Pengirim', value: item.pengirim || '-' },
                        { label: 'Kategori', value: item.kategori || '-' },
                        { label: 'Tanggal Masuk', value: item.tanggalTerima || item.tanggalSurat || '-' },
                        { label: 'Tanggal Acara', value: item.tanggalAcara || '-' },
                        { label: 'Keterangan', value: item.keterangan || item.status || '-' },
                      ],
                    };
                    return (
                      <tr key={`${feed.clientKey}-${item.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {feed.clientName}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{item.tanggalTerima || item.tanggalSurat}</td>
                        <td className="py-2.5 pr-3 font-mono">{item.nomorSurat}</td>
                        <td className="py-2.5 pr-3">{item.pengirim}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">{item.perihal}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{item.fileName || '-'}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(previewData)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px] font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat
                            </button>
                            {item.fileName && (
                              <button
                                type="button"
                                onClick={() => handleDownloadUpload(previewData)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" /> Unduh
                              </button>
                            )}
                            {renderCopyButton(feed, 'suratMasuk', item.id)}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                {categoryCounts.suratMasuk === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Belum ada Surat Masuk dari Client.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeCategory === 'suratKeluar' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-bold">Nama Client</th>
                  <th className="py-2.5 pr-3 font-bold">Tanggal Surat</th>
                  <th className="py-2.5 pr-3 font-bold">No. Surat</th>
                  <th className="py-2.5 pr-3 font-bold">Tujuan</th>
                  <th className="py-2.5 pr-3 font-bold">Perihal</th>
                  <th className="py-2.5 pr-3 font-bold">Keterangan</th>
                  <th className="py-2.5 font-bold text-right">Aksi Server</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFeeds.flatMap((feed) =>
                  (feed.suratKeluar || []).map((item) => {
                    const previewData: PreviewUploadData = {
                      feed,
                      importCategory: 'suratKeluar',
                      moduleLabel: 'Surat Keluar',
                      id: item.id,
                      title: item.perihal,
                      subtitle: `Tujuan: ${item.tujuan}`,
                      date: item.tanggalSurat || item.tanggalKirim,
                      fileName: item.fileName,
                      fileData: item.fileData,
                      fileType: item.fileType,
                      textContent: item.textContent,
                      externalUrl: item.fileUrl,
                      details: [
                        { label: 'Nomor Surat', value: item.nomorSurat || '-' },
                        { label: 'Tujuan', value: item.tujuan || '-' },
                        { label: 'Kategori', value: item.kategori || '-' },
                        { label: 'Tanggal Surat', value: item.tanggalSurat || item.tanggalKirim || '-' },
                        { label: 'Keterangan', value: item.keterangan || '-' },
                      ],
                    };
                    return (
                      <tr key={`${feed.clientKey}-${item.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {feed.clientName}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{item.tanggalSurat || item.tanggalKirim}</td>
                        <td className="py-2.5 pr-3 font-mono">{item.nomorSurat}</td>
                        <td className="py-2.5 pr-3">
                          <span>{item.tujuan}</span>
                          {isSuratKeluarAddressedToMpm(item.tujuan) && (
                            <p className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                              Tertuju ke MPM → tersimpan ke Surat Masuk MPM
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">
                          <span>{item.perihal}</span>
                          {item.fileName && (
                            <p className="text-[10.5px] font-medium text-blue-600 dark:text-blue-400 mt-0.5 inline-flex items-center gap-1 ml-2">
                              <Paperclip className="w-3 h-3 shrink-0" /> {item.fileName}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-500">{item.keterangan || '-'}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(previewData)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px] font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat
                            </button>
                            {(item.fileData || item.fileName || item.textContent) && (
                              <button
                                type="button"
                                onClick={() => handleDownloadUpload(previewData)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" /> Unduh
                              </button>
                            )}
                            {renderCopyButton(feed, 'suratKeluar', item.id)}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                {categoryCounts.suratKeluar === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Belum ada Surat Keluar dari Client.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeCategory === 'dokumen' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-bold">Nama Client</th>
                  <th className="py-2.5 pr-3 font-bold">Tanggal Upload</th>
                  <th className="py-2.5 pr-3 font-bold">Judul Dokumen</th>
                  <th className="py-2.5 pr-3 font-bold">Kategori</th>
                  <th className="py-2.5 pr-3 font-bold">File</th>
                  <th className="py-2.5 font-bold text-right">Aksi Server</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFeeds.flatMap((feed) =>
                  (feed.dokumen || []).map((item) => {
                    const previewData: PreviewUploadData = {
                      feed,
                      importCategory: 'dokumen',
                      moduleLabel: 'Arsip Dokumen',
                      id: item.id,
                      title: item.judul,
                      subtitle: item.fileName || item.kategori || 'Arsip',
                      date: item.tanggalUpload,
                      fileName: item.fileName,
                      fileData: item.fileData,
                      fileType: item.fileType,
                      textContent: item.textContent,
                      externalUrl: item.fileUrl,
                      details: [
                        { label: 'Judul Dokumen', value: item.judul },
                        { label: 'Tanggal Upload', value: item.tanggalUpload },
                        { label: 'Kategori', value: item.kategori || '-' },
                        { label: 'Nama File', value: item.fileName || '-' },
                        { label: 'Ukuran', value: item.ukuranFile || '-' },
                        { label: 'Deskripsi', value: item.deskripsi || '-' },
                      ],
                    };
                    return (
                      <tr key={`${feed.clientKey}-${item.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {feed.clientName}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{item.tanggalUpload}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">{item.judul}</td>
                        <td className="py-2.5 pr-3">{item.kategori || '-'}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{item.fileName || '-'}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(previewData)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px] font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadUpload(previewData)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" /> Unduh
                            </button>
                            {renderCopyButton(feed, 'dokumen', item.id)}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                {categoryCounts.dokumen === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Belum ada Arsip Dokumen dari Client.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {(activeCategory === 'proposal' || activeCategory === 'lpj') && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-bold">Nama Client</th>
                  <th className="py-2.5 pr-3 font-bold">Tanggal</th>
                  <th className="py-2.5 pr-3 font-bold">Judul {activeCategory === 'proposal' ? 'Proposal' : 'LPJ'}</th>
                  <th className="py-2.5 pr-3 font-bold">Anggaran Diajukan</th>
                  <th className="py-2.5 pr-3 font-bold">File</th>
                  <th className="py-2.5 pr-3 font-bold">Status</th>
                  <th className="py-2.5 font-bold text-right">Aksi Server</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFeeds.flatMap((feed) =>
                  (feed.proposalLpj || [])
                    .filter((p) => p.jenis === (activeCategory === 'proposal' ? 'Proposal' : 'LPJ'))
                    .map((item) => {
                      const previewData: PreviewUploadData = {
                        feed,
                        importCategory: 'proposalLpj',
                        moduleLabel: item.jenis,
                        id: item.id,
                        title: item.judul,
                        subtitle: `${formatRupiah(item.anggaranDiajukan)} • ${item.penanggungJawab}`,
                        date: item.tanggalDiajukan,
                        fileName: item.fileName,
                        fileData: item.fileData,
                        fileType: item.fileType,
                        textContent: item.textContent,
                        externalUrl: item.fileUrl,
                        details: [
                          { label: 'Jenis', value: item.jenis },
                          { label: 'Judul', value: item.judul },
                          { label: 'Tanggal Diajukan', value: item.tanggalDiajukan },
                          { label: 'Anggaran', value: formatRupiah(item.anggaranDiajukan) },
                          { label: 'Penanggung Jawab', value: item.penanggungJawab },
                          { label: 'Status', value: item.status },
                          { label: 'Catatan', value: item.catatan || '-' },
                        ],
                      };
                      return (
                        <tr key={`${feed.clientKey}-${item.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 pr-3 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                            {feed.clientName}
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">{item.tanggalDiajukan}</td>
                          <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">{item.judul}</td>
                          <td className="py-2.5 pr-3 font-semibold">{formatRupiah(item.anggaranDiajukan)}</td>
                          <td className="py-2.5 pr-3 text-slate-500">{item.fileName || '-'}</td>
                          <td className="py-2.5 pr-3">{item.status}</td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPreviewItem(previewData)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px] font-bold cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" /> Lihat
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadUpload(previewData)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" /> Unduh
                              </button>
                              {renderCopyButton(feed, 'proposalLpj', item.id)}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                )}
                {(activeCategory === 'proposal' ? categoryCounts.proposal : categoryCounts.lpj) === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Belum ada {activeCategory === 'proposal' ? 'Proposal' : 'LPJ'} dari Client.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeCategory === 'transaksi' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-bold">Nama Client</th>
                  <th className="py-2.5 pr-3 font-bold">Tanggal</th>
                  <th className="py-2.5 pr-3 font-bold">Sumber Dana</th>
                  <th className="py-2.5 pr-3 font-bold">Alokasi</th>
                  <th className="py-2.5 pr-3 font-bold">Jenis</th>
                  <th className="py-2.5 pr-3 font-bold">Nominal</th>
                  <th className="py-2.5 pr-3 font-bold">PJ</th>
                  <th className="py-2.5 font-bold text-right">Aksi Server</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFeeds.flatMap((feed) =>
                  (feed.transaksi || []).map((item) => {
                    const previewData: PreviewUploadData = {
                      feed,
                      importCategory: 'transaksi',
                      moduleLabel: 'Keuangan',
                      id: item.id,
                      title: item.keterangan,
                      subtitle: `${item.jenis} • ${formatRupiah(item.nominal)}`,
                      date: item.tanggal,
                      fileName: item.buktiName || undefined,
                      externalUrl: item.buktiUrl,
                      details: [
                        { label: 'Jenis', value: item.jenis },
                        { label: 'Sumber Dana', value: item.keterangan },
                        { label: 'Alokasi', value: item.kategori },
                        { label: 'Nominal', value: formatRupiah(item.nominal) },
                        { label: 'Tanggal', value: item.tanggal },
                        { label: 'Penanggung Jawab', value: item.penanggungJawab },
                      ],
                    };
                    return (
                      <tr key={`${feed.clientKey}-${item.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {feed.clientName}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{item.tanggal}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">{item.keterangan}</td>
                        <td className="py-2.5 pr-3">{item.kategori}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.jenis === 'Pemasukan'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            }`}
                          >
                            {item.jenis}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-bold">{formatRupiah(item.nominal)}</td>
                        <td className="py-2.5 pr-3">{item.penanggungJawab}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(previewData)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px] font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat
                            </button>
                            {renderCopyButton(feed, 'transaksi', item.id)}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                {categoryCounts.transaksi === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      Belum ada transaksi keuangan dari Client.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeCategory === 'agenda' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-bold">Nama Client</th>
                  <th className="py-2.5 pr-3 font-bold">Tanggal</th>
                  <th className="py-2.5 pr-3 font-bold">Judul Agenda</th>
                  <th className="py-2.5 pr-3 font-bold">Lokasi</th>
                  <th className="py-2.5 pr-3 font-bold">PJ</th>
                  <th className="py-2.5 pr-3 font-bold">Status</th>
                  <th className="py-2.5 font-bold text-right">Aksi Server</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFeeds.flatMap((feed) =>
                  (feed.agenda || []).map((item) => {
                    const previewData: PreviewUploadData = {
                      feed,
                      importCategory: 'agenda',
                      moduleLabel: 'Rencana Agenda',
                      id: item.id,
                      title: item.judul,
                      subtitle: `${item.lokasi} • ${item.penanggungJawab}`,
                      date: item.tanggal,
                      details: [
                        { label: 'Judul Agenda', value: item.judul },
                        { label: 'Tanggal', value: item.tanggal },
                        { label: 'Waktu', value: `${item.waktuMulai || '-'} - ${item.waktuSelesai || '-'}` },
                        { label: 'Lokasi', value: item.lokasi || '-' },
                        { label: 'Penanggung Jawab', value: item.penanggungJawab || '-' },
                        { label: 'Status', value: item.status },
                        { label: 'Deskripsi', value: item.deskripsi || '-' },
                      ],
                    };
                    return (
                      <tr key={`${feed.clientKey}-${item.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {feed.clientName}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{item.tanggal}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">{item.judul}</td>
                        <td className="py-2.5 pr-3">{item.lokasi}</td>
                        <td className="py-2.5 pr-3">{item.penanggungJawab}</td>
                        <td className="py-2.5 pr-3">{item.status}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(previewData)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px] font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat
                            </button>
                            {renderCopyButton(feed, 'agenda', item.id)}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                {categoryCounts.agenda === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Belum ada rencana agenda dari Client.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeCategory === 'kejadianPenting' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-bold">Nama Client</th>
                  <th className="py-2.5 pr-3 font-bold">Tanggal</th>
                  <th className="py-2.5 pr-3 font-bold">Nama Agenda / Kegiatan</th>
                  <th className="py-2.5 pr-3 font-bold">Kendala</th>
                  <th className="py-2.5 pr-3 font-bold">Peserta</th>
                  <th className="py-2.5 pr-3 font-bold">Keterangan</th>
                  <th className="py-2.5 font-bold text-right">Aksi Server</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFeeds.flatMap((feed) =>
                  (feed.kejadianPenting || []).map((item) => {
                    const previewData: PreviewUploadData = {
                      feed,
                      importCategory: 'kejadianPenting',
                      moduleLabel: 'Kejadian Penting',
                      id: item.id,
                      title: item.namaAgenda || item.namaKegiatan || '-',
                      subtitle: item.kendala || '-',
                      date: item.tanggal || item.tanggalAcara || '-',
                      details: [
                        { label: 'Nama Agenda', value: item.namaAgenda || item.namaKegiatan || '-' },
                        { label: 'Tanggal', value: item.tanggal || item.tanggalAcara || '-' },
                        { label: 'Kendala', value: item.kendala || '-' },
                        { label: 'Jumlah Peserta', value: String(item.jumlahPeserta || '-') },
                        { label: 'Keterangan', value: item.keterangan || '-' },
                      ],
                    };
                    return (
                      <tr key={`${feed.clientKey}-${item.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {feed.clientName}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{item.tanggal || item.tanggalAcara}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">
                          {item.namaAgenda || item.namaKegiatan}
                        </td>
                        <td className="py-2.5 pr-3">{item.kendala}</td>
                        <td className="py-2.5 pr-3">{item.jumlahPeserta}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{item.keterangan}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(previewData)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px] font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat
                            </button>
                            {renderCopyButton(feed, 'kejadianPenting', item.id)}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                {categoryCounts.kejadianPenting === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Belum ada catatan kejadian penting dari Client.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* Preview Client Upload Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-5xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-[#0a1738] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/30 text-blue-100 text-[10px] font-bold">
                    {previewItem.feed.clientName}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[10px] font-bold">
                    {previewItem.moduleLabel}
                  </span>
                </div>
                <h3 className="font-bold text-sm sm:text-base truncate">{previewItem.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto">{renderPreviewContent(previewItem)}</div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                {(previewItem.fileData || previewItem.fileName || previewItem.textContent || previewItem.externalUrl) && (
                  <button
                    type="button"
                    onClick={() => handleDownloadUpload(previewItem)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Unduh Berkas
                  </button>
                )}
                {renderCopyButton(previewItem.feed, previewItem.importCategory, previewItem.id)}
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
