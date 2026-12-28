import type { Anahtar, Cevir } from '../dil';
import type { Bolum } from '../mantik/bolum';
import { bossKunyesi, type BossKunyesi, type BossSaldirisi } from '../mantik/bossSavasi';
import { salinim } from '../mantik/hareket';
import type { Goruntu } from '../mantik/oyun';
import veri from '../veri/bosslar.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { Bar, type BarCercevesi, type Dolgu } from './barlar';
import { boyutlandir, disCizgi, gorselYukle, kenarCizgisi, siluet, tuvalAc } from './gorseller';
import type { Nokta } from './skillEfektleri';

type C = CanvasRenderingContext2D;
type Yaz = (metin: string, x: number, y: number, boy: number, renk: string, hiza?: CanvasTextAlign) => void;
type GemiYeri = (kimlik: number) => Nokta | undefined;

/** Kalan barın sayısına göre renk. */
const BAR: Record<number, { dolgu: Dolgu; yazi: string }> = {
  3: { dolgu: 'mor', yazi: '#b79bff' },
  2: { dolgu: 'turuncu', yazi: '#ffa64d' },
  1: { dolgu: 'kirmizi', yazi: '#ff5c4d' },
};
const BAR_ENI = 270;
const EN_KISA_BAR = 150;
const SAYI_YERI = 34; // ×3 yazısı için barın sağında kalan yer
const BAR_SOLU = 140; // Bar soldaki destek gemisinin üstüne gelmesin
const KENAR = 4;
const ON = 0.19; // Ağzın ve vuruş yerinin gövdedeki yatay yeri
/** Alt çubuğun üstünde kalan savaş alanı. Boss buna sığar, ayakları çubuğun altında kalmaz. */
const ALAN = 182;
const IZ_BEKLEME = 0.25;
const KIRILMA = 0.45;
/** Etrafındaki ince çizgi zırhı gösterir. */
const ZIRH_RENGI = { kalkan: '#7fd8ff', buzZirhi: '#d6f6ff', zirh: '#b26bff' } as const;

/** Bossa dokunarak vuran saldırılar: gövde gemiye doğru atılır. Sonraki sayı atılmanın uzunluğudur. */
const ATILMA: Partial<Record<BossSaldirisi, number>> = { isirik: 70, yumruk: 90, pence: 80, tirpan: 90 };
/** Bossun kendi görselinden kesilen parçalar: merkez ve yarıçap, görsel pikseli. */
const PARCA: Partial<Record<BossSaldirisi, { x: number; y: number; r: number; boy: number; don: number }>> = {
  testere: { x: 84, y: 184, r: 84, boy: 62, don: -16 },
  gunes: { x: 465, y: 80, r: 54, boy: 60, don: 5 },
  lavYagmuru: { x: 465, y: 80, r: 54, boy: 40, don: 5 },
};
const PARCA_KAYNAGI: Partial<Record<BossSaldirisi, string>> = { lavYagmuru: '4_gunes/1_kor_akrep' };
const MERMI: Partial<Record<BossSaldirisi, { yol: string; en: number }>> = {
  yaylim: { yol: 'efektler/mermi/dusman.png', en: 40 },
  asit: { yol: 'efektler/mermi/asit.png', en: 66 },
  buzNefesi: { yol: 'efektler/buz.png', en: 40 },
  alevNefesi: { yol: 'efektler/ates.png', en: 50 },
};
/** Vuruşta gemide görünen görsel. */
const VURUS: Partial<Record<BossSaldirisi, { yol: string; en: number }>> = {
  buzNefesi: { yol: 'efektler/buz.png', en: 70 },
  asit: { yol: 'efektler/zehir.png', en: 80 },
  zehirBulutu: { yol: 'efektler/zehir.png', en: 110 },
  isirik: { yol: 'efektler/kritik.png', en: 110 },
  yumruk: { yol: 'efektler/kritik.png', en: 120 },
};

interface Resimler {
  gorsel: string;
  sol: number;
  ana: HTMLCanvasElement;
  beyaz: HTMLCanvasElement;
  kirmizi: HTMLCanvasElement;
  zirh: Partial<Record<keyof typeof ZIRH_RENGI, HTMLCanvasElement>>;
  bar: Bar;
  vurus: Partial<Record<BossSaldirisi, HTMLCanvasElement>>;
  atilan: Partial<Record<BossSaldirisi, HTMLCanvasElement>>;
}
interface Atis {
  ad: BossSaldirisi;
  sira: number;
  bas: number;
  sure: number;
  yer: number | null;
}

