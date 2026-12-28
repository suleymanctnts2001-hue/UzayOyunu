import { describe, expect, it } from 'vitest';
import en from '../src/dil/en.json';
import tr from '../src/dil/tr.json';
import { adminUygula, YENI_DUSMANLAR } from '../src/mantik/admin';
import { dalgaGucu, dalgaOlcegi, bolumDalgalari } from '../src/mantik/dalga';
import type { DusmanTipi, Ozellikler } from '../src/mantik/formuller';
import { yeniDurum } from '../src/mantik/kayit';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas, type SavasOlayi } from '../src/mantik/savas';
import veri from '../src/veri/savas.json';
import bosslar from '../src/veri/bosslar.json';
import siniflar from '../src/veri/siniflar.json';

const dayanikli: Ozellikler = { ...siniflar.avci.temel, can: 1e9, saldiri: 1e-9, kritikSansi: 0, canYenileme: 0, kacinma: 0 };
const yurut = (s: Savas, saniye: number) => {
  const olaylar: SavasOlayi[] = [];
  for (let t = 0; t < saniye - 1e-9 && s.sonuc === 'suruyor'; t += 0.05) olaylar.push(...s.ilerle(0.05));
  return olaylar;
};
/** Bossu sahneye girmiş hâlde getirir, istenen bara indirir. */
const boss = (sektor: number, zorluk: number, bar = 3, o = dayanikli) => {
  const s = new Savas((sektor - 1) * 30 + zorluk * 10 - 1, o, rastgeleKur(3));
  s.adminDalga(s.dalgaSayisi - 1);
  yurut(s, 2.6);
  for (let i = 3; i > bar; i--) s.adminBarKir();
  return s;
};
const vur = (s: Savas, hasar: number, kritik = false) => {
  const once = s.boss!.can;
  s['dusmaniVur']({ hedef: s.boss!.id, hasar, kritik });
  return once - s.boss!.can;
};
const darbeler = (o: SavasOlayi[], ad: string) => o.filter((e) => e.tur === 'bossDarbesi' && e.ad === ad);

