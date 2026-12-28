import { bolumBul } from '../mantik/bolum';
import { salinim } from '../mantik/hareket';
import { DESTEKLER, type Destek } from '../mantik/destek';
import type { Goruntu } from '../mantik/oyun';
import { DESTEK_KIMLIGI, GUCLENDIRICI, OYUNCU, SIFACI, TANK, YAGMACI, type BossDurumu, type SektorEtkisi } from '../mantik/savas';
import { sayiYaz, sureYaz, yuzdeYaz, type Anahtar, type Cevir, type Dil } from '../dil';
import type { Kare } from '../pencere/kanallar';
import dusmanVerisi from '../veri/dusmanlar.json';
import savasVerisi from '../veri/savas.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { agac, type Aktif } from '../mantik/yetenek';
import { bossOdasiMi } from '../mantik/sesler';
import { SINIFLAR, type Sinif } from '../mantik/kayit';
import siniflar from '../veri/siniflar.json';
import type { Filo } from './filo';
import { boyutlandir, cerceveYolu, gorselYukle, parlat, renkCevir } from './gorseller';
import { Bar } from './barlar';
import { BolumGostergesi } from './bolumGostergesi';
import { OyuncuPaneli, type PanelParcasi, type Yaz } from './oyuncuPaneli';
import { RutbeGostergesi } from './rutbe';
import { BOSS_BARI, sektorSahnesiYukle, type SektorSahnesi } from './sektorSahnesi';

interface Nokta {
  x: number;
  y: number;
}
interface Efekt {
  resim: CanvasImageSource & { width: number; height: number };
  kare: number; // Yatay dizideki kare sayısı
  boy: number;
  x: number;
  y: number;
  gecen: number;
  sure: number;
}
interface Yazi {
  metin: string;
  renk: string;
  boy: number;
  x: number;
  y: number;
  gecen: number;
  sure: number;
}
/** Düşmanın yalnızca çizimi ilgilendiren hâli. */
interface DusmanIzi {
  yer: Nokta;
  parlama: number;
  tepme: number;
  can: number; // Yumuşak azalan can barı
  hayalet: number; // Az önce kaybedilen canın beyaz izi
}

const DURUM_IKONU: Record<BossDurumu | SektorEtkisi, string> = {
  ofke: 'ofke', hurdaZirhi: 'savunma_artis', buzZirhi: 'buz_zirhi', patlama: 'isaret', iyilesme: 'iyilesme',
  yavaslama: 'yavaslama', zehir: 'zehir', yanma: 'yanma', zayiflama: 'kirik_kalkan',
};
/** Mermisi olan yeteneklerin görseli ve genişliği. */
const YETENEK_MERMISI: Partial<Record<Aktif, [string, number]>> = {
  plazma_mizragi: ['efektler/mermi/lazer.png', 130],
  fuze_salvosu: ['efektler/mermi/fuze.png', 46],
  fuze_yagmuru: ['efektler/mermi/fuze.png', 40],
  agir_bomba: ['efektler/mermi/bomba.png', 62],
  sok_dalgasi: ['efektler/mermi/sok_dalgasi.png', 58],
};
const YAZI_SURESI = 0.8;
/** Alt sıradaki sandık, altın ve bölüm yazısının yüksekliği, şerit pikseli. */
const SAYAC_Y = 202;
const YAZI_X = 470; // Bizim gemilerle düşmanların arasındaki boşluk
const DESTEK_BARI = 42; // Destek gemisinin can barının eni
/** Beyaz iz canın arkasından yavaşça gelir. */
const izle = (iz: number, can: number, dt: number) => (iz <= can ? can : iz + (can - iz) * Math.min(1, dt * 2.5));
/** Yeteneklerin rengi: normal atış beyaz ve mavi, kritik sarı, yetenek pembedir. */
const YETENEK_RENGI = '#ff6bf2';
const YETENEKLER = SINIFLAR.flatMap((s) => agac(s).kademeler.flatMap((k) => k.aktif));
/** Süresince gemiyi balon içinde gösteren yetenekler. */
const BALONLU: ReadonlySet<Aktif> = new Set(['kacis', 'enerji_kalkani', 'ayna_zirh', 'son_siper']);
/** Güçlendirici'nin yolladığı güç: şifa mermisinin altın renklisi. */
const GUC_RENGI = '#ffc64a';
const BOZMA_SURESI = 2.6; // Mor dalganın yolu, saniye
const YANMA_RENGI = '#ff9a3d';

