import { describe, expect, it } from 'vitest';
import veri from '../src/veri/korsan.json';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { korsanBoya } from '../src/cizim/korsanKaplama';
import { gelisDakikasi, gemiCani, gemiSec, korsanCoz, korsanEsyaSeviyesi, korsanParcasi, korsanSandigi, ortalamaHasar, yeniKorsan, type KorsanGemisi } from '../src/mantik/korsan';
import { Oyun, type OyunOlayi } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';

const oyunKur = (tohum = 1) => {
  let no = 0;
  return new Oyun(yeniDurum(0), rastgeleKur(tohum), new YerelKaynak(rastgeleKur(tohum + 1), () => `e${no++}`));
};
const avci = (seviye: number) => ({ sinif: 'avci' as const, seviye });
const yurut = (oyun: Oyun, sn: number, dur: (o: OyunOlayi) => boolean = () => false) => {
  const olaylar: OyunOlayi[] = [];
  for (let t = 0; t < sn; t += 0.05) {
    const yeni = oyun.ilerle(0.05);
    olaylar.push(...yeni);
    if (yeni.some(dur)) break;
  }
  return olaylar;
};

describe('Geminin gelişi', () => {
  it('3 dakikadan önce ve 12 dakikadan sonra gelmez, en çok 4 dakika çevresindedir', () => {
    const r = rastgeleKur(5);
    const d = Array.from({ length: 20_000 }, () => gelisDakikasi(r));
    expect(Math.min(...d)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...d)).toBeLessThanOrEqual(12);
    expect(d.reduce((a, b) => a + b) / d.length).toBeCloseTo((3 + 12 + 4) / 3, 1);
    const say = (a: number, b: number) => d.filter((x) => x >= a && x < b).length;
    expect(say(3.5, 4.5)).toBeGreaterThan(say(6, 7));
  });
  it('gemiler tablodaki şansla gelir', () => {
    const r = rastgeleKur(6);
    const say: Partial<Record<KorsanGemisi, number>> = {};
    for (let i = 0; i < 20_000; i++) { const g = gemiSec(r); say[g] = (say[g] ?? 0) + 1; }
    for (const [ad, g] of Object.entries(veri.gemiler)) expect(say[ad as KorsanGemisi]! / 20_000).toBeCloseTo(g.sans, 1);
  });
  it('gemi seviyeyle güçlenir, para ve süre değişmez', () => {
    expect(ortalamaHasar('mekik', avci(50))).toBeGreaterThan(ortalamaHasar('mekik', avci(25)));
    expect(ortalamaHasar('mekik', avci(99))).toBeGreaterThanOrEqual(ortalamaHasar('mekik', avci(95)));
    expect(gemiCani('mekik', avci(40), 1) / gemiCani('mekik', avci(40), 0)).toBeCloseTo(1.45 / 0.55, 5);
  });
});

