import type { Anahtar, Cevir } from '../dil';
import type { Bolum } from '../mantik/bolum';
import { bossKunyesi, type BossKunyesi, type BossOlayi } from '../mantik/bossSavasi';
import { ALAN, BossSkilleri, ofkeKenari, type BossKati } from './bossSkilleri';
import {
  bossHareketi, cikisHareketi, EVRE, GERILME, ATILMA, hazirlikHareketi, Itilme, kukreme, KUKREME, OLUM_TITREMESI, PARCACIK, suzulme,
} from '../mantik/bossHareketi';
import { BossGovdesi } from './bossGovdesi';
import { bossParcaciklari } from './bossParcaciklari';
import { salinim } from '../mantik/hareket';
import type { Goruntu } from '../mantik/oyun';
import veri from '../veri/bosslar.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { Bar, type BarCercevesi, type Dolgu } from './barlar';
import { boyutlandir, disCizgi, gorselYukle, siluet } from './gorseller';
import type { Yaz } from './oyuncuPaneli';
import type { Nokta } from './skillEfektleri';

type C = CanvasRenderingContext2D;

/** Kalan barın sayısına göre renk. */
const BAR: Record<number, { dolgu: Dolgu; yazi: string }> = {
  3: { dolgu: 'mor', yazi: '#b79bff' },
  2: { dolgu: 'turuncu', yazi: '#ffa64d' },
  1: { dolgu: 'kirmizi', yazi: '#ff5c4d' },
};
const BAR_ENI = 262; // Şeridin tam ortasında durur. Boss, barın ve ×3 yazısının sağında kalır (`enCokEn`).
const KENAR = 4;
const ON = 0.19; // Ağzın ve vuruş yerinin gövdedeki yatay yeri
const IZ_BEKLEME = 0.25;
const KIRILMA = 0.45;
/** Skil hazırlanırken bossun dolduğu ışık, sektör sırasıyla. */
const HAZIRLIK_RENGI = ['#ff7a2a', '#a8ecff', '#d2e04a', '#ffb52e', '#a878ff'];
/** NORMAL, ÖZEL ve RAGE yazılarının rengi. */
export const KADEME_RENGI = ['#ffffff', '#ffab2e', '#ff4534'] as const;
const ASAMA_YAZISI = 1.4; // "ÖZEL FAZ" ve "RAGE!" ekranda kaldığı süre

type Renk = readonly [number, number, number];
const renkAc = (r: string): Renk => [1, 3, 5].map((i) => parseInt(r.slice(i, i + 2), 16)) as unknown as Renk;
const BEYAZ: Renk = [255, 255, 255];
const KIRMIZI: Renk = [255, 42, 26];
const OLUM_SOLMASI = 0.35; // İlk patlamalar büyürken gövde altlarında kaybolur
const EN_COK_GERI = 10; // Kuyruğu şeridin sağ kenarında kesilmesin
const ATILMA_YOLU = 0.09; // Saldırırken öne atılma, bossun genişliğine göre

interface Resimler {
  gorsel: string;
  sol: number;
  ana: HTMLCanvasElement;
  beyaz: HTMLCanvasElement;
  kirmizi: HTMLCanvasElement;
  hazirlik: HTMLCanvasElement;
  bar: Bar;
  skiller: BossSkilleri;
  /** Hareketi açılmış bosslarda. */
  govde: BossGovdesi | null;
  hazirlikRengi: Renk;
}
/** 15 bossun görüntüsü: gövde, 3 katlı can barı, aşama yazıları ve skiller. Kural bilmez. */
export class BossCizimi {
  private r: Resimler | null = null;
  private istenen = '';
  private iz = { can: 1, hayalet: 1, bekle: 0, bar: veri.bar };
  private kirilma = -Infinity;
  private girisAni = -Infinity;
  // Hareket: faz sürekli ilerler, hız değişince (RAGE) sıçramaz
  private faz = 0;
  private evre = { hiz: 1, siddet: 1, parcacik: 1 };
  private itilme = new Itilme();
  private cikis = { an: -Infinity, ilk: 1 };
  private atilma = 0;
  private skilGelisi = { kalan: Infinity, an: 0 };
  private bar = veri.bar;
  private olum = { an: -Infinity, yer: { x: 0, y: 0 } };
  /** Çekilen gemilerin bossa doğru kayması, 0-1 yumuşak. */
  cekim = 0;

