import type { Cevir } from '../dil';
import type { Bolum } from '../mantik/bolum';
import type { GezegenOlayi } from '../mantik/gezegenSavasi';
import type { Goruntu } from '../mantik/oyun';
import veri from '../veri/gezegenSavasi.json';
import ayar from '../veri/serit.json';
import { Bar } from './barlar';
import { BAR, BAR_ENI, BossCizimi } from './bossCizimi';
import { ALAN, type BossKati, type SkilIsigi } from './bossSkilleri';
import { boyutlandir, gorselYukle, tuvalAc } from './gorseller';
import type { Nokta } from './skillEfektleri';

type C = CanvasRenderingContext2D;
type Atis = Extract<GezegenOlayi, { tur: 'gezegenAtisi' }>;
interface Suren extends Atis { an: number; bas: Nokta; tas: number }
interface Parca { tas: number; x: number; y: number; vx: number; vy: number; don: number; boy: number; bas: number; sure: number }
interface Kivilcim { x: number; y: number; vx: number; vy: number; bas: number; sure: number; sicak: boolean }

/** Gezegenin ortası ve kaynak görselin (680×640) şeritteki ölçeği. */
const YER = { x: 716, y: 93, olcek: 0.56 };
const [EN, BOY] = [680, 640];
/** Kolların başladığı yarıçap, ağız ve gözün kaynaktaki yeri. */
const GOVDE = 160;
const GOZ = { x: 235, y: 318, r: 62 };
const HAL = ['hal1', 'hal2', 'hal3', 'hal4'] as const;
const DOKUNAC = { en: 570, boy: 315, kat: 0.75 };
/** Karelerin başladığı an ve ağzın tabana uzaklığı (kaynak pikseli). */
const PENCE = [0, 0.12, 0.24, 0.34, 0.56, 0.74, 0.9, 1.06];
const UC = [[185, -45], [255, -50], [400, -65], [585, -95], [390, -55], [300, -20], [240, -20], [180, -45]] as const;
const PATLAMA = 282;
const TAS = { en: 207, boy: 163, adet: 28, kat: 0.55 };
const [PEMBE, KOR, SICAK] = ['#cd3ceb', '#ff8728', '#ffdcaf'];
const sinirla = (x: number) => Math.max(0, Math.min(1, x));
const rasgele = (a: number, b: number) => a + Math.random() * (b - a);
/** Aynı sayı hep aynı değeri verir, 0-1. */
const sabit = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Kolları dalgalanan gövde: ortası durur, dışarı doğru artan bir açıyla bükülür. */
class Govde {
  private readonly kaynak: Uint8ClampedArray;
  private readonly cikti: ImageData;
  private readonly noktalar: Int32Array;
  private readonly tablo: Float32Array;
  private sonuncu = -1;

  constructor(readonly duran: HTMLCanvasElement, readonly tuval: HTMLCanvasElement, private readonly c: C) {
    const { width: en, height: boy } = duran;
    this.kaynak = duran.getContext('2d')!.getImageData(0, 0, en, boy).data;
    this.cikti = c.createImageData(en, boy);
    this.cikti.data.set(this.kaynak);
    const s = en / EN;
    // Yalnızca kolların gezebildiği yerler hesaplanır
    const dolu = new Uint8Array(Math.ceil(en / 8) * Math.ceil(boy / 8));
    const satir = Math.ceil(en / 8);
    for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) if (this.kaynak[(y * en + x) * 4 + 3]! > 8) dolu[(y >> 3) * satir + (x >> 3)] = 1;
    const pay = Math.ceil((60 * s) / 8);
    const yakin = (x: number, y: number) => {
      for (let j = -pay; j <= pay; j++) for (let i = -pay; i <= pay; i++) if (dolu[((y >> 3) + j) * satir + (x >> 3) + i]) return true;
      return false;
    };
    const kutu = new Map<number, boolean>();
    const [n, t]: [number[], number[]] = [[], []];
    for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) {
      const [dx, dy] = [(x - en / 2) / s, (y - boy / 2) / s];
      const r = Math.hypot(dx, dy);
      if (r <= GOVDE) continue;
      const k = (y >> 3) * satir + (x >> 3);
      if (!kutu.has(k)) kutu.set(k, yakin(x, y));
      if (!kutu.get(k)) continue;
      const aci = Math.atan2(dy, dx);
      n.push(y * en + x);
      t.push(dx * s, dy * s, Math.min(1.3, (r - GOVDE) / 95) ** 1.25, aci * 3 + r * 0.022, aci * 5);
    }
    this.noktalar = Int32Array.from(n);
    this.tablo = Float32Array.from(t);
    c.putImageData(this.cikti, 0, 0);
  }

  static async yukle(ad: string, olcek: number): Promise<Govde> {
    const duran = boyutlandir(await gorselYukle(ad), Math.round(EN * YER.olcek * olcek));
    const [tuval, c] = tuvalAc(duran.width, duran.height);
    return new Govde(duran, tuval, c);
  }

  /** `guc` 0 ise kollar durur. Saniyede en çok 30 kez hesaplanır. */
  kare(saniye: number, guc: number): HTMLCanvasElement {
    const sira = Math.floor(saniye * 30);
    if (guc === 0) return this.duran;
    if (sira === this.sonuncu) return this.tuval;
    this.sonuncu = sira;
    const { kaynak, noktalar, tablo } = this;
    const { width: en, height: boy, data } = this.cikti;
    const [t1, t2] = [saniye * 1.9, saniye * 3.1];
    for (let i = 0, j = 0; i < noktalar.length; i++, j += 5) {
      const [dx, dy] = [tablo[j]!, tablo[j + 1]!];
      const aci = tablo[j + 2]! * (0.13 * Math.sin(t1 + tablo[j + 3]!) + 0.07 * Math.sin(t2 + tablo[j + 4]!)) * guc;
      const kos = 1 - (aci * aci) / 2;
      const x = en / 2 + dx * kos - dy * aci;
      const y = boy / 2 + dx * aci + dy * kos;
      const p = noktalar[i]! * 4;
      if (x < 0 || y < 0 || x >= en - 1 || y >= boy - 1) {
        data[p + 3] = 0;
        continue;
      }
      const [xi, yi] = [x | 0, y | 0];
      const [u, v] = [x - xi, y - yi];
      const q = (yi * en + xi) * 4;
      const alt = q + en * 4;
      const [a, b, d, e] = [(1 - u) * (1 - v) * kaynak[q + 3]!, u * (1 - v) * kaynak[q + 7]!, (1 - u) * v * kaynak[alt + 3]!, u * v * kaynak[alt + 7]!];
      const toplam = a + b + d + e;
      data[p + 3] = toplam;
      if (toplam < 1) continue;
      for (let k = 0; k < 3; k++) data[p + k] = (a * kaynak[q + k]! + b * kaynak[q + 4 + k]! + d * kaynak[alt + k]! + e * kaynak[alt + 4 + k]!) / toplam;
    }
    this.c.putImageData(this.cikti, 0, 0);
    return this.tuval;
  }
}

