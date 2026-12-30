import hayatVerisi from '../veri/hayatAgaci.json';
import destekVerisi from '../veri/destekler.json';
import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';
import yetenekVerisi from '../veri/yetenekler.json';
import sektorler from '../veri/sektorler.json';
import { BOSS_GIRISI, bossKunyesi, BossSavasi, type BossGoruntusu, type BossOlayi, type GemiEtkisi, type Kademe } from './bossSavasi';
import { GezegenSavasi, gezegenSavasiMi, type GezegenOlayi } from './gezegenSavasi';
import gezegenVerisi from '../veri/gezegenSavasi.json';
import { TitanSavasi, type AnaBoss, type DunyaBossu, type TitanOlayi } from './titanSavasi';
import type { KapiEkleri } from './karaDelik';
import { esBolum, KaraDelikSavasi, type KapiOlayi, type Yaratik } from './karaDelikSavasi';
import { KorsanAvi, type AvOlayi, type AvOyuncusu, type KorsanGemisi } from './korsan';
import karaDelik from '../veri/karaDelik.json';
import yildizYiyen from '../veri/yildizYiyen.json';
import { bolumBul, type Bolum } from './bolum';
import { bolumDalgalari, dalgaOlcegi, dalgaYerleri, hizliKesim, organikDalgalari, sonDalgaTuru, type Guc } from './dalga';
import { gorevi, OrganikSavasi, type Organik, type OrganikAdi, type OrganikOlayi } from './organik';
import galaksi2 from '../veri/galaksi2.json';
import { alinanHasar, dusmanCan, dusmanSaldiri, type DusmanTipi, type Ozellikler } from './formuller';
import { bozmaOrani, destekGucu, ilkDestekSeviyeleri, yagmaOrani, type Destek } from './destek';
import {
  aktifDegerleri, aktifTanimi, type Aktif, type AktifTanimi, type SavasYetenekleri, type SinifKurallari,
} from './yetenek';
import { bosHayatBonusu, type HayatBonusu } from './hayat';
import { bosEkipman, type EkipmanEtkisi } from './ekipman';
import type { Rastgele } from './rastgele';

// Mermilerde ve olaylarda bizim gemilerin kimlikleri. Düşmanlarınki 1'den başlar.
export const OYUNCU = 0;
export const TANK = -1;
export const SIFACI = -2;
export const GUCLENDIRICI = -3;
export const BOZUCU = -4;
export const YAGMACI = -5;
/** Destek gemilerinin savaştaki kimliği. */
export const DESTEK_KIMLIGI: Record<Destek, number> = { tank: TANK, sifaci: SIFACI, guclendirici: GUCLENDIRICI, bozucu: BOZUCU, yagmaci: YAGMACI };
export const BOSS_YUVASI = 4;
/** Yuvanın çıkardıkları 5-7, bossun çağırdıkları 8-11. */
const CIKIS_YUVALARI = [5, 6, 7];
const CAGRI_YUVALARI = [8, 9, 10, 11];

export type BossDurumu = 'ofke' | 'hurdaZirhi' | 'buzZirhi' | 'patlama' | 'iyilesme';
export type SektorEtkisi = 'yavaslama' | 'zehir' | 'yanma' | 'zayiflama';
/** Sektörün oyuncuya verdiği etkiler, `sektorler.json` içindeki `etki`. */
export interface SektorEtkileri {
  yavaslama?: { azalma: number; enCok: number; sure: number };
  zehir?: { oran: number; sure: number };
  yanma?: { dakikadaOran: number };
  zayiflama?: { azalma: number };
}
/** Ana gemide görünen etki. `kat` yalnızca birikenlerde 1'den büyüktür. */
export interface OyuncuDurumu {
  ad: SektorEtkisi;
  kat: number;
}

export interface Dusman {
  id: number;
  tip: DusmanTipi;
  /** Savaş alanındaki yer: 0-3 dalga, 4 boss, 5 ve sonrası çağrılanlar. Oyuncu önden başlar, bossa en son vurur. */
  yuva: number;
  can: number;
  enCokCan: number;
  saldiri: number;
  /** Sahneye giriş, 0'dan 1'e. 1 olmadan ne vurur ne vurulur. */
  giris: number;
  atisaKalan: number;
  /** Ateşinin yavaşladığı kalan süre ve oranı. */
  yavas: number;
  yavasOrani: number;
  /** EMP: kalan saniye boyunca ateş edemez. */
  sersem: number;
  /** Vuruşlardan kalan yanma: verilecek toplam hasar ve kalan süre. */
  yanik: { hasar: number; kalan: number };
  /** Hayalet'in zehri: kat, kalan süre ve katın saniyelik hasarı. */
  zehir: { kat: number; kalan: number; hasar: number };
  /** Zırh Kıran: kalan saniye boyunca fazla hasar alır. */
  zayif: { oran: number; kalan: number };
  /** Kalkancının kalkanı. Kırılana kadar arkasındakilere giden mermileri karşılar. */
  kalkan: number;
  enCokKalkan: number;
  /** Kamikazenin gemiye uçuşu, 0'dan 1'e. */
  ucus: number;
  /** Nişancının nişan aldığı gemi. */
  nisan: number | null;
  /** Yuvanın sıradaki sürüsüne kalan saniye ve kalan sürü sayısı. */
  cikis: { kalan: number; adet: number };
  /** Yuvadan çıkanlar ödül vermez. */
  odulsuz: boolean;
  /** Ölünce yerine gelecek düşman sayısı, ilk bölümlerde. */
  yedek: number;
  /** Bölünen düşmanın ödül payı, bölünmediyse 1. */
  pay: number;
  /** Bölünen düşmanın can payı. */
  canPayi: number;
  /** Ölenin yerine geldi, sahneye daha çabuk girer. */
  cabuk: boolean;
  /** Kara Delik Geçidi'nin düşmanı: yerini ve saldırısını `KaraDelikSavasi` yürütür, `tip`i kullanılmaz. */
  yaratik?: Yaratik;
  /** Korsan avının gemisi: yerini `KorsanAvi` yürütür, ateş etmez. */
  korsan?: KorsanGemisi;
  /** 2. galaksinin yaratığı: gücü `tip`inden gelir, yerini ve vuruşunu `OrganikSavasi` yürütür. */
  organik?: Organik;
  /** Ödülü bu tipinkidir: 2. galaksinin son dalgası bossun ödülünü paylaşır. */
  odulTipi?: DusmanTipi;
}
export interface Mermi {
  id: number;
  kaynak: number;
  hedef: number;
  /** Yolun gidilen kısmı, 0'dan 1'e. */
  yol: number;
  hasar: number;
  kritik: boolean;
  /** Yetenekle atıldıysa hangisi, çizim buna bakar. */
  yetenek?: Aktif;
  /** Hedefin çevresindekilere giden pay, `hasar`a oranla. */
  cevre?: number;
  /** Herkese birden atılmıştır, hedefi ölürse başkasına dönmez. */
  alan?: boolean;
  /** Vurunca öteki düşmanlara sıçrar. */
  sicrama?: { adet: number; hasar: number };
  /** Atan dronun sırası. */
  dron?: number;
}
/** Merminin saniyede aldığı yol payı. */
export const mermiHizi = (m: Pick<Mermi, 'yetenek'>) => ((m.yetenek && aktifTanimi(m.yetenek).mermiHizi) ?? 1) / veri.mermiSuresi;
export interface YetenekGoruntusu {
  id: Aktif;
  /** Hazır olmasına kalan oran, 0 hazır. */
  kalan: number;
  /** Hazır olmasına kalan saniye. */
  saniye: number;
  /** Süreli etkisi şu an sürüyor. */
  etkin: boolean;
}
interface AktifDurumu {
  id: Aktif;
  seviye: number;
  kalan: number;
  toplam: number;
  /** Süreli etkinin kalan saniyesi. */
  etki: number;
}
export type SavasOlayi =
  | { tur: 'atis'; kaynak: number; dron?: number }
  /** Anında ulaşan şimşek, `kaynak` yoksa gökten düşer. */
  | { tur: 'simsek'; hedef: number; kaynak?: number; yetenek?: Aktif }
  | { tur: 'vurus'; hedef: number; hasar: number; kritik: boolean; yetenek?: Aktif; yanma?: boolean; zehir?: boolean; bossSkilli?: Kademe }
  | { tur: 'kacinma'; hedef?: number }
  | { tur: 'yetenek'; id: Aktif; kime?: number }
  | { tur: 'dogus' }
  | { tur: 'dayanma' }
  /** Güçlendirici'nin gücü ana gemiye ulaştı. */
  | { tur: 'guc'; oran: number }
  | { tur: 'sifa'; hedef: number; miktar: number }
  | { tur: 'olum'; hedef: number; tip?: DusmanTipi; odulsuz?: boolean; /** Ödülün verilecek kısmı, yoksa tamamı. */ pay?: number; odulTipi?: DusmanTipi; /** 2. galaksinin son dalgasının son yaratığı: bossun yerine geçer. */ sonuncu?: boolean }
  /** Canı biten destek savaşa döndü. */
  | { tur: 'donus'; hedef: number }
  | { tur: 'cagirma' }
  | BossOlayi
  | TitanOlayi | GezegenOlayi
  | KapiOlayi
  | AvOlayi
  | OrganikOlayi
  /** Kamikaze gemiye çarptı. */
  | { tur: 'carpma'; hedef: number }
  /** Kalkancının kalkanı mermiyi karşıladı. */
  | { tur: 'kalkanVurusu'; hedef: number; hasar: number; kirildi: boolean }
  /** Düşmanın üstündeki patlama: Nova seti, ölen düşman, biten kalkan. */
  | { tur: 'setPatlamasi'; hedef: number };

export type SavasSonucu = 'suruyor' | 'kazandi' | 'yenildi';

const { tipler, mekanikler, ozelAv } = dusmanVerisi;
/** Ana boss ağır ağır girer. */
export const girisSuresi = ({ tip, cabuk }: Pick<Dusman, 'tip' | 'cabuk'>) => (tip === 'boss' ? BOSS_GIRISI : cabuk ? veri.hizliKesim.girisSuresi : veri.girisSuresi);
/** Oyuncunun vuruş sırası: boss en sona kalır. */
const sirasi = (d: Pick<Dusman, 'yuva'>) => (d.yuva === BOSS_YUVASI ? Infinity : d.yuva);

/** Kara Delik'ten çıkanlar yuvada durmaz. */
const YUVASIZ = 100;
/** 2. galaksinin yaratıkları yuvada durmaz, numaraları yalnızca vuruş sırasıdır. */
const ORGANIK_YUVASI = 20;
const bosDusman = (id: number): Dusman => ({
  id, tip: 'suru', yuva: YUVASIZ, can: 1, enCokCan: 1, saldiri: 0, giris: 0, atisaKalan: 0, yavas: 0, yavasOrani: 0, sersem: 0,
  yanik: { hasar: 0, kalan: 0 }, zehir: { kat: 0, kalan: 0, hasar: 0 }, zayif: { oran: 0, kalan: 0 }, kalkan: 0, enCokKalkan: 0,
  ucus: 0, nisan: null, cikis: { kalan: 0, adet: 0 }, odulsuz: false, yedek: 0, pay: 1, canPayi: 1, cabuk: false,
});