async function resimleriYukle(olcek: number) {
  const kucuk = async (yol: string, boy: number, ters = false) => boyutlandir(await gorselYukle(yol), boy * olcek, ters);
  const [ates, vurusMavi, vurusTuruncu, kritik, namlu, sifaMermisi, sifaIsigi, kalkan, altin, isilti, normalSandik, bossSandik, patlama] =
    await Promise.all([
      kucuk('efektler/ates.png', 54),
      kucuk('efektler/vurus_mavi.png', 34),
      kucuk('efektler/vurus_turuncu.png', 30),
      kucuk('efektler/kritik.png', 52),
      kucuk('efektler/namlu.png', 26),
      kucuk('efektler/mermi/sifa.png', 26),
      kucuk('efektler/sifa.png', 60),
      kucuk('efektler/kalkan.png', 92),
      kucuk('materyal/altin.png', 18),
      kucuk('efektler/guc.png', 110),
      kucuk('sandiklar/normal_kapali.png', 24),
      kucuk('sandiklar/boss_kapali.png', 24),
      gorselYukle('efektler/patlama_8kare.png'),
    ]);
  const durumlar = await Promise.all(Object.entries(DURUM_IKONU).map(async ([ad, dosya]) => [ad, await kucuk(`durum/${dosya}.png`, 16)] as const));
  const yetenekMermisi = await Promise.all(
    Object.entries(YETENEK_MERMISI).map(async ([id, [yol, en]]) => [id, parlat(await kucuk(yol, en), YETENEK_RENGI, 5 * olcek)] as const),
  );
  const mermi = Object.fromEntries(await Promise.all(SINIFLAR.map(async (s) => {
    const normal = await kucuk(siniflar[s].mermi.gorsel, siniflar[s].mermi.genislik);
    return [s, { normal, seri: parlat(normal, YETENEK_RENGI, 4 * olcek) }] as const;
  }))) as Record<Sinif, { normal: HTMLCanvasElement; seri: HTMLCanvasElement }>;
  const [dusmanBari, elitBari, minibossBari] = await Promise.all([
    Bar.yukle('cerceve_dusman', [['kirmizi']], 56 * olcek, 8 * olcek),
    Bar.yukle('cerceve_elit', [['turuncu']], 84 * olcek, 11 * olcek),
    Bar.yukle('cerceve_miniboss', [['turuncu']], BOSS_BARI * 0.88 * olcek),
  ]);
  return {
    bar: { dusman: dusmanBari, elit: elitBari, miniboss: minibossBari },
    yetenekMermisi: Object.fromEntries(yetenekMermisi) as Partial<Record<Aktif, HTMLCanvasElement>>,
    gucMermisi: renkCevir(sifaMermisi, 'hue-rotate(-62deg) saturate(2) brightness(1.35)'),
    bozmaDalgasi: renkCevir(await kucuk('efektler/mermi/sok_dalgasi.png', 62), 'hue-rotate(72deg) saturate(1.8)'),
    yagmaMermisi: await kucuk('efektler/mermi/agir_mermi.png', 26),
    mermi, ates, yetenekVurusu: parlat(kritik, YETENEK_RENGI, 8 * olcek), vurusMavi, vurusTuruncu, kritik, namlu, sifaMermisi, sifaIsigi, kalkan, altin, isilti, sandik: { normal: normalSandik, boss: bossSandik }, patlama,
    durum: Object.fromEntries(durumlar) as Record<BossDurumu | SektorEtkisi, HTMLCanvasElement>,
  };
}

/** Savaşı çizer. Kural bilmez: gelen görüntüyü ve olayları gösterir. */
export class SavasCizimi {
  private g: Goruntu | null = null;
  private sektor: SektorSahnesi | null = null;
  private yuklenen = 0;
  private gelisAni = 0;
  private izler = new Map<number, DusmanIzi>();
  private efektler: Efekt[] = [];
  private yazilar: Yazi[] = [];
  private readonly rutbe: RutbeGostergesi;
  private duyuru: { metin: string; bitis: number } | null = null;

