import type { DusmanTipi } from '../mantik/formuller';
import dusmanVerisi from '../veri/dusmanlar.json';
import ilerleme from '../veri/ilerleme.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { boyutlandir, disCizgi, gorselYukle, siluet } from './gorseller';
import { kayanHarita, sabitHarita, type Zemin } from './harita';

/** 3 barlı bossun görseli zorluğa göre değişir, `bossCizimi.ts` yükler. */
export type SahneTipi = Exclude<DusmanTipi, 'boss'>;
const TIPLER = Object.keys(dusmanVerisi.tipler).filter((tip) => tip !== 'boss') as SahneTipi[];
/** Geniş kanatlı bosslar can barına ve şeridin kenarına taşmasın. */
const EN_COK_BOY = 124;

export const BOSS_BARI = 270;

export interface DusmanResmi {
  resim: HTMLCanvasElement;
  beyaz: HTMLCanvasElement;
}
/** Bir sektöre özgü görseller. Bellekte yalnızca o an oynanan sektörünki durur. */
export interface SektorSahnesi {
  no: number;
  harita: Zemin;
  bossHaritasi: Zemin;
  dusman: Record<SahneTipi, DusmanResmi>;
  mermi: HTMLCanvasElement;
}
/** Üst zorlukta düşmanların çevresine hafif renkli ışık eklenir. Görselin boyu ışık kadar büyür. */
function isikli(resim: HTMLCanvasElement, renk: string | null, olcek: number): HTMLCanvasElement {
  if (!renk) return resim;
  const pay = Math.round(5 * olcek);
  const tuval = document.createElement('canvas');
  [tuval.width, tuval.height] = [resim.width + 2 * pay, resim.height + 2 * pay];
  const c = tuval.getContext('2d')!;
  c.shadowColor = renk;
  c.shadowBlur = pay;
  c.drawImage(resim, pay, pay);
  c.shadowBlur = 0;
  c.drawImage(resim, pay, pay);
  return tuval;
}

export const dusmanGorseli = (klasor: string, tip: SahneTipi) =>
  tip === 'dikenliAv' ? 'dusmanlar/ozel/dikenli_av.png' : `${klasor}/${dusmanVerisi.tipler[tip].gorsel}.png`;

export async function sektorSahnesiYukle(no: number, zorluk: number, olcek: number): Promise<SektorSahnesi> {
  const s = sektorler[no - 1]!;
  const boy = ayar.yukseklik * olcek;
  const dusman = async (tip: SahneTipi) => {
    const kaynak = await gorselYukle(dusmanGorseli(s.dusmanKlasoru, tip));
    const en = Math.min(dusmanVerisi.tipler[tip].genislik * ayar.yerlesim.dusmanOlcegi, (EN_COK_BOY * kaynak.width) / kaynak.height);
    const isik = ilerleme.dusmanIsigi[zorluk - 1] ?? null;
    const sade = disCizgi(boyutlandir(kaynak, en * olcek), olcek, isik ?? '#a9b8d8');
    return [tip, { resim: isikli(sade, isik, olcek), beyaz: isikli(siluet(sade, '#ffffff'), isik, olcek) }] as const;
  };
  const [harita, bossHaritasi, mermi, ...dusmanlar] = await Promise.all([
    gorselYukle(s.harita).then((r) => kayanHarita(r, s.bant, boy, ayar.haritaHizi * olcek)),
    gorselYukle(s.bossHaritasi).then((r) => sabitHarita(r, s.bossBandi, boy, ayar.genislik * olcek)),
    gorselYukle(`efektler/mermi/${s.mermi}.png`).then((r) => boyutlandir(r, 26 * olcek, true)),
    ...TIPLER.map(dusman),
  ]);
  return { no, harita, bossHaritasi, mermi, dusman: Object.fromEntries(dusmanlar) as Record<SahneTipi, DusmanResmi> };
}
