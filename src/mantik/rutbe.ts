import type { Anahtar } from '../dil';

/** Rütbeler, alttan üste. Sıra, gereken reset sayısıdır. Yalnızca addır, güç ya da ödül vermez. */
export const RUTBELER = [
  'er', 'onbasi', 'cavus', 'ustcavus', 'astegmen', 'tegmen', 'ustegmen', 'yuzbasi', 'binbasi', 'yarbay', 'albay',
  'tuggeneral', 'tumgeneral', 'korgeneral', 'orgeneral', 'galaksi_maresali',
] as const;

export interface Rutbe {
  /** `RUTBELER` sırası. */
  sira: number;
  ad: Anahtar;
  /** En üst rütbeden sonraki resetler sayıyla gösterilir: Galaksi Mareşali 2, 3... */
  kat: number;
}
/** Rütbe kaydedilmez, her zaman reset sayısından bulunur. */
export function rutbeBul(reset: number): Rutbe {
  const sira = Math.min(Math.max(0, reset), RUTBELER.length - 1);
  return { sira, ad: `rutbe.${RUTBELER[sira]}` as Anahtar, kat: Math.max(1, reset - RUTBELER.length + 2) };
}