  private constructor(
    private readonly r: Awaited<ReturnType<typeof resimleriYukle>>,
    private readonly filo: Filo,
    private readonly panel: OyuncuPaneli,
    private readonly bolum: BolumGostergesi,
    private readonly olcek: number,
    private readonly t: Cevir,
    private readonly dil: Dil,
  ) {
    this.rutbe = new RutbeGostergesi(olcek, t);
  }

  static async yukle(filo: Filo, olcek: number, t: Cevir, dil: Dil): Promise<SavasCizimi> {
    const [r, panel, bolum] = await Promise.all([resimleriYukle(olcek), OyuncuPaneli.yukle(olcek, YETENEKLER, t('serit.lvl')), BolumGostergesi.yukle(olcek, t)]);
    return new SavasCizimi(r, filo, panel, bolum, olcek, t, dil);
  }

  /** Yeni sektörün görselleri gelene kadar eskisi çizilir. */
  private sektoruHazirla(no: number): void {
    if (this.yuklenen === no) return;
    this.yuklenen = no;
    void sektorSahnesiYukle(no, this.olcek).then((s) => {
      if (this.yuklenen === no) this.sektor = s;
    });
  }

  /** İmlecin altındaki panel parçası, `x` ve `y` tuval pikselidir. */
  parca(x: number, y: number): PanelParcasi | null {
    return this.panel.parca(x, y);
  }
  get goruntu(): Goruntu | null {
    return this.g;
  }

  zeminCiz(c: CanvasRenderingContext2D, saniye: number): void {
    (this.bossOdasi ? this.sektor?.bossHaritasi : this.sektor?.harita)?.ciz(c, saniye);
  }

  get bossOdasi(): boolean {
    return this.g !== null && bossOdasiMi(this.g);
  }

