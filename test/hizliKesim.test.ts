import { describe, expect, it } from 'vitest';
import { parcaSayisi } from '../src/mantik/dalga';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import veri from '../src/veri/savas.json';
import siniflar from '../src/veri/siniflar.json';

const guclu = { ...siniflar.avci.temel, can: 1e9, saldiri: 1e9 };
const { kat, tam, bitis, odul } = veri.hizliKesim;

describe('ilk bölümlerde hızlı kesim', () => {
  it('bölünme yavaş yavaş biter, bosslar bölünmez', () => {
    for (const n of [0, tam]) expect(parcaSayisi(n, 0, 0, 'suru')).toBe(kat);
    for (const n of [bitis, 60, 149]) for (let i = 0; i < 4; i++) expect(parcaSayisi(n, i, i, 'suru')).toBe(1);
    for (const tip of ['boss', 'miniboss', 'ortaboss', 'yuva', 'kalkanci'] as const) expect(parcaSayisi(0, 0, 0, tip)).toBe(1);
  });
  it('ölenin yerine yedeği gelir, dalga hepsi ölünce biter, ödül toplamı aynı oranda kalır', () => {
    const s = new Savas(0, guclu, rastgeleKur(1));
    const ilk = s.dusmanlar.map((d) => ({ yuva: d.yuva, pay: d.pay, yedek: d.yedek }));
    expect(ilk.every((d) => d.yedek === kat - 1 && d.pay === 1 / kat)).toBe(true);
    let [olen, pay] = [0, 0];
    for (let t = 0; t < 120 && s.dalga === 0; t += 0.05) {
      for (const o of s.ilerle(0.05)) if (o.tur === 'olum' && o.hedef > 0) {
        olen++;
        pay += o.pay ?? 1;
      }
      if (s.dalga === 0) for (const d of s.dusmanlar) expect(ilk.some((i) => i.yuva === d.yuva)).toBe(true);
    }
    expect(olen).toBe(ilk.length * kat);
    expect(pay).toBeCloseTo(ilk.length * odul);
  });
});
