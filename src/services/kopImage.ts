export type KopImageKind = 'banner' | 'logo';

const MAX_DIMENSIONS: Record<KopImageKind, { width: number; height: number }> = {
  banner: { width: 1400, height: 420 },
  logo: { width: 360, height: 360 },
};

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    img.src = src;
  });

/**
 * Compresses and resizes uploaded Kop Surat banner or logo images into crisp
 * Data URLs that fit safely inside Firestore's 1 MiB document limit while
 * keeping high visual clarity for A4 PDF & print rendering.
 */
export async function optimizeKopImageFile(
  file: File,
  kind: KopImageKind
): Promise<string> {
  const isImage =
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);

  if (!isImage) {
    throw new Error('Format file harus berupa gambar (PNG, JPG, JPEG, WEBP, atau SVG).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);

  // Small SVG or compact image under 120 KB can be used directly
  if (
    (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) &&
    rawDataUrl.length <= 160_000
  ) {
    return rawDataUrl;
  }

  const img = await loadImageElement(rawDataUrl);
  const limits = MAX_DIMENSIONS[kind];
  const scale = Math.min(
    1,
    limits.width / (img.naturalWidth || limits.width),
    limits.height / (img.naturalHeight || limits.height)
  );

  const targetWidth = Math.max(1, Math.round((img.naturalWidth || limits.width) * scale));
  const targetHeight = Math.max(1, Math.round((img.naturalHeight || limits.height) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return rawDataUrl;
  }

  // Keep white background if JPEG, preserve alpha if PNG/WebP
  const hasTransparency =
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    file.type === 'image/svg+xml' ||
    /\.(png|webp|svg)$/i.test(file.name);

  if (!hasTransparency) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Try PNG if transparent & small enough; otherwise crisp WebP/JPEG
  if (hasTransparency) {
    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= 180_000) {
      return pngUrl;
    }
  }

  const webpUrl = canvas.toDataURL('image/webp', 0.88);
  if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= 180_000) {
    return webpUrl;
  }

  return canvas.toDataURL('image/jpeg', 0.85);
}
