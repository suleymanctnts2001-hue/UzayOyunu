import { describe, expect, it } from 'vitest';
import { payEt } from '../src/cizim/envanter/statlar';
import type { Esya } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { komutUygula, type Komut } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { cekilebilir } from '../src/mantik/steamCekme';
import { birlestirmeAdaylari } from '../src/mantik/uretim';
import veri from '../src/veri/esyalar.json';

const esya = (id: string, goz: number, ek: Partial<Esya> = {}): Esya => ({
  id, goz, yuva: 'zirh', model: veri.parcalar.zirh.model, seviye: 1, nadirlik: 0, set: null, satilabilir: false, ...ek,
});
const kur = (...canta: Esya[]) => {
  const oyun = new Oyun(yeniDurum(0), rastgeleKur(3), new YerelKaynak(rastgeleKur(5), () => 'yeni'));
  oyun.depo.ozelDepoAcik = true;
  oyun.durum.canta.push(...canta);
  return { oyun, d: oyun.durum, yap: (k: Komut) => komutUygula(oyun, k) };
};
const kimlikler = (oyun: Oyun) => [...oyun.durum.canta, ...oyun.durum.ozelDepo, ...Object.values(oyun.durum.kusanilan).flatMap((k) => Object.values(k ?? {}))]
  .flatMap((e) => (e ? [e.id] : [])).sort();

describe('çanta', () => {
  it('Düzenle boşlukları kapatır, sırayı bozmaz, zincirli eşya göz tutmaz', async () => {
    const { d, yap } = kur(esya('a', 5), esya('z', 1, { nadirlik: 3, zincir: { no: '7' } }), esya('b', 9), esya('c', 3));
    expect((await yap({ tur: 'duzenle' })).tamam).toBe(true);
    expect(Object.fromEntries(d.canta.map((e) => [e.id, e.goz]))).toEqual({ c: 0, z: undefined, a: 1, b: 2 });
  });

  it('kilitli eşya parçalanamaz, birleştirilemez, Steam\'e çekilemez; kilit kayıtta kalır', async () => {
    const { oyun, d, yap } = kur(esya('a', 0, { nadirlik: 3, set: 'nova', satilabilir: true }));
    expect(cekilebilir(d.canta[0]!)).toBe(true);
    await yap({ tur: 'kilitle', id: 'a', acik: true });
    expect(d.canta[0]!.kilitli).toBe(true);
    expect((await yap({ tur: 'parcala', id: 'a' })).tamam).toBe(false);
    expect(cekilebilir(d.canta[0]!)).toBe(false);
    expect(birlestirmeAdaylari(d.canta, 3, 1).length).toBe(0);
    expect(kayitCoz(JSON.stringify(d))!.canta[0]!.kilitli).toBe(true);
    await yap({ tur: 'kilitle', id: 'a', acik: false });
    expect(d.canta[0]!.kilitli).toBeUndefined();
    expect((await yap({ tur: 'parcala', id: 'a' })).tamam).toBe(true);
    expect(kimlikler(oyun)).toEqual([]);
  });

  it('toplu parçalama yalnızca verilenleri siler, tekrar gönderilince ikinci kez ödemez', async () => {
    const { oyun, d, yap } = kur(esya('a', 0), esya('b', 1), esya('c', 2), esya('k', 3, { kilitli: true }));
    const altin = d.altin;
    // Biri kilitliyse hiçbiri gitmez
    expect(await yap({ tur: 'topluParcala', idler: ['a', 'k'] })).toMatchObject({ tamam: false, hata: 'hata.kilitli' });
    expect(kimlikler(oyun)).toEqual(['a', 'b', 'c', 'k']);
    const s = await yap({ tur: 'topluParcala', idler: ['a', 'b', 'b'] });
    expect(kimlikler(oyun)).toEqual(['c', 'k']);
    const kazanc = d.altin - altin;
    expect(kazanc).toBeGreaterThan(0);
    expect(s).toMatchObject({ tamam: true, altin: kazanc, adet: 2 });
    await yap({ tur: 'topluParcala', idler: ['a', 'b'] });
    expect(d.altin - altin).toBe(kazanc);
  });
});

