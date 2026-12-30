import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adminUygula } from '../src/mantik/admin';
import { zorlukDurumlari, BOLUM_SAYISI, bolumBul, Galaksi2 } from '../src/mantik/bolum';
import savas from '../src/veri/savas.json';
import { eskiSeviyeEsigi, seviyeEsigi } from '../src/mantik/ekonomi';
import { esyaGucu, esyaSerisi, type Esya } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { bolumSeviyesi, sandikSeviyesi, SEVIYELER, ulasilanSeviyeler } from '../src/mantik/esyaSeviyesi';
import { dusmanCan, dusmanSaldiri } from '../src/mantik/formuller';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { komutUygula, envanterGoruntusu } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { cevirici } from '../src/dil';
import { steamCesitleri, steamNo, steamTanimlari } from '../src/mantik/steamTanim';
import siniflar from '../src/veri/siniflar.json';
import esyaVerisi from '../src/veri/esyalar.json';
import { KayitDosyasi } from '../src/pencere/kayitDosyasi';

const N = Array.from({ length: BOLUM_SAYISI }, (_, n) => n);
const esya = (id: string, ek: Partial<Esya> = {}): Esya =>
  ({ id, yuva: 'zirh', model: 'zirh', seviye: 45, nadirlik: 2, set: 'nova', satilabilir: true, ...ek });
const kur = () => new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'y'));

describe('yeni sıra', () => {
  it('bir zorlukta 5 sektör, sonra öteki zorluk', () => {
    expect([0, 10, 49, 50, 99, 100, 149].map((n) => { const b = bolumBul(n); return [b.zorluk, b.sektor, b.bolum]; }))
      .toEqual([[1, 1, 1], [1, 2, 1], [1, 5, 10], [2, 1, 1], [2, 5, 10], [3, 1, 1], [3, 5, 10]]);
  });
  it('düşman gücü bölüm numarasıyla artar, zorluk ayrıca çarpan eklemez', () => {
    for (const n of N.slice(1)) {
      expect(dusmanCan(n, 'suru') / dusmanCan(n - 1, 'suru')).toBeCloseTo(1.03);
      const artis = dusmanSaldiri(n, 'suru') / dusmanSaldiri(n - 1, 'suru');
      if (n > savas.formul.acemiBolumu) expect(artis).toBeCloseTo(1.022);
      else expect(artis).toBeGreaterThan(1.022); // İlk bölümler yumuşak başlar
    }
  });
  it('Boşluk bossu ilk kez yenilince yeni zorluk açılır, ikinci kez kutlanmaz', () => {
    const oyun = kur();
    adminUygula(oyun, { is: 'olumsuz', acik: true });
    const oyna = () => {
      adminUygula(oyun, { is: 'boss', sektor: 5, sira: 1 });
      const olaylar = [];
      for (let i = 0; i < 400 && bolumBul(oyun.durum.n).zorluk === 1; i++) {
        if (oyun.savas.boss) adminUygula(oyun, { is: 'barKir' });
        olaylar.push(...oyun.ilerle(0.05));
      }
      return olaylar.filter((o) => o.tur === 'zorlukAcildi');
    };
    oyun.durum.enYuksek = 49;
    expect(oyna()).toEqual([{ tur: 'zorlukAcildi', zorluk: 2 }]);
    expect(oyun.durum.enYuksek).toBeGreaterThanOrEqual(50);
    expect(oyna()).toEqual([]);
  });
});

