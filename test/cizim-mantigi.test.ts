import { cikisYolu } from '../src/cizim/filo';
import serit from '../src/veri/serit.json';
import { expect, it } from 'vitest';
import en from '../src/dil/en.json';
import tr from '../src/dil/tr.json';
import { dikisiYumusat } from '../src/mantik/dikis';
import { alevBoyu, haritaKaymasi } from '../src/mantik/hareket';

it('harita kayması döngü içinde kalır ve başa sarar', () => {
  expect(haritaKaymasi(0, 10, 724)).toBe(0);
  expect(haritaKaymasi(72.3, 10, 724)).toBe(723);
  expect(haritaKaymasi(72.4, 10, 724)).toBe(0);
});

it('alev boyu belirlenen aralıkta titrer', () => {
  for (let t = 0; t < 60; t += 0.03) {
    expect(alevBoyu(t, 1.7)).toBeGreaterThanOrEqual(0.75);
    expect(alevBoyu(t, 1.7)).toBeLessThanOrEqual(1.25);
  }
});

it('dikiş iki kenarı aynı tona getirir, ortaya dokunmaz', () => {
  const w = 40;
  const h = 10;
  const p = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let i = 0; i < w * h; i++) p.fill(i % w < w / 2 ? 60 : 40, i * 4, i * 4 + 3);
  dikisiYumusat(p, w, h, 10, 2);
  expect(p[0]).toBe(50);
  expect(p[(w - 1) * 4]).toBe(50);
  expect(p[15 * 4]).toBe(60);
  expect(p[3]).toBe(255);
});

it('iki dil dosyasında aynı anahtarlar var ve hiçbiri boş değil', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(tr).sort());
  for (const yazi of [...Object.values(tr), ...Object.values(en)]) expect(yazi.trim()).not.toBe('');
});

it('bölüm geçilince en arkadaki gemi de şeridin sağından tamamen çıkar', () => {
  const { genislik, yerlesim } = serit;
  const yol = cikisYolu(genislik, [...yerlesim.destekler, yerlesim.oyuncu]);
  for (const g of [...yerlesim.destekler, yerlesim.oyuncu]) expect(g.x + yol - g.genislik).toBeGreaterThan(genislik);
});
