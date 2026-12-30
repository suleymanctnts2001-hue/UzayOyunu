import veri from '../veri/yildizYiyen.json';

const SAAT = 3_600_000;
const GUN = 24 * SAAT;
const { zaman } = veri;

/** Etkinlik haftasının günü, 0 pazartesi. Gün 09.00'da (Türkiye) değişir. `an`, sunucu saatidir. */
export function etkinlikGunu(an: number): number {
  const gun = Math.floor((an + (zaman.utcFarki - zaman.baslangicSaati) * SAAT) / GUN);
  return (((gun + 3) % 7) + 7) % 7; // 1 Ocak 1970 perşembeydi
}

/** Gezegenin o gün ne kadarı yenmiş, 1-4. */
export const gezegenAsamasi = (an: number): number => veri.gezegenAsamalari[etkinlikGunu(an)]!;

/** Şeritteki etkinlik sahnesi. Oranlar 0-1. */
export interface EtkinlikGoruntusu {
  asama: number;
  can: number;
  sure: number;
  /** Süren saldırı, yalnızca sahne açıkken yok. */
  saldiri?: { hasar: number; kalan: number };
}
