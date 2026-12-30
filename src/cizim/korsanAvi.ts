import type { AvGoruntusu, AvOlayi, KorsanGemisi } from '../mantik/korsan';
import { KORSAN_GEMILERI } from '../mantik/korsan';
import type { Cevir, Dil } from '../dil';
import ayar from '../veri/serit.json';
import veri from '../veri/korsan.json';
import { atlayisHali, cikisHali, donusKaresi, gozParlakligi, limanIsigi, sikkeleriKur, sikkeYeri, SIKKE_SURESI, type Sikke } from './avHareketi';
import { boyutlandir, gorselYukle, siluet, tuvalAc } from './gorseller';
import type { Yaz } from './oyuncuPaneli';
import type { Nokta } from './skillEfektleri';

type C = CanvasRenderingContext2D;
const { sahne: S, gemiler: G, patlama: P } = veri;
const KLASOR = 'korsan_avi/';
const ZEMIN = { kat: 1.05, ust: 118, sure: 110 };
/** Kaçış karesinde geminin gövdesi karenin bu kadarını kaplar. */
const KARE_PAYI = 0.66;
const SIKKE = 19;
/** Bayrak, `gezegen` kaynağının pikseli. Üst kenarı direğe bağlıdır. */
const BAYRAK = { x: 486, y: 446, en: 110, boy: 206 };
const BAR = { en: 78, boy: 5 };
const sirala = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Gezegenin lavı: parlak turuncu yerler ayrı katmandır, ağır ağır parlar. */
function lavKatmani(gezegen: HTMLCanvasElement): HTMLCanvasElement {
  const [t, c] = tuvalAc(gezegen.width, gezegen.height);
  c.drawImage(gezegen, 0, 0);
  const veri_ = c.getImageData(0, 0, t.width, t.height);
  const d = veri_.data;
  for (let i = 0; i < d.length; i += 4) {
    const sicak = Math.max(0, Math.min(1, (d[i]! - 150) / 90)) * Math.max(0, Math.min(1, (d[i]! - d[i + 2]! - 90) / 80));
    d[i + 3] = d[i + 3]! * sicak;
  }
  c.putImageData(veri_, 0, 0);
  return t;
}

async function yukle(o: number) {
  const al = async (ad: string, en: number) => boyutlandir(await gorselYukle(`${KLASOR}${ad}.png`), en * o);
  const zemin = async () => {
    const r = await gorselYukle(`${KLASOR}arka_plan.png`);
    const [t, c] = tuvalAc(ayar.genislik * ZEMIN.kat * o, ayar.yukseklik * o);
    c.drawImage(r, 0, -ZEMIN.ust * o, t.width, (r.height * t.width) / r.width);
    return t;
  };
  const gemi = async (g: KorsanGemisi) => {
    const kareEni = G[g].genislik / KARE_PAYI;
    const [yan, ...kareler] = await Promise.all([al(`gemi_${g}`, G[g].genislik), ...sirala(12).map((i) => al(`kacis/${g}_${i}`, kareEni))]);
    return [g, { yan: yan!, kareler, isik: siluet(yan!, '#fff3d0') }] as const;
  };
  const patlama = async (ad: 'normal' | 'sandikli', en: number) => Promise.all(sirala(P.kare).map((i) => al(`patlama/${ad}_${i}`, en)));
  const [arka, gezegen, gemiler, normal, sandikli, sikke, para] = await Promise.all([
    zemin(), al('gezegen', S.gezegen.genislik), Promise.all(KORSAN_GEMILERI.map(gemi)), patlama('normal', G.yuk.genislik * P.genislik), patlama('sandikli', G.amiral.genislik * P.genislik),
    Promise.all(sirala(8).map((i) => al(`para/don_${i}`, SIKKE))), al('para/para', 17),
  ]);
  return { arka, gezegen, lav: lavKatmani(gezegen), gemiler: Object.fromEntries(gemiler) as Record<KorsanGemisi, (typeof gemiler)[number][1]>, normal, sandikli, sikke, para };
}

