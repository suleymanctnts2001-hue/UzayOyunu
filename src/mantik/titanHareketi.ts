import veri from '../veri/yildizYiyen.json';

const B = veri.bekleme;
const TAU = Math.PI * 2;
export const yumusak = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Titanın bekleme duruşu. Uzunluklar iskelet pikseli, `yukselme` video pikseli, açılar derecedir. */
export interface TitanDurusu {
  yukselme: number;
  basAci: number;
  /** -1 ile 1 arası: yüz öne, saç geriye kayar. */
  basDonus: number;
  /** 0 en sönük, 1 en parlak. */
  yildiz: number;
  arkaKolAci: number;
  arkaKolY: number;
}

/** Her hareket aynı sürede döner ama birbirinin ardından gelir, gövde tek parça sallanmaz. */
export function titanDurusu(t: number, azalt = false): TitanDurusu {
  const kat = azalt ? 0.3 : 1;
  const s = (gecikme: number) => Math.sin((TAU * (t - gecikme)) / B.periyot);
  return {
    yukselme: s(0) * B.suzulme * kat,
    basAci: s(0.7) * B.bas.aci * kat,
    basDonus: s(0.9) * kat,
    yildiz: 0.5 + 0.5 * s(1.6),
    arkaKolAci: s(0.5) * B.arkaKol.aci * kat,
    arkaKolY: s(0.25) * B.arkaKol.y * kat,
  };
}

/** Dumanın dalgası. `derinlik` 0 üst kenar (sabit), 1 alt uç. Dalga yukarıdan aşağı akar. */
export function dumanKaymasi(t: number, derinlik: number, azalt = false): { x: number; y: number } {
  const g = derinlik ** 1.5 * (azalt ? 0.3 : 1);
  const a = (kac: number, faz: number) => Math.sin(TAU * ((t * kac) / 18 - derinlik * faz));
  const { x, y } = B.duman;
  return { x: g * (x[0]! * a(4, 0.6) + x[1]! * a(7, 1.1)), y: g * (y[0]! * a(4, 0.4) + y[1]! * a(8, 0.9)) };
}

/** Ön kolun ara ara inip kalkması, 6-10 saniyede bir. */
export class KolInisi {
  private bas = -Infinity;
  private derinlik = 1;
  private sonraki: number | null = null;

  constructor(private readonly rastgele: () => number = Math.random) {}

  /** 0 kalkık, 1 inmiş. `serbest` değilse (saldırı başlıyor) yeni iniş başlamaz. */
  al(t: number, serbest = true): number {
    const { inis } = B;
    this.sonraki ??= t + this.ara() / 2;
    if (t >= this.sonraki && serbest) {
      this.bas = t;
      this.derinlik = this.rastgele() < inis.yarimSansi ? 0.5 : 1;
      this.sonraki = t + this.ara();
    }
    const g = t - this.bas;
    const acik = g < inis.in + inis.bekle ? yumusak(g / inis.in) : 1 - yumusak((g - inis.in - inis.bekle) / inis.kalk);
    return acik * this.derinlik;
  }

  private ara(): number {
    const [az, cok] = B.inis.arasi as [number, number];
    return az + (cok - az) * this.rastgele();
  }
}

/** Titanın çevresindeki halkanın bir noktası, video pikseli. `on`: titanın önündeki yarı. `yakinlik` 0 uzak, 1 yakın. */
export function halkaNoktasi(aci: number, genisleme = 1): { x: number; y: number; on: boolean; yakinlik: number } {
  const { merkez, rx, ry, egim } = B.taslar;
  const e = (egim * Math.PI) / 180;
  const [x, y] = [Math.cos(aci) * rx * genisleme, Math.sin(aci) * ry * genisleme];
  return {
    x: merkez[0]! + x * Math.cos(e) - y * Math.sin(e),
    y: merkez[1]! + x * Math.sin(e) + y * Math.cos(e),
    on: y > 0,
    yakinlik: (Math.sin(aci) + 1) / 2,
  };
}

const TAS_SAYISI = 9;
const TASLAR = Array.from({ length: TAS_SAYISI }, (_, i) => ({ faz: (i + 0.35 * Math.sin(i * 5.3)) / TAS_SAYISI, genis: 1 + 0.07 * Math.sin(i * 2.7) }));

/** 12 saniyede bir tur atan taşlar. */
export function taslar(t: number, azalt = false): (ReturnType<typeof halkaNoktasi> & { no: number; donus: number })[] {
  const tur = azalt ? 0 : t / B.taslar.tur;
  return TASLAR.map(({ faz, genis }, no) => ({ no, donus: azalt ? no : tur * TAU * (no % 2 ? 1 : -1) + no, ...halkaNoktasi(-TAU * (tur + faz), genis) }));
}
