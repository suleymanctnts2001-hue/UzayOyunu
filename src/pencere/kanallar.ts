import type { Ayarlar, AyarIstegi } from '../mantik/ayarlar';
import type { EnvanterGoruntusu, Komut, KomutSonucu } from '../mantik/komut';
import type { Goruntu, OyunOlayi } from '../mantik/oyun';

export const KANAL = {
  surukleBasla: 'serit:surukle-basla',
  surukle: 'serit:surukle',
  surukleBitir: 'serit:surukle-bitir',
  menu: 'serit:menu',
  tikla: 'serit:tikla',
  kare: 'serit:kare',
  acikSekme: 'serit:acik-sekme',
  envanter: 'envanter:durum',
  sekme: 'envanter:sekme',
  komut: 'envanter:komut',
  ayar: 'envanter:ayar',
  kapat: 'envanter:kapat',
} as const;

/** Ana pencerenin bölümleri, menü çubuğundaki sırayla. */
export const SEKMELER = ['envanter', 'yetenek', 'hayat', 'duzen', 'uretim', 'harita', 'ayarlar', 'admin'] as const;
export type Sekme = (typeof SEKMELER)[number];

export type PencereDurumu = EnvanterGoruntusu & { ayarlar: Ayarlar };

/** Oyunun çizime her adımda gönderdiği paket. */
export interface Kare {
  goruntu: Goruntu;
  olaylar: OyunOlayi[];
}

export interface SeritKoprusu {
  surukleBasla(): void;
  surukle(): void;
  surukleBitir(): void;
  menuAc(): void;
  /** Menü çubuğundan bölüm, savaş alanından boş gelir (son açık bölüm). */
  tikla(sekme?: Sekme): void;
  /** Açık bölüm değişince, pencere kapanınca null. */
  acikSekmeGelince(dinleyici: (sekme: Sekme | null) => void): void;
  kareGelince(dinleyici: (kare: Kare) => void): void;
}

export interface EnvanterKoprusu {
  durumGelince(dinleyici: (durum: PencereDurumu) => void): void;
  sekmeGelince(dinleyici: (sekme: Sekme) => void): void;
  komut(komut: Komut): Promise<KomutSonucu>;
  ayarla(istek: AyarIstegi): void;
  /** Ana pencerede başka bölüme geçer. */
  sekmeAc(sekme: Sekme): void;
  kapat(): void;
}
