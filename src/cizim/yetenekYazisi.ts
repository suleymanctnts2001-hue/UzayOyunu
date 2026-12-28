import { yuzdeYaz, type Anahtar, type Cevir, type Dil } from '../dil';
import type { Sinif } from '../mantik/kayit';
import { agac, aktifDegerleri, yetenekYeri, type Aktif, type Pasif, type Usta, type Yetenek } from '../mantik/yetenek';
import veri from '../veri/yetenekler.json';

/** Yüzde olarak değil, düz sayı olarak yazılan değerler. */
const DUZ_SAYI = new Set(['sure', 'adet', 'hizCarpani', 'savunmaCarpani', 'aralik', 'kat']);
const sayi = (x: number, dil: Dil) => x.toLocaleString(dil, { maximumFractionDigits: 1 });

/** Yeteneğin o seviyedeki değerleriyle açıklaması. */
export function yetenekAciklamasi(t: Cevir, dil: Dil, sinif: Sinif, id: Yetenek, seviye: number): string {
  const { tur } = yetenekYeri(agac(sinif), id)!;
  const degerler: Record<string, number> = tur === 'aktif' ? aktifDegerleri(id as Aktif, seviye).etki
    : tur === 'usta' ? veri.ustalar[id as Usta] : { deger: veri.pasifler[id as Pasif].deger * seviye };
  return t(`yetenek.${id}.aciklama` as Anahtar, Object.fromEntries(
    Object.entries(degerler).map(([ad, x]) => [ad, DUZ_SAYI.has(ad) ? sayi(x, dil) : yuzdeYaz(x, dil)])));
}

export const beklemeYazisi = (t: Cevir, dil: Dil, id: Aktif, seviye: number) =>
  t('yetenekEkrani.bekleme', { sn: sayi(aktifDegerleri(id, seviye).bekleme, dil) });
