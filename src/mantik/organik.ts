import serit from '../veri/serit.json';
import savas from '../veri/savas.json';
import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/organik.json';
import type { DusmanTipi } from './formuller';
import type { Dusman } from './savas';
import type { Destek } from './destek';
import type { Rastgele } from './rastgele';

export type OrganikAdi = keyof typeof veri.yaratiklar;
export const ORGANIKLER = Object.keys(veri.yaratiklar) as OrganikAdi[];
export type Hal = 'gel' | 'bek' | 'zipla' | 'dal' | 'don' | 'vur' | 'sis' | 'atis' | 'kuk' | 'kos' | 'cek' | 'iyi' | 'buyu' | 'olgun' | 'firla';
interface Tanim {
  gorev: string; yer: string; olcek: number; dur: number;
  hiz?: number; bekle?: number; geri?: number;
  /** Aynı anda gelenlerin durma yerlerinin arası. */
  aralik?: number; ziplama?: number; sis?: number; dal?: number; don?: number; vur?: number; temas?: number[];
  iyi?: number; iyilestirme?: number; esik?: number; kuk?: number; son?: number; atilim?: number; cek?: number; cekilme?: number; tankla?: number;
  buyu?: number; olgun?: number; larva?: number; firla?: number; atis?: number;
  mermi?: { tur: string; anlar: number[]; sure: number; yay: number; x: number; y: number };
}
const TANIM: Record<OrganikAdi, Tanim> = veri.yaratiklar;
export const organikTanimi = (ad: OrganikAdi): Tanim => TANIM[ad];
export const gorevi = (ad: OrganikAdi): DusmanTipi => TANIM[ad].gorev as DusmanTipi;
export const zeminde = (ad: OrganikAdi): boolean => TANIM[ad].yer === 'zemin';
export const ucar = (ad: OrganikAdi): boolean => TANIM[ad].yer === 'hava';

/** Yaratığın hâli. Yeri, `konum` ile hâlinden ve o hâlde geçen süreden bulunur: çizim iki adımın arasını da hesaplar. */
export interface Organik {
  ad: OrganikAdi;
  hal: Hal;
  /** Bu hâlde geçen süre ve hâlin toplam süresi. */
  an: number;
  sure: number;
  /** Hâlin başladığı ve gittiği yer. Yerdekilerde ayağın, uçanlarda gövdenin yeridir. */
  sx: number;
  sy: number;
  hx: number;
  hy: number;
  /** Uçanın kendi yüksekliği ve döndüğü yer: dalan yaratıklar birbirinin üstüne binmez. */
  y0: number;
  durak: number;
  /** Zamanın akışı: yavaşlayınca 1'den küçük, büyürken 3 olabilir. Çizim bununla ilerletir. */
  akis: number;
  tohum: number;
  /** Vurduğu ya da iyileştirdiği. */
  hedef: number | null;
  /** Son vuruşundan beri biriken atışlar: uzun hareketin vuruşu o kadar güçlüdür, saniyedeki hasar görevinkidir. */
  birikim: number;
  /** Art arda kaçıncı vuruşu. */
  sira: number;
}
export type OrganikGoruntusu = Omit<Organik, 'birikim' | 'y0' | 'durak'>;

export type OrganikOlayi =
  /** Kodla çizilen mermi yola çıktı. */
  | { tur: 'organikAtis'; silah: 'diken' | 'asit'; hedef: number; x: number; y: number; sure: number; yay: number }
  /** Yaratık gemiye değdi. `guc`: 0 küçük, 1 orta, 2 büyük. */
  | { tur: 'organikVurdu'; hedef: number; efekt: 'isirik' | 'pence' | 'diken' | 'asit' | 'patlama'; guc: 0 | 1 | 2; x: number }
  /** Kese patladı, larvalar fırladı. */
  | { tur: 'organikDogdu'; kaynak: number; x: number };