/** Tek bir bölümün savaşı. Pencere, saat ve çizim bilmez; `ilerle` ile adım adım yürür. */
export class Savas {
  readonly bolum: Bolum;
  readonly dalgaSayisi: number;
  sonuc: SavasSonucu = 'suruyor';
  dalga = 0;
  sure = 0;
  // #yonetici
  olumsuz = false; // Admin panelinden açılır
  // #son
  destekSeviyeleri = ilkDestekSeviyeleri();
  /** Hayat ağacının savaş kuralları. */
  hayat: HayatBonusu = bosHayatBonusu();
  /** Kuşanılan setlerin ve serilerin etkisi. */
  ekipman: EkipmanEtkisi = bosEkipman();
  /** Gelen hasarı candan önce karşılar. */
  kalkan = 0;
  can: number;
  dusmanlar: Dusman[] = [];
  mermiler: Mermi[] = [];
  readonly bossMekanikleri: string[];
  /** Kara Delik Geçidi, normal savaşta null. */
  readonly kapi: KaraDelikSavasi | null = null;
  /** Korsan avı, normal savaşta null. */
  readonly av: KorsanAvi | null = null;
  /** 2. galaksinin yaratıkları, 1. galakside null. */
  private readonly organik: OrganikSavasi | null = null;
  private readonly organikler: OrganikAdi[][] = [];

  private readonly dalgalar: DusmanTipi[][];
  private olaylar: SavasOlayi[] = [];
  private aktifler: AktifDurumu[] = [];
  // #yonetici
  /** Adımın dışında, admin düğmesiyle olanlar. Sonraki adımda bildirilir. */
  private adminOlaylari: SavasOlayi[] = [];
  /** Admin panelinden denenen skiller. Kuşanılmış gibi işler, etkisi bitince silinir. */
  private denenen: (AktifDurumu & { bekliyor: boolean })[] = [];
  // #son
  /** Kullanılmış ama vuruş anı gelmemiş skiller. */
  private bekleyenler: { kalan: number; is: () => void }[] = [];
  private usta: SavasYetenekleri['usta'] = null;
  private kurallar: SinifKurallari = {};
  /** Zayıf Nokta'dan kalan kesin kritik atışlar. */
  private kesinKritik = 0;
  /** Hedef İşaretle'nin işaretlediği düşman. */
  isaretli: number | null = null;
  /** Ölümcül Sabır'ın biriken saniyesi. */
  private sabir = 0;
  /** Sıradaki normal atışın çarpanı: Görünmezlik, Arkadan Vuruş. */
  private sonrakiKat = 1;
  private dronSayaci = 0;
  private dronSirasi = 0;
  private zehirSayaci = 0;
  private atisSayisi = 0;
  private dogusKullanildi = false;
  /** Ölümcül vuruşta dayanma, bölümde bir kez. */
  private dayanmaKullanildi = false;
  private dayanmaKalan = 0;
  private dalgaBasi = true;
  private ilkAtis = true;
  private oyuncuAtisi = 0;
  private araSayaci = 0;
  private sonKimlik = OYUNCU;
  /** Desteklerin kalan can oranı (0-1). 0 olan, `donus` süresi dolunca geri gelir. */
  private destekCani: Partial<Record<Destek, number>> = {};
  /** Canı biten desteklerin dönmesine kalan saniye. */
  private donus: Partial<Record<Destek, number>> = {};
  private sifaSayaci = 0;
  private gucSayaci: number = destekVerisi.guclendirici.etki.aralik; // İlk güç hemen gelir
  private gucKalan = 0;
  private gucOrani = 0;
  private yagmaciAtisi = 0;
  private bossSayaci = 0; // Bossun savaşa girdiğinden beri geçen süre
  /** 10. bölümün 3 barlı bossu, yalnızca sahnedeyken. */
  private ana: AnaBoss | null = null;
  /** Bossun saldırılarından gemide kalan etkiler. */
  private bossEtkileri: Partial<Record<GemiEtkisi['tur'], { oran: number; kalan: number }>> = {};
  private olcek: Guc = { can: 1, saldiri: 1 };
  private readonly etkiler: SektorEtkileri;
  /** Bossun can çarpanı: zırhı ya da iyileşmesi olan boss daha az canla başlar. */
  private readonly bossCani: number;
  private yavaslama = { kat: 0, kalan: 0 };
  private zehirKalan = 0;
  /** Enerji Kalkanı'ndan kalan, `kalkan`ın içindedir ve süresi bitince silinir. */
  private gecici = { miktar: 0, kalan: 0 };
  private onarim = { hiz: 0, kalan: 0 };
  private napalm = { guc: 0, kalan: 0, sayac: 0 };
  /** Çift Lazer, Kara Delik gibi süre boyunca aralıklarla vuran yetenekler. */
  private surekli: { id: Aktif; guc: number; kalan: number; sayac: number }[] = [];
  private yanikSayaci = 0;

  constructor(
    n: number,
    public oyuncu: Ozellikler,
    private readonly rastgele: Rastgele,
    readonly destekler: readonly Destek[] = [],
    yetenekler: SavasYetenekleri = { aktifler: [], usta: null },
    private readonly reset = 0,
    /** Verilirse savaş Yıldız Yiyen'e süreli saldırıdır: sektörün etkileri işlemez, boss ölünce yeniden gelir. */
    private readonly dunya: DunyaBossu | null = null,
    /** Verilirse savaş Kara Delik Geçidi'dir, bu dalgadan başlar. Sektörün etkileri ve bölümün düşmanları gelmez. */
    private readonly kapiGirisi: ({ dalga: number } & Partial<KapiEkleri>) | null = null,
    /** Verilirse savaş korsan avıdır: gemi bu sınıfın ve seviyenin ortalamasına göredir, bölümün düşmanları gelmez, av kendiliğinden bitmez. */
    avOyuncusu: (() => AvOyuncusu) | null = null,
  ) {
    this.bolum = bolumBul(n);
    const { sektor, zorluk } = this.bolum;
    const s = sektorler[sektor - 1]!;
    const kapida = kapiGirisi !== null;
    const { yer } = this.bolum;
    this.etkiler = dunya || kapida || avOyuncusu ? {} : yer ? (galaksi2.gezegenler.find((g) => g.ad === yer.gezegen)!.etki ?? {}) : s.etki;
    this.dalgalar = kapida || avOyuncusu ? [] : dunya ? [['boss']] : bolumDalgalari(n);
    if (!dunya && sektor === ozelAv.sektor) {
      // Nadir av, dalganın ilk küçük düşmanının yerine gelir.
      for (const d of this.dalgalar) {
        const kucuk = d.findIndex((tip) => tip === 'suru' || tip === 'hizli');
        if (kucuk >= 0 && rastgele() < ozelAv.sans) d[kucuk] = ozelAv.tip as DusmanTipi;
      }
    }
    const { tur } = this.bolum;
    // Orta boss 1. zorlukta 1, sonrakilerde 2 mekanik kullanır. 3 barlı bossun kuralları BossSavasi'ndadır.
    const gezegenle = gezegenSavasiMi(this.bolum);
    this.bossCani = gezegenle ? gezegenVerisi.can : tur === 'boss' ? bossKunyesi(this.bolum).can : s[tur === 'normal' ? 'miniboss' : 'ortaboss'].can;
    this.bossMekanikleri = tur === 'ortaboss' && !dunya && !kapida && !avOyuncusu ? s.ortaboss.mekanikler.slice(0, zorluk) : [];
    this.dalgaSayisi = kapida ? karaDelik.dalgaSayisi : avOyuncusu ? 1 : this.dalgalar.length;
    if (yer && !gezegenle && !dunya && !kapida && !avOyuncusu) {
      this.organikler = organikDalgalari(n);
      this.organik = new OrganikSavasi({
        rastgele, destekler,
        hedefSec: (on) => {
          const hedef = this.atisHedefi();
          return on && hedef !== TANK ? OYUNCU : hedef;
        },
        destekSirasi: (kimlik) => destekler.findIndex((d) => DESTEK_KIMLIGI[d] === kimlik),
        vur: (d, hedef, atis) => this.isabet(hedef, this.dusmanGucu(d) * atis, d.id),
        patla: (d) => this.carp(d),
        dogur: (d, adet) => this.keseAcildi(d, adet),
        olay: (o) => this.olaylar.push(o),
      });
    }
    this.can = oyuncu.can;
    for (const d of destekler) this.destekCani[d] = 1;
    this.yetenekleriKur(yetenekler);
    if (avOyuncusu) {
      this.av = new KorsanAvi({
        rastgele, oyuncu: avOyuncusu,
        ekle: (can) => this.korsanEkle(can),
        hazir: (id) => { for (const d of this.dusmanlar) if (d.id === id) d.giris = 1; },
        kaldir: (id) => {
          this.dusmanlar = this.dusmanlar.filter((d) => d.id !== id);
          this.mermiler = this.mermiler.filter((m) => m.hedef !== id);
        },
        yasiyor: (id) => this.dusmanlar.some((d) => d.id === id),
        // #gelistirici
        zayiflat: (id) => { for (const d of this.dusmanlar) if (d.id === id) d.can = d.enCokCan = this.oyuncu.saldiri * 2.5; },
        // #son
        olay: (o) => this.olaylar.push(o),
      });
      return;
    }
    if (!kapida) {
      this.dalgaGetir();
      return;
    }
    this.dalga = kapiGirisi.dalga - 1;
    this.kapi = new KaraDelikSavasi(kapiGirisi.dalga, {
      rastgele,
      ekle: (y, can, saldiri, giris) => this.yaratikEkle(y, can, saldiri, giris),
      vur: (hasar, vuran) => void this.oyuncuyuVur(hasar, vuran),
      olay: (o) => this.olaylar.push(o),
    }, { guc: null, kural: null, ...kapiGirisi });
  }

  /** Savaş sırasında eşya ya da seviye değişince. Can oranı korunur. */
  ozellikGuncelle(yeni: Ozellikler): void {
    this.can = (this.can / this.oyuncu.can) * yeni.can;
    this.oyuncu = yeni;
  }

  /** Savaş sırasında değişebilir. Kalan yeteneğin beklemesi korunur, yenisi baştan bekler. */
  yetenekleriKur({ aktifler, usta, kurallar }: SavasYetenekleri): void {
    this.kurallar = kurallar ?? {};
    const basta = this.sure === 0;
    this.aktifler = aktifler.map(({ id, seviye }) => {
      const toplam = aktifDegerleri(id, seviye).bekleme * (1 - this.oyuncu.beklemeAzaltma);
      const eski = this.aktifler.find((a) => a.id === id);
      return { id, seviye, toplam, kalan: eski ? Math.min(eski.kalan, toplam) : basta ? 0 : toplam, etki: eski?.etki ?? 0 };
    });
    this.usta = usta;
  }

  /** İşleyen skiller: kuşanılanlar ve denenenler. */
  private get isleyenler(): AktifDurumu[] {
    // #yonetici
    if (this.denenen.length > 0) return [...this.aktifler, ...this.denenen];
    // #son
    return this.aktifler;
  }

  /** Süreli etkisi o an süren skiller. */
  get etkinSkiller(): Aktif[] {
    return [...new Set(this.isleyenler.filter((a) => a.etki > 0).map((a) => a.id))];
  }
  get yetenekGoruntusu(): YetenekGoruntusu[] {
    return this.aktifler.map((a) => ({ id: a.id, kalan: a.kalan / a.toplam, saniye: a.kalan, etkin: a.etki > 0 }));
  }

  bitti(sonuc: SavasSonucu): boolean {
    return this.sonuc === sonuc;
  }

  get boss(): Dusman | undefined {
    return this.dusmanlar.find((d) => d.yuva === BOSS_YUVASI);
  }

  /** Savaş alanı yanıyor, bütün düşmanlar hasar alır. */
  get yaniyor(): boolean {
    return this.napalm.kalan > 0;
  }

