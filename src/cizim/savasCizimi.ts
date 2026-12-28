import { bolumBul } from '../mantik/bolum';
import { salinim } from '../mantik/hareket';
import { DESTEKLER, type Destek } from '../mantik/destek';
import type { Goruntu } from '../mantik/oyun';
import { DESTEK_KIMLIGI, girisSuresi, GUCLENDIRICI, mermiHizi, OYUNCU, SIFACI, TANK, YAGMACI, type BossDurumu, type SektorEtkisi } from '../mantik/savas';
import { bossKunyesi } from '../mantik/bossSavasi';
import { sayiYaz, sureYaz, yuzdeYaz, type Anahtar, type Cevir, type Dil } from '../dil';
import type { Kare } from '../pencere/kanallar';
import dusmanVerisi from '../veri/dusmanlar.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { agac, agacAktifleri, aktifTanimi, type Aktif } from '../mantik/yetenek';
import { bossOdasiMi } from '../mantik/sesler';
import { SINIFLAR, type Sinif } from '../mantik/kayit';
import siniflar from '../veri/siniflar.json';
import type { Filo } from './filo';
import { boyutlandir, cerceveYolu, gorselYukle, renkCevir, siluet } from './gorseller';
import { Bar } from './barlar';
import { BolumGostergesi } from './bolumGostergesi';
import { OyuncuPaneli, type PanelParcasi, type Yaz } from './oyuncuPaneli';
import { BossCizimi } from './bossCizimi';
import { KAPI_X } from './bossSkilleri';
import { BOSS_BARI, sektorSahnesiYukle, type DusmanResmi, type SahneTipi, type SektorSahnesi } from './sektorSahnesi';
import { efektSiniri, EfektResimleri, karaDelikKaresi, kavisliYol, sarsintiKaymasi, simsek, skillEfekti, isinHali, type EfektResmi, type Nokta, type SkillEfekti } from './skillEfektleri';
import { yetenekIkonu } from './yetenekYazisi';

interface Efekt {
  /** Ad verilirse skill efektidir, görseli ortak depodan gelir. */
  resim: (CanvasImageSource & { width: number; height: number }) | EfektResmi;
  kare: number; // Yatay dizideki kare sayısı
  boy: number; // 0 ise görselin kendi eni
  buyu?: boolean;
  /** Saniyedeki kayması. */
  hiz?: Nokta;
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
  /** Kenar çizgisinin kalınlığı, şerit pikseli. */
  kenar?: number;
}
/** Düşmanın yalnızca çizimi ilgilendiren hâli. */
interface DusmanIzi {
  yer: Nokta;
  parlama: number;
  tepme: number;
  can: number; // Yumuşak azalan can barı
  hayalet: number; // Az önce kaybedilen canın beyaz izi
  /** Kara Delik'te ölünce küçülerek deliğe girer, geçen saniye. */
  yutuluyor?: { gecen: number; resim: HTMLCanvasElement };
}

const DURUM_IKONU: Record<BossDurumu | SektorEtkisi, string> = {
  ofke: 'ofke', hurdaZirhi: 'savunma_artis', buzZirhi: 'buz_zirhi', patlama: 'isaret', iyilesme: 'iyilesme',
  yavaslama: 'yavaslama', zehir: 'zehir', yanma: 'yanma', zayiflama: 'kirik_kalkan',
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
const YETENEK_IKONLARI: Partial<Record<Aktif, string>> = Object.fromEntries(SINIFLAR.flatMap((s) => agacAktifleri(agac(s)).map((id) => [id, yetenekIkonu(s, id)])));
/** Hayalet Kopya'nın ana gemiye göre yeri, şerit pikseli. */
const KOPYA_YERI = { x: 26, y: -34 };
const LAZER_RENGI = '#7dff5a';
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
  const bossVurusu = await Promise.all(['kritik', 'buz', 'zehir', 'ates', 'bosluk'].map((ad) => kucuk(`efektler/${ad}.png`, 140)));
  const durumlar = await Promise.all(Object.entries(DURUM_IKONU).map(async ([ad, dosya]) => [ad, await kucuk(`durum/${dosya}.png`, 16)] as const));
  const mermi = Object.fromEntries(await Promise.all(SINIFLAR.map(async (s) =>
    [s, await kucuk(siniflar[s].mermi.gorsel, siniflar[s].mermi.genislik)] as const))) as Record<Sinif, HTMLCanvasElement>;
  const [dusmanBari, elitBari, minibossBari] = await Promise.all([
    Bar.yukle('cerceve_dusman', [['kirmizi']], 56 * olcek, 8 * olcek),
    Bar.yukle('cerceve_elit', [['turuncu']], 84 * olcek, 11 * olcek),
    Bar.yukle('cerceve_miniboss', [['turuncu']], BOSS_BARI * 0.88 * olcek),
  ]);
  return {
    bossVurusu,
    bar: { dusman: dusmanBari, elit: elitBari, miniboss: minibossBari },
    gucMermisi: renkCevir(sifaMermisi, 'hue-rotate(-62deg) saturate(2) brightness(1.35)'),
    bozmaDalgasi: renkCevir(await kucuk('efektler/mermi/sok_dalgasi.png', 62), 'hue-rotate(72deg) saturate(1.8)'),
    yagmaMermisi: await kucuk('efektler/mermi/agir_mermi.png', 26),
    mermi, ates, vurusMavi, vurusTuruncu, kritik, namlu, sifaMermisi, sifaIsigi, kalkan, altin, isilti, sandik: { normal: normalSandik, boss: bossSandik }, patlama,
    durum: Object.fromEntries(durumlar) as Record<BossDurumu | SektorEtkisi, HTMLCanvasElement>,
  };
}

