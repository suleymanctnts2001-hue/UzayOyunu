import type { Cevir } from '../../dil';
import { rutbeBul } from '../../mantik/rutbe';

const SVG = 'http://www.w3.org/2000/svg';

/** Rütbe işareti: önce oklar, sonra çubuklar, sonra yıldızlar. Yazı ve çerçeve gibi kodla çizilir. */
export function rutbeIsareti(terfi: number): SVGSVGElement {
  const { sira } = rutbeBul(terfi);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('class', 'rutbeIsareti');
  const ekle = (etiket: string, ozellik: Record<string, string | number>) => {
    const e = document.createElementNS(SVG, etiket);
    for (const [ad, x] of Object.entries(ozellik)) e.setAttribute(ad, String(x));
    svg.append(e);
  };
  const renk = sira >= 10 ? '#ffc64a' : sira >= 6 ? '#9fe0ff' : '#c9d6ea';
  ekle('path', { d: 'M20 1.5 L37 8 V23 C37 31 29 36 20 38.5 C11 36 3 31 3 23 V8 Z', fill: '#0a1c3c', stroke: renk, 'stroke-width': 1.8 });
  if (sira < 3) {
    for (let i = 0; i <= sira; i++) {
      const y = 21 + sira * 3.2 - i * 6.4;
      ekle('path', { d: `M10 ${y + 4} L20 ${y - 3} L30 ${y + 4}`, fill: 'none', stroke: renk, 'stroke-width': 3.4 });
    }
  } else if (sira < 6) {
    const adet = sira - 2;
    for (let i = 0; i < adet; i++) ekle('rect', { x: 10, y: 17.5 - (adet - 1) * 3.6 + i * 7.2, width: 20, height: 4, fill: renk });
  } else {
    const adet = sira < 10 ? sira - 5 : sira - 9;
    const yerler: [number, number][][] = [[[20, 20]], [[13, 20], [27, 20]], [[20, 13], [13, 25], [27, 25]], [[13, 14], [27, 14], [13, 27], [27, 27]], [[20, 20], [12, 12], [28, 12], [12, 28], [28, 28]]];
    const r = [10, 7, 6.2, 5.8, 5][adet - 1]!;
    for (const [x, y] of yerler[adet - 1]!) {
      const d = Array.from({ length: 10 }, (_, i) => {
        const [u, a] = [i % 2 ? r * 0.42 : r, (i * Math.PI) / 5 - Math.PI / 2];
        return `${x + u * Math.cos(a)},${y + u * Math.sin(a)}`;
      }).join(' ');
      ekle('polygon', { points: d, fill: renk });
    }
  }
  return svg;
}

export function rutbeAdi(terfi: number, t: Cevir): string {
  const { ad, kat } = rutbeBul(terfi);
  return kat > 1 ? `${t(ad)} ${kat}` : t(ad);
}
