import { describe, expect, it } from 'vitest';
import { donusBari, dronlar, tamirOrani } from '../src/mantik/tamir';

describe('destek tamiri', () => {
  it('renklenen kısım geçen süre / toplam süredir', () => {
    expect([tamirOrani(30, 30), tamirOrani(15, 30), tamirOrani(9, 18), tamirOrani(0, 30), tamirOrani(5, 0)]).toEqual([0, 0.5, 0.5, 1, 0]);
  });
  it('dronlar patlamadan sonra gelir, sınırı izler, gemi dönünce uzaklaşır', () => {
    expect(dronlar(5, 0.4, 0, null).every((d) => d.alfa === 0 && !d.isin)).toBe(true);
    const [ust, alt] = dronlar(5, 3, 20, null);
    expect(ust!.y).toBeLessThan(-30);
    expect(alt!.y).toBeGreaterThan(20);
    for (const d of [ust!, alt!]) expect(Math.abs(d.x - 20)).toBeLessThan(10);
    expect(dronlar(5, Infinity, 20, 1).every((d) => d.alfa === 0 && !d.isin)).toBe(true);
    expect(Array.from({ length: 100 }, (_, i) => dronlar(i / 10, 3, 0, null)).every((x) => x.some((d) => d.isin))).toBe(true);
  });
  it('dönen geminin barı boştan dolar', () => {
    expect(donusBari(0, 1)).toBe(0);
    expect(donusBari(0.7, 0.8)).toBe(0.8);
  });
});