interface Cevre {
  rastgele: Rastgele;
  /** Vurulacak gemi. `on`: yalnızca öndekiler, uzun kolu olmayan arkaya uzanamaz. */
  hedefSec: (on: boolean) => number;
  destekler: readonly Destek[];
  /** Desteğin sırası, ana gemi için -1. */
  destekSirasi: (kimlik: number) => number;
  vur: (d: Dusman, hedef: number, atis: number) => void;
  /** Kendini patlatır: ölür ve ana gemiye vurur. */
  patla: (d: Dusman) => void;
  /** Kese biter, larvaları çıkar. */
  dogur: (d: Dusman, adet: number) => void;
  olay: (o: OrganikOlayi) => void;
}

const sinirla = (x: number) => Math.max(0, Math.min(1, x));
const ara = (a: number, b: number, u: number) => a + (b - a) * u;
/** Isırmaya zıplayışın anları: çöker, zıplar, ısırır, geri seker. */
export const ZIPLAMA = { cok: 0.22, temas: 0.62, in: 1.12, son: 1.35 };
/** Hücumun yolu: hızlanarak başlar. */
const HUCUM = { ilk: 100, artis: 650, enCok: 360 };
const hucumYolu = (t: number) => {
  const dolu = (HUCUM.enCok - HUCUM.ilk) / HUCUM.artis;
  const yol = (s: number) => HUCUM.ilk * s + (HUCUM.artis * s * s) / 2;
  return t <= dolu ? yol(t) : yol(dolu) + (t - dolu) * HUCUM.enCok;
};
const hucumSuresi = (yol: number) => {
  const dolu = (HUCUM.enCok - HUCUM.ilk) / HUCUM.artis;
  const ilk = hucumYolu(dolu);
  return yol >= ilk ? dolu + (yol - ilk) / HUCUM.enCok : (-HUCUM.ilk + Math.sqrt(HUCUM.ilk ** 2 + 2 * HUCUM.artis * yol)) / HUCUM.artis;
};

/** Yaratığın yeri, şerit pikseli. `an` verilmezse şimdiki. */
export function konum(o: Pick<Organik, 'ad' | 'hal' | 'an' | 'sure' | 'sx' | 'sy' | 'hx' | 'hy'>, an = o.an): { x: number; y: number } {
  const t = TANIM[o.ad];
  const { sx, sy, hx, hy } = o;
  const u = o.sure > 0 ? sinirla(an / o.sure) : 1;
  switch (o.hal) {
    case 'gel': case 'cek': return { x: ara(sx, hx, u), y: ara(sy, hy, u) };
    case 'zipla': {
      const gidis = sinirla((an - ZIPLAMA.cok) / (ZIPLAMA.temas - ZIPLAMA.cok));
      const donus = sinirla((an - ZIPLAMA.temas) / (ZIPLAMA.in - ZIPLAMA.temas));
      if (donus <= 0) return { x: ara(sx, hx, gidis), y: ara(sy, hy, gidis) - t.ziplama! * 0.35 * Math.sin(Math.PI * gidis) };
      // Arkadaki gemiyi ısıran da öne döner
      return { x: ara(hx, Math.max(hx + t.geri!, t.dur - 45), donus), y: ara(hy, sy, donus * donus) - t.ziplama! * 0.4 * Math.sin(Math.PI * donus) };
    }
    case 'dal': {
      if (t.temas) { // Önce gerilir, sonra süzülür
        const k = sinirla((an - 0.3) / 0.38) ** 2;
        return { x: ara(sx, hx, k), y: ara(sy, hy, k) };
      }
      return { x: ara(sx, hx, u), y: ara(sy, hy, u * u) };
    }
    case 'don': return { x: ara(sx, hx, u), y: ara(sy, hy, u) - 22 * Math.sin(Math.PI * u) };
    case 'kos': return { x: Math.max(hx, sx - hucumYolu(an)), y: sy };
    case 'vur': return { x: sx - (t.atilim ?? 0) * (sinirla(an / 0.4) - sinirla((an - 0.9) / 0.3)), y: sy };
    case 'firla': return { x: ara(sx, hx, u), y: ara(sy, hy, u) - (38 + ((Math.abs(hx - sx) * 7) % 44)) * 4 * u * (1 - u) };
    default: return { x: sx, y: sy };
  }
}

