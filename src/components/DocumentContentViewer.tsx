import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  dataUrlToUint8Array,
  decodeTextDataUrl,
  detectDocumentKind,
  DocumentDescriptor,
  extractPdfTextFromBytes,
  ParsedSheet,
  parseDocxFromBytes,
  parseSpreadsheetFromBytes,
  pdfjsLib,
} from '../services/documentParser';
import { getFileBlob } from '../services/localBlobStore';

interface DocumentContentViewerProps {
  doc: DocumentDescriptor & {
    id?: string;
    judul: string;
    tanggalUpload?: string;
    ukuranFile?: string;
    diuploadOleh?: string;
    fileUrl?: string;
  };
  maxHeightClass?: string;
  fullContent?: boolean;
  onDownload?: () => void;
}

const isSafeHttpUrl = (url?: string): boolean => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

// Convert sanitized mammoth HTML into safe React nodes without dangerouslySetInnerHTML
const htmlStringToSafeReactNodes = (html: string): React.ReactNode => {
  if (!html.trim()) return null;
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(html, 'text/html');

  const renderChildList = (nodes: NodeListOf<ChildNode>, keyPrefix: string): React.ReactNode[] =>
    Array.from(nodes).map((node, index) => renderNode(node, `${keyPrefix}-${index}`));

  const renderNode = (node: ChildNode, key: string): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    const children = renderChildList(el.childNodes, key);

    switch (tag) {
      case 'h1':
        return (
          <h1 key={key} className="text-lg font-extrabold text-slate-900 dark:text-white mt-4 mb-2 first:mt-0">
            {children}
          </h1>
        );
      case 'h2':
        return (
          <h2 key={key} className="text-base font-bold text-slate-900 dark:text-white mt-3.5 mb-1.5 first:mt-0">
            {children}
          </h2>
        );
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6':
        return (
          <h3 key={key} className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-3 mb-1">
            {children}
          </h3>
        );
      case 'p':
        return (
          <p key={key} className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed mb-2.5">
            {children}
          </p>
        );
      case 'strong':
      case 'b':
        return (
          <strong key={key} className="font-bold text-slate-900 dark:text-white">
            {children}
          </strong>
        );
      case 'em':
      case 'i':
        return (
          <em key={key} className="italic">
            {children}
          </em>
        );
      case 'u':
        return (
          <span key={key} className="underline">
            {children}
          </span>
        );
      case 'br':
        return <br key={key} />;
      case 'ul':
        return (
          <ul key={key} className="list-disc pl-5 mb-2.5 space-y-1 text-xs sm:text-[13px] text-slate-700 dark:text-slate-200">
            {children}
          </ul>
        );
      case 'ol':
        return (
          <ol key={key} className="list-decimal pl-5 mb-2.5 space-y-1 text-xs sm:text-[13px] text-slate-700 dark:text-slate-200">
            {children}
          </ol>
        );
      case 'li':
        return <li key={key}>{children}</li>;
      case 'table':
        return (
          <div key={key} className="overflow-x-auto my-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-left border-collapse text-xs">{children}</table>
          </div>
        );
      case 'thead':
        return (
          <thead key={key} className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100">
            {children}
          </thead>
        );
      case 'tbody':
        return (
          <tbody key={key} className="divide-y divide-slate-200 dark:divide-slate-800">
            {children}
          </tbody>
        );
      case 'tr':
        return <tr key={key}>{children}</tr>;
      case 'th':
        return (
          <th key={key} className="px-3 py-2 font-bold border border-slate-200 dark:border-slate-700">
            {children}
          </th>
        );
      case 'td':
        return (
          <td key={key} className="px-3 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
            {children}
          </td>
        );
      case 'a': {
        const href = el.getAttribute('href') || '';
        if (isSafeHttpUrl(href)) {
          return (
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 dark:text-blue-400 underline"
            >
              {children}
            </a>
          );
        }
        return <span key={key}>{children}</span>;
      }
      case 'img': {
        const src = el.getAttribute('src') || '';
        if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(src)) {
          return (
            <img
              key={key}
              src={src}
              alt={el.getAttribute('alt') || 'Lampiran dokumen'}
              className="max-w-full max-h-[340px] rounded-lg my-2 object-contain"
            />
          );
        }
        return null;
      }
      case 'blockquote':
        return (
          <blockquote key={key} className="border-l-4 border-amber-400 pl-3 italic text-slate-600 dark:text-slate-300 my-2">
            {children}
          </blockquote>
        );
      default:
        return <React.Fragment key={key}>{children}</React.Fragment>;
    }
  };

  return renderChildList(parsedDoc.body.childNodes, 'docx');
};

