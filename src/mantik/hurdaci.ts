import veri from '../veri/hurdaci.json';
import { bolumBul } from './bolum';
import { kartAdi, KARTLAR, kartMi, MATERYALLER, type Kart, type Materyal } from './ekonomi';
import ekonomi from '../veri/ekonomi.json';
import { agirlikliSec, esyaYap, YUVALAR, type Esya, type SinifSilahi, type Yuva } from './esya';
import { bolumSeviyesi, SEVIYELER } from './esyaSeviyesi';
import type { Rastgele } from './rastgele';
import { saatlikFiyat } from './uretim';

/** Hurdacı Marketi (`dokuman/TASARIM.md` 23): haftalık tezgâh, fiyatlar ve materyal satışı. */
export type HurdaUrunu = keyof typeof veri.materyal;
export const HURDA_URUNLERI = Object.keys(veri.materyal) as HurdaUrunu[];
export const ESYA_ADEDI = veri.esya.yerler.length;

export interface Tezgah {
  hafta: number;
  /** Hafta başındaki en yüksek gemi seviyesi. Fiyatlar bütün hafta buna göredir. */
  sv: number;
  kart: Kart;
  /** Haftanın fırsatı: önce eşyalar, sonra materyaller sayılır. */
  firsat: number;
  esyalar: { esya: Esya; alindi: boolean }[];
  alinan: Record<HurdaUrunu, number>;
}
export interface HurdaciKaydi {
  tezgah: Tezgah | null;
  /** Oyuncu bu haftanın tezgâhını gördü. */
  goruldu: boolean;
  /** Son satışın günü ve o günün satışları. */
  gun: number;
  satilan: { ad: Materyal; adet: number }[];
}
export const yeniHurdaci = (): HurdaciKaydi => ({ tezgah: null, goruldu: false, gun: 0, satilan: [] });

const SAAT = 3_600_000;
const GUN = 24 * SAAT;
const KAYMA = (veri.zaman.saat - veri.zaman.utcFarki) * SAAT;
/** 1 Ocak 1970 perşembeydi, ilk pazartesi dört gün sonraydı. */
const PAZARTESI = 4 * GUN + KAYMA;
export const hurdaciHaftasi = (an: number) => Math.floor((an - PAZARTESI) / (7 * GUN));
export const hurdaciGunu = (an: number) => Math.floor((an - KAYMA) / GUN);
export const gunSonu = (gun: number) => (gun + 1) * GUN + KAYMA;
export const haftaSonu = (hafta: number) => (hafta + 1) * 7 * GUN + PAZARTESI;

export interface Musteri {
  enYuksek: number;
  /** En yüksek seviyeli gemisinin seviyesi ve silahları. */
  sv: number;
  silahlar: SinifSilahi;
}

const karistir = <T>(liste: readonly T[], rastgele: Rastgele): T[] => {
  const sonuc = [...liste];
  for (let i = sonuc.length - 1; i > 0; i--) {
    const j = Math.floor(rastgele() * (i + 1));
    [sonuc[i], sonuc[j]] = [sonuc[j]!, sonuc[i]!];
  }
  return sonuc;
};

/** Haftanın tezgâhı. `onceki`: geçen haftanın fırsatı, üst üste gelmez. */
export function tezgahKur(hafta: number, m: Musteri, rastgele: Rastgele, onceki: number | null = null): Tezgah {
  const enCok = Math.min(bolumSeviyesi(m.enYuksek), m.sv);
  const seviye = SEVIYELER.filter((s) => s <= enCok).at(-1) ?? SEVIYELER[0]!;
  let silahVar = false;
  const parcalar = karistir(YUVALAR, rastgele).filter((y: Yuva) => {
    if (!y.endsWith('Silah')) return true;
    const ilk = !silahVar;
    silahVar = true;
    return ilk;
  });
  const kartlar = ekonomi.kartAgirligi[Math.min(bolumBul(m.enYuksek).zorluk, ekonomi.kartAgirligi.length) - 1]!.slice(0, veri.kart.satilan);
  const firsatlar = Array.from({ length: ESYA_ADEDI + HURDA_URUNLERI.length }, (_, i) => i).filter((i) => i !== onceki);
  return {
    hafta, sv: m.sv,
    kart: KARTLAR[agirlikliSec(kartlar, rastgele)]!,
    firsat: firsatlar[Math.floor(rastgele() * firsatlar.length)]!,
    esyalar: veri.esya.yerler.map((agirlik, i) => ({
      esya: { ...esyaYap(`h${hafta}-${i}-${Math.floor(rastgele() * 1e9).toString(36)}`, parcalar[i]!, seviye, agirlikliSec(agirlik, rastgele), m.silahlar, rastgele), bagli: true as const },
      alindi: false,
    })),
    alinan: { disli: 0, kristalMavi: 0, kristalMor: 0, kart: 0, yasamOzu: 0 },
  };
}