  get bossDurumlari(): BossDurumu[] {
    const durumlar: BossDurumu[] = [];
    if (this.ofkeli() || this.ana?.ofkeli) durumlar.push('ofke');
    if (this.zirhli() || this.ana?.zirhli) durumlar.push('hurdaZirhi');
    if (this.ana?.buzZirhli) durumlar.push('buzZirhi');
    if (this.ana?.iyilesiyor) durumlar.push('iyilesme');
    if ((this.ana?.goruntu.skil?.hazirlik ?? 1) < 1) durumlar.push('patlama');
    return durumlar;
  }
  /** 3 barlı bossun hâli, sahnede yoksa null. */
  get bossGoruntusu(): BossGoruntusu | null {
    return this.ana?.goruntu ?? null;
  }

  get oyuncuDurumlari(): OyuncuDurumu[] {
    const d: OyuncuDurumu[] = [];
    if (this.yavaslama.kat > 0 || this.bossEtkileri.yavaslama) d.push({ ad: 'yavaslama', kat: Math.max(1, this.yavaslama.kat) });
    if (this.zehirKalan > 0 || this.bossEtkileri.zehir) d.push({ ad: 'zehir', kat: 1 });
    if (this.etkiler.yanma || this.bossEtkileri.yanma) d.push({ ad: 'yanma', kat: 1 });
    if (this.etkiler.zayiflama) d.push({ ad: 'zayiflama', kat: 1 });
    return d;
  }

  /** Boşluk sektöründe kalkan ve iyileştirme zayıflar. */
  private get iyilestirme(): number {
    return 1 - (this.etkiler.zayiflama?.azalma ?? 0) * (1 - this.ekipman.direnc.zayiflama);
  }

  private get kalkanCarpani(): number {
    return this.iyilestirme * (1 + this.oyuncu.kalkanGucu);
  }

  ilerle(dt: number): SavasOlayi[] {
    this.olaylar = [];
    // #yonetici
    this.olaylar = this.adminOlaylari;
    this.adminOlaylari = [];
    // #son
    if (this.sonuc !== 'suruyor') return this.olaylar;
    this.sure += dt;
    this.can = Math.min(this.oyuncu.can, this.can + (this.oyuncu.canYenileme + (this.onarim.hiz * Math.min(dt, this.onarim.kalan)) / dt) * this.iyilestirme * dt);
    this.onarim.kalan = Math.max(0, this.onarim.kalan - dt);

    this.dayanmaKalan = Math.max(0, this.dayanmaKalan - dt);
    if (this.dalgaBasi) {
      this.dalgaBasi = false;
      this.kalkan = Math.max(this.kalkan, this.oyuncu.can * (this.hayat.dalgaKalkani + this.oyuncu.kalkanGucu * yetenekVerisi.kalkanGucuDalgaPayi) * this.kalkanCarpani);
    }

    for (const d of this.dusmanlar) if (!d.yaratik && !d.korsan && !d.organik) d.giris = Math.min(1, d.giris + (dt * (d.tip === 'boss' ? 1 : 1 + this.hayat.dalgaHizi)) / girisSuresi(d));
    this.etkileriIlerlet(dt);
    this.kalkanIlerle(dt);
    this.alanIlerle(dt);
    this.bossIlerle(dt);
    this.donusIlerle(dt);
    this.sifaIlerle(dt);
    this.gucIlerle(dt);
    this.yetenekIlerle(dt);
    this.atislar(dt);
    this.dronlariYurut(dt);
    this.mermileriIlerlet(dt);

    // #yonetici
    if (this.olumsuz) this.can = Math.max(1, this.can);
    // #son
    if (this.can <= 0 && this.hayat.dayanma > 0 && !this.dayanmaKullanildi) {
      this.dayanmaKullanildi = true;
      this.dayanmaKalan = this.hayat.dayanma;
      this.can = 1;
      this.olaylar.push({ tur: 'dayanma' });
    }
    if (this.can <= 0 && this.usta === 'kulden_dogus' && !this.dogusKullanildi) {
      this.dogusKullanildi = true;
      this.can = this.oyuncu.can * yetenekVerisi.ustalar.kulden_dogus.can;
      this.olaylar.push({ tur: 'dogus' });
    }
    if (this.can <= 0) {
      this.can = 0;
      this.sonuc = 'yenildi';
      this.olaylar.push({ tur: 'olum', hedef: OYUNCU });
    } else if (this.dunya && this.kalanSure <= 0) this.sonuc = 'kazandi';
    else if (this.kapi) this.kapiIlerle(this.kapi, dt);
    else if (this.av) this.av.ilerle(dt);
    else if (this.dusmanlar.length === 0) {
      if (this.araSayaci === 0 && this.hayat.dalgaSifasi > 0 && this.can < this.oyuncu.can) this.gemiyiIyilestir(this.oyuncu.can * this.hayat.dalgaSifasi);
      this.araSayaci += dt * (1 + this.hayat.dalgaHizi);
      if (this.dalga + 1 >= this.dalgaSayisi) this.sonuc = 'kazandi';
      else if (this.araSayaci >= veri.dalgaArasi) {
        this.dalga++;
        this.dalgaGetir();
      }
    }
    return this.olaylar;
  }

  private kapiIlerle(kapi: KaraDelikSavasi, dt: number): void {
    if (kapi.ilerle(dt, this.dusmanlar)) {
      this.dalga = kapi.dalga - 1;
      this.dalgaBasi = this.ilkAtis = true;
      const sifa = this.hayat.dalgaSifasi + (this.kapiGirisi?.guc === 'onarim' ? karaDelik.gucler.onarim : 0);
      if (sifa > 0 && this.can < this.oyuncu.can) this.gemiyiIyilestir(this.oyuncu.can * sifa);
    }
    if (kapi.bitti || kapi.sure <= 0) this.sonuc = 'kazandi';
    // Gemiye en yakın olan önce vurulur
    const uzaklik = ({ yaratik: y }: Dusman) => (y ? Math.hypot(y.x - karaDelik.gemi.x, y.y - karaDelik.gemi.y) : 0);
    this.dusmanlar.sort((a, b) => uzaklik(a) - uzaklik(b));
  }

  /** Zehir ve yanma candan yüzdeyle alır, kalkan ve savunma karşılamaz. */
  private etkileriIlerlet(dt: number): void {
    const { zehir, yanma } = this.etkiler;
    this.yavaslama.kalan = Math.max(0, this.yavaslama.kalan - dt);
    if (this.yavaslama.kalan === 0) this.yavaslama.kat = 0;
    let oran = 0;
    if (this.zehirKalan > 0) oran += zehir!.oran * (1 - this.ekipman.direnc.zehir);
    this.zehirKalan = Math.max(0, this.zehirKalan - dt);
    for (const tur of ['zehir', 'yanma', 'yavaslama'] as const) {
      const e = this.bossEtkileri[tur];
      if (!e) continue;
      if (tur !== 'yavaslama') oran += e.oran * (1 - this.ekipman.direnc[tur]);
      if ((e.kalan -= dt) <= 0) delete this.bossEtkileri[tur];
    }
    if (yanma) oran += ((yanma.dakikadaOran * this.sure) / 60) * (1 - this.ekipman.direnc.yanma);
    if (!this.dokunulmaz()) this.can -= this.oyuncu.can * oran * dt;
  }

  /** Kaçış Manevrası gibi skiller, ölümcül vuruşta dayanma ve bossun girişi sırasında hiç hasar alınmaz. */
  private dokunulmaz(): boolean {
    return this.dayanmaKalan > 0 || this.isleyenler.some((a) => a.etki > 0 && aktifTanimi(a.id).dokunulmaz) || this.bossGiriyor || (this.ana instanceof GezegenSavasi && this.ana.cokuyor);
  }

  private get bossGiriyor(): boolean {
    return this.ana !== null && (this.boss?.giris ?? 1) < 1;
  }

  private dalgaGetir(): void {
    this.araSayaci = 0;
    this.dalgaBasi = true;
    this.ilkAtis = true;
    this.bossSayaci = 0;
    this.bossEtkileri = {};
    const dalga = this.dalgalar[this.dalga]!;
    this.olcek = dalgaOlcegi(this.bolum.n, this.dalga);
    this.ana = this.dunya ? this.titanKur() : dalga[0] !== 'boss' ? null : gezegenSavasiMi(this.bolum) ? this.gezegenKur() : this.bossKur();
    if (this.organik) return this.organikGetir(this.organikler[this.dalga]!);
    const yerler = dalgaYerleri(dalga);
    dalga.forEach((tip, i) => {
      const { parca, can } = hizliKesim(this.bolum.n, tip, (dusmanCan(this.bolum.n, tip, this.reset) * this.olcek.can) / this.oyuncu.saldiri);
      this.dusmanEkle(tip, tipler[tip].boss ? BOSS_YUVASI : yerler[i]!, false, { yedek: parca - 1, pay: 1 / parca, canPayi: can / parca, cabuk: false });
    });
  }

  /** 2. galaksinin dalgası. Kalkancı en önde durur, iyileştiren ve tükürücü en son vurulur. */
  private organikGetir(dalga: readonly OrganikAdi[]): void {
    const sira = (tip: DusmanTipi) => (tip === 'kalkanci' ? 0 : tip === 'elit' ? 2 : tip === 'nisanci' ? 3 : 1);
    const son = this.dalga === this.dalgaSayisi - 1;
    const odul = son ? { odulTipi: sonDalgaTuru(this.bolum), pay: 1 / dalga.length } : {};
    [...dalga].sort((a, b) => sira(gorevi(a)) - sira(gorevi(b))).forEach((ad, i) => this.organikEkle(gorevi(ad), this.organik!.yeni(ad, i), i, odul));
  }
  private organikEkle(tip: DusmanTipi, organik: Organik, yuva: number, ek: Partial<Dusman> = {}): void {
    this.dusmanEkle(tip, yuva + ORGANIK_YUVASI);
    Object.assign(this.dusmanlar.find((d) => d.id === this.sonKimlik)!, { organik, ...ek });
  }
  /** Olgunlaşan kese patlar, ödülünü verir, larvaları vermez. */
  private keseAcildi(d: Dusman, adet: number): void {
    this.olaylar.push({ tur: 'organikDogdu', kaynak: d.id, x: d.organik!.sx });
    for (let i = 0; i < adet; i++) this.organikEkle('suru', this.organik!.firlat(d.organik!.sx, i), 10 + i, { odulsuz: true });
    this.oldur([d]);
  }

  /** Yıldız Yiyen'e saldırının sonucu, normal savaşta null. */
  get titan(): TitanSavasi | null {
    return this.ana instanceof TitanSavasi ? this.ana : null;
  }
  /** Süreli saldırının kalan saniyesi. */
  get kalanSure(): number {
    return this.dunya ? Math.max(0, yildizYiyen.savas.sure - this.sure) : Infinity;
  }
  private titanKur(): TitanSavasi {
    return new TitanSavasi({ vur: (kat, kademe) => this.bossVurdu(OYUNCU, kat, kademe), olay: (o) => this.olaylar.push(o) });
  }
  private gezegenKur(): GezegenSavasi {
    return new GezegenSavasi({
      hedefSec: (hedef) => this.bossHedefi(hedef),
      vur: (yer, kat, kademe) => this.bossVurdu(yer, kat * gezegenVerisi.saldiri, kademe),
      olay: (o) => this.olaylar.push(o),
      patla: () => this.oldur([...this.dusmanlar]),
    });
  }
  /** null: bütün gemiler. */
  private bossHedefi(hedef: 'gemi' | 'hepsi' | 'karisik'): number | null {
    return hedef === 'hepsi' ? null : hedef === 'gemi' ? OYUNCU : this.atisHedefi();
  }
  private bossKur(): BossSavasi {
    return new BossSavasi(bossKunyesi(this.bolum), {
      hedefSec: (hedef) => this.bossHedefi(hedef),
      vur: (yer, kat, kademe, etki) => this.bossVurdu(yer, kat, kademe, etki),
      canOrani: () => this.can / this.oyuncu.can,
      bosYuvalar: ({ adet, enFazla }) => this.bosYuvalar(CAGRI_YUVALARI.slice(0, enFazla), adet),
      cagir: ({ adet, enFazla, tip }) => this.cagir(tip, CAGRI_YUVALARI.slice(0, enFazla), adet),
      yavruSayisi: () => this.dusmanlar.length - 1,
      olay: (o) => this.olaylar.push(o),
    });
  }

