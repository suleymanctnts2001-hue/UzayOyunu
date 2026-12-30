import ekonomi from '../veri/ekonomi.json';
import veri from '../veri/esyalar.json';
import { BOLUM_SAYISI } from './bolum';
import { sandiginSeviyesi } from './dunyaEtkinligi';
import { DESTEKLER, type DestekSeviyeleri } from './destek';
import { seviyeEsigi } from './ekonomi';
import type { Esya, SandikTuru } from './esya';
import { seviyeKati } from './esyaSeviyesi';
import type { HayatBonusu } from './hayat';
import type { OyunDurumu, Sinif } from './kayit';
import siniflar from '../veri/siniflar.json';

/** Terfi sistemi şimdilik kapalı (`ekonomi.json`): düğmesi, tablosu ve yazıları görünmez, kazanılmış rütbeler kalır. */
export const terfiVar = (): boolean => ekonomi.terfiAcik;
/** Zor'daki Boşluk Efendisi bu turda yenildiyse reset açıktır. */
export const resetAcik = (d: Pick<OyunDurumu, 'yenilenBosslar'>) => terfiVar() && d.yenilenBosslar.includes(BOLUM_SAYISI - 1);

/** Parçalamanın altınından düşüktür ve hayat ağacıyla artmaz: pazardan eşya toplayıp bozdurmak kârlı olmasın. */
const deger = (nadirlik: number, seviye: number) => Math.round(veri.parcala.altin[nadirlik]! * seviyeKati(seviye) * veri.resetAltinOrani);
export const esyaAltini = (e: Pick<Esya, 'nadirlik' | 'seviye'>) => deger(e.nadirlik, e.seviye);
/** Açılmamış sandık, içinden çıkabileceklerin ortalamasına çevrilir. */
export const sandikAltini = (tur: SandikTuru, seviye: number) =>
  Math.round(veri.sandiklar[tur].oranlar.reduce((t, oran, nadirlik) => t + oran * deger(nadirlik, seviye), 0));

const topla = <T>(liste: readonly T[], f: (x: T) => number) => liste.reduce((t, x) => t + f(x), 0);
export const kusanilanlar = (d: OyunDurumu): Esya[] => Object.values(d.kusanilan).flatMap((k) => Object.values(k));

/** Reset ekranında gösterilen döküm. */
export interface ResetBilgisi {
  acik: boolean;
  /** Şimdiye kadar yapılan reset. */
  sayi: number;
  canta: { adet: number; altin: number };
  kusanilan: { adet: number; altin: number };
  sandik: { adet: number; altin: number };
  altin: number;
  oz: number;
  baslangicSeviyesi: number;
  destekSeviyesi: number;
  /** Terfide altına dönecek Epik ve üstü eşyalar, en değerlisi başta. Zincirliler ve Özel Depo'dakiler güvendedir. */
  degerli: Esya[];
}

export const baslangicSeviyesi = (b: HayatBonusu) => Math.max(1, b.baslangicSeviyesi);
export const baslangicDestegi = (b: HayatBonusu) => Math.max(1, b.destekBaslangic);
/** Seviye atlayarak başlanan sınıflar, atlanan seviyelerin özünü kaybetmez. Yalnızca bu turda oynananlar sayılır. */
const atlananOz = (d: OyunDurumu, b: HayatBonusu) =>
  Object.values(d.tecrube).filter((t) => t > 0 && t !== seviyeEsigi(baslangicSeviyesi(b))).length * (baslangicSeviyesi(b) - 1) * ekonomi.seviyeOzu;

export function resetBilgisi(d: OyunDurumu, b: HayatBonusu): ResetBilgisi {
  const takili = kusanilanlar(d);
  const cantadaki = d.canta.filter((e) => !e.zincir);
  const canta = { adet: cantadaki.length, altin: topla(cantadaki, esyaAltini) };
  const kusanilan = { adet: takili.length, altin: topla(takili, esyaAltini) };
  const { normal, boss } = d.sandiklar;
  const sandik = {
    adet: normal.length + boss.length,
    altin: topla(normal, (s) => sandikAltini('normal', sandiginSeviyesi(s))) + topla(boss, (s) => sandikAltini('boss', sandiginSeviyesi(s))),
  };
  return {
    acik: resetAcik(d), sayi: d.reset, canta, kusanilan, sandik, altin: canta.altin + kusanilan.altin + sandik.altin,
    oz: ekonomi.resetOzu + atlananOz(d, b), baslangicSeviyesi: baslangicSeviyesi(b), destekSeviyesi: baslangicDestegi(b),
    degerli: [...takili, ...cantadaki].filter((e) => e.nadirlik >= veri.satisEnAzNadirlik).sort((a, b) => b.nadirlik - a.nadirlik || b.seviye - a.seviye),
  };
}

/**
 * Yeni tura başlatır. Eşyalar ve sandıklar daha önce altına çevrilmiş olmalıdır (`Depo.hepsiniBozdur`).
 * Hayat ağacı, öz, altın, Özel Depo, zincirli eşya, sınıf ve destek seçimi ile sayaçlar kalır.
 */
export function yeniTur(d: OyunDurumu, b: HayatBonusu): void {
  d.yasamOzu += ekonomi.resetOzu + atlananOz(d, b);
  d.reset++;
  const seviye = baslangicSeviyesi(b);
  d.tecrube = seviye > 1 ? Object.fromEntries((Object.keys(siniflar) as Sinif[]).map((s) => [s, seviyeEsigi(seviye)])) : {};
  d.yetenek = {};
  d.destekSeviye = Object.fromEntries(DESTEKLER.map((x) => [x, baslangicDestegi(b)])) as DestekSeviyeleri;
  d.materyal = {};
  d.canta = d.canta.filter((e) => e.zincir); // Steam'dekiler kalır
  d.kusanilan = {};
  d.sandiklar = { normal: [], boss: [] };
  d.n = d.enYuksek = 0;
  d.galaksi2 = {};
  d.sinifBolumu = {};
  d.yenilenBosslar = [];
  d.kararli = null;
  d.kal = false;
  d.yeniEsya = 0;
}
