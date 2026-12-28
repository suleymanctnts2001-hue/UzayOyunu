import { salinim } from '../mantik/hareket';
import veri from '../veri/skillEfektleri.json';
import { boyutlandir, gorselYukle } from './gorseller';
import type { Nokta } from './skillEfektleri';

/** Dronun derinliği: 0 gerideki sıra, 1 geminin hizası, 2 öndeki sıra. */
type Sira = 0 | 1 | 2;
const { yerler, turler, boylar } = veri.dronlar as { yerler: [number, number, Sira][]; turler: string[]; boylar: number[] };
export const EN_COK_DRON = yerler.length;

/** Taşıyıcı'nın çevresinde gezen dronlar. Kural bilmez, kaç tane olduğu söylenir. */
export class Dronlar {
  /** Her dronun gemiden yerine varışı, 0-1. */
  private readonly varis = new Array<number>(EN_COK_DRON).fill(0);
  private constructor(private readonly resimler: HTMLCanvasElement[][], private readonly komutan: HTMLCanvasElement[], private readonly olcek: number) {}

  static async yukle(olcek: number): Promise<Dronlar> {
    const boyla = async (ad: string) => {
      const g = await gorselYukle(`dronlar/${ad}.png`);
      return boylar.map((en) => boyutlandir(g, en * olcek));
    };
    const [komutan, ...digerleri] = await Promise.all(['komutan_drone', ...turler].map(boyla));
    return new Dronlar(digerleri, komutan!, olcek);
  }

  yurut(adet: number, dt: number): void {
    for (let i = 0; i < EN_COK_DRON; i++) this.varis[i] = Math.max(0, Math.min(1, this.varis[i]! + (i < adet ? dt / (0.35 + i * 0.03) : -dt / 0.3)));
  }

  /** `gemi`: ana geminin merkezi, `kayma`: filonun yatay kayması (şerit birimi). */
  yer(i: number, saniye: number, gemi: Nokta, kayma: number): Nokta {
    const [x, y] = yerler[i % EN_COK_DRON]!;
    const p = this.varis[i] ?? 1;
    const e = p * p * (3 - 2 * p);
    const hedef = { x: (x + kayma + salinim(saniye, 2.5, 5.3, i * 2.1)) * this.olcek, y: (y + salinim(saniye, 3, 2.9 + (i % 3) * 0.5, i * 1.7)) * this.olcek };
    return { x: gemi.x + (hedef.x - gemi.x) * e, y: gemi.y + (hedef.y - gemi.y) * e };
  }

  ciz(c: CanvasRenderingContext2D, sira: Sira, saniye: number, gemi: Nokta, kayma: number, emir: boolean): void {
    for (let i = 0; i < EN_COK_DRON; i++) {
      if (yerler[i]![2] !== sira || this.varis[i]! <= 0) continue;
      const resim = (emir && i % 3 === 0 ? this.komutan : this.resimler[i % this.resimler.length]!)[sira]!;
      const { x, y } = this.yer(i, saniye, gemi, kayma);
      c.globalAlpha = Math.min(1, this.varis[i]! * 2) * (sira === 0 ? 0.85 : 1);
      c.drawImage(resim, Math.round(x - resim.width / 2), Math.round(y - resim.height / 2));
    }
    c.globalAlpha = 1;
  }
}
