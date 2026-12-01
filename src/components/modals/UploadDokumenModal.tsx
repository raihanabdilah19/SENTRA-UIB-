import React, { useState, useRef } from 'react';
import { X, FolderUp, Upload, CheckCircle2, Loader2, Eye } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { extractReadableFilePreview } from '../../services/documentParser';
import { DocumentContentViewer } from '../DocumentContentViewer';

export const UploadDokumenModal: React.FC = () => {
  const { activeModal, setActiveModal, addDokumen, showToast } = useApp();

  const [judul, setJudul] = useState('');
  const [tanggalUpload, setTanggalUpload] = useState(new Date().toISOString().split('T')[0]);
  const [fileName, setFileName] = useState('');
  const [fileData, setFileData] = useState<string>('');
  const [fileType, setFileType] = useState<string>('');
  const [textContent, setTextContent] = useState<string>('');
  const [previewSummary, setPreviewSummary] = useState<string>('');
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [ukuranFile, setUkuranFile] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (activeModal !== 'upload-dokumen') return null;

  const resetFormAndClose = () => {
    setJudul('');
    setTanggalUpload(new Date().toISOString().split('T')[0]);
    setFileName('');
    setFileData('');
    setFileType('');
    setTextContent('');
    setPreviewSummary('');
    setUkuranFile('');
    setIsParsingFile(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setActiveModal(null);
  };

  const processFile = (file: File) => {
    setFileName(file.name);
    setFileType(file.type || '');
    setFileData('');
    setTextContent('');
    setPreviewSummary('');
    setIsParsingFile(true);

    const sizeInKb = file.size / 1024;
    if (sizeInKb > 1024) {
      setUkuranFile(`${(sizeInKb / 1024).toFixed(1)} MB`);
    } else {
      setUkuranFile(`${Math.max(1, Math.round(sizeInKb))} KB`);
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const resultDataUrl = typeof event.target?.result === 'string' ? event.target.result : '';
      if (!resultDataUrl) {
        setIsParsingFile(false);
        showToast('Gagal Membaca Berkas', 'File tidak dapat dibaca oleh browser.', 'error');
        return;
      }

      setFileData(resultDataUrl);
      setJudul((prevJudul) => {
        if (prevJudul.trim()) return prevJudul;
        return file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      });

      try {
        const extracted = await extractReadableFilePreview(file, resultDataUrl);
        setTextContent(extracted.textContent);
        setPreviewSummary(extracted.summaryLabel);
      } finally {
        setIsParsingFile(false);
      }
    };
    reader.onerror = () => {
      setFileData('');
      setFileName('');
      setPreviewSummary('');
      setIsParsingFile(false);
      showToast('Gagal Membaca Berkas', 'Terjadi kesalahan saat membaca file dari perangkat.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!judul.trim()) {
      showToast('Judul Wajib Diisi', 'Silakan masukkan judul dokumen.', 'warning');
      return;
    }

    if (isParsingFile) {
      showToast('Memproses Berkas', 'Mohon tunggu sebentar hingga isi berkas selesai dibaca.', 'info');
      return;
    }

    if (!fileData || !fileName) {
      showToast('Pilih Berkas Dokumen', 'Silakan pilih atau seret file dokumen yang ingin diunggah terlebih dahulu.', 'warning');
      return;
    }

    addDokumen({
      judul: judul.trim(),
      tanggalUpload,
      fileName,
      fileData,
      fileType,
      textContent,
      ukuranFile: ukuranFile || '1 KB',
      kategori: 'Dokumen Organisasi',
      versi: 'v1.0',
      deskripsi: previewSummary || `${fileName} (${ukuranFile || 'Berkas digital'})`,
    });

    resetFormAndClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#0a1738] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/30 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <FolderUp className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">Unggah Dokumen Arsip</h3>
              <p className="text-xs text-blue-200/80">Isi asli berkas langsung terbaca di Arsip Organisasi</p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetFormAndClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Judul Dokumen *
              </label>
              <input
                type="text"
                required
                placeholder="Otomatis terisi dari nama file atau ketik judul..."
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-medium"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Unggah *
              </label>
              <input
                type="date"
                required
                value={tanggalUpload}
                onChange={(e) => setTanggalUpload(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-medium"
              />
            </div>
          </div>

          {/* File Upload Zone */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              File Dokumen *
            </label>

            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileChange}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/20'
                  : fileName
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              {fileName ? (
                <div className="flex flex-col items-center gap-1">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    {isParsingFile ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                  </div>
                  <span className="text-emerald-700 dark:text-emerald-300 font-bold text-xs truncate max-w-md">
                    {fileName}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isParsingFile
                      ? 'Membaca isi asli berkas...'
                      : `${ukuranFile}${previewSummary ? ` • ${previewSummary}` : ''} • Klik untuk mengganti file`}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 py-2">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Klik atau seret berkas ke sini
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Mendukung PDF, Word (.docx), Excel (.xlsx/.xls/.csv), gambar, atau teks
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Live Real File Content Preview inside Modal */}
          {fileData && !isParsingFile && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <Eye className="w-3.5 h-3.5 text-amber-600" />
                <span>Pratinjau Langsung Isi Berkas Asli:</span>
              </div>
              <DocumentContentViewer
                doc={{
                  judul: judul.trim() || fileName,
                  fileName,
                  fileData,
                  fileType,
                  textContent,
                  tanggalUpload,
                  ukuranFile,
                }}
                maxHeightClass="max-h-[260px]"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={resetFormAndClose}
              className="px-4 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isParsingFile || !fileData}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold flex items-center gap-2 shadow-md shadow-amber-600/30 transition-all cursor-pointer active:scale-98"
            >
              {isParsingFile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>{isParsingFile ? 'Memproses...' : 'Unggah & Simpan Dokumen'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