  /** Bossun skili. `yer` null ise bütün gemilere vurur. */
  private bossVurdu(yer: number | null, kat: number, kademe: Kademe, etki?: GemiEtkisi): void {
    const boss = this.boss;
    if (!boss) return;
    const hasar = boss.saldiri * kat * (1 - this.bozma) * (1 - this.hayat.bossAlinan);
    const ilk = this.olaylar.length;
    for (const d of this.destekler) if (yer === null || yer === DESTEK_KIMLIGI[d]) this.destegiVur(d, hasar);
    if ((yer === null || yer === OYUNCU) && this.oyuncuyuVur(hasar, boss.id) && etki) this.bossEtkileri[etki.tur] = { oran: etki.oran, kalan: etki.sure };
    for (const o of this.olaylar.slice(ilk)) if (o.tur === 'vurus' && o.hedef <= OYUNCU) o.bossSkilli = kademe;
  }

  private bosYuvalar(yuvalar: readonly number[], adet: number): number[] {
    return yuvalar.filter((y) => !this.dusmanlar.some((d) => d.yuva === y)).slice(0, adet);
  }
  /** Boş yerlere en çok `adet` düşman getirir. */
  private cagir(tip: DusmanTipi, yuvalar: readonly number[], adet: number, odulsuz = false): number {
    const bos = this.bosYuvalar(yuvalar, adet);
    for (const yuva of bos) this.dusmanEkle(tip, yuva, odulsuz);
    if (bos.length > 0) this.olaylar.push({ tur: 'cagirma' });
    return bos.length;
  }

  private dusmanEkle(tip: DusmanTipi, yuva: number, odulsuz = false, bolunme: Pick<Dusman, 'yedek' | 'pay' | 'canPayi' | 'cabuk'> = { yedek: 0, pay: 1, canPayi: 1, cabuk: false }): void {
    const can = dusmanCan(this.bolum.n, tip, this.reset) * bolunme.canPayi * (tipler[tip].boss ? this.bossCani : this.olcek.can);
    const kalkan = tip === 'kalkanci' ? can * dusmanVerisi.kalkanci.kalkan : 0;
    const { hiz } = tipler[tip];
    this.dusmanlar.push({
      ...bosDusman(++this.sonKimlik),
      tip,
      yuva,
      can,
      enCokCan: can,
      saldiri: dusmanSaldiri(this.bolum.n, tip, this.reset) * (tipler[tip].boss ? 1 : this.olcek.saldiri),
      // Hepsi aynı anda ateş etmesin, nişancı da nişan almadan vurmasın
      atisaKalan: Math.max((0.3 + 0.7 * this.rastgele()) / hiz, tip === 'nisanci' ? dusmanVerisi.nisanci.nisan : 0),
      kalkan,
      enCokKalkan: kalkan,
      cikis: { kalan: dusmanVerisi.yuva.aralik, adet: tip === 'yuva' ? dusmanVerisi.yuva.enCok : 0 },
      odulsuz,
      ...bolunme,
    });
    this.dusmanlar.sort((a, b) => sirasi(a) - sirasi(b));
    if (!this.dunya) return;
    const [boss] = this.dusmanlar;
    boss!.can = this.dunya.kalan;
    boss!.enCokCan = this.dunya.can;
    boss!.saldiri *= yildizYiyen.savas.saldiriKati;
    boss!.giris = 1; // Titan sahnededir, gemi gelir
  }

  private yaratikEkle(yaratik: Yaratik, can: number, saldiri: number, giris: number): number {
    const id = ++this.sonKimlik;
    this.dusmanlar.push({ ...bosDusman(id), can, enCokCan: can, saldiri, giris, odulsuz: true, yaratik });
    return id;
  }

  private korsanEkle(can: number): number {
    const id = ++this.sonKimlik;
    this.dalgaBasi = this.ilkAtis = true; // Her gemi yeni bir dalga gibidir
    this.dusmanlar.push({ ...bosDusman(id), can, enCokCan: can, odulsuz: true, korsan: this.av!.gemi! });
    return id;
  }

  private ofkeli(): boolean {
    const b = this.boss;
    return !!b && this.bossMekanikleri.includes('ofke') && b.can < b.enCokCan * mekanikler.ofke.canEsigi;
  }

  private zirhli(): boolean {
    const { aralik, sure } = mekanikler.hurdaZirhi;
    return !!this.boss && this.bossMekanikleri.includes('hurdaZirhi') && this.bossSayaci >= aralik && this.bossSayaci % aralik < sure;
  }

  private bossIlerle(dt: number): void {
    const boss = this.boss;
    if (!boss || boss.giris < 1) return;
    this.bossSayaci += dt;
    this.ana?.ilerle(boss, dt, boss.sersem > 0);
  }

  /** Desteğin etkisinin çarpanı, canı bitince 0. */
  private destekGucu(d: Destek): number {
    return this.yasiyor(d) ? destekGucu(d, this.destekSeviyeleri, this.hayat) : 0;
  }
  /** Bozucu'nun düşman saldırısını ve savunmasını düşürme oranı. */
  get bozma(): number {
    return bozmaOrani(this.destekGucu('bozucu'));
  }
  /** Yağmacı'nın düşmandan gelen altın ve materyale eki. */
  get yagma(): number {
    return this.yasiyor('yagmaci') ? yagmaOrani(this.destekler, this.destekSeviyeleri, this.hayat) : 0;
  }
  destekOrani(d: Destek): number {
    return this.destekCani[d] ?? 0;
  }
  private yasiyor(d: Destek): boolean {
    return this.destekOrani(d) > 0;
  }

  /** Atış, yaşayan desteklere paylarına göre gider, kalanı ana gemiyedir. */
  private atisHedefi(): number {
    if (this.etki('kiskirtma', 'sure', 0) > 0) return OYUNCU;
    if (this.gorunmez) {
      const yasayan = this.destekler.filter((d) => this.yasiyor(d));
      if (yasayan.length > 0) return DESTEK_KIMLIGI[yasayan[Math.floor(this.rastgele() * yasayan.length)]!];
    }
    let zar = this.rastgele();
    for (const d of this.destekler) {
      if (!this.yasiyor(d)) continue;
      zar -= destekVerisi[d].hedefPayi * (d === 'tank' ? this.destekGucu(d) : 1);
      if (zar < 0) return DESTEK_KIMLIGI[d];
    }
    return OYUNCU;
  }

  private destegiVur(d: Destek, gelen: number): void {
    if (!this.yasiyor(d)) return;
    const { can, savunma } = destekVerisi[d];
    const hedef = DESTEK_KIMLIGI[d];
    const hasar = alinanHasar(gelen, this.oyuncu.savunma * savunma, this.savunmaBolumu, !!this.kapi);
    let kalan = this.destekOrani(d) - hasar / (this.oyuncu.can * can * (1 + this.hayat.destekCani));
    // #yonetici
    if (this.olumsuz) kalan = Math.max(0.01, kalan);
    // #son
    this.destekCani[d] = Math.max(0, kalan);
    this.olaylar.push({ tur: 'vurus', hedef, hasar, kritik: false });
    if (this.yasiyor(d)) return;
    this.olaylar.push({ tur: 'olum', hedef });
    this.donus[d] = this.destekDonusSuresi;
    if (d === 'guclendirici') this.gucKalan = 0;
  }
  get destekDonusSuresi(): number {
    return veri.destekDonusu * (1 - this.hayat.destekCezasi);
  }
  /** Dönmesine kalan saniye, yaşıyorsa 0. */
  destekDonusu(d: Destek): number {
    return this.yasiyor(d) ? 0 : (this.donus[d] ?? 0);
  }
  /** Canı biten destek süresi dolunca dolu canla döner. */
  private donusIlerle(dt: number): void {
    for (const d of this.destekler) {
      if (this.yasiyor(d)) continue;
      this.donus[d] = (this.donus[d] ?? 0) - dt;
      if (this.donus[d] > 0) continue;
      this.destekCani[d] = 1;
      this.olaylar.push({ tur: 'donus', hedef: DESTEK_KIMLIGI[d] });
    }
  }

  /** Şifa ana gemiye ve yaşayan bütün desteklere ulaşır. */
  private sifaVer(tam: number): void {
    this.gemiyiIyilestir(tam);
    const miktar = tam * this.iyilestirme;
    for (const d of this.destekler) {
      const oran = this.destekOrani(d);
      if (oran <= 0 || oran >= 1) continue;
      this.destekCani[d] = Math.min(1, oran + miktar / this.oyuncu.can);
      this.olaylar.push({ tur: 'sifa', hedef: DESTEK_KIMLIGI[d], miktar: miktar * destekVerisi[d].can * (1 + this.hayat.destekCani) });
    }
  }

  private gemiyiIyilestir(tam: number): void {
    const miktar = tam * this.iyilestirme;
    this.can = Math.min(this.oyuncu.can, this.can + miktar);
    this.olaylar.push({ tur: 'sifa', hedef: OYUNCU, miktar });
  }

  private sifaIlerle(dt: number): void {
    if (!this.yasiyor('sifaci')) return;
    const { sifaOrani, aralik } = destekVerisi.sifaci.etki;
    this.sifaSayaci += dt;
    // Can doluyken şifa boşa gitmez, hazır bekler.
    if (this.sifaSayaci < aralik) return;
    const yarali = this.can < this.oyuncu.can || this.destekler.some((d) => this.yasiyor(d) && this.destekOrani(d) < 1);
    if (!yarali) return;
    this.sifaSayaci = 0;
    this.atesEt(SIFACI, OYUNCU, this.oyuncu.can * sifaOrani * this.destekGucu('sifaci'), false);
  }

  /** Güçlendirici ana gemiye aralıklarla saldırı gücü yollar, ölünce güç hemen biter. */
  private gucIlerle(dt: number): void {
    this.gucKalan = Math.max(0, this.gucKalan - dt);
    if (!this.yasiyor('guclendirici')) return;
    this.gucSayaci += dt;
    if (this.gucSayaci < destekVerisi.guclendirici.etki.aralik) return;
    this.gucSayaci = 0;
    this.atesEt(GUCLENDIRICI, OYUNCU, 0, false);
  }
  private gucVer(): void {
    if (!this.yasiyor('guclendirici')) return; // Gücü yoldayken öldü
    const { saldiri, sure } = destekVerisi.guclendirici.etki;
    this.gucKalan = sure;
    this.gucOrani = saldiri * this.destekGucu('guclendirici');
    this.olaylar.push({ tur: 'guc', oran: this.gucOrani });
  }
  /** Güçlendirici'nin etkisi ana gemide sürüyor. */
  get guclu(): boolean {
    return this.gucKalan > 0;
  }

