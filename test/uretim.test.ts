import { describe, expect, it } from 'vitest';
import { ekipmanEtkisi, genelBonus, setBonuslari, setSayilari } from '../src/mantik/ekipman';
import { ekUret, esyaBonuslari, YUVALAR, type Esya, type Kusanilan, type SetAdi } from '../src/mantik/esya';
import { YerelKaynak, type EsyaKaynagi } from '../src/mantik/esyaKaynagi';
import { kapaliKazancHesapla } from '../src/mantik/kapaliKazanc';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import { birlestirmeAdaylari, islemeBedeli, islemeEngeli, uretimBedeli, uretimOranlari } from '../src/mantik/uretim';
import { SEVIYELER } from '../src/mantik/esyaSeviyesi';
import veri from '../src/veri/esyalar.json';

const esya = (ek: Partial<Esya> = {}): Esya => ({
  id: 'a', yuva: 'zirh', model: veri.parcalar.zirh.model, seviye: 1, nadirlik: 4, set: 'nova', satilabilir: false, ...ek,
});
const kur = (e?: Esya, kaynak?: EsyaKaynagi) => {
  let no = 0;
  const oyun = new Oyun(yeniDurum(0), rastgeleKur(3), kaynak ?? new YerelKaynak(rastgeleKur(5), () => `y${no++}`));
  Object.assign(oyun.durum, { altin: 1e6, materyal: { veriKarti: 10, cevher1: 500, disli: 500, kristalMavi: 100, kristalMor: 50 } });
  if (e) oyun.durum.canta.push(e);
  return oyun;
};
const ORTAK = YUVALAR.filter((y) => !y.endsWith('Silah'));
const setli = (...sayilar: [SetAdi, number, number?][]): Kusanilan => {
  const t: Kusanilan = {};
  let i = 0;
  for (const [set, adet, sektor = 1] of sayilar) for (let k = 0; k < adet; k++, i++) t[ORTAK[i]!] = esya({ id: `${i}`, yuva: ORTAK[i]!, set, seviye: [1, 10, 15, 20, 25][sektor - 1]! });
  return t;
};

