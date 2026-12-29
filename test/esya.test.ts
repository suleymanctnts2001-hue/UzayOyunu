import { describe, expect, it } from 'vitest';
import { agirlikliSec, esyaBonuslari, esyaOzellikleri, esyaUret, parcalamaKazanci, parcalamaSanslari, YUVALAR, type Esya } from '../src/mantik/esya';
import { YerelKaynak, type EsyaKaynagi } from '../src/mantik/esyaKaynagi';
import { bonuslariUygula } from '../src/mantik/formuller';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { SEVIYELER } from '../src/mantik/esyaSeviyesi';
import veri from '../src/veri/esyalar.json';
import siniflar from '../src/veri/siniflar.json';

const esya = (ek: Partial<Esya> = {}): Esya => ({
  id: 'a', yuva: 'anaSilah', model: 'plazma_topu', seviye: 1, nadirlik: 0, set: null, satilabilir: false, ...ek,
});
const kur = (kaynak?: EsyaKaynagi) => {
  let no = 0;
  return new Oyun(yeniDurum(0), rastgeleKur(1), kaynak ?? new YerelKaynak(rastgeleKur(5), () => `y${no++}`));
};

describe('eşya özellikleri', () => {
  it('düz değer 20 seviyede 2 katına çıkar, nadirlikle çarpılır, yuvarlanır ve en az 1dir', () => {
    const saldiri = (seviye: number, nadirlik = 0) => esyaOzellikleri(esya({ seviye, nadirlik })).saldiri;
    const taban = veri.parcalar.anaSilah.duz.saldiri;
    const beklenen = (seviye: number, nadirlik: number) => Math.max(1, Math.round(taban * 2 ** ((seviye - 8) / 20) * veri.nadirlikler[nadirlik]!.carpan));
    for (const seviye of SEVIYELER) for (const n of [0, 4]) expect(saldiri(seviye, n)).toBe(beklenen(seviye, n));
    expect(saldiri(90, 4)! / saldiri(70, 4)!).toBeCloseTo(2, 1);
  });
  it('oranlar en düşükten en yükseğe gider', () => {
    expect(esyaOzellikleri(esya({ yuva: 'radar', seviye: 1 })).kritikSansi).toBeCloseTo(0.01);
    expect(esyaOzellikleri(esya({ yuva: 'radar', seviye: 95, nadirlik: 4 })).kritikSansi).toBeCloseTo(0.1);
    const lazer = esyaOzellikleri(esya({ yuva: 'yanSilah', seviye: 95, nadirlik: 4 }));
    expect(lazer.kritikHasari).toBeCloseTo(0.3);
  });
  it('Efsanevi ve üstünde sabit özellik sayısı artar', () => {
    for (const yuva of YUVALAR) {
      const adet = (nadirlik: number) => Object.keys(esyaOzellikleri(esya({ yuva, nadirlik }))).length;
      const taban = yuva === 'yanSilah' ? 2 : 1;
      expect([0, 1, 2, 3, 4, 5, 6].map(adet)).toEqual([0, 0, 0, 0, 1, 2, 3].map((n) => n + taban));
    }
    expect(esyaBonuslari({ motor: esya({ yuva: 'motor', nadirlik: 5 }) })).toMatchObject({ saldiriOrani: expect.any(Number), kritikSansi: expect.any(Number) });
  });
  it('kuşanınca özelliklere eklenir', () => {
    const o = bonuslariUygula(siniflar.avci.temel, esyaBonuslari({ anaSilah: esya(), gucCekirdegi: esya({ yuva: 'gucCekirdegi' }), zirh: esya({ yuva: 'zirh' }) }));
    expect(o.saldiri).toBeCloseTo(14 * 1.02);
    expect(o.can).toBe(144); // 120 + 30 * 2^(-7/20)
  });
});

