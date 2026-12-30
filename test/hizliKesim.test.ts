import { describe, expect, it } from 'vitest';
import { hizliKesim } from '../src/mantik/dalga';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import veri from '../src/veri/savas.json';
import siniflar from '../src/veri/siniflar.json';

const { kat, tam, bitis, can, enAzVurus } = veri.hizliKesim;

describe('ilk bölümlerde hızlı kesim', () => {
  it('parça hiçbir zaman en az vuruşun altına inmez', () => {
    for (let vurus = 0.5; vurus < 30; vurus += 0.1) {
      const p = hizliKesim(0, 'suru', vurus);
      expect(p.parca).toBeLessThanOrEqual(kat);
      if (p.parca > 1) expect((vurus * p.can) / p.parca).toBeGreaterThanOrEqual(enAzVurus);
    }
  });
  it('yavaş yavaş biter, bosslar bölünmez', () => {
    expect(hizliKesim(tam, 'agir', 50)).toEqual({ parca: kat, can });
    expect(hizliKesim(bitis, 'agir', 50)).toEqual({ parca: 1, can: 1 });
    for (const tip of ['boss', 'miniboss', 'ortaboss', 'yuva', 'kalkanci'] as const) expect(hizliKesim(0, tip, 50)).toEqual({ parca: 1, can: 1 });
  });
  it('başlangıç gemisi küçük düşmanı 2-4 vuruşta keser, ödül toplamı değişmez', () => {
    for (const { temel } of [siniflar.avci, siniflar.muhafiz, siniflar.bombaci]) {
      const s = new Savas(0, { ...temel, can: 1e9 }, rastgeleKur(1), );
      const adet = s.dusmanlar.length;
      for (const d of s.dusmanlar) {
        expect(Math.ceil(d.can / temel.saldiri)).toBeGreaterThanOrEqual(2);
        expect(Math.ceil(d.can / temel.saldiri)).toBeLessThanOrEqual(4);
      }
      let pay = 0;
      for (let t = 0; t < 200 && s.dalga === 0; t += 0.05) for (const o of s.ilerle(0.05)) if (o.tur === 'olum' && o.hedef > 0) pay += o.pay ?? 1;
      expect(pay).toBeCloseTo(adet);
    }
  });
});
