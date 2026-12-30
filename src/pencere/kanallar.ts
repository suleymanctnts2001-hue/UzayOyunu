import type { YuklemeDurumu } from '../mantik/acilis';
import type { Ayarlar, AyarIstegi, SeritYeri } from '../mantik/ayarlar';
import type { EtkinlikCevabi, EtkinlikIstegi, EtkinlikKarti } from '../mantik/dunyaEtkinligi';
import type { FiloCevabi, FiloIstegi } from '../mantik/filo';
import type { KapiCevabi, KapiIstegi } from '../mantik/karaDelik';
import type { EnvanterGoruntusu, Komut, KomutSonucu } from '../mantik/komut';
import type { Goruntu, OyunOlayi } from '../mantik/oyun';
import type { IsimSonucu, SiralamaCevabi, SiralamaIstegi } from '../mantik/siralama';
import type { SandikTuru } from '../mantik/esya';
import type { CalinacakSes } from '../mantik/sesler';

export const KANAL = {
  surukleBasla: 'serit:surukle-basla',
  surukle: 'serit:surukle',
  surukleBitir: 'serit:surukle-bitir',
  gizle: 'serit:gizle',
  cik: 'serit:cik',
  tikla: 'serit:tikla',
  terfi: 'serit:terfi',
  avdanCik: 'serit:avdan-cik',
  sandikHazirla: 'serit:sandik-hazirla',
  sandikAc: 'serit:sandik-ac',
  sandik: 'sandik:ac',
  sandikHazir: 'sandik:hazir',
  sandikKapandi: 'sandik:kapandi',
  kare: 'serit:kare',
  acikSekme: 'serit:acik-sekme',
  sesler: 'serit:sesler',
  seritAyari: 'serit:ayar',
  dugmeSesi: 'envanter:dugme-sesi',
  envanter: 'envanter:durum',
  sekme: 'envanter:sekme',
  komut: 'envanter:komut',
  ayar: 'envanter:ayar',
  siralama: 'envanter:siralama',
  etkinlik: 'envanter:etkinlik',
  karaDelik: 'envanter:kara-delik',
  filo: 'envanter:filo',
  etkinlikKarti: 'serit:etkinlik-karti',
  etkinlikKartiKapat: 'serit:etkinlik-karti-kapat',
  isimSec: 'envanter:isim-sec',
  yedekAl: 'envanter:yedek-al',
  steamSayfasi: 'envanter:steam-sayfasi',
  kapat: 'envanter:kapat',
  yukleme: 'serit:yukleme',
  yuklendi: 'serit:yuklendi',
  yuklemeHatasi: 'serit:yukleme-hatasi',
  acilisHazir: 'acilis:hazir',
  acilisDurumu: 'acilis:durum',
  acilisBitti: 'acilis:bitti',
  acilisYeniden: 'acilis:yeniden',
  acilisKapat: 'acilis:kapat',
  guncelle: 'serit:guncelle',
  // #yonetici
  hesapSifirla: 'admin:sifirla',
  // #son
} as const;

/** Ana pencerenin bölümleri, menü çubuğundaki sırayla. */
export const SEKMELER = [
  'envanter', 'yetenek', 'hayat', 'duzen', 'uretim', 'hurdaci', 'korsan', 'harita', 'dunya', 'karaDelik', 'filo', 'siralama', 'ayarlar', 'steam',
  // #yonetici
  'admin',
  // #son
] as const;
/** Şeridin menüsünde düğmesi olanlar. Steam'e Çek, Envanter'den açılır. */
export const MENU_SEKMELERI = SEKMELER.filter((s) => s !== 'steam');
export type Sekme = (typeof SEKMELER)[number];

/** Pencerenin kendisinin isteyebildiği sesler. */
export const PENCERE_SESLERI = ['dugum', 'efsanevi', 'parcala', 'normalSandik', 'bossSandik'] as const;
export type PencereSesi = (typeof PENCERE_SESLERI)[number];

export type PencereDurumu = EnvanterGoruntusu & {
  /** Oyunun sürüm numarası. */
  surum: string;
  ayarlar: Ayarlar;
  /** Şerit hazır yerlerden birindeyse o yer. */
  seritYeri: SeritYeri | null;
};

/** Oyunun çizime her adımda gönderdiği paket. */
export interface Kare {
  goruntu: Goruntu;
  olaylar: OyunOlayi[];
}

/** Oyun açıkken bulunan yeni sürüm. `oran`: inen kısmı, 0-1. `null`: indi, kurulmayı bekliyor. */
export interface YeniSurum {
  surum: string;
  oran: number | null;
}