const urunSaati = (urun: HurdaUrunu, kart: Kart) => (urun === 'kart' ? veri.kart.saat[KARTLAR.indexOf(kart)]! : veri.materyal[urun].saat);
const indirimli = (t: Tezgah, sira: number) => (t.firsat === sira ? 1 - veri.firsat : 1);
export const esyaFiyati = (t: Tezgah, i: number) => saatlikFiyat(veri.esya.saat[t.esyalar[i]!.esya.nadirlik]! * indirimli(t, i), t.sv);
export const urunFiyati = (t: Tezgah, urun: HurdaUrunu) => saatlikFiyat(urunSaati(urun, t.kart) * indirimli(t, ESYA_ADEDI + HURDA_URUNLERI.indexOf(urun)), t.sv);
export const kalanStok = (t: Tezgah, urun: HurdaUrunu) => veri.materyal[urun].stok - t.alinan[urun];
export const tezgahBitti = (t: Tezgah) => t.esyalar.every((e) => e.alindi) && HURDA_URUNLERI.every((u) => kalanStok(t, u) === 0);

/** Hurdacının aldıkları. Yaşam Özü, eşya ve sandık satılmaz. */
export const SATILABILIR: readonly Materyal[] = MATERYALLER;
const satisUrunu = (ad: Materyal): HurdaUrunu => (kartMi(ad) ? 'kart' : (ad as HurdaUrunu));
/** Bir satışta konabilen en çok adet. */
export const yuvaAdedi = (ad: Materyal) => veri.materyal[satisUrunu(ad)].adet;
export const satisHakki = (pazar: boolean) => (pazar ? veri.satis.dlcHak : veri.satis.hak);
export const satisVergisi = (pazar: boolean) => (pazar ? veri.satis.dlcVergi : veri.satis.vergi);

/** `sv`: haftanın seviyesi ile şimdiki en yüksek gemi seviyesinden düşük olanı. */
export function satisTutari(ad: Materyal, adet: number, sv: number, pazar: boolean): { tutar: number; vergi: number; alacak: number } {
  const urun = satisUrunu(ad);
  const paket = saatlikFiyat(urunSaati(urun, kartMi(ad) ? ad : kartAdi(1)), sv);
  const asagi = (x: number) => Math.floor(x + 1e-6); // 0,95 gibi oranlar tam sayıyı bir eksik bırakmasın
  const tutar = asagi((paket * veri.satis.oran * adet) / veri.materyal[urun].adet);
  const alacak = asagi(tutar * (1 - satisVergisi(pazar)));
  return { tutar, vergi: tutar - alacak, alacak };
}

/** Alınacak ürün. `hafta` ve `kalan` oyuncunun ekranda gördüğüdür: tezgâh yenilendiyse ya da ilk basış işlendiyse alım olmaz. */
export type Alim = { hafta: number; esya: number } | { hafta: number; urun: HurdaUrunu; kalan: number };

/** Satılacak materyal. `sira` oyuncunun gördüğü satış sayısıdır: ilk basış işlendiyse ikincisi satmaz. */
export interface Satis { hafta: number; sira: number; ad: Materyal; adet: number }

/** Pencerenin gördüğü market. */
export interface HurdaciGoruntusu {
  tezgah: Tezgah;
  /** Tezgâhın yenilenmesine kalan dakika, sunucunun saati bilinmiyorsa null. */
  kalanDk: number | null;
  satilan: HurdaciKaydi['satilan'];
  pazar: boolean;
  satisSv: number;
  /** Satış hakkının yenilenmesine kalan dakika. */
  satisDk: number | null;
}

/** Diskteki kaydı denetler. `esya`: kayıt okumanın kendi eşya denetimi. */
export function hurdaciCoz(ham: unknown, esya: (e: unknown) => Esya): HurdaciKaydi {
  const k = (ham ?? {}) as Partial<HurdaciKaydi>;
  const adet = (x: unknown, enCok = Number.MAX_SAFE_INTEGER) => (Number.isInteger(x) && (x as number) > 0 ? Math.min(x as number, enCok) : 0);
  const t = k.tezgah;
  const saglam = t && Number.isInteger(t.hafta) && adet(t.sv) > 0 && KARTLAR.includes(t.kart) && Number.isInteger(t.firsat) && Array.isArray(t.esyalar) && t.esyalar.length === ESYA_ADEDI;
  return {
    tezgah: saglam ? {
      hafta: t.hafta, sv: t.sv, kart: t.kart, firsat: t.firsat,
      esyalar: t.esyalar.map((e) => ({ esya: esya(e.esya), alindi: e.alindi === true })),
      alinan: Object.fromEntries(HURDA_URUNLERI.map((u) => [u, adet(t.alinan?.[u], veri.materyal[u].stok)])) as Tezgah['alinan'],
    } : null,
    goruldu: k.goruldu === true,
    gun: adet(k.gun),
    satilan: (Array.isArray(k.satilan) ? k.satilan : []).filter((s) => MATERYALLER.includes(s?.ad) && adet(s.adet) > 0).map(({ ad, adet: n }) => ({ ad, adet: n })),
  };
}
