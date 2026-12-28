import type { DusmanTipi } from '../mantik/formuller';
import dusmanVerisi from '../veri/dusmanlar.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { Bar, type BarCercevesi, type Dolgu } from './barlar';
import { boyutlandir, disCizgi, gorselYukle, siluet } from './gorseller';
import { kayanHarita, sabitHarita, type Zemin } from './harita';

const TIPLER = Object.keys(dusmanVerisi.tipler) as DusmanTipi[];
/** Geniş kanatlı bosslar can barına ve şeridin kenarına taşmasın. */
const EN_COK_BOY = 116;

export const BOSS_BARI = 170;

export interface DusmanResmi {
  resim: HTMLCanvasElement;
  beyaz: HTMLCanvasElement;
}
/** Bir sektöre özgü görseller. Bellekte yalnızca o an oynanan sektörünki durur. */
export interface SektorSahnesi {
  no: number;
  harita: Zemin;
  bossHaritasi: Zemin;
  dusman: Record<DusmanTipi, DusmanResmi>;
  mermi: HTMLCanvasElement;
  bossBari: Bar;
  bossRengi: Dolgu;
}

export const dusmanGorseli = (klasor: string, tip: DusmanTipi) =>
  tip === 'dikenliAv' ? 'dusmanlar/ozel/dikenli_av.png' : `${klasor}/${dusmanVerisi.tipler[tip].gorsel}.png`;

export async function sektorSahnesiYukle(no: number, olcek: number): Promise<SektorSahnesi> {
  const s = sektorler[no - 1]!;
  const boy = ayar.yukseklik * olcek;
  const dusman = async (tip: DusmanTipi) => {
    const kaynak = await gorselYukle(dusmanGorseli(s.dusmanKlasoru, tip));
    const en = Math.min(dusmanVerisi.tipler[tip].genislik * ayar.yerlesim.dusmanOlcegi, (EN_COK_BOY * kaynak.width) / kaynak.height);
    const resim = disCizgi(boyutlandir(kaynak, en * olcek), olcek, '#a9b8d8');
    return [tip, { resim, beyaz: siluet(resim, '#ffffff') }] as const;
  };
  const [harita, bossHaritasi, mermi, bossBari, ...dusmanlar] = await Promise.all([
    gorselYukle(s.harita).then((r) => kayanHarita(r, s.bant, boy, ayar.haritaHizi * olcek)),
    gorselYukle(s.bossHaritasi).then((r) => sabitHarita(r, s.bossBandi, boy, ayar.genislik * olcek)),
    gorselYukle(`efektler/mermi/${s.mermi}.png`).then((r) => boyutlandir(r, 26 * olcek, true)),
    Bar.yukle(`cerceve_boss_${s.dusmanKlasoru.split('/')[1]}` as BarCercevesi, [[s.barRengi as Dolgu]], BOSS_BARI * olcek),
    ...TIPLER.map(dusman),
  ]);
  return { no, harita, bossHaritasi, mermi, bossBari, bossRengi: s.barRengi as Dolgu, dusman: Object.fromEntries(dusmanlar) as Record<DusmanTipi, DusmanResmi> };
}
