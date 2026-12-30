import type { Plugin } from 'vite';

/** `oyuncu`: Steam'e giden derleme. `deneme`: arkadaşlara giden derleme, sunucunun yetki verdiği admin panelini de içerir. */
export type Surum = 'oyuncu' | 'deneme';
const BOLGE = {
  oyuncu: /^[ \t]*(?:\/\/|\/\*) #(?:gelistirici|yonetici)[\s\S]*?#son[^\n]*\n?/gm,
  deneme: /^[ \t]*(?:\/\/|\/\*) #gelistirici[\s\S]*?#son[^\n]*\n?/gm,
};
const ANAHTAR = {
  oyuncu: /^\s*"(?:admin\.|sekme\.admin"|ayar\.ozelDepo|ayar\.dlcSinif)[^\n]*\n/gm,
  deneme: /^\s*"(?:admin\.steam|admin\.kapiGunu|ayar\.ozelDepo|ayar\.dlcSinif)[^\n]*\n/gm,
};

/** `#gelistirici` ile `#son` arasını, Steam sürümünde `#yonetici` bölgelerini de, ve onların yazılarını siler. */
export function oyuncuyaCevir(dosya: string, metin: string, surum: Surum = 'oyuncu'): string {
  if (/[\\/]dil[\\/]\w+\.json$/.test(dosya)) return metin.replace(ANAHTAR[surum], '').replace(/,(\s*\}\s*)$/, '$1');
  return /\.(ts|css)$/.test(dosya) ? metin.replace(BOLGE[surum], '') : metin;
}

/** Oyuncuya giden derleme (`SURUM`): geliştirici kodu derleyiciye hiç ulaşmaz. */
export const oyuncuSurumu = (surum: Surum): Plugin => ({
  name: 'oyuncu-surumu',
  enforce: 'pre',
  transform(metin, kimlik) {
    const dosya = kimlik.split('?')[0]!;
    if (dosya.includes('node_modules')) return null;
    const yeni = oyuncuyaCevir(dosya, metin, surum);
    return yeni === metin ? null : { code: yeni, map: null };
  },
});
