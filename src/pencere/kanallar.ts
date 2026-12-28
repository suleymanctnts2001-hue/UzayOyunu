import type { Goruntu, OyunOlayi } from '../mantik/oyun';

export const KANAL = {
  surukleBasla: 'serit:surukle-basla',
  surukle: 'serit:surukle',
  surukleBitir: 'serit:surukle-bitir',
  menu: 'serit:menu',
  kare: 'serit:kare',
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
  kareGelince(dinleyici: (kare: Kare) => void): void;
}