/** Korsan avının sahnesi: gezegen, liman ışığı, gemi, patlama, kaçış ve para sayacı. */
export class AvSahnesi {
  azalt = false;
  private g: AvGoruntusu | null = null;
  private gelis = 0;
  private sikkeler: { bas: number; liste: Sikke[] } | null = null;
  private yazi: { metin: string; renk: string; boy: number; bas: number; yer: Nokta } | null = null;
  private sayacAni = -9;
  private kalan = 0;
  private readonly sayi: Intl.NumberFormat;

  private constructor(private readonly r: Awaited<ReturnType<typeof yukle>>, private readonly o: number, private readonly t: Cevir, dil: Dil) {
    this.sayi = new Intl.NumberFormat(dil);
  }
  static async yukle(olcek: number, t: Cevir, dil: Dil): Promise<AvSahnesi> {
    return new AvSahnesi(await yukle(olcek), olcek, t, dil);
  }

  temizle(): void {
    this.g = this.sikkeler = this.yazi = null;
  }
  /** Beklerken sahne ağırdır, gemi varken saniyede 60 kare çizilir. */
  get akici(): boolean {
    return !!this.g && (this.g.asama !== 'bekle' || this.sikkeler !== null || this.yazi !== null);
  }

  al(g: AvGoruntusu, saniye: number): void {
    [this.g, this.gelis] = [g, saniye];
  }
  olay(o: AvOlayi, saniye: number): void {
    const yer = { x: S.gemi.x, y: S.gemi.y - 26 };
    if (o.tur === 'korsanPatladi') {
      this.sikkeler = { bas: saniye + 0.12, liste: sikkeleriKur(o.para, Math.random) };
      this.yazi = { metin: `+${o.para}`, renk: '#ffd34d', boy: 18, bas: saniye + 0.15, yer };
    } else if (o.tur === 'korsanKacti') this.yazi = { metin: this.t('av.kacti'), renk: '#a9dcff', boy: 17, bas: saniye + veri.donus.atlama[0]! + veri.donus.atlama[1]!, yer };
  }

  /** İki oyun adımı arasında akan süre. */
  private an(saniye: number): number {
    return this.g!.an + (this.g!.asama === 'bekle' ? 0 : Math.min(0.1, saniye - this.gelis));
  }
  private hal(saniye: number) {
    const { g } = this;
    const an = this.an(saniye);
    return g!.asama === 'cikis' ? cikisHali(an) : { ...S.gemi, y: S.gemi.y + 2.2 * Math.sin(saniye * 1.7), olcek: 1, alfa: 1, isik: 0 };
  }
  /** Geminin ortası, tuval pikseli. */
  merkez(saniye: number): Nokta {
    const { x, y } = this.g ? this.hal(saniye) : S.gemi;
    return { x: x * this.o, y: y * this.o };
  }
  /** Merminin çarptığı gövde. Sırtını dönünce daralır. */
  boyut(_kimlik = 0): { en: number; boy: number } {
    const g = this.g?.gemi;
    if (!g) return { en: 100 * this.o, boy: 40 * this.o };
    const { yan } = this.r.gemiler[g];
    return { en: yan.width * (this.g!.kacis > veri.donus.bas ? 0.45 : 0.86), boy: yan.height * 0.6 };
  }

  zeminCiz(c: C, saniye: number): void {
    const { o, r, g } = this;
    const pay = r.arka.width - ayar.genislik * o;
    c.drawImage(r.arka, this.azalt ? 0 : -pay * (0.5 - 0.5 * Math.cos((saniye / ZEMIN.sure) * 2 * Math.PI)), 0);
    const [gx, gy] = [S.gezegen.x * o, S.gezegen.y * o];
    c.drawImage(r.gezegen, gx, gy);
    this.bayrak(c, gx, gy, saniye);
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = this.azalt ? 0.12 : 0.17 + 0.15 * Math.sin(saniye * 0.9);
    c.drawImage(r.lav, gx, gy);
    if (g) {
      const durum = { asama: g.asama, an: this.an(saniye) };
      this.gozler(c, gx, gy, gozParlakligi(durum));
      if (!this.azalt) this.liman(c, limanIsigi(durum));
    }
    c.restore();
  }

