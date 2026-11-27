/* Makes preview images light before they are uploaded.
   A 4000 px phone photo becomes a sharp ~2000 px WebP for the product page,
   plus a ~720 px one for the cards, so pages with many products stay fast. */

async function loadBitmap(file) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* fall back to <img> below */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Returns a smaller copy of `file` (longest side <= maxSide), as WebP when the browser can,
 * or null when the original is already small enough / the image can't be read.
 */
export async function shrinkImage(file, maxSide, quality = 0.82) {
  try {
    if (!file || !file.type || !file.type.startsWith('image/') || file.type === 'image/gif') return null;
    const bmp = await loadBitmap(file);
    const w = bmp.width, h = bmp.height;
    if (!w || !h) return null;
    const k = Math.min(1, maxSide / Math.max(w, h));
    // already small and light: keep the original
    if (k === 1 && file.size < 400 * 1024) return null;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    if (bmp.close) bmp.close();
    let blob = await toBlob(canvas, 'image/webp', quality);
    // older Safari can't write WebP: JPEG for photos, PNG when the source had transparency
    if (!blob || blob.type !== 'image/webp') {
      const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      blob = await toBlob(canvas, type, quality);
    }
    if (!blob || (k === 1 && blob.size >= file.size)) return null;
    const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    const base = (file.name || 'image').replace(/\.[^.]+$/, '');
    return new File([blob], `${base}_${canvas.width}.${ext}`, { type: blob.type });
  } catch {
    return null;
  }
}