describe('Av', () => {
  it('normal savaş bekler, çıkınca kaldığı yerden sürer, kazanç gelmez', () => {
    const oyun = oyunKur();
    yurut(oyun, 3);
    const { savas } = oyun;
    const once = { altin: oyun.durum.altin, xp: { ...oyun.durum.tecrube }, n: oyun.durum.n, sure: savas.sure };
    expect(oyun.avBaslat().tamam).toBe(true);
    expect(oyun.goruntu().av).toMatchObject({ asama: 'bekle', an: 0, gemi: null, yaklasiyor: false });
    yurut(oyun, 700);
    expect({ altin: oyun.durum.altin, xp: oyun.durum.tecrube, n: oyun.durum.n, sure: savas.sure }).toEqual(once);
    oyun.avdanCik();
    expect(oyun.goruntu().av).toBeNull();
    yurut(oyun, 1);
    expect(oyun.savas).toBe(savas);
    expect(savas.sure).toBeGreaterThan(once.sure);
  });
  it('gemi yerini alana kadar vurulmaz, ateş etmez, patlayınca para verir', () => {
    const oyun = oyunKur();
    oyun.avBaslat();
    const av = oyun.av!.av!;
    av.hemen('mekik');
    const giris = yurut(oyun, veri.sure.uyari + veri.sure.cikis - 0.2);
    expect(av.asama).toBe('cikis');
    expect(giris.some((o) => o.tur === 'vurus' || o.tur === 'atis')).toBe(false);
    yurut(oyun, 0.4);
    expect(av.asama).toBe('savas');
    oyun.av!.dusmanlar[0]!.can = 0.01;
    const son = yurut(oyun, 8, (o) => o.tur === 'korsanPatladi');
    expect(son).toContainEqual({ tur: 'korsanPatladi', gemi: 'mekik', para: 5 });
    expect(oyun.av!.can).toBe(oyun.av!.oyuncu.can);
    expect(oyun.durum.korsan).toMatchObject({ para: 5, toplam: 5, avlar: { mekik: 1 } });
    yurut(oyun, veri.sure.patlama + 0.1);
    expect(oyun.goruntu().av).toMatchObject({ asama: 'bekle', gemi: null });
  });
  it('süre dolunca kaçar ve hiçbir şey vermez', () => {
    const oyun = oyunKur();
    oyun.avBaslat();
    oyun.av!.av!.hemen('amiral');
    yurut(oyun, veri.sure.uyari + veri.sure.cikis + 0.1);
    oyun.av!.dusmanlar[0]!.can = 1e15;
    const olaylar = yurut(oyun, 26);
    expect(olaylar).toContainEqual({ tur: 'korsanKacti', gemi: 'amiral' });
    expect(oyun.av!.dusmanlar).toHaveLength(0);
    expect(oyun.durum.korsan.para).toBe(0);
    expect(oyun.av!.sonuc).toBe('suruyor');
  });
  it('DLC uyarısı gemiden en çok 3 dakika önce çıkar, DLC yoksa çıkmaz', () => {
    for (const dlc of [true, false]) {
      const oyun = oyunKur(9);
      oyun.korsanDlc = dlc;
      oyun.avBaslat();
      let an = 0, uyari: number | null = null;
      while (oyun.goruntu().av!.asama === 'bekle') {
        oyun.ilerle(0.05);
        an += 0.05;
        if (uyari === null && oyun.goruntu().av!.yaklasiyor) uyari = an;
      }
      if (dlc) expect(an + veri.sure.uyari - uyari!).toBeCloseTo(180, 0);
      else expect(uyari).toBeNull();
    }
  });
  it('Yıldız Yiyen, Kara Delik ve terfi avı bitirir, sınıf ve destek seçimi sürdürür', () => {
    const oyun = oyunKur();
    oyun.avBaslat();
    oyun.kapiBaslat(1);
    expect(oyun.av).toBeNull();
    expect(oyun.avBaslat().tamam).toBe(false);
    oyun.kapi = null;
    oyun.avBaslat();
    oyun.destekSec(['tank', 'sifaci']);
    expect(oyun.av!.destekler).toEqual(['tank', 'sifaci']);
    oyun.dunyaBaslat({ can: 100, kalan: 100 }, 1);
    expect(oyun.av).toBeNull();
  });
  it('saatlik sınırı aşan para sayılmaz', () => {
    const oyun = oyunKur();
    oyun.avBaslat();
    for (let i = 0; i < 12; i++) {
      oyun.av!.av!.hemen('amiral');
      yurut(oyun, veri.sure.uyari + veri.sure.cikis + 0.1);
      oyun.av!.dusmanlar[0]!.can = 0.01;
      yurut(oyun, 8, (o) => o.tur === 'korsanPatladi');
      yurut(oyun, 2);
    }
    expect(oyun.durum.korsan.para).toBe(veri.saatlikSinir);
  });
});

describe('Korsan kaydı', () => {
  it('kayda yazılır, eski kayıt boş başlar, bozuk değer sıfırlanır', () => {
    const d = yeniDurum(0);
    d.korsan.para = 42;
    d.korsan.toplam = 50;
    d.korsan.kalici.push('iz');
    expect(kayitCoz(JSON.stringify(d)).korsan).toEqual(d.korsan);
    expect(korsanCoz(undefined)).toEqual(yeniKorsan());
    expect(korsanCoz({ para: -5, avlar: { mekik: 'x' }, alinan: { yasamOzu: 999 }, kalici: ['yok'], yagma: NaN })).toEqual({ ...yeniKorsan(), alinan: { ...yeniKorsan().alinan, yasamOzu: 10 } });
  });
});

