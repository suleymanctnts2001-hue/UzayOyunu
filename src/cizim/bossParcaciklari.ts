import { DONGU } from '../mantik/bossHareketi';
import { tuvalAc } from './gorseller';

type C = CanvasRenderingContext2D;

/** Tohumlu sayı üreteci: parçacıklar her karede aynı yolda kalır. */
const say = (i: number, n: number) => {
  const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const RENK: Record<string, string> = { kor: '255,150,50' };
const noktalar = new Map<string, HTMLCanvasElement>();
function nokta(tur: string): HTMLCanvasElement {
  let t = noktalar.get(tur);
  if (t) return t;
  const [tuval, c] = tuvalAc(32, 32);
  const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  const renk = RENK[tur] ?? RENK['kor']!;
  g.addColorStop(0, '#fff3d8');
  g.addColorStop(0.18, `rgba(${renk},1)`);
  g.addColorStop(0.45, `rgba(${renk},.3)`);
  g.addColorStop(1, `rgba(${renk},0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 32);
  noktalar.set(tur, (t = tuval));
  return t;
}

/** Bossun çevresindeki kor parçacıkları. Yarısı gövdenin arkasından, yarısı önünden geçer. */
export function bossParcaciklari(c: C, tur: string, { x, y, en, boy }: { x: number; y: number; en: number; boy: number }, faz: number, adet: number, onde: boolean): void {
  const resim = nokta(tur);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = onde ? 0 : 1; i < adet; i += 2) {
    const p = ((faz * (say(i, 3) < 0.5 ? 1 : 2)) / DONGU + say(i, 2)) % 1;
    const px = x + (say(i, 0) - 0.5) * en * 0.95 + p * en * 0.12 + (Math.sin(p * 9 + i) * 4 * en) / 240;
    const py = y + (say(i, 1) - 0.5) * boy * 0.7 - p * boy * 0.55;
    const r = ((0.7 + 0.7 * say(i, 4)) * en * 5) / 240;
    c.globalAlpha = 0.85 * Math.sin(Math.PI * p) * Math.min(1, adet - i); // Sayı artarken yenisi solarak belirir
    c.drawImage(resim, px - r, py - r, 2 * r, 2 * r);
  }
  c.restore();
}
