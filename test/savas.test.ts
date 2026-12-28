import { describe, expect, it } from 'vitest';
import tr from '../src/dil/tr.json';
import { bolumBul, bolumYazisi, yenilgiBolumu } from '../src/mantik/bolum';
import { alinanHasar, dusmanCan, type Ozellikler } from '../src/mantik/formuller';
import { beklenenOzellikler, beklenenSeviye } from '../src/mantik/gelisimProfili';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import veri from '../src/veri/savas.json';
import sektorler from '../src/veri/sektorler.json';
import siniflar from '../src/veri/siniflar.json';

const temel: Ozellikler = siniflar.avci.temel;
const olumsuz: Ozellikler = { ...temel, can: 1e9, kritikSansi: 0 };
const yurut = (s: Savas, saniye: number) => {
  const olaylar = [];
  for (let t = 0; t < saniye && s.sonuc === 'suruyor'; t += 0.05) olaylar.push(...s.ilerle(0.05));
  return olaylar;
};

describe('bölümler', () => {
  it('numara ve oda türü', () => {
    expect([0, 9, 19, 29].map(bolumYazisi)).toEqual(['1-1-1', '1-1-10', '1-2-10', '1-3-10']);
    expect([0, 9, 19, 29].map((n) => bolumBul(n).tur)).toEqual(['normal', 'miniboss', 'miniboss', 'boss']);
  });
  it('yenilince 2 geri, zorluğun başından geriye değil', () => {
    expect([0, 1, 5, 9, 10, 11, 12, 29].map((n) => yenilgiBolumu(n, 2))).toEqual([0, 0, 3, 7, 10, 10, 10, 27]);
  });
  it('her normal bölüm 3 dalga ve 12 düşmandır', () => {
    expect(veri.dalgalar).toHaveLength(9);
    for (const b of veri.dalgalar) expect(b.map((d) => d.length)).toEqual([4, 4, 4]);
  });
  it('her bossun adı dil dosyasında var', () => {
    for (const s of sektorler) for (const b of [s.miniboss, s.boss]) expect(tr).toHaveProperty([`dusman.${b.ad}`]);
  });
});

describe('formüller', () => {
  it('can ve savunma', () => {
    expect(dusmanCan(0, 'suru')).toBe(20);
    expect(dusmanCan(10, 'agir')).toBeCloseTo(80 * 1.03 ** 10);
    expect(dusmanCan(0, 'suru', 2)).toBeCloseTo(22);
    expect(alinanHasar(30, 10, 0)).toBe(15);
  });
  it('beklenen seviye tabloyla uyuşur', () => {
    expect([0, 29, 59, 149].map(beklenenSeviye)).toEqual([1, 35, 55, 99]);
  });
});

describe('savaş', () => {
  it('aynı tohum aynı sonucu verir', () => {
    const oyna = () => {
      const s = new Savas(4, beklenenOzellikler(temel, 4), rastgeleKur(7));
      yurut(s, 300);
      return [s.sonuc, s.sure, s.can];
    };
    expect(oyna()).toEqual(oyna());
  });
  it('12 düşman ölünce kazanılır', () => {
    const s = new Savas(0, olumsuz, rastgeleKur(1));
    expect(yurut(s, 300).filter((o) => o.tur === 'olum')).toHaveLength(12);
    expect(s.sonuc).toBe('kazandi');
  });
  it('can bitince yenilir ve can eksiye düşmez', () => {
    const s = new Savas(0, { ...temel, can: 5, saldiri: 0.001 }, rastgeleKur(1));
    yurut(s, 60);
    expect([s.sonuc, s.can]).toEqual(['yenildi', 0]);
  });
  it('kritik vuruş kritik hasarı kadar çarpar, kaçınma hasarı siler', () => {
    const s = new Savas(29, { ...olumsuz, kritikSansi: 1, kacinma: 1 }, rastgeleKur(1));
    const olaylar = yurut(s, 10);
    const vuruslar = olaylar.filter((o) => o.tur === 'vurus');
    expect(vuruslar.length).toBeGreaterThan(5);
    for (const v of vuruslar) expect(v).toMatchObject({ hasar: 18, kritik: true });
    expect(olaylar.some((o) => o.tur === 'kacinma')).toBe(true);
  });
  it('elit, yanındakilerin hasarını %20 artırır ama kendisininkini artırmaz', () => {
    const s = new Savas(4, { ...olumsuz, saldiri: 1e-9 }, rastgeleKur(1));
    s.dalga = 2;
    s.dusmanlar = [];
    s['dalgaGetir']();
    const hasarlar = new Map<number, number>();
    for (let i = 0; i < 100; i++) {
      s.ilerle(0.05);
      for (const m of s.mermiler) if (m.kaynak !== 0) hasarlar.set(m.kaynak, m.hasar);
    }
    for (const d of s.dusmanlar) expect(hasarlar.get(d.id)! / d.saldiri).toBeCloseTo(d.tip === 'elit' ? 1 : 1.2);
  });
});

