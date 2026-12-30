import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cevirici, sayiYaz, sureYaz } from '../src/dil';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { EN_YUKSEK_SEVIYE } from '../src/mantik/gelisimProfili';
import { eskiSeviyeEsigi, eskiTecrubeyiCevir, surumSeviyesi, oldurmeAltini, sansliYuvarla, seviyeBul, seviyeEsigi, seviyeYolu } from '../src/mantik/ekonomi';
import { kapaliKazancHesapla } from '../src/mantik/kapaliKazanc';
import { kayitCoz, SEZON, surumeTasi, yeniDurum, YeniSurumHatasi, type OyunDurumu } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur, type Rastgele } from '../src/mantik/rastgele';
import { KayitDosyasi } from '../src/pencere/kayitDosyasi';

const SAAT = 3_600_000;
const oyunKur = (d: OyunDurumu, r: Rastgele) => new Oyun(d, r, new YerelKaynak(rastgeleKur(2), () => 'x'));
const oynanmis = (): OyunDurumu => ({
  ...yeniDurum(1000 * SAAT), altin: 500, tecrube: { avci: 1234 }, n: 5, enYuksek: 7,
  materyal: { disli: 3 }, kararli: { n: 5, sure: 90 }, destekler: ['guclendirici', 'tank'],
});

describe('seviye', () => {
  it('eşikler artar, Organix ile 114 seviye vardır', () => {
    expect(EN_YUKSEK_SEVIYE).toBe(114);
    for (let s = 2; s <= 114; s++) {
      expect(seviyeEsigi(s)).toBeGreaterThan(seviyeEsigi(s - 1));
      expect(seviyeBul(seviyeEsigi(s))).toBe(s);
      expect(seviyeBul(seviyeEsigi(s) - 1)).toBe(s - 1);
    }
    expect(seviyeBul(1e30)).toBe(114);
    expect([seviyeYolu(0), seviyeYolu(1e30)]).toEqual([0, 1]);
  });
  it('seviye atlayınca öz verir, en yüksekte tecrübe birikmez', () => {
    const o = oyunKur(yeniDurum(0), rastgeleKur(1));
    const olaylar = o['kazan']({ altin: 0, tecrube: 1e30, materyal: {} });
    expect(olaylar).toEqual([{ tur: 'seviye', seviye: 114 }]);
    expect([o.seviye, o.durum.yasamOzu, o.durum.tecrube.avci]).toEqual([114, 113, seviyeEsigi(114)]);
  });
});

describe('kazanç', () => {
  it('altın formülü', () => {
    expect(oldurmeAltini(0, 'suru')).toBe(5);
    expect(oldurmeAltini(10, 'suru', 2)).toBeCloseTo(5 * 1.03 ** 10 * 1.1);
  });
  it('kesirli miktar ortalamada doğru çıkar', () => {
    const r = rastgeleKur(3);
    let t = 0;
    for (let i = 0; i < 20_000; i++) t += sansliYuvarla(1.3, r);
    expect(t / 20_000).toBeCloseTo(1.3, 1);
  });
  it('orta ve ana bossun ilk ödülü turda bir kez verilir', () => {
    const o = oyunKur({ ...yeniDurum(0), n: 9 }, () => 0.99);
    o['bossOdulu']('boss');
    expect([o.durum.yasamOzu, o.durum.materyal.kartEfsanevi]).toEqual([2, 1]);
    o['bossOdulu']('boss');
    expect([o.durum.yasamOzu, o.durum.materyal.kartEfsanevi]).toEqual([2, 1]);
  });
  it('savaşarak altın, tecrübe ve kararlı bölüm kazanılır', () => {
    const o = oyunKur(yeniDurum(0), rastgeleKur(1));
    while (o.durum.n === 0) o.ilerle(0.05);
    expect(o.durum.altin).toBeCloseTo(18 * 5 + 5 * 5);
    expect(o.durum.kararli).toMatchObject({ n: 0 });
    while (o.durum.n < 2) o.ilerle(0.05);
    expect(o.seviye).toBeGreaterThan(1);
  });
});