/** Geminin duruşu, şerit pikseli. Önünden vurulur. `i`: desteğin sırası, ana gemi için -1. */
export function gemiYeri(i: number, destekler: readonly Destek[]): { x: number; y: number; on: number } {
  const { oyuncu, destekler: yerler, tankOnde } = serit.yerlesim;
  if (i < 0) return { x: oyuncu.x, y: oyuncu.y, on: oyuncu.genislik * 0.42 };
  const yer = destekler[i] === 'tank' ? tankOnde : yerler[i]!;
  return { x: yer.x, y: yer.y, on: yerler[i]!.genislik * 0.42 };
}

/** Kaynağında bekleyen larva sayısından doğacak yerler: iki yana saçılır. */
const SACILMA = [-88, -44, 40, 84, -120, 118];

/** Yaratıkların davranışı. Canı, saldırıyı ve kuralları `Savas` bilir, burası yeri ve vuruş anını yürütür. */
export class OrganikSavasi {
  constructor(private readonly cevre: Cevre) {}

  /** Dalgayla gelen yaratık. `sira`: dalgadaki yeri. */
  yeni(ad: OrganikAdi, sira: number): Organik {
    const t = TANIM[ad];
    const { rastgele, destekler } = this.cevre;
    const tohum = rastgele();
    const o: Organik = { ad, hal: 'gel', an: 0, sure: 0, sx: 0, sy: veri.zemin, hx: 0, hy: veri.zemin, y0: 0, durak: 0, akis: 1, tohum, hedef: null, birikim: 0, sira: 0 };
    if (zeminde(ad)) {
      o.sx = o.hx = (t.tankla && destekler.includes('tank') ? t.tankla : t.dur) + (tohum - 0.5) * 16;
      this.gec(o, 'buyu', t.buyu!);
      return o;
    }
    o.sx = veri.dogus.x + sira * veri.dogus.ara;
    if (ucar(ad)) o.sy = o.hy = o.y0 = 46 + ((sira * 0.41 + tohum * 0.3) % 1) * 56;
    // Görünür alanın dışında duran vurulamaz, savaş kilitlenir
    o.durak = Math.min(veri.dogus.gorunur - 40, t.dur + (tohum - 0.5) * 30 + (sira % 3) * (t.aralik ?? 0));
    this.yuru(o, o.durak);
    return o;
  }
  /** Patlayan keseden fırlayan larva. */
  firlat(x: number, i: number): Organik {
    const t = TANIM.kese;
    const o: Organik = { ad: 'larva', hal: 'firla', an: 0, sure: t.firla!, sx: x, sy: veri.zemin - 34, hx: x + SACILMA[i % SACILMA.length]!, hy: veri.zemin, y0: 0, durak: 0, akis: 1, tohum: this.cevre.rastgele(), hedef: null, birikim: 0, sira: 0 };
    return o;
  }

  /** Bütün yaratıkları yürütür. `hizi`: o an yavaşlamış ya da duran için 1'den küçük. */
  ilerle(dt: number, dusmanlar: readonly Dusman[], hizi: (d: Dusman) => number, girisHizi: number): void {
    const hepsi = dusmanlar.filter((d) => d.organik);
    const buyuyor = (d: Dusman) => d.organik!.hal === 'buyu';
    const bos = hepsi.length > 0 && hepsi.every(buyuyor); // Vurulacak kimse kalmadı, beklenmez
    for (const d of hepsi) {
      if (!dusmanlar.includes(d)) continue;
      const o = d.organik!;
      o.akis = hizi(d) * (buyuyor(d) ? (bos ? veri.buyumeHizi : 1) * girisHizi : 1);
      const adim = dt * o.akis;
      if (d.giris >= 1) o.birikim = Math.min(veri.birikimSiniri * dusmanVerisi.tipler[d.tip].hiz, o.birikim + adim * dusmanVerisi.tipler[d.tip].hiz);
      this.yurut(d, o, adim, hepsi);
      if (buyuyor(d) || o.hal === 'firla') d.giris = Math.min(0.999, o.an / o.sure);
      else if (d.giris < 1 && !zeminde(o.ad)) {
        // Ekrana girmeden hedef olmaz
        d.giris = Math.min(konum(o).x < veri.dogus.gorunur ? 1 : 0.95, d.giris + (dt * girisHizi) / savas.girisSuresi);
      }
    }
  }

