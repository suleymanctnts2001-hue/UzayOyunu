import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gorselAdresi } from '../src/cizim/gorseller';

it('veri dosyalarındaki her görsel oyunda bulunur', () => {
  const yollar = readdirSync('src/veri').flatMap((ad) => readFileSync(`src/veri/${ad}`, 'utf8').match(/(?<=")[\w/]+\/[\w/]+\.png(?=")/g) ?? []);
  expect(yollar.length).toBeGreaterThan(20);
  const eksik = [...new Set(yollar)].filter((yol) => {
    try { return !gorselAdresi(yol); } catch { return true; }
  });
  expect(eksik).toEqual([]);
});
