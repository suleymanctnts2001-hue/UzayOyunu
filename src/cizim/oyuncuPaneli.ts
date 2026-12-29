import type { Goruntu } from '../mantik/oyun';
import type { Aktif } from '../mantik/yetenek';
import { yuzdeYaz, type Cevir, type Dil } from '../dil';
import ayar from '../veri/serit.json';
import { boyutlandir, egik, gorselYukle, tuvalAc } from './gorseller';

export type Yaz = (metin: string, x: number, y: number, boy: number, renk: string, hiza?: CanvasTextAlign, kenar?: number) => void;
/** İmlecin altındaki panel parçası. */
export type PanelParcasi = 'tecrube' | 'yetenek0' | 'yetenek1' | 'terfi' | 'seviye' | 'can' | 'altin' | 'bolum' | 'etkiler' | 'tamir0' | 'tamir1' | 'sandikNormal' | 'sandikBoss';

const AZ_CAN = 0.35;
const PARLAMA = 0.45; // Yetenek kullanılınca parlamanın süresi
const SEVIYE_PARLAMASI = 1.8;
const ETKIN_RENGI = '#ff6bf2';
const NEON = '#6eceff';

// Ölçüler şerit pikselidir (`dokuman/ARAYUZ.md` 2). Çubuğun sol yanı can ve yetenekler için biraz yükselir.
const UST = 184;
const YUKSEK = 172;
const ALT = 218;
type Egik = readonly [x: number, y: number, en: number, boy: number, kayma: number];
const CAN: Egik = [62, 180, 228, 17, 5];
const TECRUBE: Egik = [62, 203, 228, 7, 5];
const ROZET = { x: 29, y: 194, r: 25 };
const YUVA = 40;
const YUVALAR = [{ x: 304, y: 176 }, { x: 351, y: 176 }] as const;
const AYRAC_X = [425, 707];

/** Dört köşesi kesik kare. */
function sekizgen(o: number, x: number, y: number, en: number, kose: number): Path2D {
  const yol = new Path2D();
  for (const [a, b] of [[kose, 0], [en - kose, 0], [en, kose], [en, en - kose], [en - kose, en], [kose, en], [0, en - kose], [0, kose]] as const) yol.lineTo((x + a) * o, (y + b) * o);
  yol.closePath();
  return yol;
}
function altigen(r: number): Path2D {
  const yol = new Path2D();
  for (let i = 0; i < 6; i++) yol.lineTo(r * Math.sin((i * Math.PI) / 3), -r * Math.cos((i * Math.PI) / 3));
  yol.closePath();
  return yol;
}

/** Şeridin altındaki neon çubuk: seviye, can, kalkan, tecrübe ve 2 yetenek yuvası. Hepsi kodla çizilir. */
export class OyuncuPaneli {
  private can = 1;
  private canIzi = 1;
  /** Kalkanın en son dolduğu miktar, çizginin tamamı sayılır. */
  private enCokKalkan = 0;
  private parlamalar: Partial<Record<Aktif, number>> = {};
  /** Seviye atlanınca altıgenin kalan parlaması, saniye. */
  private seviyeParlamasi = 0;
  private readonly zemin: HTMLCanvasElement;
  private readonly rozet: { dis: Path2D; ic: Path2D; isik: HTMLCanvasElement };
  private readonly isiklar: { mavi: HTMLCanvasElement; altin: HTMLCanvasElement; pembe: HTMLCanvasElement };
  private readonly skillTak: string[];
  private readonly sayi: Intl.NumberFormat;

  private constructor(
    private readonly olcek: number,
    private readonly kilit: HTMLCanvasElement,
    private readonly ikonlar: Partial<Record<Aktif, HTMLCanvasElement>>,
    private readonly t: Cevir,
    private readonly dil: Dil,
  ) {
    this.zemin = zeminCiz(olcek);
    const dis = altigen(ROZET.r * olcek);
    this.rozet = { dis, ic: altigen(20 * olcek), isik: isikResmi(olcek, 2 * ROZET.r, dis, '#ffbe46', ROZET.r) };
    const yuva = sekizgen(olcek, 0, 0, YUVA, 6);
    const isik = (renk: string) => isikResmi(olcek, YUVA, yuva, renk, 0);
    this.isiklar = { mavi: isik('#5adcff'), altin: isik('#ffbe3c'), pembe: isik(ETKIN_RENGI) };
    this.skillTak = t('serit.skillTak').split(' ');
    this.sayi = new Intl.NumberFormat(dil);
  }

