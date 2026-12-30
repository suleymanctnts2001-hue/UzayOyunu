import { gorselAdresi } from '../gorseller';
import { el } from './el';

/** Noktalardan geçen yumuşak çizgi, birimi kapladığı alanın yüzdesidir. `yay` iken noktaları tek bir yay gibi bağlar. */
export function yol(noktalar: readonly { x: number; y: number }[], gecilen: number, yay = false): SVGSVGElement {
  const ad = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ad, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  noktalar.slice(1).forEach((b, i) => {
    const c = noktalar[i]!;
    const orta = (c.x + b.x) / 2;
    // Yayda her noktanın eğimi iki komşusundan bulunur
    const egim = (j: number, k: 'x' | 'y') => ((noktalar[j + 1] ?? noktalar[j]!)[k] - (noktalar[j - 1] ?? noktalar[j]!)[k]) / 6;
    const p = document.createElementNS(ad, 'path');
    p.setAttribute('d', yay
      ? `M${c.x} ${c.y} C${c.x + egim(i, 'x')} ${c.y + egim(i, 'y')} ${b.x - egim(i + 1, 'x')} ${b.y - egim(i + 1, 'y')} ${b.x} ${b.y}`
      : `M${c.x} ${c.y} C${orta} ${c.y} ${orta} ${b.y} ${b.x} ${b.y}`);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', i < gecilen ? '#6fd3ff' : '#6b84ab');
    p.setAttribute('stroke-width', '3.5');
    p.setAttribute('vector-effect', 'non-scaling-stroke');
    if (i >= gecilen) p.setAttribute('stroke-dasharray', '7 7');
    svg.append(p);
  });
  return svg;
}

export const arkaPlan = (gorsel: string, ...cocuklar: (Node | false)[]) =>
  el('section', { className: 'harita', stil: `background-image:url("${gorselAdresi(gorsel)}")` }, ...cocuklar);
