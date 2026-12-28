import type { Anahtar } from '../dil';
import veri from '../veri/hayatAgaci.json';
import type { Bonus } from './formuller';

/** Alınan düğümler: kimlik → seviye. Kimlikler `kok`, `savas.1.0`, `savas.1.b`, `tac`, `sonsuz` biçimindedir. */
export type HayatDurumu = Record<string, number>;

const HAYAT_BONUSLARI = [
  'altin', 'materyal', 'parcalaAltin', 'bossAltin', 'saldiriOrani', 'hizOrani', 'kritikHasari', 'bossHasari', 'canOrani',
  'savunmaOrani', 'canYenilemeOrani', 'bossAlinan', 'tecrube', 'nadirMateryal', 'uretimSansi', 'dalgaHizi', 'sifaci', 'tank',
  'guclendirici', 'destekMaliyeti', 'uretimMaliyeti', 'islemeMaliyeti', 'parcalaMateryal', 'iadeUcreti',
  'cantaYeri', 'ciftAltin', 'bossMateryal', 'ilkAtisKritik', 'zayifHasar', 'yetenekHasari', 'bossBaslangic', 'beklemeAzaltma',
  'dalgaKalkani', 'dalgaSifasi', 'yenilgiGeri', 'dayanma', 'kapaliSaat', 'destekBaslangic', 'normalStok', 'otomatikKisalma',
  'bossStok', 'baslangicSeviyesi', 'ustalik', 'tumOzellikler', 'guc',
] as const;
export type HayatBonusAdi = (typeof HAYAT_BONUSLARI)[number];
export type HayatBonusu = Record<HayatBonusAdi, number>;

export const DALLAR = veri.dallar;
export const HALKA_SAYISI = veri.kucukOz.length;
const KUCUK_SAYISI = 4;

export interface Dugum {
  id: string;
  tur: 'kok' | 'kucuk' | 'buyuk' | 'tac';
  /** Kök ve Taç için -1. */
  dal: number;
  halka: number;
  bonus: HayatBonusAdi | null;
  /** Seviye başına değer. */
  deger: number;
  enCok: number;
  /** Seviye başına bedel. */
  oz: number;
  altin: number;
  /** Haritadaki yeri, dünya birimi. Kök (0, 0). */
  x: number;
  y: number;
}

/** TASARIM.md 11. bölümdeki yerleşim: dal ekseninde `mesafe`, yana `yan` kayma, sonra kıvrım. */
function yerBul(dal: number, mesafe: number, yan: number): { x: number; y: number } {
  const uzaklik = Math.hypot(mesafe, yan);
  const aci = ((-90 + dal * 60) * Math.PI) / 180 + Math.atan2(yan, mesafe) + 0.1 * Math.sin(uzaklik / 420 + dal);
  return { x: Math.cos(aci) * uzaklik, y: Math.sin(aci) * uzaklik };
}

const [tacBonusu, tacDegeri] = Object.entries(veri.tac.bonus)[0] as [HayatBonusAdi, number];
/** Taç bütün dalların bittiği dış çemberin üstünde, iki dalın arasındadır. */
export const DIS_CEMBER = 2380;
const tacAcisi = -Math.PI / 3;

export const KOK: Dugum = { id: 'kok', tur: 'kok', dal: -1, halka: -1, bonus: null, deger: 0, enCok: 1, ...veri.kok, x: 0, y: 0 };
export const TAC: Dugum = {
  id: 'tac', tur: 'tac', dal: -1, halka: HALKA_SAYISI, bonus: tacBonusu, deger: tacDegeri, enCok: 1,
  oz: veri.tac.oz, altin: veri.tac.altin, x: Math.cos(tacAcisi) * DIS_CEMBER, y: Math.sin(tacAcisi) * DIS_CEMBER,
};
/** Dallardaki 180 düğüm. */
export const DAL_DUGUMLERI: Dugum[] = DALLAR.flatMap((d, dal) =>
  veri.kucukOz.flatMap((oz, halka) => {
    const bas = 190 + halka * 330;
    const yan = 70 + halka * 16;
    const yerler = [[bas + 60, -yan], [bas + 60, yan], [bas + 175, -yan * 1.35], [bas + 175, yan * 1.35]] as const;
    const altin = veri.kucukAltin[halka]!;
    const [bonus, deger] = Object.entries(d.buyuk[halka]!)[0] as [HayatBonusAdi, number];
    return [
      ...d.kucuk.map((k, i): Dugum => ({
        id: `${d.ad}.${halka + 1}.${i}`, tur: 'kucuk', dal, halka, bonus: k.bonus as HayatBonusAdi, deger: k.deger,
        enCok: veri.kucukSeviye, oz, altin, ...yerBul(dal, ...yerler[i]!),
      })),
      {
        id: `${d.ad}.${halka + 1}.b`, tur: 'buyuk', dal, halka, bonus, deger, enCok: 1,
        oz: veri.buyukOz[halka]!, altin: altin * veri.buyukAltinKati, ...yerBul(dal, bas + 275, 0),
      } satisfies Dugum,
    ];
  }));
export const DUGUMLER: Dugum[] = [KOK, ...DAL_DUGUMLERI, TAC];
const KIMLIKTEN = new Map(DUGUMLER.map((d) => [d.id, d]));
export const dugumBul = (id: string) => KIMLIKTEN.get(id);