  /** Bayrağın satırları direkten uzaklaştıkça daha çok sallanır. */
  private bayrak(c: C, gx: number, gy: number, saniye: number): void {
    if (this.azalt) return;
    const { gezegen } = this.r;
    const kat = gezegen.width / S.gezegen.kaynak;
    const [x, y, en, boy] = [BAYRAK.x * kat, BAYRAK.y * kat, BAYRAK.en * kat, BAYRAK.boy * kat];
    const satir = Math.max(1, Math.round(this.o));
    for (let i = 0; i < boy; i += satir) {
      const p = i / boy;
      const kayma = Math.sin(saniye * 2.1 - p * 5) * 1.7 * this.o * p;
      c.drawImage(gezegen, x, y + i, en, satir, gx + x + kayma, gy + y + i, en, satir);
    }
  }
  private gozler(c: C, gx: number, gy: number, guc: number): void {
    if (guc <= 0) return;
    const kat = this.r.gezegen.width / S.gezegen.kaynak;
    for (const [i, [x, y]] of (S.gezegen.gozler as [number, number][]).entries()) {
      const [px, py, yaricap] = [gx + x * kat, gy + y * kat, (i === 1 ? 17 : 26) * this.o];
      const isik = c.createRadialGradient(px, py, 0, px, py, yaricap);
      isik.addColorStop(0, `rgba(255,236,150,${0.95 * guc})`);
      isik.addColorStop(0.35, `rgba(255,150,40,${0.6 * guc})`);
      isik.addColorStop(1, 'rgba(255,90,10,0)');
      c.globalAlpha = 1;
      c.fillStyle = isik;
      c.fillRect(px - yaricap, py - yaricap, 2 * yaricap, 2 * yaricap);
    }
  }
  /** Sıcak beyaz ışık limanın içinden taşar, sola doğru uzar. */
  private liman(c: C, guc: number): void {
    if (guc <= 0) return;
    const { o } = this;
    const [x, y] = [S.gezegen.liman[0]! * o, S.gezegen.liman[1]! * o];
    c.globalAlpha = 1;
    for (const [yaricap, basik, renk, alfa] of [[165, 0.42, '255,176,84', 0.5], [78, 0.75, '255,214,140', 0.85], [40, 0.9, '255,252,232', 1]] as const) {
      const r = yaricap * o * (0.6 + 0.4 * guc);
      c.save();
      c.translate(x, y);
      c.scale(1, basik);
      const isik = c.createRadialGradient(0, 0, 0, 0, 0, r);
      isik.addColorStop(0, `rgba(${renk},${alfa * guc})`);
      isik.addColorStop(0.45, `rgba(${renk},${alfa * guc * 0.45})`);
      isik.addColorStop(1, `rgba(${renk},0)`);
      c.fillStyle = isik;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.restore();
    }
  }

