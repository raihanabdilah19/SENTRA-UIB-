import React, { useMemo, useState } from 'react';
import {
  Mail,
  Send,
  Folder,
  Wallet,
  FileText,
  FileCheck,
  AlertCircle,
  BarChart2,
  BarChart3,
  LineChart as LineChartIcon,
  TrendingUp,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Clock,
  MapPin,
  Download,
  Eye,
  ArrowDownToLine,
  CheckCircle2,
  Paperclip,
  ArrowRight,
  Building2,
} from 'lucide-react';
import { ServerClientFeed, TransaksiKeuanganItem } from '../types';
import { formatRupiah } from '../services/storage';
import { exportServerClientsToExcel, isSuratKeluarAddressedToMpm, toMillisSafe } from '../services/serverClientSync';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTH_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export type RecapModuleTarget =
  | 'aktivitas'
  | 'suratMasuk'
  | 'suratKeluar'
  | 'dokumen'
  | 'proposal'
  | 'lpj'
  | 'transaksi'
  | 'agenda'
  | 'kejadianPenting';

export type RecapImportCategory =
  | 'suratMasuk'
  | 'suratKeluar'
  | 'dokumen'
  | 'proposalLpj'
  | 'transaksi'
  | 'agenda'
  | 'kejadianPenting';

export interface RecapPreviewUploadData {
  feed: ServerClientFeed;
  importCategory: RecapImportCategory;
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

interface ClientDashboardRecapProps {
  feed: ServerClientFeed;
  username?: string;
  hasSyncedData: boolean;
  isAlreadyInServer: (feed: ServerClientFeed, category: RecapImportCategory, id: string) => boolean;
  onOpenModule: (clientKey: string, category: RecapModuleTarget) => void;
  onPreviewUpload: (item: RecapPreviewUploadData) => void;
  onDownloadUpload: (item: RecapPreviewUploadData) => void;
  onImportRecord: (feed: ServerClientFeed, category: RecapImportCategory, itemId: string) => void;
}

const formatSyncTime = (ts: unknown): string => {
  const ms = toMillisSafe(ts);
  if (!ms) return 'Belum sinkron';
  return new Date(ms).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const computeSaldoKas = (transaksi: TransaksiKeuanganItem[]): number => {
  if (!transaksi || transaksi.length === 0) return 0;
  const firstSaldo = transaksi[0]?.saldoSetelah;
  if (typeof firstSaldo === 'number' && !Number.isNaN(firstSaldo)) {
    return firstSaldo;
  }
  return transaksi.reduce((acc, t) => {
    const nominal = Number(t.nominal) || 0;
    return t.jenis === 'Pemasukan' ? acc + nominal : acc - nominal;
  }, 0);
};

const formatDateParts = (dateStr: string) => {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return { day: '--', month: '---' };
  }
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: MONTH_NAMES[d.getMonth()] || 'Jan',
  };
};

