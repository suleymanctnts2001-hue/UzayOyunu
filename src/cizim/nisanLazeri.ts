import { boyutlandir, gorselYukle, siluet } from './gorseller';

interface Nokta { x: number; y: number }
type Resim = HTMLCanvasElement;
interface Atis { bas: Nokta; son: Nokta; yol: number; bitti: number | null }

/** Isının gemiye değdikten sonra sönme süresi. */
const SONME = 0.28;
const sinir = (x: number) => Math.max(0, Math.min(1, x));
const yumusak = (x: number) => sinir(x) ** 2 * (3 - 2 * sinir(x));

/**
 * Nişancının lazeri. Nişan sırasında namluda ışık birikir ve ince ışın gemiye uzanır,
 * ateşte kalın ışın patlayıp değdiği yerde kıvılcım çıkarır. Süreyi ve hasarı savaş belirler.
 */
export class NisanLazeri {
  private readonly atislar = new Map<number, Atis>();
  azalt = false;

  private constructor(private readonly r: { isik: Resim; beyaz: Resim; kivilcim: Resim; patlama: Resim }, private readonly olcek: number) {}

  static async yukle(olcek: number): Promise<NisanLazeri> {
    const al = async (ad: string, renk: string, boy: number) => siluet(boyutlandir(await gorselYukle(`sandiklar/efekt/${ad}.png`), boy * olcek), renk);
    const [isik, beyaz, kivilcim, patlama] = await Promise.all([al('parlama', '#ff3a2c', 80), al('parlama', '#ffe2d8', 40), al('kivilcim', '#ff8a5c', 90), al('isik_patlamasi', '#ff5a3c', 90)]);
    return new NisanLazeri({ isik, beyaz, kivilcim, patlama }, olcek);
  }

  temizle(): void {
    this.atislar.clear();
  }

  /** `p`: nişanın ne kadarı geçti, 0-1. */
  nisan(c: CanvasRenderingContext2D, bas: Nokta, son: Nokta, p: number, saniye: number): void {
    const o = this.olcek;
    const uzanma = yumusak(p / 0.45);
    const uc = { x: bas.x + (son.x - bas.x) * uzanma, y: bas.y + (son.y - bas.y) * uzanma };
    const kilit = p > 0.75 && !this.azalt ? 0.6 + 0.4 * Math.sin(saniye * 55) : 1; // Ateşten hemen önce titrer
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    this.cizgi(c, bas, uc, '#ff2a1e', (3 + 3 * p) * o, (0.1 + 0.16 * p) * kilit);
    this.cizgi(c, bas, uc, '#ff6a58', (0.7 + 0.5 * p) * o, (0.45 + 0.5 * p) * kilit);
    // Namluya doğru akan ışık parçaları
    if (!this.azalt) {
      c.setLineDash([7 * o, 34 * o]);
      c.lineDashOffset = saniye * 150 * o;
      this.cizgi(c, bas, uc, '#ffd0c4', 1.3 * o, 0.75 * uzanma);
      c.setLineDash([]);
    }
    this.isik(c, this.r.isik, bas, (14 + 34 * p) * (1 + 0.08 * Math.sin(saniye * 30)), 0.55 + 0.45 * p);
    this.isik(c, this.r.beyaz, bas, 5 + 15 * p, p);
    c.restore();
  }

  /** Yoldaki atış. Işının ucu merminin yerindedir. */
  al(kimlik: number, bas: Nokta, son: Nokta, yol: number): void {
    this.atislar.set(kimlik, { bas: { ...bas }, son: { ...son }, yol, bitti: null });
  }

  /** `yoldakiler`: bu karede hâlâ uçan mermiler. */
  ciz(c: CanvasRenderingContext2D, yoldakiler: ReadonlySet<number>, saniye: number): void {
    if (this.atislar.size === 0) return;
    const o = this.olcek;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    for (const [kimlik, a] of this.atislar) {
      if (!yoldakiler.has(kimlik)) a.bitti ??= saniye;
      const p = a.bitti === null ? 0 : (saniye - a.bitti) / SONME;
      if (p >= 1) {
        this.atislar.delete(kimlik);
        continue;
      }
      const yol = a.bitti === null ? yumusak(a.yol * 1.6) : 1;
      const uc = { x: a.bas.x + (a.son.x - a.bas.x) * yol, y: a.bas.y + (a.son.y - a.bas.y) * yol };
      const guc = (1 - p) ** 1.5 * (this.azalt ? 0.6 : 1);
      this.cizgi(c, a.bas, uc, '#ff1f14', 13 * o * (1 - 0.6 * p), 0.28 * guc);
      this.cizgi(c, a.bas, uc, '#ff4a36', 6 * o * (1 - 0.7 * p), 0.8 * guc);
      this.cizgi(c, a.bas, uc, '#fff0ea', 2.2 * o * (1 - 0.8 * p), guc);
      this.isik(c, this.r.isik, a.bas, 52, guc);
      if (yol < 1) continue;
      this.isik(c, this.r.isik, a.son, 62 - 20 * p, guc);
      this.isik(c, this.r.patlama, a.son, 26 + 44 * p, guc);
      this.isik(c, this.r.beyaz, a.son, 26 * (1 - p), guc);
      if (!this.azalt) this.isik(c, this.r.kivilcim, a.son, 22 + 60 * p, 1 - p);
    }
    c.restore();
  }

  private cizgi(c: CanvasRenderingContext2D, a: Nokta, b: Nokta, renk: string, kalin: number, alfa: number): void {
    c.globalAlpha = sinir(alfa);
    c.strokeStyle = renk;
    c.lineWidth = kalin;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }

  private isik(c: CanvasRenderingContext2D, r: Resim, { x, y }: Nokta, boy: number, alfa: number): void {
    c.globalAlpha = sinir(alfa);
    const en = boy * this.olcek;
    const yuk = (en * r.height) / r.width;
    c.drawImage(r, x - en / 2, y - yuk / 2, en, yuk);
  }
}
