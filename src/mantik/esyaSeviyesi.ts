import esyaVerisi from '../veri/esyalar.json';
import galaksi2 from '../veri/galaksi2.json';
import veri from '../veri/ilerleme.json';
import { bolumBul, SEKTOR_BOLUMU } from './bolum';
import type { Rastgele } from './rastgele';

/** Küçükten büyüğe bütün eşya seviyeleri. */
const gezegenler = (galaksi2.acik ? galaksi2.gezegenler : []) as { ad: string; acik: boolean; seri?: string; esyaSeviyeleri?: number[] }[];
/** Açık gezegenlerin kendi serileri, aşama başına bir seviye. */
const gezegenSerileri = gezegenler.flatMap(({ acik, seri, esyaSeviyeleri }) => (acik && seri && esyaSeviyeleri ? [{ seri, esyaSeviyeleri }] : []));
export const SEVIYELER: readonly number[] = [...veri.seviyeler.flat(2), ...gezegenSerileri.flatMap((g) => g.esyaSeviyeleri).sort((a, b) => a - b)];
const SERI = new Map([
  ...veri.seviyeler.flatMap((zorluk) => zorluk.flatMap((liste, i) => liste.map((s) => [s, i + 1] as const))),
  ...gezegenSerileri.flatMap((g) => g.esyaSeviyeleri.map((s) => [s, esyaVerisi.seriler.indexOf(g.seri) + 1] as const)),
]);

/** Eşyanın serisi ve görünüşü seviyesinden gelir, 1 Hurda, 5 Boşluk, 6 Organik. */
export const seviyeSerisi = (seviye: number): number => SERI.get(seviye)!;

/** Bu bölümde düşen eşyanın seviyesi. İki seviyeli sektörde ilk yarı birinciyi, ikinci yarı ikinciyi düşürür. */
export function bolumSeviyesi(n: number): number {
  const { zorluk, sektor, bolum, yer } = bolumBul(n);
  if (yer) return gezegenler.find((g) => g.ad === yer.gezegen)?.esyaSeviyeleri?.[galaksi2.asamalar.indexOf(yer.asama)] ?? SEVIYELER.at(-1)!; // Serisi olmayan gezegen en yükseğini düşürür
  const liste = veri.seviyeler[zorluk - 1]![sektor - 1]!;
  return liste[Math.floor(((bolum - 1) * liste.length) / SEKTOR_BOLUMU)]!;
}

/** Düşen sandığın seviyesi. Boss sandığı hep bölümün seviyesindedir, normal sandık %30 bir alt seviyeden gelir. */
export function sandikSeviyesi(tur: 'normal' | 'boss', n: number, rastgele: Rastgele): number {
  const seviye = bolumSeviyesi(n);
  if (tur === 'boss' || rastgele() >= veri.altSeviyeSansi) return seviye;
  return SEVIYELER[SEVIYELER.indexOf(seviye) - 1] ?? seviye;
}

/** Oyuncunun ulaştığı, üretebileceği seviyeler. */
export const ulasilanSeviyeler = (enYuksek: number): number[] => {
  const son = bolumSeviyesi(enYuksek);
  return SEVIYELER.filter((s) => s <= son);
};

/** Düz değerlerin, altının ve bedelin katı: 20 seviyede 2 katına çıkar. */
export const seviyeKati = (seviye: number, taban = 2): number => taban ** ((seviye - 8) / 20);
/** Oranlı değerlerin 0 ile 4 arasındaki yolu. */
export const seviyeYolu = (seviye: number): number => (4 * (seviye - 1)) / 94;

/** Seviyeden önceki kayıtlarda eşya yalnızca sektörünü bilirdi. */
export const eskiSektorSeviyesi = (sektor: number): number => veri.eskiSektorSeviyesi[sektor - 1] ?? 1;