/** Şeridin sayfa yenilenmeden değişen ayarları. */
export type SeritAyari = Pick<Ayarlar, 'efektSesi' | 'muzikSesi' | 'efektAzalt' | 'sarsinti' | 'menuBildirimleri' | 'oyunFaresi' | 'korsanAlarmi' | 'korsanGorunumu'> & {
  gorunur: boolean;
  /** Dünya Bossu ve Filo yalnızca arkadaş denemesinde vardır. */
  etkinlik: boolean;
  /** Kara Delik de öyle, geliştiricide örnekle açılır. */
  karaDelik: boolean;
  /** Yeni sürüm yoksa `null`. */
  guncelleme: YeniSurum | null;
  // #yonetici
  admin?: boolean;
  // #son
};

/** Açılış ekranının köprüsü. */
export interface AcilisKoprusu {
  /** Görseller yüklendi, pencere gösterilebilir. */
  hazir(): void;
  durumGelince(dinleyici: (durum: YuklemeDurumu) => void): void;
  /** Kapanış canlandırması bitti. */
  bitti(): void;
  yeniden(): void;
  /** Hata ekranından oyunu kapatır. */
  kapat(): void;
}

/** Şeritte basılan sandık. `adet`: açılmadan önceki sayı. */
export interface SandikAcilisi {
  tur: SandikTuru;
  adet: number;
  efektAzalt: boolean;
  sarsinti: boolean;
}

export interface SeritKoprusu {
  /** Yüklenen ve bilinen bütün görsellerin sayısı. */
  yukleme(biten: number, toplam: number): void;
  yuklendi(): void;
  yuklemeHatasi(metin: string): void;
  surukleBasla(): void;
  surukle(): void;
  surukleBitir(): void;
  gizle(): void;
  cik(): void;
  /** Korsan avını bitirir, normal savaş sürer. */
  avdanCik(): void;
  /** İnen sürümü kurar, oyun yeniden açılır. */
  guncelle(): void;
  /** Menü çubuğundan bölüm, savaş alanından boş gelir (son açık bölüm). */
  tikla(sekme?: Sekme): void;
  /** Terfi ekranını açar. */
  terfiAc(): void;
  /** İmleç sandığın üstüne gelince: açılış penceresi arkada hazırlanır. */
  sandikHazirla(): void;
  sandikAc(tur: SandikTuru): void;
  /** Açık bölüm değişince, pencere kapanınca null. */
  acikSekmeGelince(dinleyici: (sekme: Sekme | null) => void): void;
  kareGelince(dinleyici: (kare: Kare) => void): void;
  /** Ana penceredeki işlemlerin sesleri. */
  sesGelince(dinleyici: (sesler: CalinacakSes[]) => void): void;
  ayarGelince(dinleyici: (ayar: SeritAyari) => void): void;
  /** Dünya Bossu'nun sonuç ve ödül kartı, kapanınca null. */
  etkinlikKartiGelince(dinleyici: (kart: EtkinlikKarti | null) => void): void;
  etkinlikKartiKapat(al: boolean): void;
}

export interface EnvanterKoprusu {
  durumGelince(dinleyici: (durum: PencereDurumu) => void): void;
  sekmeGelince(dinleyici: (sekme: Sekme, terfi: boolean) => void): void;
  sandikGelince(dinleyici: (acilis: SandikAcilisi) => void): void;
  sandikHazir(): void;
  sandikKapandi(): void;
  komut(komut: Komut): Promise<KomutSonucu>;
  ayarla(istek: AyarIstegi): void;
  /** Kaydın kopyasını alır ve klasörünü açar. Olmazsa null, olursa dosya adı. */
  yedekAl(): Promise<string | null>;
  /** DLC gemilerinin Steam sayfası. Sayfa daha yoksa false. */
  steamSayfasi(dlc?: 'pazar'): Promise<boolean>;
  /** Düğme tıkı ya da birleştirmenin sonuç sesi. */
  dugmeSesi(ses?: PencereSesi): void;
  /** İstek tanınmazsa null. */
  siralama(istek: SiralamaIstegi): Promise<SiralamaCevabi | null>;
  /** Dünya Bossu. Bu sürümde yoksa null. */
  etkinlik(istek: EtkinlikIstegi): Promise<EtkinlikCevabi | null>;
  /** Kara Delik Geçidi. Bu sürümde yoksa null. */
  karaDelik(istek: KapiIstegi): Promise<KapiCevabi | null>;
  /** Filo. Bu sürümde yoksa null. */
  filo(istek: FiloIstegi): Promise<FiloCevabi | null>;
  /** Arkadaş denemesinde sıralamada görünecek ad. */
  isimSec(ad: string): Promise<IsimSonucu>;
  // #yonetici
  /** Admin hesabını 1. seviyeye döndürür ve oyunu yeniden açar. Sunucuya ulaşılamazsa false. */
  hesapSifirla(): Promise<boolean>;
  // #son
  /** Ana pencerede başka bölüme geçer. */
  sekmeAc(sekme: Sekme): void;
  kapat(): void;
}