  static async yukle(olcek: number, aktifler: Partial<Record<Aktif, string>>, t: Cevir, dil: Dil): Promise<OyuncuPaneli> {
    const [kilit, ...ikonlar] = await Promise.all([
      gorselYukle('menu/kilit.png').then((g) => boyutlandir(g, YUVA * 0.5 * olcek)),
      ...Object.entries(aktifler).map(async ([id, yol]) => [id, boyutlandir(await gorselYukle(yol), YUVA * olcek)] as const),
    ]);
    return new OyuncuPaneli(olcek, kilit, Object.fromEntries(ikonlar), t, dil);
  }

  yeniSavas(): void {
    this.can = this.canIzi = 1;
    this.enCokKalkan = 0;
  }
  yetenekKullanildi(id: Aktif): void {
    this.parlamalar[id] = PARLAMA;
  }
  seviyeAtladi(): void {
    this.seviyeParlamasi = SEVIYE_PARLAMASI;
  }

  /** Durum ikonları çubuğun üstüne, soldan dizilir. */
  get durumYeri(): { x: number; y: number } {
    return { x: 8 * this.olcek, y: (ROZET.y - ROZET.r - 20) * this.olcek };
  }

  private yol([x, y, en, boy, kayma]: Egik, pay = 0): Path2D {
    return egik(this.olcek, x - pay, y - pay, en + 2 * pay, boy + 2 * pay, kayma);
  }

  /** `x` ve `y` tuval pikselidir. */
  parca(x: number, y: number): PanelParcasi | null {
    const [a, b] = [x / this.olcek, y / this.olcek];
    const [tx, ty, ten, tboy, tk] = TECRUBE;
    if (a >= tx - 3 && a <= tx + ten + tk + 3 && b >= ty - 3 && b <= ty + tboy + 3) return 'tecrube';
    if (Math.hypot(a - ROZET.x, b - ROZET.y) <= ROZET.r) return 'seviye';
    if (a >= CAN[0] && a <= CAN[0] + CAN[2] + CAN[4] && b >= CAN[1] && b <= CAN[1] + CAN[3]) return 'can';
    const i = YUVALAR.findIndex((s) => a >= s.x && a <= s.x + YUVA && b >= s.y && b <= s.y + YUVA);
    return i < 0 ? null : i === 0 ? 'yetenek0' : 'yetenek1';
  }

  /** Eğik barı soldan `oran` kadar doldurur. Ucu da eğiktir. */
  private doldur(c: CanvasRenderingContext2D, [x, y, en, boy, kayma]: Egik, oran: number, renk: string): void {
    const dolu = en * Math.max(0, Math.min(1, oran));
    if (dolu <= 0) return;
    c.fillStyle = renk;
    c.fill(egik(this.olcek, x, y, dolu, boy, kayma));
  }

  ciz(c: CanvasRenderingContext2D, g: Goruntu, saniye: number, dt: number, yaz: Yaz): void {
    const o = this.olcek;
    c.drawImage(this.zemin, 0, 0);

    this.can += (g.can / g.enCokCan - this.can) * Math.min(1, dt * 12);
    this.canIzi = this.canIzi <= this.can ? this.can : this.canIzi + (this.can - this.canIzi) * Math.min(1, dt * 2.5);
    const az = this.can <= AZ_CAN;
    const [cx, cy, cen, cboy, ck] = CAN;
    c.fillStyle = az ? `rgba(255, 130, 110, ${0.7 + 0.3 * Math.sin(saniye * 5)})` : '#78ceff';
    c.fill(this.yol(CAN, 1.5));
    c.fillStyle = '#060e1a';
    c.fill(this.yol(CAN));
    this.doldur(c, CAN, this.canIzi, '#f2f6ff');
    this.doldur(c, CAN, this.can, az ? '#ad3e35' : '#359a5c');
    this.doldur(c, [cx + (ck * 9) / cboy, cy, cen, 8, (ck * 8) / cboy], this.can, az ? '#f0564a' : '#4ad680');
    // Kalkan, can barının altını kaplayan parlak çizgidir.
    this.enCokKalkan = g.kalkan > 0 ? Math.max(this.enCokKalkan, g.kalkan) : 0;
    if (g.kalkan > 0) this.doldur(c, [cx, cy + cboy - 4, cen, 4, 1.2], g.kalkan / this.enCokKalkan, '#5fd8ff');
    const can = `${this.sayi.format(Math.min(Math.round(g.enCokCan), Math.max(0, Math.ceil(g.can))))} / ${this.sayi.format(Math.round(g.enCokCan))}`;
    yaz(g.kalkan >= 1 ? `${can}  +${this.sayi.format(Math.round(g.kalkan))}` : can, (cx + (cen + ck) / 2) * o, (cy + cboy / 2 + 0.7) * o, 12, '#e8f2ff');

    c.fillStyle = '#060e1a';
    c.fill(this.yol(TECRUBE, 1));
    this.doldur(c, TECRUBE, g.seviyeYolu, '#9658fa');
    yaz(this.t('serit.tecrubeKisa', { oran: yuzdeYaz(Math.floor(g.seviyeYolu * 100) / 100, this.dil) }), (cx + (cen + ck) / 2) * o, (TECRUBE[1] + 4) * o, 10, '#e8deff');

    this.seviyeCiz(c, g.seviye, dt, yaz);
    g.yuvalar.forEach((y, i) => this.yuvaCiz(c, g, y, YUVALAR[i]!, saniye, dt, yaz));
  }