  /** Süreli bir etkinin değeri, etkin değilse `yoksa`. */
  private etki(id: Aktif, ad: string, yoksa: number): number {
    const a = this.isleyenler.find((x) => x.id === id && x.etki > 0);
    return a ? aktifDegerleri(id, a.seviye).etki[ad]! : yoksa;
  }

  /** Süren skillerin verdiği en güçlü `ad` etkisi, yoksa 0. */
  private surenEtki(ad: string): number {
    return this.isleyenler.reduce((t, a) => (a.etki > 0 && aktifTanimi(a.id).sureli ? Math.max(t, aktifDegerleri(a.id, a.seviye).etki[ad] ?? 0) : t), 0);
  }

  private get gorunmez(): boolean {
    return this.isleyenler.some((a) => a.etki > 0 && aktifTanimi(a.id).gorunmez);
  }

  /** Süresi biten kalkan silinir. Patlayan Kalkan, kalkan bitince herkese vurur. */
  private kalkanIlerle(dt: number): void {
    if (this.gecici.kalan <= 0) return;
    this.gecici.kalan -= dt;
    if (this.gecici.kalan > 0) return;
    this.kalkan = Math.max(0, this.kalkan - this.gecici.miktar);
    if (this.gecici.miktar > 0) this.kalkanBitti();
    this.gecici = { miktar: 0, kalan: 0 };
  }
  private kalkanBitti(): void {
    if (this.usta === 'patlayan_kalkan') this.herkesiPatlat(this.vurusGucu(false) * yetenekVerisi.ustalar.patlayan_kalkan.hasar);
  }

  /** Sahnedeki bütün düşmanlara aynı anda vurur. */
  private herkesiPatlat(hasar: number): void {
    for (const { id } of this.sahnedekiler) {
      this.olaylar.push({ tur: 'setPatlamasi', hedef: id });
      this.dusmaniVur({ hedef: id, hasar, kritik: false });
    }
  }

  /** Zehir saniyede bir vurur. */
  private zehirIlerle(dt: number): void {
    this.zehirSayaci += dt;
    if (this.zehirSayaci < 1 - 1e-9) return;
    this.zehirSayaci -= 1;
    for (const { id, zehir } of this.sahnedekiler) {
      if (zehir.kalan <= 0) continue;
      zehir.kalan -= 1;
      this.dusmaniVur({ hedef: id, hasar: zehir.hasar * zehir.kat, kritik: false }, 'zehir');
      if (zehir.kalan <= 1e-9) zehir.kat = 0;
    }
  }
  private zehirle(d: Dusman, kat: number): void {
    const { zehir: kural } = this.kurallar;
    if (!kural) return;
    d.zehir = { kat: Math.min(kural.enCok, d.zehir.kat + kat), kalan: kural.sure, hasar: this.vurusGucu(false) * kural.oran * (1 + this.oyuncu.zehirHasari) };
  }

  /** Vuruşlardan kalan yanma, sürekli vuran yetenekler ve napalm. */
  private alanIlerle(dt: number): void {
    this.zehirIlerle(dt);
    this.yanikSayaci += dt;
    if (this.yanikSayaci >= veri.yanmaAraligi - 1e-9) {
      this.yanikSayaci -= veri.yanmaAraligi;
      for (const { id, yanik } of this.sahnedekiler) {
        if (yanik.kalan <= 0) continue;
        const pay = yanik.hasar * Math.min(1, veri.yanmaAraligi / yanik.kalan);
        yanik.hasar -= pay;
        yanik.kalan -= veri.yanmaAraligi;
        this.dusmaniVur({ hedef: id, hasar: pay, kritik: false }, 'yanma');
      }
    }
    for (const s of this.surekli) {
      s.kalan -= dt;
      s.sayac += dt;
      if (s.sayac < veri.yanmaAraligi - 1e-9) continue;
      s.sayac -= veri.yanmaAraligi;
      const { hedef: nereye, etki, dagit } = aktifTanimi(s.id);
      const tek = nereye === 'tek';
      const hedefler = tek ? [this.hedefBul()] : this.sahnedekiler.slice(0, etki['hedefSayisi']);
      const { yavaslatma } = etki;
      for (const d of hedefler) {
        if (!d) continue;
        if (yavaslatma) this.yavaslat(d, yavaslatma + this.oyuncu.yavaslatma, veri.yanmaAraligi * 1.5);
        const vurus = { hedef: d.id, hasar: (s.guc * veri.yanmaAraligi) / (dagit ? hedefler.length : 1), kritik: false, yetenek: s.id };
        if (!tek || !this.kalkanKarsiladi(vurus)) this.dusmaniVur(vurus);
      }
    }
    this.surekli = this.surekli.filter((s) => s.kalan > 1e-9);
    if (!this.yaniyor) return;
    this.napalm.kalan = Math.max(0, this.napalm.kalan - dt);
    this.napalm.sayac += dt;
    if (this.napalm.sayac < veri.yanmaAraligi - 1e-9) return;
    this.napalm.sayac -= veri.yanmaAraligi;
    for (const { id } of this.sahnedekiler) this.dusmaniVur({ hedef: id, hasar: this.napalm.guc * veri.yanmaAraligi, kritik: false }, 'yanma');
  }

  private get sahnedekiler(): Dusman[] {
    return this.dusmanlar.filter((d) => d.giris >= 1);
  }

  private yetenekIlerle(dt: number): void {
    this.skilleriYurut(dt);
    if (this.kesinKritik > 0 && !this.surenEtki('kesinKritik')) this.kesinKritik = 0;
    // İşaretli düşman ölünce işaret sıradaki hedefe geçer.
    if (!this.surenEtki('isaret')) this.isaretli = null;
    else if (!this.dusmanlar.some((d) => d.id === this.isaretli)) this.isaretli = this.hedefBul()?.id ?? null;
    const yavas = this.surenEtki('yavaslatma');
    if (yavas > 0) for (const d of this.sahnedekiler) this.yavaslat(d, yavas + this.oyuncu.yavaslatma, dt * 2);
  }

  private skilleriYurut(dt: number): void {
    for (const a of this.isleyenler) {
      a.kalan = Math.max(0, a.kalan - dt);
      a.etki = Math.max(0, a.etki - dt);
    }
    const bekleyen = this.bekleyenler;
    this.bekleyenler = []; // Vuruş yeni bekleyen ekleyebilir
    for (const b of bekleyen) if ((b.kalan -= dt) > 1e-9) this.bekleyenler.push(b);
    else b.is();
    const hedefVar = this.hedefBul() !== undefined;
    // #yonetici
    for (const a of this.denenen) {
      if (!a.bekliyor || !hedefVar) continue;
      if (!this.kosulTutuyor(a.id)) for (const d of this.sahnedekiler) d.zehir = { kat: 3, kalan: 4, hasar: 0 };
      a.bekliyor = false;
      this.kullan(a);
    }
    this.denenen = this.denenen.filter((a) => a.bekliyor || a.etki > 0);
    // #son
    const canAz = this.can < this.oyuncu.can * yetenekVerisi.savunmaCanEsigi;
    // Saldırı yeteneği hazır olunca, savunma yeteneği can azalınca. İkisi de hazırsa önce 1. yuva.
    const a = this.aktifler.find((x) => x.kalan === 0 && hedefVar && (canAz || !aktifTanimi(x.id).savunma) && this.kosulTutuyor(x.id));
    if (!a) return;
    a.kalan = a.toplam;
    this.kullan(a);
  }

  private kosulTutuyor(id: Aktif): boolean {
    return aktifTanimi(id).kosul !== 'zehir' || this.sahnedekiler.some((d) => d.zehir.kat > 0);
  }

  private kullan(a: AktifDurumu): void {
    this.olaylar.push({ tur: 'yetenek', id: a.id, kime: this.hedefBul()?.id });
    const { etki } = aktifDegerleri(a.id, a.seviye);
    this.sonrakiKat = Math.max(this.sonrakiKat, etki['sonrakiVurus'] ?? 1, this.usta === 'arkadan_vurus' ? yetenekVerisi.ustalar.arkadan_vurus.kat : 1);
    // Kuantum: hasar yeteneği iki kez atılır, süreli olan iki kat sürer.
    const kat = this.ekipman.ciftYetenek > 0 && this.rastgele() < this.ekipman.ciftYetenek ? 2 : 1;
    if (aktifTanimi(a.id).sureli) {
      a.etki = etki['sure']! * kat;
      if (etki['kesinKritik']) this.kesinKritik = etki['kesinKritik'] * kat;
      if (a.id === 'emp_darbesi') {
        this.gecikmeli(a.id, () => {
          for (const d of this.sahnedekiler) d.sersem = etki[d.yuva === BOSS_YUVASI ? 'bossSure' : 'sure']! * kat;
        });
      }
    } else for (let i = 0; i < kat; i++) this.anlikYetenek(a, etki);
  }

  private gecikmeli(id: Aktif, is: () => void): void {
    this.sonra(aktifTanimi(id).gecikme ?? 0, is);
  }
  private sonra(kalan: number, is: () => void): void {
    this.bekleyenler.push({ kalan, is });
  }

  /** Skillin vuruş gücü: yetenek hasarı ve dron skillerinde dron artışı içindedir. */
  private skillGucu(t: AktifTanimi, kritik: boolean, alan: boolean): number {
    const { yetenekHasari, alanHasari } = this.oyuncu;
    return this.vurusGucu(kritik) * (1 + yetenekHasari) * (alan ? 1 + alanHasari : 1) * (t.dron ? this.dronGucu : 1);
  }

  private anlikYetenek(a: AktifDurumu, etki: Record<string, number>): void {
    const { oyuncu: o } = this;
    const sure = etki['sure'] ?? 0;
    const tanim = aktifTanimi(a.id);
    const alan = tanim.hedef !== 'tek';
    if (etki['kalkan']) {
      const miktar = o.can * etki['kalkan'] * this.kalkanCarpani;
      this.kalkan += miktar;
      this.gecici = { miktar: this.gecici.miktar + miktar, kalan: sure };
      a.etki = sure;
      return;
    }
    if (etki['sifa']) {
      this.onarim = { hiz: (this.onarim.kalan > 0 ? this.onarim.hiz : 0) + (o.can * etki['sifa']) / sure, kalan: sure };
      a.etki = sure;
      return;
    }
    if (a.id === 'napalm') {
      this.napalm = { guc: (this.yaniyor ? this.napalm.guc : 0) + this.skillGucu(tanim, false, true) * etki['hasar']! * (1 + o.yanmaHasari), kalan: sure, sayac: 0 };
      a.etki = sure;
      return;
    }
    if (tanim.dokunulmaz) a.etki = sure;
    switch (tanim.isle) {
      case 'surekli': {
        const guc = this.skillGucu(tanim, false, alan) * etki['hasar']! * (etki['adet'] ?? 1);
        this.gecikmeli(a.id, () => {
          const suren = this.surekli.find((s) => s.id === a.id);
          if (suren) suren.kalan += sure;
          else this.surekli.push({ id: a.id, guc, kalan: sure, sayac: 0 });
        });
        a.etki += sure + (a.etki > 0 ? 0 : (tanim.gecikme ?? 0));
        return;
      }
      case 'herkese':
        if (etki['yavaslatma']) for (const d of this.sahnedekiler) this.yavaslat(d, etki['yavaslatma'] + o.yavaslatma, sure);
        return this.herkeseAtes(a.id, etki);
      case 'hat': return this.hatAtesi(a.id, etki);
      case 'isin': return this.isinAtesi(a.id, etki);
      case 'patlama': return this.patlat(a.id, etki);
      case 'zehirPatlat': return this.zehirPatlat(a.id, etki);
      case 'zincir': return this.zincirle(a.id, etki);
      case 'yildirim': return this.yildirimlar(a.id, etki);
      default: return this.yetenekAtesi(a.id, etki);
    }
  }

