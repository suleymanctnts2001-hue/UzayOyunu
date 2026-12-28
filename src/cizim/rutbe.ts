import { sinEki, type Cevir } from '../dil';
import { rutbeBul, RUTBELER } from '../mantik/rutbe';

export const rutbeGorseli = (reset: number) => {
  const { sira } = rutbeBul(reset);
  return `rutbe/${String(sira).padStart(2, '0')}_${RUTBELER[sira]}.png`;
};
export function rutbeAdi(reset: number, t: Cevir): string {
  const { ad, kat } = rutbeBul(reset);
  return kat > 1 ? `${t(ad)} ${kat}` : t(ad);
}
export const tebrikYazisi = (reset: number, t: Cevir) => {
  const rutbe = rutbeAdi(reset, t);
  return t('terfi.tebrik', { rutbe, ek: sinEki(rutbe) });
};
