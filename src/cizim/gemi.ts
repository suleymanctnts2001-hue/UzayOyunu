import { alevBoyu, salinim } from '../mantik/hareket';
import { govdeIsigi } from './carpisma';
import { korsanResmi } from './korsanKaplama';
import { boyutlandir, gorselYukle, kenarCizgisi, siluet, tuvalAc } from './gorseller';

export interface GemiVerisi {
  gorselYan: string;
  /** Konum ve kalınlık geminin genişliğine ve yüksekliğine oranlıdır. */
  motorlar: { x: number; y: number; kalinlik: number }[];
  alevRengi: string;
  /** Yerleşimdeki genişliğin katı. */
  olcu?: number;
  /** Namlunun merkeze uzaklığı, genişliğe ve yüksekliğe oranlı. */
  burun?: { x: number; y: number };
  /** Koyu gemiyi haritadan ayıran, hep duran ince ışık çizgisi. */
  kenar?: string;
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

const ISIK_PAYI = 9;

export class Gemi {
  /** Vurulunca 1 olur ve söner. */
  parlama = 0;
  /** Ateş edince 1 olur ve söner. */
  tepme = 0;
  /** Yerleşimdeki yerinden anlık uzaklığı, şerit birimiyle (ölçeksiz). */
  kayma = { x: 0, y: 0 };
  /** Geminin kenarını saran ince çizgilerin renkleri, içten dışa. */
  cizgiler: readonly string[] = [];
  private readonly cizgiResimleri = new Map<string, HTMLCanvasElement>();
  /** Görünürlük, görünmezlikte ve ışınlanırken düşer. */
  alfa = 1;
  /** Işınlanıp hedefin arkasına geçince sola bakar. */
  ters = false;
  /** Kaçış Manevrası'nda gemi yukarı aşağı süzülür, şerit birimiyle. */
  suzulme = 0;
  private readonly beyaz: HTMLCanvasElement;
  /** Geminin çevresindeki ince mavi ışık, bir kez hazırlanır. */
  private readonly isik: HTMLCanvasElement;
  private kopya: HTMLCanvasElement | null = null;
  /** Griye yakın koyu mavi hali, ilk vurulmada bir kez üretilir. */
  private karanlik: HTMLCanvasElement | null = null;

  /** Asıl ve kaplanmış resim, kaplama ilk kez takılınca üretilir. */
  private readonly asil: HTMLCanvasElement;
  private kapli: HTMLCanvasElement | null = null;
  /** Korsan kaplamasını takar ya da çıkarır. */
  set korsan(acik: boolean) {
    const yeni = acik ? (this.kapli ??= korsanResmi(this.asil)) : this.asil;
    if (yeni === this.resim) return;
    this.resim = yeni;
    this.karanlik = null;
  }

  private constructor(
    private resim: HTMLCanvasElement,
    private readonly alev: HTMLCanvasElement,
    private readonly motorlar: GemiVerisi['motorlar'],
    private readonly yer: GemiYeri,
    private readonly olcek: number,
    private readonly faz: number,
    private readonly namlu = { x: 0.48, y: 0.06 },
    private readonly kenar?: string,
  ) {
    this.asil = resim;
    this.beyaz = siluet(resim, '#ffffff');
    const pay = Math.round(ISIK_PAYI * olcek);
    const [tuval, c] = tuvalAc(resim.width + 2 * pay, resim.height + 2 * pay);
    c.shadowColor = '#78b4ff';
    c.shadowBlur = pay;
    c.drawImage(resim, pay, pay);
    this.isik = tuval;
  }

  static async yukle(veri: GemiVerisi, yer: GemiYeri, olcek: number, faz: number): Promise<Gemi> {
    const genislik = yer.genislik * olcek * (veri.olcu ?? 1);
    const resim = boyutlandir(await gorselYukle(veri.gorselYan), genislik);
    const kalinlik = (veri.motorlar[0]?.kalinlik ?? 0) * resim.height;
    return new Gemi(resim, alevResmi(veri.alevRengi, genislik * 0.27, kalinlik), veri.motorlar, yer, olcek, faz, veri.burun, veri.kenar);
  }

  /** Geminin o andaki merkezi, tuval pikseli olarak. */
  merkez(saniye: number): { x: number; y: number } {
    const { yer, olcek, kayma } = this;
    return { x: (yer.x + kayma.x) * olcek, y: (yer.y + kayma.y + this.suzulme) * olcek + salinim(saniye, yer.salinim * olcek, yer.periyot, this.faz) };
  }

  /** Merminin çıktığı burun noktası. */
  burun(saniye: number): { x: number; y: number } {
    const { x, y } = this.merkez(saniye);
    return { x: x + this.resim.width * this.namlu.x * (this.ters ? -1 : 1), y: y + this.resim.height * this.namlu.y };
  }

