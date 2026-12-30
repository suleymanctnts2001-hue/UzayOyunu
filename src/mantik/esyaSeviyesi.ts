import veri from '../veri/ilerleme.json';
import { bolumBul, SEKTOR_BOLUMU } from './bolum';
import type { Rastgele } from './rastgele';

/** Küçükten büyüğe bütün eşya seviyeleri. */
export const SEVIYELER: readonly number[] = veri.seviyeler.flat(2);
const SERI = new Map(veri.seviyeler.flatMap((zorluk) => zorluk.flatMap((liste, i) => liste.map((s) => [s, i + 1] as const))));

/** Eşyanın serisi ve görünüşü seviyesinden gelir, 1 Hurda, 5 Boşluk. */
export const seviyeSerisi = (seviye: number): number => SERI.get(seviye)!;

/** Bu bölümde düşen eşyanın seviyesi. İki seviyeli sektörde ilk yarı birinciyi, ikinci yarı ikinciyi düşürür. */
export function bolumSeviyesi(n: number): number {
  const { zorluk, sektor, bolum, yer } = bolumBul(n);
  if (yer) return SEVIYELER.at(-1)!; // Gezegenlerin kendi eşya serileri gelene kadar en yüksek seviye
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