describe('kapalıyken kazanç', () => {
  const hesapla = (saat: number, d = oynanmis()) => kapaliKazancHesapla(d, d.sonZaman + saat * SAAT, rastgeleKur(1));
  it('süreyle orantılıdır ve 8 saatte durur', () => {
    const bir = hesapla(1)!;
    expect(hesapla(4)!.altin).toBeCloseTo(bir.altin * 4);
    expect(hesapla(8)!.altin).toBeCloseTo(bir.altin * 8);
    expect(hesapla(100)).toMatchObject({ altin: hesapla(8)!.altin, sure: 8 * 3600 });
  });
  it('normal kazancın yarısıdır', () => {
    const o = oyunKur({ ...yeniDurum(0), n: 0 }, rastgeleKur(1));
    while (o.durum.n === 0) o.ilerle(0.05);
    const d = { ...yeniDurum(0), kararli: o.durum.kararli };
    const k = kapaliKazancHesapla(d, SAAT, rastgeleKur(1))!;
    expect(k.altin).toBeCloseTo((o.durum.altin / o.durum.kararli!.sure) * 3600 * 0.5, 3);
  });
  it('saat geri alınırsa, süre kısaysa ya da bölüm geçilmediyse vermez', () => {
    expect(hesapla(-5)).toBeNull();
    expect(hesapla(0.01)).toBeNull();
    expect(hesapla(5, { ...oynanmis(), kararli: null })).toBeNull();
    expect(kapaliKazancHesapla(oynanmis(), NaN, rastgeleKur(1))).toBeNull();
  });
  it('saati ileri geri almak tekrar tekrar kazandırmaz', () => {
    const d = oynanmis();
    const bas = d.sonZaman;
    const o = oyunKur(d, rastgeleKur(1));
    expect(o.zamaniIsle(bas + 8 * SAAT).at(-1)).toMatchObject({ tur: 'kapaliKazanc' });
    const altin = d.altin;
    expect(o.zamaniIsle(bas)).toEqual([]);
    expect(o.zamaniIsle(bas + 8 * SAAT)).toEqual([]);
    expect(d.altin).toBe(altin);
  });
});

