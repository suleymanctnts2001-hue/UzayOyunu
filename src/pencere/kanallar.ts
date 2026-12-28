import type { EnvanterGoruntusu, Komut, KomutSonucu } from '../mantik/komut';
import type { Goruntu, OyunOlayi } from '../mantik/oyun';

export const KANAL = {
  surukleBasla: 'serit:surukle-basla',
  surukle: 'serit:surukle',
  surukleBitir: 'serit:surukle-bitir',
  menu: 'serit:menu',
  tikla: 'serit:tikla',
  kare: 'serit:kare',
  envanter: 'envanter:durum',
  komut: 'envanter:komut',
  kapat: 'envanter:kapat',
} as const;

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
  tikla(): void;
  kareGelince(dinleyici: (kare: Kare) => void): void;
}

export interface EnvanterKoprusu {
  durumGelince(dinleyici: (durum: EnvanterGoruntusu) => void): void;
  komut(komut: Komut): Promise<KomutSonucu>;
  kapat(): void;
}