  /** Mermisiz vuruş: gecikmeden sonra hedefe ya da öndekilerden başlayarak herkese. */
  private patlat(id: Aktif, etki: Record<string, number>): void {
    const t = aktifTanimi(id);
    const k = !t.kritiksiz && this.kritikMi();
    const hasar = this.skillGucu(t, k, t.hedef !== 'tek') * etki['hasar']!;
    this.gecikmeli(id, () => {
      const hedefler = t.hedef === 'tek' ? [this.hedefBul()!].filter(Boolean) : this.sahnedekiler;
      hedefler.forEach((d, i) => this.sonra((t.adim ?? 0) * i, () => this.dogrudanVur(d.id, hasar, k, id)));
    });
  }
  private dogrudanVur(hedef: number, hasar: number, kritik: boolean, yetenek: Aktif): void {
    this.dusmaniVur({ hedef, hasar, kritik, yetenek });
    this.skillVurdu(hedef, yetenek);
  }
  /** Zehirli her düşmana, zehrinin katı kadar. Zehir kalır. */
  private zehirPatlat(id: Aktif, etki: Record<string, number>): void {
    const k = this.kritikMi();
    const hasar = this.skillGucu(aktifTanimi(id), k, true) * etki['hasar']!;
    this.gecikmeli(id, () => {
      for (const d of this.sahnedekiler) if (d.zehir.kat > 0) this.dogrudanVur(d.id, hasar * d.zehir.kat, k, id);
    });
  }
  /** Şimşek gemiden hedefe, oradan sıradaki düşmana atlar. */
  private zincirle(id: Aktif, etki: Record<string, number>): void {
    const t = aktifTanimi(id);
    const k = this.kritikMi();
    const hasar = this.skillGucu(t, k, true) * etki['hasar']!;
    const ilk = this.hedefBul();
    if (!ilk) return;
    [ilk, ...this.sicranacaklar(ilk.id, etki['hedefSayisi']! - 1)].forEach((d, i, hepsi) => this.sonra((t.adim ?? 0) * i, () => {
      if (!this.dusmanlar.includes(d)) return;
      this.olaylar.push({ tur: 'simsek', kaynak: hepsi[i - 1]?.id ?? OYUNCU, hedef: d.id, yetenek: id });
      this.dogrudanVur(d.id, hasar, k, id);
    }));
  }
  /** Buluttan rastgele düşmanlara düşen yıldırımlar. */
  private yildirimlar(id: Aktif, etki: Record<string, number>): void {
    const t = aktifTanimi(id);
    for (let i = 0; i < etki['adet']!; i++) {
      const k = this.kritikMi();
      const hasar = this.skillGucu(t, k, true) * etki['hasar']!;
      this.sonra((t.gecikme ?? 0) + (t.adim ?? 0) * i, () => {
        const adaylar = this.sahnedekiler;
        const d = adaylar[Math.floor(this.rastgele() * adaylar.length)];
        if (!d) return;
        this.olaylar.push({ tur: 'simsek', hedef: d.id, yetenek: id });
        this.dogrudanVur(d.id, hasar, k, id);
      });
    }
  }
  /** Vurulanın yakınındakiler: önce arkasındakiler, sonra önündekiler. */
  private sicranacaklar(hedef: number, adet: number): Dusman[] {
    const sahne = this.sahnedekiler;
    const i = sahne.findIndex((d) => d.id === hedef);
    const ek = this.usta === 'sonsuz_zincir' ? yetenekVerisi.ustalar.sonsuz_zincir.adet : 0;
    return [...sahne.slice(i + 1), ...sahne.slice(0, Math.max(0, i))].slice(0, adet + ek);
  }

  /** Delici atış: sahnedeki herkese önden arkaya sırayla değer. */
  private hatAtesi(id: Aktif, etki: Record<string, number>): void {
    const k = this.kritikMi();
    const hasar = this.skillGucu(aktifTanimi(id), k, true) * etki['hasar']!;
    this.sahnedekiler.slice(0, etki['hedefSayisi']).forEach((d, i) => this.atesEt(OYUNCU, d.id, hasar, k, { yetenek: id, alan: true, yol: -0.15 * i }));
  }
  /** Dev ışın: hedefe tam, hattaki ötekilere `hat` kadar vurur. */
  private isinAtesi(id: Aktif, etki: Record<string, number>): void {
    const k = this.kritikMi();
    const guc = this.skillGucu(aktifTanimi(id), k, true);
    this.gecikmeli(id, () => {
      const hedef = this.hedefBul()?.id;
      for (const d of this.sahnedekiler) this.dusmaniVur({ hedef: d.id, hasar: guc * etki[d.id === hedef ? 'hasar' : 'hat']!, kritik: k, yetenek: id });
    });
  }

  /** Güçlü yavaşlatma sürerken zayıfı onun yerine geçmez. Boss yarısını hisseder. */
  private yavaslat(d: Dusman, tam: number, sure: number): void {
    const oran = tam * (d.yuva === BOSS_YUVASI ? yetenekVerisi.bossYavaslatmaPayi : 1);
    if (d.yavas > 0 && d.yavasOrani > oran) return;
    d.yavas = sure;
    d.yavasOrani = oran;
  }

  /** Her düşmana ayrı mermi, `adet` kez. */
  private herkeseAtes(id: Aktif, etki: Record<string, number>): void {
    const hasar = etki['hasar']! * (1 + this.oyuncu.yetenekHasari) * (1 + this.oyuncu.alanHasari);
    const hedefler = this.sahnedekiler;
    for (let i = 0; i < (etki['adet'] ?? 1); i++) {
      for (const d of hedefler) {
        const k = this.kritikMi();
        this.atesEt(OYUNCU, d.id, this.vurusGucu(k) * hasar, k, { yetenek: id, alan: true, yol: -0.25 * i });
      }
    }
  }

  /** Hasar yetenekleri. Birden çok mermi canlı düşmanlara sırayla dağılır. */
  private yetenekAtesi(id: Aktif, etki: Record<string, number>): void {
    // `hedefSayisi` varsa en güçlülerin her birine tek atış gider.
    const hedefler = etki['hedefSayisi'] ? this.gucluler.slice(0, etki['hedefSayisi']) : this.kurallar.hedef === 'guclu' ? this.gucluler : this.sahnedekiler;
    const adet = etki['hedefSayisi'] ? hedefler.length : (etki['adet'] ?? 1);
    const cevre = etki['cevre'] ? { cevre: this.yayilma(etki['cevre'] / etki['hasar']!) } : {};
    const alan = !!(etki['adet'] || etki['hedefSayisi']);
    for (let i = 0; i < adet; i++) {
      const k = this.kritikMi();
      this.atesEt(OYUNCU, hedefler[i % hedefler.length]!.id, this.skillGucu(aktifTanimi(id), k, alan) * etki['hasar']!, k, { yetenek: id, yol: -0.25 * i, ...cevre }); // Füzeler peş peşe çıkar
    }
  }

  /** Bossun savaşa girdiğinden beri geçen saniye. */
  get bossSuresi(): number {
    return this.bossSayaci;
  }

  // #yonetici
  /** Admin paneli: bölümü hemen kazandırır. */
  adminBitir(): void {
    if (this.sonuc !== 'suruyor') return;
    this.dusmanlar = [];
    this.mermiler = [];
    this.dalga = this.dalgaSayisi - 1;
    this.sonuc = 'kazandi';
  }
  /** Admin paneli: istenen dalgayı getirir, son dalgadan sonrası bölümü bitirir. */
  adminDalga(dalga: number): void {
    if (this.sonuc !== 'suruyor') return;
    if (dalga >= this.dalgaSayisi) return this.adminBitir();
    this.dusmanlar = [];
    this.mermiler = [];
    this.dalga = dalga;
    this.dalgaGetir();
  }
  /** Admin paneli: yalnızca denenecek düşmanı getirir. Kalkancının arkasına koruyacağı iki sürü de gelir. */
  adminDusman(tip: DusmanTipi): void {
    if (this.sonuc !== 'suruyor') return;
    this.dusmanlar = [];
    this.mermiler = [];
    this.ana = null;
    this.dalga = 0;
    this.olcek = { can: 1, saldiri: 1 };
    this.dalgaBasi = true;
    const dalga: DusmanTipi[] = tip === 'kalkanci' ? [tip, 'suru', 'suru'] : [tip];
    if (this.organik) return this.organikGetir(this.organikler[this.dalga]!);
    const yerler = dalgaYerleri(dalga);
    dalga.forEach((t, i) => this.dusmanEkle(t, yerler[i]!));
  }
  /** Admin paneli: bossun o anki barını bitirir. */
  adminBarKir(): void {
    const { boss, ana } = this;
    if (!boss || boss.giris < 1) return;
    if (ana) ana.korunma = 0;
    this.olaylar = [];
    this.dusmaniVur({ hedef: boss.id, hasar: boss.enCokCan * 1e3, kritik: false });
    this.adminOlaylari.push(...this.olaylar);
  }
  /** Admin paneli: bossun skilini can barına bakmadan kullandırır. */
  adminBossSkilli(kademe: Kademe): void {
    this.ana?.dene(kademe);
  }
  /** Admin paneli: skilli kuşanmadan, hedef görünür görünmez bir kez kullanır. */
  adminSkill(id: Aktif): void {
    this.denenen = this.denenen.filter((a) => a.id !== id);
    this.denenen.push({ id, seviye: 1, kalan: 0, toplam: 1, etki: 0, bekliyor: true });
  }
  adminBeklemeSifirla(): void {
    for (const a of this.aktifler) a.kalan = 0;
  }
  // #son

  private kritikMi(): boolean {
    const kesin = this.kesinKritik > 0;
    if (kesin && --this.kesinKritik === 0) for (const a of this.isleyenler) if (aktifTanimi(a.id).etki['kesinKritik']) a.etki = 0;
    const kritik = kesin || this.rastgele() < this.oyuncu.kritikSansi + this.etki('asiri_yuk', 'kritik', 0);
    if (kritik && this.usta === 'zaman_kirici') {
      for (const a of this.aktifler) a.kalan = Math.max(0, a.kalan - yetenekVerisi.ustalar.zaman_kirici.sure);
    }
    return kritik;
  }

  private vurusGucu(kritik: boolean): number {
    const guc = this.guclu ? 1 + this.gucOrani : 1;
    const zirh = this.usta === 'savas_zirhi' ? this.oyuncu.savunma * yetenekVerisi.ustalar.savas_zirhi.oran : 0;
    const { firtina_gozu: goz } = yetenekVerisi.ustalar;
    const kalabalik = this.usta === 'firtina_gozu' && this.sahnedekiler.length >= goz.enAz ? 1 + goz.hasar : 1;
    return (this.oyuncu.saldiri + zirh) * guc * kalabalik * (kritik ? this.oyuncu.kritikHasari : 1);
  }

  /** Vuruşun çevreye giden payı. Patlama Genişliği paya eklenir, çevreye vurmayan gemiye de pay kazandırır. */
  private yayilma(pay: number): number {
    return (pay + this.oyuncu.patlamaGenisligi) * (1 + this.oyuncu.alanHasari);
  }

  /** Can sınırı yüksek olandan başlayarak, eşitlikte öndeki önce. */
  private get gucluler(): Dusman[] {
    return this.sahnedekiler.sort((a, b) => b.enCokCan - a.enCokCan);
  }

