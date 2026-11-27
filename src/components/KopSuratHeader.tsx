import React from 'react';
import { useApp } from '../context/AppContext';
import { DEFAULT_KOP_SURAT } from '../services/storage';

interface KopSuratHeaderProps {
  printDate: string;
}

export const KopSuratHeader: React.FC<KopSuratHeaderProps> = ({ printDate }) => {
  const { kopSurat } = useApp();

  if (kopSurat.mode === 'image' && kopSurat.kopImageUrl) {
    return (
      <div className="border-b-2 border-slate-900 pb-3 mb-4">
        <div className="w-full flex justify-center">
          <img
            src={kopSurat.kopImageUrl}
            alt="Kop Surat Resmi Organisasi"
            className="w-full max-h-40 object-contain object-center"
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-600">
          <span className="font-semibold uppercase tracking-wide">
            {kopSurat.instansi || DEFAULT_KOP_SURAT.instansi}
          </span>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 font-bold rounded-sm bg-slate-100 border border-slate-300 text-slate-800 uppercase">
              Format Standar A4
            </span>
            <span>Dicetak: {printDate}</span>
          </div>
        </div>
      </div>
    );
  }

  const showRight = kopSurat.showRightLogo ?? true;
  const resolvedLeftLogo = kopSurat.logoUrl?.trim() || DEFAULT_KOP_SURAT.logoUrl;
  const resolvedRightLogo = kopSurat.rightLogoUrl?.trim() || '';
  const showBaris1 = kopSurat.showBaris1 ?? true;
  const showBaris2 = kopSurat.showBaris2 ?? true;
  const showBaris3 = kopSurat.showBaris3 ?? true;
  const baris1 = kopSurat.baris1 ?? DEFAULT_KOP_SURAT.baris1;
  const baris2 = kopSurat.baris2 ?? DEFAULT_KOP_SURAT.baris2;
  const baris3 = kopSurat.baris3 ?? DEFAULT_KOP_SURAT.baris3;
  const baris4 = kopSurat.baris4 ?? DEFAULT_KOP_SURAT.baris4;
  const baris5 = kopSurat.baris5 ?? DEFAULT_KOP_SURAT.baris5;
  const baris6 = kopSurat.baris6 ?? DEFAULT_KOP_SURAT.baris6;

  return (
    <div className="border-b-2 border-slate-900 pb-3 mb-4">
      <div className="flex items-center justify-between gap-3 sm:gap-5">
        {/* Logo Sebelah Kiri */}
        <img
          src={resolvedLeftLogo}
          alt="Logo Kiri Organisasi"
          className="w-20 h-20 sm:w-24 sm:h-24 object-contain shrink-0"
        />

        {/* Teks Tengah Kop Surat */}
        <div className="flex-1 min-w-0 text-center px-1 space-y-0.5">
          {showBaris1 && baris1 && (
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-900 break-words leading-tight">
              {baris1}
            </p>
          )}
          {showBaris2 && baris2 && (
            <h1 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-slate-900 break-words leading-tight">
              {baris2}
            </h1>
          )}
          {showBaris3 && baris3 && (
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-800 break-words leading-tight">
              {baris3}
            </p>
          )}
          {baris4 && (
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-slate-900 break-words leading-tight">
              {baris4}
            </h2>
          )}
          {baris5 && (
            <p className="text-[10px] sm:text-[10.5px] text-slate-700 break-words leading-tight pt-0.5">
              {baris5}
            </p>
          )}
          {baris6 && (
            <p className="text-[9.5px] sm:text-[10px] font-medium text-slate-600 break-words leading-tight">
              {baris6}
            </p>
          )}
        </div>

        {/* Logo Sebelah Kanan (Kosong default, tampil jika diisi manual) */}
        {showRight && resolvedRightLogo ? (
          <img
            src={resolvedRightLogo}
            alt="Logo Kanan Organisasi"
            className="w-20 h-20 sm:w-24 sm:h-24 object-contain shrink-0"
          />
        ) : (
          <div className="w-20 sm:w-24 shrink-0" aria-hidden="true" />
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-end gap-2 text-[10px] text-slate-600">
        <span className="inline-block px-2 py-0.5 font-bold rounded-sm bg-slate-100 border border-slate-300 text-slate-800 uppercase">
          Format Standar A4
        </span>
        <span>Dicetak: {printDate}</span>
      </div>
    </div>
  );
};
