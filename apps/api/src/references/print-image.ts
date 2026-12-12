import type { PrintMimeType } from '@segundo-cerebro/shared';

/** The type the bytes themselves show; the name and type the browser sent are not trusted. */
export function printTypeOf(data: Buffer): PrintMimeType | null {
  const starts = (hex: string) => data.subarray(0, hex.length / 2).toString('hex') === hex;
  if (starts('89504e470d0a1a0a')) return 'image/png';
  if (starts('ffd8ff')) return 'image/jpeg';
  if (starts('52494646') && data.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}
