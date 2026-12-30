/**
 * Korsan kaplaması: geminin renkleri koyu metale, en canlı yerleri kırmızıya döner.
 * Baştan aşağı renkli gemilerde de yalnızca en canlı beşte biri kızarır, gövde metal kalır.
 */
const KIRMIZI_PAYI = 0.2;
const EN_AZ_CANLILIK = 0.28;

const canlilik = (r: number, g: number, b: number) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255;

/** RGBA dizisini yerinde boyar, saydamlık değişmez. */
export function korsanBoya(p: Uint8ClampedArray): void {
  const canli: number[] = [];
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]! > 40) canli.push(canlilik(p[i]!, p[i + 1]!, p[i + 2]!));
  if (!canli.length) return;
  canli.sort((a, b) => a - b);
  const esik = Math.max(EN_AZ_CANLILIK, canli[Math.floor(canli.length * (1 - KIRMIZI_PAYI))]!);
  for (let i = 0; i < p.length; i += 4) {
    const [r, g, b] = [p[i]!, p[i + 1]!, p[i + 2]!];
    const isik = (0.3 * r + 0.55 * g + 0.15 * b) / 255;
    if (canlilik(r, g, b) >= esik) {
      const parlak = Math.max(r, g, b) / 255;
      [p[i], p[i + 1], p[i + 2]] = [60 + 185 * parlak, 12 + 60 * isik, 10 + 45 * isik];
    } else [p[i], p[i + 1], p[i + 2]] = [22 + 138 * isik, 12 + 122 * isik, 10 + 106 * isik];
  }
}
/** Resmin boyanmış kopyası. */
export function korsanResmi(resim: HTMLCanvasElement | HTMLImageElement): HTMLCanvasElement {
  const tuval = document.createElement('canvas');
  [tuval.width, tuval.height] = resim instanceof HTMLImageElement ? [resim.naturalWidth, resim.naturalHeight] : [resim.width, resim.height];
  const c = tuval.getContext('2d')!;
  c.drawImage(resim, 0, 0);
  const veri = c.getImageData(0, 0, tuval.width, tuval.height);
  korsanBoya(veri.data);
  c.putImageData(veri, 0, 0);
  return tuval;
}
