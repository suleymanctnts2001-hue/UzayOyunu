import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';
import { bolumBul } from './bolum';
import type { DusmanTipi } from './formuller';

const { tipler, kamikaze, kalkanci, yuva } = dusmanVerisi;
const harfler = veri.harfler as Record<string, DusmanTipi>;
const oku = (dalga: string) => [...dalga].map((h) => harfler[h]!);
const BOSS_TURU = { normal: 'miniboss', ortaboss: 'ortaboss', boss: 'boss' } as const;

/** Her bölümün son dalgası bosstur: normalde mini boss, 5'te orta boss, 10'da o zorluğun bossu. */
export function bolumDalgalari(n: number): DusmanTipi[][] {
  const { bolum, zorluk, tur } = bolumBul(n);
  return [...veri.yeniDalgalar[zorluk - 1]![bolum - 1]!.map(oku), [BOSS_TURU[tur]]];
}

export interface Guc {
  can: number;
  saldiri: number;
}
/** Tek düşmanın dalgaya kattığı can ve saniyelik saldırı. */
function tipGucu(tip: DusmanTipi): Guc {
  const { can, saldiri, hiz } = tipler[tip];
  if (tip === 'kamikaze') return { can, saldiri: saldiri / (kamikaze.ucusSuresi / hiz) }; // Tek vuruş, uçuşuna yayılır
  if (tip === 'kalkanci') return { can: can * (1 + kalkanci.kalkan), saldiri: saldiri * hiz };
  if (tip === 'yuva') {
    const s = tipler[yuva.tip as DusmanTipi];
    return { can: can + s.can * yuva.beklenen, saldiri: saldiri * hiz + s.saldiri * s.hiz * yuva.beklenen };
  }
  return { can, saldiri: saldiri * hiz };
}
export const dalgaGucu = (dalga: readonly DusmanTipi[]): Guc =>
  dalga.map(tipGucu).reduce((t, g) => ({ can: t.can + g.can, saldiri: t.saldiri + g.saldiri }), { can: 0, saldiri: 0 });

/** Yeni düşmanlar dalgayı güçlendirmesin: dalgadaki herkesin canı ve saldırısı bununla çarpılır. */
export function dalgaOlcegi(n: number, dalga: number): Guc {
  const { bolum, zorluk } = bolumBul(n);
  const eski = veri.dalgalar[bolum - 1]![dalga];
  if (eski === undefined) return { can: 1, saldiri: 1 }; // Boss dalgası
  const [once, simdi] = [dalgaGucu(oku(eski)), dalgaGucu(oku(veri.yeniDalgalar[zorluk - 1]![bolum - 1]![dalga]!))];
  return { can: once.can / simdi.can, saldiri: once.saldiri / simdi.saldiri };
}

/** Kalkancı en öne, yuva arkaya, nişancı en arkaya; diğerleri boş yerlere sırayla. */
const YERI: Partial<Record<DusmanTipi, number>> = { kalkanci: 0, yuva: 2, nisanci: 3 };
export function dalgaYerleri(dalga: readonly DusmanTipi[]): number[] {
  const bos = new Set([0, 1, 2, 3]);
  const yerler = dalga.map((tip) => {
    const yer = YERI[tip];
    return yer !== undefined && bos.delete(yer) ? yer : -1;
  });
  return yerler.map((yer) => {
    if (yer >= 0) return yer;
    const [ilk] = bos;
    bos.delete(ilk!);
    return ilk!;
  });
}
