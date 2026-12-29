import { DONGU } from '../mantik/bossHareketi';
import { tuvalAc } from './gorseller';

type C = CanvasRenderingContext2D;

/** Tohumlu sayı üreteci: parçacıklar her karede aynı yolda kalır. */
const say = (i: number, n: number) => {
  const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const RENK: Record<string, string> = { kor: '255,150,50', kar: '170,228,255', spor: '180,255,70', hic: '170,100,255', kivilcim: '255,185,80' };
const noktalar = new Map<string, HTMLCanvasElement>();
function nokta(tur: string): HTMLCanvasElement {
  let t = noktalar.get(tur);
  if (t) return t;
  const [tuval, c] = tuvalAc(32, 32);
  const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  const renk = RENK[tur]!;
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.18, `rgba(${renk},1)`);
  g.addColorStop(0.45, `rgba(${renk},.3)`);
  g.addColorStop(1, `rgba(${renk},0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 32);
  noktalar.set(tur, (t = tuval));
  return t;
}

/** Bossun çevresindeki parçacıklar: kor yükselir, kar düşer, spor salınır, ışık içe çekilir (`hic`), kıvılcım sıçrar. Yarısı gövdenin arkasından, yarısı önünden geçer. */
export function bossParcaciklari(c: C, tur: string, { x, y, en, boy }: { x: number; y: number; en: number; boy: number }, faz: number, adet: number, onde: boolean): void {
  const resim = nokta(tur);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = onde ? 0 : 1; i < adet; i += 2) {
    const yol = ((faz * (say(i, 3) < 0.5 ? 1 : 2)) / DONGU + say(i, 2)) % 1;
    const p = tur === 'kivilcim' ? (yol * 3) % 1 : yol;
    let px = x + (say(i, 0) - 0.5) * en * 0.95;
    let py = y + (say(i, 1) - 0.5) * boy * 0.7;
    let isik = Math.sin(Math.PI * p);
    const sal = (hiz: number, genlik: number) => (Math.sin(p * hiz + i) * genlik * en) / 240;
    if (tur === 'kor') [px, py] = [px + p * en * 0.12 + sal(9, 4), py - p * boy * 0.55];
    else if (tur === 'kar') [px, py] = [px + p * en * 0.1 + sal(6, 5), py + p * boy * 0.35];
    else if (tur === 'spor') [px, py] = [px + sal(7, 7), py + (i % 3 ? p * 0.45 : -p * 0.35) * boy];
    else if (tur === 'hic') [px, py] = [px * (1 - p) + (x - en * 0.04) * p + sal(5, 6), py * (1 - p) + (y - boy * 0.05) * p];
    else {
      px += Math.cos(i * 2.4) * p * en * 0.09;
      py += (Math.sin(i * 2.4) * p * 0.1 + p * p * 0.16) * en;
      isik = yol < 0.45 ? 1 - p : 0;
    }
    const r = ((0.7 + 0.7 * say(i, 4)) * en * 5) / 240;
    c.globalAlpha = 0.85 * isik * Math.min(1, adet - i); // Sayı artarken yenisi solarak belirir
    c.drawImage(resim, px - r, py - r, 2 * r, 2 * r);
  }
  c.restore();
}
