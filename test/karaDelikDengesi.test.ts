import { describe, expect, it } from 'vitest';
import { esBolum, yaratikGucu } from '../src/mantik/karaDelikSavasi';

describe('Kara Delik zorluğu', () => {
  it('36. dalgaya kadar dalga başına 4 bölüm, sonrasında 2,5 bölüm artar', () => {
    expect([1, 2, 36, 37, 60].map(esBolum)).toEqual([4, 8, 144, 146.5, 204]);
  });
  it('her dalga bir öncekinden zordur', () => {
    for (const tur of ['kurtcuk', 'ari', 'binici'] as const) for (let d = 2; d <= 60; d++) {
      const [once, simdi] = [yaratikGucu(tur, d - 1), yaratikGucu(tur, d)];
      expect(simdi.can).toBeGreaterThan(once.can);
      expect(simdi.saldiri).toBeGreaterThan(once.saldiri);
    }
  });
});
