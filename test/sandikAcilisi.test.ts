import { describe, expect, it } from 'vitest';
import { ACILMA, acilisKaresi, bitisAni, sahneSuresi, sonrakiKalite, yaziAni } from '../src/mantik/sandikAcilisi';

const kare = (s: number, ek: Partial<Parameters<typeof acilisKaresi>[1]> = {}) =>
  acilisKaresi(s, { tur: 'normal', nadirlik: 3, sarsinti: true, efektAzalt: false, ...ek });
const anlar = Array.from({ length: 180 }, (_, i) => i / 60);

describe('sandık açılışı', () => {
  it('kapak 0,85 ve 1,45 saniyede ayrılır, eşya sonra yükselir', () => {
    expect(ACILMA).toEqual({ normal: 0.85, boss: 1.45 });
    for (const tur of ['normal', 'boss'] as const) {
      expect(kare(ACILMA[tur] - 0.01, { tur })).toMatchObject({ esya: null, kivilcim: null, halkalar: [], flas: 0 });
      expect(kare(ACILMA[tur] - 0.01, { tur }).kapak.y).toBeCloseTo(0);
      expect(kare(ACILMA[tur] + 0.6, { tur }).kapak.y).toBeLessThan(-230);
      expect(kare(ACILMA[tur] + 0.05, { tur }).esya).toBeNull();
      expect(kare(yaziAni(tur), { tur }).esya).toMatchObject({ beyaz: 0, alfa: 1 });
    }
  });
  it('hareket sıçramaz: art arda iki karede kapak ve eşya az yol alır', () => {
    for (const tur of ['normal', 'boss'] as const) {
      const kareler = anlar.map((s) => kare(s, { tur, sarsinti: false }));
      for (let i = 1; i < kareler.length; i++) {
        expect(Math.abs(kareler[i]!.kapak.y - kareler[i - 1]!.kapak.y)).toBeLessThan(40);
        const [a, b] = [kareler[i - 1]!.esya, kareler[i]!.esya];
        if (a && b) expect(Math.abs(b.y - a.y)).toBeLessThan(20);
      }
    }
  });
  it('sarsıntı ve efekt ayarına uyar', () => {
    for (const s of anlar) {
      const k = kare(s, { tur: 'boss', sarsinti: false, efektAzalt: true });
      expect([k.sandik.x, k.sandik.y, k.sandik.aci, k.ekran.x, k.ekran.y].every((x) => x === 0)).toBe(true);
      expect([k.flas, k.toz]).toEqual([0, 0]);
    }
    expect(Math.max(...anlar.map((s) => kare(s, { tur: 'boss' }).flas))).toBeGreaterThan(0.4);
  });
  it('düşük nadirlikte arka ışın yoktur, efsanevide fazladan halka ve ağır çekim vardır', () => {
    expect(anlar.every((s) => kare(s, { nadirlik: 1 }).isinlar === 0)).toBe(true);
    expect(kare(1.2, { nadirlik: 2 }).isinlar).toBeGreaterThan(0);
    expect(kare(1.2, { nadirlik: 0 }).sutun).toBeLessThan(kare(1.2, { nadirlik: 3 }).sutun);
    expect(kare(1.15, { nadirlik: 4 }).halkalar).toHaveLength(2);
    expect(kare(1.75, { nadirlik: 4, tur: 'boss' }).halkalar).toHaveLength(3);
    expect(sahneSuresi(1, 'normal', 3)).toBe(1);
    expect(2 - sahneSuresi(2, 'normal', 4)).toBeCloseTo(0.195);
    expect(sahneSuresi(0.9, 'normal', 6)).toBe(0.9);
  });
  it('kare kaçıran bilgisayarda tuval küçülür, akıcıysa aynı kalır', () => {
    const akici = Array<number>(100).fill(16.7);
    const takilan = akici.map((x, i) => (i % 5 === 0 ? 40 : x));
    expect(sonrakiKalite(1, akici)).toBe(1);
    expect([sonrakiKalite(1, takilan), sonrakiKalite(0.7, takilan), sonrakiKalite(0.5, takilan)]).toEqual([0.7, 0.5, 0.5]);
    expect(sonrakiKalite(1, takilan.slice(0, 10))).toBe(1);
  });
  it('bitişte her şey yerindedir', () => {
    for (const adet of [0, 3]) {
      const k = kare(bitisAni('boss', adet), { tur: 'boss', nadirlik: 6 });
      expect(k).toMatchObject({ halkalar: [], kivilcim: null, simsekler: [] });
      expect(k.flas).toBeLessThan(0.01);
    }
  });
});
