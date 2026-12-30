import { dusmanCan } from '../src/mantik/formuller';
import { afterEach, describe, expect, it, vi } from 'vitest';
import veri from '../src/veri/galaksi2.json';
import { galaksiKur, type Gecilenler } from '../src/mantik/galaksi2';
import tr from '../src/dil/tr.json';

const HEPSI = veri.gezegenler.map((g) => g.ad);
/** Oyunu, verilen gezegenler açıkmış gibi baştan yükler. `null`: 2. galaksi kapalı. */
async function dunya(acik: string[] | null) {
  vi.resetModules();
  const sahte = { ...veri, acik: acik !== null, gezegenler: veri.gezegenler.map((g) => ({ ...g, acik: !!acik?.includes(g.ad) })) };
  vi.doMock('../src/veri/galaksi2.json', () => ({ ...sahte, default: sahte }));
  const [bolum, kayit, { Oyun }, { YerelKaynak }, { rastgeleKur }, { cevirici }, siralama, seviye] = await Promise.all([
    import('../src/mantik/bolum'), import('../src/mantik/kayit'), import('../src/mantik/oyun'), import('../src/mantik/esyaKaynagi'),
    import('../src/mantik/rastgele'), import('../src/dil'), import('../src/mantik/siralama'), import('../src/mantik/esyaSeviyesi'),
  ]);
  const oyunKur = (d = kayit.yeniDurum(0)) => new Oyun(d, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'y'));
  const ac = (metin: string) => oyunKur(kayit.kayitCoz(metin));
  /** Zor Boşluk Efendisi yenilmiş kayıt. */
  const bitmis = () => ac(JSON.stringify({ ...kayit.yeniDurum(0), n: 149, enYuksek: 149, yenilenBosslar: [149] }));
  type O = ReturnType<typeof oyunKur>;
  /** Oynanan bölümü kazandırır ve sonrakine geçirir. */
  const kazan = (o: O) => {
    const savas = (o as unknown as { savas: { sonuc: string; ilerle: () => object[]; bitti: () => boolean } }).savas;
    savas.ilerle = () => { savas.sonuc = 'kazandi'; return []; };
    savas.bitti = () => savas.sonuc === 'kazandi';
    o.ilerle(0.05);
    for (let i = 0; i < 200; i++) if ((o.ilerle(0.05), (o as unknown as { savas: object }).savas !== savas)) return;
    throw new Error('bölüm geçmedi');
  };
  return { ...bolum, ...kayit, ...siralama, ...seviye, oyunKur, ac, bitmis, kazan, tr: cevirici('tr'), en: cevirici('en') };
}
afterEach(() => { vi.doUnmock('../src/veri/galaksi2.json'); vi.resetModules(); });

describe('2. galaksinin yapısı', () => {
  it('sıra: önce bütün yüzeyler, sonra tüneller, sonra çekirdekler ve gezegen savaşları', async () => {
    const w = await dunya(['organix', 'buz']);
    expect(w.Galaksi2.bloklar.map((b) => [b.gezegen, b.asama, b.bas, b.adet])).toEqual([
      ['organix', 'yuzey', 150, 10], ['buz', 'yuzey', 160, 10], ['organix', 'tuneller', 170, 10], ['buz', 'tuneller', 180, 10],
      ['organix', 'cekirdek', 190, 11], ['buz', 'cekirdek', 201, 11],
    ]);
    expect((await dunya(['organix'])).Galaksi2.son).toBe(181);
    expect((await dunya(HEPSI)).Galaksi2.son).toBe(305);
  });
  it('1. galaksinin numaraları değişmez, yerler numaraya ve geri çevrilir', async () => {
    const w = await dunya(HEPSI);
    expect(w.BOLUM_SAYISI).toBe(150);
    expect(w.bolumBul(149)).toEqual({ n: 149, sektor: 5, zorluk: 3, bolum: 10, tur: 'boss' });
    for (let n = 150; n < w.Galaksi2.son; n++) expect(w.Galaksi2.no(w.Galaksi2.yer(n))).toBe(n);
    for (const y of [null, { gezegen: 'mars', asama: 'yuzey', bolum: 1 }, { gezegen: 'buz', asama: 'yuzey', bolum: 11 }, { gezegen: 'buz', asama: 'yuzey', bolum: 1.5 }]) expect(w.Galaksi2.no(y)).toBeNull();
  });
  it('adlar tr ve en', async () => {
    const w = await dunya(['organix']);
    expect([156, 166, 176, 180].map((n) => w.bolumAdi(n, w.tr))).toEqual(['Yüzey · Organix 7', 'Tüneller · Organix 7', 'Çekirdek · Organix 7', 'Organix savaşı']);
    expect([156, 166, 176].map((n) => w.bolumYazisi(n, w.tr))).toEqual(['Y1-7', 'T1-7', 'Ç1-7']);
    expect([156, 166, 176].map((n) => w.bolumYazisi(n, w.en))).toEqual(['S1-7', 'T1-7', 'C1-7']);
    expect([w.bolumAdi(6, w.tr), w.bolumYazisi(149, w.tr)]).toEqual(['Kolay · Hurda 7', 'Z5-10']);
  });
});