interface Resimler2 {
  anahtar: string;
  govdeler: Govde[];
  goz: HTMLCanvasElement;
  dokunac: HTMLImageElement;
  patlama: HTMLImageElement;
  parca: HTMLImageElement;
  bar: Bar;
  zemin: HTMLCanvasElement;
}

/** Gezegen savaşının görüntüsü. Öteki bosslarla aynı yerden çizilir, bar ve uyarı onlarınkidir. */
export class GezegenCizimi extends BossCizimi {
  azalt = false;
  private resimler: Resimler2 | null = null;
  private atislar: Suren[] = [];
  private parcalar: Parca[] = [];
  private kivilcimlar: Kivilcim[] = [];
  private kademe = 0;
  private gecis = -Infinity;
  private cokme: number | null = null;
  private patlama = -Infinity;
  private parlama = 0;
  private sonParca = 0;
  private gemiY = 90;
  private vurma = -Infinity;
  private simdi = 0;

  constructor(olcek: number, t: Cevir) {
    super(olcek, t);
  }

  override hazirla({ yer }: Bolum): void {
    const anahtar = yer!.gezegen;
    if (this.istenen === anahtar) return;
    this.istenen = anahtar;
    const { olcek: o } = this;
    const yol = (ad: string) => `galaksi2/${anahtar}/savas/${ad}.png`;
    void Promise.all([
      Promise.all(HAL.map((ad) => Govde.yukle(yol(ad), o))),
      gorselYukle(yol('dokunac')), gorselYukle(yol('patlama')), gorselYukle(yol('parca')),
      Bar.yukle('cerceve_boss_5_bosluk', [Object.values(BAR).map((b) => b.dolgu)], BAR_ENI * o),
      gorselYukle('kara_delik/arka_plan.png'),
    ]).then(([govdeler, dokunac, patlama, parca, bar, uzay]) => {
      if (this.istenen !== anahtar) return;
      // Göz, gövdenin üstünde gemiye doğru kayar
      const s = YER.olcek * o;
      const [goz, c] = tuvalAc(2 * GOZ.r * s, 2 * GOZ.r * s);
      c.drawImage(govdeler[1]!.duran, -(GOZ.x - GOZ.r) * s, -(GOZ.y - GOZ.r) * s);
      c.globalCompositeOperation = 'destination-in';
      const g = c.createRadialGradient(GOZ.r * s, GOZ.r * s, 0, GOZ.r * s, GOZ.r * s, GOZ.r * s);
      g.addColorStop(0.55, '#000');
      g.addColorStop(1, '#0000');
      c.fillStyle = g;
      c.fillRect(0, 0, goz.width, goz.height);
      const [zemin, z] = tuvalAc(ayar.genislik * 1.08 * o, ayar.yukseklik * o);
      const boy = (uzay.height * zemin.width) / uzay.width;
      z.drawImage(uzay, 0, -(boy * 0.12), zemin.width, boy);
      z.globalCompositeOperation = 'multiply'; // Gezegen seçilsin diye biraz karanlık ve morumsu
      z.fillStyle = '#d9b2cc';
      z.fillRect(0, 0, zemin.width, zemin.height);
      this.resimler = { anahtar, govdeler, goz, dokunac, patlama, parca, bar, zemin };
    });
  }