describe('Mağaza', () => {
  const PAZARTESI = Date.UTC(2026, 11, 28, 6); // 09.00 Türkiye
  const zengin = (para = 10_000) => {
    const o = oyunKur();
    o.hurdaciSaati = () => PAZARTESI;
    o.durum.korsan.para = para;
    return o;
  };
  it('para ve ürün birlikte değişir, çift tıklamanın ikincisi almaz', () => {
    const o = zengin();
    const oz = o.durum.yasamOzu;
    expect(o.korsandanAl({ urun: 'yasamOzu', kalan: 10 }).tamam).toBe(true);
    expect(o.korsandanAl({ urun: 'yasamOzu', kalan: 10 }).tamam).toBe(false);
    expect([o.durum.yasamOzu - oz, o.durum.korsan.para, o.durum.korsan.alinan.yasamOzu]).toEqual([1, 9940, 1]);
  });
  it('stok biter, pazartesi 09.00\'da dolar, geri alınan saatle dolmaz', () => {
    const o = zengin();
    let an = PAZARTESI - 1000;
    o.hurdaciSaati = () => an;
    expect(o.korsandanAl({ urun: 'amiralSandigi', kalan: 1 }).tamam).toBe(true);
    expect(o.korsandanAl({ urun: 'amiralSandigi', kalan: 0 }).tamam).toBe(false);
    an += 1000;
    expect(o.korsandanAl({ urun: 'amiralSandigi', kalan: 1 }).tamam).toBe(true);
    an -= 5 * 86_400_000;
    expect(o.korsandanAl({ urun: 'amiralSandigi', kalan: 1 }).tamam).toBe(false);
    expect(o.korsanGoruntusu().alinan.amiralSandigi).toBe(1);
  });
  it('sunucunun saati bilinmiyorsa haftalık ürün satılmaz, kalıcı satılır', () => {
    const o = zengin();
    o.hurdaciSaati = () => null;
    expect(o.korsandanAl({ urun: 'veriKarti', kalan: 10 }).tamam).toBe(false);
    expect(o.korsandanAl({ urun: 'unvan' }).tamam).toBe(true);
    expect(o.korsandanAl({ urun: 'unvan' }).tamam).toBe(false);
    expect(o.durum.korsan.para).toBe(8500);
  });
  it('para ya da çanta yetmezse hiçbir şey değişmez', () => {
    const yoksul = zengin(99);
    expect(yoksul.korsandanAl({ urun: 'korsanSandigi', kalan: 5 }).tamam).toBe(false);
    expect([yoksul.durum.korsan.para, yoksul.durum.canta.length]).toEqual([99, 0]);
    const dolu = zengin();
    Object.defineProperty(dolu.depo, 'cantaDolu', { value: true });
    expect(dolu.korsandanAl({ urun: 'korsanSandigi', kalan: 5 }).tamam).toBe(false);
    expect(dolu.durum.korsan.para).toBe(10_000);
  });
  it('sandıklar Epik ve Efsanevi, seçilen parça Efsanevi Korsan, hepsi satılamaz', () => {
    const r = rastgeleKur(3);
    const silah = [{ anaSilah: 'plazmaTopu', yanSilah: 'fuze' }];
    const liste = Array.from({ length: 4000 }, () => korsanSandigi('korsanSandigi', 24, silah, r));
    expect(new Set(liste.map((e) => e.nadirlik))).toEqual(new Set([3, 4]));
    expect(liste.filter((e) => e.nadirlik === 4).length / 4000).toBeCloseTo(0.15, 1);
    expect(liste.every((e) => e.bagli && !e.satilabilir)).toBe(true);
    expect(korsanSandigi('amiralSandigi', 24, silah, r).nadirlik).toBe(4);
    expect(korsanParcasi('zirh', 24, silah[0]!, r)).toMatchObject({ yuva: 'zirh', nadirlik: 4, set: 'korsan', bagli: true, seviye: 24 });
    expect(korsanParcasi('anaSilah', 24, silah[0]!, r)).toMatchObject({ model: 'plazmaTopu', set: null });
  });
  it('eşya, en yüksek geminin takabileceğinden yüksek seviyede olmaz', () => {
    for (const sv of [1, 20, 50, 95]) expect(korsanEsyaSeviyesi(149, sv)).toBeLessThanOrEqual(sv);
    expect(korsanEsyaSeviyesi(149, 99)).toBe(95);
    expect(korsanEsyaSeviyesi(0, 99)).toBe(1);
  });
  it('Yağma Kartı normal savaşta %50 artırır ve azalır, avda azalmaz', () => {
    const kazan = (kart: boolean) => {
      const o = zengin();
      if (kart) o.korsandanAl({ urun: 'yagmaKarti', kalan: 5 });
      const altin = yurut(o, 60).flatMap((x) => (x.tur === 'altin' ? [x.miktar] : []));
      return { o, altin };
    };
    const [duz, kartli] = [kazan(false), kazan(true)];
    expect(kartli.altin[0]! / duz.altin[0]!).toBeCloseTo(1.5, 5);
    const kalan = kartli.o.durum.korsan.yagma;
    expect(kalan).toBeCloseTo(4 * 3600 - 60, 0);
    kartli.o.avBaslat();
    yurut(kartli.o, 30);
    expect(kartli.o.durum.korsan.yagma).toBe(kalan);
  });
  it('Amiral Gemisi\'nin sandığı açılır, çanta doluysa bekler', () => {
    const o = zengin();
    o.durum.korsan.sandik = 1;
    let dolu = true;
    Object.defineProperty(o.depo, 'cantaDolu', { get: () => dolu });
    o.ilerle(0.05);
    expect(o.durum.korsan.sandik).toBe(1);
    dolu = false;
    expect(o.ilerle(0.05).some((x) => x.tur === 'korsanEsyasi')).toBe(true);
    expect([o.durum.korsan.sandik, o.durum.canta.at(-1)!.bagli]).toEqual([0, true]);
  });
});
it('kaplama saydamlığa dokunmaz, canlı rengi kızartır, gövdeyi metal yapar', () => {
  const p = new Uint8ClampedArray([...Array(9).fill([200, 200, 205, 255]).flat(), 40, 120, 255, 200]);
  korsanBoya(p);
  expect(p[0]! - p[2]!).toBeLessThan(60);
  expect(p[36]!).toBeGreaterThan(2 * p[37]!);
  expect([p[3], p[39]]).toEqual([255, 200]);
});
