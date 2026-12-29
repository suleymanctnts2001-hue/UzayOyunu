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
import efektler from '../gorseller/boss_efektleri/efektler.json';
import type { BossKunyesi } from '../src/mantik/bossSavasi';
import { bolumBul, sektorBasi } from '../src/mantik/bolum';
import siniflar from '../src/veri/siniflar.json';

const dayanikli: Ozellikler = { ...siniflar.avci.temel, can: 1e9, saldiri: 1e-9, kritikSansi: 0, canYenileme: 0, kacinma: 0 };
const yurut = (s: Savas, saniye: number) => {
  const olaylar: SavasOlayi[] = [];
  for (let t = 0; t < saniye - 1e-9 && s.sonuc === 'suruyor'; t += 0.05) olaylar.push(...s.ilerle(0.05));
  return olaylar;
};
/** Bossu sahneye girmiş hâlde getirir, istenen bara indirir. */
const boss = (sektor: number, zorluk: number, bar = 3, o = dayanikli) => {
  const s = new Savas(sektorBasi(zorluk, sektor) + 9, o, rastgeleKur(3));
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
const darbeler = (o: SavasOlayi[], kademe: number) => o.filter((e) => e.tur === 'bossDarbesi' && e.kademe === kademe);
/** Skilin geliştirici ekranından oynatılışı. */
const oynat = (s: Savas, kademe: 0 | 1 | 2, saniye = 4.5) => {
  s.adminBossSkilli(kademe);
  return yurut(s, saniye);
};
const KUNYELER = bosslar.bosslar.flat() as BossKunyesi[];

describe('3 barlı boss', () => {
  it('15 bossun çarpanı zorluğa göredir, adları ve saldırıları iki dilde yazılıdır', () => {
    expect(bosslar.bosslar.flat()).toHaveLength(15);
    const adlar = KUNYELER.flatMap((b) => b.skiller.map((s) => s.ad));
    expect(new Set(adlar).size).toBe(45);
    for (const dil of [tr, en] as Record<string, string>[]) {
      for (const b of KUNYELER) expect(dil[`dusman.${b.ad}`]).toBeTruthy();
      for (const ad of adlar) expect(dil[`bossSkilli.${ad}`]).toBeTruthy();
    }
    const oran = (zorluk: number) => {
      const b = boss(1, zorluk).boss!;
      return b.enCokCan / (52 * 1.0315 ** (sektorBasi(zorluk, 1) + 9));
    };
    expect([oran(1), oran(2), oran(3)].map((x) => +x.toFixed(4))).toEqual(bosslar.zorluklar.map((z) => z.can));
  });
  it('girişte kimse hasar almaz', () => {
    const s = new Savas(39, { ...dayanikli, saldiri: 1e6 }, rastgeleKur(1)); // Yanan sektör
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
  it('45 skilin tipi görsel listesiyle aynıdır, her biri tek tek oynar', () => {
    const liste = efektler as Record<string, { tip: string }>;
    const kullanilan = KUNYELER.flatMap((b) => b.skiller);
    expect(kullanilan.map((s) => s.efekt).sort()).toEqual(Object.keys(liste).sort());
    KUNYELER.forEach((b, i) => b.skiller.forEach((s, k) => {
      expect([s.efekt, s.tip]).toEqual([s.efekt, liste[s.efekt]!.tip]);
      expect(s.efekt.endsWith(['_1', '_2', '_nihai'][k]!)).toBe(true);
      const savas = boss(Math.floor(i / 3) + 1, (i % 3) + 1);
      const o = oynat(savas, k as 0 | 1 | 2);
      if (s.tip === 'cagir') expect(savas.dusmanlar).toHaveLength(3);
      else if (s.tip === 'kalkan') expect(o.some((e) => e.tur === 'bossDarbesi')).toBe(false);
      else expect(darbeler(o, k)).toHaveLength(s.vurus!);
    }));
  });
  it('NORMAL baştan, ÖZEL ×2de, RAGE ×1de açılır; öfkede %20 hızlı', () => {
    const say = (bar: number) => {
      const o = yurut(boss(1, 1, bar), 40);
      return [0, 1, 2].map((k) => darbeler(o, k).length > 0);
    };
    expect([say(3), say(2), say(1)]).toEqual([[true, false, false], [true, true, false], [true, true, true]]);
    const atis = (bar: number) => yurut(boss(1, 1, bar), 60).filter((e) => e.tur === 'atis' && e.kaynak > 0).length;
    expect(atis(1) / atis(2)).toBeCloseTo(1.2, 1);
  });
  it('ÖZEL 2 saniye önceden belli olur, EMP hazırlığı dondurur, aynı anda tek skil olur', () => {
    const s = boss(4, 1, 2);
    s.adminBossSkilli(1);
    s.ilerle(0.05);
    expect(s.bossGoruntusu!.skil).toMatchObject({ ad: 'korKiskac', kademe: 1 });
    s.boss!.sersem = 5;
    expect(darbeler(yurut(s, 4.5), 1)).toHaveLength(0);
    s.boss!.sersem = 0;
    expect(darbeler(yurut(s, 1.8), 1)).toHaveLength(0);
    expect(darbeler(yurut(s, 1), 1)).toHaveLength(1);
  });
  it('çoklu skilin hasarı vuruş sayısına bölünür, sayılar skil olarak işaretlenir', () => {
    const toplam = (sektor: number, zorluk: number, kademe: 0 | 1 | 2) => {
      const s = boss(sektor, zorluk);
      const v = oynat(s, kademe).flatMap((e) => (e.tur === 'vurus' && e.bossSkilli === kademe && e.hedef === 0 ? [e.hasar] : []));
      return { adet: v.length, kat: v.reduce((a, b) => a + b, 0) / s.boss!.saldiri };
    };
    const [firtina, kafatasi] = [toplam(1, 2, 2), toplam(1, 1, 2)];
    expect(firtina.adet).toBe(3);
    expect(kafatasi.adet).toBe(4);
    expect(firtina.kat / kafatasi.kat).toBeGreaterThan(1);
    expect(firtina.kat / kafatasi.kat).toBeLessThan(1.3); // Aradaki 50 bölümde saldırı büyür, aynı savunma daha az keser
  });
  it('yeni aşama başlayan hazırlığı keser', () => {
    const s = boss(1, 1);
    s.adminBossSkilli(0);
    s.ilerle(0.05);
    s.adminBarKir();
    expect(s.bossGoruntusu).toMatchObject({ bar: 2, skil: null });
  });
  it('Kara Amiral en fazla 4 düşman çağırır; boss ölünce dağılırlar', () => {
    const s = boss(1, 3, 2);
    yurut(s, 60);
    expect(s.dusmanlar).toHaveLength(5);
    s.adminBarKir();
    s.adminBarKir();
    s.ilerle(0.05);
    expect(s.sonuc).toBe('kazandi');
  });
  it('skiller sektörün etkisini bırakır, süresi bitince geçer', () => {
    const say = (s: Savas) => {
      oynat(s, 0, 2.6);
      return s.oyuncuDurumlari.map((d) => d.ad);
    };
    expect(say(boss(2, 1))).toContain('yavaslama');
    expect(say(boss(3, 1))).toContain('zehir');
    const s = boss(4, 1);
    say(s);
    expect(s['bossEtkileri'].yanma).toBeTruthy();
    yurut(s, 5.2);
    expect(s['bossEtkileri'].yanma).toBeUndefined();
  });
  it('kalkan 4 saniye hasarı yarıya indirir', () => {
    for (const [sektor, zorluk] of [[2, 2], [4, 2]] as const) {
      const s = boss(sektor, zorluk);
      oynat(s, 1, 2.2);
      expect(s.bossGoruntusu!.kalkan).toBe(1);
      expect(vur(s, 100)).toBeCloseTo(50);
      yurut(s, 4);
      expect(s.bossGoruntusu!.kalkan).toBeNull();
      expect(vur(s, 100)).toBeCloseTo(100);
    }
  });
  it('Kristal Dev: 10 kritik zırhı süresinden önce kırar', () => {
    const s = boss(2, 3);
    oynat(s, 1, 2.2);
    expect(s.bossDurumlari).toContain('buzZirhi');
    for (let i = 0; i < 10; i++) expect(vur(s, 1, true)).toBeCloseTo(0.4);
    expect(vur(s, 1, true)).toBeCloseTo(1);
  });
  it('Kovan Ana yavru başına iyileşir ama kırılmış barı geri getirmez', () => {
    const s = boss(3, 3, 2);
    vur(s, 1e-9);
    yurut(s, 1.1);
    oynat(s, 0, 1.6);
    expect(s.dusmanlar).toHaveLength(3);
    vur(s, s.boss!.enCokCan * 0.1);
    const once = s.boss!.can / s.boss!.enCokCan;
    yurut(s, 5);
    expect(s.boss!.can / s.boss!.enCokCan - once).toBeCloseTo(0.04, 2);
    yurut(s, 60);
    expect(s.boss!.can / s.boss!.enCokCan).toBeCloseTo(2 / 3);
  });
  it('Gölge Yargıç az canlı gemiye 1,5 kat vurur', () => {
    const hasar = (oran: number) => {
      const s = boss(5, 2);
      s.can = s.oyuncu.can * oran;
      const v = oynat(s, 2).find((e) => e.tur === 'vurus' && e.bossSkilli === 2 && e.hedef === 0);
      return v?.tur === 'vurus' ? v.hasar : 0;
    };
    expect(hasar(0.2) / hasar(0.9)).toBeCloseTo(1.5);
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
  it('Normal ve Zorda elit daha sıktır ama dalganın gücü değişmez', () => {
    const harf = veri.harfler as Record<string, DusmanTipi>;
    const elit = (zorluk: number) => Array.from({ length: 50 }, (_, i) => bolumDalgalari((zorluk - 1) * 50 + i).flat().filter((t) => t === 'elit').length).reduce((a, b) => a + b);
    expect(elit(2) / elit(1)).toBeCloseTo(1.25, 1);
    expect(elit(3) / elit(1)).toBeCloseTo(1.5, 1);
    for (let n = 0; n < 150; n++) bolumDalgalari(n).slice(0, -1).forEach((d, i) => {
      const e = dalgaGucu([...veri.dalgalar[n % 10]![i]!].map((h) => harf[h]!));
      const [g, o] = [dalgaGucu(d), dalgaOlcegi(n, i)];
      expect(Math.abs((g.can * o.can) / e.can - 1)).toBeLessThan(0.05);
      expect(Math.abs((g.saldiri * o.saldiri) / e.saldiri - 1)).toBeLessThan(0.05);
    });
  });
  it('Kolay Hurdada sırayla tanıtılır, sonra hepsi karışık', () => {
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
        expect([o.durum.n, o.savas.boss?.tip]).toEqual([sektorBasi(sira, sektor) + 9, 'boss']);
        for (const kademe of [0, 1, 2] as const) expect(adminUygula(o, { is: 'bossSkilli', sektor, sira, kademe })).toBe(true);
      }
      YENI_DUSMANLAR.forEach((tip, sira) => {
        expect(adminUygula(o, { is: 'dusman', sektor, sira })).toBe(true);
        expect([bolumBul(o.durum.n).sektor, o.savas.dusmanlar[0]!.tip]).toEqual([sektor, tip]);
      });
    }
    expect(adminUygula(o, { is: 'boss', sektor: 6, sira: 1 })).toBe(false);
  });
});