  al({ goruntu, olaylar }: Kare, saniye: number): void {
    if (this.g?.savasNo !== goruntu.savasNo) {
      this.izler.clear();
      this.filo.sinif = goruntu.sinif;
      this.panel.yeniSavas();
      this.filo.gir(saniye);
    } else if (this.g.sonuc === 'suruyor' && goruntu.sonuc !== 'suruyor') this.filo.cik(saniye, goruntu.sonuc);
    this.g = goruntu;
    this.sektoruHazirla(bolumBul(goruntu.n).sektor);
    this.gelisAni = saniye;
    for (const d of goruntu.dusmanlar) {
      if (this.izler.has(d.id)) continue;
      this.izler.set(d.id, { yer: this.yuvaYeri(d.yuva), parlama: 0, tepme: 0, can: 1, hayalet: 1 });
      if (d.tip === 'dikenliAv') this.yaziEkle(this.t('serit.dikenliAv'), '#ffd34d', 13, { x: this.yuvaYeri(d.yuva).x, y: 40 * this.olcek }, 2);
    }
    for (const olay of olaylar) {
      if (olay.tur === 'altin') continue; // Sayaç görüntüden okunur
      if (olay.tur === 'patlama') {
        const yer = this.filo.ana.merkez(saniye);
        for (const x of [-90, 0, 100]) this.efektler.push({ resim: this.r.patlama, kare: 8, boy: 170 * this.olcek, x: yer.x + x * this.olcek, y: yer.y, gecen: 0, sure: 0.7 });
        continue;
      }
      if (olay.tur === 'sandik') {
        this.efektEkle(this.r.isilti, { x: (ayar.genislik - 90) * this.olcek, y: SAYAC_Y * this.olcek }, 0.9);
        this.yaziEkle(this.t('sandik.dustu'), '#ffd34d', 13, { x: (ayar.genislik - 100) * this.olcek, y: (SAYAC_Y - 32) * this.olcek }, 2);
        continue;
      }
      if (olay.tur === 'seviye') {
        const yer = this.filo.ana.merkez(saniye);
        this.efektEkle(this.r.isilti, yer, 0.9);
        this.yaziEkle(this.t('serit.seviyeAtladi', { seviye: olay.seviye }), '#ffd34d', 15, { x: yer.x, y: yer.y - 30 * this.olcek }, 1.6);
        continue;
      }
      if (olay.tur === 'turBitti') {
        this.duyuru = { metin: this.t('serit.turBitti'), bitis: saniye + 10 };
        continue;
      }
      if (olay.tur === 'kapaliKazanc') {
        const { sure, altin, tecrube } = olay.kazanc;
        const degerler = { sure: sureYaz(sure, this.t), altin: sayiYaz(altin, this.dil), tecrube: sayiYaz(tecrube, this.dil) };
        this.duyuru = { metin: this.t('serit.kapaliKazanc', degerler), bitis: saniye + 7 };
        continue;
      }
      const kimlik = ('hedef' in olay ? olay.hedef : 'kaynak' in olay ? olay.kaynak : undefined) ?? OYUNCU;
      const yer = this.gemiYeri(kimlik, saniye) ?? this.izler.get(kimlik)?.yer;
      if (!yer) continue;
      const iz = this.izler.get(kimlik);
      switch (olay.tur) {
        case 'atis':
          if (kimlik === OYUNCU) {
            this.filo.ana.tepme = 1;
            this.efektEkle(this.r.namlu, this.filo.ana.burun(saniye), 0.1);
          } else if (kimlik === YAGMACI) this.filo.gemiler.yagmaci.tepme = 1;
          else if (iz) iz.tepme = 1;
          break;
        case 'vurus': {
          const bizden = kimlik <= OYUNCU; // Destek kimlikleri eksidir
          const destek = this.destekBul(kimlik);
          if (kimlik === OYUNCU) this.filo.ana.parlama = 0.6;
          else if (destek) this.filo.gemiler[destek].parlama = 0.6;
          else if (iz) iz.parlama = 1;
          if (olay.yanma) {
            this.yaziEkle(String(Math.max(1, Math.round(olay.hasar))), YANMA_RENGI, 12, { x: yer.x + this.sapma(40), y: yer.y - 14 * this.olcek });
            break;
          }
          const sac = { x: yer.x + this.sapma(18), y: yer.y + this.sapma(10) };
          if (kimlik === TANK) this.efektEkle(this.r.kalkan, yer, 0.35);
          this.efektEkle(bizden ? this.r.vurusTuruncu : olay.yetenek ? this.r.yetenekVurusu : olay.kritik ? this.r.kritik : this.r.vurusMavi, sac, olay.yetenek ? 0.35 : 0.18);
          this.yaziEkle(
            String(Math.max(1, Math.round(olay.hasar))),
            bizden ? '#ff8a7a' : olay.yetenek ? YETENEK_RENGI : olay.kritik ? '#ffd34d' : '#ffffff',
            olay.yetenek ? 21 : olay.kritik ? 17 : 12,
            { x: yer.x + this.sapma(olay.yetenek ? 110 : 26), y: yer.y - (olay.yetenek ? 26 : 14) * this.olcek },
            olay.yetenek ? 1.1 : YAZI_SURESI,
          );
          break;
        }
        case 'sifa':
          this.efektEkle(this.r.sifaIsigi, yer, 0.4);
          this.yaziEkle(`+${Math.max(1, Math.round(olay.miktar))}`, '#7dffa8', 13, { x: yer.x, y: yer.y - 18 * this.olcek });
          break;
        case 'guc':
          this.efektEkle(this.r.isilti, yer, 0.5);
          this.yaziEkle(this.t('serit.guc', { oran: yuzdeYaz(olay.oran, this.dil) }), GUC_RENGI, 12, { x: yer.x, y: yer.y - 30 * this.olcek });
          break;
        case 'donus':
          if (this.destekBul(kimlik)) this.filo.don(this.destekBul(kimlik)!, saniye);
          break;
        case 'setPatlamasi':
          this.efektler.push({ resim: this.r.patlama, kare: 8, boy: 90 * this.olcek, ...yer, gecen: 0, sure: 0.4 });
          break;
        case 'yetenek':
          this.panel.yetenekKullanildi(olay.id);
          this.efektEkle(BALONLU.has(olay.id) ? this.r.kalkan : this.r.isilti, yer, 0.6);
          this.yaziEkle(this.t(`yetenek.${olay.id}`), YETENEK_RENGI, 14, { x: yer.x, y: yer.y - (this.g.yetenekler[1]?.id === olay.id ? 30 : 14) * this.olcek }, 1.2);
          break;
        case 'dayanma':
        case 'dogus':
          this.efektEkle(olay.tur === 'dogus' ? this.r.isilti : this.r.kalkan, yer, 1.2);
          this.yaziEkle(this.t(olay.tur === 'dogus' ? 'yetenek.kulden_dogus' : 'serit.dayanma'), '#ffd34d', 15, { x: yer.x, y: yer.y - 14 * this.olcek }, 1.6);
          break;
        case 'kacinma':
          this.yaziEkle(this.t('serit.kacindi'), '#9be7ff', 11, yer);
          break;
        case 'olum': {
          const tip = olay.tip;
          const genislik = tip ? dusmanVerisi.tipler[tip].genislik : kimlik === OYUNCU ? 130 : 80;
          this.efektler.push({ resim: this.r.patlama, kare: 8, boy: genislik * 1.35 * this.olcek, ...yer, gecen: 0, sure: 0.55 });
          break;
        }
      }
    }
  }

