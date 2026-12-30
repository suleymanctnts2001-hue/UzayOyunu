import { boyutlandir, gorselYukle, siluet, tuvalAc } from './gorseller';
import type { Nokta } from './skillEfektleri';

type C = CanvasRenderingContext2D;
type Resim = HTMLCanvasElement;
interface Vurus {
  hedef: number;
  /** Hedefin merkezine göre değdiği yer. */
  yer: Nokta;
  renk: string;
  /** Hedefin genişliği, tuval pikseli. */
  en: number;
  guc: number;
  /** Kıvılcımların saçıldığı yön, açı. */
  yon: number;
  bas: number;
  tohum: number;
}
const SURE = [0.2, 0.42, 0.5, 0.62];
const EN_COK = 14;
const zar = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/**
 * Çarpma anı. Halkanın uzak yarısı hedefin arkasından, yakın yarısı önünden geçer, parlama değdiği yerde açılır,
 * ışığı gövdeye vurur. Hedefle birlikte hareket eder.
 */
export class Carpismalar {
  private liste: Vurus[] = [];
  azalt = false;
  private constructor(private readonly olcek: number, private readonly parlama: Resim) {}

  static async yukle(olcek: number): Promise<Carpismalar> {
    return new Carpismalar(olcek, boyutlandir(await gorselYukle('sandiklar/efekt/parlama.png'), 64 * olcek));
  }
  temizle(): void {
    this.liste = [];
  }
  ekle(hedef: number, yer: Nokta, renk: string, en: number, guc: 0 | 1 | 2 | 3, yon: number, saniye: number): void {
    this.liste = this.liste.filter((v) => saniye - v.bas < SURE[v.guc]!);
    if (this.liste.length >= (this.azalt ? 4 : EN_COK)) this.liste.shift();
    this.liste.push({ hedef, yer, renk, en, guc, yon, bas: saniye, tohum: Math.random() * 1000 });
  }

  /** Hedefin gövdesine vuran ışıklar, merkezine göre. */
  isiklar(hedef: number, saniye: number): { yer: Nokta; renk: string; alfa: number; yaricap: number }[] {
    return this.liste.filter((v) => v.hedef === hedef && saniye >= v.bas && saniye - v.bas < SURE[v.guc]!)
      .map((v) => ({ yer: v.yer, renk: v.renk, alfa: (0.45 + 0.08 * v.guc) * (1 - (saniye - v.bas) / SURE[v.guc]!), yaricap: v.en * (0.45 + 0.12 * v.guc) }));
  }

  ciz(c: C, hedef: number, merkez: Nokta, saniye: number, kat: 'arka' | 'on'): void {
    const o = this.olcek;
    for (const v of this.liste) {
      const p = (saniye - v.bas) / SURE[v.guc]!;
      if (v.hedef !== hedef || p < 0 || p >= 1) continue;
      const [x, y] = [merkez.x + v.yer.x, merkez.y + v.yer.y];
      const acil = 1 - (1 - p) ** 3;
      c.save();
      c.globalCompositeOperation = 'lighter';
      if (v.guc > 0) {
        // Yatık halka hedefi sarar: üst yarısı uzakta, alt yarısı yakında
        const rx = v.en * (0.3 + (0.3 + 0.12 * v.guc) * acil);
        c.strokeStyle = v.renk;
        c.beginPath();
        c.ellipse(merkez.x + v.yer.x * 0.35, merkez.y + v.yer.y * 0.35, rx, rx * 0.4, 0, kat === 'arka' ? Math.PI : 0, kat === 'arka' ? 2 * Math.PI : Math.PI);
        for (const [kalin, alfa] of [[6 + 2 * v.guc, 0.2], [1.6 + 0.5 * v.guc, 0.85]] as const) {
          c.globalAlpha = alfa * (1 - p) * (kat === 'arka' ? 0.7 : 1) * (this.azalt ? 0.6 : 1);
          c.lineWidth = kalin * (1 - 0.5 * p) * o;
          c.stroke();
        }
      }
      const resim = this.renkli(v.renk);
      const boy = (kat === 'arka' ? 1.35 : 0.62) * (34 + 26 * v.guc) * (0.55 + 0.6 * acil) * o;
      c.globalAlpha = (kat === 'arka' ? 0.75 : 0.9) * (1 - p) ** 1.4;
      c.drawImage(resim, x - boy / 2, y - boy / 2, boy, boy);
      if (kat === 'on') {
        const cekirdek = boy * 0.45 * (1 - p);
        c.drawImage(this.parlama, x - cekirdek / 2, y - cekirdek / 2, cekirdek, cekirdek);
      }
      if (!this.azalt) this.kivilcimlar(c, v, x, y, p, acil, kat);
      c.restore();
    }
  }

