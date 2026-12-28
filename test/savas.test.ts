import { describe, expect, it } from 'vitest';
import tr from '../src/dil/tr.json';
import { bolumBul, bolumYazisi, yenilgiBolumu } from '../src/mantik/bolum';
import { destekSecimiCoz, VARSAYILAN_DESTEKLER } from '../src/mantik/destek';
import { alinanHasar, dusmanCan, seviyeOzellikleri, type Ozellikler } from '../src/mantik/formuller';
import { yeniDurum } from '../src/mantik/kayit';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { beklenenBolum, beklenenSeviye } from '../src/mantik/gelisimProfili';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import sektorler from '../src/veri/sektorler.json';
import siniflar from '../src/veri/siniflar.json';

const temel: Ozellikler = siniflar.avci.temel;
const olumsuz: Ozellikler = { ...temel, can: 1e9, kritikSansi: 0 };
/** Doğrudan son dalgadan, yani bosstan başlar. */
const bossDalgasi = (n: number, o: Ozellikler) => {
  const s = new Savas(n, o, rastgeleKur(1));
  s.dalga = s.dalgaSayisi - 1;
  s.dusmanlar = [];
  s['dalgaGetir']();
  return s;
};
const yurut = (s: Savas, saniye: number) => {
  const olaylar = [];
  for (let t = 0; t < saniye && s.sonuc === 'suruyor'; t += 0.05) olaylar.push(...s.ilerle(0.05));
  return olaylar;
};

describe('bölümler', () => {
  it('numara ve oda türü', () => {
    expect([0, 9, 19, 29].map(bolumYazisi)).toEqual(['1-1-1', '1-1-10', '1-2-10', '1-3-10']);
    expect([0, 4, 9, 14, 29].map((n) => bolumBul(n).tur)).toEqual(['normal', 'ortaboss', 'boss', 'ortaboss', 'boss']);
  });
  it('yenilince 2 geri, zorluğun başından geriye değil', () => {
    expect([0, 1, 5, 9, 10, 11, 12, 29].map((n) => yenilgiBolumu(n, 2))).toEqual([0, 0, 3, 7, 10, 10, 10, 27]);
  });
  it('her bölüm 6-10 dalgadır ve bossla biter', () => {
    const sonBoss = [];
    for (let n = 0; n < 10; n++) {
      const v = new Savas(n, temel, rastgeleKur(1));
      expect(v.dalgaSayisi).toBeGreaterThanOrEqual(6);
      expect(v.dalgaSayisi).toBeLessThanOrEqual(10);
      sonBoss.push(v['dalgalar'].at(-1)![0]);
    }
    const m = 'miniboss';
    expect(sonBoss).toEqual([m, m, m, m, 'ortaboss', m, m, m, m, 'boss']);
  });
  it('her bossun adı dil dosyasında var', () => {
    for (const s of sektorler) for (const b of [s.miniboss, s.ortaboss, s.boss]) expect(tr).toHaveProperty([`dusman.${b.ad}`]);
  });
});

describe('formüller', () => {
  it('can ve savunma', () => {
    expect(dusmanCan(0, 'suru')).toBe(26);
    expect(dusmanCan(10, 'agir')).toBeCloseTo(104 * 1.03 ** 10);
    expect(dusmanCan(0, 'suru', 2)).toBeCloseTo(28.6);
    expect(alinanHasar(30, 10, 0)).toBe(15);
  });
  it('beklenen seviye tabloyla uyuşur', () => {
    expect([0, 29, 59, 149].map(beklenenSeviye)).toEqual([1, 35, 55, 99]);
    expect([1, 35, 55, 99].map(beklenenBolum)).toEqual([0, 29, 59, 149]);
  });
});