/** 15 bossun görüntüsü: gövde, 3 katlı can barı, uyarılar ve özel saldırılar. Kural bilmez. */
export class BossCizimi {
  private r: Resimler | null = null;
  private istenen = '';
  private iz = { can: 1, hayalet: 1, bekle: 0, bar: veri.bar };
  private kirilma = -Infinity;
  private atilma = { bas: -Infinity, yol: 0 };
  private girisAni = -Infinity;
  private atislar: Atis[] = [];
  private kesikler: { bas: number; yer: number; ters: boolean; renk: string }[] = [];
  /** Çekilen gemilerin bossa doğru kayması, 0-1 yumuşak. */
  cekim = 0;

  constructor(private readonly olcek: number, private readonly t: Cevir) {}

  /** O bölümün bossunu yükler. Bellekte tek boss durur. */
  hazirla(bolum: Bolum): void {
    const kunye = bossKunyesi(bolum);
    if (this.istenen === kunye.gorsel) return;
    this.istenen = kunye.gorsel;
    void this.yukle(kunye, bolum).then((r) => {
      if (this.istenen === r.gorsel) this.r = r;
    });
  }

  private async yukle(kunye: BossKunyesi, { sektor, zorluk }: Bolum): Promise<Resimler> {
    const { olcek } = this;
    const kaynak = await gorselYukle(`bosslar/${kunye.gorsel}.png`);
    const boy = ALAN * veri.boyOrani[zorluk - 1]! - 2;
    const ana = disCizgi(boyutlandir(kaynak, ((boy * kaynak.width) / kaynak.height) * olcek), olcek, '#a9b8d8');
    const adlar = [kunye.ozel, kunye.ikinci].flatMap((o) => (o ? [o] : []));
    const sol = ayar.genislik - KENAR - ana.width / olcek;
    const barEni = Math.max(EN_KISA_BAR, Math.min(BAR_ENI, sol - 8 - SAYI_YERI - BAR_SOLU));
    const klasor = sektorler[sektor - 1]!.dusmanKlasoru.split('/')[1];
    const zirh: Resimler['zirh'] = {};
    const vurus: Resimler['vurus'] = {};
    const atilan: Resimler['atilan'] = {};
    for (const { ad, tur } of adlar) {
      if (tur === 'kalkan' || tur === 'buzZirhi' || tur === 'zirh') zirh[tur] = kenarCizgisi(ana, 3 * olcek, ZIRH_RENGI[tur]);
      const v = VURUS[ad];
      if (v) vurus[ad] = boyutlandir(await gorselYukle(v.yol), v.en * olcek);
      const m = MERMI[ad];
      if (m) atilan[ad] = boyutlandir(await gorselYukle(m.yol), m.en * olcek, true);
      const p = PARCA[ad];
      if (p) {
        const g = PARCA_KAYNAGI[ad] ? await gorselYukle(`bosslar/${PARCA_KAYNAGI[ad]}.png`) : kaynak;
        const [tuval, c] = tuvalAc(p.boy * olcek, p.boy * olcek);
        c.beginPath();
        c.arc(tuval.width / 2, tuval.width / 2, tuval.width / 2, 0, Math.PI * 2);
        c.clip();
        c.drawImage(g, p.x - p.r, p.y - p.r, 2 * p.r, 2 * p.r, 0, 0, tuval.width, tuval.width);
        atilan[ad] = tuval;
      }
    }
    const bar = await Bar.yukle(`cerceve_boss_${klasor}` as BarCercevesi, [Object.values(BAR).map((b) => b.dolgu)], barEni * olcek);
    return { gorsel: kunye.gorsel, sol, ana, beyaz: siluet(ana, '#ffffff'), kirmizi: siluet(ana, '#ff2a1a'), zirh, bar, vurus, atilan };
  }

  /** Yeni boss sahneye girince. */
  gir(saniye: number): void {
    this.iz = { can: 1, hayalet: 1, bekle: 0, bar: veri.bar };
    this.girisAni = saniye;
    this.kirilma = this.atilma.bas = -Infinity;
    this.atislar = [];
    this.kesikler = [];
  }
  barKirildi(saniye: number): void {
    this.kirilma = saniye;
  }
  atis(ad: BossSaldirisi, sira: number, sure: number, yer: number | null, saniye: number): void {
    this.atislar.push({ ad, sira, bas: saniye, sure, yer });
  }
  /** Vuruşun görseli döner, yoksa null. */
  darbe(ad: BossSaldirisi, sira: number, yer: number | null, saniye: number): HTMLCanvasElement | null {
    if (ATILMA[ad]) this.atilma = { bas: saniye - 0.12, yol: ATILMA[ad] };
    if (ad === 'pence' || ad === 'tirpan') this.kesikler.push({ bas: saniye, yer: yer ?? 0, ters: sira % 2 === 1, renk: ad === 'pence' ? '#b6ff3d' : '#d9b8ff' });
    return this.r?.vurus[ad] ?? null;
  }