  private gec(o: Organik, hal: Hal, sure: number, hx = o.sx, hy = o.sy): void {
    Object.assign(o, { hal, an: 0, sure, hx, hy });
  }
  /** Bulunduğu yerden `x`e yürür ya da uçar. */
  private yuru(o: Organik, x: number): void {
    this.gec(o, 'gel', Math.abs(o.sx - x) / TANIM[o.ad].hiz!, x, ucar(o.ad) ? o.y0 : veri.zemin);
  }

  private yurut(d: Dusman, o: Organik, adim: number, hepsi: readonly Dusman[]): void {
    const once = o.an;
    o.an += adim;
    const gecti = (an: number) => once < an && o.an >= an;
    const t = TANIM[o.ad];
    if (o.hal === 'gel' && d.tip === 'kamikaze') d.ucus = 0.5 * sinirla(o.an / o.sure);
    if (o.hal === 'sis') d.ucus = 0.5 + 0.5 * sinirla(o.an / o.sure);
    if (o.hal === 'zipla' && gecti(ZIPLAMA.temas)) this.degdi(d, o, 'isirik', o.ad === 'larva' ? 0 : 1);
    if ((o.hal === 'vur' || o.hal === 'dal') && t.temas?.some(gecti)) this.degdi(d, o, o.ad === 'dokunac' ? 'isirik' : 'pence', o.ad === 'golge_avcisi' ? 1 : 2);
    if (o.hal === 'atis') for (const [i, an] of t.mermi!.anlar.entries()) if (gecti(an)) this.at(d, o, i);
    if (o.hal === 'iyi') {
      const kime = hepsi.find((e) => e.id === o.hedef);
      if (kime) kime.can = Math.min(kime.enCokCan, kime.can + (kime.enCokCan * t.iyilestirme! * adim) / t.iyi!);
    }
    if (o.an < o.sure) return;
    this.bitti(d, o, t, hepsi);
  }

  /** Hâl doldu, sıradakine geçer. */
  private bitti(d: Dusman, o: Organik, t: Tanim, hepsi: readonly Dusman[]): void {
    const artan = o.an - o.sure;
    const { x, y } = konum(o, o.sure);
    [o.sx, o.sy] = [x, y];
    const bekle = () => this.gec(o, 'bek', t.bekle! * (0.8 + 0.4 * this.cevre.rastgele()));
    switch (o.ad) {
      case 'larva': case 'raptor':
        if (o.hal === 'firla') {
          d.giris = 1;
          this.yuru(o, Math.min(x, t.dur + (o.tohum - 0.5) * 44));
        } else if (o.hal === 'zipla') {
          o.sy = veri.zemin;
          bekle();
        } else this.saldir(o, 'zipla', ZIPLAMA.son);
        break;
      case 'asit_bocegi':
        if (o.hal === 'gel') this.gec(o, 'sis', t.sis!);
        else return this.cevre.patla(d);
        break;
      case 'ucan_parazit':
        if (o.hal === 'dal') {
          this.degdi(d, o, 'isirik', 0);
          this.gec(o, 'don', t.don!, o.durak, o.y0);
        } else if (o.hal === 'don') bekle();
        else this.saldir(o, 'dal', t.dal!);
        break;
      case 'golge_avcisi':
        if (o.hal === 'dal') this.gec(o, 'don', t.don!, o.durak, o.y0);
        else if (o.hal === 'gel' || o.hal === 'don') bekle();
        else this.saldir(o, 'dal', t.dal!);
        break;
      case 'zirhli_kovan': case 'dokunac':
        if (o.hal === 'buyu') d.giris = 1;
        if (o.hal === 'bek') this.saldir(o, 'vur', t.vur!, true);
        else bekle();
        break;
      case 'ravager':
        if (o.hal === 'gel' || o.hal === 'cek') this.gec(o, 'kuk', t.kuk!);
        else if (o.hal === 'kuk') this.gec(o, 'kos', hucumSuresi(o.sx - t.son!), t.son! + (o.durak - t.dur) * 0.5);
        else if (o.hal === 'kos' || o.sira === 1) {
          o.sira = o.hal === 'kos' ? 1 : 2;
          this.saldir(o, 'vur', t.vur!, true);
        } else {
          o.sira = 0;
          this.gec(o, 'cek', t.cek!, o.durak - t.dur + t.cekilme!);
        }
        break;
      case 'diken_surungeni': case 'asit_tukurucu':
        if (o.hal === 'bek') this.gec(o, 'atis', t.atis!);
        else bekle();
        break;
      case 'damar_emici': {
        const yarali = hepsi.filter((e) => e !== d && e.giris >= 1 && e.can < e.enCokCan * t.esik!).sort((a, b) => a.can / a.enCokCan - b.can / b.enCokCan)[0];
        if (o.hal !== 'bek' || !yarali) bekle();
        else {
          this.gec(o, 'iyi', t.iyi!);
          o.hedef = yarali.id;
        }
        break;
      }
      case 'kese':
        if (o.hal === 'olgun') return this.cevre.dogur(d, t.larva!);
        d.giris = 1;
        this.gec(o, 'olgun', t.olgun!);
        break;
    }
    o.an = Math.min(artan, o.sure);
  }