describe('savaş', () => {
  it('aynı tohum aynı sonucu verir', () => {
    const oyna = () => {
      const s = new Savas(4, seviyeOzellikleri(siniflar.avci, 6), rastgeleKur(7));
      yurut(s, 300);
      return [s.sonuc, s.sure, s.can];
    };
    expect(oyna()).toEqual(oyna());
  });
  it('bütün dalgalar ölünce kazanılır', () => {
    const s = new Savas(0, olumsuz, rastgeleKur(1));
    expect(yurut(s, 300).filter((o) => o.tur === 'olum')).toHaveLength(19);
    expect(s.sonuc).toBe('kazandi');
  });
  it('can bitince yenilir ve can eksiye düşmez', () => {
    const s = new Savas(0, { ...temel, can: 5, saldiri: 0.001 }, rastgeleKur(1));
    yurut(s, 60);
    expect([s.sonuc, s.can]).toEqual(['yenildi', 0]);
  });
  it('kritik vuruş kritik hasarı kadar çarpar, kaçınma hasarı siler', () => {
    const s = bossDalgasi(29, { ...olumsuz, kritikSansi: 1, kacinma: 1 });
    const olaylar = yurut(s, 10);
    const vuruslar = olaylar.filter((o) => o.tur === 'vurus');
    expect(vuruslar.length).toBeGreaterThan(5);
    for (const v of vuruslar) expect(v).toMatchObject({ hasar: 18, kritik: true });
    expect(olaylar.some((o) => o.tur === 'kacinma')).toBe(true);
  });
  it('elit, yanındakilerin hasarını %20 artırır ama kendisininkini artırmaz', () => {
    const s = new Savas(5, { ...olumsuz, saldiri: 1e-9 }, rastgeleKur(1));
    s.dalga = 3;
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
    expect(mekanik(4)).toEqual(['ofke']);
    expect(mekanik(24)).toEqual(mekanik(14));
    expect(mekanik(14)).toEqual(['ofke', 'hurdaZirhi']);
  });
  it('hurda zırhı hasarı yarıya indirir', () => {
    const s = bossDalgasi(14, olumsuz);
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
    const s = bossDalgasi(4, olumsuz);
    expect(s.bossDurumlari).toEqual([]);
    s.boss!.can = s.boss!.enCokCan * 0.49;
    expect(s.bossDurumlari).toEqual(['ofke']);
  });
  it('Kara Amiral 15 saniyede bir 2 drone çağırır, en fazla 4 drone olur', () => {
    const s = bossDalgasi(29, { ...olumsuz, saldiri: 1e-9 });
    yurut(s, 15.5);
    expect(s.dusmanlar).toHaveLength(1);
    yurut(s, 1);
    expect(s.dusmanlar).toHaveLength(3);
    yurut(s, 60);
    expect(s.dusmanlar).toHaveLength(5);
  });
  it('boss ölünce dronelar da dağılır', () => {
    const s = bossDalgasi(29, { ...olumsuz, saldiri: 1e-9 });
    yurut(s, 20);
    s['dusmaniVur']({ hedef: s.boss!.id, hasar: 1e9, kritik: false });
    s.ilerle(0.05);
    expect(s.sonuc).toBe('kazandi');
  });
});