  protected override get cerceve(): Bar | null {
    return this.resimler?.bar ?? null;
  }
  protected override asamaYazisi(bar: number): string {
    return this.t(bar === 1 ? 'serit.cekirdekCatladi' : 'serit.gozAcildi');
  }
  override get hazir(): boolean {
    return this.resimler?.anahtar === this.istenen;
  }
  override get isiklar(): readonly SkilIsigi[] {
    return [];
  }
  override skilRengi(): string {
    return PEMBE;
  }
  override get boyut(): Nokta {
    return { x: 2 * GOVDE * YER.olcek * this.olcek, y: 2 * GOVDE * YER.olcek * this.olcek };
  }

  /** Gezegen uzaydan görünür, aşamaların zemini yoktur. Çok yavaş kayar. */
  zeminCiz(c: C, saniye: number): boolean {
    const z = this.resimler?.zemin;
    if (!z) return false;
    c.drawImage(z, -(z.width - ayar.genislik * this.olcek) * (this.azalt ? 0 : 0.5 - 0.5 * Math.cos(saniye * 0.03)), 0);
    return true;
  }

  override gir(saniye: number): void {
    super.gir(saniye);
    this.atislar = [];
    this.kademe = 0;
    this.gecis = -Infinity;
    this.cokme = null;
    this.patlama = -Infinity;
  }
  override al(g: Goruntu, saniye: number): void {
    this.simdi = saniye;
    if (g.boss) this.kademe = 3 - g.boss.bar;
    if (!g.boss || g.sonuc !== 'suruyor') this.atislar = [];
  }
  override vuruldu(): void {
    this.parlama = 1;
  }
  override barKirildi(saniye: number): void {
    super.barKirildi(saniye);
    this.gecis = saniye;
    this.atislar = [];
    const { x, y } = this.merkez(saniye);
    for (let i = 0; i < 7; i++) this.tasAt(x, y, saniye, 1, false);
    this.sac(x - 60 * this.olcek, y, 50, 1.4, true, saniye);
  }
  olay(o: GezegenOlayi, saniye: number): void {
    if (o.tur === 'gezegenAtisi') {
      const { x, y } = this.merkez(saniye);
      const p = this.olcek;
      this.atislar.push({ ...o, an: saniye, bas: { x: x - rasgele(40, 100) * p, y: y + rasgele(-55, 55) * p }, tas: 6 + Math.floor(Math.random() * 12) });
    } else if (o.tur === 'gezegenCoktu') {
      this.cokme = saniye;
      this.gecis = saniye;
      this.atislar = [];
    }
  }
  override oldu(_yer: Nokta, saniye: number): number {
    this.patlama = saniye;
    this.cokme = null;
    const { x, y } = this.merkez(saniye);
    this.sac(x, y, this.azalt ? 40 : 170, 2.6, true, saniye);
    this.sac(x, y, this.azalt ? 20 : 90, 2.2, false, saniye);
    if (!this.azalt) for (let i = 0; i < 26; i++) this.tasAt(x, y, saniye, 2.6, true);
    return 0;
  }
  private tasAt(x: number, y: number, bas: number, guc: number, savrulan: boolean): void {
    const o = this.olcek;
    const aci = savrulan ? rasgele(2.2, 4.1) : rasgele(1.6, 4.7); // Çoğu gemiye, şeridin soluna uçar
    const hiz = rasgele(80, 190) * guc * o;
    this.parcalar.push({
      tas: savrulan ? 6 + Math.floor(Math.random() * 22) : 6 + Math.floor(Math.random() * 12), x: x + Math.cos(aci) * 60 * o, y: y + Math.sin(aci) * 60 * o,
      vx: Math.cos(aci) * hiz, vy: Math.sin(aci) * hiz * (savrulan ? 0.45 : 0.7) - 15 * o, don: rasgele(-2.6, 2.6), boy: rasgele(0.17, 0.3), bas, sure: savrulan ? 4.2 : 1.9,
    });
  }
  private sac(x: number, y: number, adet: number, guc: number, sicak: boolean, bas: number): void {
    if (this.azalt) adet = Math.ceil(adet / 4);
    for (let i = 0; i < adet; i++) {
      const [aci, hiz] = [Math.random() * 6.28, rasgele(30, 210) * guc * this.olcek];
      this.kivilcimlar.push({ x, y, vx: Math.cos(aci) * hiz, vy: Math.sin(aci) * hiz, bas, sure: rasgele(0.35, 0.95) * (guc > 2 ? 1.6 : 1), sicak });
    }
  }

