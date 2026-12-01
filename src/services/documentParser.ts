import * as XLSX from 'xlsx';
import mammoth from 'mammoth/mammoth.browser';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export { pdfjsLib };

export type DocumentKind = 'image' | 'pdf' | 'word' | 'spreadsheet' | 'text' | 'fallback';

export interface ParsedSheet {
  sheetName: string;
  rows: string[][];
}

export interface DocumentDescriptor {
  fileName?: string;
  fileData?: string;
  fileType?: string;
  fileUrl?: string;
  textContent?: string;
}

export const dataUrlToUint8Array = (dataUrl?: string): Uint8Array | null => {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;

  const header = dataUrl.slice(5, commaIdx).toLowerCase();
  const body = dataUrl.slice(commaIdx + 1);

  try {
    if (header.includes(';base64')) {
      const binary = atob(body.replace(/\s/g, ''));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    }
    const decoded = decodeURIComponent(body);
    return new TextEncoder().encode(decoded);
  } catch {
    return null;
  }
};

export const decodeTextDataUrl = (dataUrl?: string): string => {
  if (!dataUrl || !dataUrl.startsWith('data:')) return '';
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return '';
  const header = dataUrl.slice(5, commaIdx).toLowerCase();
  if (
    !header.startsWith('text/') &&
    !header.includes('application/json') &&
    !header.includes('application/xml')
  ) {
    return '';
  }

  const bytes = dataUrlToUint8Array(dataUrl);
  if (!bytes) return '';
  try {
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
};

export const isSafeRasterImageDataUrl = (dataUrl?: string): boolean => {
  if (!dataUrl) return false;
  return /^data:image\/(png|jpe?g|webp|gif|bmp);base64,/i.test(dataUrl);
};

export const detectDocumentKind = (doc: DocumentDescriptor): DocumentKind => {
  const lowerName = (doc.fileName || '').toLowerCase();
  const lowerType = (doc.fileType || '').toLowerCase();
  const hasData = Boolean(doc.fileData && doc.fileData.startsWith('data:'));
  const hasBinarySource = hasData || Boolean(doc.fileUrl && doc.fileUrl.startsWith('/'));

  if (
    isSafeRasterImageDataUrl(doc.fileData) ||
    (hasBinarySource &&
      !doc.fileData?.startsWith('data:text/') &&
      ((lowerType.startsWith('image/') && !lowerType.includes('svg')) ||
        Boolean(lowerName.match(/\.(png|jpe?g|webp|gif|bmp)$/i))))
  ) {
    return 'image';
  }

  if (
    doc.fileData?.startsWith('data:application/pdf') ||
    (hasBinarySource &&
      !doc.fileData?.startsWith('data:text/') &&
      (lowerType.includes('pdf') || lowerName.endsWith('.pdf')))
  ) {
    return 'pdf';
  }

  if (
    hasBinarySource &&
    (lowerName.endsWith('.docx') || lowerType.includes('wordprocessingml'))
  ) {
    return 'word';
  }

  if (
    hasBinarySource &&
    (lowerName.endsWith('.xlsx') ||
      lowerName.endsWith('.xls') ||
      lowerName.endsWith('.ods') ||
      lowerName.endsWith('.csv') ||
      lowerType.includes('spreadsheetml') ||
      lowerType.includes('ms-excel') ||
      lowerType === 'text/csv')
  ) {
    return 'spreadsheet';
  }

  if (
    Boolean(doc.textContent?.trim()) ||
    Boolean(decodeTextDataUrl(doc.fileData)) ||
    lowerName.match(/\.(txt|md|json|xml|log|csv)$/i)
  ) {
    return 'text';
  }

  return 'fallback';
};

export const parseSpreadsheetFromBytes = (bytes: Uint8Array): ParsedSheet[] => {
  const wb = XLSX.read(bytes, { type: 'array' });
  return wb.SheetNames.map((sheetName) => {
    const ws = wb.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    const rows = rawRows.map((row) =>
      Array.isArray(row) ? row.map((cell) => String(cell ?? '')) : [String(row ?? '')]
    );
    return { sheetName, rows };
  });
};

export const spreadsheetSheetsToText = (sheets: ParsedSheet[]): string => {
  return sheets
    .map((sheet) => {
      const header = `[Sheet: ${sheet.sheetName}]`;
      const body = sheet.rows
        .map((row) => row.join(' | '))
        .join('\n');
      return `${header}\n${body}`;
    })
    .join('\n\n');
};

export const parseDocxFromBytes = async (
  bytes: Uint8Array
): Promise<{ html: string; text: string }> => {
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;

  const [htmlRes, textRes] = await Promise.all([
    mammoth.convertToHtml({ arrayBuffer }),
    mammoth.extractRawText({ arrayBuffer }),
  ]);

  return {
    html: htmlRes.value || '',
    text: (textRes.value || '').trim(),
  };
};

export const extractPdfTextFromBytes = async (
  bytes: Uint8Array,
  maxPages = Infinity
): Promise<{ text: string; numPages: number }> => {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdf = await loadingTask.promise;
  try {
    const total = pdf.numPages;
    const limit = Number.isFinite(maxPages) ? Math.min(total, maxPages) : total;
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= limit; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      if (strings.length > 0) {
        pageTexts.push(`--- Halaman ${pageNum} ---\n${strings.join(' ')}`);
      }
    }

    return {
      text: pageTexts.join('\n\n'),
      numPages: total,
    };
  } finally {
    await loadingTask.destroy();
  }
};

