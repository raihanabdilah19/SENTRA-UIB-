import React, { useState, useRef, useEffect } from 'react';
import { X, FileText, FileCheck, Upload, CheckCircle2, Loader2, Eye, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { extractReadableFilePreview } from '../../services/documentParser';
import { DocumentContentViewer } from '../DocumentContentViewer';

export const InputProposalModal: React.FC = () => {
  const { activeModal, setActiveModal, addProposalLpj, state, showToast } = useApp();

  const [judul, setJudul] = useState('');
  const [jenis, setJenis] = useState<'Proposal' | 'LPJ'>('Proposal');
  const [tanggalDiajukan, setTanggalDiajukan] = useState(new Date().toISOString().split('T')[0]);
  const [anggaranDiajukan, setAnggaranDiajukan] = useState('');
  const [penanggungJawab, setPenanggungJawab] = useState('');
  const [catatan, setCatatan] = useState('');

  // File state
  const [fileName, setFileName] = useState('');
  const [fileData, setFileData] = useState<string>('');
  const [fileType, setFileType] = useState<string>('');
  const [textContent, setTextContent] = useState<string>('');
  const [previewSummary, setPreviewSummary] = useState<string>('');
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [ukuranFile, setUkuranFile] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeModal === 'input-lpj') {
      setJenis('LPJ');
    } else if (activeModal === 'input-proposal') {
      setJenis('Proposal');
    }
  }, [activeModal]);

  if (activeModal !== 'input-proposal' && activeModal !== 'input-lpj') return null;

  const isLpj = jenis === 'LPJ';

  const clearFile = () => {
    setFileName('');
    setFileData('');
    setFileType('');
    setTextContent('');
    setPreviewSummary('');
    setUkuranFile('');
    setIsParsingFile(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const resetAndClose = () => {
    setJudul('');
    setAnggaranDiajukan('');
    setPenanggungJawab('');
    setCatatan('');
    clearFile();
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
      setJudul((prev) => {
        if (prev.trim()) return prev;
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
      clearFile();
      showToast('Gagal Membaca Berkas', 'Terjadi kesalahan saat membaca berkas dari perangkat.', 'error');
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
      showToast('Judul Wajib Diisi', 'Silakan masukkan nama kegiatan / program kerja.', 'warning');
      return;
    }

    if (isParsingFile) {
      showToast('Memproses Berkas', 'Mohon tunggu sebentar hingga isi berkas selesai dibaca.', 'info');
      return;
    }

    const nominal = parseInt(anggaranDiajukan, 10) || 0;

    addProposalLpj({
      judul: judul.trim(),
      jenis,
      tanggalDiajukan,
      anggaranDiajukan: nominal,
      anggaranDisetujui: nominal,
      status: 'Review Sekretaris',
      penanggungJawab: penanggungJawab.trim() || state.currentUser.name,
      catatan: catatan.trim() || previewSummary || 'Diajukan untuk peninjauan berkas dan pendanaan kegiatan.',
      fileName: fileName || '',
      fileData: fileData || '',
      fileType: fileType || '',
      textContent: textContent || '',
      ukuranFile: ukuranFile || '',
    });

    showToast('Berhasil Diajukan', `${jenis} "${judul.trim()}" berhasil diunggah dan diajukan.`, 'success');
    resetAndClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-5 bg-[#0a1738] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                isLpj
                  ? 'bg-blue-600/40 border-blue-400/30 text-blue-200'
                  : 'bg-purple-600/40 border-purple-400/30 text-purple-200'
              }`}
            >
              {isLpj ? <FileCheck className="w-5 h-5 text-white" /> : <FileText className="w-5 h-5 text-white" />}
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                {isLpj ? 'Input Laporan Pertanggungjawaban (LPJ)' : 'Input Proposal Kegiatan'}
              </h3>
              <p className="text-xs text-blue-200/80">
                {isLpj
                  ? 'Seluruh halaman berkas LPJ langsung terbaca penuh tanpa batasan halaman'
                  : 'Seluruh halaman berkas Proposal langsung terbaca penuh tanpa batasan halaman'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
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
                Jenis Dokumen *
              </label>
              <select
                value={jenis}
                onChange={(e) => setJenis(e.target.value as 'Proposal' | 'LPJ')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
              >
                <option value="Proposal">Proposal Kegiatan</option>
                <option value="LPJ">Laporan Pertanggungjawaban (LPJ)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Pengajuan *
              </label>
              <input
                type="date"
                required
                value={tanggalDiajukan}
                onChange={(e) => setTanggalDiajukan(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama Kegiatan / Program Kerja *
            </label>
            <input
              type="text"
              required
              placeholder=""
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Estimasi Anggaran (Rp) *
              </label>
              <input
                type="number"
                min="0"
                step="50000"
                required
                value={anggaranDiajukan}
                onChange={(e) => setAnggaranDiajukan(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-semibold text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Penanggung Jawab (PJ)
              </label>
              <input
                type="text"
                placeholder=""
                value={penanggungJawab}
                onChange={(e) => setPenanggungJawab(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
              />
            </div>
          </div>

          {/* File Upload Field */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Unggah File Berkas ({jenis})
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
                  ? 'border-purple-500 bg-purple-50/50 dark:bg-purple-950/20'
                  : fileName
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              {fileName ? (
                <div className="flex items-center justify-between gap-2 px-2">
                  <div className="flex items-center gap-2.5 min-w-0 text-left">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      {isParsingFile ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <span className="text-emerald-700 dark:text-emerald-300 font-bold text-xs truncate block">
                        {fileName}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                        {isParsingFile
                          ? 'Membaca seluruh halaman berkas...'
                          : `${ukuranFile}${previewSummary ? ` • ${previewSummary}` : ''}`}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearFile();
                    }}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0"
                    title="Hapus berkas"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center">
                    <Upload className="w-4.5 h-4.5" />
                  </div>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Klik atau seret berkas {jenis} (PDF / Word / Excel / Gambar / Teks)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Seluruh isi &amp; halaman berkas akan ditampilkan penuh tanpa batas halaman
                  </span>
                </div>
              )}
            </div>
          </div>

          {fileData && !isParsingFile && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <Eye className="w-3.5 h-3.5 text-purple-600" />
                <span>Pratinjau Isi Asli {jenis}:</span>
              </div>
              <DocumentContentViewer
                doc={{
                  judul: judul.trim() || fileName,
                  fileName,
                  fileData,
                  fileType,
                  textContent,
                  tanggalUpload: tanggalDiajukan,
                  ukuranFile,
                }}
                maxHeightClass="max-h-[260px]"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Catatan / Urgensi Pendanaan
            </label>
            <textarea
              rows={2}
              placeholder=""
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={resetAndClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isParsingFile}
              className={`px-5 py-2.5 rounded-xl disabled:opacity-50 text-white font-semibold flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-98 ${
                isLpj
                  ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/30'
                  : 'bg-purple-600 hover:bg-purple-700 shadow-purple-600/30'
              }`}
            >
              {isParsingFile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>{isParsingFile ? 'Memproses...' : `Unggah & Ajukan ${jenis}`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