  /** Gemiye en çok yaklaşan kamikaze, yoksa öndeki düşman. Sınıfın kuralı başka hedef seçebilir. */
  private hedefBul(): Dusman | undefined {
    if (this.kurallar.hedef === 'guclu') return this.gucluler[0];
    const gelen = this.sahnedekiler.filter((d) => d.tip === 'kamikaze').sort((a, b) => b.ucus - a.ucus)[0];
    return gelen ?? this.dusmanlar.find((d) => d.giris >= 1);
  }

  /** Kalkanı duran kalkancı, kendine ve arkasındakilere giden mermiyi karşılar. Öne çıkan kamikazeyi koruyamaz. */
  private kalkanKarsiladi(m: Pick<Mermi, 'hedef' | 'hasar'>): boolean {
    const hedef = this.dusmanlar.find((d) => d.id === m.hedef);
    const k = this.sahnedekiler.find((d) => d.kalkan > 0);
    if (!hedef || !k || (hedef !== k && (hedef.tip === 'kamikaze' || sirasi(hedef) < sirasi(k)))) return false;
    const hasar = m.hasar * (1 + this.bozma);
    k.kalkan = Math.max(0, k.kalkan - hasar);
    this.olaylar.push({ tur: 'kalkanVurusu', hedef: k.id, hasar, kirildi: k.kalkan === 0 });
    return true;
  }

  private atislar(dt: number): void {
    const o = this.oyuncu;
    this.sabir += dt;
    this.oyuncuAtisi -= dt * this.etki('seri_atis', 'hizCarpani', 1) * (1 + this.surenEtki('hizArtisi')) * (1 - (this.etkiler.yavaslama?.azalma ?? 0) * (1 - this.ekipman.direnc.yavaslama) * this.yavaslama.kat) * (1 - (this.bossEtkileri.yavaslama?.oran ?? 0) * (1 - this.ekipman.direnc.yavaslama));
    const hedef = this.hedefBul();
    if (this.oyuncuAtisi <= 0 && hedef) {
      const kritik = this.kritikMi() || (this.ilkAtis && this.hayat.ilkAtisKritik > 0);
      this.ilkAtis = false;
      const { aralik, kat } = yetenekVerisi.ustalar.cift_atis;
      const cift = this.usta === 'cift_atis' && ++this.atisSayisi % aralik === 0;
      const cevre = this.yayilma(o.cevreHasari);
      const { olumcul_sabir: sabir, cifte_delik } = yetenekVerisi.ustalar;
      const sabirli = this.usta === 'olumcul_sabir' && this.sabir >= sabir.aralik;
      if (sabirli) this.sabir = 0;
      const hasar = this.vurusGucu(kritik) * (cift ? kat : 1) * (sabirli ? 1 + sabir.artis : 1) * this.sonrakiKat * (this.kurallar.gemiVurusu ?? 1);
      this.sonrakiKat = 1;
      const { sicrama, atis } = this.kurallar;
      this.atesEt(OYUNCU, hedef.id, hasar, kritik, { ...(cevre > 0 && { cevre }), ...(sicrama && { sicrama }), ...(atis === 'simsek' && { yol: 0.999 }) });
      if (this.usta === 'cifte_delik' && this.rastgele() < cifte_delik.sans) this.atesEt(OYUNCU, hedef.id, hasar, kritik, { yol: -0.35, ...(cevre > 0 && { cevre }) });
      const kopya = this.etki('hayalet_kopya', 'hasar', 0);
      if (kopya > 0) this.atesEt(OYUNCU, hedef.id, this.vurusGucu(false) * kopya * (1 + o.yetenekHasari), false, { yetenek: 'hayalet_kopya' });
      this.oyuncuAtisi += 1 / o.saldiriHizi;
    }
    this.oyuncuAtisi = Math.max(this.oyuncuAtisi, 0); // Hedefsiz beklerken atış birikmez
    this.yagmaciAtisi = Math.max(0, this.yagmaciAtisi - dt);
    if (this.yagmaciAtisi === 0 && hedef && this.yasiyor('yagmaci')) {
      this.yagmaciAtisi = 1 / o.saldiriHizi;
      this.atesEt(YAGMACI, hedef.id, o.saldiri * destekVerisi.yagmaci.etki.saldiri, false);
    }

    const ofke = this.ofkeli() ? mekanikler.ofke.hizCarpani : (this.ana?.hiz ?? 1);
    for (const d of [...this.dusmanlar]) {
      if (d.yaratik && d.giris < 1) this.kapi?.yurut(d, dt, this.dusmanlar);
      if (d.giris < 1) continue;
      d.zayif.kalan = Math.max(0, d.zayif.kalan - dt);
      if (d.organik) continue;
      if (d.sersem > 0) {
        d.sersem = Math.max(0, d.sersem - dt);
        continue;
      }
      if (d.korsan || this.ana instanceof GezegenSavasi) continue; // Gezegenin saldırıları kendi sırasıyladır
      const adim = dt * (d.yavas > 0 ? 1 - d.yavasOrani : 1);
      d.yavas = Math.max(0, d.yavas - dt);
      if (d.yaratik) {
        this.kapi?.yurut(d, adim, this.dusmanlar);
        continue;
      }
      if (d.tip === 'kamikaze') {
        d.ucus += (adim * tipler.kamikaze.hiz) / dusmanVerisi.kamikaze.ucusSuresi;
        if (d.ucus >= 1) this.carp(d);
        continue;
      }
      this.yuvadanCikar(d, adim);
      d.atisaKalan -= adim * (d.yuva === BOSS_YUVASI ? ofke : 1);
      if (d.tip === 'nisanci' && d.atisaKalan <= dusmanVerisi.nisanci.nisan) d.nisan ??= this.atisHedefi();
      if (d.atisaKalan > 0) continue;
      d.atisaKalan += 1 / tipler[d.tip].hiz;
      this.atesEt(d.id, d.nisan ?? this.atisHedefi(), this.dusmanGucu(d), false);
      d.nisan = null;
    }
    this.organikIlerle(dt);
  }

  private organikIlerle(dt: number): void {
    if (!this.organik) return;
    const hizi = (d: Dusman) => (d.sersem > 0 ? 0 : d.yavas > 0 ? 1 - d.yavasOrani : 1);
    this.organik.ilerle(dt, [...this.dusmanlar], hizi, 1 + this.hayat.dalgaHizi);
    this.organik.ucanlariYurut(dt);
    for (const d of this.dusmanlar) {
      d.sersem = Math.max(0, d.sersem - dt);
      d.yavas = Math.max(0, d.yavas - dt);
    }
  }
  /** Düşmanın vuruşu gemiye vardı. */
  private isabet(hedef: number, hasar: number, vuran: number): void {
    const destek = this.destekler.find((d) => DESTEK_KIMLIGI[d] === hedef);
    if (!destek) this.oyuncuyuVur(hasar, vuran);
    else if (this.isabetsiz()) this.olaylar.push({ tur: 'kacinma', hedef });
    else this.destegiVur(destek, hasar);
  }

  /** Gemiyle gezen dronların sayısı. */
  get dronSayisi(): number {
    const { dron } = this.kurallar;
    return dron ? dron.adet + (this.usta === 'kalabalik_filo' ? yetenekVerisi.ustalar.kalabalik_filo.adet : 0) : 0;
  }
  private get dronGucu(): number {
    return (1 + this.oyuncu.dronHasari) * (1 + this.surenEtki('dronHasari')) * (this.usta === 'drone_komutani' ? 1 + yetenekVerisi.ustalar.drone_komutani.hasar : 1);
  }
  /** Dronlar sırayla ateş eder, her birinin payına `aralik` saniyede bir atış düşer. */
  private dronlariYurut(dt: number): void {
    const { dron } = this.kurallar;
    if (!dron) return;
    const ara = dron.aralik / this.dronSayisi;
    this.dronSayaci = Math.min(ara, this.dronSayaci + dt);
    const hedef = this.hedefBul();
    if (this.dronSayaci < ara - 1e-9 || !hedef) return;
    this.dronSayaci -= ara;
    this.dronSirasi = (this.dronSirasi + 1) % this.dronSayisi;
    const k = this.kritikMi();
    const cevre = this.yayilma(this.oyuncu.cevreHasari);
    this.atesEt(OYUNCU, hedef.id, this.vurusGucu(k) * dron.hasar * this.dronGucu, k, { dron: this.dronSirasi, ...(cevre > 0 && { cevre }) });
  }

  /** Elit desteği ve bizim azaltmalarımızla düşmanın bir vuruşu. */
  private dusmanGucu(d: Dusman): number {
    const destek = this.dusmanlar.reduce((t, e) => (e === d ? t : Math.max(t, tipler[e.tip].hasarDestegi)), 0);
    return d.saldiri * (1 + destek) * (1 - this.bozma) * (tipler[d.tip].boss ? 1 - this.hayat.bossAlinan : 1);
  }

  /** Kamikaze gemiye çarpınca bir kez patlar. Ödülünü yine de verir. */
  private carp(d: Dusman): void {
    const hasar = this.dusmanGucu(d);
    this.olaylar.push({ tur: 'carpma', hedef: d.id });
    this.oldur([d]);
    this.oyuncuyuVur(hasar, d.id);
  }

  private yuvadanCikar(d: Dusman, dt: number): void {
    const { cikis } = d;
    if (cikis.adet <= 0) return;
    cikis.kalan -= dt;
    if (cikis.kalan > 0) return;
    cikis.kalan += dusmanVerisi.yuva.aralik;
    cikis.adet -= this.cagir(dusmanVerisi.yuva.tip as DusmanTipi, CIKIS_YUVALARI, 1, true);
  }

  private atesEt(kaynak: number, hedef: number, hasar: number, kritik: boolean, ek: Partial<Mermi> = {}): void {
    this.mermiler.push({ id: ++this.sonKimlik, kaynak, hedef, yol: 0, hasar, kritik, ...ek });
    this.olaylar.push({ tur: 'atis', kaynak, ...(ek.dron !== undefined && { dron: ek.dron }) });
  }