describe('eşya seviyeleri', () => {
  it('23 seviyenin her biri düşer, bölüm ilerledikçe hiç geriye gitmez', () => {
    const dusen = [...N, ...Array.from({ length: Galaksi2.son - 150 }, (_, i) => 150 + i)].map(bolumSeviyesi);
    expect(SEVIYELER).toHaveLength(23);
    expect([...new Set(dusen)]).toEqual(SEVIYELER);
    expect(dusen).toEqual([...dusen].sort((a, b) => a - b));
    expect([0, 4, 5, 9, 45, 100, 105, 149, 150, 160, 170, 180].map(bolumSeviyesi)).toEqual([1, 1, 5, 5, 30, 65, 70, 95, 100, 105, 110, 110]);
  });
  it('normal sandığın %30u bir alt seviyedendir, boss sandığı hep bölümün seviyesinde', () => {
    const r = rastgeleKur(3);
    const say = (tur: 'normal' | 'boss', n: number, seviye: number) => Array.from({ length: 20_000 }, () => sandikSeviyesi(tur, n, r)).filter((s) => s === seviye).length / 20_000;
    expect(say('normal', 50, 35)).toBeCloseTo(0.7, 1);
    expect(say('normal', 50, 30)).toBeCloseTo(0.3, 1);
    expect(say('normal', 0, 1)).toBe(1);
    expect(say('boss', 50, 35)).toBe(1);
  });
  it('görünüş seviyeden gelir, ulaşılan bölüme kadar üretilir', () => {
    expect([35, 65, 70, 10, 95, 100, 110].map((seviye) => esyaSerisi(esya('a', { seviye })))).toEqual([1, 1, 1, 2, 5, 6, 6]);
    expect(ulasilanSeviyeler(0)).toEqual([1]);
    expect(ulasilanSeviyeler(20)).toEqual([1, 5, 10, 15]);
    expect(ulasilanSeviyeler(149)).toEqual(SEVIYELER.slice(0, 20));
    expect(ulasilanSeviyeler(180)).toEqual(SEVIYELER);
  });
  it('eşya geminin seviyesi yetince takılır, bölüm önemsizdir', () => {
    const oyun = kur();
    oyun.durum.canta = [esya('a', { goz: 0 })];
    oyun.durum.enYuksek = 149;
    oyun.durum.tecrube.avci = seviyeEsigi(44);
    expect(oyun.depo.kusan('a')).toEqual({ tamam: false, hata: 'hata.esyaSeviyesi' });
    oyun.durum.enYuksek = 0;
    oyun.durum.tecrube.avci = seviyeEsigi(45);
    expect(oyun.depo.kusan('a').tamam).toBe(true);
  });
  it('düştüğü bölümün seviyesi sandıkta kalır', async () => {
    const oyun = kur();
    oyun.durum.sandiklar.boss = [35, 40];
    oyun.durum.n = 149;
    expect(envanterGoruntusu(oyun).sandikSeviyesi).toEqual({ normal: null, boss: 35 });
    expect(await komutUygula(oyun, { tur: 'sandikAc', sandik: 'boss' })).toMatchObject({ esya: { seviye: 35 } });
    expect(envanterGoruntusu(oyun).sandikSeviyesi.boss).toBe(40);
  });
  it('çanta güce, seviyeye ve nadirliğe göre dizilir', async () => {
    const oyun = kur();
    oyun.durum.canta = [esya('a', { goz: 5, seviye: 5, nadirlik: 4 }), esya('b', { goz: 2, seviye: 60, nadirlik: 0 }), esya('c', { goz: 9, seviye: 50, nadirlik: 3 })];
    const dizi = async (olcut: string) => {
      expect((await komutUygula(oyun, { tur: 'sirala', olcut } as never)).tamam).toBe(true);
      expect(oyun.durum.canta.map((e) => e.goz)).toEqual([0, 1, 2]);
      return oyun.durum.canta.map((e) => e.id).join('');
    };
    expect(await dizi('seviye')).toBe('bca');
    expect(await dizi('nadirlik')).toBe('acb');
    await dizi('guc');
    const gucler = oyun.durum.canta.map(esyaGucu);
    expect(gucler).toEqual([...gucler].sort((a, b) => b - a));
    expect((await komutUygula(oyun, { tur: 'sirala', olcut: 'constructor' } as never)).tamam).toBe(false);
  });
});

describe('Steam tanımları', () => {
  it('4.232 çeşidin numarası ayrıdır ve 1.000.000 altındadır, adı seviyeyi içerir', () => {
    const { items } = steamTanimlari(0, 0, cevirici('tr'), cevirici('en'));
    expect(items).toHaveLength(4232 + 13);
    expect(new Set(items.map((x) => x.itemdefid)).size).toBe(4232 + 13);
    expect(Math.max(...items.map((x) => x.itemdefid))).toBeLessThan(1_000_000);
    expect(items.find((x) => x.itemdefid === steamNo({ model: 'plazma_topu', seviye: 90, nadirlik: 4, set: null }))).toMatchObject({ name_turkish: 'Boşluk Plazma Topu (Sv 90)', marketable: true });
    expect(steamNo({ model: 'plazma_topu', seviye: 95, nadirlik: 4, set: null })).toBe(92020); // Yeni seviyeler eski numaraları değiştirmez
  });
  it('her sınıfın silahı ve her ortak parça vardır, satılmayan çeşidin numarası yoktur', () => {
    const modeller = new Set(steamCesitleri().map((c) => c.model));
    for (const s of Object.values(siniflar)) for (const m of [s.anaSilah, s.yanSilah]) expect(modeller).toContain(m);
    for (const p of Object.values(esyaVerisi.parcalar)) if ('model' in p) expect(modeller).toContain(p.model);
    expect([steamNo(esya('a', { nadirlik: 2 })), steamNo(esya('a', { nadirlik: 7 })), steamNo(esya('a', { nadirlik: 3, set: null }))]).toEqual([null, null, null]);
  });
});