  private readonly kenar: HTMLCanvasElement;

  constructor(private readonly olcek: number, private readonly t: Cevir) {
    this.kenar = ofkeKenari(olcek);
  }

  /** O zorluğun bossunu ve skillerini önceden yükler, savaşta takılma olmaz. Bellekte tek boss durur. */
  hazirla(bolum: Bolum): void {
    const kunye = bossKunyesi(bolum);
    if (this.istenen === kunye.gorsel) return;
    this.istenen = kunye.gorsel;
    void this.yukle(kunye, bolum).then((r) => {
      if (this.istenen !== r.gorsel) return r.govde?.sil();
      this.r?.govde?.sil();
      this.r = r;
    });
  }

  private async yukle(kunye: BossKunyesi, { sektor, zorluk }: Bolum): Promise<Resimler> {
    const { olcek } = this;
    const kaynak = await gorselYukle(`bosslar/${kunye.gorsel}.png`);
    const oran = kaynak.width / kaynak.height;
    const boy = Math.min(ALAN * veri.boyOrani[zorluk - 1]!, veri.enCokEn[zorluk - 1]! / oran) - 2;
    const ana = disCizgi(boyutlandir(kaynak, boy * oran * olcek), olcek, '#a9b8d8');
    const sol = ayar.genislik - KENAR - ana.width / olcek;
    const klasor = sektorler[sektor - 1]!.dusmanKlasoru.split('/')[1];
    const hareket = bossHareketi(kunye.gorsel);
    const [bar, skiller, isik] = await Promise.all([
      Bar.yukle(`cerceve_boss_${klasor}` as BarCercevesi, [Object.values(BAR).map((b) => b.dolgu)], BAR_ENI * olcek),
      BossSkilleri.yukle(kunye.skiller, olcek),
      hareket && gorselYukle(`bosslar/${kunye.gorsel}_isik.png`),
    ]);
    return { gorsel: kunye.gorsel, sol, ana, beyaz: siluet(ana, '#ffffff'), kirmizi: siluet(ana, '#ff2a1a'), hazirlik: siluet(ana, HAZIRLIK_RENGI[sektor - 1]!), bar, skiller, govde: hareket && new BossGovdesi(ana, isik!, hareket), hazirlikRengi: renkAc(HAZIRLIK_RENGI[sektor - 1]!) };
  }

  /** Yeni boss sahneye girince. */
  gir(saniye: number): void {
    this.iz = { can: 1, hayalet: 1, bekle: 0, bar: veri.bar };
    this.girisAni = saniye;
    this.kirilma = -Infinity;
    this.r?.skiller.temizle();
    this.evre = { hiz: 1, siddet: 1, parcacik: 1 };
    this.itilme = new Itilme();
    this.cikis = { an: -Infinity, ilk: 1 };
    this.skilGelisi = { kalan: Infinity, an: 0 };
    this.atilma = 0;
    this.bar = veri.bar;
    this.olum.an = -Infinity;
  }
  /** Savaş adımının görüntüsü gelince. Boss yoksa bellekteki döngü silinir, varsa hazırlanan skilin çıkışına ne kadar kaldı. */
  al(g: Goruntu, saniye: number): void {
    if (!g.boss && this.olum.an === -Infinity) this.r?.govde?.sil();
    const skil = g.boss?.skil;
    const hiz = g.boss?.ofkeli ? veri.ofkeHizi : 1;
    this.skilGelisi = { kalan: skil && skil.hazirlik < 1 ? ((1 - skil.hazirlik) * veri.kademeler[skil.kademe]!.uyari) / hiz : Infinity, an: saniye };
  }
  vuruldu(kritik: boolean): void {
    this.itilme.vur(kritik);
  }
  /** Can bitince. Patlamalardan önce geçecek süreyi verir, hareketsiz bossta 0. */
  oldu(yer: Nokta, saniye: number, azalt: boolean): number {
    if (!this.r?.govde || azalt) return 0;
    this.olum = { an: saniye, yer: { ...yer } };
    return OLUM_TITREMESI;
  }
  barKirildi(saniye: number): void {
    this.kirilma = saniye;
  }
  atis(olay: Extract<BossOlayi, { tur: 'bossAtisi' }>, saniye: number): void {
    this.cikis = { an: saniye, ilk: this.atilma };
    this.r?.skiller.atis(olay, saniye);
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
    const bosluk = (ALAN - r.ana.height / olcek) / 2;
    return {
      x: r.sol * olcek + r.ana.width * ON + kalan * (r.ana.width + 20 * olcek),
      y: (ALAN / 2) * olcek + (r.govde
        ? Math.max(-bosluk * olcek, Math.min(bosluk * olcek, suzulme(this.faz, r.govde.hareket.agir).y * r.ana.width))
        : salinim(saniye, Math.min(3, bosluk) * olcek, 3.6, 0)),
    };
  }

