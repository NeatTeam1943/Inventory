function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function toJpeg(img: HTMLImageElement, maxSide: number, quality: number): string {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/** Shrinks a photo so it fits the database column (< 300 KB as a JPEG data URL;
 *  thumbnails: small side, < 50 KB). Lowers the quality first, then the size. */
export async function compressImage(file: File, maxSide = 1400, maxChars = 300_000): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    let side = maxSide;
    for (let quality = 0.82; ; quality -= 0.12) {
      const data = toJpeg(img, side, Math.max(quality, 0.4));
      if (data.length < maxChars) return data;
      if (quality <= 0.4) { side = Math.round(side * 0.75); quality = 0.94; }
      if (side < Math.min(300, maxSide / 2)) throw new Error('התמונה גדולה מדי');
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
