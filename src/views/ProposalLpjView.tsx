import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Trash2,
  Download,
  FileCheck,
  Eye,
  X,
  Calendar,
  AlertTriangle,
  Maximize2,
  PanelRightOpen,
  LayoutGrid,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRupiah } from '../services/storage';
import { ProposalLpjItem } from '../types';
import { DocumentContentViewer } from '../components/DocumentContentViewer';
import { detectDocumentKind, DocumentKind } from '../services/documentParser';
import { getFileBlob } from '../services/localBlobStore';

interface ProposalLpjViewProps {
  forcedType?: 'Proposal' | 'LPJ';
}

const KIND_BADGE: Record<DocumentKind, { label: string; className: string }> = {
  pdf: {
    label: 'PDF',
    className: 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60',
  },
  word: {
    label: 'WORD',
    className: 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60',
  },
  spreadsheet: {
    label: 'EXCEL',
    className: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
  },
  image: {
    label: 'GAMBAR',
    className: 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60',
  },
  text: {
    label: 'TEKS',
    className: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  },
  fallback: {
    label: 'BERKAS',
    className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
};

export const ProposalLpjView: React.FC<ProposalLpjViewProps> = ({ forcedType }) => {
  const { state, setActiveModal, setCurrentTab, updateProposalStatus, deleteProposalLpj, showToast } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<'Semua' | 'Proposal' | 'LPJ'>(forcedType ?? 'Semua');
  const [viewLayout, setViewLayout] = useState<'split' | 'list'>('split');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<ProposalLpjItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<ProposalLpjItem | null>(null);

  const activeFilterType: 'Semua' | 'Proposal' | 'LPJ' = forcedType ?? selectedType;

  const scopedItems = useMemo(
    () =>
      activeFilterType === 'Semua'
        ? state.proposalLpj
        : state.proposalLpj.filter((item) => item.jenis === activeFilterType),
    [state.proposalLpj, activeFilterType]
  );

  const filteredItems = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return scopedItems.filter((item) => {
      return (
        item.judul.toLowerCase().includes(q) ||
        item.penanggungJawab.toLowerCase().includes(q) ||
        (item.tanggalDiajukan || '').includes(q) ||
        (item.catatan || '').toLowerCase().includes(q) ||
        (item.fileName || '').toLowerCase().includes(q) ||
        (item.textContent || '').toLowerCase().includes(q)
      );
    });
  }, [scopedItems, searchTerm]);

  const prevTopIdRef = useRef<string | null>(scopedItems[0]?.id ?? null);
  const prevLenRef = useRef<number>(scopedItems.length);

  useEffect(() => {
    const topId = scopedItems[0]?.id ?? null;
    if (scopedItems.length > prevLenRef.current && topId && topId !== prevTopIdRef.current) {
      setSelectedItemId(topId);
      setViewLayout('split');
    }
    prevTopIdRef.current = topId;
    prevLenRef.current = scopedItems.length;
  }, [scopedItems]);

  useEffect(() => {
    if (filteredItems.length === 0) {
      setSelectedItemId(null);
      return;
    }
    if (!selectedItemId || !filteredItems.some((item) => item.id === selectedItemId)) {
      setSelectedItemId(filteredItems[0].id);
    }
  }, [filteredItems, selectedItemId]);

  const activeItem = useMemo(
    () => filteredItems.find((item) => item.id === selectedItemId) || filteredItems[0] || null,
    [filteredItems, selectedItemId]
  );

  const totalProposalCount = state.proposalLpj.filter((p) => p.jenis === 'Proposal').length;
  const totalLpjCount = state.proposalLpj.filter((p) => p.jenis === 'LPJ').length;

  const totalAnggaran = scopedItems.reduce((acc, curr) => acc + curr.anggaranDiajukan, 0);
  const disetujuiAnggaran = scopedItems
    .filter((p) => p.status === 'Disetujui Ketua' || p.status === 'Selesai')
    .reduce((acc, curr) => acc + curr.anggaranDisetujui, 0);

  const isLpjView = activeFilterType === 'LPJ';
  const isProposalView = activeFilterType === 'Proposal';

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Disetujui Ketua':
      case 'Selesai':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300';
      case 'Review Bendahara':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300';
      case 'Review Sekretaris':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300';
      case 'Revisi':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300';
      default:
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800';
    }
  };

  const handleDownloadFile = async (item: ProposalLpjItem) => {
    const targetFileName = item.fileName || `${item.jenis}_${item.judul.trim().replace(/[\/\\]/g, '_')}.txt`;
    const effectiveData = item.fileData || (await getFileBlob(item.id)) || '';

    if (effectiveData && effectiveData.startsWith('data:')) {
      const link = document.createElement('a');
      link.href = effectiveData;
      link.download = targetFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Download Berhasil', `Berkas ${targetFileName} berhasil diunduh.`, 'success');
    } else {
      const content =
        item.textContent ||
        `===============================================================\nDOKUMEN ${item.jenis.toUpperCase()} KEGIATAN\n===============================================================\n\nNama Kegiatan     : ${item.judul}\nJenis Dokumen     : ${item.jenis}\nTanggal Pengajuan : ${item.tanggalDiajukan}\nAnggaran Diajukan : ${formatRupiah(item.anggaranDiajukan)}\nPenanggung Jawab  : ${item.penanggungJawab}\nStatus            : ${item.status}\n\nCatatan:\n${item.catatan || '-'}`;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const downloadName = targetFileName.endsWith('.pdf') ? targetFileName.replace('.pdf', '.txt') : targetFileName;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Download Berhasil', `Berkas ${downloadName} berhasil diunduh.`, 'success');
    }
  };

  const handleConfirmDelete = () => {
    if (!itemToDelete) return;
    deleteProposalLpj(itemToDelete.id);
    if (previewItem?.id === itemToDelete.id) setPreviewItem(null);
    showToast('Dokumen Dihapus', `${itemToDelete.jenis} "${itemToDelete.judul}" telah dihapus.`, 'info');
    setItemToDelete(null);
  };

  const renderViewerBody = (item: ProposalLpjItem) => {
    const hasUploadedContent = Boolean(item.fileData || item.fileName || item.textContent || item.fileUrl);
    if (hasUploadedContent) {
      return (
        <DocumentContentViewer
          doc={{
            id: item.id,
            judul: item.judul,
            fileName: item.fileName,
            fileData: item.fileData,
            fileType: item.fileType,
            textContent: item.textContent,
            fileUrl: item.fileUrl,
            tanggalUpload: item.tanggalDiajukan,
            ukuranFile: item.ukuranFile,
          }}
          fullContent
          onDownload={() => handleDownloadFile(item)}
        />
      );
    }

    return (
      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
        <p className="font-bold text-slate-800 dark:text-slate-100">
          Belum ada file dokumen yang diunggah pada pengajuan {item.jenis} ini.
        </p>
        <p className="text-slate-500 dark:text-slate-400">
          Catatan: {item.catatan || '-'}
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-10 sm:pb-12 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center border shrink-0 ${
                isLpjView
                  ? 'bg-blue-600/10 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                  : 'bg-purple-600/10 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800'
              }`}
            >
              {isLpjView ? (
                <FileCheck className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
              ) : (
                <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />
              )}
            </div>
            <h2 className="text-base sm:text-lg md:text-xl font-bold text-slate-900 dark:text-white leading-tight">
              {isProposalView
                ? 'Monitoring Proposal Kegiatan'
                : isLpjView
                ? 'Monitoring LPJ Kegiatan'
                : 'Monitoring Proposal Kegiatan & LPJ'}
            </h2>
            <span
              className={`text-[10.5px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                isLpjView
                  ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200/60 dark:border-blue-800'
                  : 'bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200/60 dark:border-purple-800'
              }`}
            >
              {scopedItems.length} Berkas
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Total Anggaran {isLpjView ? 'LPJ' : isProposalView ? 'Proposal' : 'Diajukan'}:{' '}
            <strong className="text-slate-800 dark:text-slate-200">{formatRupiah(totalAnggaran)}</strong> • Disetujui:{' '}
            <strong className="text-emerald-600">{formatRupiah(disetujuiAnggaran)}</strong> • Berkas tampil penuh tanpa batas halaman
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveModal('input-proposal')}
            className="px-3.5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-purple-600/25 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Input Proposal</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('input-lpj')}
            className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/25 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Input LPJ</span>
          </button>
        </div>
      </div>

      {/* Search & Switch Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder={
              isProposalView
                ? 'Cari judul proposal, PIC, atau isi berkas...'
                : isLpjView
                ? 'Cari judul LPJ, PIC, atau isi berkas...'
                : 'Cari judul proposal / LPJ, PIC, atau isi berkas...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {forcedType ? (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentTab('proposal')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    forcedType === 'Proposal'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Proposal ({totalProposalCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentTab('lpj')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    forcedType === 'LPJ'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>LPJ ({totalLpjCount})</span>
                </button>
              </>
            ) : (
              (['Semua', 'Proposal', 'LPJ'] as const).map((tp) => (
                <button
                  type="button"
                  key={tp}
                  onClick={() => setSelectedType(tp)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    selectedType === tp
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {tp}
                </button>
              ))
            )}
          </div>

          <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewLayout('split')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                viewLayout === 'split'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              <PanelRightOpen className="w-3.5 h-3.5" /> Lihat Isi Langsung
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                viewLayout === 'list'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Daftar Kartu
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 mx-auto border ${
              isLpjView
                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 border-blue-100 dark:border-blue-800'
                : 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 border-purple-100 dark:border-purple-800'
            }`}
          >
            {isLpjView ? <FileCheck className="w-6 h-6 text-blue-600" /> : <FileText className="w-6 h-6 text-purple-600" />}
          </div>
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            {scopedItems.length === 0
              ? isProposalView
                ? 'Belum Ada Proposal Kegiatan'
                : isLpjView
                ? 'Belum Ada LPJ Kegiatan'
                : 'Belum Ada Proposal atau LPJ'
              : 'Tidak Ada Dokumen yang Sesuai'}
          </h4>
          <p className="text-xs text-slate-400 mt-1 mb-4 max-w-sm mx-auto">
            {scopedItems.length === 0
              ? isProposalView
                ? 'Klik tombol di bawah untuk mengunggah dan mengajukan proposal kegiatan pertama.'
                : isLpjView
                ? 'Klik tombol di bawah untuk mengunggah Laporan Pertanggungjawaban (LPJ) pertama.'
                : 'Mulai ajukan proposal kegiatan baru atau unggah LPJ beserta filenya agar isinya dapat dilihat penuh.'
              : 'Tidak ada dokumen yang cocok dengan pencarian Anda.'}
          </p>
          {scopedItems.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {!isLpjView && (
                <button
                  type="button"
                  onClick={() => setActiveModal('input-proposal')}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs inline-flex items-center gap-1.5 shadow-md shadow-purple-600/30 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Ajukan Proposal Pertama
                </button>
              )}
              {!isProposalView && (
                <button
                  type="button"
                  onClick={() => setActiveModal('input-lpj')}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs inline-flex items-center gap-1.5 shadow-md shadow-blue-600/30 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Input LPJ Pertama
                </button>
              )}
            </div>
          )}
        </div>
      ) : viewLayout === 'split' ? (
        /* Split View matching Arsip Organisasi: Left list + Right full uncapped DocumentContentViewer */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 xl:col-span-4 space-y-2.5 lg:max-h-[820px] lg:overflow-y-auto pr-0.5">
            {filteredItems.map((item) => {
              const kind = detectDocumentKind(item);
              const badge = KIND_BADGE[kind];
              const isSelected = activeItem?.id === item.id;

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedItemId(item.id)}
                  className={`rounded-2xl p-4 border transition-all cursor-pointer space-y-2.5 ${
                    isSelected
                      ? 'bg-purple-50/70 dark:bg-purple-950/25 border-purple-400 dark:border-purple-700 shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-purple-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                          item.jenis === 'Proposal'
                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                            : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        }`}
                      >
                        {item.jenis}
                      </span>
                      {item.fileName && (
                        <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${badge.className}`}>
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold shrink-0 ${getStatusColor(item.status)}`}>
                      {item.status}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm leading-snug line-clamp-2">
                      {item.judul}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      PIC: {item.penanggungJawab} • {formatRupiah(item.anggaranDiajukan)}
                    </p>
                    {item.fileName && (
                      <p className="text-[10.5px] font-mono text-slate-400 truncate mt-0.5">
                        {item.fileName} {item.ukuranFile ? `(${item.ukuranFile})` : ''}
                      </p>
                    )}
                  </div>

                  <div
                    className="flex items-center justify-between pt-1 text-[10.5px] text-slate-500 dark:text-slate-400"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-purple-500" />
                      {item.tanggalDiajukan}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                        title="Perbesar Layar Penuh"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadFile(item)}
                        className="p-1.5 rounded-lg text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
                        title="Unduh Berkas"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setItemToDelete(item)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {activeItem && (
            <div className="lg:col-span-7 xl:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="px-5 py-4 bg-[#0a1738] text-white flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-purple-400/20 text-purple-200 text-[10px] font-bold">
                      {activeItem.jenis} • Isi Dokumen Penuh
                    </span>
                    <span className="text-[10.5px] text-blue-200/80 font-mono">
                      {activeItem.tanggalDiajukan} • {formatRupiah(activeItem.anggaranDiajukan)}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm sm:text-base text-white truncate">
                    {activeItem.judul}
                  </h3>
                  <p className="text-[11px] text-blue-200/80 truncate">
                    PJ: {activeItem.penanggungJawab}
                    {activeItem.fileName ? ` • ${activeItem.fileName}` : ''}
                    {activeItem.ukuranFile ? ` (${activeItem.ukuranFile})` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={activeItem.status}
                    onChange={(e) => updateProposalStatus(activeItem.id, e.target.value as ProposalLpjItem['status'])}
                    className="text-[11px] font-bold py-1.5 px-2.5 rounded-xl bg-white/10 border border-white/20 text-white cursor-pointer [&>option]:text-slate-900"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Review Sekretaris">Review Sekretaris</option>
                    <option value="Review Bendahara">Review Bendahara</option>
                    <option value="Disetujui Ketua">Disetujui Ketua</option>
                    <option value="Revisi">Revisi</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(activeItem)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="Tampilkan dalam Modal Layar Penuh"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Perbesar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadFile(activeItem)}
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh</span>
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {activeItem.catatan && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-bold text-slate-500 dark:text-slate-400 mr-1.5">Catatan:</span>
                    {activeItem.catatan}
                  </div>
                )}
                {renderViewerBody(activeItem)}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Classic Cards List View */
        <div className="space-y-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-slate-800 shadow-xs hover:border-purple-300 dark:hover:border-purple-800 transition-all"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        item.jenis === 'Proposal'
                          ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60'
                          : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60'
                      }`}
                    >
                      {item.jenis}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-purple-500" /> Tanggal: {item.tanggalDiajukan}
                    </span>
                    {item.fileName && (
                      <span className="text-[11px] font-mono text-slate-400">
                        • {item.fileName} {item.ukuranFile ? `(${item.ukuranFile})` : ''}
                      </span>
                    )}
                  </div>

                  <h3
                    onClick={() => setPreviewItem(item)}
                    className="font-bold text-sm sm:text-base text-slate-900 dark:text-white hover:text-purple-600 cursor-pointer transition-colors"
                    title="Klik untuk melihat isi berkas penuh"
                  >
                    {item.judul}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                    PIC: <strong className="text-slate-700 dark:text-slate-300">{item.penanggungJawab}</strong>
                    {item.catatan ? ` • ${item.catatan}` : ''}
                  </p>
                </div>

                {/* Budget & Status Block */}
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0 justify-between md:justify-end">
                  <div className="text-left md:text-right">
                    <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                      Anggaran Diajukan
                    </span>
                    <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      {formatRupiah(item.anggaranDiajukan)}
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(item.status)}`}>
                      {item.status}
                    </span>

                    <div className="flex items-center gap-1.5 pt-1">
                      <select
                        value={item.status}
                        onChange={(e) => updateProposalStatus(item.id, e.target.value as ProposalLpjItem['status'])}
                        className="text-[11px] font-semibold py-1 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <option value="Draft">Draft</option>
                        <option value="Review Sekretaris">Review Sekretaris</option>
                        <option value="Review Bendahara">Review Bendahara</option>
                        <option value="Disetujui Ketua">Disetujui Ketua</option>
                        <option value="Revisi">Revisi</option>
                        <option value="Selesai">Selesai</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors border border-blue-200/60 dark:border-blue-900"
                        title="Lihat Isi Berkas Penuh"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat Isi</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadFile(item)}
                        className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 cursor-pointer transition-colors"
                        title="Unduh Berkas ke Komputer"
                      >
                        <Download className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setItemToDelete(item)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                        title="Hapus Proposal/LPJ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Direct Full Content Viewer Modal for Proposal & LPJ */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-5xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 bg-[#0a1738] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0 pr-4">
                <div className="w-8 h-8 rounded-xl bg-purple-600/40 border border-purple-400/40 flex items-center justify-center text-purple-200 shrink-0">
                  <Eye className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base leading-tight truncate text-white">
                    {previewItem.judul}
                  </h3>
                  <p className="text-[11px] text-blue-200/80 truncate">
                    {previewItem.jenis} • Tanggal: {previewItem.tanggalDiajukan} • Anggaran: {formatRupiah(previewItem.anggaranDiajukan)}
                    {previewItem.fileName ? ` • ${previewItem.fileName}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadFile(previewItem)}
                  className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                  title="Unduh Berkas"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Unduh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  title="Tutup"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs">
              {renderViewerBody(previewItem)}
            </div>

            <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Penanggung Jawab: <strong className="text-slate-700 dark:text-slate-300">{previewItem.penanggungJawab}</strong>
              </span>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-slate-800 hover:bg-slate-800 font-semibold text-xs cursor-pointer transition-all"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Delete Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="p-6">
              <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center mb-4 border border-red-200 dark:border-red-900/50">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Hapus {itemToDelete.jenis}?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Apakah Anda yakin ingin menghapus {itemToDelete.jenis.toLowerCase()} berikut?
              </p>
              <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <div className="font-bold text-purple-600 dark:text-purple-400">{itemToDelete.judul}</div>
                <div className="text-slate-500 text-[11px]">Tanggal: {itemToDelete.tanggalDiajukan} • Anggaran: {formatRupiah(itemToDelete.anggaranDiajukan)}</div>
                {itemToDelete.fileName && (
                  <div className="text-slate-400 text-[10.5px] font-mono truncate">{itemToDelete.fileName}</div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 font-medium text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-red-600/30 transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Ya, Hapus Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
