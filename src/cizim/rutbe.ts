import { sinEki, type Cevir } from '../dil';
import { rutbeBul, RUTBELER } from '../mantik/rutbe';
import { boyutlandir, gorselYukle } from './gorseller';
import type { Yaz } from './oyuncuPaneli';

export const rutbeGorseli = (reset: number) => {
  const { sira } = rutbeBul(reset);
  return `rutbe/${String(sira).padStart(2, '0')}_${RUTBELER[sira]}.png`;
};
export function rutbeAdi(reset: number, t: Cevir): string {
  const { ad, kat } = rutbeBul(reset);
  return kat > 1 ? `${t(ad)} ${kat}` : t(ad);
}
export const tebrikYazisi = (reset: number, t: Cevir) => {
  const rutbe = rutbeAdi(reset, t);
  return t('terfi.tebrik', { rutbe, ek: sinEki(rutbe) });
};

const [X, Y, BOY] = [54, 141, 30];
/** Şeritte can barının üstünde duran rozet ve rütbe adı. */
export class RutbeGostergesi {
  private reset = -1;
  private rozet: HTMLCanvasElement | null = null;
  private ad = '';

  constructor(private readonly olcek: number, private readonly t: Cevir) {}

  private hazirla(reset: number): void {
    if (this.reset === reset) return;
    this.reset = reset;
    this.ad = rutbeAdi(reset, this.t);
    void gorselYukle(rutbeGorseli(reset)).then((g) => {
      if (this.reset === reset) this.rozet = boyutlandir(g, BOY * this.olcek);
    });
  }

  ciz(c: CanvasRenderingContext2D, reset: number, yaz: Yaz): void {
    this.hazirla(reset);
    const o = this.olcek;
    if (this.rozet) c.drawImage(this.rozet, Math.round(X * o), Math.round(Y * o));
    yaz(this.ad, (X + BOY + 5) * o, (Y + BOY / 2 + 1) * o, 12, '#ffe9a8', 'left');
  }
}
