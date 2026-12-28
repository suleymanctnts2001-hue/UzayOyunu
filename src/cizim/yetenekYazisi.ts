import { yuzdeYaz, type Anahtar, type Cevir, type Dil } from '../dil';
import type { Sinif } from '../mantik/kayit';
import {
  agac, aktifDegerleri, pasifTuru, yetenekYeri, type Aktif, type Pasif, type Usta, type Yetenek,
} from '../mantik/yetenek';
import veri from '../veri/yetenekler.json';

/** Yüzde olarak değil, düz sayı olarak yazılan değerler. */
const DUZ_SAYI = new Set(['sure', 'bossSure', 'sersem', 'adet', 'hizCarpani', 'savunmaCarpani', 'aralik', 'kat', 'kesinKritik', 'hedefSayisi', 'zehirKat', 'enAz']);
const SANIYE = new Set(['sure', 'bossSure', 'sersem', 'bekleme']);
const KAT = new Set(['hizCarpani', 'savunmaCarpani']);
const sayi = (x: number, dil: Dil) => x.toLocaleString(dil, { maximumFractionDigits: 1 });

/** Pasifin "I" ve "II"si aynı adı taşır. */
export function yetenekAdi(t: Cevir, sinif: Sinif, id: Yetenek): string {
  if (yetenekYeri(agac(sinif), id)?.tur !== 'pasif') return t(`yetenek.${id}` as Anahtar);
  const { tur, sira } = pasifTuru(id as Pasif);
  return t(`yetenek.${tur}`) + ['', ' I', ' II'][sira];
}

/** Sınıfa özgü pasifler ortak ikonlardan birini kullanır. */
function pasifIkonu(id: Pasif): string {
  const { tur } = pasifTuru(id);
  return (veri.pasifler[tur] as { ikon?: string }).ikon ?? tur;
}
export function yetenekIkonu(sinif: Sinif, id: Yetenek): string {
  const { tur } = yetenekYeri(agac(sinif), id)!;
  return `yetenek_ikonlari/${tur === 'aktif' ? `${sinif}/${id}` : tur === 'usta' ? `usta/${id}` : `pasif/${pasifIkonu(id as Pasif)}`}.png`;
}

/** Yeteneğin o seviyedeki değerleriyle açıklaması. */
export function yetenekAciklamasi(t: Cevir, dil: Dil, sinif: Sinif, id: Yetenek, seviye: number): string {
  const { tur } = yetenekYeri(agac(sinif), id)!;
  const taban = tur === 'pasif' ? pasifTuru(id as Pasif).tur : id;
  const degerler: Record<string, number> = tur === 'aktif' ? aktifDegerleri(id as Aktif, seviye).etki
    : tur === 'usta' ? veri.ustalar[id as Usta] : { deger: pasifDegeri(id as Pasif, seviye) };
  return t(`yetenek.${taban}.aciklama` as Anahtar, Object.fromEntries(
    Object.entries(degerler).map(([ad, x]) => [ad, DUZ_SAYI.has(ad) ? sayi(x, dil) : yuzdeYaz(x, dil)])));
}
export const pasifDegeri = (id: Pasif, seviye: number) => veri.pasifler[pasifTuru(id).tur].deger * seviye;

/** Aktifin tek bir değerinin yazısı, örneğin "%540" ya da "3 sn". */
export const degerYazisi = (t: Cevir, dil: Dil, ad: string, x: number) =>
  SANIYE.has(ad) ? t('yetenekEkrani.sn', { n: sayi(x, dil) }) : KAT.has(ad) ? t('yetenekEkrani.kat', { n: sayi(x, dil) })
    : DUZ_SAYI.has(ad) ? sayi(x, dil) : yuzdeYaz(x, dil);

export const beklemeYazisi = (t: Cevir, dil: Dil, id: Aktif, seviye: number) =>
  t('yetenekEkrani.bekleme', { sn: sayi(aktifDegerleri(id, seviye).bekleme, dil) });