describe('Veri Kartı', () => {
  it('Yeniden İşle hakkı dereceye bağlıdır: Epik 1, Efsanevi 2, üstü 3', () => {
    const ekler = (['altin', 'canOrani', 'tecrube', 'yetenekHasari', 'altin'] as const).map((ad) => ({ ad, deger: 0.02 }));
    for (const [nadirlik, hak] of [[3, 1], [4, 2], [5, 3], [6, 3]] as const) {
      const sabit = Array.from({ length: hak }, (_, i) => i);
      expect(islemeEngeli(esya({ nadirlik, ekler, islemeYuvalari: sabit.slice(1) }), 0)).toBeNull();
      expect(islemeEngeli(esya({ nadirlik, ekler, islemeYuvalari: sabit }), hak)).toBe('hata.islemeSabit');
    }
  });

  it('satılabilir eşyaya onaysız basılmaz, kart da harcanmaz', async () => {
    const oyun = kur(esya({ satilabilir: true }));
    expect(await oyun.depo.kartBas('a', false)).toEqual({ tamam: false, hata: 'hata.onayGerek' });
    expect(oyun.durum.materyal.veriKarti).toBe(10);
    expect(oyun.durum.canta[0]!.satilabilir).toBe(true);
    expect(await oyun.depo.kartBas('a', true)).toMatchObject({ tamam: true });
    expect(oyun.durum.canta[0]).toMatchObject({ satilabilir: false, ekler: [{}] });
    expect(oyun.durum.materyal.veriKarti).toBe(9);
  });
  it('Steam eşyayı tüketmezse hiçbir şey değişmez', async () => {
    const kaynak = { ...new YerelKaynak(rastgeleKur(1), () => 'x'), tuket: async () => false } as unknown as EsyaKaynagi;
    const oyun = kur(esya({ satilabilir: true }), kaynak);
    expect((await oyun.depo.kartBas('a', true)).tamam).toBe(false);
    expect(oyun.durum.canta[0]).toEqual(esya({ satilabilir: true, goz: oyun.durum.canta[0]!.goz! }));
    expect(oyun.durum.materyal.veriKarti).toBe(10);
  });
  it('yuva sayısını aşmaz, aynı özellik iki kez gelmez', async () => {
    for (const [nadirlik, { ekYuva }] of veri.nadirlikler.entries()) {
      const oyun = kur(esya({ nadirlik }));
      let basilan = 0;
      while ((await oyun.depo.kartBas('a', true)).tamam) basilan++;
      expect(basilan).toBe(ekYuva);
      const adlar = (oyun.durum.canta[0]!.ekler ?? []).map((x) => x.ad);
      expect(new Set(adlar).size).toBe(adlar.length);
    }
  });
  it('değer aralıkta kalır', () => {
    const r = rastgeleKur(8);
    for (let i = 0; i < 2000; i++) {
      const { ad, deger } = ekUret(esya({ seviye: SEVIYELER[i % SEVIYELER.length]! }), 0, r);
      const [az, cok] = veri.ekOzellikler[ad] as [number, number];
      expect(deger).toBeGreaterThanOrEqual(az);
      expect(deger).toBeLessThanOrEqual(cok);
    }
  });
  it('kuşanılmış eşyada güce hemen yansır', async () => {
    const oyun = kur();
    oyun.durum.kusanilan.avci = { zirh: esya({ nadirlik: 2, ekler: [] }) };
    await komutUygula(oyun, { tur: 'kartBas', id: 'a', onay: true });
    const e = oyun.durum.kusanilan.avci.zirh!;
    expect(e.ekler).toHaveLength(1);
    expect(esyaBonuslari({ zirh: { ...e, ekler: [{ ad: 'saldiriOrani', deger: 0.03 }] } }).saldiriOrani).toBeCloseTo(0.03);
  });
});

describe('Yeniden İşle', () => {
  const uc = [{ ad: 'altin', deger: 0.03 }, { ad: 'canOrani', deger: 0.02 }, { ad: 'hizOrani', deger: 0.02 }] as Esya['ekler'];
  it('bedeli alır, seçime kadar eskisi durur', () => {
    const oyun = kur(esya({ nadirlik: 3, ekler: uc! }));
    expect(oyun.depo.yenidenIsle('a', 1).tamam).toBe(true);
    const e = oyun.durum.canta[0]!;
    expect(oyun.durum.materyal.veriKarti).toBe(9);
    expect(oyun.durum.altin).toBe(1e6 - islemeBedeli(e).altin);
    expect(e.ekler).toEqual(uc);
    expect(oyun.depo.yenidenIsle('a', 1)).toMatchObject({ hata: 'hata.onceSec' });
    const yeni = e.bekleyenEk!.ek;
    oyun.depo.islemeSec('a', true);
    expect(e.ekler![1]).toEqual(yeni);
    expect(e.bekleyenEk).toBeUndefined();
  });
  it('eskisi tutulunca bedel geri gelmez; Epik 1, Efsanevi 2 yuva sabitler', () => {
    for (const [nadirlik, hak] of [[3, 1], [4, 2]] as const) {
      const oyun = kur(esya({ nadirlik, ekler: uc! }));
      for (let i = 0; i < 3; i++) {
        const sonuc = oyun.depo.yenidenIsle('a', i);
        expect(sonuc.tamam).toBe(i < hak);
        oyun.depo.islemeSec('a', false);
      }
      expect(oyun.durum.canta[0]!.ekler).toEqual(uc);
      expect(oyun.durum.materyal.veriKarti).toBe(10 - hak);
      expect(oyun.depo.yenidenIsle('a', 0).tamam).toBe(true);
    }
  });
  it('Nadir eşyada yapılmaz', () => {
    expect(kur(esya({ nadirlik: 2, ekler: [uc![0]!] })).depo.yenidenIsle('a', 0)).toMatchObject({ hata: 'hata.islemeNadirlik' });
  });
});

