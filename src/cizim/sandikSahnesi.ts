import type { SandikTuru } from '../mantik/esya';
import { acilisKaresi, ACILMA, materyalAni, sac, SAHNE } from '../mantik/sandikAcilisi';
import yerlesim from '../../gorseller/sandiklar/yerlesim.json';
import { gorselYukle, siluet, tuvalAc } from './gorseller';

/** Sandığın sahnedeki eni ve tabanı. */
const EN: Record<SandikTuru, number> = { normal: 382, boss: 370 };
const TABAN = 559;
const ORTA = SAHNE.genislik / 2;
const KIRMIZI = '#ff3a30';
const ESYA_BOYU = 160;
const EFEKTLER = ['halka', 'isik_patlamasi', 'isik_sutunu', 'kivilcim', 'parlama'] as const;
type Efekt = (typeof EFEKTLER)[number];
type Resim = HTMLCanvasElement;
interface Parca { resim: Resim; isik: Resim }
export interface Boyali extends Record<Efekt, Resim> { acik: string }

/** Çıkan eşyanın sahnedeki karşılığı. */
export interface Cikan {
  nadirlik: number;
  renk: string;
  /** `gorseller/` içindeki yollar. */
  gorsel: string;
  materyaller: string[];
}
export interface SahneAyari { efektAzalt: boolean; sarsinti: boolean }