describe('3 barlı boss', () => {
  it('15 bossun çarpanı zorluğa göredir, adları ve saldırıları iki dilde yazılıdır', () => {
    expect(bosslar.bosslar.flat()).toHaveLength(15);
    for (const dil of [tr, en] as Record<string, string>[]) {
      for (const b of bosslar.bosslar.flat() as { ad: string; ozel: { ad: string; tur: string }; ikinci?: { ad: string; tur: string } }[]) {
        expect(dil[`dusman.${b.ad}`]).toBeTruthy();
        for (const o of [b.ozel, b.ikinci]) if (o?.tur === 'saldiri' && o.ad !== 'alevNefesi') expect(dil[`bossSaldirisi.${o.ad}`]).toBeTruthy();
      }
    }
    const oran = (zorluk: number) => {
      const b = boss(1, zorluk).boss!;
      return b.enCokCan / (52 * 1.03 ** (zorluk * 10 - 1));
    };
    expect([oran(1), oran(2), oran(3)].map((x) => +x.toFixed(4))).toEqual([15, 15, 25]);
  });
  it('girişte kimse hasar almaz', () => {
    const s = new Savas(99, { ...dayanikli, saldiri: 1e6 }, rastgeleKur(1)); // Yanan sektör
    s.adminDalga(s.dalgaSayisi - 1);
    const o = yurut(s, 2.4);
    expect(o.filter((e) => e.tur === 'vurus')).toEqual([]);
    expect(s.can).toBe(s.oyuncu.can);
    expect(s.boss!.giris).toBeLessThan(1);
  });
  it('fazla hasar sonraki bara geçmez, bar kırılınca 1 sn hasar almaz', () => {
    const s = boss(1, 1);
    const { enCokCan } = s.boss!;
    vur(s, enCokCan * 10);
    expect([s.boss!.can / enCokCan, s.bossGoruntusu!.bar]).toEqual([expect.closeTo(2 / 3), 2]);
    expect(vur(s, 5)).toBe(0);
    yurut(s, 0.9);
    expect(vur(s, 5)).toBe(0);
    yurut(s, 0.2);
    expect(vur(s, 5)).toBeCloseTo(5);
    vur(s, 1e9);
    expect(s.bossGoruntusu).toMatchObject({ bar: 1, ofkeli: true });
    yurut(s, 1.1);
    s.adminBarKir();
    s.ilerle(0.05);
    expect(s.sonuc).toBe('kazandi');
  });
  it('×3te özel saldırı yok, ×2de var; öfkede %20 hızlı', () => {
    expect(darbeler(yurut(boss(1, 1, 3), 30), 'isirik')).toHaveLength(0);
    expect(darbeler(yurut(boss(1, 1, 2), 30), 'isirik')).toHaveLength(3); // 4, 16, 28
    expect(darbeler(yurut(boss(1, 1, 1), 30), 'isirik')).toHaveLength(3); // 3.3, 13.3, 23.3
    const atis = (bar: number) => yurut(boss(1, 1, bar), 60).filter((e) => e.tur === 'atis' && e.kaynak > 0).length;
    expect(atis(1) / atis(2)).toBeCloseTo(1.2, 1);
  });
  it('büyük saldırı 2 saniye önceden belli olur, EMP dondurur', () => {
    const s = boss(4, 3, 2);
    let uyari = 0;
    let patlama = 0;
    while (!patlama && s.sure < 40) {
      const o = s.ilerle(0.05);
      if (s.bossGoruntusu!.uyarilar.length) uyari ||= s.sure;
      if (darbeler(o, 'buyukPatlama').length) patlama = s.sure;
    }
    expect(patlama - uyari).toBeCloseTo(2, 0);
    s.boss!.sersem = 100;
    expect(darbeler(yurut(s, 60), 'buyukPatlama')).toHaveLength(0);
  });
  it('3. zorluk bossunun ikinci özelliği yalnızca ×1de açılır', () => {
    const ikinci = ['yaylim', 'yumruk', 'zehirBulutu', 'alevNefesi', 'karaDelik'];
    ikinci.forEach((ad, i) => {
      expect(darbeler(yurut(boss(i + 1, 3, 2), 25), ad)).toHaveLength(0);
      expect(darbeler(yurut(boss(i + 1, 3, 1), 25), ad).length).toBeGreaterThan(0);
    });
  });
  it('Kara Amiral sürü çağırır, en fazla 4; boss ölünce dağılırlar', () => {
    const s = boss(1, 3, 2);
    yurut(s, 1.2);
    expect(s.dusmanlar).toHaveLength(3);
    yurut(s, 50);
    expect(s.dusmanlar).toHaveLength(5);
    s.adminBarKir();
    s.adminBarKir();
    s.ilerle(0.05);
    expect(s.sonuc).toBe('kazandi');
  });
  it('Buz Yılanı saldırı hızını düşürür, Zehir Solucanı ve Kor Akrep candan alır', () => {
    const say = (s: Savas, ad: string) => {
      while (!darbeler(s.ilerle(0.05), ad).length);
      return s.oyuncuDurumlari.map((d) => d.ad);
    };
    expect(say(boss(2, 1, 2), 'buzNefesi')).toContain('yavaslama');
    expect(say(boss(3, 1, 2), 'asit')).toContain('zehir');
    const s = boss(4, 1, 2);
    say(s, 'gunes');
    expect(s['bossEtkileri'].yanma).toBeTruthy();
    yurut(s, 5.2);
    expect(s['bossEtkileri'].yanma).toBeUndefined();
  });
  it('Kırağı Muhafızı 12 saniyede bir 4 saniye yarım hasar alır', () => {
    const s = boss(2, 2, 2);
    yurut(s, 1.2);
    expect(vur(s, 100)).toBeCloseTo(50);
    yurut(s, 4);
    expect(vur(s, 100)).toBeCloseTo(100);
    yurut(s, 8);
    expect(vur(s, 100)).toBeCloseTo(50);
  });
  it('Kristal Dev: 10 kritik zırhı kırar, 12 saniye sonra yenilenir', () => {
    const s = boss(2, 3, 2);
    yurut(s, 1.1);
    for (let i = 0; i < 10; i++) expect(vur(s, 1, true)).toBeCloseTo(0.4);
    expect(vur(s, 1, true)).toBeCloseTo(1);
    yurut(s, 11.8);
    expect(s.bossDurumlari).not.toContain('buzZirhi');
    yurut(s, 0.4);
    expect(s.bossDurumlari).toContain('buzZirhi');
  });
  it('Kovan Ana yavru başına iyileşir ama kırılmış barı geri getirmez', () => {
    const s = boss(3, 3, 2);
    yurut(s, 1.2);
    vur(s, s.boss!.enCokCan * 0.1);
    const once = s.boss!.can / s.boss!.enCokCan;
    yurut(s, 5);
    expect(s.boss!.can / s.boss!.enCokCan - once).toBeCloseTo(0.04, 2);
    yurut(s, 60);
    expect(s.boss!.can / s.boss!.enCokCan).toBeCloseTo(2 / 3);
  });
  it('Gölge Yargıç az canlı gemiye 1,5 kat vurur', () => {
    const hasar = (oran: number) => {
      const s = boss(5, 2, 2);
      s.can = s.oyuncu.can * oran;
      for (;;) {
        const o = s.ilerle(0.05);
        const i = o.findIndex((e) => e.tur === 'bossDarbesi');
        const v = o[i + 1];
        if (i >= 0 && v?.tur === 'vurus') return v.hasar;
      }
    };
    expect(hasar(0.2) / hasar(0.9)).toBeCloseTo(1.5);
  });
  it('Boşluk Efendisi zırhı yalnızca ×2de', () => {
    const oran = (bar: number) => {
      const s = boss(5, 3, bar);
      yurut(s, 1.1);
      return vur(s, 1);
    };
    expect([oran(3), oran(2), oran(1)].map((x) => +x.toFixed(2))).toEqual([1, 0.75, 1]);
  });
});

