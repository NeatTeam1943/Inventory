/** A drawing that stands for the photo of a cabinet. */
export function cabinetPhoto(name: string, rows: number, cols: number): string {
  const w = 640 / cols, h = 400 / rows;
  const colors = ['#f28c28', '#3b6ea5', '#7a8ea3', '#5b8c5a'];
  const doors = Array.from({ length: rows * cols }, (_, i) => {
    const x = 40 + (i % cols) * w, y = 40 + Math.floor(i / cols) * h;
    const things = Array.from({ length: cols > 1 ? 3 : 6 }, (_x, n) => {
      const tall = 40 + ((i * 3 + n * 5) % 4) * 14;
      return `<rect x="${x + 28 + n * 92}" y="${y + h - 16 - tall}" width="66" height="${tall}" rx="5" fill="${colors[(i + n) % colors.length]}"/>`;
    }).join('');
    return `<rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" rx="6" fill="#eef2f6"/>${things}<rect x="${x + 6}" y="${y + h - 16}" width="${w - 12}" height="10" fill="#8497aa"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="500" viewBox="0 0 720 500"><rect width="720" height="500" fill="#d5dde5"/>`
    + `<rect x="30" y="30" width="660" height="420" rx="12" fill="#5d7389"/>${doors}`
    + `<text x="360" y="482" font-size="22" text-anchor="middle" font-family="sans-serif" fill="#33475b">${name}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