  get boyut(): { en: number; boy: number } {
    return { en: this.resim.width, boy: this.resim.height };
  }

  /** Yakındaki patlama gövdeyi aydınlatır. `yer` tuvaldedir. */
  isikla(c: CanvasRenderingContext2D, saniye: number, yer: { x: number; y: number }, renk: string, alfa: number, yaricap: number): void {
    const m = this.merkez(saniye);
    const sol = Math.round(m.x - this.resim.width / 2 - this.tepme * 4 * this.olcek);
    const ust = Math.round(m.y - this.resim.height / 2);
    govdeIsigi(c, this.beyaz, sol, ust, { x: yer.x - sol, y: yer.y - ust }, renk, alfa * this.alfa, yaricap);
  }

  /** Kararmış enkaz. Soldan `oran` kadarı yeniden renklidir. */
  enkazCiz(c: CanvasRenderingContext2D, saniye: number, oran: number, alfa: number): void {
    const { resim } = this;
    if (!this.karanlik) {
      const [tuval, k] = tuvalAc(resim.width, resim.height);
      k.drawImage(resim, 0, 0);
      for (const [islem, renk] of [['saturation', '#808080'], ['multiply', '#8fa3cc']] as const) {
        k.globalCompositeOperation = islem;
        k.fillStyle = renk;
        k.fillRect(0, 0, tuval.width, tuval.height);
      }
      k.globalCompositeOperation = 'destination-in';
      k.drawImage(resim, 0, 0);
      this.karanlik = tuval;
    }
    const m = this.merkez(saniye);
    const [sol, ust] = [Math.round(m.x - resim.width / 2), Math.round(m.y - resim.height / 2)];
    const dolu = Math.round(resim.width * oran);
    c.globalAlpha = alfa * 0.92;
    c.drawImage(this.karanlik, sol, ust);
    c.globalAlpha = alfa;
    if (dolu > 0) c.drawImage(resim, 0, 0, dolu, resim.height, sol, ust, dolu, resim.height);
    c.globalAlpha = 1;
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

  private cizgiResmi(renk: string, kalin: number): HTMLCanvasElement {
    const anahtar = renk + kalin;
    let resim = this.cizgiResimleri.get(anahtar);
    if (!resim) this.cizgiResimleri.set(anahtar, (resim = kenarCizgisi(this.resim, kalin, renk)));
    return resim;
  }

  ciz(c: CanvasRenderingContext2D, saniye: number): void {
    if (this.alfa <= 0.01) return;
    const { resim, alev, olcek, alfa } = this;
    const m = this.merkez(saniye);
    const sol = Math.round(m.x - resim.width / 2 - this.tepme * 4 * olcek);
    const ust = Math.round(m.y - resim.height / 2);
    c.save();
    if (this.ters) {
      c.translate(2 * m.x, 0);
      c.scale(-1, 1);
    }
    c.globalAlpha = alfa * 0.8;
    c.drawImage(this.isik, sol - (this.isik.width - resim.width) / 2, ust - (this.isik.height - resim.height) / 2);
    c.globalAlpha = alfa;
    c.globalCompositeOperation = 'lighter';
    this.motorlar.forEach((motor, i) => {
      const boy = alev.width * alevBoyu(saniye, this.faz + i * 1.7);
      c.drawImage(alev, sol + motor.x * resim.width - boy, ust + motor.y * resim.height - alev.height / 2, boy, alev.height);
    });
    c.globalCompositeOperation = 'source-over';
    c.drawImage(resim, sol, ust);
    if (this.kenar) {
      c.globalAlpha = alfa * (0.6 + 0.15 * Math.sin(saniye * 2.4));
      c.drawImage(this.cizgiResmi(this.kenar, olcek), sol - olcek, ust - olcek);
      c.globalAlpha = alfa;
    }
    if (this.cizgiler.length > 0) {
      c.globalAlpha = 0.85 + 0.15 * Math.sin(saniye * 4);
      // Dıştaki önce çizilir, içteki onun üstünü kapatır: yan yana ince hatlar kalır.
      for (let i = this.cizgiler.length - 1; i >= 0; i--) {
        const kalin = 1.8 * olcek * (i + 1);
        c.drawImage(this.cizgiResmi(this.cizgiler[i]!, kalin), sol - kalin, ust - kalin);
      }
      c.globalAlpha = 1;
    }
    if (this.parlama > 0) {
      c.globalAlpha = this.parlama * 0.8 * alfa;
      c.drawImage(this.beyaz, sol, ust);
    }
    c.restore();
  }
}
