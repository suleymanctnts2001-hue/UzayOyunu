import type { Anahtar } from '../dil';
import { destekSecimiCoz, type DestekSecimi } from './destek';
import type { Materyaller } from './ekonomi';
import { YUVALAR, type Esya, type Kusanilan, type SandikTuru, type Yuva } from './esya';
import type { Ozellikler } from './formuller';
import type { OyunDurumu } from './kayit';
import type { Oyun } from './oyun';

/** Envanter penceresinin oyundan isteyebileceği her şey. */
export type Komut =
  | { tur: 'sandikAc'; sandik: SandikTuru }
  | { tur: 'kusan'; id: string }
  | { tur: 'cikar'; yuva: Yuva }
  | { tur: 'parcala'; id: string }
  | { tur: 'otomatikAcma'; acik: boolean }
  | { tur: 'duzenKaydet'; destekler: DestekSecimi };

export type KomutSonucu =
  | { tamam: true; esya?: Esya; altin?: number; materyal?: Materyaller }
  | { tamam: false; hata: Anahtar };

/** Envanter penceresinin gösterdiği durum. */
export interface EnvanterGoruntusu {
  sinif: OyunDurumu['sinif'];
  seviye: number;
  ozellikler: Ozellikler;
  altin: number;
  canta: Esya[];
  kusanilan: Kusanilan;
  materyal: Materyaller;
  sandiklar: Record<SandikTuru, number>;
  otomatikAcma: boolean;
  destekler: DestekSecimi;
}

export function envanterGoruntusu(oyun: Oyun): EnvanterGoruntusu {
  const { durum } = oyun;
  return {
    sinif: durum.sinif,
    seviye: oyun.seviye,
    ozellikler: oyun.ozellikler,
    altin: durum.altin,
    canta: durum.canta,
    kusanilan: durum.kusanilan[durum.sinif] ?? {},
    materyal: durum.materyal,
    sandiklar: { normal: durum.sandiklar.normal.length, boss: durum.sandiklar.boss.length },
    otomatikAcma: durum.otomatikAcma,
    destekler: durum.destekler,
  };
}

/** Pencereden gelen veri denetlenmeden kullanılmaz. */
export async function komutUygula(oyun: Oyun, k: Komut): Promise<KomutSonucu> {
  const { depo, durum } = oyun;
  const gecersiz: KomutSonucu = { tamam: false, hata: 'hata.islemOlmadi' };
  switch (k?.tur) {
    case 'sandikAc':
      return k.sandik === 'normal' || k.sandik === 'boss' ? depo.sandikAc(k.sandik) : gecersiz;
    case 'parcala':
      return depo.parcala(String(k.id));
    case 'kusan':
    case 'cikar': {
      if (k.tur === 'cikar' && !YUVALAR.includes(k.yuva)) return gecersiz;
      const sonuc = k.tur === 'kusan' ? depo.kusan(String(k.id)) : depo.cikar(k.yuva);
      if (sonuc.tamam) oyun.gucuYenile();
      return sonuc;
    }
    case 'otomatikAcma':
      durum.otomatikAcma = k.acik === true;
      return { tamam: true };
    case 'duzenKaydet': {
      const secim = destekSecimiCoz(k.destekler);
      const ayni = secim.every((d) => durum.destekler.includes(d));
      if (!ayni) oyun.destekSec(secim);
      return { tamam: true };
    }
    default:
      return gecersiz;
  }
}