export const extractReadableFilePreview = async (
  file: File,
  dataUrl: string
): Promise<{ textContent: string; summaryLabel: string }> => {
  const lowerName = file.name.toLowerCase();
  const lowerType = (file.type || '').toLowerCase();

  try {
    if (
      lowerType.startsWith('text/') ||
      lowerName.match(/\.(txt|md|json|xml|log)$/i)
    ) {
      const text = await file.text();
      return {
        textContent: text,
        summaryLabel: 'Dokumen teks siap dibaca langsung secara penuh',
      };
    }

    if (
      lowerName.match(/\.(xlsx|xls|ods|csv)$/i) ||
      lowerType.includes('spreadsheetml') ||
      lowerType.includes('ms-excel') ||
      lowerType === 'text/csv'
    ) {
      const buf = await file.arrayBuffer();
      const sheets = parseSpreadsheetFromBytes(new Uint8Array(buf));
      const totalRows = sheets.reduce((acc, s) => acc + s.rows.length, 0);
      return {
        textContent: spreadsheetSheetsToText(sheets),
        summaryLabel: `${sheets.length} sheet • ${totalRows} baris tabel siap dilihat penuh`,
      };
    }

    if (lowerName.endsWith('.docx') || lowerType.includes('wordprocessingml')) {
      const buf = await file.arrayBuffer();
      const parsed = await parseDocxFromBytes(new Uint8Array(buf));
      return {
        textContent: parsed.text,
        summaryLabel: parsed.text
          ? `Dokumen Word (${parsed.text.split(/\s+/).length} kata) siap dibaca penuh`
          : 'Dokumen Word siap dilihat penuh',
      };
    }

    if (lowerName.endsWith('.pdf') || lowerType.includes('pdf')) {
      const bytes = dataUrlToUint8Array(dataUrl) || new Uint8Array(await file.arrayBuffer());
      const pdfInfo = await extractPdfTextFromBytes(bytes, Infinity);
      return {
        textContent: pdfInfo.text,
        summaryLabel: `PDF ${pdfInfo.numPages} halaman siap dilihat penuh tanpa batasan`,
      };
    }
  } catch (err) {
    console.warn('File preview extraction warning:', err);
  }

  return {
    textContent: '',
    summaryLabel: isSafeRasterImageDataUrl(dataUrl)
      ? 'Gambar siap dilihat langsung'
      : 'Berkas siap disimpan',
  };
};