describe('kayıt', () => {
  let klasor: string;
  let yol: string;
  beforeEach(() => {
    klasor = mkdtempSync(join(tmpdir(), 'kayit-'));
    yol = join(klasor, 'kayit.json');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    rmSync(klasor, { recursive: true });
    vi.restoreAllMocks();
  });

  it('yeni sezonda eski kayıt saklanır, oyun 1. seviyeden başlar ve bir daha sıfırlanmaz', () => {
    const yol = join(mkdtempSync(join(tmpdir(), 'sezon-')), 'kayit.json');
    const { sezon: _, ...eski } = oynanmis();
    writeFileSync(yol, JSON.stringify(eski));
    const k = new KayitDosyasi(yol);
    const yeni = k.oku()!;
    expect([yeni.sezon, yeni.tecrube, yeni.canta, yeni.altin]).toEqual([SEZON, {}, [], 0]);
    expect(JSON.parse(readFileSync(`${yol}.sezon1`, 'utf8')).tecrube).toEqual(eski.tecrube);
    k.yaz({ ...yeni, altin: 77 });
    expect(new KayitDosyasi(yol).oku()!.altin).toBe(77);
  });
  it('yazılan aynen okunur, ilk açılışta kayıt yoktur', () => {
    const k = new KayitDosyasi(yol);
    expect(k.oku()).toBeNull();
    k.yaz(oynanmis());
    expect(k.oku()).toEqual(oynanmis());
  });
  it('arayüz güncellemesinden önceki kayıt bir kez saklanır, sonra üstüne yazılmaz', () => {
    const k = new KayitDosyasi(yol);
    k.yaz({ ...oynanmis(), altin: 1 });
    k.oku();
    k.yaz({ ...oynanmis(), altin: 2 });
    k.oku();
    expect(JSON.parse(readFileSync(`${yol}.arayuz-oncesi`, 'utf8')).altin).toBe(1);
  });
  it('kayıt bozulursa yedekten açılır, bozuk dosya saklanır', () => {
    const k = new KayitDosyasi(yol);
    k.yaz({ ...oynanmis(), altin: 1 });
    k.yaz({ ...oynanmis(), altin: 2 });
    writeFileSync(yol, '{"surum":1,"alt');
    expect(k.oku()!.altin).toBe(1);
    expect(readFileSync(`${yol}.bozuk`, 'utf8')).toBe('{"surum":1,"alt');
  });
  it('kayıt ve yedek bozulursa açılış kopyasına döner', () => {
    const k = new KayitDosyasi(yol);
    k.yaz(oynanmis());
    k.oku();
    writeFileSync(yol, '');
    writeFileSync(`${yol}.yedek`, 'x');
    expect(k.oku()).toEqual(oynanmis());
  });
  it('geçersiz değerleri reddeder', () => {
    for (const ek of [{ altin: null }, { altin: -5 }, { materyal: { disli: 'x' } }, { surum: undefined }]) {
      expect(() => kayitCoz(JSON.stringify({ ...oynanmis(), ...ek }))).toThrow();
    }
  });
  it('1. sürüm kaydı eşyasız ve yeteneksiz olarak yeni sürüme taşınır', () => {
    const { canta, kusanilan, sandiklar, sayac, otomatikAcma, yetenek, hayat, destekSeviye, kal, istatistik, ...eski } = oynanmis();
    const tecrube = { avci: eskiTecrubeyiCevir(Math.ceil((1234 * 0.31) / 0.24)) };
    expect(kayitCoz(JSON.stringify({ ...eski, surum: 1 }))).toEqual({ ...oynanmis(), materyal: { disli: 1 }, tecrube, canta, kusanilan, sandiklar, sayac, otomatikAcma, yetenek, hayat, destekSeviye, kal,
      istatistik: { ...istatistik, sinif: { avci: { seviye: 11, bolum: 8, hasar: 0, guc: 0, hizliBoss: null } } } });
  });
  it('13. sürümden taşınınca tecrübe durur, atlanan seviyelerin özü bir kez verilir', () => {
    const d = { ...oynanmis(), surum: 13, tecrube: { avci: 5_000_000 }, yasamOzu: 7 };
    const yeni = kayitCoz(JSON.stringify(d));
    const fark = seviyeBul(5_000_000) - surumSeviyesi(13, 5_000_000);
    expect(fark).toBeGreaterThan(3);
    expect(yeni).toMatchObject({ tecrube: { avci: 5_000_000 }, yasamOzu: 7 + fark });
    expect(kayitCoz(JSON.stringify(yeni)).yasamOzu).toBe(7 + fark);
    expect(kayitCoz(JSON.stringify({ ...d, surum: 12 })).yasamOzu).toBe(7);
  });
  it('14. sürümden taşınınca hiçbir seviye düşmez', () => {
    for (let x = 1000; x < seviyeEsigi(99) * 1.2; x *= 1.4) {
      const tecrube = Math.floor(x);
      const yeni = kayitCoz(JSON.stringify({ ...oynanmis(), surum: 14, tecrube: { avci: tecrube } }));
      expect(seviyeBul(yeni.tecrube.avci!)).toBeGreaterThanOrEqual(surumSeviyesi(14, tecrube));
    }
  });
  it('12. sürümden taşınınca seviye ve yolu aynı kalır, seviyesinden ilerideki gemi geri çekilir', () => {
    for (const s of [1, 2, 15, 50, 98]) expect(seviyeBul(eskiTecrubeyiCevir(eskiSeviyeEsigi(s)))).toBe(s);
    expect(seviyeYolu(eskiTecrubeyiCevir((eskiSeviyeEsigi(40) + eskiSeviyeEsigi(41)) / 2))).toBeCloseTo(0.5, 2);
    expect(eskiTecrubeyiCevir(eskiSeviyeEsigi(99) * 2)).toBe(seviyeEsigi(99));
    const tasi = (seviye: number, n: number) => {
      const d = kayitCoz(JSON.stringify({ ...oynanmis(), surum: 12, tecrube: { avci: eskiSeviyeEsigi(seviye) }, n, enYuksek: 120, kararli: { n, sure: 60 } }));
      return [d.n, d.enYuksek, d.kararli];
    };
    expect(tasi(35, 110)).toEqual([29, 120, null]);
    expect(tasi(35, 12)).toEqual([12, 120, { n: 12, sure: 60 }]);
  });
  it('eski sürüm adım adım taşınır, yeni sürüm reddedilir ama saklanır', () => {
    const gocler = { 1: (e: object) => ({ ...e, a: 1 }), 2: (e: object) => ({ ...e, b: 2 }) };
    expect(surumeTasi({ surum: 1 }, gocler, 3)).toEqual({ surum: 3, a: 1, b: 2 });
    expect(() => surumeTasi({ surum: 4 }, gocler, 3)).toThrow(YeniSurumHatasi);
    writeFileSync(yol, JSON.stringify({ ...oynanmis(), surum: 99 }));
    expect(new KayitDosyasi(yol).oku()).toBeNull();
    expect(JSON.parse(readFileSync(`${yol}.yeni-surum`, 'utf8')).surum).toBe(99);
  });
});

it('sayı ve süre yazımı', () => {
  expect([999.9, 1234, 45_678, 999_999, 2.5e6].map((s) => sayiYaz(s, 'tr'))).toEqual(['999', '1,23K', '45,6K', '999K', '2,5M']);
  expect(sureYaz(3 * 3600 + 12 * 60, cevirici('tr'))).toBe('3 sa 12 dk');
  expect(sureYaz(300, cevirici('en'))).toBe('5m');
});
