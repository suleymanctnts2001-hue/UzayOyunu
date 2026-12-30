import { describe, expect, it } from 'vitest';
import veri from '../src/veri/korsan.json';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { gelisDakikasi, gemiCani, gemiSec, korsanCoz, ortalamaHasar, yeniKorsan, type KorsanGemisi } from '../src/mantik/korsan';
import { Oyun, type OyunOlayi } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';

const oyunKur = (tohum = 1) => {
  let no = 0;
  return new Oyun(yeniDurum(0), rastgeleKur(tohum), new YerelKaynak(rastgeleKur(tohum + 1), () => `e${no++}`));
};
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
    expect(ortalamaHasar(50)).toBeGreaterThan(ortalamaHasar(25));
    expect(ortalamaHasar(99)).toBeGreaterThanOrEqual(ortalamaHasar(95));
    expect(gemiCani('mekik', 40, 1) / gemiCani('mekik', 40, 0)).toBeCloseTo(1.3 / 0.7, 5);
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