  ciz(c: CanvasRenderingContext2D, saniye: number, dt: number): void {
    const { g, olcek } = this;
    if (!g || !this.sektor) return;
    this.sondur(dt);

    const gecen = saniye - this.gelisAni; // Oyun adımları arasını doldurur
    for (const d of g.dusmanlar) {
      const iz = this.izler.get(d.id)!;
      const { resim, beyaz } = this.sektor.dusman[d.tip];
      const kalan = (1 - Math.min(1, d.giris + (d.giris < 1 ? gecen / savasVerisi.girisSuresi : 0))) ** 2;
      const yuva = this.yuvaYeri(d.yuva);
      iz.yer = {
        x: yuva.x + kalan * (c.canvas.width - yuva.x + resim.width),
        y: yuva.y + salinim(saniye, 2.5 * olcek, 3.1, d.id * 1.3),
      };
      const sol = Math.round(iz.yer.x - resim.width / 2 + iz.tepme * 3 * olcek);
      const ust = Math.round(iz.yer.y - resim.height / 2);
      c.drawImage(resim, sol, ust);
      if (iz.parlama > 0) {
        c.globalAlpha = iz.parlama * 0.8;
        c.drawImage(beyaz, sol, ust);
        c.globalAlpha = 1;
      }
      if (g.yaniyor && d.giris >= 1) {
        const { ates } = this.r;
        c.globalAlpha = 0.65 + 0.25 * Math.sin(saniye * 11 + d.id);
        c.drawImage(ates, iz.yer.x - ates.width / 2, iz.yer.y + resim.height * 0.35 - ates.height * 0.7);
        c.globalAlpha = 1;
      }
      iz.can += (d.can / d.enCokCan - iz.can) * Math.min(1, dt * 12);
      iz.hayalet = izle(iz.hayalet, iz.can, dt);
      if (!dusmanVerisi.tipler[d.tip].boss && d.can < d.enCokCan) {
        const elit = d.tip === 'elit';
        const bar = this.r.bar[elit ? 'elit' : 'dusman'];
        bar.ciz(c, iz.yer.x - bar.en / 2, Math.max(1, ust - bar.boy - olcek), [{ oran: iz.can, iz: iz.hayalet, renk: elit ? 'turuncu' : 'kirmizi' }]);
      }
    }

    if (g.mayinli) this.mayinlariCiz(c, saniye);
    if (g.guclu && g.sonuc !== 'yenildi') this.gucIsigi(c, saniye);
    this.filo.ciz(c, saniye, g.destekler, g.destekCanlari, g.sonuc !== 'yenildi');
    if (g.sonuc !== 'yenildi') this.gemiEtkisi(c, g, saniye);
    g.destekler.forEach((d, i) => {
      const oran = g.destekCanlari[i]!;
      const { x, y } = this.filo.gemiler[d].merkez(saniye);
      if (oran <= 0) {
        if (g.sonuc === 'suruyor') this.yaz(c, this.t('serit.donus', { sn: Math.ceil(g.destekDonusleri[i]!) }), x, y, 12, '#a9c6ea');
        return;
      }
      this.destekBari(c, x - (DESTEK_BARI / 2) * olcek, y - 30 * olcek, oran);
    });
    this.bozmaDalgasi(c, g, saniye);
    const oyuncu = this.filo.ana;
    const seri = g.yetenekler.some((y) => y.id === 'seri_atis' && y.etkin);
    for (const m of g.mermiler) {
      const oyuncudan = m.kaynak === OYUNCU;
      const bas = oyuncudan ? oyuncu.burun(saniye) : (this.gemiYeri(m.kaynak, saniye) ?? this.izler.get(m.kaynak)?.yer);
      const son = this.gemiYeri(m.hedef, saniye) ?? this.izler.get(m.hedef)?.yer;
      if (!bas || !son) continue;
      if (m.yol < 0) continue; // Sırası gelmemiş füze
      const yol = Math.min(1, m.yol + gecen / savasVerisi.mermiSuresi);
      const resim = (m.yetenek && this.r.yetenekMermisi[m.yetenek]) ?? (oyuncudan ? this.r.mermi[g.sinif][seri ? 'seri' : 'normal'] : m.kaynak === SIFACI ? this.r.sifaMermisi : m.kaynak === GUCLENDIRICI ? this.r.gucMermisi : m.kaynak === YAGMACI ? this.r.yagmaMermisi : this.sektor.mermi);
      c.drawImage(resim, bas.x + (son.x - bas.x) * yol - resim.width / 2, bas.y + (son.y - bas.y) * yol - resim.height / 2);
    }

    for (const e of this.efektler) {
      const kareEni = e.resim.width / e.kare;
      const kare = Math.min(e.kare - 1, Math.floor((e.gecen / e.sure) * e.kare));
      const yukseklik = (e.boy * e.resim.height) / kareEni;
      if (e.kare === 1) c.globalAlpha = Math.max(0, 1 - e.gecen / e.sure);
      c.drawImage(e.resim, kare * kareEni, 0, kareEni, e.resim.height, e.x - e.boy / 2, e.y - yukseklik / 2, e.boy, yukseklik);
      c.globalAlpha = 1;
    }
    for (const y of this.yazilar) {
      c.globalAlpha = Math.min(1, (1 - y.gecen / y.sure) * 2);
      this.yaz(c, y.metin, y.x, y.y - y.gecen * 26 * olcek, y.boy, y.renk);
      c.globalAlpha = 1;
    }
    this.arayuz(c, g, dt, saniye);
  }

