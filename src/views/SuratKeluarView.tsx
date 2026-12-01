import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Search,
  Plus,
  Trash2,
  Eye,
  X,
  Download,
  FileText,
  AlertTriangle,
  Printer,
  Maximize2,
  Paperclip,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SuratKeluarItem } from '../types';
import { exportSuratKeluarToExcel, exportSuratKeluarToCSV } from '../services/storage';
import { PrintA4SuratKeluarModal } from '../components/modals/PrintA4SuratKeluarModal';
import { DocumentContentViewer } from '../components/DocumentContentViewer';
import { getFileBlob } from '../services/localBlobStore';

export const SuratKeluarView: React.FC = () => {
  const {
    state,
    kopSurat,
    setActiveModal,
    deleteSuratKeluar,
    showToast,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [focusedLetterId, setFocusedLetterId] = useState<string | null>(null);
  const [selectedLetter, setSelectedLetter] = useState<SuratKeluarItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<SuratKeluarItem | null>(null);
  const [isPrintA4Open, setIsPrintA4Open] = useState(false);

  const filteredLetters = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return state.suratKeluar.filter((item) => {
      return (
        item.nomorSurat.toLowerCase().includes(q) ||
        item.tujuan.toLowerCase().includes(q) ||
        item.perihal.toLowerCase().includes(q) ||
        (item.keterangan || '').toLowerCase().includes(q) ||
        (item.tanggalSurat || item.tanggalKirim || '').includes(q) ||
        (item.fileName || '').toLowerCase().includes(q) ||
        (item.textContent || '').toLowerCase().includes(q)
      );
    });
  }, [state.suratKeluar, searchTerm]);

  const prevTopIdRef = useRef<string | null>(state.suratKeluar[0]?.id ?? null);
  const prevLenRef = useRef<number>(state.suratKeluar.length);

  useEffect(() => {
    const topId = state.suratKeluar[0]?.id ?? null;
    if (state.suratKeluar.length > prevLenRef.current && topId && topId !== prevTopIdRef.current) {
      setFocusedLetterId(topId);
    }
    prevTopIdRef.current = topId;
    prevLenRef.current = state.suratKeluar.length;
  }, [state.suratKeluar]);

  useEffect(() => {
    if (filteredLetters.length === 0) {
      setFocusedLetterId(null);
      return;
    }
    if (!focusedLetterId || !filteredLetters.some((item) => item.id === focusedLetterId)) {
      const firstWithFile = filteredLetters.find((item) => item.fileData || item.fileName || item.textContent);
      setFocusedLetterId((firstWithFile || filteredLetters[0]).id);
    }
  }, [filteredLetters, focusedLetterId]);

  const activeLetter = useMemo(
    () => filteredLetters.find((item) => item.id === focusedLetterId) || filteredLetters[0] || null,
    [filteredLetters, focusedLetterId]
  );

  const hasFileAttachment = (letter: SuratKeluarItem) =>
    Boolean(letter.fileData || letter.fileName || letter.textContent || letter.fileUrl);

  const handleDownloadAttachment = async (letter: SuratKeluarItem) => {
    const targetFileName =
      letter.fileName || `Surat_Keluar_${(letter.nomorSurat || letter.id).replace(/[\/\\]/g, '_')}.txt`;
    const effectiveData = letter.fileData || (await getFileBlob(letter.id)) || '';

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
        letter.textContent ||
        `SURAT KELUAR\nNomor Surat: ${letter.nomorSurat || '-'}\nTujuan: ${letter.tujuan}\nTanggal Surat: ${letter.tanggalSurat || letter.tanggalKirim}\nPerihal: ${letter.perihal}\nKeterangan: ${letter.keterangan || '-'}`;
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
    }
  };

  const handleDownloadExcel = () => {
    if (state.suratKeluar.length === 0) {
      showToast('Spreadsheet Kosong', 'Belum ada data surat keluar untuk diunduh.', 'warning');
      return;
    }
    const filename = `Buku_Agenda_Surat_Keluar_A4_${new Date().toISOString().split('T')[0]}.xlsx`;
    exportSuratKeluarToExcel(state.suratKeluar, filename, kopSurat);
    showToast('Download Berhasil', `Spreadsheet ${filename} berhasil diunduh dalam format A4 siap cetak.`, 'success');
  };

  const handleDownloadCSV = () => {
    if (state.suratKeluar.length === 0) {
      showToast('Spreadsheet Kosong', 'Belum ada data surat keluar untuk diunduh.', 'warning');
      return;
    }
    const filename = `Surat_Keluar_${new Date().toISOString().split('T')[0]}.csv`;
    exportSuratKeluarToCSV(state.suratKeluar, filename);
    showToast('Download Berhasil', `File CSV ${filename} berhasil diunduh.`, 'success');
  };

  const handleConfirmDelete = () => {
    if (!itemToDelete) return;
    deleteSuratKeluar(itemToDelete.id);
    if (selectedLetter?.id === itemToDelete.id) setSelectedLetter(null);
    showToast('Surat Berhasil Dihapus', `Surat ${itemToDelete.nomorSurat} telah dihapus dari spreadsheet.`, 'info');
    setItemToDelete(null);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-600/10 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200 dark:border-blue-800 shrink-0">
              <FileSpreadsheet className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </div>
            <h2 className="text-base sm:text-lg md:text-xl font-bold text-slate-900 dark:text-white leading-tight">
              Buku Agenda Surat Keluar
            </h2>
            <span className="text-[10.5px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800">
              {state.suratKeluar.length} Baris Data
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
            Data surat keluar beserta berkas yang diunggah otomatis masuk ke spreadsheet dan dapat langsung dilihat penuh isinya:
            <span className="font-semibold text-slate-700 dark:text-slate-300 ml-1">
              No, Tanggal Surat, No Surat, Dikirim Kepada (Tujuan), Perihal Isi Surat, Keterangan.
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadExcel}
            title="Unduh seluruh data surat keluar ke Excel (.xlsx) dengan tata letak A4"
            className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Excel A4 (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPrintA4Open(true)}
            title="Lihat format dokumen A4 rapi siap cetak & simpan PDF"
            className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-blue-600/20 transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Unduh Format A4</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCSV}
            title="Unduh data dalam format CSV"
            className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-200/80 dark:border-slate-700"
          >
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            <span>Unduh .CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('input-surat-keluar')}
            className="px-4 py-2.5 rounded-xl bg-[#0a1738] hover:bg-[#122452] text-white font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-slate-900/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Surat Keluar</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Cari nomor surat, tujuan, perihal, nama berkas, atau isi surat..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium"
          />
        </div>
      </div>

      {/* Spreadsheet Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-blue-50/60 dark:bg-slate-850 border-b border-blue-100 dark:border-slate-800 text-blue-950 dark:text-blue-300 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3.5 w-12 text-center border-r border-blue-100/50 dark:border-slate-800">
                  No
                </th>
                <th className="py-3 px-4 whitespace-nowrap border-r border-blue-100/50 dark:border-slate-800">
                  Tanggal Surat
                </th>
                <th className="py-3 px-4 whitespace-nowrap border-r border-blue-100/50 dark:border-slate-800">
                  No Surat
                </th>
                <th className="py-3 px-4 border-r border-blue-100/50 dark:border-slate-800">
                  Dikirim Kepada / Tujuan
                </th>
                <th className="py-3 px-4 border-r border-blue-100/50 dark:border-slate-800">
                  Perihal Isi Surat
                </th>
                <th className="py-3 px-4 border-r border-blue-100/50 dark:border-slate-800">
                  Keterangan
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredLetters.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center mb-3 border border-blue-100 dark:border-blue-800">
                        <FileSpreadsheet className="w-6 h-6 text-blue-600" />
                      </div>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                        {state.suratKeluar.length === 0
                          ? 'Spreadsheet Surat Keluar Masih Kosong'
                          : 'Tidak Ada Surat Keluar yang Sesuai'}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 mb-4 text-center">
                        {state.suratKeluar.length === 0
                          ? 'Mulai input data surat keluar baru beserta berkasnya untuk otomatis dicatat ke spreadsheet.'
                          : 'Tidak ada surat keluar yang cocok dengan pencarian Anda.'}
                      </p>
                      {state.suratKeluar.length === 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveModal('input-surat-keluar')}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-blue-600/30 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" /> Buat Surat Keluar Pertama
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLetters.map((letter, index) => {
                  const isFocused = activeLetter?.id === letter.id;
                  return (
                    <tr
                      key={letter.id}
                      onClick={() => setFocusedLetterId(letter.id)}
                      className={`cursor-pointer transition-colors ${
                        isFocused
                          ? 'bg-blue-50/70 dark:bg-blue-950/20'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-3 px-3.5 text-center font-bold text-slate-400 border-r border-slate-100 dark:border-slate-800">
                        {index + 1}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                        {letter.tanggalSurat || letter.tanggalKirim}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono font-bold text-blue-600 dark:text-blue-400 border-r border-slate-100 dark:border-slate-800">
                        {letter.nomorSurat}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                        {letter.tujuan}
                      </td>
                      <td className="py-3 px-4 max-w-xs border-r border-slate-100 dark:border-slate-800">
                        <p className="font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                          {letter.perihal}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {letter.kategori && (
                            <span className="text-[10px] text-slate-400">
                              Kategori: {letter.kategori}
                            </span>
                          )}
                          {letter.fileName && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-semibold">
                              <Paperclip className="w-2.5 h-2.5" /> {letter.fileName}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-xs text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                        <p className="line-clamp-2">
                          {letter.keterangan || '-'}
                        </p>
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedLetterId(letter.id);
                              setSelectedLetter(letter);
                            }}
                            title="Lihat Isi Surat Keluar Penuh"
                            className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Lihat Isi</span>
                          </button>
                          {hasFileAttachment(letter) && (
                            <button
                              type="button"
                              onClick={() => handleDownloadAttachment(letter)}
                              title="Unduh Berkas Surat Keluar"
                              className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setItemToDelete(letter)}
                            title="Hapus Baris Surat Keluar"
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom summary bar */}
        {filteredLetters.length > 0 && (
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <div>
              Menampilkan {filteredLetters.length} dari {state.suratKeluar.length} baris spreadsheet (klik baris mana saja untuk melihat isi surat langsung di bawah)
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Unduh Spreadsheet (.xlsx)
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={handleDownloadCSV}
                className="text-slate-600 dark:text-slate-300 hover:underline font-medium flex items-center gap-1 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" /> Unduh CSV
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inline Full Document Content Reader for Selected Surat Keluar */}
      {activeLetter && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-5 py-4 bg-[#0a1738] text-white flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded-full bg-blue-400/20 text-blue-200 text-[10px] font-bold">
                  Isi Surat Keluar Langsung (Penuh)
                </span>
                <span className="text-[10.5px] text-blue-200/80 font-mono">
                  {activeLetter.nomorSurat} • {activeLetter.tanggalSurat || activeLetter.tanggalKirim}
                </span>
              </div>
              <h3 className="font-bold text-sm sm:text-base text-white truncate">
                {activeLetter.perihal}
              </h3>
              <p className="text-[11px] text-blue-200/80 truncate">
                Tujuan: {activeLetter.tujuan}
                {activeLetter.fileName ? ` • ${activeLetter.fileName}` : ''}
                {activeLetter.ukuranFile ? ` (${activeLetter.ukuranFile})` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedLetter(activeLetter)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Layar Penuh</span>
              </button>
              {hasFileAttachment(activeLetter) && (
                <button
                  type="button"
                  onClick={() => handleDownloadAttachment(activeLetter)}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Berkas</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {hasFileAttachment(activeLetter) ? (
              <DocumentContentViewer
                doc={{
                  id: activeLetter.id,
                  judul: activeLetter.perihal,
                  fileName: activeLetter.fileName,
                  fileData: activeLetter.fileData,
                  fileType: activeLetter.fileType,
                  textContent: activeLetter.textContent,
                  fileUrl: activeLetter.fileUrl,
                  tanggalUpload: activeLetter.tanggalSurat || activeLetter.tanggalKirim,
                  ukuranFile: activeLetter.ukuranFile,
                }}
                fullContent
                onDownload={() => handleDownloadAttachment(activeLetter)}
              />
            ) : (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <p className="font-bold text-slate-800 dark:text-slate-100 mb-1">Belum ada berkas surat keluar yang diunggah pada baris ini.</p>
                <p>Keterangan: {activeLetter.keterangan || '-'}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Fullscreen Detail Surat Keluar */}
      {selectedLetter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-5xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 bg-[#0a1738] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="text-[10px] font-mono text-blue-300 uppercase tracking-widest">
                  Detail &amp; Isi Surat Keluar
                </span>
                <h3 className="text-base font-bold text-white mt-0.5 truncate">
                  {selectedLetter.nomorSurat || selectedLetter.perihal}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {hasFileAttachment(selectedLetter) && (
                  <button
                    type="button"
                    onClick={() => handleDownloadAttachment(selectedLetter)}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedLetter(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="text-slate-400 block text-[10.5px]">Dikirim Kepada / Tujuan</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{selectedLetter.tujuan}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="text-slate-400 block text-[10.5px]">Klasifikasi Kategori</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedLetter.kategori}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="text-slate-400 block text-[10.5px]">Tanggal Surat</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {selectedLetter.tanggalSurat || selectedLetter.tanggalKirim}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="text-slate-400 block text-[10.5px] mb-0.5">Perihal Isi Surat</span>
                  <p className="font-semibold text-slate-900 dark:text-white leading-relaxed">{selectedLetter.perihal}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="text-slate-400 block text-[10.5px] mb-0.5">Keterangan</span>
                  <p className="text-slate-700 dark:text-slate-300">{selectedLetter.keterangan || '-'}</p>
                </div>
              </div>

              {hasFileAttachment(selectedLetter) ? (
                <DocumentContentViewer
                  doc={{
                    id: selectedLetter.id,
                    judul: selectedLetter.perihal,
                    fileName: selectedLetter.fileName,
                    fileData: selectedLetter.fileData,
                    fileType: selectedLetter.fileType,
                    textContent: selectedLetter.textContent,
                    fileUrl: selectedLetter.fileUrl,
                    tanggalUpload: selectedLetter.tanggalSurat || selectedLetter.tanggalKirim,
                    ukuranFile: selectedLetter.ukuranFile,
                  }}
                  fullContent
                  onDownload={() => handleDownloadAttachment(selectedLetter)}
                />
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500">
                  Tidak ada berkas yang diunggah pada surat keluar ini.
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedLetter(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-slate-800 font-semibold text-xs cursor-pointer"
              >
                Tutup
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
                Hapus Surat Keluar?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Apakah Anda yakin ingin menghapus data baris surat berikut dari spreadsheet?
              </p>
              <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1 font-mono">
                <div className="font-bold text-blue-600 dark:text-blue-400">{itemToDelete.nomorSurat}</div>
                <div className="text-slate-700 dark:text-slate-300 truncate font-sans font-medium">{itemToDelete.perihal}</div>
                <div className="text-slate-500 text-[11px] font-sans">Tujuan: {itemToDelete.tujuan}</div>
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

      {/* Modal Cetak Format A4 Surat Keluar */}
      <PrintA4SuratKeluarModal
        isOpen={isPrintA4Open}
        onClose={() => setIsPrintA4Open(false)}
        items={filteredLetters.length > 0 ? filteredLetters : state.suratKeluar}
      />
    </div>
  );
};
