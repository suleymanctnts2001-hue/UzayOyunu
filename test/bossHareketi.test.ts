import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BEYAZLAMA, cikisHareketi, DONGU, DONUS, Esneme, hazirlikHareketi, Itilme, kukreme, KUKREME, suzulme, TUM_HAREKETLER } from '../src/mantik/bossHareketi';
import bosslar from '../src/veri/bosslar.json';

describe('boss hareketi', () => {
  it('15 bossun da verisi ve ışık maskesi vardır', () => {
    expect(Object.keys(TUM_HAREKETLER).sort()).toEqual(bosslar.bosslar.flat().map((b) => b.gorsel).sort());
    for (const ad of Object.keys(TUM_HAREKETLER)) expect(existsSync(`gorseller/bosslar/${ad}_isik.png`), ad).toBe(true);
  });
  it('döngü başa dönünce sıçramaz ve kayma boşluğun içinde kalır', () => {
    for (const [ad, v] of Object.entries(TUM_HAREKETLER)) {
      const e = new Esneme(v, 0.55);
      const bas = Float32Array.from(e.hesapla(0));
      e.hesapla(DONGU).forEach((x, i) => expect(Math.abs(x - bas[i]!), ad).toBeLessThan(1e-5));
      for (let t = 0; t < DONGU; t += 0.5) expect(Math.max(...e.hesapla(t).map(Math.abs)), ad).toBeLessThan(0.1);
      expect(suzulme(DONGU, v.agir).y).toBeCloseTo(suzulme(0, v.agir).y);
    }
  });
  it('en ileri atılma skilin çıktığı andır', () => {
    expect(hazirlikHareketi(0.61)).toBe(0);
    expect(hazirlikHareketi(0.15)).toBeCloseTo(-0.45);
    expect(hazirlikHareketi(0)).toBeCloseTo(1);
    expect(cikisHareketi(0, 1)).toBeCloseTo(1);
    expect(cikisHareketi(0, 0.3)).toBeCloseTo(0.3);
    expect(cikisHareketi(DONUS, 1)).toBeCloseTo(0);
  });
  it('üst üste vuruş birikmez, tavan 10 pikseldir', () => {
    const i = new Itilme();
    let enCok = 0;
    for (let k = 0; k < 600; k++) {
      i.vur(k % 3 === 0);
      if (k === 0) expect(i.beyaz).toBe(1);
      i.yurut(1 / 60);
      enCok = Math.max(enCok, i.kayma);
    }
    expect(enCok).toBeGreaterThan(6);
    expect(enCok).toBeLessThanOrEqual(10);
    i.yurut(BEYAZLAMA);
    for (let k = 0; k < 120; k++) i.yurut(1 / 60);
    expect(i.beyaz).toBe(0);
    expect(i.kayma).toBeCloseTo(0);
  });
  it('kükreme süresi içinde yükselip söner', () => {
    expect([kukreme(-1), kukreme(0), kukreme(0.5), kukreme(KUKREME), kukreme(KUKREME + 1)].map((x) => +x.toFixed(3))).toEqual([0, 0, 1, 0, 0]);
  });
});