  /** Bozucu yaşadıkça düşmanlara büyüyerek giden mor dalgalar yollar. */
  private bozmaDalgasi(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    const sira = g.destekler.indexOf('bozucu');
    const hedefler = g.dusmanlar.filter((d) => d.giris >= 1);
    if (sira < 0 || g.destekCanlari[sira]! <= 0 || g.sonuc !== 'suruyor' || hedefler.length === 0) return;
    const bas = this.filo.gemiler.bozucu.burun(saniye);
    const son = {
      x: Math.min(...hedefler.map((d) => this.yuvaYeri(d.yuva).x)),
      y: hedefler.reduce((t, d) => t + this.yuvaYeri(d.yuva).y, 0) / hedefler.length,
    };
    const { bozmaDalgasi: resim } = this.r;
    for (const faz of [0, 0.5]) {
      const yol = (saniye / BOZMA_SURESI + faz) % 1;
      const boy = 0.45 + yol * 1.1;
      const [en, yuk] = [resim.width * boy, resim.height * boy];
      c.globalAlpha = 0.75 * Math.min(1, yol * 6, (1 - yol) * 3);
      c.drawImage(resim, bas.x + (son.x - bas.x) * yol - en / 2, bas.y + (son.y - bas.y) * yol - yuk / 2, en, yuk);
    }
    c.globalAlpha = 1;
  }

  /** Güçlendirici'nin etkisi sürerken geminin arkasında altın ışık yanar. */
  private gucIsigi(c: CanvasRenderingContext2D, saniye: number): void {
    const { x, y } = this.filo.ana.merkez(saniye);
    const { isilti } = this.r;
    c.globalAlpha = 0.45 + 0.15 * Math.sin(saniye * 4);
    c.drawImage(isilti, x - isilti.width / 2, y - isilti.height * 0.62);
    c.globalAlpha = 1;
  }

