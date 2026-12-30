import veri from '../veri/esyalar.json';
import type { Kusanilan, SetAdi } from './esya';
import { esyaSerisi, SETLER } from './esya';
import { bonuslariTopla, type Bonus } from './formuller';
import { hayatBonusu, type HayatBonusu, type HayatDurumu } from './hayat';
import type { SektorEtkisi } from './savas';

export const SET_ESIKLERI = [2, 4, 6] as const;
export type SetEsigi = (typeof SET_ESIKLERI)[number];
type Ek = Record<string, number>;

/** Setlerin ve serilerin savaş kurallarına etkisi. */
export interface EkipmanEtkisi {
  /** Kritik vuruşun yaptığı patlamanın hasar oranı. */
  kritikPatlama: number;
  /** Yeteneğin iki kez çalışma şansı. */
  ciftYetenek: number;
  /** Sektör etkilerinin azalma oranı. */
  direnc: Record<SektorEtkisi, number>;
}
export const bosEkipman = (): EkipmanEtkisi => ({
  kritikPatlama: 0, ciftYetenek: 0, direnc: { yavaslama: 0, zehir: 0, yanma: 0, zayiflama: 0 },
});

export function setSayilari(takili: Kusanilan): Partial<Record<SetAdi, number>> {
  const t: Partial<Record<SetAdi, number>> = {};
  for (const e of Object.values(takili)) if (e.set) t[e.set] = (t[e.set] ?? 0) + 1;
  return t;
}
export const setEtkisi = (set: SetAdi, esik: SetEsigi): Ek => (veri.setBonuslari[set] as Record<string, Ek>)[esik]!;

function acikSetEtkileri(takili: Kusanilan): Ek {
  const sayilar = setSayilari(takili);
  const t: Ek = {};
  for (const set of SETLER) {
    for (const esik of SET_ESIKLERI) {
      if ((sayilar[set] ?? 0) >= esik) for (const [ad, x] of Object.entries(setEtkisi(set, esik))) t[ad] = (t[ad] ?? 0) + x;
    }
  }
  return t;
}

const seriSayisi = (takili: Kusanilan, seri: number) => Object.values(takili).filter((e) => esyaSerisi(e) === seri).length;

export function ekipmanEtkisi(takili: Kusanilan): EkipmanEtkisi {
  const set = acikSetEtkileri(takili);
  const sonuc = { ...bosEkipman(), kritikPatlama: set['kritikPatlama'] ?? 0, ciftYetenek: set['ciftYetenek'] ?? 0 };
  const { parca, enCok, etkiler } = veri.seriDirenci;
  etkiler.forEach((etki, i) => {
    if (etki) sonuc.direnc[etki as SektorEtkisi] = Math.min(enCok, sonuc.direnc[etki as SektorEtkisi] + parca * seriSayisi(takili, i + 1));
  });
  return sonuc;
}

const GEMI_BONUSLARI = ['saldiriOrani', 'canOrani', 'savunmaOrani', 'kritikHasari', 'yetenekHasari', 'beklemeAzaltma'] as const;
/** Setlerin gemi özelliklerine eklediği kısım. */
export function setBonuslari(takili: Kusanilan): Bonus {
  const set = acikSetEtkileri(takili);
  return bonuslariTopla(Object.fromEntries(GEMI_BONUSLARI.map((ad) => [ad, set[ad] ?? 0])));
}

/** Hayat ağacı ile kuşanılan ekipmanın altın, tecrübe, materyal ve kalkan ekleri bir arada. */
export function genelBonus(hayat: HayatDurumu, takili: Kusanilan): HayatBonusu {
  const t = hayatBonusu(hayat);
  const set = acikSetEtkileri(takili);
  for (const ad of ['altin', 'materyal', 'dalgaKalkani'] as const) t[ad] += set[ad] ?? 0;
  t.bossMateryal = (1 + t.bossMateryal) * (1 + (set['bossMateryalKati'] ?? 0)) - 1;
  t.altin += veri.seriDirenci.hurdaAltin * seriSayisi(takili, 1);
  for (const e of Object.values(takili)) {
    for (const ek of e.ekler ?? []) if (ek.ad === 'altin' || ek.ad === 'tecrube') t[ek.ad] += ek.deger;
  }
  return t;
}