  /** Yarısı hedefin arkasına, yarısı önüne saçılır. Öndekiler daha iri ve hızlıdır. */
  private kivilcimlar(c: C, v: Vurus, x: number, y: number, p: number, acil: number, kat: 'arka' | 'on'): void {
    const o = this.olcek;
    c.lineCap = 'round';
    c.strokeStyle = kat === 'on' ? '#fff4e0' : v.renk;
    for (let i = kat === 'on' ? 0 : 1; i < 4 + 5 * v.guc; i += 2) {
      const aci = v.yon + (zar(v.tohum + i) - 0.5) * 2.6;
      const yol = (14 + 20 * v.guc) * (0.5 + zar(v.tohum + i * 3.7)) * (kat === 'on' ? 1.2 : 0.85) * o;
      const [r1, r2] = [yol * acil, yol * Math.max(0, acil - 0.28 * (1 - p))];
      c.globalAlpha = (1 - p) * (kat === 'on' ? 0.95 : 0.6);
      c.lineWidth = (kat === 'on' ? 1.7 : 1.1) * (1 - 0.6 * p) * o;
      c.beginPath();
      c.moveTo(x + Math.cos(aci) * r2, y + Math.sin(aci) * r2 * 0.8);
      c.lineTo(x + Math.cos(aci) * r1, y + Math.sin(aci) * r1 * 0.8);
      c.stroke();
    }
  }

  private readonly renkliler = new Map<string, Resim>();
  private renkli(renk: string): Resim {
    let r = this.renkliler.get(renk);
    if (!r) this.renkliler.set(renk, (r = siluet(this.parlama, renk)));
    return r;
  }
}

const renkler = new WeakMap<Resim, string>();
/** Görselin en canlı renklerinin ortalaması. Çarpmanın ışığı skilin kendi renginde olur. */
export function ortakRenk(resim: Resim): string {
  let renk = renkler.get(resim);
  if (renk) return renk;
  const [, c] = tuvalAc(16, 16);
  c.drawImage(resim, 0, 0, 16, 16);
  const { data } = c.getImageData(0, 0, 16, 16);
  const t = [0, 0, 0];
  let agirlik = 1e-6;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!];
    const w = (a / 255) * (0.02 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255) * (Math.max(r, g, b) / 255);
    t[0]! += r * w; t[1]! += g * w; t[2]! += b * w;
    agirlik += w;
  }
  const enCok = Math.max(1, ...t);
  renk = `#${t.map((x) => Math.round(Math.min(255, (x / enCok) * 255)).toString(16).padStart(2, '0')).join('')}`; // En parlak hâli
  renkler.set(resim, renk);
  return renk;
}

let gecici: Resim | null = null;
/** Yakındaki patlamanın ışığı gövdenin yalnızca o yanını aydınlatır. `beyaz`: gövdenin silueti, `yer` ona göre. */
export function govdeIsigi(c: C, beyaz: Resim, sol: number, ust: number, yer: Nokta, renk: string, alfa: number, yaricap: number): void {
  if (alfa <= 0.02) return;
  if (!gecici || gecici.width < beyaz.width || gecici.height < beyaz.height) [gecici] = tuvalAc(Math.max(beyaz.width, gecici?.width ?? 0), Math.max(beyaz.height, gecici?.height ?? 0));
  const k = gecici.getContext('2d')!;
  k.globalCompositeOperation = 'source-over';
  k.clearRect(0, 0, gecici.width, gecici.height);
  k.drawImage(beyaz, 0, 0);
  k.globalCompositeOperation = 'source-in';
  const g = k.createRadialGradient(yer.x, yer.y, 0, yer.x, yer.y, Math.max(1, yaricap));
  g.addColorStop(0, renk);
  g.addColorStop(1, `${renk}00`);
  k.fillStyle = g;
  k.fillRect(0, 0, gecici.width, gecici.height);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = Math.min(1, alfa);
  c.drawImage(gecici, 0, 0, beyaz.width, beyaz.height, sol, ust, beyaz.width, beyaz.height);
  c.restore();
}
