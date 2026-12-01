import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderArchive,
  Plus,
  Search,
  FileText,
  Download,
  Trash2,
  Calendar,
  Eye,
  X,
  AlertTriangle,
  Maximize2,
  PanelRightOpen,
  LayoutGrid,
  FileSpreadsheet,
  Image as ImageIcon,
  FileCode,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DokumenOrganisasiItem } from '../types';
import { DocumentContentViewer } from '../components/DocumentContentViewer';
import { decodeTextDataUrl, detectDocumentKind, DocumentKind } from '../services/documentParser';
import { getFileBlob } from '../services/localBlobStore';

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

const renderKindIcon = (kind: DocumentKind) => {
  switch (kind) {
    case 'spreadsheet':
      return <FileSpreadsheet className="w-4 h-4" />;
    case 'image':
      return <ImageIcon className="w-4 h-4" />;
    case 'text':
      return <FileCode className="w-4 h-4" />;
    default:
      return <FileText className="w-4 h-4" />;
  }
};

export const ArsipDokumenView: React.FC = () => {
  const { state, setActiveModal, deleteDokumen, showToast } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [viewLayout, setViewLayout] = useState<'split' | 'grid'>('split');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [previewModalDoc, setPreviewModalDoc] = useState<DokumenOrganisasiItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<DokumenOrganisasiItem | null>(null);

  const filteredDocs = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return state.dokumen.filter((doc) => {
      return (
        doc.judul.toLowerCase().includes(q) ||
        (doc.tanggalUpload || '').includes(q) ||
        (doc.fileName || '').toLowerCase().includes(q) ||
        (doc.textContent || '').toLowerCase().includes(q)
      );
    });
  }, [state.dokumen, searchTerm]);

  const prevTopDocIdRef = useRef<string | null>(state.dokumen[0]?.id ?? null);
  const prevDocLengthRef = useRef<number>(state.dokumen.length);

  useEffect(() => {
    const topId = state.dokumen[0]?.id ?? null;
    if (
      state.dokumen.length > prevDocLengthRef.current &&
      topId &&
      topId !== prevTopDocIdRef.current
    ) {
      setSelectedDocId(topId);
      setViewLayout('split');
    }
    prevTopDocIdRef.current = topId;
    prevDocLengthRef.current = state.dokumen.length;
  }, [state.dokumen]);

  useEffect(() => {
    if (filteredDocs.length === 0) {
      setSelectedDocId(null);
      return;
    }
    if (!selectedDocId || !filteredDocs.some((d) => d.id === selectedDocId)) {
      setSelectedDocId(filteredDocs[0].id);
    }
  }, [filteredDocs, selectedDocId]);

  const activeDoc = useMemo(
    () => filteredDocs.find((d) => d.id === selectedDocId) || filteredDocs[0] || null,
    [filteredDocs, selectedDocId]
  );

  const handleDownloadDoc = async (doc: DokumenOrganisasiItem) => {
    const targetFileName = doc.fileName || `${doc.judul.trim().replace(/[\/\\]/g, '_')}.txt`;
    const effectiveData = doc.fileData || (await getFileBlob(doc.id)) || '';

    if (effectiveData && effectiveData.startsWith('data:')) {
      const link = document.createElement('a');
      link.href = effectiveData;
      link.download = targetFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Download Berhasil', `Berkas ${targetFileName} berhasil diunduh.`, 'success');
      return;
    }

    if (doc.fileUrl && doc.fileUrl.startsWith('/')) {
      try {
        const resp = await fetch(doc.fileUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = targetFileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          showToast('Download Berhasil', `Berkas ${targetFileName} berhasil diunduh.`, 'success');
          return;
        }
      } catch (err) {
        console.warn('Static asset download fallback:', err);
      }
    }

    const content =
      doc.textContent ||
      `ARSIP DOKUMEN RESMI ORGANISASI\n\nJudul: ${doc.judul}\nTanggal Unggah: ${doc.tanggalUpload}\nDiupload Oleh: ${doc.diuploadOleh || 'Pengurus'}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const downloadName = targetFileName.endsWith('.pdf')
      ? targetFileName.replace('.pdf', '.txt')
      : targetFileName;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Download Berhasil', `Berkas ${downloadName} berhasil diunduh.`, 'success');
  };

  const handleConfirmDelete = () => {
    if (!itemToDelete) return;
    deleteDokumen(itemToDelete.id);
    if (previewModalDoc?.id === itemToDelete.id) setPreviewModalDoc(null);
    showToast('Dokumen Dihapus', `Dokumen "${itemToDelete.judul}" telah dihapus dari arsip.`, 'info');
    setItemToDelete(null);
  };

  const getCardSnippet = (doc: DokumenOrganisasiItem): string => {
    const raw = (doc.textContent || decodeTextDataUrl(doc.fileData) || '').trim();
    if (!raw) return '';
    return raw.replace(/\s+/g, ' ').slice(0, 160);
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-10 sm:pb-12 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500/10 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-200 dark:border-amber-800 shrink-0">
              <FolderArchive className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500" />
            </div>
            <h2 className="text-base sm:text-lg md:text-xl font-bold text-slate-900 dark:text-white leading-tight">
              Arsip Organisasi
            </h2>
            <span className="text-[10.5px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800">
              {state.dokumen.length} Dokumen
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Isi dokumen PDF, Word, Excel, gambar, dan teks dapat langsung dibaca di layar atau diunduh kapan saja
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveModal('upload-dokumen')}
          className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-md shadow-amber-600/30 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Unggah Dokumen Baru
        </button>
      </div>

      {/* Search & Layout Switcher */}
      <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="Cari judul, nama berkas, atau isi teks dokumen..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-medium"
          />
        </div>

        <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 self-start sm:self-auto shrink-0">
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
            onClick={() => setViewLayout('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              viewLayout === 'grid'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Grid Kartu
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredDocs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto mb-3 border border-amber-100 dark:border-amber-800">
            <FolderArchive className="w-6 h-6 text-amber-500" />
          </div>
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            {state.dokumen.length === 0 ? 'Arsip Organisasi Masih Kosong' : 'Tidak Ada Dokumen yang Sesuai'}
          </h4>
          <p className="text-xs text-slate-400 mt-1 mb-4 max-w-sm mx-auto">
            {state.dokumen.length === 0
              ? 'Mulai unggah dokumen PDF, Word, Excel, gambar, atau teks agar isinya langsung tampil dan dapat dibaca.'
              : 'Tidak ada dokumen arsip yang cocok dengan pencarian Anda.'}
          </p>
          {state.dokumen.length === 0 && (
            <button
              type="button"
              onClick={() => setActiveModal('upload-dokumen')}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs inline-flex items-center gap-1.5 shadow-md shadow-amber-600/30 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Unggah Dokumen Pertama
            </button>
          )}
        </div>
      ) : viewLayout === 'split' ? (
        /* Split View: Left Document List + Right Direct Content Reader */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Selectable Document List */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-2.5 lg:max-h-[760px] lg:overflow-y-auto pr-0.5">
            {filteredDocs.map((doc) => {
              const kind = detectDocumentKind(doc);
              const badge = KIND_BADGE[kind];
              const isSelected = activeDoc?.id === doc.id;
              const snippet = getCardSnippet(doc);

              return (
                <div
                  key={doc.id}
                  onClick={() => setSelectedDocId(doc.id)}
                  className={`rounded-2xl p-4 border transition-all cursor-pointer space-y-2.5 ${
                    isSelected
                      ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-400 dark:border-amber-700 shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-amber-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-amber-600 text-white'
                            : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {renderKindIcon(kind)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm leading-snug line-clamp-2">
                          {doc.judul}
                        </h4>
                        <p className="text-[10.5px] font-mono text-slate-400 truncate mt-0.5">
                          {doc.fileName || 'Dokumen'}
                        </p>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border shrink-0 ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Direct mini preview inside card */}
                  {kind === 'image' && doc.fileData ? (
                    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 h-28 flex items-center justify-center">
                      <img
                        src={doc.fileData}
                        alt={doc.judul}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : snippet ? (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 rounded-xl p-2.5 line-clamp-3 leading-relaxed font-mono">
                      {snippet}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-between pt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-amber-500" />
                      {doc.tanggalUpload}
                      {doc.ukuranFile ? ` • ${doc.ukuranFile}` : ''}
                    </span>
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewModalDoc(doc)}
                        className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                        title="Perbesar Layar Penuh"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadDoc(doc)}
                        className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                        title="Unduh Dokumen"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setItemToDelete(doc)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 cursor-pointer"
                        title="Hapus Dokumen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Inline Direct Document Content Reader */}
          {activeDoc && (
            <div className="lg:col-span-7 xl:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden lg:sticky lg:top-4">
              <div className="px-5 py-4 bg-[#0a1738] text-white flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[10px] font-bold">
                      Isi Dokumen Langsung
                    </span>
                    <span className="text-[10.5px] text-blue-200/80 font-mono">
                      {activeDoc.tanggalUpload}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm sm:text-base text-white truncate">
                    {activeDoc.judul}
                  </h3>
                  <p className="text-[11px] text-blue-200/80 truncate">
                    {activeDoc.fileName || 'Dokumen Organisasi'} • {activeDoc.ukuranFile || '-'}
                    {activeDoc.diuploadOleh ? ` • Diunggah: ${activeDoc.diuploadOleh}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewModalDoc(activeDoc)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="Tampilkan dalam Modal Layar Penuh"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Perbesar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadDoc(activeDoc)}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh</span>
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <DocumentContentViewer
                  doc={activeDoc}
                  fullContent
                  onDownload={() => handleDownloadDoc(activeDoc)}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Grid View with Inline Preview Snippets */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDocs.map((doc) => {
            const kind = detectDocumentKind(doc);
            const badge = KIND_BADGE[kind];
            const snippet = getCardSnippet(doc);

            return (
              <div
                key={doc.id}
                className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div
                      onClick={() => setPreviewModalDoc(doc)}
                      className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 cursor-pointer group-hover:scale-105 transition-transform"
                      title="Klik untuk melihat isi dokumen langsung"
                    >
                      {renderKindIcon(kind)}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.className}`}>
                        {badge.label}
                      </span>
                      {doc.ukuranFile && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                          {doc.ukuranFile}
                        </span>
                      )}
                    </div>
                  </div>

                  <h4
                    onClick={() => setPreviewModalDoc(doc)}
                    className="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2 mb-1.5 group-hover:text-amber-600 transition-colors cursor-pointer"
                    title="Klik untuk melihat isi dokumen langsung"
                  >
                    {doc.judul}
                  </h4>

                  {doc.fileName && (
                    <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate mb-3">
                      {doc.fileName}
                    </p>
                  )}

                  {kind === 'image' && doc.fileData ? (
                    <div
                      onClick={() => setPreviewModalDoc(doc)}
                      className="mb-3 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 h-32 cursor-pointer"
                    >
                      <img src={doc.fileData} alt={doc.judul} className="w-full h-full object-cover" />
                    </div>
                  ) : snippet ? (
                    <div
                      onClick={() => setPreviewModalDoc(doc)}
                      className="mb-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 font-mono line-clamp-3 leading-relaxed cursor-pointer"
                    >
                      {snippet}
                    </div>
                  ) : null}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-amber-500" /> Tanggal Unggah:
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {doc.tanggalUpload}
                    </span>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewModalDoc(doc)}
                      className="flex-1 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-blue-200/60 dark:border-blue-900"
                    >
                      <Eye className="w-3.5 h-3.5" /> Lihat Isi
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadDoc(doc)}
                      className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm shadow-amber-600/30 transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Unduh
                    </button>

                    <button
                      type="button"
                      onClick={() => setItemToDelete(doc)}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Hapus Dokumen"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Content Viewer Modal */}
      {previewModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-4xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 bg-[#0a1738] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0 pr-4">
                <div className="w-8 h-8 rounded-xl bg-amber-500/30 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Eye className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base leading-tight truncate text-white">
                    {previewModalDoc.judul}
                  </h3>
                  <p className="text-[11px] text-blue-200/80 truncate">
                    Tanggal Unggah: {previewModalDoc.tanggalUpload} • {previewModalDoc.fileName || 'Berkas Dokumen'} ({previewModalDoc.ukuranFile || '-'})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadDoc(previewModalDoc)}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Unduh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModalDoc(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  title="Tutup"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs">
              <DocumentContentViewer
                doc={previewModalDoc}
                fullContent
                onDownload={() => handleDownloadDoc(previewModalDoc)}
              />
            </div>

            <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Dokumen resmi tersimpan dalam Arsip Organisasi
              </span>
              <button
                type="button"
                onClick={() => setPreviewModalDoc(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-slate-800 hover:bg-slate-800 font-semibold text-xs cursor-pointer transition-all"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="p-6">
              <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center mb-4 border border-red-200 dark:border-red-900/50">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Hapus Dokumen Arsip?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Apakah Anda yakin ingin menghapus dokumen berikut dari Arsip Organisasi?
              </p>
              <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <div className="font-bold text-amber-600 dark:text-amber-400">{itemToDelete.judul}</div>
                <div className="text-slate-500 text-[11px]">Tanggal Unggah: {itemToDelete.tanggalUpload}</div>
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