  private merkez(saniye: number): Nokta {
    const o = this.olcek;
    let x = YER.x + (this.azalt ? 0 : Math.sin(saniye * 0.7) * 3);
    let y = YER.y + (this.azalt ? 0 : Math.sin(saniye * 1.1) * 2.6);
    const pence = this.atislar.find((a) => a.saldiri === 'kes');
    if (pence) { // Pençe atarken öne atılır
      const z = saniye - pence.an;
      x -= 18 * (z < 0.42 ? Math.sin(((z / 0.42) * Math.PI) / 2) : Math.max(0, 1 - (z - 0.42) / 0.5));
    }
    if (this.cokme !== null) {
      const q = saniye - this.cokme;
      x += Math.sin(saniye * 61) * Math.min(4, q * 2);
      y += Math.cos(saniye * 53) * Math.min(3.6, q * 1.6);
    }
    return { x: x * o, y: y * o };
  }
  override yer(giris: number): Nokta {
    const { x, y } = this.merkez(this.simdi);
    return { x: x - (58 - 120 * (1 - giris) ** 2) * this.olcek, y };
  }

  private parla(c: C, x: number, y: number, r: number, renk: string, alfa: number): void {
    if (alfa <= 0.01 || r <= 0) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha *= Math.min(1, alfa);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, renk);
    g.addColorStop(0.4, `${renk}88`);
    g.addColorStop(1, `${renk}00`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  private dalgaHalkasi(c: C, x: number, y: number, r: number, guc: number, renk: string, basik = 0.8): void {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = renk;
    for (const [kalin, alfa] of [[9, 0.25], [3, 0.85]] as const) {
      c.globalAlpha = Math.min(1, alfa * guc);
      c.lineWidth = kalin * Math.max(0.3, guc) * this.olcek;
      c.beginPath();
      c.ellipse(x, y, r, r * basik, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }
  /** Ortadan fışkıran ışınlar. */
  private isinlar(c: C, x: number, y: number, adet: number, boy: number, guc: number, saniye: number): void {
    if (guc <= 0.01) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = Math.min(0.85, guc * 0.6);
    const g = c.createRadialGradient(x, y, 0, x, y, boy);
    g.addColorStop(0, '#fff0c8');
    g.addColorStop(0.35, '#ffb45a90');
    g.addColorStop(1, '#ff8c2800');
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i < adet; i++) {
      const a = (i / adet) * 6.28 + sabit(i) * 0.5 + saniye * 0.12;
      const w = 0.02 + sabit(i + 40) * 0.04;
      const l = boy * (0.6 + 0.5 * sabit(i + 80)) * (1 + 0.12 * Math.sin(saniye * 13 + i));
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a - w) * l, y + Math.sin(a - w) * l);
      c.lineTo(x + Math.cos(a + w) * l, y + Math.sin(a + w) * l);
    }
    c.fill();
    c.restore();
  }
  private tasCiz(c: C, tas: number, x: number, y: number, boy: number, aci: number, beyaz = 0): void {
    const s = (boy / TAS.kat) * this.olcek;
    c.save();
    c.translate(x, y);
    c.rotate(aci);
    const ciz = () => c.drawImage(this.resimler!.parca, tas * TAS.en, 0, TAS.en, TAS.boy, (-TAS.en * s) / 2, (-TAS.boy * s) / 2, TAS.en * s, TAS.boy * s);
    ciz();
    if (beyaz > 0) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha *= Math.min(1, beyaz);
      ciz();
    }
    c.restore();
  }

  override ciz(c: C, _yer: Nokta, g: Goruntu, _parlama: number, saniye: number, dt: number, azalt: boolean): void {
    this.simdi = saniye;
    this.azalt = azalt;
    this.parlama = Math.max(0, this.parlama - dt * 12);
    const r = this.resimler;
    const boss = g.dusmanlar.find((d) => d.tip === 'boss');
    if (!r || !boss) return;
    const o = this.olcek;
    const gir = 1 - (1 - boss.giris) ** 3;
    const { x: mx, y } = this.merkez(saniye);
    const x = mx + 90 * (1 - gir) * o;
    const q = this.cokme === null ? 0 : saniye - this.cokme;
    const son = sinirla((q - (veri.cokus - 0.55)) / 0.55); // Patlamadan hemen önce içine çekilir
    const s = (0.3 + 0.7 * gir) * (1 + (azalt ? 0 : 0.011 * Math.sin(saniye * 2))) * (1 - 0.5 * son * son);
    const p = s * YER.olcek * o; // Kaynak pikselinden tuvale
    this.parla(c, x, y, 200 * s * o, PEMBE, 0.24 + 0.05 * Math.sin(saniye * 2));
    const pence = this.atislar.some((a) => a.saldiri === 'kes');
    const guc = azalt ? 0 : 1 + (pence ? 0.9 : 0) + (this.cokme !== null ? 0.7 : 0);
    const hal = this.cokme !== null ? 3 : this.kademe;
    const gecen = saniye - this.gecis;
    const govde = (i: number, alfa = 1) => {
      const k = r.govdeler[i]!.kare(saniye, guc);
      c.save();
      c.globalAlpha *= alfa;
      c.drawImage(k, x - (EN / 2) * p, y - (BOY / 2) * p, EN * p, BOY * p);
      if (this.parlama > 0 && i === hal) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha *= this.parlama * 0.16;
        c.drawImage(k, x - (EN / 2) * p, y - (BOY / 2) * p, EN * p, BOY * p);
      }
      c.restore();
    };
    const [gx, gy] = [x + (GOZ.x - EN / 2) * p, y + (GOZ.y - BOY / 2) * p];
    if (hal === 1 && gecen < 1.25) { // Ağız ve göz ortadan açılır
      govde(0);
      const acik = Math.max(0.02, sinirla((gecen - 0.25) / 0.6)) ** 0.7;
      c.save();
      c.beginPath();
      c.ellipse(gx, gy, 104 * p, 104 * acik * p, 0, 0, Math.PI * 2);
      c.clip();
      govde(1);
      c.restore();
      govde(1, sinirla((gecen - 0.7) / 0.5));
    } else {
      const z = sinirla(gecen / (hal === 3 ? 0.7 : 0.4));
      if (hal > 1 && z < 1) govde(hal - 1);
      govde(hal, hal > 1 ? Math.max(0.05, z) : 1);
      if (hal === 1) {
        const kap = Math.max(0, 1 - Math.abs(((saniye + 1.5) % 4.3) - 0.11) / 0.11);
        if (!azalt) c.drawImage(r.goz, gx - GOZ.r * p + (-6 + 5 * Math.sin(saniye * 0.8)) * p, gy - GOZ.r * p + sinirla((this.gemiY * o - y) / (120 * o) + 0.5) * 22 * p - 11 * p, 2 * GOZ.r * p, 2 * GOZ.r * p);
        if (kap > 0 && !azalt) { // Göz kırpar
          c.save();
          c.beginPath();
          c.rect(gx - 100 * p, gy - 100 * p, 200 * p, 100 * kap * p);
          c.rect(gx - 100 * p, gy + 100 * (1 - kap) * p, 200 * p, 100 * kap * p);
          c.clip();
          c.beginPath();
          c.arc(gx, gy, 98 * p, 0, Math.PI * 2);
          c.clip();
          govde(0, 0.8);
          c.restore();
        }
      }
    }
    if (hal === 1) this.parla(c, gx, gy, 95 * p, KOR, 0.3 + 0.12 * Math.sin(saniye * 5));
    if (hal === 2) {
      const n = 0.5 + 0.5 * Math.sin(saniye * 4.5);
      this.parla(c, x + 27 * p, y, 130 * p, KOR, 0.22 + 0.25 * n);
      this.parla(c, gx, gy + 25 * p, 60 * p, KOR, 0.2 + 0.1 * n);
      if (!azalt && saniye - this.sonParca > 0.75) { // Çatlaktan taş kopar
        this.sonParca = saniye;
        this.tasAt(x, y, saniye, 1, false);
        this.sac(x - 50 * o, y + rasgele(-40, 40) * o, 8, 1, true, saniye);
      }
    }
    if (hal === 3) {
      const u = q / veri.cokus;
      this.isinlar(c, x, y, 15, (130 + 330 * u) * o, 0.35 + 1.25 * u * u, saniye);
      this.parla(c, x, y, (60 + 130 * u) * o, '#ffc85a', 0.6 + 0.4 * u);
      this.parla(c, x, y, (25 + 60 * u) * o, '#fff5eb', 0.5 + 0.5 * u);
      if (!azalt && Math.random() < dt * 8) this.tasAt(x, y, saniye, 1.2, false);
    }
    if (gecen < 0.7) {
      const u = gecen / 0.7;
      const renk = hal === 1 ? '#eb96f0' : '#ffbe82';
      this.parla(c, hal === 1 ? gx : x, y, 160 * o, renk, 1.4 * (1 - u) ** 2);
      this.dalgaHalkasi(c, x, y, 240 * u * o, 1 - u, renk);
    }
  }

  /** Savaşın dışına taşan her şey: kopan taşlar ve kıvılcımlar. */
  private dagilanlar(c: C, saniye: number): void {
    const o = this.olcek;
    this.parcalar = this.parcalar.filter((p) => saniye - p.bas < p.sure);
    for (const p of this.parcalar) {
      const z = saniye - p.bas;
      const e = (1 - Math.exp(-z * 1.1)) / 1.1;
      const [x, y] = [p.x + p.vx * e, p.y + p.vy * e + 10 * o * z * z];
      this.parla(c, x, y, (70 * p.boy + 10) * o, KOR, 0.5 * Math.max(0, 1 - z / 1.1));
      c.globalAlpha = Math.min(1, (p.sure - z) / 0.6);
      this.tasCiz(c, p.tas, x, y, p.boy, p.don * z, 0.8 - z * 2);
      c.globalAlpha = 1;
    }
    this.kivilcimlar = this.kivilcimlar.filter((k) => saniye - k.bas < k.sure);
    for (const k of this.kivilcimlar) {
      const z = (saniye - k.bas) / k.sure;
      const e = ((1 - Math.exp(-z * 2.5)) / 2.5) * k.sure * 1.4;
      const b = (0.6 + 2.6 * (1 - z)) * o;
      c.fillStyle = k.sicak ? (z > 0.3 ? '#ffaa3c' : '#ffebaa') : z > 0.3 ? '#e13cbe' : '#ffaaf5';
      c.fillRect(k.x + k.vx * e, k.y + k.vy * e + 20 * o * z * z, b, b);
    }
  }

  override skilleriCiz(c: C, _agiz: Nokta, g: Goruntu, gemi: (kimlik: number | null) => Nokta, saniye: number, _dt: number, azalt: boolean, kat: BossKati): void {
    const o = this.olcek;
    if (!this.resimler || !g.boss) return;
    this.gemiY = gemi(null).y / o;
    this.atislar = this.atislar.filter((a) => saniye - a.an < (a.saldiri === 'spor' || a.saldiri === 'kaya' ? a.varis : veri.saldirilar[a.saldiri].sure));
    if (kat === 'dip') {
      for (const a of this.atislar) if (a.saldiri === 'kes') this.pence(c, a, gemi(a.yer), saniye);
      return;
    }
    if (kat === 'arka') {
      for (const a of this.atislar) if (a.saldiri === 'diken') for (const d of [null, ...g.destekler.map((_, i) => i)]) {
        if (d !== null && g.destekCanlari[d]! <= 0) continue;
        this.dikenler(c, gemi(d === null ? null : this.destekKimligi(g, d)), saniye - a.an, saniye);
      }
      return;
    }
    if (g.boss.ofkeli && this.cokme === null) {
      c.globalAlpha = sinirla((saniye - this.kirilma) * 2) * ((azalt ? 0.3 : 0.5) + 0.1 * Math.sin(saniye * 3.2));
      c.drawImage(this.kenar, 0, 0);
      c.globalAlpha = 1;
    }
    this.dagilanlar(c, saniye);
    for (const a of this.atislar) {
      const z = saniye - a.an;
      if (a.saldiri === 'spor' || a.saldiri === 'kaya') this.top(c, a, gemi(a.yer), z);
      else if (a.saldiri === 'isin') this.isin(c, gemi(a.yer), z, saniye);
    }
  }
  /** Desteklerin kimliğini savaş çizimi bilir. */
  destekKimligi: (g: Goruntu, sira: number) => number = () => 0;

  private pence(c: C, a: Suren, hedef: Nokta, saniye: number): void {
    const o = this.olcek;
    const z = saniye - a.an;
    const i = PENCE.findLastIndex((t) => z >= t);
    const m = this.merkez(saniye);
    const [bx, by] = [m.x - 70 * o, m.y + 14 * o];
    const [tx, ty] = [hedef.x + 30 * o, hedef.y];
    let g: number;
    if (z < 0.24) g = 0.2 + 0.12 * (z / 0.24);
    else if (z < 0.42) { const u = (z - 0.24) / 0.18; g = 0.32 + 0.68 * u * u * (3 - 2 * u); }
    else if (z < 0.62) g = 1;
    else { const u = sinirla((z - 0.62) / 0.55); g = 1 - 0.85 * u * u * (3 - 2 * u); }
    const [ux, uy] = UC[i]!;
    const sy = 0.5;
    const sx = Math.max(0.24, Math.min(1.05, ((Math.hypot(tx - bx, ty - by) / o) * g) / Math.hypot(ux, uy)));
    const aci = (Math.atan2(ty - by, bx - tx) - Math.atan2(uy * sy, ux * sx)) * Math.min(1, g * 1.3) - Math.sin(saniye * 9) * 0.026;
    c.save();
    c.globalAlpha = Math.min(1, z / 0.08);
    c.translate(bx, by);
    c.rotate(-aci);
    c.scale((sx * o) / DOKUNAC.kat, (sy * o) / DOKUNAC.kat);
    c.drawImage(this.resimler!.dokunac, i * DOKUNAC.en, 0, DOKUNAC.en, DOKUNAC.boy, -(700 / 760) * DOKUNAC.en, -(230 / 420) * DOKUNAC.boy, DOKUNAC.en, DOKUNAC.boy);
    c.restore();
    if (z > 0.36 && z < 0.6) this.parla(c, tx, ty, 60 * o, KOR, 0.6);
  }

  private top(c: C, a: Suren, gemi: Nokta, z: number): void {
    const o = this.olcek;
    const u = z / a.varis;
    const son = { x: gemi.x + 34 * o, y: gemi.y };
    const P = (v: number) => { const e = Math.max(0, v) ** 1.5; return { x: a.bas.x + (son.x - a.bas.x) * e, y: a.bas.y + (son.y - a.bas.y) * e - Math.sin(Math.max(0, v) * Math.PI) * 15 * o }; };
    const { x, y } = P(u);
    const dogus = Math.min(1, u * 4);
    if (a.saldiri === 'kaya') {
      for (let i = 0; i < 5; i++) { const n = P(u - i * 0.025); this.parla(c, n.x + i * 6 * o, n.y - i * o, (30 - i * 4) * o, KOR, 0.75 - i * 0.13); }
      this.tasCiz(c, a.tas, x, y, 0.21 * dogus, -z * 5.2);
      return;
    }
    for (let i = 7; i > 0; i--) {
      const n = P(u - i * 0.022);
      c.globalAlpha = 0.75 - i * 0.09;
      c.fillStyle = '#e646d2';
      c.beginPath();
      c.arc(n.x, n.y, (8 - i) * dogus * o, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    this.parla(c, x, y, 38 * o, PEMBE, 0.8);
    // Sivri uçlu spor topu, dönerek gelir
    c.save();
    c.translate(x, y);
    c.rotate(-z * 7);
    c.scale(dogus * o, dogus * o);
    c.fillStyle = '#7a1660';
    c.beginPath();
    for (let i = 0; i < 18; i++) c.lineTo(Math.cos((i / 18) * 6.283) * (i % 2 ? 7.6 : 12), Math.sin((i / 18) * 6.283) * (i % 2 ? 7.6 : 12));
    c.closePath();
    c.fill();
    c.strokeStyle = '#2c0724';
    c.lineWidth = 1;
    c.stroke();
    for (const [r, renk, k] of [[7.4, '#c22a92', 0], [4.6, '#ff64c8', 0.8], [2.2, '#ffd2f5', 1.6]] as const) {
      c.fillStyle = renk;
      c.beginPath();
      c.arc(-k, -k, r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  private isin(c: C, gemi: Nokta, z: number, saniye: number): void {
    const o = this.olcek;
    const m = this.merkez(saniye);
    const p = YER.olcek * o;
    const [ex, ey] = [m.x - 108 * p, m.y + (this.kademe === 2 ? 25 : -2) * p];
    if (z < 1.15) {
      const u = z / 1.15;
      this.parla(c, ex, ey, (20 + 55 * u) * o, '#ff829b', u);
      this.parla(c, ex, ey, (9 + 20 * u) * o, '#ffebf5', u);
      if (this.azalt) return;
      c.fillStyle = '#ff82eb';
      for (let i = 0; i < 26; i++) { // Işık göze toplanır
        const f = (z * 1.5 + sabit(i)) % 1;
        const [aci, r] = [sabit(i + 30) * 6.28, (1 - f) * (45 + 50 * sabit(i + 60)) * o];
        c.globalAlpha = f;
        c.fillRect(ex + Math.cos(aci) * r, ey + Math.sin(aci) * r, 2 * o, 2 * o);
      }
      c.globalAlpha = 1;
      return;
    }
    if (z >= 2.15) return;
    const k = Math.min(1, (z - 1.15) / 0.09) * (z < 1.95 ? 1 : (2.15 - z) / 0.2);
    const [hx, hy] = [gemi.x + 40 * o, gemi.y];
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    const titre = 1 + 0.18 * Math.sin(saniye * 50);
    for (const [kalin, renk, alfa] of [[44, '#cd3ceb', 0.16], [30, '#cd3ceb', 0.3], [18, '#f078ff', 0.55], [8, '#fff5ff', 1]] as const) {
      c.globalAlpha = alfa * k;
      c.strokeStyle = renk;
      c.lineWidth = kalin * k * titre * o;
      c.beginPath();
      c.moveTo(ex, ey);
      for (let i = 1; i < 12; i++) c.lineTo(ex + ((hx - ex) * i) / 12, ey + ((hy - ey) * i) / 12 + (this.azalt ? 0 : Math.sin(i * 2.1 + saniye * 40) * 1.4 * o));
      c.lineTo(hx, hy);
      c.stroke();
    }
    c.restore();
    this.parla(c, ex, ey, 65 * o, '#ff78c8', k);
    this.parla(c, ex, ey, 28 * o, '#ffebf5', k);
    this.parla(c, hx, hy, 60 * o, PEMBE, k);
    if (!this.azalt && saniye - this.vurma > 0.07) {
      this.vurma = saniye;
      this.sac(hx, hy, 4, 0.8, false, saniye);
    }
  }

  /** Geminin altında halka belirir, 0,8 saniye sonra dikenler fırlar. */
  private dikenler(c: C, gemi: Nokta, z: number, saniye: number): void {
    const o = this.olcek;
    const [x, y] = [gemi.x, Math.min(gemi.y + 40 * o, (ALAN - 12) * o)];
    const sol = z < 1.55 ? Math.min(1, z / 0.2) : Math.max(0, (1.9 - z) / 0.35);
    c.save();
    c.globalAlpha = sol;
    this.parla(c, x, y, 70 * o, PEMBE, 0.45 * Math.min(1, z / 0.4));
    this.dalgaHalkasi(c, x, y, 52 * o, (z < 0.8 ? 0.65 + 0.35 * Math.sin(saniye * 24) : 1) * 0.8, '#ff64dc', 0.22);
    const cik = z < 0.8 ? 0.1 * (z / 0.8) : z < 1.5 ? Math.min(1, 0.1 + (z - 0.8) / 0.13) : Math.max(0, 1 - (z - 1.5) / 0.35);
    for (let i = 0; i < 9; i++) {
      const u = i / 8 - 0.5;
      const [dx, boy, en] = [u * 88 * o, (58 - 62 * Math.abs(u)) * (0.75 + 0.5 * sabit(i)) * cik * o, (4 + 2.5 * sabit(i + 9)) * o];
      const [tx, ty] = [x + dx * 1.18, y + Math.sin(i * 2.4) * 5 * o];
      const g = c.createLinearGradient(0, ty, 0, ty - boy);
      g.addColorStop(0, '#5a1046');
      g.addColorStop(0.6, '#c83296');
      g.addColorStop(1, '#ffd2be');
      c.fillStyle = g;
      c.strokeStyle = '#23061c';
      c.lineWidth = 0.9 * o;
      c.beginPath();
      c.moveTo(tx - en, ty);
      c.quadraticCurveTo(tx - en * 0.4, ty - boy * 0.55, tx - u * 22 * o, ty - boy);
      c.quadraticCurveTo(tx + en * 0.9, ty - boy * 0.5, tx + en, ty);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();
  }

  /** Patlama ve ardından yörüngede kalan parçalar, gemilerin arkasında. */
  override sonunuCiz(c: C, saniye: number): void {
    const z = saniye - this.patlama;
    const r = this.resimler;
    if (!r || z > veri.sonra + 3) return;
    const o = this.olcek;
    const [x, y] = [YER.x * o, YER.y * o];
    this.parla(c, x, y, 260 * o, '#ff783c', 0.9 * Math.exp(-z * 0.9));
    this.parla(c, x, y, 150 * o, PEMBE, 0.7 * Math.exp(-z * 0.35));
    const taslar = Array.from({ length: 34 }, (_, i) => ({ i, tas: i % 18, faz: sabit(i) * 6.28, boy: (i % 18 < 6 ? 0.21 : 0.15) + sabit(i + 50) * 0.13, yol: 0.7 + sabit(i + 100) * 0.55, don: (sabit(i + 150) - 0.5) * 3.1, oy: (sabit(i + 200) - 0.5) * 14 })).sort((a, b) => a.boy - b.boy);
    for (const t of taslar) {
      const u = 1 - Math.exp(-z * 1.25);
      let sm = sinirla((z - 1.1) / 2.6);
      sm = sm * sm * (3 - 2 * sm);
      const f = t.faz + z * 0.16 * t.yol;
      const px = x + (Math.cos(t.faz) * 235 * u * (1 - sm) + Math.cos(f) * 150 * sm) * t.yol * o;
      const py = y + (Math.sin(t.faz) * 150 * u * t.yol * (1 - sm) + (Math.sin(f) * 28 * t.yol - Math.cos(f) * 15 + t.oy) * sm) * o;
      if (z < 2.2) this.parla(c, px, py, (60 * t.boy + 10) * o, KOR, 0.5 * (1 - z / 2.2));
      this.tasCiz(c, t.tas, px, py, t.boy * (1 - 0.42 * sm) * Math.min(1, 0.4 + z * 3), t.don * (1 - Math.exp(-z * 0.8)) * 2 + z * t.don * 0.12, 0.9 - z * 1.3);
    }
    for (let i = 0; i < 9; i++) {
      const [gec, boy] = i === 0 ? [0, 1.7] : i === 1 ? [0.35, 1.4] : [sabit(i + 7) * 0.75, 0.7 + sabit(i + 17) * 0.5];
      const u = (z - gec * 0.6) / 1.9;
      if (u < 0 || u >= 1) continue;
      const b = 235 * boy * o;
      const [fx, fy] = i < 2 ? [i * -30, i * 10] : [(sabit(i + 27) - 0.5) * 170, (sabit(i + 37) - 0.5) * 120];
      c.save();
      c.globalAlpha = u < 0.6 ? 1 : (1 - u) / 0.4;
      c.translate(x + fx * (1 + u * 0.6) * o, y + fy * o);
      c.rotate(sabit(i + 47) * 6.28);
      c.drawImage(r.patlama, Math.min(7, Math.floor(u ** 0.8 * 7.7)) * PATLAMA, 0, PATLAMA, PATLAMA, -b / 2, -b / 2, b, b);
      c.restore();
    }
    if (z > 1.5) this.parla(c, x, y, (15 + 3 * Math.sin(saniye * 5)) * o, '#ff965a', 0.9 * Math.min(1, z - 1.5));
  }
  /** Her şeyin önünde: halkalar, savrulan taşlar ve ekranı kaplayan ışık. */
  ustCiz(c: C, saniye: number): void {
    const z = saniye - this.patlama;
    if (!this.resimler || z > veri.sonra) return;
    const o = this.olcek;
    const [x, y] = [YER.x * o, YER.y * o];
    this.isinlar(c, x, y, 18, 560 * o, 1.5 * Math.max(0, 1 - z / 1.1) ** 2, saniye);
    for (const [gec, boy, renk] of [[0, 800, '#ffc882'], [0.18, 520, '#dc6ef0'], [0.5, 900, '#ffa06e']] as const) {
      const u = (z - gec) / 1.25;
      if (u > 0 && u < 1) this.dalgaHalkasi(c, x, y, boy * (1 - (1 - u) ** 2) * o, (1 - u) * 1.2, renk, 0.5);
    }
    this.dagilanlar(c, saniye);
    const isik = (this.azalt ? 0.4 : 0.95) * Math.exp(-z * 3.4);
    if (isik < 0.01) return;
    c.save();
    c.globalAlpha = isik;
    c.fillStyle = SICAK;
    c.fillRect(-20 * o, -20 * o, (ayar.genislik + 40) * o, (ALAN + 40) * o);
    c.restore();
  }
}