  ciz(c: C, yer: Nokta, g: Goruntu, parlama: number, saniye: number, dt: number, azalt: boolean): void {
    const { r } = this;
    if (!r || !g.boss) return;
    if (r.govde) {
      this.hareketliCiz(c, r.govde, yer, g, parlama, saniye, dt, azalt);
      return r.skiller.kapilariCiz(c, saniye);
    }
    const sol = Math.round(yer.x - r.ana.width * ON);
    const ust = Math.round(yer.y - r.ana.height / 2);
    c.drawImage(r.ana, sol, ust);
    const kaplama = (resim: HTMLCanvasElement, alfa: number) => {
      if (alfa <= 0) return;
      c.globalAlpha = Math.min(1, alfa);
      c.drawImage(resim, sol, ust);
      c.globalAlpha = 1;
    };
    if (g.boss.ofkeli) kaplama(r.kirmizi, 0.09 + 0.06 * Math.sin(saniye * 5));
    const { skil } = g.boss;
    if (skil && skil.hazirlik < 1) kaplama(r.hazirlik, (0.12 + 0.5 * skil.hazirlik) * (0.85 + 0.15 * Math.sin(saniye * 22)));
    kaplama(r.beyaz, Math.max(parlama * 0.14, 0.9 * (1 - (saniye - this.kirilma) / KIRILMA)));
    r.skiller.kapilariCiz(c, saniye);
  }

  /** Ölürken titreyen gövde. Süresi dolunca bellekteki döngü de silinir. */
  sonunuCiz(c: C, saniye: number, dt: number): void {
    const { r, olum } = this;
    if (olum.an === -Infinity || !r?.govde) return;
    const kalan = OLUM_TITREMESI + OLUM_SOLMASI - (saniye - olum.an);
    if (kalan > 0) {
      c.globalAlpha = Math.min(1, kalan / OLUM_SOLMASI);
      this.hareketliCiz(c, r.govde, olum.yer, null, 0, saniye, dt, false);
      c.globalAlpha = 1;
      return;
    }
    olum.an = -Infinity;
    r.govde.sil();
  }