  /** Kalkan ve benzerleri balon, Duman Perdesi gemiyi saran dumandır. */
  private gemiEtkisi(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    const { x, y } = this.filo.ana.merkez(saniye);
    const etkin = (id: Aktif) => g.yetenekler.some((a) => a.id === id && a.etkin);
    if (g.yetenekler.some((a) => a.etkin && BALONLU.has(a.id))) {
      const [en, boy] = [140 * this.olcek, 84 * this.olcek];
      c.globalAlpha = 0.6 + 0.15 * Math.sin(saniye * 6);
      c.drawImage(this.r.kalkan, x - en / 2, y - boy / 2, en, boy);
      c.globalAlpha = 1;
    }
    if (!etkin('duman_perdesi')) return;
    for (let i = 0; i < 7; i++) {
      const [dx, dy, r] = [Math.cos(i * 2.4 + saniye * 0.5) * 46, Math.sin(i * 1.7 + saniye * 0.7) * 16, 24 + 5 * Math.sin(saniye * 1.5 + i)];
      const [mx, my] = [x + dx * this.olcek, y + dy * this.olcek];
      const duman = c.createRadialGradient(mx, my, 0, mx, my, r * this.olcek);
      duman.addColorStop(0, '#aab4c890');
      duman.addColorStop(1, '#aab4c800');
      c.fillStyle = duman;
      c.fillRect(mx - r * this.olcek, my - r * this.olcek, 2 * r * this.olcek, 2 * r * this.olcek);
    }
  }