  /** Altın altıgen. Seviye atlanınca parlar ve büyüyüp yerine döner. */
  private seviyeCiz(c: CanvasRenderingContext2D, seviye: number, dt: number, yaz: Yaz): void {
    const o = this.olcek;
    this.seviyeParlamasi = Math.max(0, this.seviyeParlamasi - dt);
    const p = this.seviyeParlamasi / SEVIYE_PARLAMASI;
    c.save();
    c.translate(ROZET.x * o, ROZET.y * o);
    if (p > 0) c.scale(1 + 0.34 * p * p, 1 + 0.34 * p * p);
    const { dis, ic, isik } = this.rozet;
    for (let i = 0; i < (p > 0 ? 3 : 1); i++) {
      c.globalAlpha = i === 0 ? 0.6 : p;
      c.drawImage(isik, -isik.width / 2, -isik.height / 2);
    }
    c.globalAlpha = 1;
    c.fillStyle = '#18223a';
    c.fill(dis);
    c.strokeStyle = p > 0 ? '#fff0b4' : '#ffce60';
    c.lineWidth = 2.4 * o;
    c.stroke(dis);
    c.fillStyle = '#08142c';
    c.fill(ic);
    c.strokeStyle = '#785c28';
    c.lineWidth = Math.max(1, o);
    c.stroke(ic);
    yaz(this.t('serit.lvl'), 0, -9 * o, 10, '#d6e2f4', 'center', 1.5);
    yaz(String(seviye), 0, 5.5 * o, seviye > 99 ? 16 : 18.5, '#ffe282', 'center', 2);
    c.restore();
  }

