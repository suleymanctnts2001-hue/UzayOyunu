import type { DusmanTipi } from '../mantik/formuller';
import dusmanVerisi from '../veri/dusmanlar.json';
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

export const dusmanGorseli = (klasor: string, tip: SahneTipi) =>
  tip === 'dikenliAv' ? 'dusmanlar/ozel/dikenli_av.png' : `${klasor}/${dusmanVerisi.tipler[tip].gorsel}.png`;

export async function sektorSahnesiYukle(no: number, olcek: number): Promise<SektorSahnesi> {
  const s = sektorler[no - 1]!;
  const boy = ayar.yukseklik * olcek;
  const dusman = async (tip: SahneTipi) => {
    const kaynak = await gorselYukle(dusmanGorseli(s.dusmanKlasoru, tip));
    const en = Math.min(dusmanVerisi.tipler[tip].genislik * ayar.yerlesim.dusmanOlcegi, (EN_COK_BOY * kaynak.width) / kaynak.height);
    const resim = disCizgi(boyutlandir(kaynak, en * olcek), olcek, '#a9b8d8');
    return [tip, { resim, beyaz: siluet(resim, '#ffffff') }] as const;
  };
  const [harita, bossHaritasi, mermi, ...dusmanlar] = await Promise.all([
    gorselYukle(s.harita).then((r) => kayanHarita(r, s.bant, boy, ayar.haritaHizi * olcek)),
    gorselYukle(s.bossHaritasi).then((r) => sabitHarita(r, s.bossBandi, boy, ayar.genislik * olcek)),
    gorselYukle(`efektler/mermi/${s.mermi}.png`).then((r) => boyutlandir(r, 26 * olcek, true)),
    ...TIPLER.map(dusman),
  ]);
  return { no, harita, bossHaritasi, mermi, dusman: Object.fromEntries(dusmanlar) as Record<SahneTipi, DusmanResmi> };
}
