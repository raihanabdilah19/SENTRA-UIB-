import { DokumenOrganisasiItem } from '../types';

export const PEDOMAN_ADMINISTRASI_DOC_ID = 'doc-pedoman-administrasi-ormawa-2026';
export const PEDOMAN_ADMINISTRASI_FILE_URL =
  '/assets/aistudio/PEDOMAN_ADMINSTRASI_ORMAWA_2026_86740d50.pdf';

const DISMISSED_SHARED_DOCS_PREFIX = 'siaksi_dismissed_shared_docs_v1_';

export const PEDOMAN_ADMINISTRASI_DOC: DokumenOrganisasiItem = {
  id: PEDOMAN_ADMINISTRASI_DOC_ID,
  judul: 'Pedoman Administrasi Organisasi Mahasiswa UIB 2026',
  kategori: 'Pedoman Resmi',
  tahun: '2026',
  tanggalUpload: '2026-12-01',
  fileName: 'PEDOMAN_ADMINSTRASI_ORMAWA_2026.pdf',
  fileType: 'application/pdf',
  fileUrl: PEDOMAN_ADMINISTRASI_FILE_URL,
  ukuranFile: '1.1 MB',
  diuploadOleh: 'MPM UIB (Server Pusat)',
  deskripsi:
    'Buku Pedoman Penyelenggaraan Tertib Administrasi Organisasi Kemahasiswaan Universitas Islam Bogor (50 halaman: Kesekretariatan, Kearsipan, Surat Menyurat, Stempel, Kop Surat, Proposal, LPJ, SOP, Daftar Pejabat Struktural UIB, dan Contoh Format Surat).',
  textContent: [
    'PEDOMAN ADMINISTRASI ORGANISASI MAHASISWA UNIVERSITAS ISLAM BOGOR (2026)',
    'Lembar Pengesahan: Ketua Umum MPM (M. Fazbahadef Billah) & Kepala BPK3 (Khulaefi Ma’ruf, S.H).',
    'Ruang Lingkup Pedoman:',
    '1. Administrasi Kesekretariatan (BAB II): Pengertian & fungsi sekretariat, buku-buku organisasi (Buku Induk Anggota, Notulensi Rapat, Presensi Rapat, Agenda Surat Masuk & Keluar, Buku Kas, Buku Ekspedisi, Buku Liputan Kegiatan, Hadir Kegiatan, Buku Tamu) serta Dokumentasi Organisasi.',
    '2. Administrasi Kearsipan & Surat (BAB III): Sistem pengarsipan, peminjaman dan penyusutan arsip, macam/bentuk/jenis surat (Internal A, Eksternal B, Khusus C, Gabungan D), Kode Organisasi (F-1 MPM, F-2 BEM, F-3 KPRM, H-1 s/d H-10 HIMMPRO, U-1 s/d U-11 UKM), Penandatanganan Surat (A-0 s/d C-II), dan Kode Surat (PED, KEP, EDR, PER, KSA, TGS, REK, KET, IZN, UND, PRM, LPJ, PEM, PEN, DLG).',
    '3. Stempel & Kop Surat HIMMPRO/UKM (BAB IV) & MPM/BEM/KPRM (BAB V): Ukuran stempel resmi (6 cm x 3 cm, tinta biru), aturan spasi 1,15, garis atas 1,5 pt dan garis bawah 2,25 pt, font Times New Roman ukuran 12/10.',
    '4. Panduan Proposal (BAB VI) & Panduan LPJ: Sistematika penulisan proposal kegiatan & kompetisi, contoh lembar pengesahan BEM/HIMMPRO/UKM/Gabungan, serta kelengkapan lampiran LPJ.',
    '5. Standar Operasional Prosedur (BAB VII): SOP pengiriman surat (H-5 pemberitahuan, H-3 undangan dan permohonan sambutan), Daftar Pejabat Struktural Universitas Islam Bogor, dan Contoh Format Surat Resmi.',
  ].join('\n'),
};

export const isSharedDocDismissed = (userId: string | undefined, docId: string): boolean => {
  if (!userId || typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(`${DISMISSED_SHARED_DOCS_PREFIX}${userId}`);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(docId);
  } catch {
    return false;
  }
};

export const markSharedDocDismissed = (userId: string | undefined, docId: string): void => {
  if (!userId || typeof window === 'undefined') return;
  if (docId !== PEDOMAN_ADMINISTRASI_DOC_ID) return;
  try {
    const raw = localStorage.getItem(`${DISMISSED_SHARED_DOCS_PREFIX}${userId}`);
    const existing: string[] = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(existing)
      ? Array.from(new Set([...existing, docId]))
      : [docId];
    localStorage.setItem(`${DISMISSED_SHARED_DOCS_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore localStorage restrictions
  }
};

export const hasLatestSharedDoc = (
  docs: DokumenOrganisasiItem[] | undefined
): boolean => {
  if (!Array.isArray(docs)) return false;
  const existing = docs.find((d) => d.id === PEDOMAN_ADMINISTRASI_DOC_ID);
  return Boolean(
    existing &&
      existing.fileUrl === PEDOMAN_ADMINISTRASI_FILE_URL &&
      existing.fileType &&
      existing.fileName
  );
};

export const ensureSharedOrganizationDocs = (
  docs: DokumenOrganisasiItem[] | undefined,
  userId?: string
): DokumenOrganisasiItem[] => {
  const list = Array.isArray(docs) ? [...docs] : [];
  const existingIdx = list.findIndex((d) => d.id === PEDOMAN_ADMINISTRASI_DOC_ID);

  if (existingIdx !== -1) {
    const existing = list[existingIdx];
    if (
      !existing.fileUrl ||
      existing.fileUrl !== PEDOMAN_ADMINISTRASI_FILE_URL ||
      !existing.fileType ||
      !existing.fileName
    ) {
      list[existingIdx] = {
        ...PEDOMAN_ADMINISTRASI_DOC,
        ...existing,
        fileUrl: PEDOMAN_ADMINISTRASI_FILE_URL,
        fileType: existing.fileType || 'application/pdf',
        fileName: existing.fileName || PEDOMAN_ADMINISTRASI_DOC.fileName,
      };
    }
    return list;
  }

  if (userId && isSharedDocDismissed(userId, PEDOMAN_ADMINISTRASI_DOC_ID)) {
    return list;
  }

  return [PEDOMAN_ADMINISTRASI_DOC, ...list];
};