/** Bağlantılar: önceki büyük → 2 yakın → 2 uzak → büyük. */
export const BAGLANTILAR: [Dugum, Dugum][] = DALLAR.flatMap((d) =>
  Array.from({ length: HALKA_SAYISI }, (_, i) => {
    const al = (sira: number | 'b', halka = i + 1) => KIMLIKTEN.get(`${d.ad}.${halka}.${sira}`)!;
    const onceki = i === 0 ? KOK : al('b', i);
    return [[onceki, al(0)], [onceki, al(1)], [al(0), al(2)], [al(1), al(3)], [al(2), al('b')], [al(3), al('b')]] as [Dugum, Dugum][];
  }).flat());

const ONCEKILER = new Map<string, Dugum[]>();
for (const [bas, son] of BAGLANTILAR) ONCEKILER.set(son.id, [...(ONCEKILER.get(son.id) ?? []), bas]);
/** Çizgiyle bağlı önceki düğümler, hepsinden en az 1 seviye alınmış olmalıdır. */
export const oncekiler = (id: string): Dugum[] => ONCEKILER.get(id) ?? [];

export const seviyesi = (h: HayatDurumu, id: string) => h[id] ?? 0;
export const doluMu = (h: HayatDurumu, d: Dugum) => seviyesi(h, d.id) >= d.enCok;

/** Halka, kök ve önceki halkanın büyük düğümüyle açılır. */
export function halkaAcik(h: HayatDurumu, dal: number, halka: number): boolean {
  return halka === 0 ? seviyesi(h, 'kok') > 0 : seviyesi(h, `${DALLAR[dal]!.ad}.${halka}.b`) > 0;
}
/** Halkada alınmış küçük seviye toplamı, büyük düğüm en az 10 ister. */
export const halkaPuani = (h: HayatDurumu, dal: number, halka: number) =>
  Array.from({ length: KUCUK_SAYISI }, (_, i) => seviyesi(h, `${DALLAR[dal]!.ad}.${halka + 1}.${i}`)).reduce((a, b) => a + b, 0);

export const SONSUZ = 'sonsuz';

/** Bedel dışında kalan koşullar. Alınabiliyorsa null. */
export function kosulEngeli(h: HayatDurumu, id: string): Anahtar | null {
  if (id === SONSUZ) return seviyesi(h, 'tac') ? null : 'hata.tacGerek';
  const d = dugumBul(id);
  if (!d) return 'hata.islemOlmadi';
  if (doluMu(h, d)) return 'hata.dugumDolu';
  if (d.tur === 'tac') return DAL_DUGUMLERI.every((x) => doluMu(h, x)) ? null : 'hata.agacDolmadi';
  if (d.tur === 'kok') return null;
  if (!halkaAcik(h, d.dal, d.halka)) return d.halka === 0 ? 'hata.kokGerek' : 'hata.halkaKilitli';
  // Bu kuraldan önce alınmış düğümler geliştirilmeye devam eder.
  if (!seviyesi(h, id) && oncekiler(id).some((o) => !seviyesi(h, o.id))) return 'hata.oncekiGerek';
  if (d.tur === 'buyuk' && halkaPuani(h, d.dal, d.halka) < veri.buyukIcinKucuk) return 'hata.kucukGerek';
  return null;
}

export const dugumBedeli = (id: string): { oz: number; altin: number } => {
  const { oz, altin } = id === SONSUZ ? veri.sonsuz : dugumBul(id)!;
  return { oz, altin };
};

const BOS_BONUS = Object.fromEntries(HAYAT_BONUSLARI.map((ad) => [ad, 0])) as HayatBonusu;
export const bosHayatBonusu = (): HayatBonusu => ({ ...BOS_BONUS });

export function hayatBonusu(h: HayatDurumu): HayatBonusu {
  const t = bosHayatBonusu();
  for (const d of DUGUMLER) {
    const seviye = seviyesi(h, d.id);
    if (!seviye || !d.bonus) continue;
    const usta = d.tur === 'kucuk' && ustaMi(h, d.dal);
    t[d.bonus] += d.deger * seviye * (usta ? 1 + veri.ustalik : 1);
  }
  t.guc += veri.sonsuz.bonus.guc * seviyesi(h, SONSUZ);
  return t;
}
/** Ustalık: o daldaki bütün küçük bonuslar %10 güçlenir. */
export const ustaMi = (h: HayatDurumu, dal: number) => seviyesi(h, `${DALLAR[dal]!.ad}.${HALKA_SAYISI}.b`) > 0;

/** Gemi özelliklerine eklenen kısım. Savaşın diğer kuralları `Savas.hayat` içindedir. */
export const hayatOzellikleri = (b: HayatBonusu): Bonus => ({
  saldiriOrani: b.saldiriOrani, hizOrani: b.hizOrani, kritikHasari: b.kritikHasari, bossHasari: b.bossHasari,
  canOrani: b.canOrani, savunmaOrani: b.savunmaOrani, canYenilemeOrani: b.canYenilemeOrani,
  yetenekHasari: b.yetenekHasari, beklemeAzaltma: b.beklemeAzaltma,
});

/** Karşılığı henüz oyunda olmayan bonus. Alınır, saklanır, özelliği gelince işler. */
export const bekleyenBonus = (ad: HayatBonusAdi) => veri.bekleyen.includes(ad);

/** Kayıttan gelen durum: tanınmayan düğüm atılır, seviye sınıra çekilir. */
export function hayatCoz(ham: unknown): HayatDurumu {
  const sonuc: HayatDurumu = {};
  if (typeof ham !== 'object' || ham === null) return sonuc;
  for (const [id, deger] of Object.entries(ham)) {
    const enCok = id === SONSUZ ? Number.MAX_SAFE_INTEGER : (dugumBul(id)?.enCok ?? 0);
    const seviye = Math.min(enCok, Math.floor(Number(deger)));
    if (seviye > 0) sonuc[id] = seviye;
  }
  return sonuc;
}
