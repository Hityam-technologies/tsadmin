/**
 * Resizes and compresses an image file in the browser before uploading so it stays
 * well under the 4.5 MB serverless proxy request limit and loads quickly in the app.
 *
 * Returns the original file unchanged if compression is unavailable, fails, or
 * the file is already smaller than `skipBelowBytes`.
 */
export async function compressImage(
  file,
  {
    maxDimension = 1024,
    maxBytes = 3.5 * 1024 * 1024,
    skipBelowBytes = 400 * 1024,
    quality = 0.85,
  } = {},
) {
  if (!file || typeof file.size !== 'number') return file;
  if (file.size <= skipBelowBytes) return file;
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return file;
  }

  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    const isPng = file.type === 'image/png';
    const targetMime = isPng ? 'image/webp' : 'image/jpeg';
    const ext = targetMime === 'image/webp' ? 'webp' : 'jpg';

    const toBlob = (mime, q) =>
      new Promise((resolve) => canvas.toBlob(resolve, mime, q));

    let blob = await toBlob(targetMime, quality);
    if (blob && blob.size > maxBytes) {
      blob = await toBlob(targetMime, 0.72);
    }
    if (blob && blob.size > maxBytes) {
      blob = await toBlob('image/jpeg', 0.6);
    }

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const finalExt = blob.type === 'image/jpeg' ? 'jpg' : ext;
    const baseName = String(file.name || 'image').replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.${finalExt}`, {
      type: blob.type || targetMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    bitmap?.close?.();
  }
}
