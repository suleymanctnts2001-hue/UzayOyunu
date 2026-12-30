import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';
import ilerleme from '../veri/ilerleme.json';
import galaksi2 from '../veri/galaksi2.json';
import organik from '../veri/organik.json';
import bosslar from '../veri/bosslar.json';
import { bolumBul, SEKTOR_BOLUMU, type Bolum } from './bolum';
import type { DusmanTipi } from './formuller';
import { gezegenSavasiMi } from './gezegenSavasi';
import { gorevi, organikTanimi, zeminde, type OrganikAdi } from './organik';

const { tipler, kamikaze, kalkanci, yuva } = dusmanVerisi;
const harfler = veri.harfler as Record<string, DusmanTipi>;
const oku = (dalga: string) => [...dalga].map((h) => harfler[h]!);
const BOSS_TURU = { normal: 'miniboss', ortaboss: 'ortaboss', boss: 'boss' } as const;

const { ilkSektor, karisik } = veri.yeniDalgalar;
/** Karışık dalgalardaki elit sayısı, bir sektörde. */
const ELIT = karisik.flat().join('').split('E').length - 1;
/**
 * Bölümün boss dışındaki dalgaları. Yeni düşmanlar Kolay Hurda'da sırayla tanıtılır, sonra hepsi karışık gelir.
 * Üst zorlukta bazı küçük düşmanların yerine elit gelir: artış sektörlere bölünür, toplamı veridekine uyar.
 */
function dalgaMetinleri(n: number): string[] {
  const { zorluk, sektor, bolum } = bolumBul(n);
  const dalgalar = (zorluk === 1 && sektor === 1 ? ilkSektor : karisik)[bolum - 1]!;
  const toplam = (s: number) => Math.round(s * ELIT * ilerleme.elitArtisi[zorluk - 1]!);
  const ek = ilerleme.ekElitYerleri.slice(0, toplam(sektor) - toplam(sektor - 1));
  return dalgalar.map((d, i) => (ek.some(([b, dalga]) => b === bolum && dalga === i) ? d.replace(/[SH]/, 'E') : d));
}

/** Son dalganın boss karşılığı. 2. galakside boss yoktur, kalabalık dalga onun ödülünü ve gücünü taşır. */
export function sonDalgaTuru({ tur, yer, bolum }: Bolum): (typeof BOSS_TURU)[keyof typeof BOSS_TURU] {
  return BOSS_TURU[!yer ? tur : bolum === SEKTOR_BOLUMU ? 'boss' : bolum === SEKTOR_BOLUMU / 2 ? 'ortaboss' : 'normal'];
}

/** Her bölümün son dalgası bosstur: normalde mini boss, 5'te orta boss, 10'da o zorluğun bossu. Ödüller buna göre hesaplanır. */
export function bolumDalgalari(n: number): DusmanTipi[][] {
  const b = bolumBul(n);
  if (gezegenSavasiMi(b)) return [['boss']];
  const oncekiler = b.yer ? organikDalgalari(n).slice(0, -1).map((d) => d.map(gorevi)) : dalgaMetinleri(n).map(oku);
  return [...oncekiler, [sonDalgaTuru(b)]];
}

/**
 * 2. galaksinin dalgaları, yaratık adlarıyla. Görevin o aşamada yaratığı yoksa ya da zeminde büyüyen o dalgada
 * zaten varsa yerine sürü ya da hızlı yaratık gelir. Son dalga en kalabalığıdır.
 */
export function organikDalgalari(n: number): OrganikAdi[][] {
  const { yer, bolum } = bolumBul(n);
  if (!yer || gezegenSavasiMi({ yer })) return [];
  const asamadakiler = (g: { yaratiklar: object } | undefined) => (g?.yaratiklar as Partial<Record<string, string[]>>)[yer.asama] as OrganikAdi[] | undefined;
  // Kendi yaratığı henüz girilmemiş gezegende Organix'inkiler gelir
  const liste = asamadakiler(galaksi2.gezegenler.find((g) => g.ad === yer.gezegen)) ?? asamadakiler(galaksi2.gezegenler[0])!;
  const yerine = organik.yerineGelen as Partial<Record<DusmanTipi, DusmanTipi>>;
  const bul = (tip: DusmanTipi, var_: readonly OrganikAdi[]) => liste.find((ad) => gorevi(ad) === tip && !(zeminde(ad) && var_.includes(ad)));
  const cevir = (dalga: string) => oku(dalga).reduce<OrganikAdi[]>((d, tip) => [...d, bul(tip, d) ?? bul(yerine[tip]!, d) ?? bul('suru', d)!], []);
  return [...dalgaMetinleri(n), organik.kalabalik.dalgalar[bolum - 1]!].map(cevir);
}

