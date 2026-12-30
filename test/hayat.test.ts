import { describe, expect, it } from 'vitest';
import tr from '../src/dil/tr.json';
import { adminUygula } from '../src/mantik/admin';
import { bolumKazanci, eskiSeviyeEsigi, oldurmeKazanci, seviyeBul, seviyeEsigi } from '../src/mantik/ekonomi';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import type { Ozellikler } from '../src/mantik/formuller';
import {
  BAGLANTILAR, bosHayatBonusu, DAL_DUGUMLERI, DALLAR, dugumBedeli, dugumBul, DUGUMLER, hayatBonusu, hayatCoz, kosulEngeli, type HayatDurumu,
} from '../src/mantik/hayat';
import { kapaliKazancHesapla } from '../src/mantik/kapaliKazanc';
import { kayitCoz, yeniDurum, type OyunDurumu } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import siniflar from '../src/veri/siniflar.json';

const kur = (ek: Partial<OyunDurumu> = {}) => new Oyun({ ...yeniDurum(0), ...ek }, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
const zengin = (hayat: HayatDurumu = {}) => kur({ hayat, altin: 1e12, yasamOzu: 1e5 });
const dolu = (): HayatDurumu => Object.fromEntries(DUGUMLER.map((d) => [d.id, d.enCok]));
const guclu: Ozellikler = { ...siniflar.avci.temel, can: 1e9, kritikSansi: 0, canYenileme: 0 };
const savasKur = (hayat: Partial<ReturnType<typeof bosHayatBonusu>>, o = guclu, n = 0) => {
  const s = new Savas(n, o, rastgeleKur(1));
  s.hayat = { ...bosHayatBonusu(), ...hayat };
  return s;
};

describe('hayat ağacı yapısı', () => {
  it('180 düğüm, 144 küçük, 36 büyük, hepsinin yazısı var', () => {
    expect([DAL_DUGUMLERI.length, new Set(DUGUMLER.map((d) => d.id)).size]).toEqual([180, 182]);
    expect(DAL_DUGUMLERI.filter((d) => d.tur === 'buyuk')).toHaveLength(36);
    for (const d of DUGUMLER) for (const ek of ['', '.aciklama']) expect(tr).toHaveProperty([`hayat.${d.bonus ?? 'kok'}${ek}`]);
  });
  it('toplam 3.300 öz', () => {
    expect(DUGUMLER.reduce((t, d) => t + d.oz * d.enCok, 0)).toBe(3300);
  });
  it('yerleşim: düğümler ve bağlantılar tasarımdaki gibi, hiçbiri üst üste binmez', () => {
    expect(BAGLANTILAR).toHaveLength(6 * 6 * 6);
    const uzak = (id: string) => Math.hypot(dugumBul(id)!.x, dugumBul(id)!.y);
    expect([uzak('savas.1.b'), uzak('savas.6.b')].map(Math.round)).toEqual([465, 2115]);
    expect(uzak('kesif.2.0')).toBeCloseTo(Math.hypot(580, 86));
    for (const a of DUGUMLER) for (const b of DUGUMLER) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(75);
  });
});

describe('düğüm alma', () => {
  it('kök, halka, 10 küçük seviye ve büyük düğüm sırası', async () => {
    const o = zengin();
    expect(o.dugumAl('savas.1.0')).toEqual({ tamam: false, hata: 'hata.kokGerek' });
    expect(o.acikYuva).toBe(1);
    expect(await komutUygula(o, { tur: 'dugumAl', id: 'kok' })).toEqual({ tamam: true });
    expect([o.acikYuva, o.durum.yasamOzu, o.durum.altin]).toEqual([2, 1e5 - 10, 1e12 - 5000]);
    expect(o.dugumAl('savas.2.0')).toEqual({ tamam: false, hata: 'hata.halkaKilitli' });
    expect(o.dugumAl('savas.1.2')).toEqual({ tamam: false, hata: 'hata.oncekiDugum' });
    for (let i = 0; i < 8; i++) expect(o.dugumAl(`savas.1.${i % 2}`).tamam).toBe(true);
    expect(o.dugumAl('savas.1.2').tamam).toBe(true);
    expect(o.dugumAl('savas.1.b')).toEqual({ tamam: false, hata: 'hata.oncekiDugum' }); // İki uzak küçük de gerekir
    expect(o.dugumAl('savas.1.3').tamam).toBe(true);
    expect(kosulEngeli({ ...o.durum.hayat, 'savas.1.0': 3 }, 'savas.1.b')).toBe('hata.kucukGerek');
    o.dugumAl('savas.1.0');
    expect(o.dugumAl('savas.1.0')).toEqual({ tamam: false, hata: 'hata.dugumDolu' });
    expect(o.dugumAl('savas.1.b').tamam).toBe(true);
    expect(o.dugumAl('savas.2.0').tamam).toBe(true);
    expect(o.dugumAl('kesif.2.0')).toEqual({ tamam: false, hata: 'hata.halkaKilitli' });
    expect(o.durum.yasamOzu).toBe(1e5 - 10 - 11 - 5 - 2);
  });
  it('öz ve altın yetmezse hiçbir şey harcanmaz, bilinmeyen düğüm reddedilir', () => {
    const o = kur({ yasamOzu: 9, altin: 1e6 });
    expect(o.dugumAl('kok')).toEqual({ tamam: false, hata: 'hata.ozYetmez' });
    o.durum.yasamOzu = 10;
    o.durum.altin = 4999;
    expect(o.dugumAl('kok')).toEqual({ tamam: false, hata: 'hata.altinYetmez' });
    for (const id of ['yok', '__proto__', 'constructor']) expect(o.dugumAl(id)).toEqual({ tamam: false, hata: 'hata.islemOlmadi' });
    expect([o.durum.yasamOzu, o.durum.altin, o.durum.hayat]).toEqual([10, 4999, {}]);
  });
  it('Taç bütün düğümleri ister, sonra Sonsuz Dal açılır', () => {
    const h = dolu();
    delete h['tac'];
    h['filo.6.3'] = 4;
    expect(kosulEngeli(h, 'tac')).toBe('hata.agacDolmadi');
    expect(kosulEngeli(h, 'sonsuz')).toBe('hata.tacGerek');
    h['filo.6.3'] = 5;
    const o = zengin(h);
    const once = o.ozellikler;
    expect([o.dugumAl('tac').tamam, o.dugumAl('sonsuz').tamam, o.dugumAl('sonsuz').tamam]).toEqual([true, true, true]);
    expect(o.ozellikler.saldiri / once.saldiri).toBeCloseTo(1.1 * 1.01);
    expect(o.ozellikler.kritikSansi / once.kritikSansi).toBeCloseTo(1.1);
    expect(dugumBedeli('sonsuz')).toEqual({ oz: 50, altin: 1e7 });
  });
  it('kök, puan verilmiş ikinci aktifi yeni yuvaya takar', () => {
    const o = kur({ altin: 5000, yasamOzu: 10, tecrube: { avci: seviyeEsigi(20) } });
    for (const id of ['seri_atis', 'can_1', 'cift_lazer'] as const) o.yetenekArtir(id);
    o.dugumAl('kok');
    expect(o.yetenek.yuvalar).toEqual(['seri_atis', 'cift_lazer']);
    expect(o.savas.yetenekGoruntusu).toHaveLength(2);
  });
});

describe('bonuslar', () => {
  it('dolu ağaç: ustalık küçükleri %10 güçlendirir, tablodaki toplamlar tutar', () => {
    const b = hayatBonusu(dolu());
    expect(b.saldiriOrani).toBeCloseTo(0.006 * 30 * 1.1);
    expect([b.cantaYeri, b.kapaliSaat, b.destekBaslangic, b.dalgaKalkani, b.normalStok, b.bossStok]).toEqual([80, 5, 25, 0.1, 2, 1]);
    const { ['savas.6.b']: _, ...ustasiz } = dolu();
    expect(hayatBonusu(ustasiz).saldiriOrani).toBeCloseTo(0.006 * 30);
    expect(hayatBonusu(ustasiz).canOrani).toBeCloseTo(0.01 * 30 * 1.1);
  });
  it('çanta 140, sandık 12/6, otomatik açma 10 dakika, iade ve destek ucuzlar', () => {
    const { depo } = kur({ hayat: dolu() });
    expect([depo.cantaYeri, depo.sinir('normal'), depo.sinir('boss'), depo.otomatikAralik]).toEqual([200, 12, 6, 600]);
    const o = kur({ hayat: { ...dolu() }, altin: 1500, materyal: { disli: 12 } });
    o.destekGelistir('tank');
    expect(o.durum.altin).toBeCloseTo(1500 * 0.33, 0);
  });
  it('kazanç: altın, boss, materyal, tecrübe ve kapalıyken 13 saat', () => {
    const b = { ...bosHayatBonusu(), altin: 0.1, bossAltin: 0.5, tecrube: 0.2, bossMateryal: 0.5 };
    const [az, cok] = [oldurmeKazanci(0, 'boss', () => 0.5), oldurmeKazanci(0, 'boss', () => 0.5, 0, b)];
    expect(cok.altin / az.altin).toBeCloseTo(1.65);
    expect(cok.tecrube / az.tecrube).toBeCloseTo(1.2);
    expect(oldurmeKazanci(0, 'boss', () => 0.4, 0, b).materyal.disli).toBe(2); // 1 × 1,5: yarısı şansa bağlı
    expect(az.materyal.disli).toBe(1);
    expect(bolumKazanci(0, [['suru']], 0, { ...bosHayatBonusu(), ciftAltin: 0.05 }).altin).toBeCloseTo(5 * 1.05);
    const d = { ...yeniDurum(0), kararli: { n: 3, sure: 60 }, hayat: dolu() };
    expect(kapaliKazancHesapla(d, 30 * 3600e3, rastgeleKur(1))!.sure).toBe(13 * 3600);
  });
  it('yenilince 1 bölüm geri', () => {
    const o = kur({ n: 7, enYuksek: 7, hayat: { 'dayaniklilik.4.b': 1 } });
    o.savas.sonuc = 'yenildi';
    for (let t = 0; t < 3; t += 0.05) o.ilerle(0.05);
    expect(o.durum.n).toBe(6);
  });
});

describe('savaştaki etkiler', () => {
  it('kalkan her dalgada dolar ve hasarı candan önce karşılar', () => {
    const s = savasKur({ dalgaKalkani: 0.1 }, { ...guclu, can: 1000, saldiri: 0 });
    s.ilerle(0.05);
    expect(s.kalkan).toBe(100);
    while (s.kalkan === 100) s.ilerle(0.05);
    expect([s.can, s.kalkan < 100]).toEqual([1000, true]);
  });
  it('dalganın ilk atışı kritik, sonrakiler normal', () => {
    const s = savasKur({ ilkAtisKritik: 1 }, { ...guclu, saldiri: 0.001 });
    const vuruslar = [];
    for (let i = 0; i < 120; i++) vuruslar.push(...s.ilerle(0.05).filter((o) => o.tur === 'vurus' && o.hedef > 0));
    expect(vuruslar.slice(0, 3).map((o) => o.tur === 'vurus' && o.kritik)).toEqual([true, false, false]);
  });
  it('ölümcül vuruşta 2 saniye dayanır, bölümde bir kez', () => {
    const s = savasKur({ dayanma: 2 }, { ...guclu, saldiri: 0, savunma: 0 });
    s.can = 0.001;
    let dayanma = 0;
    let an = 0;
    while (s.sonuc === 'suruyor' && s.sure < 60) {
      if (s.ilerle(0.05).some((o) => o.tur === 'dayanma')) [dayanma, an] = [dayanma + 1, s.sure];
      if (dayanma && s.sure - an < 1.9) expect(s.can).toBe(1);
    }
    expect([dayanma, s.sonuc]).toEqual([1, 'yenildi']);
    expect(s.sure - an).toBeGreaterThan(1.9);
  });
  it('dalga sonunda can yeniler', () => {
    const s = savasKur({ dalgaSifasi: 0.05 }, { ...guclu, saldiri: 1e9 });
    s.can = 5e8;
    while (s.dalga === 0) s.ilerle(0.05);
    expect(s.can / s.oyuncu.can).toBeCloseTo(0.55, 2);
  });
  it('zayıf düşmana ve bossun ilk 10 saniyesine fazla hasar, bosstan az hasar', () => {
    const vur = (h: Parameters<typeof savasKur>[0], canOrani: number) => {
      const s = savasKur(h, { ...guclu, saldiri: 0.001 });
      s.adminDalga(s.dalgaSayisi - 1);
      s.dusmanlar[0]!.can *= canOrani;
      for (;;) for (const o of s.ilerle(0.05)) if (o.tur === 'vurus' && o.hedef > 0) return o.hasar / 0.001;
    };
    expect([vur({}, 1), vur({ zayifHasar: 0.15 }, 0.2), vur({ zayifHasar: 0.15 }, 0.3), vur({ bossBaslangic: 0.2 }, 1)].map((x) => +x.toFixed(3)))
      .toEqual([1, 1.15, 1, 1.2]);
  });
});

describe('kayıt', () => {
  it('4. sürümden taşınınca seviye düşmez', () => {
    const { hayat: _, ...eski } = yeniDurum(5);
    const yeni = kayitCoz(JSON.stringify({ ...eski, surum: 4, tecrube: { avci: Math.round((eskiSeviyeEsigi(30) * 1.02 * 0.24) / 0.31) } }));
    expect(seviyeBul(yeni.tecrube.avci!)).toBe(30);
  });
  it('4. sürüm taşınır, ağaç saklanır, bozuk düğüm atılır', () => {
    const { hayat: _, ...eski } = yeniDurum(5);
    expect(kayitCoz(JSON.stringify({ ...eski, surum: 4, kokAcik: true })).hayat).toEqual({ kok: 1 });
    expect(kayitCoz(JSON.stringify({ ...yeniDurum(5), hayat: { kok: 1, 'savas.1.0': 3 } })).hayat).toEqual({ kok: 1, 'savas.1.0': 3 });
    expect(hayatCoz({ kok: 9, 'savas.1.0': 2.7, yok: 1, 'filo.1.0': 'x', 'filo.1.1': -2, tac: null })).toEqual({ kok: 1, 'savas.1.0': 2 });
  });
  it('admin ağacı doldurur, öz verir', () => {
    const o = kur();
    adminUygula(o, { is: 'agacDoldur' });
    expect(o.hayat.tumOzellikler).toBeCloseTo(0.1);
    adminUygula(o, { is: 'oz' });
    expect(o.durum.yasamOzu).toBe(500);
    expect(DALLAR).toHaveLength(6);
  });
});
