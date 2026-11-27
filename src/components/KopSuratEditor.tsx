import React, { useRef, useState } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Type,
  RotateCcw,
  CheckCircle2,
  X,
  Loader2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { optimizeKopImageFile } from '../services/kopImage';
import { DEFAULT_KOP_SURAT } from '../services/storage';

interface KopSuratEditorProps {
  onClose?: () => void;
  compact?: boolean;
}

export const KopSuratEditor: React.FC<KopSuratEditorProps> = ({
  onClose,
  compact = false,
}) => {
  const { kopSurat, updateKopSurat, resetKopSurat, showToast } = useApp();
  const [isProcessing, setIsProcessing] = useState(false);

  const bannerInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const rightLogoInputRef = useRef<HTMLInputElement>(null);

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setIsProcessing(true);
      const dataUrl = await optimizeKopImageFile(file, 'banner');
      updateKopSurat({
        mode: 'image',
        kopImageUrl: dataUrl,
        kopImageName: file.name,
      });
      showToast(
        'Kop Surat Berhasil Diubah',
        `Gambar kop "${file.name}" kini diterapkan pada seluruh kop surat dan laporan keuangan.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses gambar kop.';
      showToast('Upload Kop Gagal', msg, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setIsProcessing(true);
      const dataUrl = await optimizeKopImageFile(file, 'logo');
      updateKopSurat({
        mode: 'text',
        logoUrl: dataUrl,
        logoFileName: file.name,
      });
      showToast(
        'Logo Kiri Berhasil Diubah',
        `Logo sebelah kiri "${file.name}" diterapkan pada seluruh kop surat dan keuangan.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses logo kiri.';
      showToast('Upload Logo Gagal', msg, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUploadRightLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setIsProcessing(true);
      const dataUrl = await optimizeKopImageFile(file, 'logo');
      updateKopSurat({
        mode: 'text',
        rightLogoUrl: dataUrl,
        rightLogoFileName: file.name,
        showRightLogo: true,
      });
      showToast(
        'Logo Kanan Berhasil Diubah',
        `Logo sebelah kanan "${file.name}" diterapkan pada seluruh kop surat dan keuangan.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses logo kanan.';
      showToast('Upload Logo Kanan Gagal', msg, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className={`print:hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } space-y-4 text-xs`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
            Edit &amp; Upload Kop Surat &amp; Laporan Keuangan
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Perubahan langsung berlaku untuk seluruh Kop Surat Masuk, Surat Keluar, dan Buku Kas Keuangan (A4 &amp; Excel).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetKopSurat}
            disabled={isProcessing}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Tutup Editor Kop"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => updateKopSurat({ mode: 'image' })}
          className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            kopSurat.mode === 'image'
              ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Upload Gambar Kop Utuh</span>
        </button>
        <button
          type="button"
          onClick={() => updateKopSurat({ mode: 'text' })}
          className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            kopSurat.mode === 'text'
              ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Type className="w-3.5 h-3.5" />
          <span>Edit Teks &amp; Upload Logo</span>
        </button>
      </div>

      <input
        ref={bannerInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleUploadBanner}
      />
      <input
        ref={logoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleUploadLogo}
      />
      <input
        ref={rightLogoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleUploadRightLogo}
      />

      {kopSurat.mode === 'image' ? (
        <div className="space-y-3">
          <div
            onClick={() => !isProcessing && bannerInputRef.current?.click()}
            className="border-2 border-dashed border-blue-300 dark:border-blue-700 hover:border-blue-500 rounded-2xl p-4 bg-blue-50/40 dark:bg-blue-950/20 text-center cursor-pointer transition-all"
          >
            {isProcessing ? (
              <div className="flex flex-col items-center gap-2 py-3 text-blue-600">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span className="font-semibold">Memproses gambar kop surat...</span>
              </div>
            ) : kopSurat.kopImageUrl ? (
              <div className="space-y-2.5">
                <img
                  src={kopSurat.kopImageUrl}
                  alt="Preview Kop Surat"
                  className="max-h-28 mx-auto object-contain rounded-lg border border-slate-200 bg-white p-1.5"
                />
                <div className="flex items-center justify-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {kopSurat.kopImageName || 'Gambar Kop Surat Aktif'} — Klik untuk ganti gambar kop
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 py-2">
                <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-600 flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  Klik di sini untuk Upload Gambar Kop Surat (PNG / JPG / WEBP)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Setelah diupload, seluruh kop Surat Masuk, Surat Keluar, dan Keuangan otomatis berubah mengikuti gambar ini.
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Judul Instansi (untuk Excel &amp; Keterangan)
              </label>
              <input
                type="text"
                value={kopSurat.instansi}
                onChange={(e) => updateKopSurat({ instansi: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Kota Tanda Tangan
              </label>
              <input
                type="text"
                value={kopSurat.kotaTandaTangan ?? 'Bogor'}
                onChange={(e) => updateKopSurat({ kotaTandaTangan: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Logo Sebelah Kiri */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <img
                src={kopSurat.logoUrl?.trim() || DEFAULT_KOP_SURAT.logoUrl}
                alt="Logo Kiri Kop Saat Ini"
                className="w-14 h-14 object-contain rounded-xl bg-white border border-slate-200 p-1 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Logo Sebelah Kiri
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {kopSurat.logoFileName ? `File: ${kopSurat.logoFileName}` : 'Logo default UIB'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => logoInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>Upload Logo Kiri</span>
                  </button>
                  {kopSurat.logoFileName && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() =>
                        updateKopSurat({
                          logoUrl: DEFAULT_KOP_SURAT.logoUrl,
                          logoFileName: '',
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 text-[11px] font-semibold cursor-pointer"
                    >
                      Default
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Logo Sebelah Kanan */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              {(kopSurat.showRightLogo ?? true) && kopSurat.rightLogoUrl?.trim() ? (
                <img
                  src={kopSurat.rightLogoUrl}
                  alt="Logo Kanan Kop Saat Ini"
                  className="w-14 h-14 object-contain rounded-xl bg-white border border-slate-200 p-1 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-slate-200/60 dark:bg-slate-700/50 border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center text-[10px] font-semibold text-slate-500 text-center p-1 leading-tight shrink-0">
                  {(kopSurat.showRightLogo ?? true) ? 'Kosong\n(Manual)' : 'Nonaktif'}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    Logo Sebelah Kanan
                  </p>
                  {kopSurat.rightLogoUrl?.trim() && (
                    <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={kopSurat.showRightLogo ?? true}
                        onChange={(e) => updateKopSurat({ showRightLogo: e.target.checked })}
                        className="w-3.5 h-3.5 rounded text-blue-600 cursor-pointer"
                      />
                      <span>Tampilkan</span>
                    </label>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {kopSurat.rightLogoUrl?.trim()
                    ? kopSurat.rightLogoFileName
                      ? `File: ${kopSurat.rightLogoFileName}`
                      : 'Logo kanan terpasang'
                    : 'Kosong — Klik upload untuk mengisi manual'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => rightLogoInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>{kopSurat.rightLogoUrl?.trim() ? 'Ganti Logo Kanan' : 'Upload Logo Kanan'}</span>
                  </button>
                  {kopSurat.rightLogoUrl?.trim() && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() =>
                        updateKopSurat({
                          rightLogoUrl: '',
                          rightLogoFileName: '',
                          showRightLogo: true,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 text-[11px] font-semibold cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-slate-800 dark:text-slate-100">
                Susunan Teks Kop Surat (Semua Baris Bisa Custom)
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Klik tombol × pada Baris 1, 2, atau 3 jika baris tidak ingin ditampilkan
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Baris 1 */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="font-semibold text-blue-700 dark:text-blue-400">
                    1. Baris 1 (Custom)
                  </label>
                  {(kopSurat.showBaris1 ?? true) ? (
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris1: false })}
                      title="Nonaktifkan / sembunyikan Baris 1"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-[10px] font-bold cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris1: true })}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 text-[10px] font-bold cursor-pointer"
                    >
                      <span>Gunakan Baris 1</span>
                    </button>
                  )}
                </div>
                {(kopSurat.showBaris1 ?? true) ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={kopSurat.baris1 ?? DEFAULT_KOP_SURAT.baris1 ?? ''}
                      onChange={(e) => updateKopSurat({ baris1: e.target.value })}
                      placeholder="Contoh: HIMPUNAN MAHASISWA PROGRAM STUDI"
                      className="w-full px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris1: false })}
                      title="Sembunyikan Baris 1"
                      aria-label="Sembunyikan Baris 1"
                      className="p-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/40 text-slate-400 italic text-[11px]">
                    Baris 1 tidak digunakan (klik &quot;Gunakan Baris 1&quot; untuk mengaktifkan)
                  </div>
                )}
              </div>

              {/* Baris 2 */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="font-semibold text-blue-700 dark:text-blue-400">
                    2. Baris 2 (Custom — Prodi / Ormawa)
                  </label>
                  {(kopSurat.showBaris2 ?? true) ? (
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris2: false })}
                      title="Nonaktifkan / sembunyikan Baris 2"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-[10px] font-bold cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris2: true })}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 text-[10px] font-bold cursor-pointer"
                    >
                      <span>Gunakan Baris 2</span>
                    </button>
                  )}
                </div>
                {(kopSurat.showBaris2 ?? true) ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={kopSurat.baris2 ?? DEFAULT_KOP_SURAT.baris2 ?? ''}
                      onChange={(e) => updateKopSurat({ baris2: e.target.value })}
                      placeholder="Contoh: MANAJEMEN PENDIDIKAN ISLAM"
                      className="w-full px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris2: false })}
                      title="Sembunyikan Baris 2"
                      aria-label="Sembunyikan Baris 2"
                      className="p-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/40 text-slate-400 italic text-[11px]">
                    Baris 2 tidak digunakan (klik &quot;Gunakan Baris 2&quot; untuk mengaktifkan)
                  </div>
                )}
              </div>

              {/* Baris 3 */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="font-semibold text-blue-700 dark:text-blue-400">
                    3. Baris 3 (Custom — Fakultas)
                  </label>
                  {(kopSurat.showBaris3 ?? true) ? (
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris3: false })}
                      title="Nonaktifkan / sembunyikan Baris 3"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-[10px] font-bold cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris3: true })}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 text-[10px] font-bold cursor-pointer"
                    >
                      <span>Gunakan Baris 3</span>
                    </button>
                  )}
                </div>
                {(kopSurat.showBaris3 ?? true) ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={kopSurat.baris3 ?? DEFAULT_KOP_SURAT.baris3 ?? ''}
                      onChange={(e) => updateKopSurat({ baris3: e.target.value })}
                      placeholder="Contoh: FAKULTAS AGAMA ISLAM"
                      className="w-full px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => updateKopSurat({ showBaris3: false })}
                      title="Sembunyikan Baris 3"
                      aria-label="Sembunyikan Baris 3"
                      className="p-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/40 text-slate-400 italic text-[11px]">
                    Baris 3 tidak digunakan (klik &quot;Gunakan Baris 3&quot; untuk mengaktifkan)
                  </div>
                )}
              </div>

              {/* Baris 4 */}
              <div>
                <label className="block font-semibold text-blue-700 dark:text-blue-400 mb-1">
                  4. Baris 4 (Custom — Universitas / Instansi)
                </label>
                <input
                  type="text"
                  value={kopSurat.baris4 ?? DEFAULT_KOP_SURAT.baris4 ?? ''}
                  onChange={(e) => updateKopSurat({ baris4: e.target.value })}
                  placeholder="Contoh: UNIVERSITAS ISLAM BOGOR"
                  className="w-full px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-blue-700 dark:text-blue-400 mb-1">
                5. Baris 5 (Custom — Alamat Sekretariat)
              </label>
              <input
                type="text"
                value={kopSurat.baris5 ?? DEFAULT_KOP_SURAT.baris5 ?? ''}
                onChange={(e) => updateKopSurat({ baris5: e.target.value })}
                placeholder="Jl. Moh Nur No 112 Leuwimekar Leuwiliang Bogor 16640 Jawa Barat"
                className="w-full px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-blue-700 dark:text-blue-400 mb-1">
                  6. Baris 6 (Custom — Sosial Media &amp; Narahubung)
                </label>
                <input
                  type="text"
                  value={kopSurat.baris6 ?? DEFAULT_KOP_SURAT.baris6 ?? ''}
                  onChange={(e) => updateKopSurat({ baris6: e.target.value })}
                  placeholder="IG: @hmpsmpi.uib | Email: hmpsmpi@uib.ac.id | Narahubung: 08xx-xxxx-xxxx"
                  className="w-full px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kota Tanda Tangan
                </label>
                <input
                  type="text"
                  value={kopSurat.kotaTandaTangan ?? 'Bogor'}
                  onChange={(e) => updateKopSurat({ kotaTandaTangan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
