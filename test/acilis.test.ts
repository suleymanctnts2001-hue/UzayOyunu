import { describe, expect, it } from 'vitest';
import { AcilisAkisi, acilisYazisi, Yukleme, type YuklemeDurumu } from '../src/mantik/acilis';

const SURELER = { dolum: [0.95, 3], bekleme: 0.2, enErken: 3.4, patlama: 0.65, kapanma: 0.4 } as const;
/** `oran(t)`: yükleme oranı, 1 olunca biter. Kapanışa kadar 60 kareyle yürütür. */
function oynat(oran: (t: number) => number, { gec, hata, son = 60 }: { gec?: number; hata?: (t: number) => string | null; son?: number } = {}) {
  const a = new AcilisAkisi(SURELER);
  const dolumlar: number[] = [];
  for (let t = 0; t < son; t += 1 / 60) {
    if (gec !== undefined && t >= gec) a.gec();
    const d: YuklemeDurumu = { oran: oran(t), bitti: oran(t) >= 1, indirme: null, kurulum: false, hata: hata?.(t) ?? null };
    a.guncelle(t, d);
    dolumlar.push(a.dolum);
    if (a.kararma(t) >= 1) return { a, t, dolumlar };
  }
  return { a, t: null, dolumlar };
}

describe('açılış ekranı', () => {
  it('hızlı yüklemede animasyon tamamlanır: patlama 3,4 sn, kapanış 4,45 sn', () => {
    const { a, t, dolumlar } = oynat(() => 1);
    expect(a.patlamaAni).toBeCloseTo(3.4, 1);
    expect(t).toBeCloseTo(4.45, 1);
    expect(dolumlar.every((x, i) => i === 0 || (x >= dolumlar[i - 1]! && x - dolumlar[i - 1]! < 0.05))).toBe(true); // Yumuşak, geri gitmez
  });
  it('yavaş yüklemede bar bekler, bitmeden %100 olmaz', () => {
    const { a, t, dolumlar } = oynat((x) => (x < 10 ? Math.min(0.4, x / 5) : 1));
    expect(dolumlar[60 * 9]).toBeCloseTo(0.4, 2);
    expect(a.patlamaAni).toBeGreaterThan(10.2);
    expect(t).toBeLessThan(12);
    expect(Math.max(...oynat(() => 0.999, { son: 20 }).dolumlar)).toBeLessThanOrEqual(0.99);
  });
  it('basınca yükleme bittiyse hemen, bitmediyse biter bitmez kapanır', () => {
    expect(oynat(() => 1, { gec: 1 }).t).toBeCloseTo(1.15, 1);
    expect(oynat((x) => (x < 5 ? 0.5 : 1), { gec: 1 }).t).toBeCloseTo(5.15, 1);
  });
  it('hatada kapanmaz, yeniden deneyince kaldığı yerden sürer', () => {
    const hata = (t: number) => (t > 2 && t < 6 ? 'bozuk' : null);
    expect(oynat(() => 1, { hata: (t) => (t > 2 ? 'bozuk' : null), gec: 3 }).t).toBeNull();
    const { t, dolumlar } = oynat((x) => (x < 7 ? 0.3 : 1), { hata });
    expect(t).toBeGreaterThan(7);
    expect(dolumlar.every((x, i) => i === 0 || x >= dolumlar[i - 1]!)).toBe(true);
  });
  it('yüzde gerçek adımlardan gelir ve geri gitmez', () => {
    const y = new Yukleme();
    y.bitir('ayar');
    y.bitir('kayit');
    expect(y.oran).toBeCloseTo(0.15);
    y.bitir('gorsel', 0.5);
    const once = y.oran;
    y.bitir('gorsel', 0.2);
    expect(y.oran).toBe(once);
    for (const ad of ['oyun', 'kapali', 'sayfa', 'gorsel'] as const) y.bitir(ad);
    expect(y.oran).toBeCloseTo(1);
  });
  it('yazılar %0, %30, %62 ve %93\'te değişir', () => {
    expect([0, 0.29, 0.3, 0.61, 0.62, 0.92, 0.93, 1].map(acilisYazisi)).toEqual(
      ['motor', 'motor', 'filo', 'filo', 'kusak', 'kusak', 'hazir', 'hazir'].map((x) => `acilis.${x}`));
  });
});