  /** `parlama`: vurulunca beyazlar. */
  gemiCiz(c: C, saniye: number, parlama: number): void {
    const { g, o } = this;
    if (!g?.gemi || (g.asama !== 'cikis' && g.asama !== 'savas')) return;
    const { yan, kareler, isik } = this.r.gemiler[g.gemi];
    const { x, y, olcek, alfa, isik: isikli } = this.hal(saniye);
    const kare = g.asama === 'savas' ? donusKaresi(g.kacis, G[g.gemi].kacis) : 0;
    c.save();
    c.translate(x * o, y * o);
    c.scale(olcek, olcek);
    c.globalAlpha = alfa;
    if (kare) {
      const r = kareler[kare - 1]!;
      c.drawImage(r, -r.width / 2, -r.height / 2);
      if (parlama > 0) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = parlama * 0.5;
        c.drawImage(r, -r.width / 2, -r.height / 2);
      }
    } else {
      this.alev(c, yan, saniye);
      c.drawImage(yan, -yan.width / 2, -yan.height / 2);
      const beyaz = Math.max(isikli * 0.92, parlama * 0.7);
      if (beyaz > 0) {
        c.globalAlpha = alfa * beyaz;
        c.drawImage(isik, -yan.width / 2, -yan.height / 2);
      }
    }
    c.restore();
  }
  private alev(c: C, yan: HTMLCanvasElement, saniye: number): void {
    const boy = (24 + 4 * Math.sin(saniye * 23) + 2 * Math.sin(saniye * 37)) * this.o * (yan.width / (132 * this.o));
    const [x, k] = [yan.width * 0.465, yan.height * 0.1];
    const alfa = c.globalAlpha;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [uzun, kalin, renk] of [[1, 1, '255,120,30'], [0.6, 0.55, '255,226,150']] as const) {
      const g = c.createLinearGradient(x, 0, x + boy * uzun, 0);
      g.addColorStop(0, `rgba(${renk},${0.9 * alfa})`);
      g.addColorStop(1, `rgba(${renk},0)`);
      c.globalAlpha = 1;
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, -k * kalin);
      c.quadraticCurveTo(x + boy * uzun * 0.5, -k * kalin * 0.8, x + boy * uzun, 0);
      c.quadraticCurveTo(x + boy * uzun * 0.5, k * kalin * 0.8, x, k * kalin);
      c.fill();
    }
    c.restore();
  }

  /** Patlama ya da derinliğe atlayış. */
  sonCiz(c: C, saniye: number): void {
    const { g, o } = this;
    if (!g?.gemi) return;
    const an = this.an(saniye);
    const [x, y] = [S.gemi.x * o, S.gemi.y * o];
    if (g.asama === 'patlama') {
      const kareler = g.gemi === 'amiral' ? this.r.sandikli : this.r.normal;
      const p = (an / veri.sure.patlama) * P.kare;
      const r = kareler[Math.min(P.kare - 1, Math.floor(p))]!;
      const en = G[g.gemi].genislik * P.genislik * o;
      c.globalAlpha = p > P.kare - 1 ? Math.max(0, P.kare - p) : 1;
      c.drawImage(r, x - en / 2, y - en / 2, en, en);
      c.globalAlpha = 1;
    } else if (g.asama === 'kacis') {
      const hal = atlayisHali(an);
      if (!hal || (this.azalt && hal.kare > 10)) return;
      const r = this.r.gemiler[g.gemi].kareler[hal.kare - 1]!;
      const [en, boy] = [r.width * hal.olcek, r.height * hal.olcek];
      c.globalAlpha = hal.alfa;
      c.drawImage(r, x - en / 2, y - en / 2, en, boy);
      c.globalAlpha = 1;
    }
  }

  /** Can ve ışık hızı barları, saçılan paralar, sayaç ve yazılar. `can` 0-1. */
  ustCiz(c: C, saniye: number, can: number | null, iz: number, yaz: Yaz): void {
    const { g, o } = this;
    if (!g) return;
    if (g.asama === 'savas' && g.gemi && can !== null) {
      const { y } = this.hal(saniye);
      const yan = this.r.gemiler[g.gemi].yan.height / o;
      const ust = Math.max(6, y - yan / 2 - 17);
      const sol = S.gemi.x - BAR.en / 2;
      this.bar(c, sol, ust, can, iz, '#e8413f', '#ff8d80');
      const t = g.kacis;
      const renk = `rgb(${Math.round(255 - 175 * t)},${Math.round(150 + 40 * t)},${Math.round(50 + 205 * t)})`;
      this.bar(c, sol, ust + 8, t, 0, renk, '#ffffff66');
      yaz(this.t('av.isikHizi'), (sol + BAR.en + 5) * o, (ust + 11) * o, 8.5, t > 0.76 ? '#9fdcff' : '#d9e4f5', 'left');
    }
    this.sayac(c, saniye, yaz);
    if (this.yazi) {
      const p = saniye - this.yazi.bas;
      if (p > 1.6) this.yazi = null;
      else if (p > 0) {
        c.globalAlpha = Math.min(1, p * 8, (1.6 - p) * 2.2);
        yaz(this.yazi.metin, this.yazi.yer.x * o, (this.yazi.yer.y - p * 9) * o, this.yazi.boy, this.yazi.renk, 'center', 4);
        c.globalAlpha = 1;
      }
    }
    if (g.yaklasiyor) {
      c.globalAlpha = this.azalt ? 1 : 0.8 + 0.2 * Math.sin(saniye * 2);
      yaz(this.t('av.yaklasiyor'), S.gemi.x * o, 22 * o, 13, '#ffb45a', 'center', 4);
      c.globalAlpha = 1;
    }
  }
  private bar(c: C, x: number, y: number, oran: number, iz: number, renk: string, acik: string): void {
    const { o } = this;
    const kutu = (kayma: number, en: number, r: string) => {
      c.fillStyle = r;
      c.beginPath();
      c.roundRect((x - kayma) * o, (y - kayma) * o, (en + 2 * kayma) * o, (BAR.boy + 2 * kayma) * o, 1.6 * o);
      c.fill();
    };
    kutu(1.2, BAR.en, '#030812');
    kutu(0, BAR.en, '#1a1420');
    if (iz > oran) kutu(0, BAR.en * iz, '#f2f6ff');
    if (oran <= 0.01) return;
    kutu(0, BAR.en * Math.min(1, oran), renk);
    c.fillStyle = acik;
    c.fillRect((x + 1) * o, (y + 0.7) * o, Math.max(0, BAR.en * Math.min(1, oran) - 2) * o, Math.max(1, 0.9 * o));
  }

  private sayac(c: C, saniye: number, yaz: Yaz): void {
    const { o, r } = this;
    const [x, y] = [S.sayac[0]! * o, S.sayac[1]! * o];
    let yolda = 0;
    if (this.sikkeler) {
      const { bas, liste } = this.sikkeler;
      const an = saniye - bas;
      yolda = liste.reduce((t, s) => t + (sikkeYeri(s, an).vardi ? 0 : s.pay), 0);
      if (yolda !== this.kalan) this.sayacAni = saniye;
      if (an > SIKKE_SURESI.sacil + SIKKE_SURESI.uc + 1) this.sikkeler = null;
    }
    this.kalan = yolda;
    const [en, boy, kose] = [56 * o, 14 * o, 9 * o];
    c.beginPath();
    c.moveTo(x - en + kose, y - boy);
    c.lineTo(x + en - kose, y - boy);
    c.lineTo(x + en, y);
    c.lineTo(x + en - kose, y + boy);
    c.lineTo(x - en + kose, y + boy);
    c.lineTo(x - en, y);
    c.closePath();
    c.fillStyle = '#140a08e6';
    c.fill();
    c.strokeStyle = '#d98a3a';
    c.lineWidth = 1.5 * o;
    c.stroke();
    const vurgu = Math.max(0, 1 - (saniye - this.sayacAni) * 5);
    c.drawImage(r.para, x - 36 * o - r.para.width / 2, y - r.para.height / 2);
    yaz(this.sayi.format(this.g!.para - yolda), x + 10 * o, y + 0.5 * o, 13.5 + vurgu, vurgu > 0 ? '#fff0b8' : '#ffe2b0');
    if (!this.sikkeler) return;
    const an = saniye - this.sikkeler.bas;
    if (an < 0) return;
    for (const s of this.sikkeler.liste) {
      const yer = sikkeYeri(s, an);
      if (yer.vardi) continue;
      const kare = r.sikke[this.azalt ? 0 : Math.floor((an * 11 + s.faz * 8) % 8)]!;
      c.drawImage(kare, yer.x * o - kare.width / 2, yer.y * o - kare.height / 2);
    }
  }
}