describe('ilerleme', () => {
  it('Zor Boşluk Efendisi yenilmeden açılmaz, yenilince Yüzey 1 açılır', async () => {
    const w = await dunya(['organix']);
    const o = w.oyunKur();
    o.durum.enYuksek = 149;
    expect(o.bolumSec(150)).toEqual({ tamam: false, hata: 'hata.bolumKilitli' });
    const b = w.bitmis();
    expect(b.durum.galaksi2).toEqual({ organix: { yuzey: 0 } });
    expect([b.bolumSec(151).tamam, b.bolumSec(150).tamam, b.durum.n]).toEqual([false, true, 150]);
  });
  it('Organix baştan sona geçilir, sonunda gezegen savaşında durur', async () => {
    const w = await dunya(['organix']);
    const o = w.bitmis();
    w.kazan(o); // 149'u yeniden kazanan 2. galaksiye geçer
    const yol = [o.durum.n];
    for (let i = 0; i < 31; i++) { w.kazan(o); yol.push(o.durum.n); }
    expect(yol).toEqual([...Array.from({ length: 31 }, (_, i) => 150 + i), 180]);
    expect(o.durum.galaksi2).toEqual({ organix: { yuzey: 10, tuneller: 10, cekirdek: 11 } });
    expect([o.durum.enYuksek, w.enIleriBolum(o.durum)]).toEqual([149, 180]);
  });
  it('yenilgi aşamanın başından geriye düşürmez, gezegen savaşı 9. bölüme döndürür', async () => {
    const w = await dunya(['organix']);
    expect([w.yenilgiBolumu(160, 1), w.yenilgiBolumu(165, 1), w.yenilgiBolumu(180, 1), w.yenilgiBolumu(20, 1)]).toEqual([160, 164, 178, 20]);
  });
  it('kapalıyken hiçbir şey değişmez: son boss yenilince oyuncu yerinde kalır', async () => {
    const w = await dunya(null);
    const o = w.bitmis();
    w.kazan(o);
    expect([o.durum.n, o.durum.enYuksek, o.durum.galaksi2, w.Galaksi2.son]).toEqual([149, 149, {}, 150]);
    expect(w.enIleriBolum(o.durum)).toBe(149);
  });
  it.each([[null, 149, []], [['organix'], 150, ['galaksiAcildi']]] as const)('Zor Boşluk Efendisi ilk kez yenilir (açık: %s)', async (acik, sonra, olaylar) => {
    const w = await dunya(acik && [...acik]);
    const o = w.oyunKur();
    o.bolumeGit(149);
    const { savas } = o as unknown as { savas: { sonuc: string; ilerle: () => object[]; bitti: () => boolean } };
    let ilk = true;
    savas.ilerle = () => { savas.sonuc = 'kazandi'; const x = ilk ? [{ tur: 'olum', hedef: 1, tip: 'boss' }] : []; ilk = false; return x; };
    savas.bitti = () => true;
    expect(o.ilerle(0.05).filter((x) => /Acildi|turBitti/.test(x.tur)).map((x) => x.tur)).toEqual(olaylar);
    expect(o.durum.enYuksek).toBe(149);
    for (let i = 0; i < 200 && (o as unknown as { savas: object }).savas === savas; i++) o.ilerle(0.05);
    expect(o.durum.n).toBe(sonra);
  });
});