  private yuvaCiz(c: CanvasRenderingContext2D, g: Goruntu, y: Goruntu['yuvalar'][number], alan: { x: number; y: number }, saniye: number, dt: number, yaz: Yaz): void {
    const o = this.olcek;
    const { x, y: ust } = alan;
    const [ortaX, ortaY] = [(x + YUVA / 2) * o, (ust + YUVA / 2) * o];
    const yol = sekizgen(o, x, ust, YUVA, 6);
    const isi = (resim: HTMLCanvasElement, alfa: number) => {
      c.globalAlpha = alfa;
      c.drawImage(resim, Math.round(ortaX - resim.width / 2), Math.round(ortaY - resim.height / 2));
      c.globalAlpha = 1;
    };
    const kenar = (renk: string, kalin: number) => {
      c.strokeStyle = renk;
      c.lineWidth = Math.max(1, kalin * o);
      c.stroke(yol);
    };
    if (y === 'kilitli') {
      c.fillStyle = '#02060f';
      c.fill(yol);
      c.globalAlpha = 0.75;
      c.drawImage(this.kilit, Math.round(ortaX - this.kilit.width / 2), Math.round(ortaY - this.kilit.height / 2));
      c.globalAlpha = 1;
      return kenar('#3e6088', 1.4);
    }
    if (!y) {
      const yanma = 0.5 + 0.5 * Math.sin(saniye * 3.2);
      isi(this.isiklar.altin, 0.25 + 0.75 * yanma);
      c.fillStyle = '#281e0a';
      c.fill(yol);
      const [ilk, son] = this.skillTak;
      yaz('+', ortaX, ortaY - 10.5 * o, 17, '#ffdc82', 'center', 1);
      yaz(ilk!, ortaX, ortaY + 2.5 * o, 10, '#ffe096', 'center', 1);
      if (son) yaz(son, ortaX, ortaY + 13 * o, 10, '#ffe096', 'center', 1);
      c.globalAlpha = 0.6 + 0.4 * yanma;
      kenar('#ffce5c', 1.8);
      c.globalAlpha = 1;
      return;
    }
    const resim = this.ikonlar[y.id];
    const durum = g.yetenekler.find((a) => a.id === y.id);
    const bekliyor = !!durum && durum.kalan > 0 && !durum.etkin;
    if (!bekliyor) isi(durum?.etkin ? this.isiklar.pembe : this.isiklar.mavi, 0.75 + 0.25 * Math.sin(saniye * 3));
    c.save();
    c.clip(yol);
    c.fillStyle = '#02060f';
    c.fill(yol);
    if (resim) c.drawImage(resim, Math.round(ortaX - resim.width / 2), Math.round(ortaY - resim.height / 2));
    if (bekliyor) {
      // Karartma 12 yönünden başlayıp saat yönünde açılır.
      c.fillStyle = '#040a16b8';
      c.beginPath();
      c.moveTo(ortaX, ortaY);
      c.arc(ortaX, ortaY, YUVA * o, -Math.PI / 2 + 2 * Math.PI * (1 - Math.min(1, durum.kalan)), 1.5 * Math.PI);
      c.fill();
    }
    const parlama = this.parlamalar[y.id] ?? 0;
    if (parlama > 0) {
      c.globalAlpha = (parlama / PARLAMA) * 0.85;
      c.fillStyle = '#ffffff';
      c.fill(yol);
      this.parlamalar[y.id] = parlama - dt;
    }
    c.restore();
    if (!bekliyor) return kenar(durum?.etkin ? ETKIN_RENGI : '#82e2ff', 2);
    yaz(String(Math.ceil(durum.saniye)), ortaX, ortaY + o, 16, '#ffffff', 'center', 3.2);
    kenar('#3e6088', 1.4);
  }
}

/** Bir şeklin çevresindeki yumuşak ışık, ortalanarak çizilir. `kayma`, yolun kendi merkezine uzaklığıdır. */
function isikResmi(o: number, en: number, yol: Path2D, renk: string, kayma: number): HTMLCanvasElement {
  const pay = 10;
  const [tuval, c] = tuvalAc((en + 2 * pay) * o, (en + 2 * pay) * o);
  c.translate((pay + kayma) * o, (pay + kayma) * o);
  c.shadowColor = renk;
  c.shadowBlur = 8 * o;
  c.strokeStyle = renk;
  c.lineWidth = 3 * o;
  c.stroke(yol);
  return tuval;
}

/** Çubuğun değişmeyen kısmı bir kez çizilir: gövde, parlak üst kenar, ayraçlar. */
function zeminCiz(o: number): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(ayar.genislik * o, ayar.yukseklik * o);
  const en = ayar.genislik;
  const ust = () => {
    c.beginPath();
    for (const [x, y] of [[-4, UST], [40, UST], [52, YUKSEK], [404, YUKSEK], [418, UST], [en + 4, UST]] as const) c.lineTo(x * o, y * o);
  };
  const govde = c.createLinearGradient(0, YUKSEK * o, 0, ALT * o);
  govde.addColorStop(0, '#102c58');
  govde.addColorStop(1, '#08142a');
  ust();
  c.lineTo((en + 4) * o, (ayar.yukseklik + 4) * o);
  c.lineTo(-4 * o, (ayar.yukseklik + 4) * o);
  c.closePath();
  c.fillStyle = govde;
  c.fill();
  ust();
  c.strokeStyle = NEON;
  c.lineWidth = 1.8 * o;
  c.shadowColor = '#50beff';
  c.shadowBlur = 8 * o;
  c.stroke();
  c.shadowBlur = 0;
  c.strokeStyle = '#326ea4';
  for (const x of AYRAC_X) for (const kay of [0, 5]) {
    c.beginPath();
    c.moveTo((x + kay + 4) * o, 190 * o);
    c.lineTo((x + kay) * o, 213 * o);
    c.stroke();
  }
  return tuval;
}