describe('yeni düşmanlar', () => {
  const yalniz = (tip: DusmanTipi, o = dayanikli) => {
    const s = new Savas(0, o, rastgeleKur(2));
    s.adminDusman(tip);
    yurut(s, 1.15);
    return s;
  };
  it('kamikaze çarpınca bir kez patlar, EMP durdurur, yolda ölürse vurmaz', () => {
    const o = yurut(yalniz('kamikaze'), 4);
    expect(o.filter((e) => e.tur === 'carpma')).toHaveLength(1);
    expect(o.filter((e) => e.tur === 'vurus' && e.hedef === 0)).toHaveLength(1);
    const s = yalniz('kamikaze');
    s.dusmanlar[0]!.sersem = 10;
    expect(yurut(s, 9).some((e) => e.tur === 'carpma')).toBe(false);
    const vurulan = yurut(yalniz('kamikaze', { ...dayanikli, saldiri: 1e6 }), 1.5);
    expect(vurulan.some((e) => e.tur === 'carpma' || (e.tur === 'vurus' && e.hedef === 0))).toBe(false);
  });
  it('nişancı ateşten 1 saniye önce nişan alır', () => {
    const s = yalniz('nisanci');
    let nisan = 0;
    for (;;) {
      const ates = s.ilerle(0.05).some((e) => e.tur === 'atis' && e.kaynak > 0);
      if (ates && nisan) break;
      if (s.dusmanlar[0]!.nisan !== null) nisan ||= s.sure;
    }
    expect(s.sure - nisan).toBeCloseTo(1, 0);
  });
  it('kalkan arkadakileri korur; alan hasarı ve Plazma Mızrağı deler', () => {
    const s = yalniz('kalkanci');
    const [k, arka] = s.dusmanlar as [(typeof s.dusmanlar)[0], (typeof s.dusmanlar)[0]];
    expect(k.kalkan / k.enCokCan).toBeCloseTo(0.6);
    const at = (ek: object) => {
      s.mermiler = [{ id: 999, kaynak: 0, hedef: arka.id, yol: 0.999, hasar: 1, kritik: false, ...ek }];
      const once = [k.kalkan, arka.can];
      s['mermileriIlerlet'](0.05);
      return [once[0]! - k.kalkan, once[1]! - arka.can].map((x) => +x.toFixed(3));
    };
    expect(at({})).toEqual([1, 0]);
    expect(at({ yetenek: 'plazma_mizragi' })).toEqual([0, 1]);
    expect(at({ yetenek: 'fuze_yagmuru', alan: true })).toEqual([0, 1]);
    k.kalkan = 0.5;
    at({});
    expect(k.kalkan).toBe(0);
    expect(at({})).toEqual([0, 1]);
  });
  it('yuva 6 saniyede bir sürü çıkarır, en fazla 3; çıkanlar ödülsüzdür', () => {
    const s = yalniz('yuva');
    yurut(s, 6);
    expect(s.dusmanlar).toHaveLength(2);
    yurut(s, 40);
    expect(s.dusmanlar).toHaveLength(4);
    s['oldur'](s.dusmanlar.filter((d) => d.tip === 'suru'));
    expect(s['olaylar'].filter((e) => e.tur === 'olum').every((e) => e.tur === 'olum' && e.odulsuz)).toBe(true);
  });
});

