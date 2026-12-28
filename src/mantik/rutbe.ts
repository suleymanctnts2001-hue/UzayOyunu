import type { Anahtar } from '../dil';

/** Uzay rütbeleri, alttan üste. Her terfi (turu bitirip yeniden başlamak) bir basamaktır. */
export const RUTBELER = [
  'er', 'onbasi', 'cavus', 'astegmen', 'tegmen', 'ustegmen', 'yuzbasi', 'binbasi', 'yarbay', 'albay',
  'tuggeneral', 'tumgeneral', 'korgeneral', 'orgeneral', 'maresal',
] as const;

export interface Rutbe {
  /** `RUTBELER` sırası. */
  sira: number;
  ad: Anahtar;
  /** En üst rütbeden sonraki terfiler sayıyla gösterilir: Mareşal 2, 3... */
  kat: number;
}
export function rutbeBul(terfi: number): Rutbe {
  const sira = Math.min(Math.max(0, terfi), RUTBELER.length - 1);
  return { sira, ad: `rutbe.${RUTBELER[sira]}` as Anahtar, kat: Math.max(1, terfi - RUTBELER.length + 2) };
}