  get hazir(): boolean {
    return this.r !== null && this.r.gorsel === this.istenen;
  }
  get boyut(): Nokta {
    return this.r ? { x: this.r.ana.width, y: this.r.ana.height } : { x: 0, y: 0 };
  }

  /** Bossun vurulduğu ve ateş ettiği yer: gövdesinin ön tarafı. `giris` 0-1. */
  yer(saniye: number, giris: number): Nokta {
    const { r, olcek } = this;
    if (!r) return { x: 700 * olcek, y: (ALAN / 2) * olcek };
    const kalan = (1 - giris) ** 1.6;
    const p = (saniye - this.atilma.bas) / 0.5;
    const atil = p > 0 && p < 1 ? Math.sin(p * Math.PI) * this.atilma.yol * olcek : 0;
    const bosluk = (ALAN - r.ana.height / olcek) / 2;
    return {
      x: r.sol * olcek + r.ana.width * ON + kalan * (r.ana.width + 20 * olcek) - atil,
      y: (ALAN / 2) * olcek + salinim(saniye, Math.min(3, bosluk) * olcek, 3.6, 0),
    };
  }

  ciz(c: C, yer: Nokta, g: Goruntu, parlama: number, saniye: number): void {
    const { r, olcek } = this;
    if (!r || !g.boss) return;
    const sol = Math.round(yer.x - r.ana.width * ON);
    const ust = Math.round(yer.y - r.ana.height / 2);
    c.drawImage(r.ana, sol, ust);
    const kaplama = (resim: HTMLCanvasElement, alfa: number, tas = 0) => {
      if (alfa <= 0) return;
      c.globalAlpha = Math.min(1, alfa);
      c.drawImage(resim, sol - tas, ust - tas);
      c.globalAlpha = 1;
    };
    if (g.boss.ofkeli) kaplama(r.kirmizi, 0.09 + 0.06 * Math.sin(saniye * 5));
    const d = g.bossDurumlari;
    const nabiz = 0.7 + 0.3 * Math.sin(saniye * 6);
    if (d.includes('hurdaZirhi')) kaplama((r.zirh.kalkan ?? r.zirh.zirh)!, nabiz, 3 * olcek);
    if (d.includes('buzZirhi') && r.zirh.buzZirhi) kaplama(r.zirh.buzZirhi, nabiz, 3 * olcek);
    kaplama(r.beyaz, Math.max(parlama * 0.14, 0.9 * (1 - (saniye - this.kirilma) / KIRILMA)));
  }