describe('yeni dalgalar', () => {
  const N = Array.from({ length: 30 }, (_, n) => n);
  it('düşman sayısı aynı, sınırlar aşılmaz, güç en fazla %5 oynar', () => {
    const harf = veri.harfler as Record<string, DusmanTipi>;
    for (const n of N) {
      const dalgalar = bolumDalgalari(n).slice(0, -1);
      dalgalar.forEach((d, i) => {
        const eski = [...veri.dalgalar[n % 10]![i]!].map((h) => harf[h]!);
        expect(d).toHaveLength(eski.length);
        const say = (tip: DusmanTipi) => d.filter((x) => x === tip).length;
        expect([say('kamikaze') <= 2, say('nisanci') <= 1, say('kalkanci') <= 1, say('yuva') <= 1]).toEqual([true, true, true, true]);
        const [g, e, o] = [dalgaGucu(d), dalgaGucu(eski), dalgaOlcegi(n, i)];
        expect(Math.abs((g.can * o.can) / e.can - 1)).toBeLessThan(0.05);
        expect(Math.abs((g.saldiri * o.saldiri) / e.saldiri - 1)).toBeLessThan(0.05);
        expect(o.can).toBeGreaterThan(0.45); // Yeni düşman tanınmayacak kadar zayıflamasın
      });
    }
  });
  it('1. zorlukta sırayla tanıtılır, sonra hepsi karışık', () => {
    const ilk = (tip: DusmanTipi) => N.find((n) => bolumDalgalari(n).flat().includes(tip))! + 1;
    expect(YENI_DUSMANLAR.map(ilk)).toEqual([3, 5, 6, 8]);
    for (const z of [10, 20]) for (const tip of YENI_DUSMANLAR) expect(N.filter((n) => n >= z && n < z + 10 && bolumDalgalari(n).flat().includes(tip)).length).toBeGreaterThan(2);
  });
});

describe('admin: boss ve düşman düğmeleri', () => {
  it('15 boss ve 20 düşman tek tek gelir', () => {
    const o = new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    for (let sektor = 1; sektor <= 5; sektor++) {
      for (const sira of [1, 2, 3]) {
        expect(adminUygula(o, { is: 'boss', sektor, sira })).toBe(true);
        expect([o.durum.n, o.savas.boss?.tip]).toEqual([(sektor - 1) * 30 + sira * 10 - 1, 'boss']);
      }
      YENI_DUSMANLAR.forEach((tip, sira) => {
        expect(adminUygula(o, { is: 'dusman', sektor, sira })).toBe(true);
        expect([Math.floor(o.durum.n / 30) + 1, o.savas.dusmanlar[0]!.tip]).toEqual([sektor, tip]);
      });
    }
    expect(adminUygula(o, { is: 'boss', sektor: 6, sira: 1 })).toBe(false);
  });
});