/** Savaşı çizer. Kural bilmez: gelen görüntüyü ve olayları gösterir. */
export class SavasCizimi {
  private g: Goruntu | null = null;
  private sektor: SektorSahnesi | null = null;
  private yuklenen = 0;
  /** Kara Delik'in çekişi, 0-1 yumuşak. */
  private cekim = 0;
  private delik: { bas: number; bitis: number | null } | null = null;
  /** Kaçış Manevrası'nın süzülme genliği, 0-1 yumuşak. */
  private kacis = 0;
  private sarsinti: { bas: number; guc: number; sure: number } | null = null;
  /** Yıldız Delen gibi dev ışın. */
  private isin: { id: Aktif; bas: number; hedef: number } | null = null;
  /** Bütün hattı delip geçen mermiler. */
  private hatlar: { id: Aktif; bas: number }[] = [];
  /** Nihai skilde kararan zemin ve skillin adı. */
  private karartma: { id: Aktif; bas: number; guc: number; sure: number } | null = null;
  /** Geri Çekiliş'in 0-1 yumuşak hâli. */
  private geri = 0;
  private azalt = false;
  private sarsintiAcik = true;
  private readonly skill: EfektResimleri;
  private readonly boss: BossCizimi;
  /** Kalkancının kalkanındaki vuruş parlaması. */
  private readonly kalkanParlamasi = new Map<number, number>();
  private readonly golgeler = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  private gelisAni = 0;
  private izler = new Map<number, DusmanIzi>();
  private efektler: Efekt[] = [];
  private yazilar: Yazi[] = [];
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
    this.skill = new EfektResimleri(olcek);
    this.boss = new BossCizimi(olcek, t);
  }

  ayarla({ efektAzalt, sarsinti }: { efektAzalt: boolean; sarsinti: boolean }): void {
    this.azalt = efektAzalt;
    this.sarsintiAcik = sarsinti;
  }

  static async yukle(filo: Filo, olcek: number, t: Cevir, dil: Dil): Promise<SavasCizimi> {
    const [r, panel, bolum] = await Promise.all([resimleriYukle(olcek), OyuncuPaneli.yukle(olcek, YETENEK_IKONLARI, t('serit.lvl')), BolumGostergesi.yukle(olcek, t)]);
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
      this.delik = this.isin = this.karartma = null;
      this.hatlar = [];
      this.cekim = 0;
      this.filo.sinif = goruntu.sinif;
      this.panel.yeniSavas();
      this.filo.gir(saniye);
    } else if (this.g.sonuc === 'suruyor' && goruntu.sonuc !== 'suruyor') this.filo.cik(saniye, goruntu.sonuc);
    this.g = goruntu;
    const oda = bolumBul(goruntu.n);
    this.sektoruHazirla(oda.sektor);
    this.boss.hazirla(oda);
    this.gelisAni = saniye;
    this.skill.hazirla([...goruntu.yetenekler.map((y) => y.id), ...goruntu.etkinSkiller]);
    for (const d of goruntu.dusmanlar) {
      if (this.izler.has(d.id)) continue;
      this.izler.set(d.id, { yer: this.yuvaYeri(d.yuva), parlama: 0, tepme: 0, can: 1, hayalet: 1 });
      if (d.tip === 'boss') this.boss.gir(saniye);
      if (d.tip === 'dikenliAv') this.yaziEkle(this.t('serit.dikenliAv'), '#ffd34d', 13, { x: this.yuvaYeri(d.yuva).x, y: 40 * this.olcek }, 2);
    }
    for (const olay of olaylar) {
      if (olay.tur === 'altin') continue; // Sayaç görüntüden okunur
      if (olay.tur === 'barKirildi') {
        this.boss.barKirildi(saniye);
        this.sarsinti = { bas: saniye, guc: 6, sure: 0.45 };
        continue;
      }
      if (olay.tur === 'bossAtisi') {
        this.boss.atis(olay, saniye);
        continue;
      }
      if (olay.tur === 'bossDarbesi') {
        this.bossDarbesi(olay, bolumBul(goruntu.n).sektor, saniye);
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
        case 'atis': {
          if (kimlik === OYUNCU) {
            this.filo.ana.tepme = 1;
            const namlu = goruntu.etkinSkiller.includes('seri_atis') && skillEfekti('seri_atis').namlu;
            if (namlu) this.skillEfektiEkle(namlu, this.filo.ana.burun(saniye));
            else this.efektEkle(this.r.namlu, this.filo.ana.burun(saniye), 0.1);
          } else if (kimlik === YAGMACI) this.filo.gemiler.yagmaci.tepme = 1;
          else if (iz) iz.tepme = 1;
          break;
        }
        case 'vurus': {
          const bizden = kimlik <= OYUNCU; // Destek kimlikleri eksidir
          const destek = this.destekBul(kimlik);
          if (kimlik === OYUNCU) this.filo.ana.parlama = 0.6;
          else if (destek) this.filo.gemiler[destek].parlama = 0.6;
          else if (iz) iz.parlama = 1;
          if (olay.bossSkilli !== undefined) {
            // Efektin üstünde duran sarı sayı
            if (kimlik === OYUNCU) this.filo.ana.parlama = 1;
            const ana = kimlik === OYUNCU;
            // Art arda gelen vuruşların sayıları yan yana dizilir
            const sira = this.yazilar.filter((y) => y.kenar && Math.abs(y.x - yer.x) < 65 * this.olcek).length;
            const kay = [0, -60, 60][sira % 3]! * (ana ? 1 : 0.55);
            this.yaziEkle(`-${Math.max(1, Math.round(olay.hasar))}`, '#ffe95c', (ana ? [19, 22, 27] : [13, 14, 16])[olay.bossSkilli]!, { x: yer.x + kay * this.olcek, y: yer.y - ((ana ? 34 : 16) + (sira > 2 ? (ana ? 24 : 13) : 0)) * this.olcek }, 1.1, 5.5);
            break;
          }
          if (olay.yanma) {
            this.yaziEkle(String(Math.max(1, Math.round(olay.hasar))), YANMA_RENGI, 12, { x: yer.x + this.sapma(40), y: yer.y - 14 * this.olcek });
            break;
          }
          // Sık vuran yeteneklerin sayısı küçük yazılır, ekranı doldurmasın.
          const buyuk = olay.yetenek && !aktifTanimi(olay.yetenek).saniyelik && olay.yetenek !== 'hayalet_kopya';
          const sac = { x: yer.x + this.sapma(18), y: yer.y + this.sapma(10) };
          if (kimlik === TANK) this.efektEkle(this.r.kalkan, yer, 0.35);
          const efekt = olay.yetenek && !bizden ? skillEfekti(olay.yetenek) : undefined;
          if (efekt?.vurus) this.skillEfektiEkle(efekt.vurus, olay.yetenek === 'hali_bombardimani' ? { x: yer.x + this.sapma(70), y: yer.y + this.sapma(50) } : sac);
          else if (!olay.yetenek || olay.yetenek === 'hayalet_kopya') this.efektEkle(bizden ? this.r.vurusTuruncu : olay.kritik ? this.r.kritik : this.r.vurusMavi, sac, 0.18);
          if (efekt?.sarsinti) this.sarsinti = { bas: saniye, ...efekt.sarsinti };
          if (kimlik === OYUNCU && goruntu.etkinSkiller.some((id) => skillEfekti(id).ozel === 'yansima') && this.sektor) {
            // Ayna Zırh: gelen mermi geri döner.
            this.efektler.push({ resim: this.sektor.mermi, kare: 1, boy: this.sektor.mermi.width, ...this.filo.ana.burun(saniye), gecen: 0, sure: 0.5, hiz: { x: 720 * this.olcek, y: this.sapma(160) } });
          }
          this.yaziEkle(
            String(Math.max(1, Math.round(olay.hasar))),
            bizden ? '#ff8a7a' : olay.yetenek ? YETENEK_RENGI : olay.kritik ? '#ffd34d' : '#ffffff',
            buyuk ? 21 : olay.yetenek ? 14 : olay.kritik ? 17 : 12,
            { x: yer.x + this.sapma(buyuk ? 110 : 26), y: yer.y - (buyuk ? 26 : 14) * this.olcek },
            buyuk ? 1.1 : YAZI_SURESI,
          );
          break;
        }
        case 'zirhKirildi':
          this.yaziEkle(this.t('serit.zirhKirildi'), '#d6f6ff', 15, { x: yer.x, y: yer.y - 50 * this.olcek }, 1.4);
          break;
        case 'kalkanVurusu':
          this.kalkanParlamasi.set(kimlik, 1);
          if (olay.kirildi) {
            this.efektEkle(this.r.kalkan, yer, 0.45);
            this.yaziEkle(this.t('serit.kalkanKirildi'), '#8fe0ff', 13, { x: yer.x, y: yer.y - 24 * this.olcek }, 1.2);
          } else this.yaziEkle(String(Math.max(1, Math.round(olay.hasar))), '#8fe0ff', 12, { x: yer.x - 30 * this.olcek + this.sapma(20), y: yer.y - 14 * this.olcek });
          break;
        case 'carpma':
          this.efektler.push({ resim: this.r.patlama, kare: 8, boy: 150 * this.olcek, ...this.filo.ana.merkez(saniye), gecen: 0, sure: 0.6 });
          this.sarsinti = { bas: saniye, guc: 4, sure: 0.3 };
          break;
        case 'sifa':
          this.efektEkle(this.r.sifaIsigi, yer, 0.4);
          this.yaziEkle(`+${Math.max(1, Math.round(olay.miktar))}`, '#7dffa8', 13, { x: yer.x, y: yer.y - 18 * this.olcek });
          break;
        case 'guc':
          this.yaziEkle(this.t('serit.guc', { oran: yuzdeYaz(olay.oran, this.dil) }), GUC_RENGI, 12, { x: yer.x, y: yer.y - 30 * this.olcek });
          break;
        case 'donus':
          if (this.destekBul(kimlik)) this.filo.don(this.destekBul(kimlik)!, saniye);
          break;
        case 'setPatlamasi':
          this.efektler.push({ resim: this.r.patlama, kare: 8, boy: 90 * this.olcek, ...yer, gecen: 0, sure: 0.4 });
          break;
        case 'yetenek': {
          this.panel.yetenekKullanildi(olay.id);
          const { basla, ozel, karart } = skillEfekti(olay.id);
          this.skill.hazirla([olay.id]);
          if (ozel === 'isin' && olay.kime !== undefined) this.isin = { id: olay.id, bas: saniye, hedef: olay.kime };
          if (ozel === 'hat') this.hatlar.push({ id: olay.id, bas: saniye });
          if (karart) this.karartma = { id: olay.id, bas: saniye, ...karart };
          if (basla) this.efektler.push({ resim: basla.resim, kare: 1, boy: 0, ...(basla.yer === 'gemi' ? yer : ((basla.yer === 'hedef' && this.izler.get(olay.kime ?? -1)?.yer) || this.dusmanOrtasi(goruntu))), gecen: 0, sure: basla.sure, buyu: basla.buyu });
          if (!karart) this.yaziEkle(this.t(`yetenek.${olay.id}`), YETENEK_RENGI, 14, { x: Math.max(yer.x, 80 * this.olcek), y: yer.y - (this.g.yetenekler[1]?.id === olay.id ? 30 : 14) * this.olcek }, 1.2);
          break;
        }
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
          if (iz && tip && this.sektor && this.delik?.bitis === null && !dusmanVerisi.tipler[tip].boss) {
            iz.yutuluyor = { gecen: 0, resim: this.sektor.dusman[tip as SahneTipi].resim };
            break;
          }
          if (tip === 'boss') {
            // Gövde boyunca art arda patlar
            const { x: en, y: boy } = this.boss.boyut;
            for (let i = 0; i < 6; i++) this.efektler.push({ resim: this.r.patlama, kare: 8, boy: (i === 5 ? 260 : 130) * this.olcek, x: yer.x + (i === 5 ? 0.26 : [0, 0.5, 0.2, 0.65, 0.35][i]!) * en, y: yer.y + [-0.2, 0.15, 0.25, -0.15, 0, 0][i]! * boy, gecen: -0.13 * i, sure: 0.6 });
            this.sarsinti = { bas: saniye, guc: 7, sure: 0.8 };
            break;
          }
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
    const etkinler: readonly Aktif[] = g.sonuc === 'suruyor' ? g.etkinSkiller : [];
    const ozel = (ad: SkillEfekti['ozel']) => etkinler.find((id) => skillEfekti(id).ozel === ad);
    this.deligiYurut(ozel('karaDelik') !== undefined, saniye, dt);
    this.kacisiYurut(ozel('kacis') !== undefined, saniye, dt);
    this.geri += ((ozel('geri') ? 1 : 0) - this.geri) * Math.min(1, dt * 9);
    this.filo.geri = this.geri * 26;
    this.karart(c, saniye);

    // Sarsıntı gemileri ve efektleri oynatır. Zemin, barlar ve panel yerinde kalır.
    c.save();
    if (this.sarsinti && this.sarsintiAcik) {
      const { x, y } = sarsintiKaymasi(saniye - this.sarsinti.bas, this.sarsinti);
      c.translate(x * olcek, y * olcek);
    }
    for (const d of [...g.dusmanlar].sort((a, b) => Number(b.tip === 'boss') - Number(a.tip === 'boss'))) this.dusmanCiz(c, d, saniye, dt, gecen);
    this.filo.cekilme = this.boss.cekim * 95;
    this.filo.ana.cizgiler = this.guclendirmeCizgileri(g, etkinler);
    this.filo.ciz(c, saniye, g.destekler, g.destekCanlari, g.sonuc !== 'yenildi');
    if (ozel('kopya')) this.filo.ana.kopyaCiz(c, saniye, KOPYA_YERI);

    this.karaDelik(c, saniye);
    this.yutulanlar(c, dt); // Deliğin üstünde çizilir, yoksa girişleri görünmez
    for (const id of etkinler) this.duranEfektler(c, g, id, saniye);
    if (ozel('lazer')) this.lazerler(c, g, saniye);
    if (ozel('isiDalgasi')) this.isiDalgasi(c, g, saniye);
    this.isaret(c, g, saniye);
    this.hatMermileri(c, g, saniye);
    this.devIsin(c, saniye);
    this.bozmaDalgasi(c, g, saniye);
    for (const m of g.mermiler) this.mermiCiz(c, g, m, saniye, gecen);
    const sinir = efektSiniri(this.azalt) - etkinler.length;
    if (this.efektler.length > sinir) this.efektler.splice(0, this.efektler.length - sinir);
    this.nisanCizgileri(c, g, saniye);
    const bossIzi = g.boss && this.izler.get(g.dusmanlar.find((d) => d.tip === 'boss')?.id ?? -1);
    if (bossIzi) {
      this.boss.skilleriCiz(c, bossIzi.yer, g, (kimlik) => this.gemiYeri(kimlik ?? OYUNCU, saniye)!, saniye, dt, this.azalt);
    } else this.boss.cekim = 0;
    for (const e of this.efektler) this.efektCiz(c, e);
    c.restore();

    for (const d of g.dusmanlar) this.dusmanBariCiz(c, d, dt);
    g.destekler.forEach((d, i) => {
      const oran = g.destekCanlari[i]!;
      const { x, y } = this.filo.gemiler[d].merkez(saniye);
      if (oran <= 0) {
        if (g.sonuc === 'suruyor') this.yaz(c, this.t('serit.donus', { sn: Math.ceil(g.destekDonusleri[i]!) }), x, y, 12, '#a9c6ea');
        return;
      }
      this.destekBari(c, x - (DESTEK_BARI / 2) * olcek, y - 30 * olcek, oran);
    });
    for (const y of this.yazilar) {
      c.globalAlpha = Math.min(1, (1 - y.gecen / y.sure) * 2);
      this.yaz(c, y.metin, y.x, y.y - y.gecen * 26 * olcek, y.boy, y.renk, 'center', y.kenar);
      c.globalAlpha = 1;
    }
    this.nihaiAdi(c, saniye);
    this.arayuz(c, g, dt, saniye);
  }

  private dusmanCiz(c: CanvasRenderingContext2D, d: Goruntu['dusmanlar'][number], saniye: number, dt: number, gecen: number): void {
    const { olcek } = this;
    const iz = this.izler.get(d.id)!;
    const giris = Math.min(1, d.giris + (d.giris < 1 ? gecen / girisSuresi(d.tip) : 0));
    if (d.tip === 'boss') {
      iz.yer = this.boss.yer(saniye, giris);
      if (this.cekim > 0.01) iz.yer.x += Math.sin(saniye * 41) * 1.8 * olcek * this.cekim;
      iz.yer.x += iz.tepme * 3 * olcek;
      this.boss.ciz(c, iz.yer, this.g!, iz.parlama, saniye);
      if (d.sersem > 0) this.kivilcim(c, iz.yer, this.boss.boyut.y, saniye, d.id);
      return;
    }
    const { resim, beyaz } = this.sektor!.dusman[d.tip];
    const kalan = (1 - giris) ** 2;
    const yuva = this.yuvaYeri(d.yuva);
    const bas = this.cikisYeri(d.yuva) ?? { x: c.canvas.width + resim.width, y: yuva.y };
    iz.yer = {
      x: yuva.x + kalan * (bas.x - yuva.x),
      y: yuva.y + kalan * (bas.y - yuva.y) + (d.sersem > 0 ? 0 : salinim(saniye, 2.5 * olcek, 3.1, d.id * 1.3)),
    };
    if (d.ucus > 0) {
      // Kamikaze gemiye doğru uçar, yaklaştıkça titrer.
      const { x, y } = this.filo.ana.merkez(saniye);
      const yol = Math.min(1, d.ucus + (d.sersem > 0 ? 0 : (gecen * dusmanVerisi.tipler.kamikaze.hiz) / dusmanVerisi.kamikaze.ucusSuresi));
      iz.yer.x += (x + 50 * olcek - iz.yer.x) * yol;
      iz.yer.y += (y - iz.yer.y) * yol + Math.sin(saniye * 60) * yol * 1.5 * olcek;
      if (yol > 0.45 && Math.sin(saniye * (14 + yol * 24)) > 0) iz.parlama = Math.max(iz.parlama, 0.7);
    }
    if (this.cekim > 0.01 && d.giris >= 1) {
      // Boss yerinden oynamaz, yalnızca titrer.
      const cekim = d.yuva === 4 ? 0 : 0.5 * this.cekim;
      const orta = this.delikYeri;
      iz.yer.x += (orta.x - iz.yer.x) * cekim + Math.sin(saniye * 41 + d.id) * 1.8 * olcek * this.cekim;
      iz.yer.y += (orta.y - iz.yer.y) * cekim + Math.cos(saniye * 37 + d.id) * 1.2 * olcek * this.cekim;
    }
    const sol = Math.round(iz.yer.x - resim.width / 2 + iz.tepme * 3 * olcek);
    const ust = Math.round(iz.yer.y - resim.height / 2);
    if (this.kapidanMi(d.yuva)) c.globalAlpha = Math.min(1, giris * 5); // Kapının içinde belirir
    c.drawImage(resim, sol, ust);
    c.globalAlpha = 1;
    if (d.sersem > 0) {
      // Elektriği kesilen gemi kararır, üstünde ufak kıvılcımlar çakar.
      let golge = this.golgeler.get(resim);
      if (!golge) this.golgeler.set(resim, (golge = siluet(resim, '#04060f')));
      c.globalAlpha = 0.62;
      c.drawImage(golge, sol, ust);
      c.globalAlpha = 1;
      this.kivilcim(c, iz.yer, resim.width, saniye, d.id);
    }
    if (iz.parlama > 0) {
      c.globalAlpha = iz.parlama * 0.8;
      c.drawImage(beyaz, sol, ust);
      c.globalAlpha = 1;
    }
    if (d.enCokKalkan > 0) this.kalkanYayi(c, d, iz.yer, resim, dt);
    if (d.yanik.kalan > 0 && d.giris >= 1) this.alev(c, iz.yer, resim.height, saniye, d.id);
    iz.can += (d.can / d.enCokCan - iz.can) * Math.min(1, dt * 12);
    iz.hayalet = izle(iz.hayalet, iz.can, dt);
  }

  private kivilcim(c: CanvasRenderingContext2D, yer: Nokta, boy: number, saniye: number, kimlik: number): void {
    c.lineWidth = 1.4 * this.olcek;
    c.strokeStyle = '#8fd4ff';
    const an = Math.floor(saniye * 11);
    for (let i = 0; i < (this.azalt ? 1 : 2); i++) if ((an + i + kimlik) % 3 !== 0) simsek(c, yer.x, yer.y, boy * 0.5, an + kimlik * 7 + i * 31);
  }

  /** Kalkancının önündeki enerji yayı, kalkan azaldıkça söner, vurulunca parlar. */
  private kalkanYayi(c: CanvasRenderingContext2D, d: Goruntu['dusmanlar'][number], yer: Nokta, resim: HTMLCanvasElement, dt: number): void {
    const parlama = Math.max(0, (this.kalkanParlamasi.get(d.id) ?? 0) - dt * 5);
    this.kalkanParlamasi.set(d.id, parlama);
    if (d.kalkan <= 0) return;
    const o = this.olcek;
    for (const [kalin, renk] of [[7, '#4cc3ff55'], [2.4, '#bdf0ff']] as const) {
      c.globalAlpha = Math.min(1, 0.35 + (0.4 * d.kalkan) / d.enCokKalkan + parlama * 0.4);
      c.strokeStyle = renk;
      c.lineWidth = (kalin + parlama * 3) * o;
      c.beginPath();
      c.ellipse(yer.x + 10 * o, yer.y, resim.width * 0.66, resim.height * 0.62, 0, Math.PI * 0.72, Math.PI * 1.28);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  /** Nişancının ateşten önceki ince kırmızı çizgisi. */
  private nisanCizgileri(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    for (const d of g.dusmanlar) {
      if (d.nisan === null || d.sersem > 0) continue;
      const son = this.gemiYeri(d.nisan, saniye);
      const { x, y } = this.izler.get(d.id)!.yer;
      if (!son) continue;
      const p = 1 - Math.min(1, d.atisaKalan / dusmanVerisi.nisanci.nisan);
      c.globalAlpha = 0.35 + 0.65 * p;
      c.strokeStyle = '#ff3b30';
      c.lineWidth = (1 + p) * this.olcek;
      c.beginPath();
      c.moveTo(x - this.sektor!.dusman.nisanci.resim.width * 0.46, y);
      c.lineTo(son.x, son.y);
      c.stroke();
      c.beginPath();
      c.arc(son.x, son.y, (15 - 7 * p) * this.olcek, 0, Math.PI * 2);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  /** Boss skili gemiye değince sektörün vuruş efekti patlar. */
  private bossDarbesi({ tip, kademe, yer }: Extract<Kare['olaylar'][number], { tur: 'bossDarbesi' }>, sektor: number, saniye: number): void {
    const gemi = this.gemiYeri(yer ?? OYUNCU, saniye);
    if (!gemi) return;
    if (tip !== 'hedefte' && tip !== 'ekran') {
      const resim = this.r.bossVurusu[sektor - 1]!;
      this.efektler.push({ resim, kare: 1, boy: [70, 95, 140][kademe]! * this.olcek, x: gemi.x + 18 * this.olcek + this.sapma(20), y: gemi.y + this.sapma(20), gecen: 0, sure: 0.35 });
    }
    this.sarsinti = { bas: saniye, guc: [2, 4, 7][kademe]!, sure: 0.35 };
  }

  private alev(c: CanvasRenderingContext2D, yer: Nokta, boy: number, saniye: number, faz: number): void {
    const { ates } = this.r;
    c.globalAlpha = 0.65 + 0.25 * Math.sin(saniye * 11 + faz);
    c.drawImage(ates, yer.x - ates.width / 2, yer.y + boy * 0.35 - ates.height * 0.7);
    c.globalAlpha = 1;
  }

  private dusmanBariCiz(c: CanvasRenderingContext2D, d: Goruntu['dusmanlar'][number], dt: number): void {
    if (dusmanVerisi.tipler[d.tip].boss || (d.can >= d.enCokCan && d.kalkan >= d.enCokKalkan)) return;
    const iz = this.izler.get(d.id)!;
    const elit = d.tip === 'elit' || d.tip === 'yuva' || d.tip === 'kalkanci';
    const bar = this.r.bar[elit ? 'elit' : 'dusman'];
    const ust = iz.yer.y - this.resmi(d).height / 2;
    const barY = Math.max(1, Math.round(ust) - bar.boy - this.olcek);
    if (d.kalkan > 0) {
      c.fillStyle = '#8fe0ff';
      c.fillRect(Math.round(iz.yer.x - bar.en / 2), barY + bar.boy, Math.round((bar.en * d.kalkan) / d.enCokKalkan), Math.max(2, Math.round(2.5 * this.olcek)));
    }
    bar.ciz(c, iz.yer.x - bar.en / 2, barY, [{ oran: iz.can, iz: iz.hayalet, renk: elit ? 'turuncu' : 'kirmizi' }]);
  }

  /** Kara Delik'te ölenler küçülüp dönerek içine girer. */
  private yutulanlar(c: CanvasRenderingContext2D, dt: number): void {
    const orta = this.delikYeri;
    for (const iz of this.izler.values()) {
      const y = iz.yutuluyor;
      if (!y) continue;
      const p = (y.gecen += dt) / 0.55;
      if (p >= 1) {
        delete iz.yutuluyor;
        continue;
      }
      c.save();
      c.translate(iz.yer.x + (orta.x - iz.yer.x) * p * p, iz.yer.y + (orta.y - iz.yer.y) * p * p);
      c.rotate(p * p * 4);
      c.scale(1 - p, 1 - p);
      c.drawImage(y.resim, -y.resim.width / 2, -y.resim.height / 2);
      c.restore();
    }
  }

  private mermiCiz(c: CanvasRenderingContext2D, g: Goruntu, m: Goruntu['mermiler'][number], saniye: number, gecen: number): void {
    if (m.yol < 0) return; // Sırası gelmemiş füze
    const oyuncudan = m.kaynak === OYUNCU;
    const bas = oyuncudan ? this.filo.ana.burun(saniye) : (this.gemiYeri(m.kaynak, saniye) ?? this.izler.get(m.kaynak)?.yer);
    const son = this.gemiYeri(m.hedef, saniye) ?? this.izler.get(m.hedef)?.yer;
    if (!bas || !son) return;
    const yol = Math.min(1, m.yol + gecen * mermiHizi(m));
    const efekt = m.yetenek && skillEfekti(m.yetenek).mermi;
    if (m.yetenek && skillEfekti(m.yetenek).ozel === 'hat') return; // Tek büyük mermi olarak çizilir
    if (efekt) {
      const kaynak = this.skill.al(efekt.resim);
      if (!kaynak) return;
      if (efekt.nisan) this.nisan(c, son, 0.85 + 0.5 * (1 - yol) ** 2, saniye, Math.min(1, yol * 5));
      // Kavisli gidenler sırayla üstten ve alttan dolanır.
      const { x, y, aci } = kavisliYol(bas, son, yol, (efekt.kavis ?? 0) * this.olcek * [-1, 0.8, -0.5, 1, -0.75, 0.5][m.id % 6]!);
      c.save();
      c.translate(x, y);
      c.rotate(aci);
      c.drawImage(kaynak.resim, -kaynak.resim.width * 0.7, -kaynak.resim.height / 2);
      c.restore();
      return;
    }
    if (m.yetenek === 'hayalet_kopya') {
      bas.x += KOPYA_YERI.x * this.olcek;
      bas.y += KOPYA_YERI.y * this.olcek;
    }
    const resim = oyuncudan ? this.r.mermi[g.sinif] : m.kaynak === SIFACI ? this.r.sifaMermisi : m.kaynak === GUCLENDIRICI ? this.r.gucMermisi : m.kaynak === YAGMACI ? this.r.yagmaMermisi : this.sektor!.mermi;
    c.drawImage(resim, bas.x + (son.x - bas.x) * yol - resim.width / 2, bas.y + (son.y - bas.y) * yol - resim.height / 2);
  }

  private efektCiz(c: CanvasRenderingContext2D, e: Efekt): void {
    if (e.gecen < 0) return; // Sırası gelmedi
    const kaynak = typeof e.resim === 'string' ? this.skill.al(e.resim) : { resim: e.resim, kare: e.kare };
    if (!kaynak) return;
    const { resim, kare: kareSayisi } = kaynak;
    const p = e.gecen / e.sure;
    const kareEni = resim.width / kareSayisi;
    const kare = Math.min(kareSayisi - 1, Math.floor(p * kareSayisi));
    const boy = (e.boy || kareEni) * (e.buyu ? 0.25 + p : 1);
    const yukseklik = (boy * resim.height) / kareEni;
    c.globalAlpha = (kareSayisi === 1 ? Math.max(0, 1 - p) : 1) * (this.azalt ? 0.6 : 1);
    c.drawImage(resim, kare * kareEni, 0, kareEni, resim.height, e.x - boy / 2 + (e.hiz?.x ?? 0) * e.gecen, e.y - yukseklik / 2 + (e.hiz?.y ?? 0) * e.gecen, boy, yukseklik);
    c.globalAlpha = 1;
  }
  private skillEfektiEkle({ resim, sure }: { resim: EfektResmi; sure: number }, yer: Nokta): void {
    this.efektler.push({ resim, kare: 1, boy: 0, ...yer, gecen: 0, sure });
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

  /** Skill sürdükçe geminin, düşmanların ortasının ya da her düşmanın üstünde duran görsel. */
  private duranEfektler(c: CanvasRenderingContext2D, g: Goruntu, id: Aktif, saniye: number): void {
    const { gemide, alanda, dusmanda } = skillEfekti(id);
    if (dusmanda?.resim === 'ates') for (const d of g.dusmanlar) if (d.giris >= 1) this.alev(c, this.izler.get(d.id)!.yer, this.resmi(d).height, saniye, d.id);
    const duran = gemide ?? alanda;
    const kaynak = duran && this.skill.al(duran.resim);
    if (!kaynak) return;
    const { x, y } = gemide ? this.filo.ana.merkez(saniye) : this.dusmanOrtasi(g);
    const suzul = (duran.suzul ?? 0) * Math.sin(saniye * 3);
    c.globalAlpha = duran.alfa * (0.88 + 0.12 * Math.sin(saniye * 6)) * (this.azalt ? 0.6 : 1);
    c.drawImage(kaynak.resim, x + (duran.dx ?? 0) * this.olcek - kaynak.resim.width / 2, y + ((duran.dy ?? 0) + suzul) * this.olcek - kaynak.resim.height / 2);
    c.globalAlpha = 1;
  }

  /** Görünen düşmanların ortası, hiç yoksa düşman alanının ortası. */
  private dusmanOrtasi(g: Goruntu): Nokta {
    const yerler = g.dusmanlar.filter((d) => d.giris >= 1).map((d) => this.yuvaYeri(d.yuva));
    if (yerler.length === 0) return this.delikYeri;
    return { x: yerler.reduce((t, n) => t + n.x, 0) / yerler.length, y: yerler.reduce((t, n) => t + n.y, 0) / yerler.length };
  }

  /** Gemiyi etkileyen her güçlendirme kenarına ince bir çizgi ekler. Aynı renk iki kez çizilmez. */
  private guclendirmeCizgileri(g: Goruntu, etkinler: readonly Aktif[]): string[] {
    const renkler = etkinler.flatMap((id) => skillEfekti(id).cizgi ?? []);
    return [...new Set(g.guclu ? [GUC_RENGI, ...renkler] : renkler)];
  }

  private kacisiYurut(acik: boolean, saniye: number, dt: number): void {
    this.kacis += ((acik ? 1 : 0) - this.kacis) * Math.min(1, dt * 7);
    this.filo.ana.suzulme = this.suzulmeAni(saniye);
  }
  private suzulmeAni(saniye: number): number {
    return this.kacis > 0.02 ? Math.sin(saniye * 6.5) * 26 * this.kacis : 0;
  }
  /** Nihai skilde gemilerin arkası kararır, efekt ve gemiler parlak kalır. Adı sol altta kısa süre yazar. */
  private karart(c: CanvasRenderingContext2D, saniye: number): void {
    const k = this.karartma;
    if (!k) return;
    const p = (saniye - k.bas) / k.sure;
    if (p >= 1) {
      this.karartma = null;
      return;
    }
    const alfa = Math.min(1, p * 8, (1 - p) * 4);
    c.globalAlpha = k.guc * alfa;
    c.fillStyle = '#02030a';
    c.fillRect(-20 * this.olcek, -20 * this.olcek, c.canvas.width + 40 * this.olcek, c.canvas.height + 40 * this.olcek);
    c.globalAlpha = 1;
  }
  private nihaiAdi(c: CanvasRenderingContext2D, saniye: number): void {
    const k = this.karartma;
    if (!k) return;
    const p = (saniye - k.bas) / k.sure;
    const o = this.olcek;
    c.globalAlpha = Math.max(0, Math.min(1, p * 10, (1 - p) * 5));
    this.yaz(c, this.t(`yetenek.${k.id}`).toLocaleUpperCase(this.dil), (150 - 14 * Math.max(0, 1 - p * 9)) * o, 156 * o, 22, '#ffffff', 'left', 5);
    c.globalAlpha = 1;
  }

  /** Hedefin üstündeki kırmızı nişan. */
  private nisan(c: CanvasRenderingContext2D, yer: Nokta, kat: number, saniye: number, alfa: number): void {
    const resim = this.skill.al('hedef')?.resim;
    if (!resim) return;
    c.save();
    c.translate(yer.x, yer.y);
    c.rotate(Math.sin(saniye * 1.6) * 0.35);
    c.globalAlpha = alfa * (this.azalt ? 0.6 : 1);
    c.drawImage(resim, (-resim.width / 2) * kat, (-resim.height / 2) * kat, resim.width * kat, resim.height * kat);
    c.restore();
  }
  /** Hedef İşaretle: nişan işaretli düşmanla birlikte gider. */
  private isaret(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    const yer = g.isaretli !== null && g.sonuc === 'suruyor' && this.izler.get(g.isaretli)?.yer;
    if (yer) this.nisan(c, yer, (g.boss ? 1.5 : 1) * (1 + 0.06 * Math.sin(saniye * 5)), saniye, 0.9);
  }

  /** Delici Mermi: tek büyük mermi hattı boydan boya geçer, sayılar değdikçe çıkar. */
  private hatMermileri(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    const bas = this.filo.ana.burun(saniye);
    const orta = this.dusmanOrtasi(g);
    const ilkX = ayar.yerlesim.yuvalar[0]!.x * this.olcek;
    this.hatlar = this.hatlar.filter(({ id, bas: an }) => {
      const kaynak = this.skill.al(skillEfekti(id).resim!);
      if (!kaynak) return true;
      const { resim } = kaynak;
      const x = bas.x + (ilkX - bas.x) * (saniye - an) * mermiHizi({ yetenek: id });
      const aci = Math.atan2(orta.y - bas.y, orta.x - bas.x);
      c.save();
      c.translate(x, bas.y + (x - bas.x) * Math.tan(aci));
      c.rotate(aci);
      c.globalAlpha = this.azalt ? 0.6 : 1;
      c.drawImage(resim, -resim.width * 0.85, -resim.height / 2);
      c.restore();
      return x - resim.width < c.canvas.width;
    });
  }

  /** Yıldız Delen: namluda dolan ışık, hedefi delip ekranın sonuna giden ışın, hedefte yıldız patlaması. */
  private devIsin(c: CanvasRenderingContext2D, saniye: number): void {
    if (!this.isin) return;
    const { id, bas: an, hedef } = this.isin;
    const hal = isinHali(saniye - an, aktifTanimi(id).gecikme ?? 0);
    const [isin, yildiz] = [this.skill.al(skillEfekti(id).resim!)?.resim, this.skill.al('yildiz_vurus')?.resim];
    const son = this.izler.get(hedef)?.yer;
    if (!hal || !isin || !yildiz || !son) {
      if (!hal) this.isin = null;
      return;
    }
    const o = this.olcek;
    const bas = this.filo.ana.burun(saniye);
    c.save();
    c.translate(bas.x, bas.y);
    c.rotate(Math.atan2(son.y - bas.y, son.x - bas.x));
    const uzak = Math.hypot(son.x - bas.x, son.y - bas.y);
    const kiv = (x: number, kat: number, alfa: number) => {
      c.globalAlpha = alfa * (this.azalt ? 0.6 : 1);
      c.drawImage(yildiz, x - (yildiz.width * kat) / 2, (-yildiz.height * kat) / 2, yildiz.width * kat, yildiz.height * kat);
    };
    if (hal.kalinlik > 0) {
      const boy = isin.height * (hal.kalinlik * (0.94 + 0.06 * Math.sin(saniye * 60)));
      // Görselin saydam uçları kesilir, parçalar bir piksel üst üste biner: arada çizgi kalmaz.
      const kes = Math.ceil(isin.width * 0.05);
      const en = isin.width - 2 * kes;
      const akis = (saniye * 900 * o) % (2 * en);
      c.save();
      c.beginPath();
      c.rect(0, -boy, c.canvas.width, boy * 2);
      c.clip();
      c.globalAlpha = Math.min(1, hal.kalinlik * 2) * (this.azalt ? 0.7 : 1);
      // Komşu parçalar birbirinin aynadaki eşidir, ek yerinde kopukluk olmaz.
      for (let x = akis - 2 * en, i = 0; x < c.canvas.width; x += en - 1, i++) {
        c.save();
        c.translate(x + (i % 2 ? en : 0), 0);
        if (i % 2) c.scale(-1, 1);
        c.drawImage(isin, kes, 0, en, isin.height, 0, -boy / 2, en, boy);
        c.restore();
      }
      c.restore();
      kiv(uzak, 0.45 + 0.55 * hal.kalinlik, Math.min(1, hal.kalinlik * 1.6));
    }
    // Namludaki ışık dolarken büyür, ışın söndükçe küçülür.
    kiv(4 * o, (hal.kalinlik > 0 ? 0.32 * hal.kalinlik : 0.08 + 0.26 * hal.dolum) * (0.9 + 0.1 * Math.sin(saniye * 50)), 1);
    c.restore();
  }

  /** Isı Dalgası: gemiden düşmanlara art arda giden yaylar. */
  private isiDalgasi(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    const kaynak = this.skill.al('isi_dalgasi');
    if (!kaynak) return;
    const [bas, son] = [this.filo.ana.burun(saniye), this.dusmanOrtasi(g)];
    for (const faz of [0, 0.5]) {
      const p = (saniye / 1.1 + faz) % 1;
      const kat = 0.6 + p * 0.9;
      const [en, boy] = [kaynak.resim.width * kat, kaynak.resim.height * kat];
      c.globalAlpha = Math.min(1, p * 5, (1 - p) * 4) * (this.azalt ? 0.6 : 1);
      c.drawImage(kaynak.resim, bas.x + (son.x - bas.x) * p - en / 2, bas.y + (son.y - bas.y) * p - boy / 2, en, boy);
    }
    c.globalAlpha = 1;
  }

  /** Kara Delik düşmanların ortasında açılır. Boss örtülmesin diye onun önünde açılır. */
  private get delikYeri(): Nokta {
    const yerler = ayar.yerlesim.yuvalar.slice(0, 4).map((_, i) => this.yuvaYeri(i));
    const bossVar = this.g?.dusmanlar.some((d) => dusmanVerisi.tipler[d.tip].boss);
    const kayma = this.g?.boss ? 170 : bossVar ? 70 : 0;
    return { x: yerler.reduce((t, n) => t + n.x, 0) / yerler.length - kayma * this.olcek, y: yerler.reduce((t, n) => t + n.y, 0) / yerler.length };
  }
  private deligiYurut(acik: boolean, saniye: number, dt: number): void {
    if (acik && this.delik?.bitis !== null) this.delik = { bas: saniye, bitis: null };
    else if (!acik && this.delik?.bitis === null) this.delik.bitis = saniye;
    this.cekim += ((acik ? 1 : 0) - this.cekim) * Math.min(1, dt * (acik ? 3 : 7));
  }
  private karaDelik(c: CanvasRenderingContext2D, saniye: number): void {
    if (!this.delik) return;
    const kare = karaDelikKaresi(this.delik.bas, this.delik.bitis, saniye, this.azalt);
    if (kare === null) {
      this.delik = null;
      return;
    }
    const kaynak = this.skill.al('kara_delik');
    if (!kaynak) return;
    const { x, y } = this.delikYeri;
    const en = kaynak.resim.width / kaynak.kare;
    const boy = kaynak.resim.height;
    if (this.azalt) c.globalAlpha = 0.6;
    c.drawImage(kaynak.resim, kare * en, 0, en, boy, x - en / 2, y - boy / 2, en, boy);
    c.globalAlpha = 1;
  }

  /** Çift Lazer: burundan hedefe iki yeşil ışın. */
  private lazerler(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    const hedef = g.dusmanlar.find((d) => d.giris >= 1);
    const son = hedef && this.izler.get(hedef.id)?.yer;
    if (!son) return;
    const bas = this.filo.ana.burun(saniye);
    c.save();
    c.lineCap = 'round';
    for (const yan of [-6, 6]) {
      for (const [kalin, renk] of [[9, `${LAZER_RENGI}44`], [4, LAZER_RENGI], [1.6, '#f2ffe8']] as const) {
        c.strokeStyle = renk;
        c.lineWidth = kalin * this.olcek * (0.85 + 0.15 * Math.sin(saniye * 40));
        c.beginPath();
        c.moveTo(bas.x - 8 * this.olcek, bas.y + yan * this.olcek);
        c.lineTo(son.x, son.y + yan * 0.5 * this.olcek);
        c.stroke();
      }
    }
    const vurus = this.skill.al('lazer_vurus')?.resim;
    if (vurus) {
      const kat = 0.8 + 0.3 * Math.abs(Math.sin(saniye * 27));
      const [en, boy] = [vurus.width * kat, vurus.height * kat];
      c.globalAlpha = 0.75 + 0.25 * Math.sin(saniye * 53);
      c.drawImage(vurus, son.x - en * 0.65, son.y - boy / 2, en, boy);
    }
    c.restore();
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
    const yaz: Yaz = (metin, x, y, boy, renk, hiza, kenar) => this.yaz(c, metin, x, y, boy, renk, hiza, kenar);
    this.panel.ciz(c, g, saniye, dt, yaz);
    this.bolum.ciz(c, g, saniye, yaz);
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
      if (boss.tip === 'boss') {
        const ikonlar = g.bossDurumlari.filter((durum) => durum !== 'patlama').map((durum) => this.r.durum[durum]);
        this.boss.bariCiz(c, g, this.t(`dusman.${bossKunyesi(oda).ad}` as Anahtar), yaz, saniye, dt, ikonlar);
      } else {
        const kunye = sektorler[oda.sektor - 1]![boss.tip === 'ortaboss' ? 'ortaboss' : 'miniboss'];
        const bar = this.r.bar.miniboss;
        const { can, hayalet } = this.izler.get(boss.id)!;
        const x = en / 2 - bar.en / 2;
        bar.ciz(c, x, 2 * o, [{ oran: can, iz: hayalet, renk: 'turuncu' }]);
        this.yaz(c, this.t(`dusman.${kunye.ad}` as Anahtar), en / 2, bar.boy + 11 * o, 11, '#ffd9d2');
        g.bossDurumlari.forEach((durum, i) => c.drawImage(this.r.durum[durum], x + bar.en + (4 + i * 18) * o, 8 * o));
      }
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
    const { yuvalar, yuvaCikisi, bossYavrulari } = ayar.yerlesim;
    const y = [...yuvalar, ...yuvaCikisi, ...bossYavrulari][yuva]!;
    return { x: y.x * this.olcek, y: y.y * this.olcek };
  }
  /** Bossun açtığı kapıdan mı gelir? */
  private kapidanMi(yuva: number): boolean {
    return yuva >= ayar.yerlesim.yuvalar.length + ayar.yerlesim.yuvaCikisi.length;
  }
  /** Çağrılan düşman sağdan değil, çağıranın içinden çıkar. */
  private cikisYeri(yuva: number): Nokta | null {
    if (yuva < ayar.yerlesim.yuvalar.length) return null;
    if (this.kapidanMi(yuva)) return { x: KAPI_X * this.olcek, y: this.yuvaYeri(yuva).y };
    const ana = this.g?.dusmanlar.find((d) => d.tip === 'yuva');
    return (ana && this.izler.get(ana.id)?.yer) ?? this.yuvaYeri(2);
  }
  private resmi(d: Pick<Goruntu['dusmanlar'][number], 'tip'>): DusmanResmi['resim'] {
    return this.sektor!.dusman[d.tip === 'boss' ? 'miniboss' : d.tip].resim;
  }
  private sapma(miktar: number): number {
    return (Math.random() - 0.5) * miktar * this.olcek;
  }
  private efektEkle(resim: HTMLCanvasElement, yer: Nokta, sure: number): void {
    this.efektler.push({ resim, kare: 1, boy: resim.width, ...yer, gecen: 0, sure });
  }
  private yaziEkle(metin: string, renk: string, boy: number, yer: Nokta, sure = YAZI_SURESI, kenar?: number): void {
    this.yazilar.push({ metin, renk, boy, ...yer, gecen: 0, sure, ...(kenar && { kenar }) });
  }
  private yaz(c: CanvasRenderingContext2D, metin: string, x: number, y: number, boy: number, renk: string, hiza: CanvasTextAlign = 'center', kenar = 3): void {
    c.font = `700 ${boy * this.olcek}px "Segoe UI", system-ui, sans-serif`;
    c.textAlign = hiza;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = kenar * this.olcek;
    c.strokeStyle = kenar > 3 ? '#000000' : '#030814d0';
    c.strokeText(metin, x, y);
    c.fillStyle = renk;
    c.fillText(metin, x, y);
  }
}