/** İlk bölümlerde bölünmeyenler. */
const BOLUNMEZ = new Set<DusmanTipi>(['yuva', 'kalkanci', 'dikenliAv', 'miniboss', 'ortaboss', 'boss']);
/**
 * İlk bölümlerde hızlı kesim: canı çok vuruş isteyen düşman parçalara bölünür, ödülü paylaşılır.
 * `vurus`: düşmanın canı, oyuncunun kaç vuruşu eder. Hiçbir parça `enAzVurus`tan küçük olmaz, düşman tek yemez.
 */
export function hizliKesim(n: number, tip: DusmanTipi, vurus: number): { parca: number; can: number } {
  const { kat, tam, bitis, can, enAzVurus } = veri.hizliKesim;
  const pay = BOLUNMEZ.has(tip) ? 0 : Math.max(0, Math.min(1, (bitis - n) / (bitis - tam)));
  const canKati = 1 - (1 - can) * pay;
  return { parca: Math.max(1, Math.min(Math.round(1 + (kat - 1) * pay), Math.floor((vurus * canKati) / enAzVurus))), can: canKati };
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
  topla(dalga.map(tipGucu));

/** Yaratığın gücü görevininkidir. İyileştiren vurmaz, kesenin vuruşu larvalarından gelir. */
function organikGucu(ad: OrganikAdi): Guc {
  const g = tipGucu(gorevi(ad));
  if (ad === 'damar_emici') return { can: g.can * (1 + organikTanimi(ad).iyilestirme!), saldiri: 0 };
  if (ad !== 'kese') return g;
  const larva = tipler[gorevi('larva')];
  const beklenen = organikTanimi(ad).larva! * organik.kalabalik.keseBeklenen;
  return { can: tipler.yuva.can + larva.can * beklenen, saldiri: larva.saldiri * larva.hiz * beklenen };
}
const topla = (gucler: readonly Guc[]): Guc => gucler.reduce((t, g) => ({ can: t.can + g.can, saldiri: t.saldiri + g.saldiri }), { can: 0, saldiri: 0 });

/** 2. galakside: dalga, 1. galaksideki eşi kadar, son dalga da onun bossu kadar güçlüdür. */
function organikOlcegi(n: number, dalga: number): Guc {
  const b = bolumBul(n);
  const simdi = topla(organikDalgalari(n)[dalga]!.map(organikGucu));
  const eski = veri.dalgalar[b.bolum - 1]![dalga];
  const tur = sonDalgaTuru(b);
  const boss = tur === 'boss' ? { ...tipler.boss, ...bosslar.zorluklar[b.zorluk - 1]! } : tipler[tur];
  const once = eski !== undefined ? dalgaGucu(oku(eski)) : { can: boss.can, saldiri: boss.saldiri * boss.hiz * organik.kalabalik.saldiri[tur] };
  return { can: once.can / simdi.can, saldiri: simdi.saldiri > 0 ? once.saldiri / simdi.saldiri : 1 };
}

/** Yeni düşmanlar dalgayı güçlendirmesin: dalgadaki herkesin canı ve saldırısı bununla çarpılır. */
export function dalgaOlcegi(n: number, dalga: number): Guc {
  if (gezegenSavasiMi(bolumBul(n))) return { can: 1, saldiri: 1 };
  if (bolumBul(n).yer) return organikOlcegi(n, dalga);
  const eski = veri.dalgalar[bolumBul(n).bolum - 1]![dalga];
  if (eski === undefined) return { can: 1, saldiri: 1 }; // Boss dalgası
  const [once, simdi] = [dalgaGucu(oku(eski)), dalgaGucu(oku(dalgaMetinleri(n)[dalga]!))];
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
