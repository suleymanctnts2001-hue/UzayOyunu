/** Vurulan destek gemisinin tamir görüntüsü (`dokuman/TAMIR.md`). Yalnızca görünüştür, süreyi savaş belirler. */
export const PATLAMA = 0.5;
export const DONUS = 0.7;
/** Dronların gelişi, patlamadan sonra. */
const GELIS = 0.6;
const AYRILIS = 0.9;

const sinir = (x: number) => Math.max(0, Math.min(1, x));
const yumusak = (x: number) => sinir(x) ** 2 * (3 - 2 * sinir(x));

/** Bitmiş tamir payı: geçen süre / toplam süre. */
export const tamirOrani = (kalan: number, toplam: number) => (toplam > 0 ? sinir(1 - kalan / toplam) : 0);

export interface Dron { x: number; y: number; alfa: number; isin: boolean }
/**
 * İki dronun geminin merkezine göre yeri (şerit birimi). `sinirX` renklenen kısmın sınırıdır, dronlar onu izler.
 * `donus`: gemi döndükten sonra geçen süre, tamir sürerken null.
 */
export function dronlar(an: number, gecen: number, sinirX: number, donus: number | null): Dron[] {
  const gelis = yumusak((gecen - PATLAMA) / GELIS);
  const gidis = donus === null ? 0 : sinir(donus / AYRILIS);
  return [-1, 1].map((yon) => {
    const faz = yon * 1.3;
    return {
      x: sinirX + yon * -3 + 6 * Math.sin(an * 0.9 + faz) - 70 * (1 - gelis) - 90 * gidis ** 2,
      y: (yon < 0 ? -36 : 25) + 1.6 * Math.sin(an * 2.6 + faz) + yon * 14 * (1 - gelis) - 40 * gidis ** 2,
      alfa: gelis * (1 - gidis),
      // Kaynak sırayla yanar, ikisi aynı anda sönmez
      isin: donus === null && gelis === 1 && (an * 0.8 + (yon < 0 ? 0 : 0.5)) % 1 < 0.7,
    };
  });
}

/** Dönen geminin can barı bu sürede dolarak gelir. */
export const donusBari = (gecen: number, oran: number) => oran * yumusak(gecen / (DONUS * 0.8));
