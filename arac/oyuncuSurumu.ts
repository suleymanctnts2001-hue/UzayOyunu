import type { Plugin } from 'vite';

const BOLGE = /^[ \t]*(?:\/\/|\/\*) #gelistirici[\s\S]*?#son[^\n]*\n?/gm;
const ANAHTAR = /^\s*"(?:admin\.|sekme\.admin"|ayar\.ozelDepo|ayar\.dlcSinif)[^\n]*\n/gm;

/** `#gelistirici` ile `#son` arasını ve yalnız test düğmelerinin kullandığı yazıları siler. */
export function oyuncuyaCevir(dosya: string, metin: string): string {
  if (/[\\/]dil[\\/]\w+\.json$/.test(dosya)) return metin.replace(ANAHTAR, '').replace(/,(\s*\}\s*)$/, '$1');
  return /\.(ts|css)$/.test(dosya) ? metin.replace(BOLGE, '') : metin;
}

/** Satışa giren derleme (`SURUM=oyuncu`): geliştirici kodu derleyiciye hiç ulaşmaz. */
export const oyuncuSurumu = (): Plugin => ({
  name: 'oyuncu-surumu',
  enforce: 'pre',
  transform(metin, kimlik) {
    const dosya = kimlik.split('?')[0]!;
    if (dosya.includes('node_modules')) return null;
    const yeni = oyuncuyaCevir(dosya, metin);
    return yeni === metin ? null : { code: yeni, map: null };
  },
});