describe('setler ve seriler', () => {
  it('2/4/6 basamakları sırayla açılır, setler karışabilir', () => {
    expect(setBonuslari(setli(['nova', 1])).saldiriOrani).toBe(0);
    expect(setBonuslari(setli(['nova', 2])).saldiriOrani).toBeCloseTo(0.1);
    const karisik = setli(['titan', 4], ['kuantum', 4]);
    expect(setSayilari(karisik)).toEqual({ titan: 4, kuantum: 4 });
    expect(setBonuslari(karisik)).toMatchObject({ canOrani: 0.1, savunmaOrani: 0.2, yetenekHasari: 0.1, beklemeAzaltma: 0.15 });
    expect(ekipmanEtkisi(setli(['kuantum', 6], ['nova', 2]))).toMatchObject({ ciftYetenek: 0.2, kritikPatlama: 0 });
  });
  it('Korsan, Titan 6 ve Hurda genel bonuslara eklenir', () => {
    const b = genelBonus({}, setli(['korsan', 6], ['titan', 2]));
    expect(b.altin).toBeCloseTo(0.15 + 0.08);
    expect(b.materyal).toBeCloseTo(0.15);
    expect(b.bossMateryal).toBeCloseTo(1);
    expect(genelBonus({}, setli(['titan', 6, 2])).dalgaKalkani).toBeCloseTo(0.15);
  });
  it('seri direnci parça başına %2', () => {
    expect(ekipmanEtkisi(setli(['nova', 5, 4], ['titan', 3, 2])).direnc).toEqual({ yavaslama: 0.1, yanma: 0.06, zehir: 0, zayiflama: 0 });
  });
  it('altın eki kapalı kazanca da işler', () => {
    const durum = { ...yeniDurum(0), kararli: { n: 3, sure: 60 } };
    const once = kapaliKazancHesapla(durum, 3600_000, rastgeleKur(1))!.altin;
    durum.kusanilan.avci = { zirh: esya({ set: null, seviye: 10, ekler: [{ ad: 'altin', deger: 0.06 }] }) };
    expect(kapaliKazancHesapla(durum, 3600_000, rastgeleKur(1))!.altin / once).toBeCloseTo(1.06);
  });
  it('Nova 6 kritikte çevreye patlama yapar', () => {
    const guc = { ...kur().savas.oyuncu, saldiri: 20, can: 1e6, kritikSansi: 1 };
    const oyna = (ek: Partial<Savas['ekipman']>) => {
      const s = new Savas(5, guc, rastgeleKur(2));
      Object.assign(s.ekipman, ek);
      let patlama = 0;
      while (s.sonuc === 'suruyor' && s.sure < 600) patlama += s.ilerle(0.05).filter((o) => o.tur === 'setPatlamasi').length;
      return { patlama, sure: s.sure };
    };
    expect(oyna({}).patlama).toBe(0);
    const nova = oyna({ kritikPatlama: 0.3 });
    expect(nova.patlama).toBeGreaterThan(0);
    expect(nova.sure).toBeLessThan(oyna({}).sure);
  });
});