  /** Bossun ağzında toplanan güç ve hedefin üstünde daralan halka. */
  uyariCiz(c: C, agiz: Nokta, g: Goruntu, gemiYeri: GemiYeri, hedefler: readonly number[], saniye: number): void {
    const o = this.olcek;
    for (const { ad, kalan } of g.boss?.uyarilar ?? []) {
      const p = 1 - Math.min(1, kalan / 2);
      const isik = c.createRadialGradient(agiz.x, agiz.y, 0, agiz.x, agiz.y, (14 + 34 * p) * o);
      isik.addColorStop(0, '#fff4d0');
      isik.addColorStop(0.3, '#ff5a3acc');
      isik.addColorStop(1, '#ff2a1a00');
      c.globalAlpha = 0.35 + 0.65 * p;
      c.fillStyle = isik;
      c.fillRect(agiz.x - 50 * o, agiz.y - 50 * o, 100 * o, 100 * o);
      const herkes = ad === 'buyukPatlama' || ad === 'lavYagmuru' || ad === 'zehirBulutu' || ad === 'karaDelik';
      for (const kimlik of herkes ? hedefler : hedefler.slice(0, 1)) {
        const yer = gemiYeri(kimlik);
        if (!yer) continue;
        const kat = kimlik === 0 ? 1 : 0.6;
        c.globalAlpha = 0.55 + 0.45 * Math.sin(saniye * 14);
        c.strokeStyle = '#ff4338';
        c.lineWidth = 2.2 * o;
        c.beginPath();
        c.ellipse(yer.x, yer.y, (100 - 34 * p) * o * kat, (62 - 24 * p) * o * kat, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  /** Havadaki parçalar, ışınlar, nefesler ve kesikler. */
  saldiriCiz(c: C, agiz: Nokta, g: Goruntu, gemiYeri: GemiYeri, hedefler: readonly number[], saniye: number, dt: number): void {
    const o = this.olcek;
    const suren = g.boss?.surenler ?? [];
    const cekiyor = g.boss?.uyarilar.find((u) => u.ad === 'isirik' || u.ad === 'karaDelik');
    this.cekim += ((cekiyor ? 1 - (cekiyor.kalan / 2) * 0.5 : suren.includes('isirik') ? 1 : 0) - this.cekim) * Math.min(1, dt * (cekiyor ? 2.4 : 5));
    this.atislar = this.atislar.filter((a) => saniye - a.bas < a.sure);
    for (const a of this.atislar) {
      const p = (saniye - a.bas) / a.sure;
      const resim = this.r?.atilan[a.ad];
      if (!resim) continue;
      for (const kimlik of a.yer === null ? hedefler : [a.yer]) {
        const son = gemiYeri(kimlik);
        if (!son) continue;
        const yagmur = a.ad === 'lavYagmuru';
        const bas = yagmur ? { x: son.x + 150 * o, y: -40 * o } : { x: agiz.x, y: agiz.y + (a.ad === 'yaylim' ? ((a.sira % 3) - 1) * 46 : a.ad === 'gunes' ? -50 : 0) * o };
        const kavis = a.ad === 'testere' ? (a.sira ? 44 : -44) : a.ad === 'asit' || a.ad === 'gunes' ? -40 : 0;
        const x = bas.x + (son.x - bas.x) * p;
        const y = bas.y + (son.y - bas.y) * p + Math.sin(p * Math.PI) * kavis * o;
        c.save();
        c.translate(x, y);
        c.rotate((PARCA[a.ad]?.don ?? 0) * (saniye - a.bas));
        c.drawImage(resim, -resim.width / 2, -resim.height / 2);
        c.restore();
      }
    }
    const gemi = gemiYeri(0);
    if (gemi && suren.includes('lazer')) this.isin(c, agiz, gemi, saniye);
    for (const ad of ['buzNefesi', 'alevNefesi'] as const) if (gemi && suren.includes(ad)) this.nefes(c, ad, agiz, gemi, saniye);
    if (suren.includes('zehirBulutu')) this.bulut(c, gemiYeri, hedefler, saniye);
    this.kesikler = this.kesikler.filter((k) => saniye - k.bas < 0.32);
    for (const k of this.kesikler) {
      const yer = gemiYeri(k.yer);
      if (yer) this.kesik(c, yer, (saniye - k.bas) / 0.32, k.ters, k.renk);
    }
  }

  private isin(c: C, bas: Nokta, son: Nokta, saniye: number): void {
    const o = this.olcek;
    c.save();
    c.lineCap = 'round';
    for (const [kalin, renk] of [[17, '#a24bff44'], [8, '#b975ff'], [3, '#ffffff']] as const) {
      c.strokeStyle = renk;
      c.lineWidth = kalin * o * (0.85 + 0.15 * Math.sin(saniye * 44));
      c.beginPath();
      c.moveTo(bas.x, bas.y);
      c.lineTo(son.x, son.y);
      c.stroke();
    }
    c.restore();
  }

  /** Ağızdan gemiye genişleyerek akan parçacıklar. */
  private nefes(c: C, ad: BossSaldirisi, bas: Nokta, son: Nokta, saniye: number): void {
    const resim = this.r?.atilan[ad];
    if (!resim) return;
    for (let i = 0; i < 11; i++) {
      const p = (saniye * 1.9 + i / 11) % 1;
      const kat = 0.6 + p * 1.1;
      const y = bas.y + (son.y - bas.y) * p + Math.sin(i * 2.4) * 26 * p * this.olcek;
      c.globalAlpha = Math.min(1, p * 6, (1 - p) * 4) * 0.85;
      c.drawImage(resim, bas.x + (son.x - bas.x) * p - (resim.width * kat) / 2, y - (resim.height * kat) / 2, resim.width * kat, resim.height * kat);
    }
    c.globalAlpha = 1;
  }

  private bulut(c: C, gemiYeri: GemiYeri, hedefler: readonly number[], saniye: number): void {
    const resim = this.r?.vurus.zehirBulutu;
    if (!resim) return;
    for (const kimlik of hedefler) {
      const yer = gemiYeri(kimlik);
      if (!yer) continue;
      for (let i = 0; i < 2; i++) {
        c.globalAlpha = 0.4 + 0.12 * Math.sin(saniye * 3 + i * 2);
        c.drawImage(resim, yer.x - resim.width / 2 + Math.sin(saniye * 1.3 + i * 3 + kimlik) * 20 * this.olcek, yer.y - resim.height / 2 + Math.cos(saniye * 1.7 + i * 2) * 8 * this.olcek);
      }
    }
    c.globalAlpha = 1;
  }

  /** Pençe ve tırpanın bıraktığı parlak yay. */
  private kesik(c: C, yer: Nokta, p: number, ters: boolean, renk: string): void {
    const o = this.olcek;
    c.save();
    c.translate(yer.x + 30 * o, yer.y);
    if (ters) c.scale(1, -1);
    c.lineCap = 'round';
    c.globalAlpha = 1 - p;
    for (const [kalin, r] of [[9, `${renk}66`], [3, '#ffffff']] as const) {
      for (const dx of [0, 14, 28]) {
        c.strokeStyle = r;
        c.lineWidth = kalin * o * (1 - p * 0.6);
        c.beginPath();
        c.arc((dx - 20) * o, 0, 62 * o, -1.2 + Math.PI, -1.2 + Math.PI + 2.4 * Math.min(1, p * 2.5));
        c.stroke();
      }
    }
    c.restore();
  }

  /** Üstte çerçeveli bar, altında ad, sağında kalan bar sayısı. Bar bossun solunda biter. */
  bariCiz(c: C, g: Goruntu, ad: string, yaz: Yaz, saniye: number, dt: number, ikonlar: readonly HTMLCanvasElement[]): void {
    const { r, iz, olcek: o } = this;
    const boss = g.dusmanlar.find((d) => d.tip === 'boss');
    if (!r || !g.boss || !boss) return;
    const { bar } = g.boss;
    if (iz.bar !== bar) Object.assign(iz, { bar, can: 1, hayalet: 1, bekle: 0 });
    const barCani = boss.enCokCan / veri.bar;
    const oran = Math.max(0, Math.min(1, (boss.can - (bar - 1) * barCani) / barCani)) * Math.min(1, boss.giris * 1.4);
    if (oran > iz.can + 0.001) iz.can = iz.hayalet = oran;
    if (oran < iz.can - 0.0005 && iz.hayalet - iz.can < 0.004) iz.bekle = IZ_BEKLEME;
    iz.can = oran;
    if ((iz.bekle -= dt) <= 0) iz.hayalet = Math.max(iz.can, iz.hayalet - dt * Math.max(0.12, (iz.hayalet - iz.can) * 4));

    const sag = Math.min((ayar.genislik / 2) * o + r.bar.en / 2, r.sol * o - (8 + SAYI_YERI) * o);
    const x = sag - r.bar.en;
    const y = 2 * o;
    const { dolgu, yazi } = BAR[bar]!;
    r.bar.ciz(c, x, y, [{ oran: iz.can, iz: iz.hayalet, renk: dolgu, arka: BAR[bar - 1]?.dolgu ?? null, izRengi: '#fff0c8' }]);
    const gecen = saniye - this.kirilma;
    const p = gecen / KIRILMA;
    if (p < 1) r.bar.parlat(c, x, y, 0.95 * (1 - p));
    yaz(ad.toLocaleUpperCase(document.documentElement.lang || 'tr'), x + r.bar.en / 2, r.bar.boy + 10 * o, 12, '#fff3e6');
    yaz(`×${bar}`, sag + 20 * o, y + r.bar.boy * 0.62, 19 * (p < 1 ? 1 + 0.9 * Math.sin(Math.max(0, p) * Math.PI) : 1), yazi);
    ikonlar.forEach((ikon, i) => c.drawImage(ikon, x + i * 18 * o, r.bar.boy + 2 * o));
    const [uyari] = g.boss.uyarilar;
    if (uyari) {
      c.globalAlpha = 0.65 + 0.35 * Math.sin(saniye * 14);
      yaz(`${this.t(`bossSaldirisi.${uyari.ad}` as Anahtar)}!`, x + r.bar.en / 2, r.bar.boy + 27 * o, 14, '#ff7a4d');
      c.globalAlpha = 1;
    }
    const giris = saniye - this.girisAni;
    if (giris < veri.uyariYazisi) {
      const solma = Math.min(1, giris * 6, (veri.uyariYazisi - giris) * 5);
      const [ox, oy] = [(r.sol / 2 + 40) * o, 96 * o];
      c.globalAlpha = solma * 0.55;
      c.fillStyle = '#b3120c';
      c.fillRect(0, oy - 24 * o, ayar.genislik * o, 48 * o);
      c.globalAlpha = solma * (0.75 + 0.25 * Math.sin(giris * 20));
      yaz(this.t('serit.uyari'), ox, oy, 34, '#ffe1a8');
      c.globalAlpha = 1;
    }
  }
}