  /** Bekleme hareketi ve tepkiler. Vuruş yeri `yer` değişmez, yalnızca çizim kayar. `g` yoksa boss ölüyordur. */
  private hareketliCiz(c: C, govde: BossGovdesi, yer: Nokta, g: Goruntu | null, parlama: number, saniye: number, dt: number, azalt: boolean): void {
    const r = this.r!;
    if (g) govde.hazirla(azalt);
    const { evre, olcek: o } = this;
    const boss = g?.boss;
    if (boss) this.bar = boss.bar;
    const kademe = veri.bar - this.bar;
    const hedef = EVRE[kademe]!;
    const yaklas = Math.min(1, dt * 2.5);
    for (const ad of ['hiz', 'siddet', 'parcacik'] as const) evre[ad] += (hedef[ad] - evre[ad]) * yaklas;
    this.faz += dt * evre.hiz;
    this.itilme.yurut(dt);

    const { width: en, height: boy } = r.ana;
    const gecenCikis = saniye - this.cikis.an;
    const kalan = this.skilGelisi.kalan - Math.min(0.12, saniye - this.skilGelisi.an);
    // Hazırlık kesilirse (EMP, faz geçişi) gövde yumuşakça yerine döner
    const yeni = !boss ? 0 : kalan < GERILME + ATILMA ? hazirlikHareketi(Math.max(0, kalan)) : cikisHareketi(gecenCikis, this.cikis.ilk);
    this.atilma = gecenCikis < 1 || kalan < GERILME + ATILMA ? yeni : this.atilma * Math.exp(-dt * 12);
    const gecenKirilma = saniye - this.kirilma;
    const kukre = boss ? kukreme(gecenKirilma) : 0;
    const olum = boss ? 0 : Math.min(1, (saniye - this.olum.an) / OLUM_TITREMESI);
    const titreme = (kukre * 2.6 + (boss ? 0 : 1.5 + 2.5 * olum)) * o;

    const boyalar: { renk: Renk; alfa: number }[] = [];
    if (boss?.ofkeli) boyalar.push({ renk: KIRMIZI, alfa: 0.09 + 0.06 * Math.sin(saniye * 5) });
    const skil = boss?.skil;
    if (skil && skil.hazirlik < 1) boyalar.push({ renk: r.hazirlikRengi, alfa: (0.12 + 0.5 * skil.hazirlik) * (0.85 + 0.15 * Math.sin(saniye * 22)) * 0.7 });
    const beyaz = Math.max(azalt ? parlama * 0.14 : this.itilme.beyaz * 0.3, 0.9 * (1 - gecenKirilma / KIRILMA), olum * 0.45);
    if (beyaz > 0) boyalar.push({ renk: BEYAZ, alfa: beyaz });

    const kare = govde.kare({
      faz: this.faz,
      siddet: azalt ? 0 : evre.siddet,
      acilma: azalt ? 0 : Math.max(kukre, this.atilma),
      isik: 0.25 * Math.max(0, this.atilma) + 0.35 * kukre,
      hale: kademe > 0 ? { renk: renkAc(KADEME_RENGI[kademe]!), alfa: ((kademe === 2 ? 1 : 0.75) + 0.15 * Math.sin(saniye * 3)) * Math.min(1, gecenKirilma * 3) } : null,
      boyalar,
    });
    const s = suzulme(this.faz, govde.hareket.agir);
    const x = yer.x - en * ON + en / 2 + (azalt ? 0 : Math.min(EN_COK_GERI * o, s.x * en - this.atilma * ATILMA_YOLU * en + this.itilme.kayma * o) + Math.sin(saniye * 67) * titreme);
    const y = yer.y + (azalt ? 0 : Math.cos(saniye * 59) * titreme * 0.7);
    const parcaciklar = (onde: boolean) => {
      if (!azalt) bossParcaciklari(c, govde.hareket.parcacik, { x, y, en, boy }, this.faz, PARCACIK * evre.parcacik, onde);
    };
    parcaciklar(false);
    c.save();
    c.translate(x, y);
    if (!azalt) c.rotate(s.aci);
    const kat = azalt ? 1 : 1 + 0.07 * kukre;
    c.scale(kat, kat);
    c.drawImage(kare, -en / 2 - govde.pay, -boy / 2 - govde.pay);
    c.restore();
    parcaciklar(true);
    if (kademe > 0 && !azalt && gecenKirilma < KUKREME) this.halka(c, x, y, en, gecenKirilma / 0.75, KADEME_RENGI[kademe]!);
  }

  /** Faz geçişinde yayılan halka. */
  private halka(c: C, x: number, y: number, en: number, p: number, renk: string): void {
    if (p >= 1) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = renk;
    c.beginPath();
    c.arc(x, y, en * (0.08 + 0.62 * (1 - (1 - p) ** 2)), 0, Math.PI * 2);
    for (const [kalin, alfa] of [[9, 0.22], [2.2, 0.9]] as const) {
      c.globalAlpha = alfa * (1 - p) ** 0.8;
      c.lineWidth = kalin * this.olcek;
      c.stroke();
    }
    c.restore();
  }