describe('sandık içeriği', () => {
  it('oranlar tablodaki gibi, boss sandığından Nadir altı çıkmaz', () => {
    for (const { oranlar } of Object.values(veri.sandiklar)) expect(oranlar.reduce((a, b) => a + b)).toBeCloseTo(1);
    const r = rastgeleKur(9);
    const sayim = [0, 0, 0, 0, 0];
    for (let i = 0; i < 50_000; i++) sayim[agirlikliSec(veri.sandiklar.normal.oranlar, r)]!++;
    veri.sandiklar.normal.oranlar.forEach((o, i) => expect(sayim[i]! / 50_000).toBeCloseTo(o, 2));
    for (let i = 0; i < 2000; i++) expect(esyaUret('x', 'boss', 1, r).nadirlik).toBeGreaterThanOrEqual(2);
  });
  it('set yalnızca ortak parçada ve Nadir üstünde, satış Epik ve üstünde', () => {
    const r = rastgeleKur(4);
    const yuvalar = new Set();
    for (let i = 0; i < 5000; i++) {
      const e = esyaUret('x', i % 2 ? 'boss' : 'normal', 45, r);
      yuvalar.add(e.yuva);
      expect(e.set !== null).toBe(e.nadirlik >= 2 && !e.yuva.endsWith('Silah'));
      expect(e.satilabilir).toBe(e.nadirlik >= 3);
      expect(e.seviye).toBe(45);
      if (e.yuva === 'anaSilah') expect(['plazma_topu', 'agir_top', 'fuze_rampasi']).toContain(e.model);
    }
    expect(yuvalar.size).toBe(YUVALAR.length);
  });
  it('parçalama 1/2/4/8/16 materyal verir', () => {
    const adet = [0, 1, 2, 3, 4].map((nadirlik) =>
      Object.values(parcalamaKazanci(esya({ nadirlik }), rastgeleKur(1)).materyal).reduce((a, b) => a + b, 0));
    expect(adet).toEqual([1, 2, 4, 8, 16]);
  });
});

describe('depo', () => {
  it('sandık 10 dakikada bir düşer, stok dolunca düşmez', async () => {
    const o = kur();
    const { sayac, sandiklar } = o.durum;
    const dene = async () => { o.depo.sandikDene('normal'); await o.depo.islem; };
    sayac.oynanan = 599;
    await dene();
    expect(sandiklar.normal).toHaveLength(0);
    for (let i = 1; i <= 15; i++) { sayac.oynanan = 600 * i; await dene(); await dene(); }
    expect(sandiklar.normal).toHaveLength(10);
  });
  it('kuşanınca eskisi çantaya döner', () => {
    const o = kur();
    o.durum.canta = [esya({ id: 'a' }), esya({ id: 'b', nadirlik: 2 })];
    expect(o.depo.kusan('a').tamam && o.depo.kusan('b').tamam).toBe(true);
    expect(o.durum.kusanilan.avci!.anaSilah!.id).toBe('b');
    expect(o.durum.canta.map((e) => e.id)).toEqual(['a']);
    expect(o.depo.cikar('anaSilah').tamam).toBe(true);
    expect(o.durum.canta).toHaveLength(2);
  });
  it('başka sınıfın silahı takılmaz', () => {
    const o = kur();
    o.durum.canta = [esya({ model: 'agir_top' })];
    expect(o.depo.kusan('a')).toEqual({ tamam: false, hata: 'hata.baskaSinif' });
  });
  it('çanta doluyken sandık açılmaz ve harcanmaz', async () => {
    const o = kur();
    o.durum.canta = Array.from({ length: o.depo.cantaYeri }, (_, i) => esya({ id: String(i) }));
    o.durum.sandiklar.normal = [1];
    expect(await o.depo.sandikAc('normal')).toEqual({ tamam: false, hata: 'hata.cantaDolu' });
    expect(o.durum.sandiklar.normal).toEqual([1]);
  });
  it('kaynak onaylamazsa ya da hata verirse hiçbir şey harcanmaz', async () => {
    for (const cevap of [async () => false, async () => { throw new Error('ağ yok'); }]) {
      const o = kur({ sandikIste: async () => true, sandikAc: async () => null, tuket: cevap, tuketHepsi: cevap, sandikTuket: cevap });
      o.durum.canta = [esya()];
      o.durum.sandiklar.boss = [1];
      const hatalar = [await o.depo.parcala('a'), await o.depo.sandikAc('boss')];
      for (const h of hatalar) expect(h).toEqual({ tamam: false, hata: 'hata.islemOlmadi' });
      expect([o.durum.canta.length, o.durum.altin, o.durum.sandiklar.boss.length]).toEqual([1, 0, 1]);
    }
  });
  it('aynı eşya iki kez parçalanamaz', async () => {
    const o = kur();
    o.durum.canta = [esya()];
    const [bir, iki] = await Promise.all([o.depo.parcala('a'), o.depo.parcala('a')]);
    expect([bir.tamam, iki.tamam, o.durum.altin]).toEqual([true, false, 16]);
  });
  it('otomatik açma 15 dakikada bir, önce boss sandığı', async () => {
    const o = kur();
    o.durum.sandiklar = { normal: [1], boss: [1] };
    const gec = async (sn: number) => { o.depo.ilerle(sn); await o.depo.islem; };
    await gec(890);
    expect(o.durum.canta).toHaveLength(0);
    await gec(20);
    expect([o.durum.sandiklar.boss.length, o.durum.sandiklar.normal.length]).toEqual([0, 1]);
    o.durum.otomatikAcma = false;
    await gec(2000);
    expect(o.durum.canta).toHaveLength(1);
  });
  it('eşyalar kayıttan aynen döner, bozuk eşya reddedilir', () => {
    const d = { ...yeniDurum(5), canta: [esya({ set: 'nova', nadirlik: 3 })], kusanilan: { avci: { zirh: esya({ yuva: 'zirh' }) } } };
    expect(kayitCoz(JSON.stringify(d))).toEqual(d);
    expect(() => kayitCoz(JSON.stringify({ ...d, canta: [esya({ nadirlik: 9 })] }))).toThrow();
  });
});