describe('üretim', () => {
  it('bedeli alır, rastgele parçayı satılamaz üretir', () => {
    const oyun = kur();
    const sonuc = oyun.depo.uret('gelismis', 1);
    if (!sonuc.tamam) throw new Error(sonuc.hata);
    expect(sonuc.esya).toMatchObject({ seviye: 1, satilabilir: false });
    expect(sonuc.esya.nadirlik).toBeGreaterThanOrEqual(2);
    expect(oyun.durum.materyal).toMatchObject({ cevher1: 340, kristalMavi: 70, kristalMor: 40 });
  });
  it('ulaşılmamış seviye, yetersiz materyal ve dolu çanta reddedilir', () => {
    const oyun = kur();
    expect(oyun.depo.uret('temel', 5)).toMatchObject({ hata: 'hata.seviyeKilitli' });
    expect(oyun.depo.uret('temel', 2).tamam).toBe(false); // Böyle bir seviye yok
    oyun.durum.materyal.cevher1 = 59;
    expect(oyun.depo.uret('temel', 1)).toMatchObject({ hata: 'hata.materyalYetmez' });
    expect(oyun.durum.materyal.disli).toBe(500);
    oyun.durum.materyal.cevher1 = 500;
    while (oyun.durum.canta.length < oyun.depo.cantaYeri) oyun.durum.canta.push(esya({ id: `d${oyun.durum.canta.length}` }));
    expect(oyun.depo.uret('temel', 1)).toMatchObject({ hata: 'hata.cantaDolu' });
  });
  it('geçersiz komutlar reddedilir', async () => {
    const oyun = kur(esya());
    for (const k of [{ tur: 'uret', tarif: 'constructor', seviye: 1 }, { tur: 'birlestir', idler: 'aaaaaaaaa' },
      { tur: 'uret', tarif: 'temel', seviye: 1.5 }, { tur: 'yenidenIsle', id: 'a', yuva: '__proto__' }]) {
      expect((await komutUygula(oyun, k as never)).tamam).toBe(false);
    }
  });
  it('hayat ağacı şansı artırır, bedeli düşürür', () => {
    const b = { ...genelBonus({}, {}), uretimSansi: 0.5, uretimMaliyeti: 0.2, islemeMaliyeti: 0.25 };
    const oranlar = uretimOranlari('temel', b);
    expect(oranlar.reduce((x, y) => x + y)).toBeCloseTo(1);
    expect(oranlar[2]).toBeCloseTo(0.225);
    expect(uretimBedeli('temel', 1, b).materyal).toEqual({ cevher1: 48, disli: 24 });
    expect(islemeBedeli(esya(), b)).toEqual({ altin: Math.round(veri.isleme.altin * 0.75 * veri.uretimAltinArtisi ** (-7 / 20)), materyal: { veriKarti: 1 } });
  });
});

