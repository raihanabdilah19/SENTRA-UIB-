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
  const resolvedRightLogo = kopSurat.rightLogoUrl || DEFAULT_KOP_SURAT.rightLogoUrl;

  return (
    <div className="border-b-2 border-slate-900 pb-3 mb-4">
      <div className="flex items-center justify-between gap-3 sm:gap-5">
        {/* Logo Sebelah Kiri */}
        <img
          src={kopSurat.logoUrl || DEFAULT_KOP_SURAT.logoUrl}
          alt="Logo Kiri Organisasi"
          className="w-14 h-14 sm:w-16 sm:h-16 object-contain shrink-0"
        />

        {/* Teks Tengah Kop Surat */}
        <div className="flex-1 min-w-0 text-center px-1">
          <h1 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-900 break-words leading-snug">
            {kopSurat.instansi || DEFAULT_KOP_SURAT.instansi}
          </h1>
          <h2 className="text-xs sm:text-sm font-bold text-slate-800 break-words leading-snug mt-0.5">
            {kopSurat.namaSistem || DEFAULT_KOP_SURAT.namaSistem}
          </h2>
          {kopSurat.subJudul && (
            <p className="text-[10.5px] sm:text-[11px] text-slate-600 italic break-words mt-0.5">
              {kopSurat.subJudul}
            </p>
          )}
        </div>

        {/* Logo Sebelah Kanan */}
        {showRight && resolvedRightLogo ? (
          <img
            src={resolvedRightLogo}
            alt="Logo Kanan Organisasi"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain shrink-0"
          />
        ) : (
          <div className="w-14 sm:w-16 shrink-0 hidden sm:block" aria-hidden="true" />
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
