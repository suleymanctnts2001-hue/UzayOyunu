import en from './en.json';
import tr from './tr.json';

export type Anahtar = keyof typeof tr;
export type Dil = 'tr' | 'en';

const sozlukler: Record<Dil, Record<Anahtar, string>> = { tr, en };

export function dilSec(sistemDili: string): Dil {
  return sistemDili.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function cevirici(dil: Dil): (anahtar: Anahtar) => string {
  return (anahtar) => sozlukler[dil][anahtar];
}