describe('birleştirme', () => {
  const dokuz = (ek: (i: number) => Partial<Esya> = () => ({})) => Array.from({ length: 9 }, (_, i) => esya({ id: `b${i}`, seviye: 10, nadirlik: 2, ekler: [], ...ek(i) }));
  const idler = dokuz().map((e) => e.id);
  it('aynı seviye ve nadirlikten 9 eşya bir üst nadirlikten 1 eşya olur', async () => {
    const oyun = kur();
    oyun.durum.canta = [...dokuz(), esya({ id: 'kalan' })];
    const sonuc = await oyun.depo.birlestir(idler);
    if (!sonuc.tamam) throw new Error(sonuc.hata);
    expect(sonuc.esya).toMatchObject({ seviye: 10, nadirlik: 3, satilabilir: false });
    expect(oyun.durum.canta.map((e) => e.id).sort()).toEqual([sonuc.esya.id, 'kalan'].sort());
  });
  it('Kadim ve Kozmik yalnızca birleştirmeyle çıkar', async () => {
    for (const { oranlar } of [...Object.values(veri.sandiklar), ...Object.values(veri.uretim)]) expect(oranlar).toHaveLength(5);
    for (const nadirlik of [4, 5]) {
      const oyun = kur(esya());
      Object.assign(oyun.depo, { rastgele: () => 0 }); // Şans tutar
      oyun.durum.canta = dokuz(() => ({ nadirlik }));
      expect(await oyun.depo.birlestir(oyun.durum.canta.map((e) => e.id))).toMatchObject({ tamam: true, esya: { nadirlik: nadirlik + 1, satilabilir: false } });
      expect(kayitCoz(JSON.stringify(oyun.durum)).canta[0]!.nadirlik).toBe(nadirlik + 1);
    }
  });
  it('Kadim %50, Kozmik %25 şansla çıkar, olmazsa aynı dereceden 1 eşya kalır', async () => {
    for (const [nadirlik, sans] of [[3, 1], [4, 0.5], [5, 0.25]] as const) {
      const oyun = kur(esya());
      let oldu = 0;
      for (let i = 0; i < 2000; i++) {
        oyun.durum.canta = dokuz(() => ({ nadirlik }));
        const sonuc = await oyun.depo.birlestir(idler);
        if (!sonuc.tamam) throw new Error(sonuc.hata);
        expect(oyun.durum.canta).toHaveLength(1);
        expect([nadirlik, nadirlik + 1]).toContain(sonuc.esya.nadirlik);
        oldu += sonuc.esya.nadirlik - nadirlik;
      }
      expect(Math.abs(oldu / 2000 - sans)).toBeLessThan(0.04);
    }
  });
  it('eksik, tekrarlı, karışık ya da Kozmik eşyalar birleşmez', async () => {
    const dene = async (canta: Esya[], kimlik = idler) => {
      const oyun = kur();
      oyun.durum.canta = canta;
      expect(await oyun.depo.birlestir(kimlik)).toMatchObject({ hata: 'hata.birlestirilemez' });
      expect(oyun.durum.canta).toHaveLength(canta.length);
    };
    await dene(dokuz(), idler.slice(1));
    await dene(dokuz(), [...idler.slice(1), 'b1']);
    await dene(dokuz((i) => ({ seviye: i ? 10 : 15 })));
    await dene(dokuz((i) => ({ nadirlik: i ? 2 : 3 })));
    await dene(dokuz(() => ({ nadirlik: 6 })));
  });
  it('en değersiz eşyalar önce seçilir', () => {
    const liste = birlestirmeAdaylari(dokuz((i) => (i === 0 ? { satilabilir: true } : i === 1 ? { ekler: [{ ad: 'altin', deger: 0.03 }] } : { satilabilir: false })), 10, 2);
    expect(liste.slice(-2).map((e) => e.id)).toEqual(['b0', 'b1']);
  });
});

it('ek özellikler kayıtta korunur, bozuk olanlar atılır', () => {
  const durum = yeniDurum(0);
  const iyi = esya({ goz: 0, ekler: [{ ad: 'altin', deger: 0.03 }, { ad: 'canOrani', deger: 0.02 }], islemeYuvalari: [1], bekleyenEk: { yuva: 1, ek: { ad: 'tecrube', deger: 0.02 } } });
  const bozuk = { ...esya({ id: 'b', goz: 1, nadirlik: 2 }), ekler: [{ ad: 'toString', deger: 1 }, { ad: 'altin', deger: 99 }, { ad: 'canOrani', deger: 0.02 }], islemeYuvalari: [0, 7] };
  durum.canta.push(iyi, bozuk as Esya);
  const [a, b] = kayitCoz(JSON.stringify(durum))!.canta;
  expect(a).toEqual(iyi);
  expect(b!.ekler).toEqual([{ ad: 'altin', deger: 0.06 }, { ad: 'canOrani', deger: 0.02 }]);
  expect(b!.islemeYuvalari).toBeUndefined();
});

it('şerit görüntüsü yetenek yuvalarını kilitli, boş ya da dolu bildirir', () => {
  const oyun = kur();
  oyun.yetenek.yuvalar = [null, null];
  expect(oyun.goruntu().yuvalar).toEqual([null, 'kilitli']);
  oyun.durum.hayat = { kok: 1 };
  oyun.yetenek.puan.seri_atis = 2;
  oyun.yetenek.yuvalar = [null, 'seri_atis'];
  expect(oyun.goruntu().yuvalar).toEqual([null, { id: 'seri_atis', seviye: 2 }]);
});