  private mermileriIlerlet(dt: number): void {
    for (const m of this.mermiler) m.yol += dt * mermiHizi(m);
    const varanlar = this.mermiler.filter((m) => m.yol >= 1);
    this.mermiler = this.mermiler.filter((m) => m.yol < 1);
    for (const m of varanlar) {
      const destek = this.destekler.find((d) => DESTEK_KIMLIGI[d] === m.hedef);
      if (destek) this.isabet(m.hedef, m.hasar, m.kaynak);
      else if (m.kaynak === SIFACI) {
        if (this.yasiyor('sifaci')) this.sifaVer(m.hasar);
      }
      else if (m.kaynak === GUCLENDIRICI) this.gucVer();
      else if (m.hedef === OYUNCU) this.oyuncuyuVur(m.hasar, m.kaynak);
      else {
        const { kritikPatlama } = this.ekipman;
        const patlar = m.kritik && kritikPatlama > 0 && this.dusmanlar.some((d) => d.id === m.hedef);
        // Hedef vurulmadan önce bakılır: ölse de çevresi hasar alır.
        const vardi = this.dusmanlar.some((d) => d.id === m.hedef);
        const sahne = this.sahnedekiler.map((d) => d.id);
        const cevre = patlar ? sahne : [];
        if (patlar) this.olaylar.push({ tur: 'setPatlamasi', hedef: m.hedef });
        const deler = m.alan || m.yetenek === 'plazma_mizragi';
        if (this.kurallar.atis === 'simsek' && m.kaynak === OYUNCU && !m.yetenek) this.olaylar.push({ tur: 'simsek', kaynak: OYUNCU, hedef: m.hedef });
        if (deler || !this.kalkanKarsiladi(m)) {
          if (m.kaynak === OYUNCU && !m.yetenek) this.vurusEtkisi(m);
          const siradakiler = m.sicrama && vardi ? this.sicranacaklar(m.hedef, m.sicrama.adet) : [];
          const verilen = this.dusmaniVur(m);
          if (m.yetenek) this.skillVurdu(m.hedef, m.yetenek, verilen);
          // Sıçrayacak başka düşman yoksa şimşek ilk hedefe geri döner: tek başına gelen bossta boşa gitmez.
          const ilk = this.dusmanlar.find((d) => d.id === m.hedef);
          if (m.sicrama && ilk && ilk.can > 0) while (siradakiler.length < m.sicrama.adet) siradakiler.push(ilk);
          siradakiler.forEach((d, i) => {
            if (d !== ilk) this.olaylar.push({ tur: 'simsek', kaynak: siradakiler[i - 1]?.id ?? m.hedef, hedef: d.id });
            this.dusmaniVur({ hedef: d.id, hasar: m.hasar * m.sicrama!.hasar * (1 + this.oyuncu.sicramaHasari) * (1 + this.oyuncu.alanHasari), kritik: false });
          });
        }
        if (m.cevre && vardi) for (const hedef of sahne) if (hedef !== m.hedef) this.dusmaniVur({ ...m, hedef, hasar: m.hasar * m.cevre, kritik: false });
        for (const hedef of cevre) this.dusmaniVur({ ...m, hedef, hasar: m.hasar * kritikPatlama, kritik: false });
      }
    }
  }

  /** Yanma ve Yavaşlatma pasifleri: normal atış hedefi tutuşturur ve ateşini yavaşlatır. */
  private vurusEtkisi(m: Mermi): void {
    const d = this.dusmanlar.find((e) => e.id === m.hedef);
    if (!d) return;
    const { yanmaHasari, yavaslatma } = this.oyuncu;
    if (m.dron === undefined) this.zehirle(d, 1);
    if (yanmaHasari > 0) d.yanik = { hasar: d.yanik.hasar + m.hasar * yanmaHasari, kalan: yetenekVerisi.vurusYanmaSuresi };
    if (yavaslatma > 0) this.yavaslat(d, yavaslatma, yetenekVerisi.vurusYavaslatmaSuresi);
  }

  /** Kalkan Vuruşu durdurur, Zırh Kıran hedefi zayıflatır. */
  private skillVurdu(hedef: number, id: Aktif, verilen = 0): void {
    const d = this.dusmanlar.find((e) => e.id === hedef);
    const { isle, bossSersemlemez, etki: { sersem, zayiflik, sure, zehirKat, emme, emmeSiniri, yavaslatma } } = aktifTanimi(id);
    if (emme && verilen > 0) this.gemiyiIyilestir(Math.min(verilen * emme, this.oyuncu.can * emmeSiniri!));
    if (!d) return;
    if (zehirKat) this.zehirle(d, zehirKat);
    if (isle === 'hat' && yavaslatma) this.yavaslat(d, yavaslatma + this.oyuncu.yavaslatma, sure!);
    if (sersem && !(bossSersemlemez && d.yuva === BOSS_YUVASI)) d.sersem = Math.max(d.sersem, sersem * (d.yuva === BOSS_YUVASI ? yetenekVerisi.bossSersemPayi : 1));
    if (zayiflik) d.zayif = { oran: zayiflik, kalan: sure! };
  }

  /** Duman ve Karanlık Perde düşmanı ıskalatır. */
  private isabetsiz(): boolean {
    const duman = this.surenEtki('isabet');
    return duman > 0 && this.rastgele() < duman;
  }

  /** Savunmanın ölçüldüğü bölüm. Kara Delik'te dalganın karşılığıdır, herkese aynıdır. */
  private get savunmaBolumu(): number {
    return this.kapi ? esBolum(this.kapi.dalga) : this.bolum.n;
  }

  /** Usta pasiflerin gelen hasara çarpanı. */
  private get azaltma(): number {
    const { son_direnis: s, kusatma } = yetenekVerisi.ustalar;
    const kiskirtma = 1 - this.etki('kiskirtma', 'azaltma', 0);
    if (this.usta === 'son_direnis' && this.can < this.oyuncu.can * s.esik) return (1 - s.azaltma) * kiskirtma;
    return (this.usta === 'kusatma' ? 1 - kusatma.azaltma * Math.min(12, this.dusmanlar.length) : 1) * kiskirtma;
  }

  /** Vuruş gemiye işlediyse true döner. */
  private oyuncuyuVur(gelen: number, vuran: number): boolean {
    if (this.dokunulmaz() || this.isabetsiz() || this.rastgele() < this.oyuncu.kacinma + (this.usta === 'golge_zirhi' ? yetenekVerisi.ustalar.golge_zirhi.kacinma : 0)) {
      this.olaylar.push({ tur: 'kacinma' });
      return false;
    }
    const { kat, dusmanSansi } = karaDelik.kurallar.kritikFirtina;
    const kritik = this.kapiGirisi?.kural === 'kritikFirtina' && this.rastgele() < dusmanSansi;
    const hasar = alinanHasar(gelen, this.oyuncu.savunma * this.etki('kale_modu', 'savunmaCarpani', 1), this.savunmaBolumu, !!this.kapi) * this.azaltma * (kritik ? kat : 1);
    const emilen = Math.min(this.kalkan, hasar);
    this.kalkan -= emilen;
    this.gecici.miktar = Math.max(0, this.gecici.miktar - emilen);
    this.can -= hasar - emilen;
    this.olaylar.push({ tur: 'vurus', hedef: OYUNCU, hasar, kritik });
    const { yavaslama, zehir } = this.etkiler;
    if (yavaslama) this.yavaslama = { kat: Math.min(yavaslama.enCok, this.yavaslama.kat + 1), kalan: yavaslama.sure };
    if (zehir) this.zehirKalan = zehir.sure;
    if (emilen > 0 && this.kalkan <= 0) this.kalkanBitti();
    const yansiyan = this.oyuncu.yansitma + this.etki('ayna_zirh', 'yansitma', 0);
    if (yansiyan > 0) this.dusmaniVur({ hedef: vuran, hasar: gelen * yansiyan, kritik: false });
    const karsilik = this.etki('elektrik_kalkani', 'karsilik', 0);
    if (karsilik > 0) this.simsekCak(vuran, karsilik);
    const { yuklu_govde } = yetenekVerisi.ustalar;
    if (this.usta === 'yuklu_govde' && this.rastgele() < yuklu_govde.sans) this.simsekCak(vuran, yuklu_govde.hasar);
    return true;
  }

  /** Gemiden vurana çakan şimşek. */
  private simsekCak(hedef: number, kat: number): void {
    if (!this.dusmanlar.some((d) => d.id === hedef)) return;
    this.olaylar.push({ tur: 'simsek', kaynak: OYUNCU, hedef });
    this.dusmaniVur({ hedef, hasar: this.vurusGucu(false) * kat, kritik: false });
  }

  /** Verilen hasarı döner. */
  private dusmaniVur(m: Pick<Mermi, 'hedef' | 'hasar' | 'kritik' | 'yetenek'>, kalinti?: 'yanma' | 'zehir'): number {
    const d = this.dusmanlar.find((e) => e.id === m.hedef);
    if (!d) return 0;
    const bossMu = d.yuva === BOSS_YUVASI;
    if (d.organik && d.giris < 1) return 0; // Büyürken dokunulmaz
    const ana = bossMu ? this.ana : null;
    if (ana && (ana.korunma > 0 || d.giris < 1)) return 0;
    // Düşmanın ayrı bir savunma sayısı yoktur, savunması düşünce aldığı hasar o kadar artar.
    let hasar = m.hasar * (1 + this.bozma) * (d.zayif.kalan > 0 ? 1 + d.zayif.oran : 1) * (bossMu ? 1 + this.oyuncu.bossHasari + (this.usta === 'boss_avcisi' ? yetenekVerisi.ustalar.boss_avcisi.hasar : 0) : 1);
    if (d.id === this.isaretli) hasar *= 1 + this.surenEtki('isaret');
    if ((this.yaniyor || d.yanik.kalan > 0) && this.usta === 'yanan_hedef') hasar *= 1 + yetenekVerisi.ustalar.yanan_hedef.hasar;
    if (bossMu && this.zirhli()) hasar *= 1 - mekanikler.hurdaZirhi.hasarAzaltma;
    if (ana) hasar *= ana.zirhtanGecen(d.id, m.kritik);
    if (d.can < d.enCokCan * hayatVerisi.zayifEsigi) hasar *= 1 + this.hayat.zayifHasar;
    if (bossMu && this.bossSayaci < hayatVerisi.bossBaslangicSuresi) hasar *= 1 + this.hayat.bossBaslangic;
    if (ana) ana.hasarAl(d, hasar);
    else d.can -= hasar;
    this.olaylar.push({ tur: 'vurus', hedef: d.id, hasar, kritik: m.kritik, ...(m.yetenek && { yetenek: m.yetenek }), ...(kalinti && { yanma: true }), ...(kalinti === 'zehir' && { zehir: true }) });
    if (d.can > 0) return hasar;
    this.oldur(bossMu ? [d, ...this.dusmanlar.filter((e) => e !== d)] : [d]); // Boss ölünce çağırdıkları da dağılır
    if (this.usta === 'zincir_patlama') this.herkesiPatlat(this.vurusGucu(false) * yetenekVerisi.ustalar.zincir_patlama.hasar * (1 + this.oyuncu.alanHasari));
    return hasar;
  }

  private oldur(olenler: readonly Dusman[]): void {
    this.dusmanlar = this.dusmanlar.filter((e) => !olenler.includes(e));
    for (const e of olenler) {
      const sonuncu = e.odulTipi && !this.dusmanlar.some((d) => d.odulTipi);
      this.olaylar.push({ tur: 'olum', hedef: e.id, tip: e.tip, ...(e.odulsuz && { odulsuz: true }), ...(e.pay < 1 && { pay: e.pay }), ...(e.odulTipi && { odulTipi: e.odulTipi }), ...(sonuncu && { sonuncu }) });
    }
    for (const e of olenler) if (e.yedek > 0) this.dusmanEkle(e.tip, e.yuva, false, { yedek: e.yedek - 1, pay: e.pay, canPayi: e.canPayi, cabuk: true });
    if (this.kapi) for (const e of olenler) this.kapi.oldu(e);
    if (this.usta === 'geri_donusum') this.can = Math.min(this.oyuncu.can, this.can + this.oyuncu.can * yetenekVerisi.ustalar.geri_donusum.can * olenler.length * this.iyilestirme);
    if (this.usta === 'salgin') {
      for (const e of olenler) if (e.zehir.kat > 0) for (const d of this.sahnedekiler) d.zehir = { ...e.zehir, kat: Math.max(e.zehir.kat, d.zehir.kat), kalan: this.kurallar.zehir?.sure ?? e.zehir.kalan };
    }
    // Ölene giden mermiler sıradaki hedefe döner, hedef yoksa kaybolur.
    const siradaki = this.hedefBul();
    const oldu = (m: Mermi) => olenler.some((e) => e.id === m.hedef);
    this.mermiler = this.mermiler.filter((m) => !oldu(m) || (siradaki && !m.alan));
    for (const m of this.mermiler) if (oldu(m)) m.hedef = siradaki!.id;
  }
}