describe('boss mekanikleri', () => {
  it('Demirdiş 1. zorlukta 1, 2. zorlukta 2 mekanik kullanır', () => {
    const mekanik = (n: number) => new Savas(n, temel, rastgeleKur(1)).bossMekanikleri;
    expect(mekanik(9)).toEqual(['ofke']);
    expect(mekanik(19)).toEqual(['ofke', 'hurdaZirhi']);
  });
  it('hurda zırhı hasarı yarıya indirir', () => {
    const s = new Savas(19, olumsuz, rastgeleKur(1));
    const zirhli = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const durum = s.bossDurumlari.includes('hurdaZirhi');
      for (const o of s.ilerle(0.05)) {
        if (o.tur === 'vurus' && o.hedef !== 0 && durum && s.bossDurumlari.includes('hurdaZirhi')) zirhli.add(o.hasar);
      }
    }
    expect([...zirhli]).toEqual([6]);
  });
  it('öfke canın yarısının altında başlar', () => {
    const s = new Savas(9, olumsuz, rastgeleKur(1));
    expect(s.bossDurumlari).toEqual([]);
    s.boss!.can = s.boss!.enCokCan * 0.49;
    expect(s.bossDurumlari).toEqual(['ofke']);
  });
  it('Kara Amiral 15 saniyede bir 2 drone çağırır, en fazla 4 drone olur', () => {
    const s = new Savas(29, { ...olumsuz, saldiri: 1e-9 }, rastgeleKur(1));
    yurut(s, 15.5);
    expect(s.dusmanlar).toHaveLength(1);
    yurut(s, 1);
    expect(s.dusmanlar).toHaveLength(3);
    yurut(s, 60);
    expect(s.dusmanlar).toHaveLength(5);
  });
  it('boss ölünce dronelar da dağılır', () => {
    const s = new Savas(29, { ...olumsuz, saldiri: 1e-9 }, rastgeleKur(1));
    yurut(s, 20);
    s['dusmaniVur']({ id: 1, kaynak: 0, hedef: s.boss!.id, yol: 1, hasar: 1e9, kritik: false });
    s.ilerle(0.05);
    expect(s.sonuc).toBe('kazandi');
  });
});

describe('oyun akışı', () => {
  const sonuclandir = (n: number, sonuc: 'kazandi' | 'yenildi') => {
    const o = new Oyun(rastgeleKur(1));
    o.bolumeGit(n);
    o.savas.sonuc = sonuc;
    for (let i = 0; i < 40; i++) o.ilerle(0.05);
    return o.n;
  };
  it('kazanınca ilerler, son bölümde kalır, yenilince geri gider', () => {
    expect(sonuclandir(3, 'kazandi')).toBe(4);
    expect(sonuclandir(29, 'kazandi')).toBe(29);
    expect(sonuclandir(9, 'yenildi')).toBe(7);
    expect(sonuclandir(11, 'yenildi')).toBe(10);
  });
});

it('bütün bölümler hedef sürede ve Kara Amiral yenilebilir', () => {
  for (let n = 0; n < 30; n++) {
    const sureler: number[] = [];
    for (let i = 0; i < 40; i++) {
      const s = new Savas(n, beklenenOzellikler(temel, n), rastgeleKur(n * 1000 + i));
      yurut(s, 300);
      if (s.sonuc === 'kazandi') sureler.push(s.sure);
    }
    const [enAz, enCok] = veri.hedefSureler[bolumBul(n).tur] as [number, number];
    const ort = sureler.reduce((a, b) => a + b, 0) / sureler.length;
    expect(sureler.length, bolumYazisi(n)).toBeGreaterThanOrEqual(20);
    expect(ort, bolumYazisi(n)).toBeGreaterThanOrEqual(enAz);
    expect(ort, bolumYazisi(n)).toBeLessThanOrEqual(enCok);
  }
});