describe('çantada materyal', () => {
  const goz = (oyun: Oyun) => Object.fromEntries([...oyun.durum.canta.map((e) => [e.id, e.goz]), ...Object.entries(oyun.durum.materyalGoz)]);
  it('ilk boş göze girer, taşınır, eşyayla yer değiştirir, kaydedilir, bitince gözü boşalır', async () => {
    const { oyun, d, yap } = kur(esya('a', 0), esya('b', 1));
    Object.assign(d.materyal, { disli: 5, veriKarti: 1 });
    oyun.depo.duzelt();
    expect(goz(oyun)).toEqual({ a: 0, b: 1, disli: 2, veriKarti: 3 });
    await yap({ tur: 'tasi', id: 'm:disli', goz: 0 });
    await yap({ tur: 'tasi', id: 'b', goz: 3 });
    await yap({ tur: 'tasi', id: 'm:disli', goz: 9 });
    expect(goz(oyun)).toEqual({ a: 2, b: 3, disli: 9, veriKarti: 1 });
    expect(kayitCoz(JSON.stringify(d)).materyalGoz).toEqual({ disli: 9, veriKarti: 1 });
    expect((await yap({ tur: 'tasi', id: 'm:kristalMor', goz: 5 })).tamam).toBe(false);
    await yap({ tur: 'duzenle' });
    expect(goz(oyun)).toEqual({ veriKarti: 0, a: 1, b: 2, disli: 3 });
    await yap({ tur: 'sirala', olcut: 'guc' });
    expect([d.materyalGoz.disli, d.materyalGoz.veriKarti]).toEqual([2, 3]);
    d.materyal.disli = 0;
    oyun.depo.duzelt();
    expect(d.materyalGoz).toEqual({ veriKarti: 3 });
  });
  it('çantanın yerinden yemez', () => {
    const { oyun, d } = kur();
    d.materyal.disli = 1;
    d.materyalGoz.disli = 4;
    for (let i = 0; i < oyun.depo.cantaYeri; i++) d.canta.push(esya(`x${i}`, i));
    oyun.depo.duzelt();
    expect(d.materyalGoz.disli).toBe(4);
    expect(new Set(d.canta.map((e) => e.goz)).size).toBe(oyun.depo.cantaYeri);
    expect(Math.max(...d.canta.map((e) => e.goz!))).toBe(oyun.depo.cantaYeri);
  });
});

describe('Özel Depo taşıma', () => {
  it('eşya ne kaybolur ne çoğalır, dolu çantaya geri alınmaz', async () => {
    const { oyun, d, yap } = kur(esya('a', 0), esya('b', 1));
    expect((await yap({ tur: 'depoyaKoy', id: 'a' })).tamam).toBe(true);
    expect((await yap({ tur: 'depoyaKoy', id: 'a' })).tamam).toBe(false);
    expect(kimlikler(oyun)).toEqual(['a', 'b']);
    const yer = oyun.depo.cantaYeri;
    for (let i = 0; d.canta.length < yer; i++) d.canta.push(esya(`x${i}`, i + 2));
    expect(await yap({ tur: 'depodanAl', id: 'a' })).toMatchObject({ tamam: false, hata: 'hata.cantaYerYok' });
    expect(d.ozelDepo.some((e) => e?.id === 'a')).toBe(true);
    d.canta = d.canta.filter((e) => e.id === 'b');
    expect((await yap({ tur: 'depodanAl', id: 'a', goz: 7 })).tamam).toBe(true);
    expect((await yap({ tur: 'depodanAl', id: 'a' })).tamam).toBe(false);
    expect(d.canta.find((e) => e.id === 'a')!.goz).toBe(7);
    expect(kimlikler(oyun)).toEqual(['a', 'b']);
  });

  it('dolu ya da bozuk göze bırakılan eşya boş bir göze gider', async () => {
    for (const goz of [1, -3, 1e9, 0.5]) {
      const { d, yap } = kur(esya('a', 0), esya('b', 1));
      await yap({ tur: 'depoyaKoy', id: 'a' });
      await yap({ tur: 'depodanAl', id: 'a', goz });
      const g = d.canta.map((e) => e.goz!);
      expect(new Set(g).size).toBe(2);
      expect(g.every((x) => Number.isInteger(x) && x >= 0 && x < 120)).toBe(true);
    }
  });
});

it('kaynak payları gösterilen toplamı tutar', () => {
  expect(payEt([17.6, 5.6, 1.4, 0])).toEqual([18, 5, 1, 0]);
  expect(payEt([17.6, 5.6, 1.4, 0]).reduce((a, b) => a + b, 0)).toBe(24);
});
