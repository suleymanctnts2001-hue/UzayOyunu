import { kartAdi } from '../../mantik/ekonomi';
import { el, materyalGorseli, resim } from './el';

export const bossSandigi = () => resim('sandiklar/boss_kucuk_64.png');
export const normalSandik = () => resim('sandiklar/normal_kucuk_64.png');
/** Dünya Bossu ödülünün simgeleri ve sayıları. `altinYazi` kısaltılmış altındır. */
export const odulParcalari = ({ boss = 0, normal = 0, kart = 0, kartNadirligi = 2, altinYazi = false }: { altinYazi?: string | false; boss?: number; normal?: number; kart?: number; kartNadirligi?: number }): HTMLElement[] =>
  [...([[boss, bossSandigi], [normal, normalSandik], [kart, () => resim(materyalGorseli(kartAdi(kartNadirligi)))]] as const)
    .filter(([n]) => n > 0).map(([n, simge]) => el('span', { className: 'dodul' }, simge(), el('b', {}, `×${n}`))),
    ...(altinYazi ? [el('span', { className: 'dodul' }, resim('materyal/altin.png'), el('b', {}, altinYazi))] : [])];