describe('kayıt yeni gezegene dayanır', () => {
  it('2. galaksideki yer, son kazanılan bölüm ve öteki sınıfların yeri geri gelir', async () => {
    const w = await dunya(['organix']);
    const o = w.bitmis();
    for (let i = 0; i < 14; i++) w.kazan(o);
    o.durum.sinifBolumu = { muhafiz: 152, bombaci: 40 };
    const d = w.kayitCoz(w.kayitMetni(o.durum));
    expect([d.n, d.kararli?.n, d.sinifBolumu, d.galaksi2]).toEqual([163, 162, { muhafiz: 152, bombaci: 40 }, { organix: { yuzey: 10, tuneller: 3 } }]);
    expect(JSON.parse(w.kayitMetni(o.durum))).toMatchObject({ n: 149, yerler: { n: { gezegen: 'organix', asama: 'tuneller', bolum: 4 } } });
  });
  it('Organix’i bitirmiş kayda 2. gezegen eklenir', async () => {
    const eski = await dunya(['organix']);
    const o = eski.bitmis();
    for (let i = 0; i < 32; i++) eski.kazan(o);
    const metin = eski.kayitMetni(o.durum);

    const w = await dunya(['organix', 'buz']);
    const y = w.ac(metin);
    expect(w.Galaksi2.yer(y.durum.n)).toEqual({ gezegen: 'organix', asama: 'cekirdek', bolum: 11 });
    expect(y.durum.galaksi2).toEqual({ organix: { yuzey: 10, tuneller: 10, cekirdek: 11 }, buz: { yuzey: 0 } });
    for (const b of w.Galaksi2.bloklar) for (let n = b.bas; n < b.bas + b.adet; n++) expect(w.bolumAcik(y.durum, n)).toBe(b.gezegen === 'organix' || n === 160);
    w.kazan(y); // Savaşı yeniden kazanınca yeni gezegene geçer
    expect(w.Galaksi2.yer(y.durum.n)).toEqual({ gezegen: 'buz', asama: 'yuzey', bolum: 1 });
    for (let i = 0; i < 10; i++) w.kazan(y); // Bitmiş Organix tünellerini atlar
    expect(w.Galaksi2.yer(y.durum.n)).toEqual({ gezegen: 'buz', asama: 'tuneller', bolum: 1 });
  });
  it('yarıda kalanın açılmış aşaması kapanmaz', async () => {
    const eski = await dunya(['organix']);
    const o = eski.bitmis();
    for (let i = 0; i < 11; i++) eski.kazan(o); // Tüneller 1 açıldı, geçilmedi
    const w = await dunya(HEPSI);
    const y = w.ac(eski.kayitMetni(o.durum));
    expect(w.Galaksi2.yer(y.durum.n)).toEqual({ gezegen: 'organix', asama: 'tuneller', bolum: 1 });
    expect(y.durum.galaksi2).toEqual({ organix: { yuzey: 10, tuneller: 0 }, buz: { yuzey: 0 } });
    w.kazan(y);
    expect(w.Galaksi2.yer(y.durum.n)).toEqual({ gezegen: 'organix', asama: 'tuneller', bolum: 2 });
  });
  it('5 gezegen sırayla biter', async () => {
    const w = await dunya(HEPSI);
    const o = w.bitmis();
    const yol: number[] = [];
    for (let i = 0; i < 155; i++) { w.kazan(o); yol.push(o.durum.n); }
    expect(yol).toEqual(Array.from({ length: 155 }, (_, i) => 150 + i));
  });
  it('bozuk yer ve ilerleme oyunu bozmaz', async () => {
    const w = await dunya(['organix']);
    const d = { ...w.yeniDurum(0), n: 149, enYuksek: 149, yenilenBosslar: [149] };
    const bozuk = { galaksi2: { mars: { yuzey: 5 }, organix: { yuzey: 99, tuneller: 'x' } }, yerler: { n: { gezegen: 'organix', asama: 'cekirdek', bolum: 3 } } };
    const y = w.ac(JSON.stringify({ ...d, ...bozuk }));
    expect([y.durum.n, y.durum.galaksi2]).toEqual([149, { organix: { yuzey: 10, tuneller: 0 } }]);
    expect(w.kayitCoz(JSON.stringify({ ...w.yeniDurum(0), ...bozuk })).n).toBe(0);
  });
});

