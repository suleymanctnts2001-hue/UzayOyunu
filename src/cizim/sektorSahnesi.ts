import type { DusmanTipi } from '../mantik/formuller';
import dusmanVerisi from '../veri/dusmanlar.json';
import ilerleme from '../veri/ilerleme.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { boyutlandir, disCizgi, gorselYukle, siluet, tuvalAc } from './gorseller';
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
  /** Geminin kendi boyutu, çevresindeki ışık sayılmaz. */
  govde: { width: number; height: number };
}
/** Bir sektöre özgü görseller. Bellekte yalnızca o an oynanan sektörünki durur. */
export interface SektorSahnesi {
  no: number;
  harita: Zemin;
  bossHaritasi: Zemin;
  dusman: Record<SahneTipi, DusmanResmi>;
  mermi: HTMLCanvasElement;
}
const DUSMAN_ISIGI = '#ff5a46b0';
/** Düşmanların çevresine ince kırmızı ışık eklenir. Görselin boyu ışık kadar büyür. */
function isikli(resim: HTMLCanvasElement, olcek: number): HTMLCanvasElement {
  const pay = Math.round(9 * olcek);
  const tuval = document.createElement('canvas');
  [tuval.width, tuval.height] = [resim.width + 2 * pay, resim.height + 2 * pay];
  const c = tuval.getContext('2d')!;
  c.shadowColor = DUSMAN_ISIGI;
  c.shadowBlur = pay;
  c.drawImage(resim, pay, pay);
  c.shadowBlur = 0;
  c.drawImage(resim, pay, pay);
  return tuval;
}

export const dusmanGorseli = (klasor: string, tip: SahneTipi) =>
  tip === 'dikenliAv' ? 'dusmanlar/ozel/dikenli_av.png' : `${klasor}/${dusmanVerisi.tipler[tip].gorsel}.png`;

/** `kucuk`: boss odası yüklenmez, yerine savaş haritası kullanılır. */
export async function sektorSahnesiYukle(no: number, zorluk: number, olcek: number, dusmanOlcegi = ayar.yerlesim.dusmanOlcegi, kucuk = false): Promise<SektorSahnesi> {
  const s = sektorler[no - 1]!;
  const boy = ayar.yukseklik * olcek;
  const dusman = async (tip: SahneTipi) => {
    const kaynak = await gorselYukle(dusmanGorseli(s.dusmanKlasoru, tip));
    const en = Math.min(dusmanVerisi.tipler[tip].genislik * dusmanOlcegi, (EN_COK_BOY * kaynak.width) / kaynak.height);
    const sade = disCizgi(boyutlandir(kaynak, en * olcek), olcek, '#7d5560');
    return [tip, { resim: isikli(sade, olcek), beyaz: isikli(siluet(sade, '#ffffff'), olcek), govde: { width: sade.width, height: sade.height } }] as const;
  };
  const [harita, bossOdasi, mermi, ...dusmanlar] = await Promise.all([
    gorselYukle(s.harita).then((r) => kayanHarita(r, s.bant, boy, ayar.haritaHizi * olcek, ilerleme.haritaParlakligi[zorluk - 1]!)),
    kucuk ? null : gorselYukle(s.bossHaritasi).then((r) => sabitHarita(r, s.bossBandi, boy, ayar.genislik * olcek, ilerleme.bossHaritasiParlakligi)),
    gorselYukle(`efektler/mermi/${s.mermi}.png`).then((r) => boyutlandir(r, 26 * olcek, true)),
    ...TIPLER.map(dusman),
  ]);
  return { no, harita, bossHaritasi: bossOdasi ?? harita, mermi, dusman: Object.fromEntries(dusmanlar) as Record<SahneTipi, DusmanResmi> };
}

/** 2. galakside sektörün haritası ve düşmanları kullanılmaz, yüklenmez. */
export async function bosSektor(no: number, olcek: number): Promise<SektorSahnesi> {
  const [bos] = tuvalAc(1, 1);
  const zemin: Zemin = { ciz: () => {} };
  const dusman = Object.fromEntries(TIPLER.map((tip) => [tip, { resim: bos, beyaz: bos, govde: { width: 60 * olcek, height: 50 * olcek } }])) as Record<SahneTipi, DusmanResmi>;
  return { no, harita: zemin, bossHaritasi: zemin, dusman, mermi: boyutlandir(await gorselYukle(`efektler/mermi/${sektorler[no - 1]!.mermi}.png`), 26 * olcek, true) };
}