describe('eski kayıt', () => {
  const eskiEsya = (id: string, sektor: number, ek = {}) => ({ id, yuva: 'zirh', model: 'zirh', sektor, nadirlik: 2, set: null, satilabilir: true, ...ek });
  const eski = (dolu = 3) => {
    const { surum: _, ...durum } = yeniDurum(0);
    return {
      ...durum, surum: 10, n: 29, enYuksek: 29, tecrube: { avci: eskiSeviyeEsigi(40) },
      canta: Array.from({ length: dolu }, (_, i) => eskiEsya(`c${i}`, (i % 5) + 1, { goz: i })),
      kusanilan: { avci: { zirh: eskiEsya('z', 2), motor: eskiEsya('m', 3, { yuva: 'motor', model: 'motor' }) } },
      sandiklar: { normal: [1, 2], boss: [5] }, ozelDepo: [eskiEsya('d', 4), null, null, null],
    };
  };
  it('bölüm korunur, eşyalar yeni seviyesini alır, seviyesi yetmeyen çantaya döner', () => {
    const d = kayitCoz(JSON.stringify(eski()));
    expect([d.n, bolumBul(d.n)]).toMatchObject([29, { zorluk: 1, sektor: 3, bolum: 10 }]);
    expect(d.canta.map((e) => [e.id, e.seviye])).toEqual([['c0', 10], ['c1', 30], ['c2', 50], ['m', 50]]);
    expect(d.kusanilan.avci).toMatchObject({ zirh: { id: 'z', seviye: 30 } });
    expect(d.kusanilan.avci!.motor).toBeUndefined();
    expect([d.sandiklar, d.ozelDepo[0]!.seviye]).toEqual([{ normal: [10, 30], boss: [90] }, 70]);
  });
  it('çanta doluysa dönen eşya fazladan gözde durur, yeni eşya yer açılana kadar girmez', async () => {
    const yer = kur().depo.cantaYeri;
    const oyun = new Oyun(kayitCoz(JSON.stringify(eski(yer))), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'y'));
    expect(oyun.durum.canta).toHaveLength(yer + 1);
    expect(oyun.durum.canta.find((e) => e.id === 'm')!.goz).toBe(yer);
    expect(await oyun.depo.sandikAc('normal')).toEqual({ tamam: false, hata: 'hata.cantaDolu' });
    expect(kayitCoz(JSON.stringify(oyun.durum)).canta).toHaveLength(yer + 1);
    await oyun.depo.parcala('c0');
    await oyun.depo.parcala('c1');
    expect((await oyun.depo.sandikAc('normal')).tamam).toBe(true);
  });
  it('taşımadan önce kaydın yedeği alınır', () => {
    const klasor = mkdtempSync(join(tmpdir(), 'kayit-'));
    try {
      writeFileSync(join(klasor, 'kayit.json'), JSON.stringify(eski()));
      new KayitDosyasi(join(klasor, 'kayit.json')).oku();
      expect(readdirSync(klasor).some((ad) => ad.includes('surum10'))).toBe(true);
    } finally {
      rmSync(klasor, { recursive: true });
    }
  });
});

describe('zorluk listesi', () => {
  it('açık, biten ve seçili zorlukları gösterir', () => {
    const s = zorlukDurumlari({ enYuksek: 70, yenilenBosslar: [] }, 2);
    expect(s.map((x) => [x.acik, x.gecilen, x.bitti, x.secili])).toEqual([[true, 50, true, false], [true, 20, false, true], [false, 0, false, false]]);
    expect(zorlukDurumlari({ enYuksek: 149, yenilenBosslar: [149] }, 3)[2]).toMatchObject({ gecilen: 50, bitti: true });
  });
});
