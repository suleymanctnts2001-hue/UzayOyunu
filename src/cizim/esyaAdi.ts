import type { Anahtar, Cevir } from '../dil';
import { esyaSerisi, type Esya } from '../mantik/esya';
import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';

const ESYA_KLASORU = ['1_hurda', '2_buzul', '3_kovan', '4_gunes', '5_bosluk', '6_organik'];
/** DLC silahlarının tek görseli vardır, seriye göre değişmez. */
const SILAH_KLASORU = new Map(Object.values(siniflar).flatMap((s) => ('silahKlasoru' in s ? [s.anaSilah, s.yanSilah].map((m) => [m, s.silahKlasoru] as const) : [])));
export const modelGorseli = (model: string, seri = 1) => `esyalar/${SILAH_KLASORU.get(model) ?? ESYA_KLASORU[seri - 1]}/${model}.png`;
export const esyaGorseli = (e: Esya) => modelGorseli(e.model, esyaSerisi(e));
const seriAdi = (t: Cevir, e: Esya) => t(`seri.${veri.seriler[esyaSerisi(e) - 1]}` as Anahtar);
export const sadeAd = (t: Cevir, e: Esya) => t('esya.ad', { seri: seriAdi(t, e), parca: t(`parca.${e.model}` as Anahtar) });
