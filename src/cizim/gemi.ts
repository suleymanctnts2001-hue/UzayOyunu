import { alevBoyu, salinim } from '../mantik/hareket';
import { gorselYukle, tuvalAc } from './gorseller';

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
  private constructor(
    private readonly resim: HTMLCanvasElement,
    private readonly alev: HTMLCanvasElement,
    private readonly motorlar: GemiVerisi['motorlar'],
    private readonly yer: GemiYeri,
    private readonly olcek: number,
    private readonly faz: number,
  ) {}

  static async yukle(veri: GemiVerisi, yer: GemiYeri, olcek: number, faz: number): Promise<Gemi> {
    const kaynak = await gorselYukle(veri.gorselYan);
    const genislik = yer.genislik * olcek;
    const [resim, c] = tuvalAc(genislik, (genislik * kaynak.height) / kaynak.width);
    c.drawImage(kaynak, 0, 0, resim.width, resim.height);
    const kalinlik = (veri.motorlar[0]?.kalinlik ?? 0) * resim.height;
    return new Gemi(resim, alevResmi(veri.alevRengi, genislik * 0.27, kalinlik), veri.motorlar, yer, olcek, faz);
  }

  ciz(c: CanvasRenderingContext2D, saniye: number): void {
    const { resim, alev, yer, olcek } = this;
    const sol = Math.round(yer.x * olcek - resim.width / 2);
    const ust = Math.round(
      yer.y * olcek - resim.height / 2 + salinim(saniye, yer.salinim * olcek, yer.periyot, this.faz),
    );
    c.globalCompositeOperation = 'lighter';
    this.motorlar.forEach((motor, i) => {
      const boy = alev.width * alevBoyu(saniye, this.faz + i * 1.7);
      c.drawImage(alev, sol + motor.x * resim.width - boy, ust + motor.y * resim.height - alev.height / 2, boy, alev.height);
    });
    c.globalCompositeOperation = 'source-over';
    c.drawImage(resim, sol, ust);
  }
}