describe('çantada yer değiştirme', () => {
  it('eşya bırakıldığı gözde kalır, dolu gözle yer değiştirir', async () => {
    const o = new Oyun({ ...yeniDurum(0), canta: ['a', 'b', 'c'].map((id) => esya({ id })) }, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    const yer = () => Object.fromEntries(o.durum.canta.map((e) => [e.id, e.goz]));
    expect(yer()).toEqual({ a: 0, b: 1, c: 2 });
    expect(await komutUygula(o, { tur: 'tasi', id: 'a', goz: 37 })).toEqual({ tamam: true });
    expect(yer()).toEqual({ a: 37, b: 1, c: 2 }); // Boş göz: bırakılan yerde kalır
    await komutUygula(o, { tur: 'tasi', id: 'b', goz: 37 });
    expect(yer()).toEqual({ a: 1, b: 37, c: 2 }); // Dolu göz: yer değiştirirler
    for (const goz of [-1, 120, 1.5, NaN]) expect((await komutUygula(o, { tur: 'tasi', id: 'a', goz })).tamam).toBe(false);
    expect(kayitCoz(JSON.stringify(o.durum)).canta).toEqual(o.durum.canta);
    // Kuşanınca gözü boşalır, çıkarınca istenen göze, orası doluysa ilk boş göze döner
    await komutUygula(o, { tur: 'kusan', id: 'b' });
    expect(yer()).toEqual({ a: 1, c: 2 });
    const [takili] = Object.values(o.durum.kusanilan.avci!);
    expect(takili).not.toHaveProperty('goz');
    await komutUygula(o, { tur: 'kusan', id: 'c' });
    expect(yer()).toEqual({ a: 1, b: 2 }); // Çıkan eşya takılanın gözüne girer
    await komutUygula(o, { tur: 'cikar', yuva: takili!.yuva, goz: 50 });
    expect(yer()).toEqual({ a: 1, b: 2, c: 50 });
    await komutUygula(o, { tur: 'kusan', id: 'c' });
    await komutUygula(o, { tur: 'cikar', yuva: takili!.yuva, goz: 1 });
    expect(yer()).toEqual({ a: 1, b: 2, c: 0 });
  });
});

describe('parçalama onayındaki şanslar', () => {
  it('toplamı 1 eder ve gerçek dağılıma uyar', () => {
    for (let n = 0; n < veri.nadirlikler.length; n++) expect(parcalamaSanslari(n).reduce((a, [, x]) => a + x, 0)).toBeCloseTo(1);
    let x = 7;
    const rastgele = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const { materyal } = parcalamaKazanci({ nadirlik: 6, seviye: 1 } as Esya, rastgele);
    const cok = Array.from({ length: 300 }, () => parcalamaKazanci({ nadirlik: 6, seviye: 1 } as Esya, rastgele).materyal);
    expect(Object.values(materyal).reduce((a, b) => a + b, 0)).toBe(64);
    for (const [ad, sans] of parcalamaSanslari(6)) expect(cok.reduce((a, m) => a + (m[ad] ?? 0), 0) / (300 * 64)).toBeCloseTo(sans, 1);
  });
});