  /** Skillerin görselleri ve RAGE'de kızaran kenarlar. `dip` bossun, `arka` gemilerin gerisinde kalır. */
  skilleriCiz(c: C, agiz: Nokta, g: Goruntu, gemi: (kimlik: number | null) => Nokta, saniye: number, dt: number, azalt: boolean, kat: BossKati): void {
    const { r } = this;
    if (!r || !g.boss) return;
    if (kat !== 'on') return r.skiller.ciz(c, agiz, gemi, r.ana.width, g, saniye, azalt, kat);
    const { skil, ofkeli } = g.boss;
    this.cekim += ((skil?.ceker ? (skil.hazirlik < 1 ? skil.hazirlik * 0.6 : 1) : 0) - this.cekim) * Math.min(1, dt * 4);
    if (ofkeli) {
      c.globalAlpha = Math.min(1, (saniye - this.kirilma) * 3) * ((azalt ? 0.35 : 0.6) + 0.1 * Math.sin(saniye * 3.2));
      c.drawImage(this.kenar, 0, 0);
      c.globalAlpha = 1;
    }
    r.skiller.ciz(c, agiz, gemi, r.ana.width, g, saniye, azalt, kat);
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

    const x = Math.round((ayar.genislik * o - r.bar.en) / 2);
    const sag = x + r.bar.en;
    const y = 2 * o;
    const { dolgu, yazi } = BAR[bar]!;
    r.bar.ciz(c, x, y, [{ oran: iz.can, iz: iz.hayalet, renk: dolgu, arka: BAR[bar - 1]?.dolgu ?? null, izRengi: '#fff0c8' }]);
    const gecen = saniye - this.kirilma;
    const p = gecen / KIRILMA;
    if (p < 1) r.bar.parlat(c, x, y, 0.95 * (1 - p));
    yaz(ad.toLocaleUpperCase(document.documentElement.lang || 'tr'), x + r.bar.en / 2, r.bar.boy + 10 * o, 12, '#fff3e6');
    yaz(`×${bar}`, sag + 20 * o, y + r.bar.boy * 0.62, 19 * (p < 1 ? 1 + 0.9 * Math.sin(Math.max(0, p) * Math.PI) : 1), yazi);
    ikonlar.forEach((ikon, i) => c.drawImage(ikon, x + i * 18 * o, r.bar.boy + 2 * o));
    const orta = (ayar.genislik / 2) * o;
    const { skil } = g.boss;
    if (skil) {
      const renk = KADEME_RENGI[skil.kademe];
      yaz(this.t(`bossSkilli.${skil.ad}` as Anahtar).toLocaleUpperCase(document.documentElement.lang || 'tr'), orta, r.bar.boy + 27 * o, 15, renk, 'center', 5);
      if (skil.hazirlik < 1) {
        const [en, ust] = [130 * o, r.bar.boy + 38 * o];
        c.fillStyle = '#050a18cc';
        c.fillRect(orta - en / 2 - o, ust - o, en + 2 * o, 5.5 * o);
        c.fillStyle = renk;
        c.fillRect(orta - en / 2, ust, en * skil.hazirlik, 3.5 * o);
      }
    }
    if (gecen < ASAMA_YAZISI) {
      const boy = (bar === 1 ? 38 : 32) * (1 + 0.35 * Math.max(0, 1 - gecen / 0.22));
      c.globalAlpha = Math.min(1, (ASAMA_YAZISI - gecen) * 4);
      yaz(this.t(bar === 1 ? 'serit.rage' : 'serit.ozelFaz'), orta, 112 * o, boy, KADEME_RENGI[bar === 1 ? 2 : 1], 'center', 7);
      c.globalAlpha = 1;
    }
    const giris = saniye - this.girisAni;
    if (giris < veri.uyariYazisi) {
      const solma = Math.min(1, giris * 6, (veri.uyariYazisi - giris) * 5);
      const [ox, oy] = [orta, 96 * o];
      c.globalAlpha = solma * 0.55;
      c.fillStyle = '#b3120c';
      c.fillRect(0, oy - 24 * o, ayar.genislik * o, 48 * o);
      c.globalAlpha = solma * (0.75 + 0.25 * Math.sin(giris * 20));
      yaz(this.t('serit.uyari'), ox, oy, 34, '#ffe1a8');
      c.globalAlpha = 1;
    }
  }
}