describe('sıralama', () => {
  it('2. galaksi 1. galaksinin üstündedir, puan yeni gezegende anlamını korur', async () => {
    const bir = await dunya(['organix']);
    const puanlar = Array.from({ length: bir.Galaksi2.son }, (_, n) => bir.bolumPuani(n));
    expect(puanlar.slice(0, 150)).toEqual(Array.from({ length: 150 }, (_, n) => n + 1));
    expect(puanlar.every((p, i) => bir.puanGecerli(p) && (i === 0 || p > puanlar[i - 1]!))).toBe(true);
    const adlar = puanlar.map((p) => bir.puanAdi(p, bir.tr));
    const bes = await dunya(HEPSI);
    expect(puanlar.map((p) => bes.puanAdi(p, bes.tr))).toEqual(adlar);
    const hepsi = Array.from({ length: bes.Galaksi2.son }, (_, n) => bes.bolumPuani(n));
    expect(hepsi.every((p, i) => i === 0 || p > hepsi[i - 1]!)).toBe(true);
    expect([0, 151, 200, 211, 511, 1e6, NaN].map(bes.puanGecerli)).toEqual(Array(7).fill(false));
  });
  it('2. galaksideki oyuncunun skoru gider ve şüpheli sayılmaz', async () => {
    const w = await dunya(['organix']);
    const o = w.bitmis();
    for (let i = 0; i < 8; i++) w.kazan(o);
    const { istatistik } = o.durum;
    expect(istatistik.sinif.avci?.bolum).toBe(208);
    expect(w.supheler(istatistik, Date.now()).filter((x) => x.includes('bölüm'))).toEqual([]);
    expect(w.skorlar(o.durum).find((s) => s.liste === 'bolum')?.puan).toBe(208_000);
  });
});

describe('harita', () => {
  const kur = (acik: number) => galaksiKur({ ...veri, acik: true, gezegenler: veri.gezegenler.map((g, i) => ({ ad: g.ad, acik: i < acik })) }, 150);
  it('aşama satırları yalnızca açık gezegenleri sayar, gezegen savaşı bölüm sayılmaz', () => {
    const satir = (g: number, k: Gecilenler) => kur(g).asamaDurumlari(k).map((s) => [s.acik, s.gecilen, s.toplam, s.bitti]);
    expect(satir(1, { organix: { yuzey: 10, tuneller: 4 } })).toEqual([[true, 10, 10, true], [true, 4, 10, false], [false, 0, 10, false]]);
    expect(satir(1, { organix: { yuzey: 10, tuneller: 10, cekirdek: 11 } })[2]).toEqual([true, 10, 10, true]);
    expect(satir(2, { organix: { yuzey: 10 }, buz: { yuzey: 3 } })[0]).toEqual([true, 13, 20, false]);
  });
  it('gezegen son aşaması açılınca çatlar, savaşı kazanılınca enkaz olur', () => {
    const hal = (o: Record<string, number>) => kur(1).gezegenHali({ organix: o }, 'organix');
    expect([hal({}), hal({ yuzey: 10, tuneller: 9 }), hal({ cekirdek: 0 }), hal({ cekirdek: 10 }), hal({ cekirdek: 11 })]).toEqual(['saglam', 'saglam', 'catlak', 'catlak', 'enkaz']);
  });
  it('açık gezegenin her aşamasının yaratıkları ve adları vardır', () => {
    for (const g of veri.gezegenler.filter((x) => x.acik)) for (const a of veri.asamalar) {
      const liste = (g.yaratiklar as Record<string, string[]>)[a]!;
      expect(liste.length).toBeGreaterThan(0);
      for (const y of liste) expect(tr).toHaveProperty([`yaratik.${y}`]);
    }
  });
});

it('2. galakside düşman daha yavaş güçlenir, Kara Delik dalgası değişmez', () => {
  const artis = (a: number, b: number) => dusmanCan(b, 'suru') / dusmanCan(a, 'suru');
  expect(artis(150, 160)).toBeGreaterThan(1);
  expect(artis(150, 160)).toBeLessThan(artis(130, 140));
  expect(dusmanCan(160, 'suru', 0, true) / dusmanCan(140, 'suru', 0, true)).toBeCloseTo(artis(120, 140));
});
