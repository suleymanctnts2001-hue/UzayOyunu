import { konum } from '../mantik/organik';
import { bolumBul, zorlukAdi, type Bolum } from '../mantik/bolum';
import { salinim } from '../mantik/hareket';
import { DESTEKLER, type Destek } from '../mantik/destek';
import type { Goruntu } from '../mantik/oyun';
import { DESTEK_KIMLIGI, girisSuresi, GUCLENDIRICI, mermiHizi, OYUNCU, SIFACI, TANK, YAGMACI, type BossDurumu, type SektorEtkisi } from '../mantik/savas';
import { bossKunyesi, type Kademe } from '../mantik/bossSavasi';
import { TITAN_ZAMANI } from '../mantik/titanSkilleri';
import gezegenVerisi from '../veri/gezegenSavasi.json';
import yildizYiyen from '../veri/yildizYiyen.json';
import { sayiYaz, sureYaz, yuzdeYaz, type Anahtar, type Cevir, type Dil } from '../dil';
import type { Kare } from '../pencere/kanallar';
import dusmanVerisi from '../veri/dusmanlar.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { agac, agacAktifleri, aktifTanimi, type Aktif } from '../mantik/yetenek';
import { bossOdasiMi } from '../mantik/sesler';
import { KapiSahnesi, yaratikli } from './karaDelik';
import { organikMi, organikOnde, OrganikSahnesi } from './organikSahne';
import { AvSahnesi } from './korsanAvi';
import korsan from '../veri/korsan.json';
import karaDelik from '../veri/karaDelik.json';
import { EtkinlikSahnesi } from './yildizYiyen/sahne';
import { SINIFLAR, type Sinif } from '../mantik/kayit';
import siniflar from '../veri/siniflar.json';
import type { Filo, Yerlesim } from './filo';
import { onYuz, boyutlandir, gorselYukle, renkCevir, siluet, tuvalAc } from './gorseller';
import { Bar } from './barlar';
import { BolumGostergesi } from './bolumGostergesi';
import { NisanLazeri } from './nisanLazeri';
import { TamirCizimi } from './tamirCizimi';
import { OyuncuPaneli, type PanelParcasi, type Yaz } from './oyuncuPaneli';
import type { BossKati } from './bossSkilleri';
import { BossCizimi, KADEME_RENGI } from './bossCizimi';
import { GezegenCizimi } from './gezegenCizimi';
import { gezegenSavasiMi } from '../mantik/gezegenSavasi';
import { KAPI_X } from './bossSkilleri';
import { BOSS_BARI, bosSektor, sektorSahnesiYukle, type DusmanResmi, type SahneTipi, type SektorSahnesi } from './sektorSahnesi';
import { efektSiniri, EfektResimleri, vurusDagilimi, karaDelikKaresi, kavisliYol, sarsintiKaymasi, simsek, skillEfekti, isinHali, isinlanmaHali, GECIS_SURESI, type EfektResmi, type Katman, type Nokta, type SkillEfekti } from './skillEfektleri';
import { Carpismalar, govdeIsigi, ortakRenk } from './carpisma';
import { MermiYolu, temasNoktasi } from './mermiYolu';
import { Dronlar, EN_COK_DRON } from './dronlar';
import { yetenekIkonu } from './yetenekYazisi';

interface Efekt {
  /** Ad verilirse skill efektidir, görseli ortak depodan gelir. */
  resim: (CanvasImageSource & { width: number; height: number }) | EfektResmi;
  kare: number; // Yatay dizideki kare sayısı
  boy: number; // 0 ise görselin kendi eni
  buyu?: boolean;
  /** Saniyedeki kayması. */
  hiz?: Nokta;
  /** `katli`: büyük ve soluk hâli hedefin arkasında, küçük ve parlak hâli önünde. */
  kat?: Katman | 'katli';
  /** Bizim gemiye bağlı efekt: yeri geminin merkezine göredir, onunla gider ve onun derinliğinde çizilir. */
  gemi?: number;
  /** Düşmanların arasında, yüksekliğine göre sıralanır. */
  derin?: boolean;
  /** Vurduğu düşman: efekt onun derinliğinde çizilir, öndeki gemi üstünü örter. */
  hedef?: number;
  /** Görselin kendi boyuna oranı. */
  oran?: number;
  /** Belirip durur, sonra söner. */
  tut?: boolean;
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
  /** Yakın gelen vuruşları toplayan sayının ham değeri. */
  toplam?: number;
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
const IZ_RENKLERI = [['255,157,30', '255,207,102'], ['110,170,255', '223,233,247'], ['224,99,42', '235,160,108']] as const;
const SKIL_ADI = ['etkinlik.normal', 'etkinlik.ozel', 'etkinlik.rage'] as const satisfies Anahtar[];
const YAZI_SURESI = 0.8;
const HASAR_KENARI = 4;
/** Alt sıradaki sandık, altın ve bölüm yazısının yüksekliği, şerit pikseli. */
const SAYAC_Y = 202;
const YAZI_X = 470; // Bizim gemilerle düşmanların arasındaki boşluk
/** Gemilerin üstündeki ince can barları, şerit pikseli. */
const DUSMAN_BARI = { en: 40, genisEn: 54, genisGemi: 98, boy: 4, renk: '#f05248', acik: '#ff988e', bos: '#26141a' };
const KALKAN_BARI = { boy: 4, renk: '#4cc3ff', acik: '#bdf0ff', bos: '#0e1c34' };
const DESTEK_BARI = { en: 46, boy: 5, renk: '#54e082', acik: '#9affc8', bos: '#0e281c' };
/** Üst çubuktaki sandıkların ortası: normal, boss. */
const SANDIK_X = { normal: 734, boss: 783 } as const;
const ALTIN_X = 864;
const DESTEK_BAR_YERI = 30; // Barın, desteğin merkezine uzaklığı
const HASAR = { normal: '#ffffff', kritik: '#ffdc50', alinan: '#ff7869', sifa: '#78f596' } as const;
/** Beyaz iz canın arkasından yavaşça gelir. */
const izle = (iz: number, can: number, dt: number) => (iz <= can ? can : iz + (can - iz) * Math.min(1, dt * 2.5));
/** Yeteneklerin rengi: normal atış beyaz ve mavi, kritik sarı, yetenek pembedir. */
const YETENEK_RENGI = '#ff6bf2';
const YETENEK_IKONLARI: Partial<Record<Aktif, string>> = Object.fromEntries(SINIFLAR.flatMap((s) => agacAktifleri(agac(s)).map((id) => [id, yetenekIkonu(s, id)])));
/** Hayalet Kopya'nın ana gemiye göre yeri, şerit pikseli. */
const ON_YUZ = 0.5; // Saran efektin yakın yüzü, içindeki düşman seçilsin
/** Kavisli mermilerin sırayla izlediği yaylar: eksi üstten (uzaktan), artı alttan (yakından). */
const DOLANMA = [-1, 0.8, -0.5, 1, -0.75, 0.5];
const yukaridanDolanir = (m: Goruntu['mermiler'][number]) => !!m.yetenek && !!skillEfekti(m.yetenek).mermi?.kavis && DOLANMA[m.id % DOLANMA.length]! < 0;
const KOPYA_YERI = { x: 26, y: -34 };
const LAZER_RENGI = '#7dff5a';
/** Güçlendirici'nin yolladığı güç: şifa mermisinin altın renklisi. */
const GUC_RENGI = '#ffc64a';
const BOZMA_SURESI = 2.6; // Mor dalganın yolu, saniye
const YANMA_RENGI = '#ff9a3d';
const ZEHIR_RENGI = '#8dff5e';
/** Taret Kur'un taretinin yeri, şerit birimi. */
const TARET_YERI = { x: 420, y: 138 };
/** Nihai skillin adı en çok bu kadar görünür. */
const AD_SURESI = 1.9;
const SIMSEK_SURESI = 0.24;

/** Ön sıradaki ve arkadaki düşmanların ortası. */
const ortaX = ({ yuvalar }: Yerlesim) => yuvalar.slice(0, 4).reduce((t, y) => t + y.x, 0) / 4;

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
      kucuk('materyal/altin.png', 17),
      kucuk('efektler/guc.png', 110),
      kucuk('sandiklar/normal_kucuk_64.png', 28),
      kucuk('sandiklar/boss_kucuk_64.png', 27),
      gorselYukle('efektler/patlama_8kare.png'),
    ]);
  const bossVurusu = await Promise.all(['kritik', 'buz', 'zehir', 'ates', 'bosluk'].map((ad) => kucuk(`efektler/${ad}.png`, 140)));
  const durumlar = await Promise.all(Object.entries(DURUM_IKONU).map(async ([ad, dosya]) => [ad, await kucuk(`durum/${dosya}.png`, 16)] as const));
  const mermi = Object.fromEntries(await Promise.all(SINIFLAR.map(async (s) =>
    [s, await kucuk(siniflar[s].mermi.gorsel, siniflar[s].mermi.genislik)] as const))) as Record<Sinif, HTMLCanvasElement>;
  const minibossBari = await Bar.yukle('cerceve_miniboss', [['turuncu']], BOSS_BARI * 0.88 * olcek);
  const sandikIsigi = (renk: string) => {
    const [tuval, c] = tuvalAc(48 * olcek, 40 * olcek);
    const g = c.createRadialGradient(24 * olcek, 20 * olcek, 0, 24 * olcek, 20 * olcek, 20 * olcek);
    g.addColorStop(0, renk);
    g.addColorStop(0.45, `${renk}80`);
    g.addColorStop(1, `${renk}00`);
    c.fillStyle = g;
    c.fillRect(0, 0, tuval.width, tuval.height);
    return tuval;
  };
  return {
    bossVurusu,
    minibossBari,
    sandikIsigi: { var_: sandikIsigi('#ffbe46'), dolu: sandikIsigi('#ff5a46') },
    gucMermisi: renkCevir(sifaMermisi, 'hue-rotate(-62deg) saturate(2) brightness(1.35)'),
    bozmaDalgasi: renkCevir(await kucuk('efektler/mermi/sok_dalgasi.png', 62), 'hue-rotate(72deg) saturate(1.8)'),
    yagmaMermisi: await kucuk('efektler/mermi/agir_mermi.png', 26),
    mermi, ates, vurusMavi, vurusTuruncu, kritik, namlu, sifaMermisi, sifaIsigi, kalkan, altin, isilti, sandik: { normal: normalSandik, boss: bossSandik }, patlama,
    durum: Object.fromEntries(durumlar) as Record<BossDurumu | SektorEtkisi, HTMLCanvasElement>,
  };
}

