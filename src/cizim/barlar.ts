import bilgi from '../../gorseller/bar/bar.json';
import { gorselYukle, tuvalAc } from './gorseller';

export type BarCercevesi = keyof typeof bilgi;
export type Dolgu = 'yesil' | 'kirmizi' | 'mavi' | 'mor' | 'turuncu' | 'zehir';
interface Dikdortgen {
  x: number;
  y: number;
  en: number;
  boy: number;
}
interface Kunye {
  boyut: number[];
  pencere: number[][];
  /** Sol ve sağ uç. Varsa uçlar bozulmadan ortası uzatılır. */
  dilim?: number[];
}

export interface BarDegeri {
  oran: number;
  renk: Dolgu;
  iz?: number;
  /** Boşalan yerde koyu hâliyle görünen sıradaki bar. */
  arka?: Dolgu | null;
  izRengi?: string;
}
/** Çizileceği boyuta hazırlanmış can barı: çerçeve ve pencerelerine kesilmiş dolgular. */
export class Bar {
  private constructor(
    private readonly cerceve: HTMLCanvasElement,
    private readonly pencereler: Dikdortgen[],
    private readonly dolgular: Partial<Record<Dolgu, HTMLCanvasElement>>[],
  ) {}

  get en(): number {
    return this.cerceve.width;
  }
  get boy(): number {
    return this.cerceve.height;
  }

  /** `boy` verilmezse oran korunur. Pencere başına kullanılacak dolgular `renkler` ile verilir. */
  static async yukle(ad: BarCercevesi, renkler: Dolgu[][], en: number, boy?: number): Promise<Bar> {
    const { boyut, pencere, dilim } = bilgi[ad] as Kunye;
    const [w, h] = boyut as [number, number];
    const kaynak = await gorselYukle(`bar/${ad}.png`);
    const oran = (boy ?? (en * h) / w) / h;
    const [cerceve, c] = tuvalAc(en, h * oran);
    const [sol, sag] = (dilim ?? [0, 0]) as [number, number];
    const orta = (cerceve.width - (sol + sag) * oran) / (w - sol - sag);
    const yatay = (x: number) => (x <= sol ? x * oran : x >= w - sag ? cerceve.width - (w - x) * oran : sol * oran + (x - sol) * orta);
    for (const [bas, son] of [[0, sol], [sol, w - sag], [w - sag, w]] as const) {
      if (son > bas) c.drawImage(kaynak, bas, 0, son - bas, h, yatay(bas), 0, yatay(son) - yatay(bas), cerceve.height);
    }
    const pencereler = pencere.map(([x, y, pw, ph]) => {
      const bas = Math.floor(yatay(x!));
      const ust = Math.floor(y! * oran);
      return { x: bas, y: ust, en: Math.ceil(yatay(x! + pw!)) - bas, boy: Math.ceil((y! + ph!) * oran) - ust };
    });
    const dolgular = await Promise.all(pencereler.map(async (p, i) => {
      const hazir = await Promise.all((renkler[i] ?? []).map(async (renk) => {
        const doku = await gorselYukle(`bar/dolgu_${renk}.png`);
        const [t, d] = tuvalAc(p.en, p.boy);
        const adim = (doku.width * p.boy) / doku.height;
        for (let x = 0; x < p.en; x += adim) d.drawImage(doku, x, 0, adim, p.boy);
        return [renk, t] as const;
      }));
      return Object.fromEntries(hazir) as Partial<Record<Dolgu, HTMLCanvasElement>>;
    }));
    return new Bar(cerceve, pencereler, dolgular);
  }

  /** `iz`, az önce kaybedilen canı beyaz gösterir. */
  ciz(c: CanvasRenderingContext2D, sol: number, ust: number, degerler: BarDegeri[]): void {
    const x = Math.round(sol);
    const y = Math.round(ust);
    this.pencereler.forEach((p, i) => {
      const { oran, renk, iz = 0, arka, izRengi = '#f2f6ff' } = degerler[i]!;
      const en = (o: number) => Math.round(p.en * Math.max(0, Math.min(1, o)));
      if (arka) c.drawImage(this.dolgular[i]![arka]!, x + p.x, y + p.y);
      c.fillStyle = arka ? '#050b1cb8' : '#050b1ce0';
      c.fillRect(x + p.x, y + p.y, p.en, p.boy);
      c.fillStyle = izRengi;
      if (iz > oran) c.fillRect(x + p.x, y + p.y, en(iz), p.boy);
      const dolu = oran > 0 ? Math.max(1, en(oran)) : 0;
      if (dolu > 0) c.drawImage(this.dolgular[i]![renk]!, 0, 0, dolu, p.boy, x + p.x, y + p.y, dolu, p.boy);
    });
    c.drawImage(this.cerceve, x, y);
  }

  /** Bütün pencereleri beyaza boyar, bar kırılınca. */
  parlat(c: CanvasRenderingContext2D, sol: number, ust: number, alfa: number): void {
    c.globalAlpha = alfa;
    c.fillStyle = '#ffffff';
    for (const p of this.pencereler) c.fillRect(Math.round(sol) + p.x, Math.round(ust) + p.y, p.en, p.boy);
    c.globalAlpha = 1;
  }
}
