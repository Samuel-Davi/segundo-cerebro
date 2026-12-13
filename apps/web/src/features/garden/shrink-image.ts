/** Small enough to keep exactly as it came. */
const KEEP_BYTES = 1024 * 1024;
// Long screenshots must stay readable, so the limits are the short side and the whole area, not the
// long side. Phones refuse to draw much more than this area.
const MAX_SHORT_SIDE = 2000;
const MAX_PIXELS = 16_000_000;

/** The size to draw at; never bigger than the original. */
export function targetSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(
    1,
    MAX_SHORT_SIDE / Math.min(width, height),
    Math.sqrt(MAX_PIXELS / (width * height)),
  );
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  };
}

/**
 * Re-encodes a big image on the device, before it is sent: uploads are limited online, and space
 * is small. Returns the original when it is already small or the result is not smaller.
 */
export async function shrinkImage(file: File): Promise<File> {
  if (file.size <= KEEP_BYTES) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = targetSize(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    // JPEG has no transparency: without this, see-through areas would turn black.
    context.fillStyle = 'white';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const encode = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
    let blob = await encode('image/webp');
    // Safari answers with a PNG when it cannot write WebP.
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg');
    return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file;
  } finally {
    bitmap.close();
  }
}
