import { alevBoyu, salinim } from '../mantik/hareket';
import { boyutlandir, gorselYukle, kenarCizgisi, siluet, tuvalAc } from './gorseller';

export interface GemiVerisi {
  gorselYan: string;
  /** Konum ve kalınlık geminin genişliğine ve yüksekliğine oranlıdır. */
  motorlar: { x: number; y: number; kalinlik: number }[];
  alevRengi: string;
}
export interface GemiYeri {
  x: number;
  y: number;
  genislik: number;
  salinim: number;
  periyot: number;
}

/** Ucu solda, parlak ağzı sağda duran alev. Her karede yalnızca boyu değiştirilerek çizilir. */
function alevResmi(renk: string, boy: number, kalinlik: number): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(boy, kalinlik * 2);
  const orta = tuval.height / 2;
  const damla = (uzunluk: number, yaricap: number, renkler: [string, string, string]) => {
    const gecis = c.createLinearGradient(boy, 0, boy - uzunluk, 0);
    gecis.addColorStop(0, renkler[0]);
    gecis.addColorStop(0.35, renkler[1]);
    gecis.addColorStop(1, renkler[2]);
    c.fillStyle = gecis;
    c.beginPath();
    c.moveTo(boy, orta - yaricap);
    c.quadraticCurveTo(boy - uzunluk * 0.45, orta - yaricap, boy - uzunluk, orta);
    c.quadraticCurveTo(boy - uzunluk * 0.45, orta + yaricap, boy, orta + yaricap);
    c.fill();
  };
  damla(boy, kalinlik * 0.85, [`${renk}70`, `${renk}40`, `${renk}00`]);
  damla(boy * 0.8, kalinlik * 0.5, [renk, `${renk}cc`, `${renk}00`]);
  damla(boy * 0.45, kalinlik * 0.28, ['#ffffff', '#ffffffdd', `${renk}00`]);
  return tuval;
}

export class Gemi {
  /** Vurulunca 1 olur ve söner. */
  parlama = 0;
  /** Ateş edince 1 olur ve söner. */
  tepme = 0;
  /** Yerleşimdeki yerinden anlık uzaklığı, şerit birimiyle (ölçeksiz). */
  kayma = { x: 0, y: 0 };
  /** Verilirse geminin kenarını bu renkte ince bir çizgi sarar. */
  cizgi: string | null = null;
  private cizgiResmi: { renk: string; resim: HTMLCanvasElement } | null = null;
  /** Kaçış Manevrası'nda gemi yukarı aşağı süzülür, şerit birimiyle. */
  suzulme = 0;
  private readonly beyaz: HTMLCanvasElement;
  private kopya: HTMLCanvasElement | null = null;

  private constructor(
    private readonly resim: HTMLCanvasElement,
    private readonly alev: HTMLCanvasElement,
    private readonly motorlar: GemiVerisi['motorlar'],
    private readonly yer: GemiYeri,
    private readonly olcek: number,
    private readonly faz: number,
  ) {
    this.beyaz = siluet(resim, '#ffffff');
  }

  static async yukle(veri: GemiVerisi, yer: GemiYeri, olcek: number, faz: number): Promise<Gemi> {
    const genislik = yer.genislik * olcek;
    const resim = boyutlandir(await gorselYukle(veri.gorselYan), genislik);
    const kalinlik = (veri.motorlar[0]?.kalinlik ?? 0) * resim.height;
    return new Gemi(resim, alevResmi(veri.alevRengi, genislik * 0.27, kalinlik), veri.motorlar, yer, olcek, faz);
  }

  /** Geminin o andaki merkezi, tuval pikseli olarak. */
  merkez(saniye: number): { x: number; y: number } {
    const { yer, olcek, kayma } = this;
    return { x: (yer.x + kayma.x) * olcek, y: (yer.y + kayma.y + this.suzulme) * olcek + salinim(saniye, yer.salinim * olcek, yer.periyot, this.faz) };
  }

  /** Merminin çıktığı burun noktası. */
  burun(saniye: number): { x: number; y: number } {
    const { x, y } = this.merkez(saniye);
    return { x: x + this.resim.width * 0.48, y: y + this.resim.height * 0.06 };
  }

  /** Geminin saydam mavi ikizi. */
  kopyaCiz(c: CanvasRenderingContext2D, saniye: number, uzak: { x: number; y: number }, alfa = 0.5): void {
    this.kopya ??= siluet(this.resim, '#6fa8ff');
    const m = this.merkez(saniye);
    const [x, y] = [Math.round(m.x + uzak.x * this.olcek - this.resim.width / 2), Math.round(m.y + uzak.y * this.olcek - this.resim.height / 2)];
    c.globalAlpha = alfa + 0.08 * Math.sin(saniye * 7);
    c.drawImage(this.resim, x, y);
    c.globalAlpha *= 0.7;
    c.drawImage(this.kopya, x, y);
    c.globalAlpha = 1;
  }

  ciz(c: CanvasRenderingContext2D, saniye: number): void {
    const { resim, alev, olcek } = this;
    const m = this.merkez(saniye);
    const sol = Math.round(m.x - resim.width / 2 - this.tepme * 4 * olcek);
    const ust = Math.round(m.y - resim.height / 2);
    c.globalCompositeOperation = 'lighter';
    this.motorlar.forEach((motor, i) => {
      const boy = alev.width * alevBoyu(saniye, this.faz + i * 1.7);
      c.drawImage(alev, sol + motor.x * resim.width - boy, ust + motor.y * resim.height - alev.height / 2, boy, alev.height);
    });
    c.globalCompositeOperation = 'source-over';
    c.drawImage(resim, sol, ust);
    if (this.cizgi) {
      const kalin = 1.8 * olcek;
      if (this.cizgiResmi?.renk !== this.cizgi) this.cizgiResmi = { renk: this.cizgi, resim: kenarCizgisi(resim, kalin, this.cizgi) };
      c.globalAlpha = 0.8 + 0.2 * Math.sin(saniye * 4);
      c.drawImage(this.cizgiResmi.resim, sol - kalin, ust - kalin);
      c.globalAlpha = 1;
    }
    if (this.parlama > 0) {
      c.globalAlpha = this.parlama * 0.8;
      c.drawImage(this.beyaz, sol, ust);
      c.globalAlpha = 1;
    }
  }
}
