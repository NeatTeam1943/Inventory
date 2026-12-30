import jsQR from 'jsqr';

/** The page a TeaMlay label points at. Only the part after # counts, so labels printed
 *  before the site moved to its current address still work. */
export function labelTarget(text: string): string | null {
  const m = /#\/(location|item)\/(\d+)$/.exec(text.trim());
  return m ? `/${m[1]}/${m[2]}` : null;
}

/** Reads a QR code out of a video frame or a photo; null when there is none in it. */
export function readQr(src: CanvasImageSource, width: number, height: number, canvas: HTMLCanvasElement, maxSide = 800): string | null {
  if (!width || !height) return null;
  const k = Math.min(1, maxSide / Math.max(width, height));
  canvas.width = Math.round(width * k);
  canvas.height = Math.round(height * k);
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, canvas.width, canvas.height);
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
}

/** Reads a QR code out of a photo file. A code that is small in the photo is looked for again in a larger copy. */
export async function readQrPhoto(photo: File): Promise<string | null> {
  const img = await createImageBitmap(photo);
  const canvas = document.createElement('canvas');
  const text = readQr(img, img.width, img.height, canvas) ?? readQr(img, img.width, img.height, canvas, 1600);
  img.close();
  return text;
}