export const ClientDashboardRecap: React.FC<ClientDashboardRecapProps> = ({
  feed,
  username,
  hasSyncedData,
  isAlreadyInServer,
  onOpenModule,
  onPreviewUpload,
  onDownloadUpload,
  onImportRecord,
}) => {
  const [period, setPeriod] = useState<'3 Bulan Terakhir' | '6 Bulan Terakhir' | '1 Tahun'>('6 Bulan Terakhir');
  const [chartType, setChartType] = useState<'line' | 'bar'>('line');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [scheduleTab, setScheduleTab] = useState<'agenda' | 'kejadian'>('agenda');

  const safeId = useMemo(
    () => (feed.clientKey || feed.clientName || 'client').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'c',
    [feed.clientKey, feed.clientName]
  );

  const suratMasukList = feed.suratMasuk || [];
  const suratKeluarList = feed.suratKeluar || [];
  const dokumenList = feed.dokumen || [];
  const proposalLpjList = feed.proposalLpj || [];
  const transaksiList = feed.transaksi || [];
  const agendaList = feed.agenda || [];
  const kejadianList = feed.kejadianPenting || [];

  const totalProposal = proposalLpjList.filter((p) => p.jenis === 'Proposal').length;
  const totalLpj = proposalLpjList.filter((p) => p.jenis === 'LPJ').length;
  const saldoKas = computeSaldoKas(transaksiList);
  const totalSemuaUnggahan =
    suratMasukList.length +
    suratKeluarList.length +
    dokumenList.length +
    proposalLpjList.length +
    transaksiList.length +
    agendaList.length +
    kejadianList.length;

  const metricCards: Array<{
    id: string;
    target: RecapModuleTarget;
    title: string;
    value: string;
    trend: string;
    icon: React.ReactNode;
    hoverBorder: string;
  }> = [
    {
      id: 'surat-masuk',
      target: 'suratMasuk',
      title: 'Surat Masuk',
      value: String(suratMasukList.length),
      trend: suratMasukList.length > 0 ? `${suratMasukList.length} surat` : '0 tercatat',
      hoverBorder: 'hover:border-sky-300',
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#e0f2fe] text-[#0284c7] flex items-center justify-center shrink-0">
          <Mail className="w-4 h-4" />
        </div>
      ),
    },
    {
      id: 'surat-keluar',
      target: 'suratKeluar',
      title: 'Surat Keluar',
      value: String(suratKeluarList.length),
      trend: suratKeluarList.length > 0 ? `${suratKeluarList.length} surat` : '0 tercatat',
      hoverBorder: 'hover:border-blue-300',
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
          <Send className="w-4 h-4" />
        </div>
      ),
    },
    {
      id: 'dokumen',
      target: 'dokumen',
      title: 'Arsip Organisasi',
      value: String(dokumenList.length),
      trend: dokumenList.length > 0 ? `${dokumenList.length} berkas` : '0 berkas',
      hoverBorder: 'hover:border-amber-300',
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#fef3c7] text-[#d97706] flex items-center justify-center shrink-0">
          <Folder className="w-4 h-4" />
        </div>
      ),
    },
    {
      id: 'proposal',
      target: 'proposal',
      title: 'Proposal',
      value: String(totalProposal),
      trend: totalProposal > 0 ? `${totalProposal} proposal` : '0 proposal',
      hoverBorder: 'hover:border-purple-300',
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#f3e8ff] text-[#9333ea] flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
      ),
    },
    {
      id: 'lpj',
      target: 'lpj',
      title: 'LPJ',
      value: String(totalLpj),
      trend: totalLpj > 0 ? `${totalLpj} berkas LPJ` : '0 berkas LPJ',
      hoverBorder: 'hover:border-blue-300',
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#dbeafe] text-[#1d4ed8] flex items-center justify-center shrink-0">
          <FileCheck className="w-4 h-4" />
        </div>
      ),
    },
    {
      id: 'kejadian-penting',
      target: 'kejadianPenting',
      title: 'Kejadian Penting',
      value: String(kejadianList.length),
      trend: kejadianList.length > 0 ? `${kejadianList.length} catatan` : '0 catatan',
      hoverBorder: 'hover:border-orange-300',
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#fff7ed] text-[#ea580c] flex items-center justify-center shrink-0">
          <AlertCircle className="w-4 h-4" />
        </div>
      ),
    },
    {
      id: 'saldo-kas',
      target: 'transaksi',
      title: 'Saldo Kas',
      value: formatRupiah(saldoKas),
      trend: transaksiList.length > 0 ? `${transaksiList.length} transaksi` : 'Rp 0 saldo',
      hoverBorder: 'hover:border-emerald-300',
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#dcfce7] text-[#16a34a] flex items-center justify-center shrink-0">
          <Wallet className="w-4 h-4" />
        </div>
      ),
    },
  ];

  // Cashflow chart computation scoped strictly to this client's transaksiList
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const monthSlots = useMemo(() => {
    let count = 6;
    if (period === '3 Bulan Terakhir') count = 3;
    if (period === '1 Tahun') count = 12;

    const slots: Array<{ year: number; monthIndex: number; label: string; fullLabel: string; key: string }> = [];
    if (period === '1 Tahun') {
      for (let m = 0; m < 12; m++) {
        slots.push({
          year: currentYear,
          monthIndex: m,
          label: MONTH_NAMES[m],
          fullLabel: `${MONTH_FULL[m]} ${currentYear}`,
          key: `${currentYear}-${String(m + 1).padStart(2, '0')}`,
        });
      }
    } else {
      for (let i = count - 1; i >= 0; i--) {
        const d = new Date(currentYear, currentMonth - i, 1);
        const y = d.getFullYear();
        const m = d.getMonth();
        slots.push({
          year: y,
          monthIndex: m,
          label: MONTH_NAMES[m],
          fullLabel: `${MONTH_FULL[m]} ${y}`,
          key: `${y}-${String(m + 1).padStart(2, '0')}`,
        });
      }
    }
    return slots;
  }, [period, currentYear, currentMonth]);

  const chartData = useMemo(() => {
    return monthSlots.map((slot) => {
      let totalIn = 0;
      let totalOut = 0;

      transaksiList.forEach((t) => {
        if (!t.tanggal) return;
        let txYear = 0;
        let txMonth = -1;
        if (t.tanggal.includes('-')) {
          const parts = t.tanggal.split('-');
          txYear = parseInt(parts[0], 10);
          txMonth = parseInt(parts[1], 10) - 1;
        } else {
          const parsedDate = new Date(t.tanggal);
          if (!isNaN(parsedDate.getTime())) {
            txYear = parsedDate.getFullYear();
            txMonth = parsedDate.getMonth();
          }
        }
        if (txYear === slot.year && txMonth === slot.monthIndex) {
          if (t.jenis === 'Pemasukan') totalIn += Number(t.nominal) || 0;
          else if (t.jenis === 'Pengeluaran') totalOut += Number(t.nominal) || 0;
        }
      });

      return { ...slot, totalIn, totalOut, net: totalIn - totalOut };
    });
  }, [monthSlots, transaksiList]);

  const periodTotalIn = chartData.reduce((acc, d) => acc + d.totalIn, 0);
  const periodTotalOut = chartData.reduce((acc, d) => acc + d.totalOut, 0);
  const periodNet = periodTotalIn - periodTotalOut;
  const hasTransactions = transaksiList.length > 0;
  const maxDataVal = Math.max(...chartData.map((d) => Math.max(d.totalIn, d.totalOut)), 0);
  const maxY = maxDataVal > 0 ? Math.ceil(maxDataVal * 1.25) : 2000000;

  const formatYAxisLabel = (val: number) => {
    if (val === 0) return 'Rp 0';
    if (val >= 1000000) {
      const m = val / 1000000;
      return m % 1 === 0 ? `${m} jt` : `${m.toFixed(1)} jt`;
    }
    if (val >= 1000) return `${Math.round(val / 1000)} rb`;
    return val.toString();
  };

  const width = 620;
  const height = 230;
  const paddingLeft = 56;
  const paddingRight = 24;
  const paddingTop = 28;
  const paddingBottom = 34;
  const innerWidth = width - paddingLeft - paddingRight;
  const innerHeight = height - paddingTop - paddingBottom;
  const bottomY = paddingTop + innerHeight;
  const numSlots = chartData.length;
  const slotBandWidth = numSlots > 0 ? innerWidth / numSlots : innerWidth;

  const getX = (i: number) =>
    numSlots === 1 ? paddingLeft + innerWidth / 2 : paddingLeft + slotBandWidth * (i + 0.5);

  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(val, maxY));
    return paddingTop + innerHeight - (clamped / maxY) * innerHeight;
  };

  const inPoints = chartData.map((d, i) => ({ x: getX(i), y: getY(d.totalIn) }));
  const outPoints = chartData.map((d, i) => ({ x: getX(i), y: getY(d.totalOut) }));

  const createSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    return pts.reduce((acc, pt, i, arr) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = arr[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');
  };

  const inLinePath = createSmoothPath(inPoints);
  const outLinePath = createSmoothPath(outPoints);
  const inAreaPath =
    inPoints.length > 0
      ? `${inLinePath} L ${inPoints[inPoints.length - 1].x} ${bottomY} L ${inPoints[0].x} ${bottomY} Z`
      : '';
  const outAreaPath =
    outPoints.length > 0
      ? `${outLinePath} L ${outPoints[outPoints.length - 1].x} ${bottomY} L ${outPoints[0].x} ${bottomY} Z`
      : '';

  const blueGradId = `blueGrad-${safeId}`;
  const amberGradId = `amberGrad-${safeId}`;

  // Recent uploads scoped strictly to this client
  const recentUploads = useMemo<RecapPreviewUploadData[]>(() => {
    const items: RecapPreviewUploadData[] = [];

    suratMasukList.forEach((s) =>
      items.push({
        feed,
        importCategory: 'suratMasuk',
        moduleLabel: 'Surat Masuk',
        id: s.id,
        title: s.perihal || '(Tanpa Perihal)',
        subtitle: `Pengirim: ${s.pengirim || '-'} · No: ${s.nomorSurat || '-'}`,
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
          { label: 'Keterangan', value: s.keterangan || s.status || '-' },
        ],
      })
    );

    suratKeluarList.forEach((s) =>
      items.push({
        feed,
        importCategory: 'suratKeluar',
        moduleLabel: 'Surat Keluar',
        id: s.id,
        title: s.perihal || '(Tanpa Perihal)',
        subtitle: `Tujuan: ${s.tujuan || '-'} · No: ${s.nomorSurat || '-'}`,
        date: s.tanggalSurat || s.tanggalKirim || '-',
        fileName: s.fileName,
        fileData: s.fileData,
        fileType: s.fileType,
        textContent: s.textContent,
        externalUrl: s.fileUrl,
        details: [
          { label: 'Nomor Surat', value: s.nomorSurat || '-' },
          { label: 'Tujuan', value: s.tujuan || '-' },
          { label: 'Tanggal Surat', value: s.tanggalSurat || s.tanggalKirim || '-' },
          { label: 'Keterangan', value: s.keterangan || '-' },
        ],
      })
    );

    dokumenList.forEach((d) =>
      items.push({
        feed,
        importCategory: 'dokumen',
        moduleLabel: 'Arsip Dokumen',
        id: d.id,
        title: d.judul || '(Dokumen Tanpa Judul)',
        subtitle: `${d.kategori || 'Arsip'} · ${d.fileName || 'Berkas digital'}`,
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
        ],
      })
    );

    proposalLpjList.forEach((p) =>
      items.push({
        feed,
        importCategory: 'proposalLpj',
        moduleLabel: p.jenis === 'LPJ' ? 'LPJ' : 'Proposal',
        id: p.id,
        title: p.judul || `(Tanpa Judul ${p.jenis})`,
        subtitle: `${formatRupiah(p.anggaranDiajukan)} · PJ: ${p.penanggungJawab || '-'}`,
        date: p.tanggalDiajukan || '-',
        fileName: p.fileName,
        fileData: p.fileData,
        fileType: p.fileType,
        textContent: p.textContent,
        externalUrl: p.fileUrl,
        details: [
          { label: 'Jenis', value: p.jenis },
          { label: 'Judul', value: p.judul },
          { label: 'Tanggal Pengajuan', value: p.tanggalDiajukan || '-' },
          { label: 'Anggaran', value: formatRupiah(p.anggaranDiajukan) },
          { label: 'Status', value: p.status },
        ],
      })
    );

    transaksiList.forEach((t) =>
      items.push({
        feed,
        importCategory: 'transaksi',
        moduleLabel: 'Keuangan',
        id: t.id,
        title: t.keterangan || '(Transaksi)',
        subtitle: `${t.jenis} · ${formatRupiah(t.nominal)} · ${t.kategori || '-'}`,
        date: t.tanggal || '-',
        fileName: t.buktiName || undefined,
        externalUrl: t.buktiUrl,
        details: [
          { label: 'Jenis', value: t.jenis },
          { label: 'Sumber Dana', value: t.keterangan || '-' },
          { label: 'Alokasi', value: t.kategori || '-' },
          { label: 'Nominal', value: formatRupiah(t.nominal) },
          { label: 'Tanggal', value: t.tanggal || '-' },
        ],
      })
    );

    agendaList.forEach((a) =>
      items.push({
        feed,
        importCategory: 'agenda',
        moduleLabel: 'Rencana Agenda',
        id: a.id,
        title: a.judul || '(Agenda)',
        subtitle: `Lokasi: ${a.lokasi || '-'} · PJ: ${a.penanggungJawab || '-'}`,
        date: a.tanggal || '-',
        details: [
          { label: 'Judul Agenda', value: a.judul },
          { label: 'Tanggal', value: a.tanggal || '-' },
          { label: 'Lokasi', value: a.lokasi || '-' },
          { label: 'Status', value: a.status },
        ],
      })
    );

    kejadianList.forEach((k) =>
      items.push({
        feed,
        importCategory: 'kejadianPenting',
        moduleLabel: 'Kejadian Penting',
        id: k.id,
        title: k.namaAgenda || k.namaKegiatan || '(Kejadian Penting)',
        subtitle: `Kendala: ${k.kendala || '-'} · Peserta: ${k.jumlahPeserta || '-'}`,
        date: k.tanggal || k.tanggalAcara || '-',
        details: [
          { label: 'Nama Agenda', value: k.namaAgenda || k.namaKegiatan || '-' },
          { label: 'Tanggal', value: k.tanggal || k.tanggalAcara || '-' },
          { label: 'Kendala', value: k.kendala || '-' },
          { label: 'Jumlah Peserta', value: String(k.jumlahPeserta || '-') },
        ],
      })
    );

    return items.sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
  }, [feed, suratMasukList, suratKeluarList, dokumenList, proposalLpjList, transaksiList, agendaList, kejadianList]);

  const initials = (feed.clientName || 'CL')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4 sm:p-5 space-y-4">
      {/* Client Dashboard Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#0f2b6d] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
            {initials || <Building2 className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                {feed.clientName}
              </h3>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                  hasSyncedData
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {hasSyncedData ? 'Aktif Terhubung' : 'Belum Kirim Data'}
              </span>
            </div>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {username && <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">@{username}</span>}
              {username && <span aria-hidden="true">·</span>}
              <span>{feed.clientDivision || 'Ormawa UIB'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Sinkron: {formatSyncTime(feed.updatedAt)}</span>
              {feed.lastAction && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-600 dark:text-blue-400 font-medium truncate max-w-md">
                    {feed.lastAction}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenModule(feed.clientKey, 'aktivitas')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Semua Data ({totalSemuaUnggahan})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!hasSyncedData && totalSemuaUnggahan === 0}
            onClick={() => exportServerClientsToExcel([feed], username || feed.clientName)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel Client</span>
          </button>
        </div>
      </div>

      {/* 7 KPI Metric Cards matching Dashboard SIAKSI */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2.5 sm:gap-3">
        {metricCards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onOpenModule(feed.clientKey, card.target)}
            className={`text-left bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-3.5 border border-slate-200/90 dark:border-slate-800 transition-colors cursor-pointer flex flex-col justify-between min-w-0 ${card.hoverBorder}`}
          >
            <div className="flex items-center justify-between gap-1.5 mb-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {card.title}
              </span>
              {card.icon}
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base lg:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                {card.value}
              </div>
              <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 mt-1 truncate">
                {card.trend}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Middle Row: Grafik Arus Kas Keuangan (7 cols) + Agenda & Kejadian Penting (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Finance Chart Card */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between relative">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <BarChart2 className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white text-sm leading-tight">
                  Grafik Arus Kas — {feed.clientName}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pemasukan, pengeluaran &amp; saldo kas client
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setChartType('line')}
                  title="Grafik Garis"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    chartType === 'line'
                      ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  <LineChartIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setChartType('bar')}
                  title="Grafik Batang"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    chartType === 'bar'
                      ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen((v) => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span>{period}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {dropdownOpen && (
                  <div className="absolute right-0 mt-1.5 w-44 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1 z-30 text-xs">
                    {(['3 Bulan Terakhir', '6 Bulan Terakhir', '1 Tahun'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setPeriod(opt);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between cursor-pointer ${
                          period === opt
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span>{opt}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Period Summary Strip */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 mb-3 text-xs">
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                <span>Pemasukan Periode</span>
              </div>
              <p className="font-extrabold font-mono tabular-nums text-blue-600 dark:text-blue-400 text-xs sm:text-sm mt-0.5 truncate">
                {formatRupiah(periodTotalIn)}
              </p>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span>Pengeluaran Periode</span>
              </div>
              <p className="font-extrabold font-mono tabular-nums text-amber-600 dark:text-amber-400 text-xs sm:text-sm mt-0.5 truncate">
                {formatRupiah(periodTotalOut)}
              </p>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                <TrendingUp className="w-3 h-3 text-emerald-500 shrink-0" />
                <span>Selisih Periode</span>
              </div>
              <p
                className={`font-extrabold font-mono tabular-nums text-xs sm:text-sm mt-0.5 truncate ${
                  periodNet >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatRupiah(periodNet)}
              </p>
            </div>
          </div>

          {/* SVG Chart or Clean Empty State */}
          {!hasTransactions ? (
            <div className="py-10 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center my-auto">
              <TrendingUp className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Belum ada transaksi kas dari {feed.clientName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Grafik arus kas akan otomatis tergambar setelah client mencatat pemasukan atau pengeluaran.
              </p>
            </div>
          ) : (
            <div className="relative w-full select-none">
              <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
                <defs>
                  <linearGradient id={blueGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id={amberGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {[1, 0.75, 0.5, 0.25, 0].map((ratio) => {
                  const val = maxY * ratio;
                  const y = paddingTop + innerHeight - ratio * innerHeight;
                  return (
                    <g key={ratio}>
                      <text
                        x={paddingLeft - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="text-[10px] fill-slate-400 dark:fill-slate-500 font-mono"
                      >
                        {formatYAxisLabel(val)}
                      </text>
                      <line
                        x1={paddingLeft}
                        y1={y}
                        x2={width - paddingRight}
                        y2={y}
                        stroke="currentColor"
                        className="text-slate-100 dark:text-slate-800"
                        strokeWidth="1.2"
                        strokeDasharray={ratio === 0 ? 'none' : '3 3'}
                      />
                    </g>
                  );
                })}

                {chartData.map((d, i) => {
                  const x = getX(i);
                  const isHovered = hoveredIdx === i;
                  return (
                    <g key={d.key}>
                      <text
                        x={x}
                        y={height - 10}
                        textAnchor="middle"
                        className={`text-[10.5px] font-semibold ${
                          isHovered ? 'fill-blue-600 dark:fill-blue-400 font-bold' : 'fill-slate-500 dark:fill-slate-400'
                        }`}
                      >
                        {d.label}
                      </text>
                      {isHovered && (
                        <line
                          x1={x}
                          y1={paddingTop}
                          x2={x}
                          y2={bottomY}
                          stroke="#3b82f6"
                          strokeWidth="1.5"
                          strokeDasharray="4 4"
                          opacity="0.6"
                        />
                      )}
                    </g>
                  );
                })}

                {chartType === 'line' && (
                  <>
                    {inAreaPath && <path d={inAreaPath} fill={`url(#${blueGradId})`} />}
                    {outAreaPath && <path d={outAreaPath} fill={`url(#${amberGradId})`} />}
                    {inLinePath && (
                      <path
                        d={inLinePath}
                        fill="none"
                        stroke="#2563eb"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {outLinePath && (
                      <path
                        d={outLinePath}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {inPoints.map((pt, i) => (
                      <circle
                        key={`in-${i}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredIdx === i ? 6 : 4}
                        fill="#2563eb"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    ))}
                    {outPoints.map((pt, i) => (
                      <circle
                        key={`out-${i}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredIdx === i ? 6 : 4}
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    ))}
                  </>
                )}

                {chartType === 'bar' &&
                  chartData.map((d, i) => {
                    const centerX = getX(i);
                    const barWidth = Math.max(7, Math.min(18, slotBandWidth * 0.3));
                    const gap = 3;
                    const inBarH = (d.totalIn / maxY) * innerHeight;
                    const outBarH = (d.totalOut / maxY) * innerHeight;
                    const inX = centerX - barWidth - gap / 2;
                    const outX = centerX + gap / 2;
                    return (
                      <g key={`bars-${d.key}`}>
                        <rect
                          x={inX}
                          y={bottomY - Math.max(3, inBarH)}
                          width={barWidth}
                          height={Math.max(3, inBarH)}
                          rx={3}
                          fill="#2563eb"
                          opacity={hoveredIdx === i ? 1 : 0.85}
                        />
                        <rect
                          x={outX}
                          y={bottomY - Math.max(3, outBarH)}
                          width={barWidth}
                          height={Math.max(3, outBarH)}
                          rx={3}
                          fill="#f59e0b"
                          opacity={hoveredIdx === i ? 1 : 0.85}
                        />
                      </g>
                    );
                  })}

                {chartData.map((_, i) => (
                  <rect
                    key={`touch-${i}`}
                    x={getX(i) - slotBandWidth / 2}
                    y={paddingTop}
                    width={slotBandWidth}
                    height={innerHeight + 22}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(hoveredIdx === i ? null : i)}
                  />
                ))}
              </svg>

              {hoveredIdx !== null && chartData[hoveredIdx] && (() => {
                const xPercent = (getX(hoveredIdx) / width) * 100;
                const isNearLeft = xPercent < 28;
                const isNearRight = xPercent > 72;
                const translateX = isNearLeft ? '0%' : isNearRight ? '-100%' : '-50%';
                return (
                  <div
                    className="absolute top-2 z-30 pointer-events-none bg-slate-900/95 text-white rounded-xl px-3 py-2 shadow-xl border border-slate-700 text-[11px]"
                    style={{ left: `${xPercent}%`, transform: `translate(${translateX}, 0)` }}
                  >
                    <p className="font-bold text-center text-slate-200 pb-1 border-b border-slate-700">
                      {chartData[hoveredIdx].fullLabel}
                    </p>
                    <div className="space-y-0.5 mt-1 min-w-[150px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-blue-300 flex items-center gap-1">
                          <ArrowUpRight className="w-3 h-3" /> Masuk
                        </span>
                        <span className="font-mono tabular-nums font-bold">
                          {formatRupiah(chartData[hoveredIdx].totalIn)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-amber-300 flex items-center gap-1">
                          <ArrowDownRight className="w-3 h-3" /> Keluar
                        </span>
                        <span className="font-mono tabular-nums font-bold">
                          {formatRupiah(chartData[hoveredIdx].totalOut)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Agenda & Kejadian Penting Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setScheduleTab('agenda')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    scheduleTab === 'agenda'
                      ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  Agenda ({agendaList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleTab('kejadian')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    scheduleTab === 'kejadian'
                      ? 'bg-white dark:bg-slate-700 text-orange-600 dark:text-white'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  Kejadian ({kejadianList.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => onOpenModule(feed.clientKey, scheduleTab === 'agenda' ? 'agenda' : 'kejadianPenting')}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Detail</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {scheduleTab === 'agenda' ? (
              agendaList.length === 0 ? (
                <div className="py-8 px-4 text-center rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700">
                  <Calendar className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Belum ada rencana agenda
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Agenda kegiatan dari {feed.clientName} akan muncul di sini.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {agendaList.slice(0, 4).map((item) => {
                    const { day, month } = formatDateParts(item.tanggal);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2.5 p-2 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-11 rounded-xl bg-[#e0f2fe] dark:bg-blue-950/60 text-[#0284c7] dark:text-sky-300 flex flex-col items-center justify-center shrink-0">
                            <span className="text-sm font-extrabold font-mono tabular-nums leading-none">{day}</span>
                            <span className="text-[9px] font-bold uppercase mt-0.5">{month}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.judul}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 mt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {item.waktuMulai || '-'}
                              </span>
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3" />
                                {item.lokasi || '-'}
                              </span>
                            </p>
                          </div>
                        </div>
                        <span className="text-[10.5px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                          {item.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )
            ) : kejadianList.length === 0 ? (
              <div className="py-8 px-4 text-center rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700">
                <AlertCircle className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Belum ada catatan kejadian penting
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Laporan kendala atau kejadian penting dari {feed.clientName} akan tampil di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {kejadianList.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {item.namaAgenda || item.namaKegiatan || '-'}
                      </p>
                      <span className="text-[10.5px] font-mono tabular-nums text-slate-400 shrink-0">
                        {item.tanggal || item.tanggalAcara || '-'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-1">
                      Kendala: {item.kendala || '-'} · {item.jumlahPeserta || '-'} peserta
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Uploads Table Scoped Strictly to This Client */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Unggahan Terbaru — {feed.clientName}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Menampilkan hingga 5 unggahan terakhir dari semua menu sidebar client ini.
            </p>
          </div>
          {totalSemuaUnggahan > 0 && (
            <button
              type="button"
              onClick={() => onOpenModule(feed.clientKey, 'aktivitas')}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Lihat Semua ({totalSemuaUnggahan})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recentUploads.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Belum ada data atau berkas yang diunggah oleh {feed.clientName}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-bold">Menu Sidebar</th>
                  <th className="py-2 pr-3 font-bold">Judul / Keterangan</th>
                  <th className="py-2 pr-3 font-bold">Berkas</th>
                  <th className="py-2 pr-3 font-bold">Tanggal</th>
                  <th className="py-2 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentUploads.map((item) => {
                  const imported = isAlreadyInServer(feed, item.importCategory, item.id);
                  const isMpmInbound =
                    item.importCategory === 'suratKeluar' &&
                    isSuratKeluarAddressedToMpm(
                      (feed.suratKeluar || []).find((sk) => sk.id === item.id)?.tujuan
                    );
                  return (
                    <tr
                      key={`${feed.clientKey}-${item.importCategory}-${item.id}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2 pr-3 whitespace-nowrap font-bold text-slate-700 dark:text-slate-300">
                        {item.moduleLabel}
                      </td>
                      <td className="py-2 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{item.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {item.fileName ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 max-w-[160px] truncate">
                            <Paperclip className="w-3 h-3 shrink-0" />
                            <span className="truncate">{item.fileName}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Data Formulir</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap font-mono tabular-nums text-slate-500">
                        {item.date}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPreviewUpload(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px] font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Lihat
                          </button>
                          {(item.fileData || item.fileName || item.textContent) && (
                            <button
                              type="button"
                              onClick={() => onDownloadUpload(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" /> Unduh
                            </button>
                          )}
                          {imported ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />{' '}
                              {isMpmInbound ? 'Tersalin (Surat Masuk)' : 'Tersalin'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onImportRecord(feed, item.importCategory, item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-bold cursor-pointer"
                            >
                              <ArrowDownToLine className="w-3.5 h-3.5" />{' '}
                              {isMpmInbound ? 'Salin ke Surat Masuk' : 'Salin'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