describe('sektör etkileri ve bosslar', () => {
  const zayif = { ...olumsuz, saldiri: 1e-9, canYenileme: 0 };
  const boss = (sektor: number) => bossDalgasi(sektor * 30 - 1, zayif);
  const ilk = (sektor: number) => new Savas((sektor - 1) * 30, zayif, rastgeleKur(1));
  it('buz: vuruşlar hızı düşürür, en fazla 5 birikir ve sonra geçer', () => {
    const s = ilk(2);
    let enCok = 0;
    for (let i = 0; i < 400; i++) {
      s.ilerle(0.05);
      enCok = Math.max(enCok, s.oyuncuDurumlari[0]?.kat ?? 0);
    }
    expect(enCok).toBe(5);
    s.dusmanlar.forEach((d) => (d.atisaKalan = 1e9));
    yurut(s, 5);
    expect(s.oyuncuDurumlari).toEqual([]);
  });
  it('kovan: zehir 5 saniyede canın %2,5ini alır', () => {
    const s = ilk(3);
    s['zehirKalan'] = 5;
    s.dusmanlar.forEach((d) => (d.atisaKalan = 1e9));
    yurut(s, 6);
    expect(s.can / s.oyuncu.can).toBeCloseTo(0.975, 2);
  });
  it('güneş: yanma savaş uzadıkça artar', () => {
    const s = ilk(4);
    s.dusmanlar.forEach((d) => (d.atisaKalan = 1e9));
    const kayip = () => { const once = s.can; yurut(s, 10); return once - s.can; };
    const [a, b] = [kayip(), kayip()];
    expect(b / a).toBeCloseTo(3, 0);
  });
  it('boşluk: iyileştirme %30 zayıflar', () => {
    const s = ilk(5);
    s.can = 0.5 * s.oyuncu.can;
    s['gemiyiIyilestir'](0.1 * s.oyuncu.can);
    expect(s.can / s.oyuncu.can).toBeCloseTo(0.57);
  });
  it('Kristal Dev: 10 kritik zırhı kırar, 12 saniye sonra yenilenir', () => {
    const s = boss(2);
    yurut(s, 2);
    const vur = () => {
      const once = s.boss!.can;
      s['dusmaniVur']({ hedef: s.boss!.id, hasar: 1, kritik: true });
      return once - s.boss!.can;
    };
    for (let i = 0; i < 10; i++) expect(vur()).toBeCloseTo(0.4);
    expect(vur()).toBeCloseTo(1);
    yurut(s, 11);
    expect(s.bossDurumlari).toEqual([]);
    yurut(s, 1.2);
    expect(s.bossDurumlari).toEqual(['buzZirhi']);
  });
  it('Kovan Ana yaşayan yavru başına iyileşir', () => {
    const s = boss(3);
    yurut(s, 4);
    expect(s.dusmanlar).toHaveLength(3);
    s.boss!.can = 0.5 * s.boss!.enCokCan;
    yurut(s, 5);
    expect(s.boss!.can / s.boss!.enCokCan).toBeCloseTo(0.54, 2);
  });
  it('Alev Titanı 20 saniyede bir patlar, 2 saniye önce uyarır', () => {
    const s = boss(4);
    let uyari = 0;
    const patlamalar: number[] = [];
    for (let i = 0; i < 850; i++) {
      if (s.bossDurumlari.includes('patlama')) uyari ||= s.sure;
      if (s.ilerle(0.05).some((o) => o.tur === 'patlama')) patlamalar.push(s.sure);
    }
    expect(patlamalar).toHaveLength(2);
    expect(patlamalar[1]! - patlamalar[0]!).toBeCloseTo(20, 0);
    expect(patlamalar[0]! - uyari).toBeCloseTo(2, 0);
  });
  it('Boşluk Efendisi 3 aşamalıdır', () => {
    const s = boss(5);
    yurut(s, 4);
    expect(s.dusmanlar.length).toBeGreaterThan(1);
    expect(s.bossDurumlari).toEqual([]);
    s.boss!.can = 0.5 * s.boss!.enCokCan;
    expect(s.bossDurumlari).toEqual(['hurdaZirhi']);
    s.boss!.can = 0.3 * s.boss!.enCokCan;
    expect(yurut(s, 9).some((o) => o.tur === 'patlama')).toBe(true);
    expect(s.bossDurumlari).not.toContain('hurdaZirhi');
  });
  it('Dikenli Av yalnızca kovanda, nadiren çıkar', () => {
    const say = (n: number) => Array.from({ length: 400 }, (_, i) => new Savas(n, zayif, rastgeleKur(i))['dalgalar'].flat().filter((t) => t === 'dikenliAv').length).reduce((a, b) => a + b);
    expect([say(0), say(30), say(120)]).toEqual([0, 0, 0]);
    expect(say(60) / 400).toBeGreaterThan(0.08);
    expect(say(60) / 400).toBeLessThan(0.35);
  });
});