  private saldir(o: Organik, hal: Hal, sure: number, on = false): void {
    o.hedef = this.cevre.hedefSec(on);
    const g = gemiYeri(this.cevre.destekSirasi(o.hedef), this.cevre.destekler);
    const sapma = ((o.tohum * 7) % 1) - 0.5;
    this.gec(o, hal, sure, hal === 'vur' ? o.sx : g.x + g.on + 16 + sapma * 14, hal === 'vur' ? o.sy : g.y + 14 + sapma * 16);
  }
  private degdi(d: Dusman, o: Organik, efekt: 'isirik' | 'pence', guc: 0 | 1 | 2): void {
    this.cevre.olay({ tur: 'organikVurdu', hedef: o.hedef!, efekt, guc, x: konum(o).x });
    this.vur(d, o, 1);
  }
  private vur(d: Dusman, o: Organik, pay: number): void {
    const atis = o.birikim * pay;
    o.birikim -= atis;
    this.cevre.vur(d, o.hedef!, atis);
  }

  /** Yoldaki dikenler ve asit topları. */
  private ucanlar: { d: Dusman; hedef: number; kalan: number; atis: number; silah: 'diken' | 'asit' }[] = [];
  private at(d: Dusman, o: Organik, i: number): void {
    const { mermi } = TANIM[o.ad];
    const hedef = this.cevre.hedefSec(false);
    const atis = o.birikim / (mermi!.anlar.length - i);
    o.birikim -= atis;
    const silah = mermi!.tur as 'diken' | 'asit';
    this.ucanlar.push({ d, hedef, kalan: mermi!.sure, atis, silah });
    this.cevre.olay({ tur: 'organikAtis', silah, hedef, x: o.sx + mermi!.x + (silah === 'diken' ? i * 11 : 0), y: o.sy + mermi!.y + (silah === 'diken' ? i * 2 : 0), sure: mermi!.sure, yay: mermi!.yay });
  }
  /** Mermiler atanı ölse de yoluna devam eder. */
  ucanlariYurut(dt: number): void {
    for (const u of this.ucanlar) u.kalan -= dt;
    const varan = this.ucanlar.filter((u) => u.kalan <= 0);
    this.ucanlar = this.ucanlar.filter((u) => u.kalan > 0);
    for (const u of varan) {
      this.cevre.olay({ tur: 'organikVurdu', hedef: u.hedef, efekt: u.silah, guc: u.silah === 'asit' ? 1 : 0, x: 0 });
      this.cevre.vur(u.d, u.hedef, u.atis);
    }
  }
}