  /** Sonraki dalgayı bekleyen mayınlar düşmanların yerleşeceği yerde yanıp söner. */
  private mayinlariCiz(c: CanvasRenderingContext2D, saniye: number): void {
    const o = this.olcek;
    ayar.yerlesim.yuvalar.slice(0, 4).forEach((_, i) => {
      const { x, y } = this.yuvaYeri(i);
      const [mx, my] = [x + 26 * o, y + 26 * o + Math.sin(saniye * 2 + i) * 2 * o];
      c.fillStyle = '#2a3346';
      c.strokeStyle = '#8494ad';
      c.lineWidth = Math.max(1, o);
      c.beginPath();
      c.arc(mx, my, 5 * o, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(saniye * 4 + i));
      c.fillStyle = '#ff5a3a';
      c.beginPath();
      c.arc(mx, my, 2.2 * o, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
    });
  }

  /** Kesik köşeli küçük çerçeve, bütün desteklerde aynı renktir. */
  private destekBari(c: CanvasRenderingContext2D, x: number, y: number, oran: number): void {
    const o = this.olcek;
    const [en, boy, ic] = [DESTEK_BARI, 7, 2].map((n) => Math.round(n * o)) as [number, number, number];
    const cerceve = cerceveYolu(en, boy, 2 * o, 0.5 * o);
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.fillStyle = '#050b1ce6';
    c.fill(cerceve);
    c.strokeStyle = '#a9c6ea';
    c.lineWidth = Math.max(1, o);
    c.stroke(cerceve);
    const dolgu = c.createLinearGradient(0, ic, 0, boy - ic);
    dolgu.addColorStop(0, '#a4ffc2');
    dolgu.addColorStop(1, '#1fa858');
    c.fillStyle = dolgu;
    c.fillRect(ic, ic, Math.max(1, Math.round((en - 2 * ic) * oran)), boy - 2 * ic);
    c.restore();
  }

  private arayuz(c: CanvasRenderingContext2D, g: Goruntu, dt: number, saniye: number): void {
    const o = this.olcek;
    const en = c.canvas.width;
    const yaz: Yaz = (metin, x, y, boy, renk, hiza) => this.yaz(c, metin, x, y, boy, renk, hiza);
    this.panel.ciz(c, g, saniye, dt, yaz);
    this.bolum.ciz(c, g, saniye, yaz);
    this.rutbe.ciz(c, g.reset, yaz);
    const kose = this.panel.durumYeri;
    g.oyuncuDurumlari.forEach(({ ad, kat }, i) => {
      const [x, y] = [kose.x + (6 + i * 24) * o, kose.y];
      c.drawImage(this.r.durum[ad], x, y);
      if (kat > 1) this.yaz(c, String(kat), x + 15 * o, y + 14 * o, 9, '#ffffff');
    });
    const altin = this.r.altin;
    c.drawImage(altin, en - 28 * o, SAYAC_Y * o - altin.height / 2);
    this.yaz(c, sayiYaz(g.altin, this.dil), en - 33 * o, SAYAC_Y * o, 12, '#ffd34d', 'right');
    (['boss', 'normal'] as const).forEach((tur, i) => {
      const resim = this.r.sandik[tur];
      const x = en - (128 + i * 50) * o;
      c.globalAlpha = g.sandiklar[tur] > 0 ? 1 : 0.4;
      c.drawImage(resim, x, SAYAC_Y * o - resim.height / 2);
      this.yaz(c, String(g.sandiklar[tur]), x + 28 * o, (SAYAC_Y + 1) * o, 12, '#dff3ff', 'left');
      c.globalAlpha = 1;
    });
    if (this.duyuru) {
      if (saniye > this.duyuru.bitis) this.duyuru = null;
      else this.yaz(c, this.duyuru.metin, ayar.genislik / 2 * o, 24 * o, 14, '#ffe9a8');
    }

    const oda = bolumBul(g.n);
    const boss = g.dusmanlar.find((d) => dusmanVerisi.tipler[d.tip].boss);
    if (boss) {
      const kunye = sektorler[oda.sektor - 1]![oda.tur === 'normal' ? 'miniboss' : oda.tur];
      const ana = oda.tur === 'boss';
      const bar = ana ? this.sektor!.bossBari : this.r.bar.miniboss;
      const { can, hayalet } = this.izler.get(boss.id)!;
      const x = en / 2 - bar.en / 2;
      bar.ciz(c, x, 2 * o, [{ oran: can, iz: hayalet, renk: ana ? this.sektor!.bossRengi : 'turuncu' }]);
      this.yaz(c, this.t(`dusman.${kunye.ad}` as Anahtar), en / 2, bar.boy + 11 * o, 11, '#ffd9d2');
      if (g.bossDurumlari.includes('patlama')) {
        c.globalAlpha = 0.65 + 0.35 * Math.sin(saniye * 14);
        this.yaz(c, this.t('serit.patlamaGeliyor'), en / 2, bar.boy + 26 * o, 13, '#ff7a4d');
        c.globalAlpha = 1;
      }
      g.bossDurumlari.forEach((durum, i) => c.drawImage(this.r.durum[durum], x + bar.en + (4 + i * 18) * o, 8 * o));
    }
    if (g.sonuc !== 'suruyor') {
      const kazandi = g.sonuc === 'kazandi';
      this.yaz(c, this.t(kazandi ? 'serit.kazandi' : 'serit.yenildi'), YAZI_X * o, 88 * o, 20, kazandi ? '#8ff0b5' : '#ff9d8f');
    }
  }

  private sondur(dt: number): void {
    for (const varlik of [...Object.values(this.filo.gemiler), ...this.izler.values()]) {
      varlik.parlama = Math.max(0, varlik.parlama - dt * 7);
      varlik.tepme = Math.max(0, varlik.tepme - dt * 8);
    }
    for (const e of [...this.efektler, ...this.yazilar]) e.gecen += dt;
    this.efektler = this.efektler.filter((e) => e.gecen < e.sure);
    this.yazilar = this.yazilar.filter((y) => y.gecen < y.sure);
  }

  private gemiYeri(kimlik: number, saniye: number): Nokta | undefined {
    const destek = this.destekBul(kimlik);
    if (destek) return this.filo.gemiler[destek].merkez(saniye);
    return kimlik === OYUNCU ? this.filo.ana.merkez(saniye) : undefined;
  }
  private destekBul(kimlik: number): Destek | undefined {
    return DESTEKLER.find((d) => DESTEK_KIMLIGI[d] === kimlik);
  }
  private yuvaYeri(yuva: number): Nokta {
    const y = ayar.yerlesim.yuvalar[yuva]!;
    return { x: y.x * this.olcek, y: y.y * this.olcek };
  }
  private sapma(miktar: number): number {
    return (Math.random() - 0.5) * miktar * this.olcek;
  }
  private efektEkle(resim: HTMLCanvasElement, yer: Nokta, sure: number): void {
    this.efektler.push({ resim, kare: 1, boy: resim.width, ...yer, gecen: 0, sure });
  }
  private yaziEkle(metin: string, renk: string, boy: number, yer: Nokta, sure = YAZI_SURESI): void {
    this.yazilar.push({ metin, renk, boy, ...yer, gecen: 0, sure });
  }
  private yaz(c: CanvasRenderingContext2D, metin: string, x: number, y: number, boy: number, renk: string, hiza: CanvasTextAlign = 'center'): void {
    c.font = `700 ${boy * this.olcek}px "Segoe UI", system-ui, sans-serif`;
    c.textAlign = hiza;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 3 * this.olcek;
    c.strokeStyle = '#030814d0';
    c.strokeText(metin, x, y);
    c.fillStyle = renk;
    c.fillText(metin, x, y);
  }
}