describe('destek gemileri', () => {
  it('her destek ölebilir, etkisi durur, savaş sürer, sonraki bölümde dolu canla başlar', () => {
    const s = new Savas(0, { ...temel, can: 100, saldiri: 1e-9, kacinma: 1 }, rastgeleKur(1), ['sifaci', 'tank']);
    s['destekCani'] = { sifaci: 0.01, tank: 0.01 };
    s['sifaSayaci'] = -1e9;
    s.hayat.destekCezasi = -1e3; // Dönüş bu testte beklenmez
    const olumler = yurut(s, 120).filter((e) => e.tur === 'olum').map((e) => 'hedef' in e && e.hedef);
    expect(olumler.sort()).toEqual([-1, -2]);
    expect([s.sonuc, s.destekOrani('tank'), s.destekOrani('sifaci')]).toEqual(['suruyor', 0, 0]);
    s['sifaSayaci'] = 100;
    expect(yurut(s, 10).some((e) => e.tur === 'sifa' || (e.tur === 'vurus' && e.hedef < 0))).toBe(false);
    expect(new Savas(1, temel, rastgeleKur(1), ['sifaci', 'tank']).destekOrani('tank')).toBe(1);
  });
  it('ölen güçlendirici saldırıyı artırmaz, şifa desteklere de ulaşır', () => {
    const s = new Savas(0, { ...olumsuz, canYenileme: 0 }, rastgeleKur(1), ['guclendirici', 'sifaci']);
    expect(s['vurusGucu'](false)).toBeCloseTo(12); // Güç henüz yolda
    const olay = yurut(s, 1).find((e) => e.tur === 'guc');
    expect(olay).toMatchObject({ oran: 0.22 });
    expect(s['vurusGucu'](false)).toBeCloseTo(12 * 1.22);
    expect(yurut(s, 20).filter((e) => e.tur === 'guc')).toHaveLength(5);
    expect(s.guclu).toBe(true);
    s['destekCani'].guclendirici = 0.5;
    s['sifaVer'](s.oyuncu.can * 0.03);
    expect(s.destekOrani('guclendirici')).toBeCloseTo(0.53);
    s['destegiVur']('guclendirici', 1e12); // Gücü de hemen biter
    expect(s['vurusGucu'](false)).toBeCloseTo(12);
  });
  it('tank atışların yaklaşık %40ını, şifacı %20sini üstüne çeker', () => {
    const s = new Savas(0, { ...olumsuz, saldiri: 1e-9 }, rastgeleKur(1), ['tank']);
    const o = yurut(s, 600);
    const emilen = o.filter((e) => e.tur === 'vurus' && e.hedef === -1).length;
    const vurus = o.filter((e) => e.tur === 'vurus' && e.hedef === 0).length;
    expect(emilen / (emilen + vurus)).toBeCloseTo(0.4, 1);
    const f = new Savas(0, { ...olumsuz, saldiri: 1e-9 }, rastgeleKur(1), ['sifaci']);
    const v = yurut(f, 600).filter((e) => e.tur === 'vurus' && e.hedef <= 0);
    expect(v.filter((e) => 'hedef' in e && e.hedef === -2).length / v.length).toBeCloseTo(0.2, 1);
  });
  it('şifacı 4 saniyede bir canın %3ünü verir, can doluyken bekler', () => {
    const s = new Savas(0, { ...temel, can: 1000, saldiri: 1e-9, kacinma: 1 }, rastgeleKur(1), ['sifaci']);
    s.dusmanlar.forEach((d) => (d.saldiri = 0));
    expect(yurut(s, 10).some((e) => e.tur === 'sifa')).toBe(false);
    s.can = 500;
    const sifalar = yurut(s, 13).filter((e) => e.tur === 'sifa' && e.hedef === 0);
    expect(sifalar).toHaveLength(4); // Biri hazır bekliyordu
    expect(s.can).toBeCloseTo(620);
  });
  it('güçlendirici saldırıyı %22 artırır', () => {
    const s = new Savas(0, olumsuz, rastgeleKur(1), ['guclendirici']);
    expect(yurut(s, 5).find((e) => e.tur === 'vurus' && e.hedef !== 0)).toMatchObject({ hasar: 12 * 1.22 });
  });
  it('seçim 2 farklı gemidir', () => {
    expect(destekSecimiCoz(['guclendirici', 'tank'])).toEqual(['guclendirici', 'tank']);
    for (const ham of [null, ['tank'], ['tank', 'tank'], ['tank', 'x']]) expect(destekSecimiCoz(ham)).toEqual(VARSAYILAN_DESTEKLER);
  });
});

describe('oyun akışı', () => {
  const sonuclandir = (n: number, sonuc: 'kazandi' | 'yenildi') => {
    const o = new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    o.bolumeGit(n);
    o.savas.sonuc = sonuc;
    for (let i = 0; i < 70; i++) o.ilerle(0.05);
    return o.durum.n;
  };
  it('kazanınca ilerler, son bölümde kalır, yenilince geri gider', () => {
    expect(sonuclandir(3, 'kazandi')).toBe(4);
    expect(sonuclandir(29, 'kazandi')).toBe(30);
    expect(sonuclandir(149, 'kazandi')).toBe(149);
    expect(sonuclandir(9, 'yenildi')).toBe(7);
    expect(sonuclandir(11, 'yenildi')).toBe(10);
  });
});