/** Çizilen sahne. Şerit bütün ekranı, Yetenekler'deki önizleme dar bir parçayı kullanır. */
export interface Sahne {
  genislik: number;
  yerlesim: Yerlesim;
  /** Yalnızca savaş: oyuncu paneli, sandıklar, bölüm ve boss barı yoktur. */
  yalin: boolean;
}
/** Önizlemede pasifin değeri kaç saniye yazar? */
const ETKI_SURESI = 2.6;
const SERIT: Sahne = { genislik: ayar.genislik, yerlesim: ayar.yerlesim, yalin: false };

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
  private hatlar: { id: Aktif; bas: number; cikis: Nokta; aci: number }[] = [];
  private readonly yol = new MermiYolu();
  /** Savaşın bittiği an ve gemilerin o andaki yeri: yoldaki skiller uçup giden gemiyi kovalamaz. */
  private bitis: { an: number; yerler: Map<number, Nokta> } | null = null;
  /** Düşmanların ortası, biri ölünce sıçramadan kayar. */
  private orta: Nokta | null = null;
  private simdi = 0;
  /** Nihai skilde kararan zemin ve skillin adı. */
  private karartma: { id: Aktif; bas: number; guc: number; sure: number } | null = null;
  /** Geri Çekiliş'in 0-1 yumuşak hâli. */
  private geri = 0;
  /** Çakan şimşekler: iki nokta arasında gerilip hızla söner. */
  private simsekler: { bas: Nokta; son: Nokta; boy: number; gecen: number; ters: boolean }[] = [];
  private sonYildirim = 0;
  private isinlanma: { an: number; hedef: number } | null = null;
  private gecis: { id: Aktif; an: number } | null = null;
  private miknatis: { id: Aktif; an: number } | null = null;
  /** Hedeften gemiye akan can. */
  private akislar: { hedef: number; an: number }[] = [];
  /** Süren skillerin başladığı an. */
  private readonly baslama = new Map<Aktif, number>();
  private azalt = false;
  private sarsintiAcik = true;
  private readonly skill: EfektResimleri;
  private readonly bosslar: BossCizimi;
  /** Gezegen savaşına ilk girişte kurulur, çıkınca bırakılır. */
  private gezegen: GezegenCizimi | null = null;
  /** Kalkancının kalkanındaki vuruş parlaması. */
  private readonly kalkanParlamasi = new Map<number, number>();
  private readonly golgeler = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  private gelisAni = 0;
  /** Yıldız Yiyen'in sahnesi, ilk açılışta yüklenir. */
  private etkinlikSahnesi: EtkinlikSahnesi | Promise<void> | null = null;
  /** Kara Delik Geçidi'nin sahnesi, ilk girişte yüklenir. */
  private kapiSahnesi: KapiSahnesi | Promise<void> | null = null;
  /** Korsan avının sahnesi, ilk çıkışta yüklenir. */
  private avSahnesi: AvSahnesi | Promise<void> | null = null;
  /** 2. galaksinin sahnesi, aşama değişince yenisi yüklenir. */
  private organikSahnesi: OrganikSahnesi | null = null;
  private organikIstenen = '';
  private izler = new Map<number, DusmanIzi>();
  private efektler: Efekt[] = [];
  private yazilar: Yazi[] = [];
  /** Zorluk açılınca ortada büyüyen yazı. */
  private kutlama: { metin: string; bas: number } | null = null;
  /** Ayar: satın alınan kaplama ve iz görünsün mü. */
  korsanGorunumu = true;
  /** Şeride göre kaymalar: ana geminin ve düşmanların. */
  private readonly fark: { x: number; dusman: number };
  private readonly sayi: Intl.NumberFormat;
  private duyuru: { metin: string; bitis: number } | null = null;

  private constructor(
    private readonly r: Awaited<ReturnType<typeof resimleriYukle>>,
    private readonly filo: Filo,
    private readonly dronlar: Dronlar,
    private readonly panel: OyuncuPaneli | null,
    private readonly bolum: BolumGostergesi | null,
    private readonly tamir: TamirCizimi,
    private readonly lazer: NisanLazeri,
    private readonly carpma: Carpismalar,
    private readonly olcek: number,
    private readonly t: Cevir,
    private readonly dil: Dil,
    private readonly sahne: Sahne,
  ) {
    this.fark = { x: sahne.yerlesim.oyuncu.x - ayar.yerlesim.oyuncu.x, dusman: ortaX(sahne.yerlesim) - ortaX(ayar.yerlesim) };
    this.skill = new EfektResimleri(olcek);
    this.bosslar = new BossCizimi(olcek, t);
    this.sayi = new Intl.NumberFormat(dil);
  }

  ayarla({ efektAzalt, sarsinti, korsanGorunumu = true }: { efektAzalt: boolean; sarsinti: boolean; korsanGorunumu?: boolean }): void {
    this.korsanGorunumu = korsanGorunumu;
    this.azalt = this.tamir.azalt = this.lazer.azalt = this.carpma.azalt = efektAzalt;
    this.sarsintiAcik = sarsinti;
    if (this.etkinlikSahnesi instanceof EtkinlikSahnesi) this.etkinlikSahnesi.azalt = efektAzalt;
    if (this.kapiSahnesi instanceof KapiSahnesi) this.kapiSahnesi.azalt = efektAzalt;
    if (this.avSahnesi instanceof AvSahnesi) this.avSahnesi.azalt = efektAzalt;
    if (this.organikSahnesi) this.organikSahnesi.azalt = efektAzalt;
  }

  static async yukle(filo: Filo, olcek: number, t: Cevir, dil: Dil, sahne = SERIT): Promise<SavasCizimi> {
    const [r, dronlar, panel, bolum, tamir, lazer, carpma] = await Promise.all([resimleriYukle(olcek), Dronlar.yukle(olcek),
      sahne.yalin ? null : OyuncuPaneli.yukle(olcek, YETENEK_IKONLARI, t, dil), sahne.yalin ? null : BolumGostergesi.yukle(olcek, t, dil), TamirCizimi.yukle(olcek, t), NisanLazeri.yukle(olcek), Carpismalar.yukle(olcek)]);
    return new SavasCizimi(r, filo, dronlar, panel, bolum, tamir, lazer, carpma, olcek, t, dil, sahne);
  }

  /** Yeni sektörün görselleri gelene kadar eskisi çizilir. */
  private sektoruHazirla({ sektor, zorluk, yer }: Bolum): void {
    const anahtar = yer ? 1 : zorluk * 10 + sektor;
    if (this.yuklenen === anahtar) return;
    this.yuklenen = anahtar;
    void (yer ? bosSektor(sektor, this.olcek) : sektorSahnesiYukle(sektor, zorluk, this.olcek, this.sahne.yerlesim.dusmanOlcegi, this.sahne.yalin)).then((s) => {
      if (this.yuklenen === anahtar) this.sektor = s;
    });
  }

  /** 2. galaksideki aşamanın sahnesi. 1. galaksiye dönünce bellekten çıkar. */
  private organigiHazirla({ yer }: Bolum): void {
    const anahtar = yer ? `${yer.gezegen}/${yer.asama}` : '';
    if (this.organikIstenen === anahtar) return;
    this.organikIstenen = anahtar;
    if (!yer) this.organikSahnesi = null;
    else void OrganikSahnesi.yukle(yer.gezegen, yer.asama, this.olcek, this.t).then((s) => {
      if (this.organikIstenen !== anahtar) return;
      s.azalt = this.azalt;
      this.organikSahnesi = s;
      if (this.g) s.al(this.g, this.simdi);
    });
  }

  /** İmlecin altındaki panel parçası, `x` ve `y` tuval pikselidir. */
  parca(x: number, y: number): PanelParcasi | null {
    for (const tur of ['normal', 'boss'] as const) {
      if (this.panel && Math.abs(x / this.olcek - SANDIK_X[tur] - 5) < 24 && Math.abs(y / this.olcek - 201) < 15) return tur === 'normal' ? 'sandikNormal' : 'sandikBoss';
    }
    if (this.g && this.bolum?.terfide(this.g, x, y)) return 'terfi';
    const parca = this.panel?.parca(x, y);
    const [a, b] = [x / this.olcek, y / this.olcek];
    if (this.panel && !parca && b > 184) return a > 440 && a < 704 ? 'bolum' : a > 806 && a < 876 ? 'altin' : null;
    if (this.panel && this.g && a < 6 + this.g.oyuncuDurumlari.length * 24 && b > 138 && b < 160) return 'etkiler';
    if (parca || !this.g || this.g.sonuc !== 'suruyor') return parca ?? null;
    const sira = this.g.destekler.findIndex((d, i) => {
      const { en, boy } = this.filo.gemiler[d].boyut;
      const m = this.filo.gemiler[d].merkez(performance.now() / 1000);
      return this.g!.destekCanlari[i]! <= 0 && Math.abs(x - m.x) < en / 2 && Math.abs(y - m.y) < boy / 2 + 8 * this.olcek;
    });
    return sira < 0 ? null : sira === 0 ? 'tamir0' : 'tamir1';
  }
  get goruntu(): Goruntu | null {
    return this.g;
  }

  zeminCiz(c: CanvasRenderingContext2D, saniye: number): void {
    if (this.kapi) return this.kapi.zeminCiz(c, saniye);
    if (this.av) return this.av.zeminCiz(c, saniye);
    if (this.etkinlik) return this.etkinlik.sahne.zeminCiz(c, saniye, this.etkinlik.g);
    if (this.gezegen?.zeminCiz(c, saniye)) return;
    if (this.organik) return this.organik.zeminCiz(c, saniye);
    (this.bossOdasi ? this.sektor?.bossHaritasi : this.sektor?.harita)?.ciz(c, saniye);
  }

  /** Sahnesi hazırsa süren etkinlik. */
  private get etkinlik() {
    const g = this.g?.etkinlik;
    return g && this.etkinlikSahnesi instanceof EtkinlikSahnesi ? { g, sahne: this.etkinlikSahnesi } : null;
  }
  private get kapi(): KapiSahnesi | null {
    return this.g?.kapi && this.kapiSahnesi instanceof KapiSahnesi ? this.kapiSahnesi : null;
  }
  private get av(): AvSahnesi | null {
    return this.g?.av && this.avSahnesi instanceof AvSahnesi ? this.avSahnesi : null;
  }
  private get boss(): BossCizimi {
    return this.gezegen ?? this.bosslar;
  }
  /** 2. galaksinin sahnesi, savaş oradaysa ve hazırsa. */
  private get organik(): OrganikSahnesi | null {
    return this.g && !this.g.kapi && !this.g.av && !this.g.etkinlik ? this.organikSahnesi : null;
  }
  /** Etkinlik sahneleri daha akıcı çizilir. Avda yalnızca gemi varken. */
  get akici(): boolean {
    return !!this.etkinlik || !!this.kapi || !!this.av?.akici;
  }
  /** Zemin değişince değişen ad. */
  get zeminAdi(): string {
    return this.av ? 'av' : this.etkinlik || this.kapi ? 'etkinlik' : this.bossOdasi ? 'boss' : this.organik ? this.organik.anahtar : 'sektor';
  }
  private get bossOdasi(): boolean {
    return this.g !== null && bossOdasiMi(this.g);
  }

  al({ goruntu, olaylar }: Kare, saniye: number): void {
    if (this.g?.savasNo !== goruntu.savasNo) {
      this.izler.clear();
      this.delik = this.isin = this.karartma = this.isinlanma = this.gecis = this.miknatis = null;
      this.hatlar = [];
      this.yol.temizle();
      this.carpma.temizle();
      this.etkinlik?.sahne.temizle();
      if (this.kapiSahnesi instanceof KapiSahnesi) this.kapiSahnesi.temizle();
      if (this.avSahnesi instanceof AvSahnesi) this.avSahnesi.temizle();
      this.organikSahnesi?.temizle();
      const { oyuncu } = ayar.yerlesim;
      const durus = goruntu.kapi ? karaDelik.gemi : goruntu.av ? korsan.sahne.oyuncu : oyuncu;
      this.filo.oteleme = { x: durus.x - oyuncu.x, y: durus.y - oyuncu.y };
      this.filo.destekYerleri = goruntu.av ? korsan.sahne : null;
      this.bitis = this.orta = null;
      this.simsekler = [];
      this.akislar = [];
      this.cekim = 0;
      this.filo.sinif = goruntu.sinif;
      this.panel?.yeniSavas();
      if (this.sahne.yalin) this.filo.hazirBekle();
      else this.filo.gir(saniye);
    } else if (this.g.sonuc === 'suruyor' && goruntu.sonuc !== 'suruyor') {
      this.bitis = { an: saniye, yerler: new Map([OYUNCU, ...Object.values(DESTEK_KIMLIGI)].map((k) => [k, this.gemiYeri(k, saniye)!])) };
      this.filo.cik(saniye + (this.gezegen && goruntu.sonuc === 'kazandi' ? gezegenVerisi.sonra - 2.8 : 0), goruntu.sonuc); // Patlayan gezegen izlenir
    }
    this.filo.ana.korsan = this.korsanGorunumu && goruntu.korsanKaplamasi;
    this.filo.ganimetIzi = this.korsanGorunumu && goruntu.korsanIzi;
    for (const tur of ['normal', 'boss'] as const) { // Açılan sandığın simgesi parlar, otomatik açma ekranı bölmez
      if (this.g && goruntu.sandiklar[tur] < this.g.sandiklar[tur]) this.efektEkle(this.r.isilti, { x: SANDIK_X[tur] * this.olcek, y: SAYAC_Y * this.olcek }, 0.7);
    }
    this.tamir.al(this.g, goruntu, saniye);
    this.g = goruntu;
    if (goruntu.etkinlik) this.etkinlikSahnesi ??= EtkinlikSahnesi.yukle(this.olcek).then((s) => {
      s.azalt = this.azalt;
      this.etkinlikSahnesi = s;
    });
    else this.etkinlikSahnesi = null; // Büyük görseller yalnızca etkinlikte bellekte durur
    if (goruntu.kapi) this.kapiSahnesi ??= KapiSahnesi.yukle(this.olcek, this.t).then((s) => {
      s.azalt = this.azalt;
      this.kapiSahnesi = s;
    });
    else this.kapiSahnesi = null;
    if (goruntu.av) this.avSahnesi ??= AvSahnesi.yukle(this.olcek, this.t, this.dil).then((s) => {
      s.azalt = this.azalt;
      this.avSahnesi = s;
    });
    else this.avSahnesi = null;
    if (goruntu.av) this.av?.al(goruntu.av, saniye);
    // Ölenler görüntüden silinmeden dağılma karelerine geçer
    if (this.kapi) for (const o of olaylar) if (o.tur === 'olum') this.kapi.oldu(o.hedef, saniye);
    if (goruntu.kapi) this.kapi?.al(goruntu.kapi, goruntu.dusmanlar, saniye);
    const oda = bolumBul(goruntu.n);
    this.sektoruHazirla(oda);
    this.organigiHazirla(oda);
    if (this.organik) for (const o of olaylar) if (o.tur === 'olum') this.organik.oldu(o.hedef, saniye);
    this.organik?.al(goruntu, saniye);
    if (gezegenSavasiMi(oda) && !goruntu.kapi && !goruntu.av && !goruntu.etkinlik) {
      if (!this.gezegen) {
        this.gezegen = new GezegenCizimi(this.olcek, this.t);
        this.gezegen.destekKimligi = (g, i) => DESTEK_KIMLIGI[g.destekler[i]!];
      }
      this.gezegen.azalt = this.azalt;
    } else this.gezegen = null;
    if (!oda.yer || this.gezegen) this.boss.hazirla(oda);
    this.boss.al(goruntu.etkinlik ? { ...goruntu, boss: null, dusmanlar: [] } : goruntu, saniye);
    this.gelisAni = saniye;
    this.skill.hazirla([...goruntu.yetenekler.map((y) => y.id), ...goruntu.etkinSkiller]);
    for (const d of goruntu.dusmanlar) {
      if (this.izler.has(d.id)) continue;
      this.izler.set(d.id, { yer: this.dusmanYeri(d, saniye), parlama: 0, tepme: 0, can: 1, hayalet: 1 });
      if (d.tip === 'boss' && !goruntu.etkinlik) this.boss.gir(saniye);
      if (d.tip === 'dikenliAv') this.yaziEkle(this.t('serit.dikenliAv'), '#ffd34d', 13, { x: this.yuvaYeri(d.yuva).x, y: 40 * this.olcek }, 2);
    }
    for (const olay of olaylar) {
      if (olay.tur === 'altin') continue; // Sayaç görüntüden okunur
      if (olay.tur === 'yaratikVurdu' || olay.tur === 'kapiDalgasi') {
        this.kapi?.olay(olay, saniye);
        continue;
      }
      if (olay.tur === 'organikAtis' || olay.tur === 'organikVurdu' || olay.tur === 'organikDogdu') {
        this.organik?.olay(olay, saniye);
        if (olay.tur === 'organikVurdu' && olay.guc === 2) this.sarsinti = { bas: saniye, guc: 3.5, sure: 0.3 };
        continue;
      }
      if (olay.tur === 'gezegenAtisi' || olay.tur === 'gezegenCoktu') {
        this.gezegen?.olay(olay, saniye);
        if (olay.tur === 'gezegenCoktu') this.sarsinti = { bas: saniye, guc: 4, sure: gezegenVerisi.cokus };
        continue;
      }
      if (olay.tur === 'gezegenDarbesi') {
        this.gezegenDarbesi(olay, goruntu, saniye);
        continue;
      }
      if (olay.tur === 'gezegenYokEdildi') {
        // Patlama açıldıktan sonra görünür
        this.kutlama = { metin: this.t('serit.gezegenYokEdildi', { gezegen: this.gezegenAdi(olay.gezegen) }), bas: saniye + 1.8 };
        continue;
      }
      if (olay.tur === 'korsanUyari' || olay.tur === 'korsanCikti' || olay.tur === 'korsanKacti' || olay.tur === 'korsanPatladi') {
        this.av?.olay(olay, saniye);
        if (olay.tur === 'korsanPatladi') this.sarsinti = { bas: saniye, guc: olay.gemi === 'amiral' ? 7 : 4, sure: 0.5 };
        continue;
      }
      if (olay.tur === 'barKirildi') {
        this.boss.barKirildi(saniye);
        this.sarsinti = { bas: saniye, guc: 6, sure: 0.45 };
        continue;
      }
      if (olay.tur === 'titanSkilli') {
        this.etkinlik?.sahne.skilBasla(olay.kademe, saniye);
        continue;
      }
      if (olay.tur === 'titanDarbesi') {
        this.titanDarbesi(olay, saniye);
        continue;
      }
      if (olay.tur === 'titanKesildi') {
        this.kutlama = { metin: this.t('etkinlik.kesildi'), bas: saniye };
        for (const x of [0.62, 0.78, 0.9]) this.efektEkle(this.r.isilti, { x: ayar.genislik * x * this.olcek, y: 90 * this.olcek }, 1.2);
        this.sarsinti = { bas: saniye, guc: 7, sure: 0.8 };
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
        this.efektEkle(this.r.isilti, { x: SANDIK_X[olay.sandik] * this.olcek, y: SAYAC_Y * this.olcek }, 0.9);
        this.yaziEkle(this.t('sandik.dustu', { seviye: olay.seviye }), '#ffd34d', 13, { x: SANDIK_X[olay.sandik] * this.olcek, y: (SAYAC_Y - 32) * this.olcek }, 2);
        continue;
      }
      if (olay.tur === 'seviye') {
        const yer = this.filo.ana.merkez(saniye);
        this.panel?.seviyeAtladi();
        this.gemiEfekti(this.r.isilti, OYUNCU, 0.9);
        this.yaziEkle(this.t('serit.seviyeAtladi', { seviye: olay.seviye }), '#ffd34d', 15, { x: yer.x, y: yer.y - 30 * this.olcek }, 1.6);
        continue;
      }
      if (olay.tur === 'turBitti') {
        this.duyuru = { metin: this.t('serit.turBitti'), bitis: saniye + 10 };
        continue;
      }
      if (olay.tur === 'galaksiAcildi') {
        this.kutlama = { metin: this.t('serit.galaksiAcildi'), bas: saniye };
      }
      if (olay.tur === 'zorlukAcildi') {
        this.kutlama = { metin: this.t('serit.zorlukAcildi', { zorluk: zorlukAdi(olay.zorluk, this.t).toLocaleUpperCase(this.dil) }), bas: saniye };
        for (const x of [0.3, 0.5, 0.7]) this.efektEkle(this.r.isilti, { x: ayar.genislik * x * this.olcek, y: 70 * this.olcek }, 1.2);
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
          if (olay.dron !== undefined) break;
          if (kimlik === OYUNCU) {
            this.filo.ana.tepme = 1;
            const namlu = goruntu.etkinSkiller.includes('seri_atis') && skillEfekti('seri_atis').namlu;
            if (namlu) this.skillEfektiEkle(namlu, this.filo.ana.burun(saniye));
            else this.efektEkle(this.r.namlu, this.filo.ana.burun(saniye), 0.1);
          } else if (kimlik === YAGMACI) this.filo.gemiler.yagmaci.tepme = 1;
          else if (iz) iz.tepme = 1;
          break;
        }
        case 'simsek': {
          const bas = olay.kaynak === undefined ? { x: yer.x + this.sapma(90), y: 26 * this.olcek }
            : olay.kaynak === OYUNCU ? this.filo.ana.burun(saniye) : this.izler.get(olay.kaynak)?.yer;
          if (bas) this.simsekCak(bas, yer, olay.yetenek ? 58 : 34);
          break;
        }
        case 'vurus': {
          const bizden = kimlik <= OYUNCU; // Destek kimlikleri eksidir
          const destek = this.destekBul(kimlik);
          if (kimlik === OYUNCU) this.filo.ana.parlama = 0.4;
          else if (destek) this.filo.gemiler[destek].parlama = 0.4;
          else if (iz) {
            iz.parlama = 1;
            if (!olay.yanma && goruntu.dusmanlar.some((d) => d.id === kimlik && d.tip === 'boss') && !goruntu.etkinlik) this.boss.vuruldu(olay.kritik);
          }
          if (olay.bossSkilli !== undefined) {
            // Efektin üstünde duran büyük sayı
            if (kimlik === OYUNCU) this.filo.ana.parlama = 0.55;
            const ana = kimlik === OYUNCU;
            // Art arda gelen vuruşların sayıları sağa doğru dizilir, solda desteklerin sayıları vardır
            const sira = this.yazilar.filter((y) => y.kenar && y.x > yer.x - 30 * this.olcek && y.x < yer.x + 125 * this.olcek).length;
            const kay = [0, 60, 110][sira % 3]!;
            const boy = (ana ? [19, 22, 27] : [13, 14, 16])[olay.bossSkilli]!;
            const nokta = ana ? { x: yer.x + kay * this.olcek, y: yer.y - (34 + (sira > 2 ? 24 : 0)) * this.olcek } : this.sayiYeri(kimlik, yer, boy, 10);
            this.yaziEkle(`-${this.sayi.format(Math.max(1, Math.round(olay.hasar)))}`, HASAR.alinan, boy, nokta, 1.1, 5.5);
            break;
          }
          if (olay.yanma) {
            this.yaziEkle(String(Math.max(1, Math.round(olay.hasar))), olay.zehir ? ZEHIR_RENGI : YANMA_RENGI, 12, this.sayiYeri(kimlik, yer, 12, 40), YAZI_SURESI, HASAR_KENARI);
            break;
          }
          // Sık vuran yeteneklerin sayısı küçük yazılır, ekranı doldurmasın.
          const buyuk = olay.yetenek && !aktifTanimi(olay.yetenek).saniyelik && olay.yetenek !== 'hayalet_kopya';
          if (kimlik === TANK) this.gemiEfekti(this.r.kalkan, kimlik, 0.35);
          const efekt = olay.yetenek && !bizden ? skillEfekti(olay.yetenek) : undefined;
          // Çarpma, gövdenin atıcıya bakan yüzündedir
          const govde = this.govdeBoyu(kimlik, goruntu);
          const bossMu = goruntu.dusmanlar.some((d) => d.id === kimlik && d.tip === 'boss');
          const yuzey = bossMu ? { x: this.sapma(16), y: this.sapma(40) } : { x: (bizden ? 0.34 : -0.34) * govde.en, y: this.sapma(0.3 * govde.boy / this.olcek) };
          if (efekt?.vurus) {
            this.vurusEkle(efekt.vurus, kimlik, yer, olay.yetenek === 'hali_bombardimani' ? 2 : 1);
            this.carpma.ekle(kimlik, yuzey, this.skilRengi(olay.yetenek!), Math.min(govde.en, 120 * this.olcek), buyuk ? 2 : 1, Math.PI, saniye);
          } else if ((!olay.yetenek || olay.yetenek === 'hayalet_kopya') && !(bizden && (goruntu.kapi || this.organik))) {
            const resim = bizden ? this.r.vurusTuruncu : olay.kritik ? this.r.kritik : this.r.vurusMavi;
            this.efektler.push({ resim, kare: 1, boy: resim.width, gecen: 0, sure: 0.18, kat: 'katli', ...(bizden ? { ...yuzey, gemi: kimlik } : { x: yer.x + yuzey.x, y: yer.y + yuzey.y, hedef: kimlik }) });
            this.carpma.ekle(kimlik, yuzey, ortakRenk(resim), Math.min(govde.en, 120 * this.olcek), olay.kritik ? 1 : 0, bizden ? 0 : Math.PI, saniye);
          }
          if (efekt?.ozel === 'akis') this.akislar.push({ hedef: kimlik, an: saniye });
          if (efekt?.sarsinti) this.sarsinti = { bas: saniye, ...efekt.sarsinti };
          if (kimlik === OYUNCU && goruntu.etkinSkiller.some((id) => skillEfekti(id).ozel === 'yansima') && this.sektor) {
            // Ayna Zırh: gelen mermi geri döner.
            this.efektler.push({ resim: this.sektor.mermi, kare: 1, boy: this.sektor.mermi.width, ...this.filo.ana.burun(saniye), gecen: 0, sure: 0.5, hiz: { x: 720 * this.olcek, y: this.sapma(160) } });
          }
          if ((goruntu.kapi || this.organik) && kimlik === OYUNCU) {
            // Çok düşman aynı anda ısırır: yakın gelen vuruşlar tek sayıda toplanır
            const son = this.yazilar.findLast((y) => y.toplam !== undefined && y.gecen < 0.45);
            if (son) son.metin = `-${this.sayi.format(Math.max(1, Math.round((son.toplam! += olay.hasar))))}`;
            else this.yazilar.push({ metin: `-${this.sayi.format(Math.max(1, Math.round(olay.hasar)))}`, renk: HASAR.alinan, boy: 15, x: yer.x + this.sapma(20), y: yer.y - 30 * this.olcek, gecen: 0, sure: 1, kenar: HASAR_KENARI, toplam: olay.hasar });
            break;
          }
          const sayi = this.sayi.format(Math.max(1, Math.round(olay.hasar)));
          const boy = bizden ? 13 : olay.kritik ? 21 : buyuk ? 19 : olay.yetenek ? 14 : 15;
          this.yaziEkle(
            bizden ? `-${sayi}` : olay.kritik ? `${sayi}!` : sayi,
            bizden ? HASAR.alinan : olay.kritik ? HASAR.kritik : olay.yetenek ? YETENEK_RENGI : HASAR.normal,
            boy,
            this.sayiYeri(kimlik, yer, boy, buyuk ? 90 : 26),
            buyuk || olay.kritik ? 1.1 : YAZI_SURESI,
            HASAR_KENARI,
          );
          break;
        }
        case 'zirhKirildi':
          this.yaziEkle(this.t('serit.zirhKirildi'), '#d6f6ff', 15, { x: yer.x, y: yer.y - 50 * this.olcek }, 1.4);
          break;
        case 'kalkanVurusu':
          this.kalkanParlamasi.set(kimlik, 1);
          if (olay.kirildi) {
            this.efektler.push({ resim: this.r.kalkan, kare: 1, boy: this.r.kalkan.width, ...yer, gecen: 0, sure: 0.45, hedef: kimlik, kat: 'sarar' });
            this.yaziEkle(this.t('serit.kalkanKirildi'), '#8fe0ff', 13, { x: yer.x, y: yer.y - 24 * this.olcek }, 1.2);
          } else this.yaziEkle(String(Math.max(1, Math.round(olay.hasar))), '#8fe0ff', 12, { x: yer.x - 30 * this.olcek + this.sapma(20), y: yer.y - 14 * this.olcek });
          break;
        case 'carpma':
          this.efektler.push({ resim: this.r.patlama, kare: 8, boy: 130 * this.olcek, x: 0.32 * this.filo.ana.boyut.en, y: 0, gemi: OYUNCU, kat: 'katli', gecen: 0, sure: 0.6 });
          this.carpma.ekle(OYUNCU, { x: 0.32 * this.filo.ana.boyut.en, y: 0 }, '#ff9a4a', this.filo.ana.boyut.en, 2, 0, saniye);
          this.sarsinti = { bas: saniye, guc: 4, sure: 0.3 };
          break;
        case 'sifa':
          this.gemiEfekti(this.r.sifaIsigi, kimlik, 0.4);
          this.yaziEkle(`+${Math.max(1, Math.round(olay.miktar))}`, HASAR.sifa, 14, this.sayiYeri(kimlik, yer, 14, 20), YAZI_SURESI, HASAR_KENARI);
          break;
        case 'guc':
          this.yaziEkle(this.t('serit.guc', { oran: yuzdeYaz(olay.oran, this.dil) }), GUC_RENGI, 12, { x: yer.x, y: yer.y - 30 * this.olcek });
          break;
        case 'setPatlamasi':
          this.efektler.push({ resim: this.r.patlama, kare: 8, boy: 90 * this.olcek, ...yer, gecen: 0, sure: 0.4, hedef: kimlik, kat: 'katli' });
          break;
        case 'yetenek': {
          this.panel?.yetenekKullanildi(olay.id);
          const { basla, ozel, karart } = skillEfekti(olay.id);
          this.skill.hazirla([olay.id]);
          if (ozel === 'isin' && olay.kime !== undefined) this.isin = { id: olay.id, bas: saniye, hedef: olay.kime };
          if (ozel === 'hat') {
            const [cikis, orta] = [this.filo.ana.burun(saniye), this.dusmanOrtasi(goruntu)];
            this.hatlar.push({ id: olay.id, bas: saniye, cikis, aci: Math.atan2(orta.y - cikis.y, orta.x - cikis.x) });
          }
          if (ozel === 'isinlan' && olay.kime !== undefined) {
            this.isinlanma = { an: saniye, hedef: olay.kime };
            this.skillEfektiEkle({ resim: 'isinlanma', sure: 0.35 }, yer);
          }
          if (ozel === 'gecis') this.gecis = { id: olay.id, an: saniye };
          if (ozel === 'cekim') this.miknatis = { id: olay.id, an: saniye };
          if (karart) this.karartma = { id: olay.id, bas: saniye, ...karart };
          if (basla) {
            const orta = basla.yer === 'gemi' ? yer : (basla.yer === 'hedef' && this.izler.get(olay.kime ?? -1)?.yer) || this.dusmanOrtasi(goruntu);
            const gemide = basla.yer === 'gemi';
            this.efektler.push({ resim: basla.resim, kare: 1, boy: 0, x: gemide ? 0 : orta.x, y: (gemide ? 0 : orta.y) + (basla.dy ?? 0) * this.olcek, ...(gemide && { gemi: OYUNCU }), gecen: 0, sure: basla.sure, buyu: basla.buyu, kat: basla.kat, tut: basla.tut });
          }
          if (!karart) this.yaziEkle(this.t(`yetenek.${olay.id}`), YETENEK_RENGI, 14, { x: Math.max(yer.x, 80 * this.olcek), y: yer.y - (this.g.yetenekler[1]?.id === olay.id ? 30 : 14) * this.olcek }, 1.2);
          break;
        }
        case 'dayanma':
        case 'dogus':
          this.gemiEfekti(olay.tur === 'dogus' ? this.r.isilti : this.r.kalkan, OYUNCU, 1.2);
          this.yaziEkle(this.t(olay.tur === 'dogus' ? 'yetenek.kulden_dogus' : 'serit.dayanma'), '#ffd34d', 15, { x: yer.x, y: yer.y - 14 * this.olcek }, 1.6);
          break;
        case 'kacinma':
          this.yaziEkle(this.t('serit.kacindi'), '#9be7ff', 11, yer);
          break;
        case 'olum': {
          const tip = olay.tip;
          if ((goruntu.kapi || goruntu.av || (this.organik && tip && tip !== 'boss')) && iz) break; // Dağılmasını kapı sahnesi çizer
          if (iz && tip && this.sektor && this.delik?.bitis === null && !dusmanVerisi.tipler[tip].boss) {
            iz.yutuluyor = { gecen: 0, resim: this.sektor.dusman[tip as SahneTipi].resim };
            break;
          }
          if (tip === 'boss' && this.gezegen) {
            this.gezegen.oldu(yer, saniye);
            this.sarsinti = { bas: saniye, guc: 13, sure: 1.6 }; // Oyunun en büyük patlaması
            break;
          }
          if (tip === 'boss') {
            // Gövde boyunca art arda patlar
            const { x: en, y: boy } = this.boss.boyut;
            const once = this.boss.oldu(yer, saniye, this.azalt);
            for (let i = 0; i < 6; i++) this.efektler.push({ resim: this.r.patlama, kare: 8, boy: (i === 5 ? 260 : 130) * this.olcek, x: yer.x + (i === 5 ? 0.26 : [0, 0.5, 0.2, 0.65, 0.35][i]!) * en, y: yer.y + [-0.2, 0.15, 0.25, -0.15, 0, 0][i]! * boy, gecen: -once - 0.13 * i, sure: 0.6 });
            this.sarsinti = { bas: saniye + once, guc: 7, sure: 0.8 };
            break;
          }
          if (this.destekBul(kimlik)) break; // Patlamasını tamir görüntüsü çizer
          const genislik = tip ? dusmanVerisi.tipler[tip].genislik : 130;
          this.efektler.push({ resim: this.r.patlama, kare: 8, boy: genislik * 1.35 * this.olcek, ...yer, gecen: 0, sure: 0.55, derin: true });
          break;
        }
      }
    }
  }

  ciz(c: CanvasRenderingContext2D, saniye: number, dt: number): void {
    const { g, olcek } = this;
    if (!g || !this.sektor) return;
    this.sondur(dt);

    this.simdi = saniye;
    // Oyun adımları arasını doldurur. Savaş bitince adım yoktur, tahmin de yapılmaz.
    const gecen = g.sonuc === 'suruyor' ? saniye - this.gelisAni : 0;
    const ortasi = this.dusmanOrtasi(g);
    const kay = Math.min(1, dt * 7);
    this.orta = this.orta ? { x: this.orta.x + (ortasi.x - this.orta.x) * kay, y: this.orta.y + (ortasi.y - this.orta.y) * kay } : ortasi;
    this.mermileriYurut(g, saniye, dt, gecen);
    const etkinler: readonly Aktif[] = g.sonuc === 'suruyor' ? g.etkinSkiller : [];
    const ozel = (ad: SkillEfekti['ozel']) => etkinler.find((id) => skillEfekti(id).ozel === ad);
    this.deligiYurut(ozel('karaDelik') !== undefined, saniye, dt);
    this.kacisiYurut(ozel('kacis') !== undefined, saniye, dt);
    this.geri += ((ozel('geri') ? 1 : 0) - this.geri) * Math.min(1, dt * 9);
    this.filo.geri = this.geri * 26;
    for (const id of this.baslama.keys()) if (!etkinler.includes(id)) this.baslama.delete(id);
    for (const id of etkinler) if (!this.baslama.has(id)) this.baslama.set(id, saniye);
    this.isinlan(saniye, ozel('gorunmez') !== undefined, dt);
    this.dronlar.yurut(g.dronSayisi === 0 || g.sonuc === 'yenildi' ? 0 : ozel('tamFilo') ? EN_COK_DRON : g.dronSayisi, dt);
    if (this.miknatis && saniye - this.miknatis.an > 1.3) this.miknatis = null;
    this.karart(c, saniye);

    // Sarsıntı gemileri ve efektleri oynatır. Zemin, barlar ve panel yerinde kalır.
    c.save();
    if (this.sarsinti && this.sarsintiAcik) {
      const { x, y } = sarsintiKaymasi(saniye - this.sarsinti.bas, this.sarsinti);
      c.translate(x * olcek, y * olcek);
    }
    // En geride bütün şeridi kaplayan boss skili ve boss durur.
    const boss = g.dusmanlar.find((d) => d.tip === 'boss');
    const kucukler = g.dusmanlar.filter((d) => d.tip !== 'boss');
    const bossIzi = g.boss && this.izler.get(boss?.id ?? -1);
    const bossSkilleri = (kat: BossKati) => {
      if (g.etkinlik) {
        if (kat !== 'dip') this.etkinlik?.sahne.skilleriCiz(c, this.bitis?.yerler.get(OYUNCU) ?? this.gemiYeri(OYUNCU, saniye)!, saniye, kat);
        return;
      }
      if (bossIzi) this.boss.skilleriCiz(c, bossIzi.yer, g, (kimlik) => this.bitis?.yerler.get(kimlik ?? OYUNCU) ?? this.gemiYeri(kimlik ?? OYUNCU, saniye)!, saniye, dt, this.azalt, kat);
    };
    if (!bossIzi) this.boss.cekim = 0;
    this.etkinlik?.sahne.titanCiz(c, saniye);
    this.kapi?.delikleriCiz(c, saniye);
    this.organik?.yiginCiz(c, saniye);
    this.av?.sonCiz(c, saniye);
    bossSkilleri('dip');
    this.cizilen.clear();
    if (boss) this.derindekiDusman(c, boss, saniye, dt, gecen);
    else this.boss.sonunuCiz(c, saniye, dt);
    // Arka katman: bossun önünde, gemilerin ve küçük düşmanların gerisinde kalanlar.
    for (const id of etkinler) this.duranEfektler(c, g, id, saniye, 'arka');
    this.miknatisCiz(c, saniye);
    if (ozel('firtina')) this.bulutlar(c, saniye, 'arka');
    for (const e of this.efektler) if (e.gemi === undefined && e.hedef === undefined && !e.derin) this.efektCiz(c, e, 'arka');
    this.karaDelik(c, saniye); // Bossun önünde, küçük düşmanların arkasında
    for (const m of g.mermiler) if (yukaridanDolanir(m)) this.mermiCiz(c, g, m, saniye);
    // Yukarıdaki uzakta, aşağıdaki yakında durur: yakındaki uzaktakini örter.
    // Ölenin patlaması da aynı sıradadır, öndeki düşmanın üstüne binmez.
    const yasayan = new Set(g.dusmanlar.map((d) => d.id));
    const patlamalar = this.efektler.filter((e) => e.derin || (e.hedef !== undefined && !yasayan.has(e.hedef)));
    for (const { d, e } of [...kucukler.filter((d) => !organikOnde(d) && d.yaratik?.hal !== 'saldiriyor' && d.yaratik?.tur !== 'binici').map((d) => ({ y: this.dusmanYeri(d, saniye).y, d, e: null })), ...patlamalar.map((e) => ({ y: e.y, d: null, e }))].sort((x, y) => x.y - y.y)) {
      if (d) this.derindekiDusman(c, d, saniye, dt, gecen);
      else for (const kat of ['arka', 'on'] as const) this.efektCiz(c, e, kat);
    }
    this.yutulanlar(c, dt);

    // Filonun attıkları gemilerin altından çıkar.
    if (ozel('lazer')) this.lazerler(c, g, saniye);
    if (ozel('isiDalgasi')) this.isiDalgasi(c, saniye);
    this.hatMermileri(c, saniye);
    this.devIsin(c, saniye);
    for (const m of g.mermiler) if (m.kaynak <= OYUNCU && !yukaridanDolanir(m)) this.mermiCiz(c, g, m, saniye);

    this.gecenGemi(c, saniye); // Hayalet Gemi düşmanların önünden, filonun arkasından geçer
    bossSkilleri('arka');
    this.filo.cekilme = this.boss.cekim * 95;
    this.filo.ana.cizgiler = this.guclendirmeCizgileri(g, etkinler);
    const dronCiz = (sira: 0 | 1 | 2) => this.dronlar.ciz(c, sira, saniye, this.filo.ana.merkez(saniye), this.filo.kayma + this.fark.x, ozel('emir') !== undefined);
    dronCiz(0);
    if (ozel('kopya')) this.filo.ana.kopyaCiz(c, saniye, KOPYA_YERI); // İkiz, geminin arkasında uçar
    this.filo.ciz(c, saniye, g.destekler, g.destekCanlari, g.sonuc !== 'yenildi', (d) => this.tamir.enkaz(c, this.filo, d, saniye, g), (d, kat) => this.gemiKatmani(c, g, d, saniye, kat, !!bossIzi));
    // Gemiye yapışanlar onun, biniciler herkesin önündedir
    for (const d of kucukler) if (d.yaratik?.hal === 'saldiriyor' && d.yaratik.tur !== 'binici') this.derindekiDusman(c, d, saniye, dt, gecen);
    for (const d of kucukler) if (d.yaratik?.tur === 'binici') this.derindekiDusman(c, d, saniye, dt, gecen);
    for (const d of kucukler) if (organikOnde(d)) this.derindekiDusman(c, d, saniye, dt, gecen);
    this.gezegen?.ustCiz(c, saniye);
    this.organik?.ustCiz(c, saniye, (kimlik) => this.gemiYeri(kimlik, saniye));
    this.kapi?.olenleriCiz(c, saniye);
    this.kapi?.ustCiz(c, saniye, this.kapiKaymasi(saniye));
    this.tamir.ust(c, this.filo, saniye, g);
    dronCiz(1);
    dronCiz(2);

    for (const id of etkinler) this.duranEfektler(c, g, id, saniye, 'on');
    this.isaret(c, g, saniye);
    if (ozel('firtina')) this.buyukFirtina(c, g, saniye);
    if (ozel('top')) this.topYildirim(c, g, ozel('top')!, saniye);
    if (ozel('avcilar')) this.avcilar(c, g, ozel('avcilar')!, saniye);
    if (ozel('taret')) this.taret(c, g, ozel('taret')!, saniye);
    if (ozel('tamFilo')) this.filoAtesi(c, g, saniye);
    this.akislariCiz(c, saniye);
    this.simsekleriCiz(c, dt);
    this.bozmaDalgasi(c, g, saniye);
    const sinir = efektSiniri(this.azalt) - etkinler.length;
    if (this.efektler.length > sinir) this.efektler.splice(0, this.efektler.length - sinir);
    this.nisanCizgileri(c, g, saniye);
    bossSkilleri('on');
    for (const e of this.efektler) if (!this.cizilen.has(e)) this.efektCiz(c, e, 'on');
    c.restore();

    for (const d of g.dusmanlar) this.dusmanBariCiz(c, d, dt);
    g.destekler.forEach((d, i) => {
      const oran = g.destekCanlari[i]!;
      const { x, y } = this.filo.gemiler[d].merkez(saniye);
      const yaz: Yaz = (...a) => this.yaz(c, ...a);
      if (oran > 0) {
        this.inceBar(c, x, y - DESTEK_BAR_YERI * olcek, DESTEK_BARI.en, DESTEK_BARI, this.tamir.bar(d, saniye, oran));
        if (this.tamir.yeniDondu(d, saniye)) yaz(this.t('serit.geriDondu'), x + 4 * olcek, Math.max(8 * olcek, y - (DESTEK_BAR_YERI + 9) * olcek), 12, '#9ff0ff');
      } else if (g.sonuc === 'suruyor') this.tamir.etiket(c, this.filo, d, saniye, g, yaz, i === 0 && d !== 'tank');
    });
    for (const y of this.yazilar) {
      c.globalAlpha = Math.min(1, (1 - y.gecen / y.sure) * 2);
      // Ortadaki boss barının ve adının üstüne yazı binmez
      const enUst = g.boss && Math.abs(y.x - (ayar.genislik / 2) * olcek) < 165 * olcek ? (g.etkinlik ? 66 : 82) : 9;
      this.yaz(c, y.metin, y.x, Math.max(enUst * olcek, y.y - y.gecen * 26 * olcek), y.boy, y.renk, 'center', y.kenar);
      c.globalAlpha = 1;
    }
    this.nihaiAdi(c, saniye);
    if (this.sahne.yalin) {
      this.etkiYazisi(c, saniye);
      const { x, y } = this.filo.ana.merkez(saniye);
      if (g.can < g.enCokCan || g.kalkan > 0) this.inceBar(c, x, y - 42 * olcek, 70, DESTEK_BARI, g.can / g.enCokCan);
      if (g.kalkan > 0) this.inceBar(c, x, y - 50 * olcek, 70, KALKAN_BARI, Math.min(1, g.kalkan / (g.enCokCan * 0.4)));
    } else this.arayuz(c, g, dt, saniye);
    this.kapi?.gostergeCiz(c, saniye, dt);
    if (this.av) {
      const [gemi] = g.dusmanlar;
      const iz = gemi && this.izler.get(gemi.id);
      this.av.ustCiz(c, saniye, iz?.can ?? null, iz?.hayalet ?? 0, (...a) => this.yaz(c, ...a));
    }
    if (this.etkinlik) {
      this.etkinlik.sahne.barCiz(c, this.etkinlik.g);
      this.etkinlikYazilari(c, g);
    }
  }

  /** Düşman ve üstünde patlayanlar tek derinliktedir. Çekilen düşman uzaklaşır gibi küçülür. */
  private derindekiDusman(c: CanvasRenderingContext2D, d: Goruntu['dusmanlar'][number], saniye: number, dt: number, gecen: number): void {
    const once = this.izler.get(d.id)!.yer;
    if (d.tip !== 'boss') {
      this.carpma.ciz(c, d.id, once, saniye, 'arka');
      for (const e of this.efektler) if (e.hedef === d.id) this.efektCiz(c, e, 'arka');
    }
    this.dusmanCiz(c, d, saniye, dt, gecen);
    const { yer } = this.izler.get(d.id)!;
    if (d.tip !== 'boss' && !d.yaratik && !d.korsan && !d.organik) {
      const { beyaz } = this.sektor!.dusman[d.tip];
      const [sol, ust] = [Math.round(yer.x - beyaz.width / 2), Math.round(yer.y - beyaz.height / 2)];
      for (const i of this.carpma.isiklar(d.id, saniye)) govdeIsigi(c, beyaz, sol, ust, { x: beyaz.width / 2 + i.yer.x, y: beyaz.height / 2 + i.yer.y }, i.renk, i.alfa, i.yaricap);
    }
    this.carpma.ciz(c, d.id, yer, saniye, 'on');
    for (const e of this.efektler) if (e.hedef === d.id) this.efektCiz(c, e, 'on');
  }

  /** Bizim geminin arkası ve önü: çarpan mermi, saran efekt ve gövdeye vuran ışık kendi gemisinin derinliğindedir. */
  private gemiKatmani(c: CanvasRenderingContext2D, g: Goruntu, d: Destek | null, saniye: number, kat: 'arka' | 'on', bossVar: boolean): void {
    const kimlik = d === null ? OYUNCU : DESTEK_KIMLIGI[d];
    const gemi = d === null ? this.filo.ana : this.filo.gemiler[d];
    const ayakta = d === null ? g.sonuc !== 'yenildi' : g.destekCanlari[g.destekler.indexOf(d)]! > 0;
    const merkez = gemi.merkez(saniye);
    if (kat === 'on') {
      if (ayakta) {
        for (const i of this.carpma.isiklar(kimlik, saniye)) gemi.isikla(c, saniye, { x: merkez.x + i.yer.x, y: merkez.y + i.yer.y }, i.renk, i.alfa, i.yaricap);
        if (bossVar) for (const i of this.etkinlik?.sahne.skiller.isiklar ?? this.boss.isiklar) {
          const uzak = Math.hypot(i.x - merkez.x, i.y - merkez.y) / (190 * this.olcek);
          if (uzak < 1) gemi.isikla(c, saniye, i, i.renk, i.alfa * (1 - uzak * 0.7), 120 * this.olcek);
        }
      }
      for (const m of g.mermiler) if (m.kaynak > OYUNCU && m.hedef === kimlik) this.mermiCiz(c, g, m, saniye);
    }
    if (d === null && kat === 'arka' && g.iz > 0 && ayakta) this.gemiIzi(c, merkez, gemi.boyut, g.iz, saniye);
    this.carpma.ciz(c, kimlik, merkez, saniye, kat);
    for (const e of this.efektler) if (e.gemi === kimlik) this.efektCiz(c, e, kat);
  }

  /** Dünya Bossu'nda geçen haftanın ilk üçünün izi: altın, gümüş, bronz. Motor alevinin altından çıkar. */
  private gemiIzi(c: CanvasRenderingContext2D, merkez: Nokta, { en, boy }: { en: number; boy: number }, iz: number, saniye: number): void {
    const [koyu, acik] = IZ_RENKLERI[iz - 1]!;
    const nefes = this.azalt ? 1 : 1 + 0.06 * Math.sin(saniye * 5);
    const [sag, uzun, kalin] = [merkez.x - en * 0.3, en * 0.95 * nefes, boy * 0.3];
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [oran, renk, alfa] of [[1, koyu, 0.55], [0.55, acik, 0.8], [0.2, '255,255,255', 0.75]] as const) {
      const g = c.createLinearGradient(sag - uzun, 0, sag, 0);
      g.addColorStop(0, `rgba(${renk},0)`);
      g.addColorStop(1, `rgba(${renk},${alfa})`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(sag - uzun, merkez.y);
      c.quadraticCurveTo(sag - uzun * 0.35, merkez.y - kalin * oran, sag, merkez.y - kalin * oran);
      c.lineTo(sag, merkez.y + kalin * oran);
      c.quadraticCurveTo(sag - uzun * 0.35, merkez.y + kalin * oran, sag - uzun, merkez.y);
      c.fill();
    }
    c.restore();
  }

  /** Vurulanın gövde boyu, tuval pikseli. */
  private govdeBoyu(kimlik: number, g: Goruntu): { en: number; boy: number } {
    const destek = this.destekBul(kimlik);
    if (destek) return this.filo.gemiler[destek].boyut;
    if (kimlik === OYUNCU) return this.filo.ana.boyut;
    const d = g.dusmanlar.find((x) => x.id === kimlik);
    if (this.kapi && kimlik > OYUNCU) return this.kapi.boyut(kimlik);
    if (this.av && kimlik > OYUNCU) return this.av.boyut();
    if (this.organik && !this.gezegen && kimlik > OYUNCU) return this.organik.boyut(kimlik);
    if (d?.tip === 'boss' && g.etkinlik) return { en: 150 * this.olcek, boy: 150 * this.olcek };
    if (d?.tip === 'boss') return { en: this.boss.boyut.x, boy: this.boss.boyut.y };
    const govde = this.sektor && this.govde(d ?? { tip: 'suru' });
    return govde ? { en: govde.width, boy: govde.height } : { en: 50 * this.olcek, boy: 40 * this.olcek };
  }
  private skilRengi(id: Aktif): string {
    const { mermi, vurus, resim } = skillEfekti(id);
    const ad = mermi?.resim ?? resim ?? vurus?.resim;
    const kaynak = ad && this.skill.al(ad);
    return kaynak ? ortakRenk(kaynak.resim) : '#8fd4ff';
  }
  private gemiEfekti(resim: HTMLCanvasElement, gemi: number, sure: number): void {
    this.efektler.push({ resim, kare: 1, boy: resim.width, x: 0, y: 0, gecen: 0, sure, gemi, kat: 'sarar' });
  }

  /** Bu karede yoldaki mermilerin yeri, `MermiYolu` hesaplar. */
  private readonly yoldakiler = new Map<number, { bas: Nokta; son: Nokta; yol: number; kalan: number }>();
  private mermileriYurut(g: Goruntu, saniye: number, dt: number, gecen: number): void {
    this.yoldakiler.clear();
    this.yol.ayikla(g.mermiler);
    for (const m of g.mermiler) {
      if (m.yol < 0) continue; // Sırası gelmemiş füze
      const cikis = m.dron !== undefined ? this.dronYeri(m.dron, saniye) : m.kaynak === OYUNCU ? this.filo.ana.burun(saniye) : (this.gemiYeri(m.kaynak, saniye) ?? this.izler.get(m.kaynak)?.yer);
      const merkez = this.gemiYeri(m.hedef, saniye) ?? this.izler.get(m.hedef)?.yer;
      const bilinen = this.yol.bilinen(m.id);
      if ((!cikis || !merkez) && !bilinen) continue;
      const bas = { ...(cikis ?? bilinen!.bas) };
      if (m.yetenek === 'hayalet_kopya') {
        bas.x += KOPYA_YERI.x * this.olcek;
        bas.y += KOPYA_YERI.y * this.olcek;
      }
      const nisanci = m.kaynak > OYUNCU && g.dusmanlar.some((d) => d.id === m.kaynak && d.tip === 'nisanci');
      if (nisanci) bas.x -= this.nisanciNamlusu;
      const kendimize = m.kaynak <= OYUNCU && m.hedef <= OYUNCU; // Şifa ve güç filoyla birlikte uçar
      const bossa = g.dusmanlar.some((d) => d.id === m.hedef && d.tip === 'boss');
      const { en, boy } = this.govdeBoyu(m.hedef, g);
      const son = !merkez ? { ...bilinen!.son } : kendimize || bossa || nisanci ? { ...merkez } : temasNoktasi(bas, merkez, en, boy);
      const filo = kendimize ? this.filo.kayma * this.olcek : 0;
      bas.x -= filo;
      son.x -= filo;
      const y = this.yol.yurut(m, bas, son, g.sonuc === 'suruyor' ? Math.min(1, m.yol + gecen * mermiHizi(m)) : null, dt * mermiHizi(m));
      if (y) this.yoldakiler.set(m.id, filo ? { ...y, bas: { x: y.bas.x + filo, y: y.bas.y }, son: { x: y.son.x + filo, y: y.son.y } } : y);
    }
  }
  /** Mermi gövdeye girmez, değdiği yüzeyde kesilir. */
  private yuzeydeKes(c: CanvasRenderingContext2D, bas: Nokta, son: Nokta): void {
    const uzun = 3000 * this.olcek;
    const boy = 200 * this.olcek;
    const aci = Math.atan2(son.y - bas.y, son.x - bas.x);
    c.translate(son.x, son.y);
    c.rotate(aci);
    c.beginPath();
    c.rect(-uzun, -boy, uzun + 5 * this.olcek, 2 * boy);
    c.rotate(-aci);
    c.translate(-son.x, -son.y);
    c.clip();
  }

  private dusmanCiz(c: CanvasRenderingContext2D, d: Goruntu['dusmanlar'][number], saniye: number, dt: number, gecen: number): void {
    const { olcek } = this;
    const iz = this.izler.get(d.id)!;
    const giris = Math.min(1, d.giris + (d.giris < 1 ? gecen / girisSuresi(d) : 0));
    if (d.tip === 'boss' && this.g!.etkinlik) {
      iz.yer = this.etkinlik?.sahne.merkez(saniye) ?? { x: 780 * olcek, y: 90 * olcek };
      if (d.sersem > 0) this.kivilcim(c, iz.yer, 110 * olcek, saniye, d.id);
      return;
    }
    if (d.tip === 'boss') {
      iz.yer = this.boss.yer(giris);
      if (this.cekim > 0.01) iz.yer.x += Math.sin(saniye * 41) * 1.8 * olcek * this.cekim;
      iz.yer.x += iz.tepme * 3 * olcek;
      this.boss.ciz(c, iz.yer, this.g!, iz.parlama, saniye, dt, this.azalt);
      if (d.sersem > 0) this.kivilcim(c, iz.yer, this.boss.boyut.y, saniye, d.id);
      return;
    }
    if (d.korsan) {
      iz.yer = this.dusmanYeri(d, saniye);
      this.av?.gemiCiz(c, saniye, iz.parlama);
      if (d.sersem > 0) this.kivilcim(c, iz.yer, 60 * olcek, saniye, d.id);
      if (d.yanik.kalan > 0) this.alev(c, iz.yer, 30 * olcek, saniye, d.id);
      iz.can += (d.can / d.enCokCan - iz.can) * Math.min(1, dt * 12);
      iz.hayalet = izle(iz.hayalet, iz.can, dt);
      return;
    }
    if (yaratikli(d)) {
      iz.yer = this.dusmanYeri(d, saniye);
      this.kapi?.yaratikCiz(c, d, saniye, dt, iz.parlama, this.kapiKaymasi(saniye));
      if (d.sersem > 0) this.kivilcim(c, iz.yer, 40 * olcek, saniye, d.id);
      if (d.yanik.kalan > 0) this.alev(c, iz.yer, 20 * olcek, saniye, d.id);
      iz.can += (d.can / d.enCokCan - iz.can) * Math.min(1, dt * 12);
      iz.hayalet = izle(iz.hayalet, iz.can, dt);
      return;
    }
    if (organikMi(d)) {
      const yer = this.dusmanYeri(d, saniye);
      const kayma = { x: iz.tepme * 2 * olcek, y: 0 };
      if (this.cekim > 0.01 && d.giris >= 1) {
        kayma.x += (this.delikYeri.x - yer.x) * 0.4 * this.cekim + Math.sin(saniye * 41 + d.id) * 1.8 * olcek * this.cekim;
        kayma.y += (this.delikYeri.y - yer.y) * 0.4 * this.cekim;
      }
      iz.yer = { x: yer.x + kayma.x, y: yer.y + kayma.y };
      this.organik?.yaratikCiz(c, d, saniye, iz.parlama, kayma);
      const govde = this.govde(d);
      if (d.sersem > 0) this.kivilcim(c, iz.yer, govde.width, saniye, d.id);
      if (d.enCokKalkan > 0) this.kalkanYayi(c, d, iz.yer, govde, dt);
      if (d.yanik.kalan > 0 && d.giris >= 1) this.alev(c, iz.yer, govde.height, saniye, d.id);
      iz.can += (d.can / d.enCokCan - iz.can) * Math.min(1, dt * 12);
      iz.hayalet = izle(iz.hayalet, iz.can, dt);
      return;
    }
    const { resim, beyaz, govde } = this.sektor!.dusman[d.tip];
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
    c.save();
    c.translate(Math.round(iz.yer.x + iz.tepme * 3 * olcek), Math.round(iz.yer.y));
    if (this.cekim > 0.01 && d.giris >= 1 && d.yuva !== 4) c.scale(1 - 0.3 * this.cekim, 1 - 0.3 * this.cekim);
    const [sol, ust] = [-Math.round(resim.width / 2), -Math.round(resim.height / 2)];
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
    }
    if (iz.parlama > 0) {
      c.globalAlpha = iz.parlama * 0.8;
      c.drawImage(beyaz, sol, ust);
      c.globalAlpha = 1;
    }
    c.restore();
    if (d.sersem > 0) this.kivilcim(c, iz.yer, govde.width, saniye, d.id);
    if (d.zehir.kat > 0 && d.giris >= 1) {
      const [zx, zy] = [iz.yer.x + govde.width * 0.36, iz.yer.y + govde.height * 0.3];
      c.drawImage(this.r.durum.zehir, zx - 8 * olcek, zy - 8 * olcek);
      if (d.zehir.kat > 1) this.yaz(c, String(d.zehir.kat), zx + 9 * olcek, zy + 5 * olcek, 10, ZEHIR_RENGI);
    }
    if (d.enCokKalkan > 0) this.kalkanYayi(c, d, iz.yer, govde, dt);
    if (d.yanik.kalan > 0 && d.giris >= 1) this.alev(c, iz.yer, govde.height, saniye, d.id);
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
  private kalkanYayi(c: CanvasRenderingContext2D, d: Goruntu['dusmanlar'][number], yer: Nokta, resim: { width: number; height: number }, dt: number): void {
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

  /** Nişancının ateşten önceki ince ışını ve ateşin kendisi. */
  private nisanCizgileri(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    for (const d of g.sonuc === 'suruyor' ? g.dusmanlar : []) {
      if (d.nisan === null || d.sersem > 0) continue;
      const son = this.gemiYeri(d.nisan, saniye);
      const { x, y } = this.izler.get(d.id)!.yer;
      if (!son) continue;
      const p = 1 - Math.min(1, d.atisaKalan / dusmanVerisi.nisanci.nisan);
      this.lazer.nisan(c, { x: x - this.nisanciNamlusu, y }, son, p, saniye);
    }
    this.lazer.ciz(c, new Set(this.yoldakiler.keys()), saniye);
  }

  /** Nişancının merkezinden namlusunun ucuna. */
  private get nisanciNamlusu(): number {
    return this.sektor!.dusman.nisanci.resim.width * 0.46;
  }

  /** Boss skili gemiye değince sektörün vuruş efekti patlar. */
  private bossDarbesi({ tip, kademe, yer }: Extract<Kare['olaylar'][number], { tur: 'bossDarbesi' }>, sektor: number, saniye: number): void {
    const gemi = this.gemiYeri(yer ?? OYUNCU, saniye);
    if (!gemi) return;
    const kimlik = yer ?? OYUNCU;
    const { en } = this.govdeBoyu(kimlik, this.g!);
    const yuzey = { x: tip === 'hedefte' || tip === 'ekran' ? 0 : 0.3 * en, y: this.sapma(8) };
    if (tip !== 'hedefte' && tip !== 'ekran') {
      const resim = this.r.bossVurusu[sektor - 1]!;
      this.efektler.push({ resim, kare: 1, boy: [70, 95, 140][kademe]! * this.olcek, ...yuzey, gemi: kimlik, kat: 'katli', gecen: 0, sure: 0.35 });
    }
    this.carpma.ekle(kimlik, yuzey, this.boss.skilRengi(kademe), Math.max(en, 80 * this.olcek), ([1, 2, 3] as const)[kademe]!, 0, saniye);
    this.sarsinti = { bas: saniye, guc: [2, 4, 7][kademe]!, sure: 0.35 };
  }

  /** Özel ad Türkçede de noktasız I ile büyür: ORGANIX. */
  private gezegenAdi(ad: string): string {
    const yazi = this.t(`gezegen.${ad}` as Anahtar);
    return yazi.toLocaleUpperCase(ad === 'organix' ? 'en' : this.dil);
  }

  /** Gezegenin saldırısı gemiye değdi. Vuruş kareleri yaratıklarınkidir. */
  private gezegenDarbesi({ saldiri, yer, sira }: Extract<Kare['olaylar'][number], { tur: 'gezegenDarbesi' }>, g: Goruntu, saniye: number): void {
    const agir = saldiri === 'kes' || saldiri === 'diken';
    const hedefler = yer === null ? [OYUNCU, ...g.destekler.filter((_, i) => g.destekCanlari[i]! > 0).map((d) => DESTEK_KIMLIGI[d])] : [yer];
    if (saldiri !== 'diken') for (const hedef of hedefler) this.organik?.olay({ tur: 'organikVurdu', hedef, efekt: saldiri === 'kes' ? 'pence' : 'asit', guc: agir ? 2 : saldiri === 'kaya' ? 1 : 0, x: 0 }, saniye);
    if (saldiri !== 'isin' || sira === 0) this.sarsinti = { bas: saniye, guc: agir ? 5 : saldiri === 'isin' ? 4 : 2.5, sure: 0.4 };
  }

  /** Titanın skili gemiye değdi: vuruş efektleri `iskelet.json`daki `vurus_efektleri`dir. */
  private titanDarbesi({ kademe, sira }: Extract<Kare['olaylar'][number], { tur: 'titanDarbesi' }>, saniye: number): void {
    const { etkinlik } = this;
    if (!etkinlik) return;
    const { yildizHalka, catlak, patlama } = etkinlik.sahne.skiller.r;
    const { en } = this.filo.ana.boyut;
    const yuzey = { x: 0.24 * en, y: 0 };
    const ekle = (resim: HTMLCanvasElement, sure: number, kat = 1) => this.efektler.push({ resim, kare: 8, boy: (resim.width / 8) * kat, ...yuzey, gemi: OYUNCU, kat: 'katli', gecen: 0, sure });
    const son = sira === TITAN_ZAMANI[kademe]!.darbeler.length - 1;
    if (kademe === 0) {
      ekle(yildizHalka, 0.5);
      ekle(catlak, 0.55);
    } else if (kademe === 1) {
      ekle(patlama, 0.65, 1.2);
      ekle(yildizHalka, 0.4);
    } else if (son) ekle(patlama, 0.6, 1.3);
    if (kademe < 2 || son) this.carpma.ekle(OYUNCU, yuzey, '#ffb040', en, ([1, 2, 3] as const)[kademe]!, 0, saniye);
    this.sarsinti = { bas: saniye, guc: [2, 4, son ? 6 : 2][kademe]!, sure: 0.35 };
  }

  private alev(c: CanvasRenderingContext2D, yer: Nokta, boy: number, saniye: number, faz: number): void {
    const { ates } = this.r;
    c.globalAlpha = 0.65 + 0.25 * Math.sin(saniye * 11 + faz);
    c.drawImage(ates, yer.x - ates.width / 2, yer.y + boy * 0.35 - ates.height * 0.7);
    c.globalAlpha = 1;
  }

  /** Düşmanın can barının üst kenarı, tuval pikseli. */
  private barUstu(d: Pick<Goruntu['dusmanlar'][number], 'id' | 'tip'>): number {
    return Math.max((this.organik ? 6 : 2) * this.olcek, this.izler.get(d.id)!.yer.y - this.govde(d).height / 2 - (this.g?.kapi ? 5 : this.g?.av ? 24 : 9) * this.olcek);
  }
  private barEni(tip: Goruntu['dusmanlar'][number]['tip']): number {
    return dusmanVerisi.tipler[tip].genislik >= DUSMAN_BARI.genisGemi ? DUSMAN_BARI.genisEn : DUSMAN_BARI.en;
  }
  /** Hasar sayısı can barının üstüne binmez: barın üstünden, yer yoksa yanından başlar. */
  private sayiYeri(kimlik: number, yer: Nokta, boy: number, sapma: number): Nokta {
    const o = this.olcek;
    const d = this.g?.dusmanlar.find((x) => x.id === kimlik);
    // Korsan gemisinin üstünde can ve ışık hızı barları var, sayı burnunun yanından süzülür
    if (d?.korsan) return { x: yer.x - Math.max(58, korsan.gemiler[d.korsan].genislik * 0.42) * o + this.sapma(sapma * 0.6), y: korsan.sahne.gemi.y * o - 14 * o };
    const destek = this.destekBul(kimlik);
    if ((!d && !destek) || !this.sektor || (d && dusmanVerisi.tipler[d.tip].boss)) return { x: yer.x + this.sapma(sapma), y: yer.y - (destek || d ? 26 : 34) * o };
    const [ust, en] = d ? [this.barUstu(d), this.barEni(d.tip)] : [yer.y - DESTEK_BAR_YERI * o, DESTEK_BARI.en];
    const y = ust - (boy / 2 + 2) * o;
    // Sayı yukarı süzülür: üstte yeterince yer yoksa barın sağına yazılır.
    return y >= (boy / 2 + 14) * o ? { x: yer.x + this.sapma(sapma), y } : { x: yer.x + (en / 2 + boy * 1.3) * o + Math.abs(this.sapma(12)), y: ust + (boy / 2 + 12) * o };
  }

  private dusmanBariCiz(c: CanvasRenderingContext2D, d: Goruntu['dusmanlar'][number], dt: number): void {
    if (organikMi(d)) this.organik?.cubukCiz(c, d, this.simdi, (...a) => this.yaz(c, ...a));
    if (dusmanVerisi.tipler[d.tip].boss || d.giris < 1 || d.korsan) return;
    if ((d.yaratik || (d.organik?.ad === 'larva' || d.organik?.ad === 'ucan_parazit')) && d.can >= d.enCokCan) return; // Kalabalıkta yalnızca yaralıların barı görünür
    const o = this.olcek;
    const iz = this.izler.get(d.id)!;
    const en = d.yaratik ? 26 * Math.sqrt(d.yaratik.boy) : this.barEni(d.tip);
    const y = this.barUstu(d);
    this.inceBar(c, iz.yer.x, y, en, DUSMAN_BARI, iz.can, iz.hayalet);
    if (d.kalkan > 0) {
      c.fillStyle = '#8fe0ff';
      c.fillRect(Math.round(iz.yer.x - (en / 2) * o), Math.round(y - 3 * o), Math.round((en * o * d.kalkan) / d.enCokKalkan), Math.max(1, Math.round(1.6 * o)));
    }
  }

  /** Yuvarlak uçlu ince can barı, `x` ortasıdır. `iz` az önce kaybedilen canı beyaz gösterir. */
  private inceBar(c: CanvasRenderingContext2D, x: number, y: number, en: number, { boy, renk, acik, bos }: { boy: number; renk: string; acik: string; bos: string }, oran: number, iz = 0): void {
    const o = this.olcek;
    const [sol, ust, w, h] = [Math.round(x - (en / 2) * o), Math.round(y), en * o, boy * o];
    const kutu = (kayma: number, genislik: number, renk_: string) => {
      c.fillStyle = renk_;
      c.beginPath();
      c.roundRect(sol - kayma, ust - kayma, genislik + 2 * kayma, h + 2 * kayma, (1.5 * o) + kayma / 2);
      c.fill();
    };
    kutu(1.2 * o, w, '#030812');
    kutu(0, w, bos);
    if (iz > oran) kutu(0, w * Math.min(1, iz), '#f2f6ff');
    if (oran <= 0) return;
    const dolu = Math.max(2 * o, w * Math.min(1, oran));
    kutu(0, dolu, renk);
    c.fillStyle = acik;
    c.fillRect(sol + o, ust + 0.6 * o, Math.max(0, dolu - 2 * o), Math.max(1, 0.9 * o));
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

  private mermiCiz(c: CanvasRenderingContext2D, g: Goruntu, m: Goruntu['mermiler'][number], saniye: number): void {
    const yoldaki = this.yoldakiler.get(m.id);
    if (!yoldaki) return;
    const { bas, son, yol, kalan } = yoldaki;
    const oyuncudan = m.kaynak === OYUNCU;
    const efekt = m.yetenek && skillEfekti(m.yetenek).mermi;
    if (m.yetenek && skillEfekti(m.yetenek).ozel === 'hat') return; // Tek büyük mermi olarak çizilir
    if (efekt) {
      const kaynak = this.skill.al(efekt.resim);
      if (!kaynak) return;
      if (efekt.nisan) this.nisan(c, son, 0.85 + 0.5 * (1 - yol) ** 2, saniye, Math.min(1, yol * 5));
      // Kavisli gidenler sırayla üstten ve alttan dolanır.
      const yon = DOLANMA[m.id % DOLANMA.length]!;
      const { x, y, aci } = kavisliYol(bas, son, yol, (efekt.kavis ?? 0) * kalan * this.olcek * yon);
      // Üstten dolanan uzaklaşıp küçülür, alttan dolanan yaklaşıp büyür.
      const boy = efekt.kavis ? 1 + 0.28 * yon * Math.sin(Math.PI * yol) : 1;
      c.save();
      if (this.bitis) c.globalAlpha *= Math.min(1, (1 - yol) / 0.2); // Hedefi kalmadı, sönerek biter
      if (yol > 0.7) this.yuzeydeKes(c, bas, son);
      c.translate(x, y);
      c.rotate(aci);
      c.scale(boy, boy);
      c.drawImage(kaynak.resim, -kaynak.resim.width * 0.7, -kaynak.resim.height / 2);
      c.restore();
      return;
    }
    if (m.kaynak > OYUNCU && g.dusmanlar.some((d) => d.id === m.kaynak && d.tip === 'nisanci')) return this.lazer.al(m.id, bas, son, yol);
    if (m.dron !== undefined) return this.atisCiz(c, 'dron_mermi', bas, son, yol);
    if (m.kaynak > OYUNCU && this.etkinlik) {
      c.save();
      this.yuzeydeKes(c, bas, son);
      this.etkinlik.sahne.skiller.mermiCiz(c, bas, son, yol, saniye);
      c.restore();
      return;
    }
    const resim = oyuncudan ? this.r.mermi[g.sinif] : m.kaynak === SIFACI ? this.r.sifaMermisi : m.kaynak === GUCLENDIRICI ? this.r.gucMermisi : m.kaynak === YAGMACI ? this.r.yagmaMermisi : this.sektor!.mermi;
    c.save();
    if (this.bitis) c.globalAlpha *= Math.min(1, (1 - yol) / 0.2);
    if (yol > 0.7 && m.hedef !== OYUNCU || m.kaynak > OYUNCU) this.yuzeydeKes(c, bas, son);
    c.translate(bas.x + (son.x - bas.x) * yol, bas.y + (son.y - bas.y) * yol);
    if (g.kapi && oyuncudan) c.rotate(Math.atan2(son.y - bas.y, son.x - bas.x)); // Hedefler her yandadır
    c.drawImage(resim, -resim.width / 2, -resim.height / 2);
    c.restore();
  }

  private efektCiz(c: CanvasRenderingContext2D, e: Efekt, kat: 'arka' | 'on'): void {
    if (e.gecen < 0) return; // Sırası gelmedi
    if (kat === 'on') this.cizilen.add(e);
    const katli = e.kat === 'katli';
    if ((e.kat ?? 'on') !== kat && e.kat !== 'sarar' && !katli) return;
    const kaynak = typeof e.resim === 'string' ? this.skill.al(e.resim) : { resim: e.resim, kare: e.kare };
    if (!kaynak) return;
    const { resim, kare: kareSayisi } = kaynak;
    const p = e.gecen / e.sure;
    const kareEni = resim.width / kareSayisi;
    const kare = Math.min(kareSayisi - 1, Math.floor(p * kareSayisi));
    const boy = (e.boy || kareEni) * (e.oran ?? 1) * (e.buyu ? 0.25 + p : 1) * (katli ? (kat === 'arka' ? 1.25 : 0.72) : 1);
    const yer = e.gemi === undefined ? { x: 0, y: 0 } : this.gemiYeri(e.gemi, this.simdi)!;
    const yukseklik = (boy * resim.height) / kareEni;
    const gorsel = e.kat === 'sarar' && kat === 'on' && resim instanceof HTMLCanvasElement ? onYuz(resim) : resim;
    c.globalAlpha = (e.tut ? Math.min(1, p * 8, (1 - p) * 4) : kareSayisi === 1 ? Math.max(0, 1 - p) : 1) * (this.azalt ? 0.6 : 1) * (gorsel === resim ? 1 : ON_YUZ) * (katli && kat === 'on' ? 0.85 : 1);
    c.drawImage(gorsel, kare * kareEni, 0, kareEni, resim.height, yer.x + e.x - boy / 2 + (e.hiz?.x ?? 0) * e.gecen, yer.y + e.y - yukseklik / 2 + (e.hiz?.y ?? 0) * e.gecen, boy, yukseklik);
    c.globalAlpha = 1;
  }
  /** Bu karede çizilenler: düşmanıyla birlikte çizilen efekt ikinci kez çizilmez. */
  private readonly cizilen = new Set<Efekt>();
  private skillEfektiEkle({ resim, sure }: { resim: EfektResmi; sure: number }, yer: Nokta): void {
    this.efektler.push({ resim, kare: 1, boy: 0, ...yer, gecen: 0, sure });
  }

  /** Aynı düşmanda art arda patlayanlar üst üste binmez: yayılır, sonrakiler küçülür, fazlası çizilmez. */
  private vurusEkle({ resim, sure }: { resim: EfektResmi; sure: number }, hedef: number, yer: Nokta, yayilma: number): void {
    const boss = this.g?.dusmanlar.some((d) => d.id === hedef && d.tip === 'boss');
    const sira = this.efektler.filter((e) => e.hedef === hedef && e.resim === resim).length;
    const dag = vurusDagilimi(sira, boss ? 'boss' : 'dusman');
    if (!dag) return;
    this.efektler.push({ resim, kare: 1, boy: 0, x: yer.x + dag.x * yayilma * this.olcek, y: yer.y + dag.y * yayilma * this.olcek, oran: dag.oran, hedef, gecen: 0, sure, kat: 'katli' });
  }

  /** Bozucu yaşadıkça düşmanlara büyüyerek giden mor dalgalar yollar. */
  private bozmaDalgasi(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    const sira = g.destekler.indexOf('bozucu');
    const hedefler = g.dusmanlar.filter((d) => d.giris >= 1);
    if (sira < 0 || g.destekCanlari[sira]! <= 0 || g.sonuc !== 'suruyor' || hedefler.length === 0) return;
    const bas = this.filo.gemiler.bozucu.burun(saniye);
    const son = {
      x: Math.min(...hedefler.map((d) => this.dusmanYeri(d, saniye).x)),
      y: hedefler.reduce((t, d) => t + this.dusmanYeri(d, saniye).y, 0) / hedefler.length,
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
  private duranEfektler(c: CanvasRenderingContext2D, g: Goruntu, id: Aktif, saniye: number, kat: 'arka' | 'on'): void {
    const { gemide, alanda, dusmanda } = skillEfekti(id);
    if (dusmanda?.resim === 'ates' && kat === 'on') for (const d of g.dusmanlar) if (d.giris >= 1) this.alev(c, this.izler.get(d.id)!.yer, this.govde(d).height, saniye, d.id);
    const yas = saniye - (this.baslama.get(id) ?? saniye);
    for (const duran of [gemide ?? alanda ?? []].flat()) {
      if ((duran.kat ?? 'on') !== kat && duran.kat !== 'sarar') continue;
      const resim = this.skill.al(duran.resim)?.resim;
      if (!resim) continue;
      const { x, y } = gemide ? this.filo.ana.merkez(saniye) : this.orta!;
      const suzul = (duran.suzul ?? 0) * Math.sin(saniye * 3);
      c.globalAlpha = duran.alfa * Math.min(1, yas * 5) * (0.88 + 0.12 * Math.sin(saniye * 6)) * (this.azalt ? 0.6 : 1) * (duran.kat === 'sarar' && kat === 'on' ? ON_YUZ : 1);
      c.drawImage(duran.kat === 'sarar' && kat === 'on' ? onYuz(resim) : resim, x + (duran.dx ?? 0) * this.olcek - resim.width / 2, y + ((duran.dy ?? 0) + suzul) * this.olcek - resim.height / 2);
    }
    c.globalAlpha = 1;
  }

  /** Görünen düşmanların ortası, hiç yoksa düşman alanının ortası. */
  private dusmanOrtasi(g: Goruntu): Nokta {
    const yerler = g.dusmanlar.filter((d) => d.giris >= 1).map((d) => this.dusmanYeri(d, this.simdi));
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
  /** Önizleme rozetinin sağında durur, savaş yazılarına karışmaz. */
  private etkiYazisi(c: CanvasRenderingContext2D, saniye: number): void {
    const kalan = this.etki ? this.etki.bas + ETKI_SURESI - saniye : 0;
    if (kalan <= 0) return;
    c.globalAlpha = Math.min(1, kalan * 3, (ETKI_SURESI - kalan) * 6);
    this.yaz(c, this.etki!.metin, 88 * this.olcek, 18 * this.olcek, 13, '#8ff0b5', 'left');
    c.globalAlpha = 1;
  }

  private nihaiAdi(c: CanvasRenderingContext2D, saniye: number): void {
    const k = this.karartma;
    if (!k) return;
    const p = (saniye - k.bas) / Math.min(AD_SURESI, k.sure);
    const o = this.olcek;
    c.globalAlpha = Math.max(0, Math.min(1, p * 10, (1 - p) * 5));
    this.yaz(c, this.t(`yetenek.${k.id}`).toLocaleUpperCase(this.dil), ((this.sahne.yalin ? 88 : 150) - 14 * Math.max(0, 1 - p * 9)) * o, (this.sahne.yalin ? 26 : 156) * o, 22, '#ffffff', 'left', 5);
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
  private hatMermileri(c: CanvasRenderingContext2D, saniye: number): void {
    const ilkX = this.sahne.yerlesim.yuvalar[0]!.x * this.olcek;
    this.hatlar = this.hatlar.filter(({ id, bas: an, cikis: bas, aci }) => {
      const kaynak = this.skill.al(skillEfekti(id).resim!);
      if (!kaynak) return true;
      const { resim } = kaynak;
      const x = bas.x + (ilkX - bas.x) * (saniye - an) * mermiHizi({ yetenek: id });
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
    if (hal && this.bitis) hal.kalinlik *= Math.max(0, 1 - (saniye - this.bitis.an) / 0.25); // Gemi giderken ışın söner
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

  private simsekCak(bas: Nokta, son: Nokta, boy: number): void {
    if (this.simsekler.length < (this.azalt ? 4 : 14)) this.simsekler.push({ bas: { ...bas }, son: { ...son }, boy: boy * this.olcek, gecen: 0, ters: Math.random() < 0.5 });
  }
  private simsekleriCiz(c: CanvasRenderingContext2D, dt: number): void {
    const resim = this.skill.al('simsek')?.resim;
    this.simsekler = this.simsekler.filter((s) => (s.gecen += dt) < SIMSEK_SURESI);
    if (!resim) return;
    for (const { bas, son, boy, gecen, ters } of this.simsekler) {
      const p = gecen / SIMSEK_SURESI;
      const uzunluk = Math.hypot(son.x - bas.x, son.y - bas.y);
      c.save();
      c.translate(bas.x, bas.y);
      c.rotate(Math.atan2(son.y - bas.y, son.x - bas.x));
      if (ters) c.scale(1, -1);
      c.globalAlpha = Math.min(1, (1 - p) * 1.6) * (this.azalt ? 0.7 : 1);
      const kalin = boy * (1 - 0.45 * p);
      c.drawImage(resim, 0, -kalin / 2, uzunluk, kalin);
      c.restore();
    }
  }

  /** Işınlanma Saldırısı: gemi kaybolur, hedefin arkasında belirip vurur, yerine döner. Görünmezlikte saydamlaşır. */
  private isinlan(saniye: number, gorunmez: boolean, dt: number): void {
    const { ana } = this.filo;
    const hal = this.isinlanma && isinlanmaHali(saniye - this.isinlanma.an);
    if (this.isinlanma && !hal) this.isinlanma = null;
    const hedef = this.isinlanma && this.izler.get(this.isinlanma.hedef)?.yer;
    const orada = !!hal?.orada && !!hedef;
    ana.ters = orada;
    const ev = this.sahne.yerlesim.oyuncu;
    this.filo.isin = orada ? { x: Math.min(this.sahne.genislik - 61, hedef.x / this.olcek + 88) - ev.x - this.filo.kayma, y: Math.max(34, Math.min(146, hedef.y / this.olcek)) - ev.y } : { x: 0, y: 0 };
    ana.alfa = hal ? Math.max(0, hal.alfa) : ana.alfa + ((gorunmez ? 0.7 : 1) - ana.alfa) * Math.min(1, dt * 6);
  }

  /** Hayalet Gemi: dev korsan gemisi soldan sağa geçer, ardında soluk izleri kalır. */
  private gecenGemi(c: CanvasRenderingContext2D, saniye: number): void {
    if (!this.gecis) return;
    const p = (saniye - this.gecis.an) / GECIS_SURESI;
    if (p >= 1) {
      this.gecis = null;
      return;
    }
    const resim = this.skill.al(skillEfekti(this.gecis.id).resim!)?.resim;
    if (!resim) return;
    const o = this.olcek;
    for (const [iz, alfa] of this.azalt ? ([[0, 0.75]] as const) : ([[0.09, 0.14], [0.045, 0.28], [0, 0.95]] as const)) {
      const x = (-150 + (this.sahne.genislik + 305) * (p - iz)) * o;
      c.globalAlpha = alfa;
      c.save();
      c.translate(x, (92 + Math.sin(saniye * 3.2) * 5) * o);
      c.rotate(Math.sin(saniye * 3.2 + 1) * 0.035);
      c.drawImage(resim, -resim.width / 2, -resim.height / 2);
      c.restore();
    }
    c.globalAlpha = 1;
  }

  /** Manyetik Çekim: dönen girdap düşmanların arkasında açılır, ışıkları içine çekilir. */
  private miknatisCiz(c: CanvasRenderingContext2D, saniye: number): void {
    if (!this.miknatis) return;
    const p = (saniye - this.miknatis.an) / 1.3;
    const resim = this.skill.al(skillEfekti(this.miknatis.id).resim!)?.resim;
    if (!resim || p >= 1) return;
    const { x, y } = this.delikYeri;
    c.save();
    c.translate(x, y);
    c.scale(1, 0.72); // Yatık durur, derinlik verir
    c.rotate(-saniye * 5);
    c.globalAlpha = Math.min(1, p * 7, (1 - p) * 4) * (this.azalt ? 0.6 : 0.95);
    const kat = 0.5 + 0.5 * Math.min(1, p * 5);
    c.drawImage(resim, (-resim.width / 2) * kat, (-resim.height / 2) * kat, resim.width * kat, resim.height * kat);
    c.restore();
  }

  /** Büyük Fırtına'nın bulutları: gerideki soluk ve küçük, öndeki parlak ve büyük. */
  private bulutlar(c: CanvasRenderingContext2D, saniye: number, kat: 'arka' | 'on'): void {
    const resim = this.skill.al('firtina_bulutu')?.resim;
    if (!resim) return;
    const o = this.olcek;
    const an = Math.min(1, (saniye - (this.baslama.get('buyuk_firtina') ?? saniye)) * 3);
    const bulutlar = kat === 'arka' ? [[470, 12, 0.85, 0.6], [640, 8, 0.95, 0.7], [810, 14, 0.85, 0.6]] : [[555, -14, 1.05, 1], [735, -18, 1.15, 1]];
    bulutlar.forEach(([x, y, boy, alfa], i) => {
      c.globalAlpha = alfa! * an * (this.azalt ? 0.6 : 1);
      const [en, yuk] = [resim.width * boy!, resim.height * boy!];
      c.drawImage(resim, (x! + this.fark.dusman + Math.sin(saniye * 0.9 + i * 2) * 10) * o - en / 2, (y! - 60 * (1 - an)) * o - yuk / 2, en, yuk);
    });
    c.globalAlpha = 1;
  }
  private buyukFirtina(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    const hedefler = g.dusmanlar.filter((d) => d.giris >= 1);
    const an = Math.floor(saniye * (this.azalt ? 4 : 9));
    if (an !== this.sonYildirim && hedefler.length > 0) {
      this.sonYildirim = an;
      const { x, y } = this.izler.get(hedefler[an % hedefler.length]!.id)!.yer;
      const son = { x: x + this.sapma(g.boss ? 120 : 24), y: y + this.sapma(20) };
      this.simsekCak({ x: son.x + this.sapma(130), y: 18 * this.olcek }, son, 62);
      this.skillEfektiEkle({ resim: 'firtina_vurus_kucuk', sure: 0.25 }, son);
    }
    this.bulutlar(c, saniye, 'on');
  }

  /** Top Yıldırım: yavaşça ilerleyen küre çevresindekilere şimşek atar. */
  private topYildirim(c: CanvasRenderingContext2D, g: Goruntu, id: Aktif, saniye: number): void {
    const resim = this.skill.al('top_yildirim')?.resim;
    if (!resim) return;
    const o = this.olcek;
    const { gecikme = 0, etki } = aktifTanimi(id);
    const yas = saniye - (this.baslama.get(id) ?? saniye);
    const p = Math.min(1, yas / (gecikme + etki['sure']!));
    const [bas, orta] = [this.filo.ana.burun(saniye), this.orta!];
    const yol = 1 - (1 - Math.min(1, p * 1.25)) ** 2;
    const x = bas.x + 30 * o + (orta.x - bas.x - 30 * o) * yol;
    const y = bas.y + (orta.y - bas.y) * yol + Math.sin(saniye * 2.6) * 5 * o;
    c.lineWidth = 2 * o;
    c.strokeStyle = '#ffd86b';
    c.globalAlpha = 0.9;
    if (yas > gecikme) for (const d of g.dusmanlar.filter((e) => e.giris >= 1).slice(0, etki['hedefSayisi'])) {
      const { yer } = this.izler.get(d.id)!;
      if (Math.floor(saniye * 12 + d.id) % 3 > 0) this.kivrim(c, { x, y }, yer, Math.floor(saniye * 16) + d.id * 13);
    }
    const boy = Math.min(1, yas * 3) * (1 + 0.06 * Math.sin(saniye * 17));
    c.save();
    c.translate(x, y);
    c.rotate(saniye * 2.2);
    c.globalAlpha = Math.min(1, (1 - p) * 8) * (this.azalt ? 0.6 : 1);
    c.drawImage(resim, (-resim.width / 2) * boy, (-resim.height / 2) * boy, resim.width * boy, resim.height * boy);
    c.restore();
  }
  /** İki nokta arasında kırık elektrik çizgisi. */
  private kivrim(c: CanvasRenderingContext2D, bas: Nokta, son: Nokta, tohum: number): void {
    const [dx, dy] = [son.x - bas.x, son.y - bas.y];
    c.beginPath();
    c.moveTo(bas.x, bas.y);
    for (let i = 1; i < 6; i++) {
      const s = Math.sin(tohum * 12.9 + i * 78.2) * 43758.5;
      const sap = (s - Math.floor(s) - 0.5) * 22 * this.olcek;
      c.lineTo(bas.x + (dx * i) / 6, bas.y + (dy * i) / 6 + sap);
    }
    c.lineTo(son.x, son.y);
    c.stroke();
  }

  private dronYeri(i: number, saniye: number): Nokta {
    const p = this.dronlar.yer(i, saniye, this.filo.ana.merkez(saniye), this.filo.kayma + this.fark.x);
    return { x: p.x + 15 * this.olcek, y: p.y };
  }
  /** Yolun `yol` kadarında, gittiği yöne bakan mermi. */
  private atisCiz(c: CanvasRenderingContext2D, ad: EfektResmi, bas: Nokta, son: Nokta, yol: number): void {
    const resim = this.skill.al(ad)?.resim;
    if (!resim) return;
    c.save();
    c.translate(bas.x + (son.x - bas.x) * yol, bas.y + (son.y - bas.y) * yol);
    c.rotate(Math.atan2(son.y - bas.y, son.x - bas.x));
    c.drawImage(resim, -resim.width * 0.7, -resim.height / 2);
    c.restore();
  }
  private ilkHedef(g: Goruntu, i = 0): Nokta | undefined {
    const sahne = g.dusmanlar.filter((d) => d.giris >= 1);
    return sahne.length ? this.izler.get(sahne[i % sahne.length]!.id)?.yer : undefined;
  }
  /** Sürekli hasarın görüntüsü: atıcı aralıklarla mermi yollar. */
  private surenAtis(c: CanvasRenderingContext2D, ad: EfektResmi, bas: Nokta, son: Nokta, saniye: number, faz: number, hiz = 2.4): void {
    const yol = ((saniye * hiz + faz) % 1) * 1.25;
    if (yol <= 1) this.atisCiz(c, ad, bas, son, yol);
  }

  /** Avcı Dronlar: ikisi hedefin üst ve alt çaprazında dolanır. */
  private avcilar(c: CanvasRenderingContext2D, g: Goruntu, id: Aktif, saniye: number): void {
    const resim = this.skill.al('avci_dron')?.resim;
    const hedef = this.ilkHedef(g) ?? this.dusmanOrtasi(g);
    if (!resim) return;
    const o = this.olcek;
    const gemi = this.filo.ana.burun(saniye);
    const p = Math.min(1, (saniye - (this.baslama.get(id) ?? saniye)) * 1.6);
    for (const yan of [-1, 1]) {
      const son = { x: hedef.x - (104 + 12 * Math.sin(saniye * 1.7 + yan)) * o, y: Math.max(30 * o, Math.min(158 * o, hedef.y + yan * (36 + 8 * Math.sin(saniye * 2.3 + yan * 2)) * o)) };
      const yer = { x: gemi.x + (son.x - gemi.x) * p, y: gemi.y + (son.y - gemi.y) * p };
      if (p === 1 && this.ilkHedef(g)) this.surenAtis(c, 'dron_mermi', { x: yer.x + 18 * o, y: yer.y }, hedef, saniye, yan * 0.25);
      c.save();
      c.translate(yer.x, yer.y);
      c.rotate(Math.atan2(hedef.y - yer.y, hedef.x - yer.x) * 0.7);
      c.drawImage(resim, -resim.width / 2, -resim.height / 2);
      c.restore();
    }
  }
  private taret(c: CanvasRenderingContext2D, g: Goruntu, id: Aktif, saniye: number): void {
    const resim = this.skill.al('taret')?.resim;
    if (!resim) return;
    const o = this.olcek;
    const p = Math.min(1, (saniye - (this.baslama.get(id) ?? saniye)) * 3);
    const [x, y] = [(TARET_YERI.x + this.taretFarki) * o, (TARET_YERI.y - 40 * (1 - p) ** 2) * o];
    const hedef = this.ilkHedef(g);
    if (hedef && p === 1) this.surenAtis(c, 'taret_mermisi', { x: x + 20 * o, y: y - 4 * o }, hedef, saniye, 0, 2);
    c.globalAlpha = p;
    c.drawImage(resim, x - resim.width / 2, y - resim.height / 2);
    c.globalAlpha = 1;
  }
  /** Tam Filo: bütün dronlar düşmanlara dağılarak ateş eder. */
  private filoAtesi(c: CanvasRenderingContext2D, g: Goruntu, saniye: number): void {
    for (let i = 0; i < EN_COK_DRON; i += this.azalt ? 3 : 1) {
      const hedef = this.ilkHedef(g, i);
      if (hedef) this.surenAtis(c, 'dron_mermi', this.dronYeri(i, saniye), hedef, saniye, (i * 0.37) % 1, 1.5);
    }
  }

  /** Can Emici: hedeften gemiye dalgalanarak akan yeşil can. */
  private akislariCiz(c: CanvasRenderingContext2D, saniye: number): void {
    const resim = this.skill.al('can_akisi')?.resim;
    this.akislar = this.akislar.filter((a) => saniye - a.an < 0.7);
    if (!resim) return;
    const son = this.filo.ana.merkez(saniye);
    for (const { hedef, an } of this.akislar) {
      const bas = this.izler.get(hedef)?.yer;
      if (!bas) continue;
      const p = (saniye - an) / 0.7;
      const uzak = Math.hypot(son.x - bas.x, son.y - bas.y);
      const [sol, sag] = [uzak * Math.max(0, p * 1.7 - 0.7), uzak * Math.min(1, p * 1.7)];
      c.save();
      c.translate(bas.x, bas.y);
      c.rotate(Math.atan2(son.y - bas.y, son.x - bas.x));
      c.globalAlpha = Math.min(1, (1 - p) * 4) * (this.azalt ? 0.6 : 0.95);
      const boy = resim.height * 0.6 * (1 + 0.1 * Math.sin(saniye * 20));
      c.drawImage(resim, sol, -boy / 2, Math.max(1, sag - sol), boy);
      c.restore();
    }
  }

  /** Isı Dalgası: gemiden düşmanlara art arda giden yaylar. */
  private isiDalgasi(c: CanvasRenderingContext2D, saniye: number): void {
    const kaynak = this.skill.al('isi_dalgasi');
    if (!kaynak) return;
    const [bas, son] = [this.filo.ana.burun(saniye), this.orta!];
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
    const yerler = this.sahne.yerlesim.yuvalar.slice(0, 4).map((_, i) => this.yuvaYeri(i));
    const bossVar = this.g?.dusmanlar.some((d) => dusmanVerisi.tipler[d.tip].boss);
    const kayma = this.g?.boss ? 170 : bossVar ? 70 : 0;
    return { x: yerler.reduce((t, n) => t + n.x, 0) / yerler.length - kayma * this.olcek, y: yerler.reduce((t, n) => t + n.y, 0) / yerler.length };
  }
  private deligiYurut(acik: boolean, saniye: number, dt: number): void {
    if (acik && this.delik?.bitis !== null) this.delik = { bas: saniye, bitis: null };
    else if (!acik && this.delik?.bitis === null) this.delik.bitis = saniye;
    const cekiliyor = acik || this.miknatis !== null;
    this.cekim += ((cekiliyor ? 1 : 0) - this.cekim) * Math.min(1, dt * (this.miknatis ? 6 : acik ? 3 : 7));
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

  /** Önizlemede pasifin etkisi başladı: gemi ışıldar, kazandırdığı değer üstünde yazar. */
  private etki: { metin: string; bas: number } | null = null;
  etkiyiGoster(metin: string, saniye: number): void {
    const yer = this.filo.ana.merkez(saniye);
    this.efektEkle(this.r.isilti, yer, 0.9);
    this.etki = { metin, bas: saniye };
  }
  /** Taret ana gemiyle düşmanların arasında durur. */
  private get taretFarki(): number {
    return (this.fark.x + this.fark.dusman) / 2;
  }

  private arayuz(c: CanvasRenderingContext2D, g: Goruntu, dt: number, saniye: number): void {
    const o = this.olcek;
    const en = c.canvas.width;
    const yaz: Yaz = (metin, x, y, boy, renk, hiza, kenar) => this.yaz(c, metin, x, y, boy, renk, hiza, kenar);
    if (!this.panel || !this.bolum) return;
    this.panel.ciz(c, g, saniye, dt, yaz);
    this.bolum.ciz(c, g, saniye, yaz);
    const kose = this.panel.durumYeri;
    g.oyuncuDurumlari.forEach(({ ad, kat }, i) => {
      const [x, y] = [kose.x + (6 + i * 24) * o, kose.y];
      c.drawImage(this.r.durum[ad], x, y);
      if (kat > 1) this.yaz(c, String(kat), x + 15 * o, y + 14 * o, 9, '#ffffff');
    });
    const { altin, sandikIsigi } = this.r;
    c.drawImage(altin, ALTIN_X * o - altin.width / 2, 201 * o - altin.height / 2);
    this.yaz(c, sayiYaz(g.altin, this.dil), 852 * o, SAYAC_Y * o, 12, '#ffda78', 'right');
    for (const tur of ['normal', 'boss'] as const) {
      const adet = g.sandiklar[tur];
      const [x, y] = [SANDIK_X[tur] * o, 201 * o];
      if (adet > 0) {
        const isik = g.sandikDolu[tur] ? sandikIsigi.dolu : sandikIsigi.var_;
        c.globalAlpha = 0.5 + 0.2 * Math.sin(saniye * (g.sandikDolu[tur] ? 4 : 2.2));
        c.drawImage(isik, x - isik.width / 2, y - isik.height / 2);
      }
      const resim = this.r.sandik[tur];
      c.globalAlpha = adet > 0 ? 1 : 0.45;
      c.drawImage(resim, x - resim.width / 2, y - resim.height / 2);
      c.globalAlpha = 1;
      this.yaz(c, String(adet), x + 15 * o, SAYAC_Y * o, 12.5, adet > 0 ? '#ffeaaa' : '#6e82a0', 'left');
    }
    if (this.kutlama) {
      const p = (saniye - this.kutlama.bas) / 4.5;
      if (p >= 1) this.kutlama = null;
      else if (p > 0) {
        c.globalAlpha = Math.min(1, p * 9, (1 - p) * 5);
        const boy = 24 + 10 * Math.max(0, 1 - p * 9);
        this.yaz(c, this.kutlama.metin, (ayar.genislik / 2) * o, 74 * o, boy, '#ffe28a');
        c.globalAlpha = 1;
      }
    }
    if (this.duyuru) {
      if (saniye > this.duyuru.bitis) this.duyuru = null;
      else this.yaz(c, this.duyuru.metin, ayar.genislik / 2 * o, 24 * o, 14, '#ffe9a8');
    }

    const oda = bolumBul(g.n);
    const boss = g.dusmanlar.find((d) => dusmanVerisi.tipler[d.tip].boss);
    if (boss && !g.etkinlik) {
      if (boss.tip === 'boss') {
        const ikonlar = g.bossDurumlari.filter((durum) => durum !== 'patlama').map((durum) => this.r.durum[durum]);
        this.boss.bariCiz(c, g, this.gezegen ? this.gezegenAdi(oda.yer!.gezegen) : this.t(`dusman.${bossKunyesi(oda).ad}` as Anahtar), yaz, saniye, dt, ikonlar);
      } else {
        const kunye = sektorler[oda.sektor - 1]![boss.tip === 'ortaboss' ? 'ortaboss' : 'miniboss'];
        const bar = this.r.minibossBari;
        const { can, hayalet } = this.izler.get(boss.id)!;
        const x = en / 2 - bar.en / 2;
        bar.ciz(c, x, 2 * o, [{ oran: can, iz: hayalet, renk: 'turuncu' }]);
        this.yaz(c, this.t(`dusman.${kunye.ad}` as Anahtar), en / 2, bar.boy + 11 * o, 11, '#ffd9d2');
        g.bossDurumlari.forEach((durum, i) => c.drawImage(this.r.durum[durum], x + bar.en + (4 + i * 18) * o, 8 * o));
      }
    }
    if (g.sonuc !== 'suruyor') {
      const kazandi = g.sonuc === 'kazandi';
      if (g.kapi) this.yaz(c, this.t(kazandi ? 'kapi.sureBitti' : 'etkinlik.gemiDustu'), YAZI_X * o, 104 * o, 20, '#ffe28a');
      else if (g.etkinlik) this.yaz(c, this.t(kazandi ? 'etkinlik.sureBitti' : 'etkinlik.gemiDustu'), YAZI_X * o, 104 * o, 20, '#ffe28a');
      else if (!this.kutlama) this.yaz(c, this.t(kazandi ? 'serit.kazandi' : 'serit.yenildi'), YAZI_X * o, 88 * o, 20, kazandi ? '#8ff0b5' : '#ff9d8f');
    }
  }

  /** Barın sağında kalan canın çarpanı, altında süren skilin adı. */
  private etkinlikYazilari(c: CanvasRenderingContext2D, g: Goruntu): void {
    if (!g.boss) return;
    const o = this.olcek;
    const { bar, skil } = g.boss;
    const { x, y, genislik } = yildizYiyen.serit.bar;
    this.yaz(c, `×${bar}`, (x + genislik + 14) * o, (y + 26) * o, 17, KADEME_RENGI[3 - bar as Kademe], 'center', 4);
    if (skil) this.yaz(c, this.t(SKIL_ADI[skil.kademe]).toLocaleUpperCase(this.dil), (x + genislik * 0.56) * o, (y + 66) * o, 14, KADEME_RENGI[skil.kademe], 'center', 5);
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
  /** Kara Delik'ten çıkanın yeri mantıktan gelir, ötekiler yuvasındadır. */
  private dusmanYeri(d: Goruntu['dusmanlar'][number], saniye: number): Nokta {
    if (d.korsan) return this.av?.merkez(saniye) ?? { x: korsan.sahne.gemi.x * this.olcek, y: korsan.sahne.gemi.y * this.olcek };
    if (d.organik) {
      const { x, y } = konum(d.organik);
      return this.organik?.merkez(d.id, saniye) ?? { x: x * this.olcek, y: y * this.olcek };
    }
    if (!yaratikli(d)) return this.yuvaYeri(d.yuva);
    return this.kapi?.merkez(d.id, saniye, this.kapiKaymasi(saniye)) ?? { x: d.yaratik.x * this.olcek, y: d.yaratik.y * this.olcek };
  }
  /** Geminin, düşmanların hesabındaki duruşundan kayması: süzülme, giriş ve kaçış. */
  private kapiKaymasi(saniye: number): Nokta {
    const { x, y } = this.filo.ana.merkez(saniye);
    return { x: x - karaDelik.gemi.x * this.olcek, y: y - karaDelik.gemi.y * this.olcek };
  }
  private yuvaYeri(yuva: number): Nokta {
    const { yuvalar, yuvaCikisi, bossYavrulari } = this.sahne.yerlesim;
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
  private govde(d: Pick<Goruntu['dusmanlar'][number], 'tip'> & { id?: number }): Pick<DusmanResmi['govde'], 'width' | 'height'> {
    const ozel = this.kapi ?? this.av ?? this.organik;
    if (ozel) {
      const { en, boy } = ozel.boyut(d.id ?? -1);
      return { width: en, height: boy };
    }
    return this.sektor!.dusman[d.tip === 'boss' ? 'miniboss' : d.tip].govde;
  }
  private sapma(miktar: number): number {
    return (Math.random() - 0.5) * miktar * this.olcek;
  }
  private efektEkle(resim: HTMLCanvasElement, yer: Nokta, sure: number, hedef?: number): void {
    this.efektler.push({ resim, kare: 1, boy: resim.width, ...yer, gecen: 0, sure, ...(hedef !== undefined && { hedef }) });
  }
  private yaziEkle(metin: string, renk: string, boy: number, yer: Nokta, sure = YAZI_SURESI, kenar?: number): void {
    // Hasar sayıları birbirinin üstüne yazılmaz, yenisi yukarıdan başlar.
    const { x } = yer;
    let { y } = yer;
    if ((!kenar || kenar === HASAR_KENARI) && /^[-+\d]/.test(metin)) {
      const cakisir = () => this.yazilar.some((o) => Math.abs(o.x - x) < 0.32 * (boy * metin.length + o.boy * o.metin.length) * this.olcek && Math.abs(o.y - o.gecen * 26 * this.olcek - y) < 0.42 * (boy + o.boy) * this.olcek);
      for (let i = 0; i < 4 && cakisir(); i++) y -= 0.75 * boy * this.olcek;
    }
    this.yazilar.push({ metin, renk, boy, x, y: Math.max(10 * this.olcek, y), gecen: 0, sure, ...(kenar && { kenar }) });
  }
  private yaz(c: CanvasRenderingContext2D, metin: string, x: number, y: number, boy: number, renk: string, hiza: CanvasTextAlign = 'center', kenar = 3): void {
    c.font = `700 ${boy * this.olcek}px "Segoe UI", system-ui, sans-serif`;
    c.textAlign = hiza;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = kenar * this.olcek;
    c.strokeStyle = kenar > 3 ? '#000000' : '#030812e0';
    c.strokeText(metin, x, y);
    c.fillStyle = renk;
    c.fillText(metin, x, y);
  }
}
