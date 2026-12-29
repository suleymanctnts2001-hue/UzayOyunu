import type { Anahtar } from '../dil';

/** Yüklemenin adımları ve toplamdaki payları (`dokuman/ACILIS.md`). */
const PAYLAR = { ayar: 0.05, kayit: 0.1, oyun: 0.1, kapali: 0.05, sayfa: 0.1, gorsel: 0.6 };
export type YuklemeAdimi = keyof typeof PAYLAR;

/** Gerçek yükleme yüzdesi, geri gitmez. */
export class Yukleme {
  private readonly oranlar: Partial<Record<YuklemeAdimi, number>> = {};
  private enYuksek = 0;
  bitir(adim: YuklemeAdimi, oran = 1): void {
    this.oranlar[adim] = Math.min(1, Math.max(this.oranlar[adim] ?? 0, oran));
    const toplam = Object.entries(this.oranlar).reduce((a, [ad, x]) => a + PAYLAR[ad as YuklemeAdimi] * x, 0);
    this.enYuksek = Math.max(this.enYuksek, Math.min(1, toplam));
  }
  get oran(): number {
    return this.enYuksek;
  }
}

/** Ana sürecin açılış ekranına bildirdiği durum. */
export interface YuklemeDurumu {
  oran: number;
  bitti: boolean;
  /** Yeni sürüm iniyorsa inen oran. O sırada oyun yüklenmez, bar bunu gösterir. */
  indirme: number | null;
  /** Yeni sürüm kuruluyor, `indirme` kurulumun oranıdır. */
  kurulum: boolean;
  /** Teknik hata metni. */
  hata: string | null;
}
export interface AcilisSureleri {
  /** Barın dolmaya başladığı ve en erken dolduğu an. */
  dolum: readonly [number, number];
  /** Dolduktan sonra patlamaya kadar bekleme. */
  bekleme: number;
  /** Yükleme hızlı bitse de patlama bundan önce başlamaz. */
  enErken: number;
  patlama: number;
  kapanma: number;
}
/** Basarak geçince kararma süresi. */
const HIZLI_KAPANMA = 0.15;

/** Açılış ekranının zaman akışı. Çizimden bağımsızdır, süreler saniyedir. */
export class AcilisAkisi {
  /** Barda görünen oran. */
  dolum = 0;
  patlamaAni: number | null = null;
  kapanmaAni: number | null = null;
  private dolduAni: number | null = null;
  private gecildi = false;
  private son = 0;

  constructor(private readonly s: AcilisSureleri) {}

  /** Basınca ya da Esc: yükleme bittiyse hemen, bitmediyse biter bitmez kapanır. */
  gec(): void {
    this.gecildi = true;
  }

  guncelle(t: number, d: YuklemeDurumu): void {
    const dt = Math.max(0, Math.min(0.1, t - this.son));
    this.son = t;
    if (d.hata !== null || d.indirme !== null || this.kapanmaAni !== null) return;
    if (this.gecildi && d.bitti) {
      this.kapanmaAni = t;
      return;
    }
    const [bas, son] = this.s.dolum;
    const hedef = Math.min(d.bitti ? 1 : Math.min(d.oran, 0.99), Math.max(0, (t - bas) / (son - bas)));
    if (hedef > this.dolum) this.dolum = Math.min(hedef, this.dolum + (hedef - this.dolum) * Math.min(1, dt * 12) + dt * 0.03);
    if (this.dolum >= 1) this.dolduAni ??= t;
    if (this.dolduAni !== null && this.patlamaAni === null && t >= Math.max(this.s.enErken, this.dolduAni + this.s.bekleme)) this.patlamaAni = t;
    if (this.patlamaAni !== null && t >= this.patlamaAni + this.s.patlama) this.kapanmaAni = t;
  }

  /** 0 açık, 1 kapandı. */
  kararma(t: number): number {
    if (this.kapanmaAni === null) return 0;
    return Math.min(1, (t - this.kapanmaAni) / (this.gecildi ? HIZLI_KAPANMA : this.s.kapanma));
  }
}

const YAZILAR = [[0.93, 'acilis.hazir'], [0.62, 'acilis.kusak'], [0.3, 'acilis.filo'], [0, 'acilis.motor']] as const satisfies readonly (readonly [number, Anahtar])[];
export const acilisYazisi = (oran: number): Anahtar => YAZILAR.find(([alt]) => oran >= alt)![1];