/** Siyah beyaz ışık maskesini, parçanın yalnızca ışıklı yerlerini tutan görsele çevirir. */
function isikliYerler(parca: Resim, maske: HTMLImageElement): Resim {
  const [tuval, c] = tuvalAc(parca.width, parca.height);
  c.drawImage(maske, 0, 0, tuval.width, tuval.height);
  const v = c.getImageData(0, 0, tuval.width, tuval.height);
  for (let i = 0; i < v.data.length; i += 4) v.data[i + 3] = v.data[i]!;
  c.putImageData(v, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.drawImage(parca, 0, 0);
  return tuval;
}

/** Beyaz efekti renge boyar, en parlak yerleri beyaz bırakır. */
function parlakOrta(efekt: Resim, renk: string): Resim {
  const [orta, o] = tuvalAc(efekt.width, efekt.height);
  o.drawImage(efekt, 0, 0);
  o.globalCompositeOperation = 'destination-in'; // Saydamlık kendisiyle çarpıldıkça yalnızca güçlü yerler kalır
  for (let i = 0; i < 3; i++) o.drawImage(efekt, 0, 0);
  const boyali = siluet(efekt, renk);
  const c = boyali.getContext('2d')!;
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 0.55;
  c.drawImage(orta, 0, 0);
  return boyali;
}

/**
 * Sandık açılışının çizimi. Bütün görseller `yukle` içinde belleğe alınır ve boyutlandırılır,
 * açılış sürerken dosya okunmaz, bulanıklık hesaplanmaz.
 */
export class SandikSahnesi {
  private readonly c: CanvasRenderingContext2D;
  private readonly boyalar = new Map<string, Boyali>();
  private olcek = 0;
  private parcalar!: Record<SandikTuru, { kapak: Parca; govde: Parca }>;
  private kirmiziHalka!: Resim;
  private simsek!: Resim;

  private constructor(
    private readonly tuval: HTMLCanvasElement,
    private readonly ham: Map<string, HTMLImageElement>,
    private readonly esyalar: Map<string, HTMLImageElement>,
    private readonly karart: boolean,
  ) {
    this.c = tuval.getContext('2d')!;
  }

  static async yukle(tuval: HTMLCanvasElement, esyaYollari: string[], karart = true): Promise<SandikSahnesi> {
    const oku = async (yollar: string[]) => new Map(await Promise.all(yollar.map(async (y) => [y, await gorselYukle(y)] as const)));
    const [ham, esyalar] = await Promise.all([
      oku([...(['normal', 'boss'] as const).flatMap((t) => ['kapak', 'govde'].flatMap((p) => [`sandiklar/${t}_${p}.png`, `sandiklar/${t}_${p}_isik.png`])),
        ...[...EFEKTLER, 'simsek'].map((e) => `sandiklar/efekt/${e}.png`)]),
      oku(esyaYollari),
    ]);
    return new SandikSahnesi(tuval, ham, esyalar, karart);
  }

  /** Tuvali pencerenin gerçek pikseline getirir. Ölçek değiştiyse parçaları yeniden boyutlandırır. */
  boyutla(en: number, boy: number, renkler: string[], pay: number): void {
    const { tuval, ham } = this;
    const [w, h] = [Math.round(en * pay), Math.round(boy * pay)];
    if (tuval.width === w && tuval.height === h && this.olcek) return;
    [tuval.width, tuval.height] = [w, h];
    const olcek = tuval.height / SAHNE.yukseklik;
    if (olcek === this.olcek) return;
    this.olcek = olcek;
    const kucult = (yol: string, genislik: number): Resim => {
      const r = ham.get(yol)!;
      const [t, c] = tuvalAc(genislik, (genislik * r.height) / r.width);
      c.drawImage(r, 0, 0, t.width, t.height);
      return t;
    };
    const parca = (tur: SandikTuru, ad: 'kapak' | 'govde'): Parca => {
      const resim = kucult(`sandiklar/${tur}_${ad}.png`, EN[tur] * olcek);
      return { resim, isik: isikliYerler(resim, ham.get(`sandiklar/${tur}_${ad}_isik.png`)!) };
    };
    this.parcalar = {
      normal: { kapak: parca('normal', 'kapak'), govde: parca('normal', 'govde') },
      boss: { kapak: parca('boss', 'kapak'), govde: parca('boss', 'govde') },
    };
    const efekt = (ad: string) => parlakOrta(kucult(`sandiklar/efekt/${ad}.png`, ham.get(`sandiklar/efekt/${ad}.png`)!.width), KIRMIZI);
    this.simsek = efekt('simsek');
    this.kirmiziHalka = efekt('halka');
    renkler.forEach((r) => this.boya(r));
    this.isit();
  }

  private boya(renk: string): Boyali {
    let b = this.boyalar.get(renk);
    if (b) return b;
    b = { acik: `color-mix(in srgb, ${renk} 45%, #fff)` } as Boyali;
    for (const ad of EFEKTLER) {
      const r = this.ham.get(`sandiklar/efekt/${ad}.png`)!;
      const [t, c] = tuvalAc(r.width, r.height);
      c.drawImage(r, 0, 0);
      b[ad] = parlakOrta(t, renk);
    }
    this.boyalar.set(renk, b);
    return b;
  }

  /** Görseller ekran kartına ilk çizimde gönderilir. Bu bekleme açılışın içine düşmesin diye önce bir kez görünmez çizilir. */
  private isit(): void {
    const { c } = this;
    c.globalAlpha = 0.004;
    for (const tur of ['normal', 'boss'] as const) for (const p of Object.values(this.parcalar[tur])) for (const r of [p.resim, p.isik]) c.drawImage(r, 0, 0);
    for (const b of this.boyalar.values()) for (const ad of EFEKTLER) c.drawImage(b[ad], 0, 0);
    c.drawImage(this.simsek, 0, 0);
    c.drawImage(this.kirmiziHalka, 0, 0);
    c.globalAlpha = 1;
    this.temizle();
  }

  temizle(): void {
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.clearRect(0, 0, this.tuval.width, this.tuval.height);
  }

  hazirla(cikan: Cikan): Hazir {
    const kucult = (yol: string, boy: number): Resim => {
      const r = this.esyalar.get(yol)!;
      const [t, c] = tuvalAc(boy * this.olcek, boy * this.olcek);
      const k = Math.min(t.width / r.width, t.height / r.height);
      c.drawImage(r, (t.width - r.width * k) / 2, (t.height - r.height * k) / 2, r.width * k, r.height * k);
      return t;
    };
    const esya = kucult(cikan.gorsel, ESYA_BOYU);
    return { nadirlik: cikan.nadirlik, boya: this.boya(cikan.renk), esya, golge: siluet(esya, '#fff'), materyaller: cikan.materyaller.map((m) => kucult(m, 44)) };
  }

  /** `s` sahne süresi, `h` boşken yalnızca kapalı sandık çizilir. */
  ciz(tur: SandikTuru, s: number, h: Hazir | null, ayar: SahneAyari): void {
    const { c, olcek: o, tuval } = this;
    const k = acilisKaresi(s, { tur, nadirlik: h?.nadirlik ?? 0, ...ayar });
    this.temizle();
    c.globalAlpha = 1;
    if (this.karart) {
      c.fillStyle = `rgba(2, 5, 13, ${k.karartma})`;
      c.fillRect(0, 0, tuval.width, tuval.height);
    }
    c.setTransform(o, 0, 0, o, tuval.width / 2 + (k.ekran.x - ORTA) * o, k.ekran.y * o);

    const { kapak, govde } = this.parcalar[tur];
    const en = EN[tur];
    const oran = en / yerlesim[tur].genislik;
    const govdeBoyu = yerlesim[tur].govde_yukseklik * oran;
    const kapakBoyu = yerlesim[tur].kapak_yukseklik * oran;
    const agiz = TABAN - govdeBoyu; // Gövdenin üst kenarı
    const isik = (r: Resim, x: number, y: number, w: number, b: number, alfa: number, aci = 0) => {
      if (alfa <= 0) return;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.translate(x, y);
      if (aci) c.rotate(aci);
      // Birden büyük güç, aynı ışığın üst üste binmesidir: ortası beyaza döner
      for (let a = alfa; a > 0.01; a--) {
        c.globalAlpha = Math.min(1, a);
        c.drawImage(r, -w / 2, -b / 2, w, b);
      }
      c.restore();
    };
    const acik = s - ACILMA[tur];

    if (h) {
      const b = h.boya;
      const parla = Math.max(0, 1 - acik / 0.5);
      isik(b.isik_patlamasi, ORTA, agiz - 60, 640 + 120 * parla, 660 + 120 * parla, k.isinlar * 0.7, s * 0.09);
      isik(b.isik_sutunu, ORTA, agiz - 195 + 8, 300, 430, k.sutun);
      isik(b.isik_sutunu, ORTA, agiz - 120 + 8, 170, 270, k.sutun - 0.55);
    }

    const parcaCiz = (p: Parca, x: number, y: number, boy: number, buyu: number, aci: number) => {
      c.save();
      c.translate(x, y);
      if (aci) c.rotate(aci);
      c.scale(buyu, buyu);
      c.globalAlpha = k.belirme;
      c.drawImage(p.resim, -en / 2, -boy / 2, en, boy);
      if (k.parilti > 0) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.min(1, k.parilti);
        c.drawImage(p.isik, -en / 2, -boy / 2, en, boy);
      }
      c.restore();
    };
    c.save();
    // Sarsıntı ve basılma sandığın tabanına göredir
    c.translate(ORTA + k.sandik.x, TABAN + k.sandik.y);
    c.rotate(k.sandik.aci);
    const buyu = 0.88 + 0.12 * k.belirme;
    c.scale(buyu * (1 + k.sandik.basik * 0.6), buyu * (1 - k.sandik.basik));
    const kapakY = -govdeBoyu + yerlesim[tur].binme * oran - kapakBoyu / 2;
    parcaCiz(kapak, 0, kapakY + k.kapak.y, kapakBoyu, k.kapak.olcek, k.kapak.aci);
    parcaCiz(govde, 0, -govdeBoyu / 2, govdeBoyu, 1, 0);
    c.restore();
    if (!h) return;

    const b = h.boya;
    if (k.sizinti > 0) {
      const g = k.sizinti;
      isik(b.parlama, ORTA + k.sandik.x, agiz, 300 * g + 60, 34 * g + 8, g * 1.6);
      isik(b.parlama, ORTA + k.sandik.x, agiz, 150 * g + 20, 150 * g + 20, g * 1.7);
    }
    if (acik > 0) isik(b.parlama, ORTA, agiz, 380, 46, Math.min(1.2, k.sutun));
    for (const y of k.simsekler) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.translate(ORTA + y.x, y.y);
      c.rotate(y.aci);
      c.scale(y.ters ? -1 : 1, 1);
      c.globalAlpha = y.alfa;
      c.drawImage(this.simsek, -y.boy / 2, -y.boy * 0.26, y.boy, y.boy * 0.51);
      c.restore();
    }
    // Halkanın çizgisi görselin 0,385'indedir
    for (const { r, alfa, kirmizi } of k.halkalar) isik(kirmizi ? this.kirmiziHalka : b.halka, ORTA, agiz - 8, r / 0.385, r / 0.385, alfa * 1.2, r * 0.0006);
    if (k.kivilcim) {
      const { boy, alfa } = k.kivilcim;
      isik(b.kivilcim, ORTA, agiz - 25, boy, boy * 1.09, alfa * 1.4);
      isik(b.kivilcim, ORTA, agiz - 25, boy * 0.72, boy * 0.78, alfa, 2.4);
    }
    if (k.toz > 0) {
      c.fillStyle = b.acik;
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) {
        const omur = 1.6 + 1.8 * sac(i);
        const p = (s / omur + sac(i + 40)) % 1;
        c.globalAlpha = k.toz * 0.9 * Math.sin(p * Math.PI);
        const boy = 1.6 + 2.2 * sac(i + 80);
        c.fillRect(ORTA + (sac(i + 120) - 0.5) * 340 + 10 * Math.sin(s * 1.3 + i), agiz + 10 - p * 300, boy, boy);
      }
      c.globalCompositeOperation = 'source-over';
    }
    if (k.esya) {
      const boy = ESYA_BOYU * k.esya.olcek;
      const [x, y] = [ORTA - boy / 2, k.esya.y - boy / 2];
      isik(b.parlama, ORTA, k.esya.y, boy * 2.3, boy * 2.3, 0.55 * k.esya.alfa);
      c.globalAlpha = k.esya.alfa;
      c.drawImage(h.esya, x, y, boy, boy);
      if (k.esya.beyaz > 0) {
        c.globalAlpha = k.esya.alfa * k.esya.beyaz;
        c.drawImage(h.golge, x, y, boy, boy);
      }
    }
    h.materyaller.forEach((m, i) => {
      const p = Math.min(1, (s - materyalAni(tur, i)) / 0.2);
      if (p <= 0) return;
      const boy = 44 * (1 + 0.35 * Math.sin(p * Math.PI)) * Math.min(1, p * 1.6);
      const [x, y] = [ORTA + (i - (h.materyaller.length - 1) / 2) * 58, 322];
      isik(b.parlama, x, y, 90, 90, (1 - p) * 1.2);
      c.globalAlpha = 1;
      c.drawImage(m, x - boy / 2, y - boy / 2, boy, boy);
    });
    if (k.flas > 0) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = k.flas;
      c.fillStyle = b.acik;
      c.fillRect(0, 0, tuval.width, tuval.height);
    }
    c.globalAlpha = 1;
  }
}
export interface Hazir { nadirlik: number; boya: Boyali; esya: Resim; golge: Resim; materyaller: Resim[] }