interface PdfCanvasRendererProps {
  fileData: string;
  zoom: number;
  maxHeightClass: string;
  fullContent?: boolean;
  fallbackText?: string;
}

const PdfCanvasRenderer: React.FC<PdfCanvasRendererProps> = ({
  fileData,
  zoom,
  maxHeightClass,
  fullContent = false,
  fallbackText,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [numPages, setNumPages] = useState(0);
  const [renderedPages, setRenderedPages] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    const bytes = dataUrlToUint8Array(fileData);
    if (!bytes) return;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [fileData]);

  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const renderAllPages = async () => {
      setLoading(true);
      setErrorMsg(null);
      const container = containerRef.current;
      if (container) container.innerHTML = '';

      try {
        const bytes = dataUrlToUint8Array(fileData);
        if (!bytes) throw new Error('Data PDF tidak valid.');

        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        const loadingTask = pdfjsLib.getDocument({ data: copy });
        activeTask = loadingTask;
        const pdf = await loadingTask.promise;

        if (cancelled) {
          await loadingTask.destroy();
          return;
        }

        setNumPages(pdf.numPages);
        setRenderedPages(0);
        const dpr = pdf.numPages > 15 ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) break;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1.25 * zoom });

          const pageWrapper = document.createElement('div');
          pageWrapper.className =
            'bg-white rounded-xl shadow-md border border-slate-200 dark:border-slate-700 overflow-hidden mx-auto w-fit max-w-full';

          const badge = document.createElement('div');
          badge.className =
            'px-3 py-1 bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-500 flex items-center justify-between';
          badge.textContent = `Halaman ${pageNum} dari ${pdf.numPages}`;
          pageWrapper.appendChild(badge);

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.maxWidth = '100%';
          canvas.style.height = 'auto';
          canvas.style.display = 'block';

          await page.render({
            canvas,
            viewport,
            transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
          }).promise;
          page.cleanup();

          pageWrapper.appendChild(canvas);
          if (!cancelled && containerRef.current) {
            containerRef.current.appendChild(pageWrapper);
            setRenderedPages(pageNum);
          }

          if (pageNum === 1 && !cancelled) {
            setLoading(false);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('PDF.js render warning:', err);
          setErrorMsg('Pratinjau halaman PDF mengalami kendala saat memuat.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    renderAllPages();

    return () => {
      cancelled = true;
      if (activeTask) {
        activeTask.destroy().catch(() => {});
      }
    };
  }, [fileData, zoom]);

  if (errorMsg) {
    return (
      <div className="space-y-3">
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>{errorMsg}</span>
          {blobUrl && (
            <a
              href={blobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Buka PDF Penuh di Tab Baru
            </a>
          )}
        </div>
        {fallbackText && (
          <pre className="font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
            {fallbackText}
          </pre>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 text-xs font-semibold text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
          <span>Memuat halaman dokumen PDF...</span>
        </div>
      )}
      {numPages > 0 && (
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between px-1">
          <span>
            {renderedPages < numPages
              ? `Memuat halaman ${renderedPages} dari ${numPages} halaman PDF...`
              : `Seluruh ${numPages} halaman PDF ditampilkan penuh tanpa batasan`}
          </span>
          {blobUrl && (
            <a
              href={blobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-bold"
            >
              <ExternalLink className="w-3 h-3" /> Buka Tab Baru
            </a>
          )}
        </div>
      )}
      <div
        ref={containerRef}
        className={`space-y-4 p-3 rounded-2xl bg-slate-100/90 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 ${
          fullContent ? '' : `overflow-y-auto ${maxHeightClass}`
        }`}
      />
    </div>
  );
};

const staticAssetDataUrlCache = new Map<string, string>();

export const DocumentContentViewer: React.FC<DocumentContentViewerProps> = ({
  doc,
  maxHeightClass = 'max-h-[540px]',
  fullContent = false,
  onDownload,
}) => {
  const heightConstraintClass = fullContent ? '' : `overflow-y-auto ${maxHeightClass}`;
  const [hydratedBlob, setHydratedBlob] = useState<string>(() =>
    !doc.fileData && doc.fileUrl && staticAssetDataUrlCache.has(doc.fileUrl)
      ? staticAssetDataUrlCache.get(doc.fileUrl) || ''
      : ''
  );
  const [isHydratingFile, setIsHydratingFile] = useState<boolean>(false);
  const [extractedPdfText, setExtractedPdfText] = useState<string>('');
  const [isExtractingPdfText, setIsExtractingPdfText] = useState<boolean>(false);
  const effectiveFileData = doc.fileData || hydratedBlob || '';
  const effectiveDoc = useMemo(
    () => ({ ...doc, fileData: effectiveFileData }),
    [doc, effectiveFileData]
  );

  useEffect(() => {
    let cancelled = false;
    setExtractedPdfText('');

    if (doc.fileData) {
      setHydratedBlob('');
      setIsHydratingFile(false);
      return;
    }

    if (doc.fileUrl && staticAssetDataUrlCache.has(doc.fileUrl)) {
      setHydratedBlob(staticAssetDataUrlCache.get(doc.fileUrl) || '');
      setIsHydratingFile(false);
      return;
    }

    setHydratedBlob('');

    const hydrateBinarySource = async () => {
      const needsFetch = Boolean(doc.id) || Boolean(doc.fileUrl && doc.fileUrl.startsWith('/'));
      if (!needsFetch) {
        setIsHydratingFile(false);
        return;
      }

      setIsHydratingFile(true);
      try {
        if (doc.id) {
          const blobData = await getFileBlob(doc.id);
          if (!cancelled && blobData) {
            setHydratedBlob(blobData);
            setIsHydratingFile(false);
            return;
          }
        }

        if (doc.fileUrl && doc.fileUrl.startsWith('/')) {
          const resp = await fetch(doc.fileUrl);
          if (resp.ok) {
            const fileBlob = await resp.blob();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve(typeof reader.result === 'string' ? reader.result : '');
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(fileBlob);
            });
            if (dataUrl) {
              staticAssetDataUrlCache.set(doc.fileUrl, dataUrl);
              if (!cancelled) {
                setHydratedBlob(dataUrl);
              }
            }
          }
        }
      } catch (err) {
        console.warn('File hydration warning:', err);
      } finally {
        if (!cancelled) setIsHydratingFile(false);
      }
    };

    void hydrateBinarySource();
    return () => {
      cancelled = true;
    };
  }, [doc.id, doc.fileData, doc.fileUrl]);

  const kind = useMemo(() => detectDocumentKind(effectiveDoc), [effectiveDoc]);
  const [pdfZoom, setPdfZoom] = useState(1);
  const [pdfViewMode, setPdfViewMode] = useState<'visual' | 'text'>('visual');
  const [copied, setCopied] = useState(false);

  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [docxData, setDocxData] = useState<{ html: string; text: string } | null>(null);
  const [docxMode, setDocxMode] = useState<'formatted' | 'text'>('formatted');
  const [isParsingOffice, setIsParsingOffice] = useState(false);
  const [officeError, setOfficeError] = useState<string | null>(null);

  useEffect(() => {
    setPdfZoom(1);
    setPdfViewMode('visual');
    setActiveSheetIdx(0);
    setDocxMode('formatted');
    setOfficeError(null);
  }, [doc.id, doc.fileName, effectiveFileData]);

  useEffect(() => {
    let cancelled = false;
    if (
      kind !== 'pdf' ||
      pdfViewMode !== 'text' ||
      !effectiveFileData ||
      extractedPdfText
    ) {
      return;
    }

    const bytes = dataUrlToUint8Array(effectiveFileData);
    if (!bytes) return;

    setIsExtractingPdfText(true);
    extractPdfTextFromBytes(bytes, Infinity)
      .then((res) => {
        if (!cancelled && res.text) {
          setExtractedPdfText(res.text);
        }
      })
      .catch((err) => {
        console.warn('Lazy PDF text extraction warning:', err);
      })
      .finally(() => {
        if (!cancelled) setIsExtractingPdfText(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kind, pdfViewMode, effectiveFileData, extractedPdfText]);

  useEffect(() => {
    let cancelled = false;
    setSheets([]);
    setDocxData(null);

    if (kind === 'spreadsheet' && effectiveFileData) {
      setIsParsingOffice(true);
      try {
        const bytes = dataUrlToUint8Array(effectiveFileData);
        if (!bytes) throw new Error('Berkas spreadsheet tidak terbaca.');
        const parsed = parseSpreadsheetFromBytes(bytes);
        if (!cancelled) setSheets(parsed);
      } catch (err) {
        if (!cancelled) setOfficeError('Gagal memparsing tabel Excel/CSV.');
        console.warn('Spreadsheet parse warning:', err);
      } finally {
        if (!cancelled) setIsParsingOffice(false);
      }
    } else if (kind === 'word' && effectiveFileData) {
      setIsParsingOffice(true);
      const bytes = dataUrlToUint8Array(effectiveFileData);
      if (!bytes) {
        setOfficeError('Berkas Word tidak terbaca.');
        setIsParsingOffice(false);
        return;
      }
      parseDocxFromBytes(bytes)
        .then((res) => {
          if (!cancelled) setDocxData(res);
        })
        .catch((err) => {
          console.warn('DOCX parse warning:', err);
          if (!cancelled) setOfficeError('Gagal memparsing dokumen Word (.docx).');
        })
        .finally(() => {
          if (!cancelled) setIsParsingOffice(false);
        });
    } else {
      setIsParsingOffice(false);
    }

    return () => {
      cancelled = true;
    };
  }, [kind, effectiveFileData]);

  const plainText = useMemo(() => {
    if (docxData?.text) return docxData.text;
    if (doc.textContent) return doc.textContent;
    return decodeTextDataUrl(effectiveFileData);
  }, [docxData, doc.textContent, effectiveFileData]);

  const handleCopyText = async () => {
    if (!plainText) return;
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (isHydratingFile && !effectiveFileData) {
    return (
      <div className="flex items-center justify-center gap-2 py-14 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
        <span>Memuat isi dokumen lengkap...</span>
      </div>
    );
  }

  // 1. Image Viewer
  if (kind === 'image' && effectiveFileData) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
            <ImageIcon className="w-4 h-4" /> Pratinjau Gambar ({doc.fileName || 'Lampiran Gambar'})
          </span>
          {doc.ukuranFile && <span className="font-mono">{doc.ukuranFile}</span>}
        </div>
        <div className="flex flex-col items-center justify-center p-4 bg-slate-100/80 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
          <img
            src={effectiveFileData}
            alt={doc.judul}
            className={`max-w-full object-contain rounded-xl shadow-md ${fullContent ? '' : 'max-h-[520px]'}`}
          />
        </div>
      </div>
    );
  }

  // 2. PDF Viewer
  if (kind === 'pdf' && effectiveFileData) {
    const pdfTextToShow = extractedPdfText || doc.textContent || '';
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <FileText className="w-4 h-4 text-red-500" />
            <span className="truncate max-w-[200px] sm:max-w-xs">{doc.fileName || 'Dokumen PDF'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(doc.textContent || effectiveFileData) && (
              <div className="inline-flex rounded-lg bg-slate-200/80 dark:bg-slate-900 p-0.5 text-[10.5px] font-bold">
                <button
                  type="button"
                  onClick={() => setPdfViewMode('visual')}
                  className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                    pdfViewMode === 'visual'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Halaman PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPdfViewMode('text')}
                  className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                    pdfViewMode === 'text'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Teks PDF
                </button>
              </div>
            )}

            {pdfViewMode === 'visual' && (
              <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                  className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                  title="Perkecil"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10.5px] font-mono font-bold text-slate-700 dark:text-slate-200 min-w-[38px] text-center">
                  {Math.round(pdfZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
                  className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                  title="Perbesar"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {pdfViewMode === 'text' ? (
          isExtractingPdfText && !pdfTextToShow ? (
            <div className="flex items-center justify-center gap-2 py-12 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
              <span>Mengekstrak teks seluruh halaman PDF...</span>
            </div>
          ) : (
            <div className={`bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 ${heightConstraintClass}`}>
              <pre className="font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed select-text">
                {pdfTextToShow || 'Tidak ada teks yang dapat diekstrak dari PDF ini.'}
              </pre>
            </div>
          )
        ) : (
          <PdfCanvasRenderer
            fileData={effectiveFileData}
            zoom={pdfZoom}
            maxHeightClass={maxHeightClass}
            fullContent={fullContent}
            fallbackText={pdfTextToShow}
          />
        )}
      </div>
    );
  }

  // 3. Word (.docx) Viewer
  if (kind === 'word') {
    const safeNodes = docxData?.html ? htmlStringToSafeReactNodes(docxData.html) : null;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-700 dark:text-blue-300">
            <FileText className="w-4 h-4" /> Dokumen Word ({doc.fileName || 'DOCX'})
          </span>
          <div className="flex items-center gap-1.5">
            {docxData?.text && (
              <div className="inline-flex rounded-lg bg-slate-200/80 dark:bg-slate-900 p-0.5 text-[10.5px] font-bold">
                <button
                  type="button"
                  onClick={() => setDocxMode('formatted')}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    docxMode === 'formatted'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Format Dokumen
                </button>
                <button
                  type="button"
                  onClick={() => setDocxMode('text')}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    docxMode === 'text'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Teks Polos
                </button>
              </div>
            )}
            {plainText && (
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10.5px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Disalin' : 'Salin Teks'}</span>
              </button>
            )}
          </div>
        </div>

        {isParsingOffice ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>Membaca isi dokumen Word...</span>
          </div>
        ) : officeError && !plainText ? (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
            {officeError}
          </div>
        ) : docxMode === 'formatted' && safeNodes ? (
          <div className={`bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-inner ${heightConstraintClass}`}>
            {safeNodes}
          </div>
        ) : (
          <div className={`bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 ${heightConstraintClass}`}>
            <pre className="font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed select-text">
              {plainText || 'Isi dokumen Word kosong.'}
            </pre>
          </div>
        )}
      </div>
    );
  }

  // 4. Spreadsheet (XLSX / XLS / CSV / ODS) Viewer
  if (kind === 'spreadsheet') {
    const activeSheet = sheets[activeSheetIdx] || sheets[0];
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <FileSpreadsheet className="w-4 h-4" /> Pratinjau Spreadsheet ({doc.fileName || 'Excel'})
          </span>
          {sheets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {sheets.map((sheet, idx) => (
                <button
                  key={sheet.sheetName}
                  type="button"
                  onClick={() => setActiveSheetIdx(idx)}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                    idx === activeSheetIdx
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {sheet.sheetName}
                </button>
              ))}
            </div>
          )}
        </div>

        {isParsingOffice ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Membaca isi tabel spreadsheet...</span>
          </div>
        ) : activeSheet && activeSheet.rows.length > 0 ? (
          <div className={`overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 ${fullContent ? '' : `overflow-y-auto ${maxHeightClass}`}`}>
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 dark:bg-slate-900 sticky top-0 z-10">
                <tr>
                  <th className="px-2.5 py-2 border-b border-r border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-400 w-10 text-center">
                    #
                  </th>
                  {activeSheet.rows[0].map((col, cIdx) => (
                    <th
                      key={cIdx}
                      className="px-3 py-2 border-b border-r border-slate-200 dark:border-slate-800 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap"
                    >
                      {col || `Kolom ${cIdx + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {activeSheet.rows.slice(1).map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/60">
                    <td className="px-2.5 py-1.5 border-r border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-400 text-center">
                      {rIdx + 1}
                    </td>
                    {activeSheet.rows[0].map((_, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3 py-1.5 border-r border-slate-100 dark:border-slate-800/70 text-slate-700 dark:text-slate-300 whitespace-nowrap"
                      >
                        {row[cIdx] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : plainText ? (
          <div className={`bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 ${heightConstraintClass}`}>
            <pre className="font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed select-text">
              {plainText}
            </pre>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {officeError || 'Sheet spreadsheet kosong.'}
          </div>
        )}
      </div>
    );
  }

  // 5. Text / Extracted Content Viewer
  if (plainText) {
    return (
      <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-inner">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
          <span className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
            <FileCode className="w-4 h-4" /> Isi Dokumen ({doc.fileName || 'Dokumen Teks'})
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-slate-400">{doc.ukuranFile || 'Teks Asli'}</span>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10.5px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Disalin' : 'Salin'}</span>
            </button>
          </div>
        </div>
        <pre
          className={`font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed pr-2 select-text selection:bg-amber-500 selection:text-white ${heightConstraintClass}`}
        >
          {plainText}
        </pre>
      </div>
    );
  }

  // 6. Metadata / External URL Fallback
  return (
    <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-slate-900 dark:text-white">{doc.fileName || doc.judul}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Format berkas ini tidak memiliki pratinjau teks langsung. Silakan unduh berkas untuk membukanya.
          </p>
        </div>
        {onDownload && (
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Unduh
          </button>
        )}
      </div>

      {isSafeHttpUrl(doc.fileUrl) && (
        <a
          href={doc.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Buka Tautan Dokumen
        </a>
      )}
    </div>
  );
};
