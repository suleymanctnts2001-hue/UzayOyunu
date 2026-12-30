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
import { birlestirmeAdaylari, islemeBedeli, islemeEngeli, parcaUcreti, seviyeGrubu, SEVIYE_GRUPLARI, seviyeOlasiliklari } from '../src/mantik/uretim';
import { bolumdeki, bolumSirasi } from '../src/cizim/envanter/birlesme';
import siniflar from '../src/veri/siniflar.json';
import { SEVIYELER } from '../src/mantik/esyaSeviyesi';
import { KARTLAR, kartAdi, kartSec } from '../src/mantik/ekonomi';
import ekonomi from '../src/veri/ekonomi.json';
import veri from '../src/veri/esyalar.json';

const esya = (ek: Partial<Esya> = {}): Esya => ({
  id: 'a', yuva: 'zirh', model: veri.parcalar.zirh.model, seviye: 1, nadirlik: 4, set: 'nova', satilabilir: false, ...ek,
});
const kur = (e?: Esya, kaynak?: EsyaKaynagi) => {
  let no = 0;
  const oyun = new Oyun(yeniDurum(0), rastgeleKur(3), kaynak ?? new YerelKaynak(rastgeleKur(5), () => `y${no++}`));
  Object.assign(oyun.durum, { altin: 1e6, materyal: { ...Object.fromEntries(KARTLAR.map((ad) => [ad, 10])), disli: 500, kristalMavi: 100, kristalMor: 50 } });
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
    expect(oyun.durum.materyal.kartEfsanevi).toBe(10);
    expect(oyun.durum.canta[0]!.satilabilir).toBe(true);
    expect(await oyun.depo.kartBas('a', true)).toMatchObject({ tamam: true });
    expect(oyun.durum.canta[0]).toMatchObject({ satilabilir: false, ekler: [{}] });
    expect(oyun.durum.materyal.kartEfsanevi).toBe(9);
  });
  it('Steam eşyayı tüketmezse hiçbir şey değişmez', async () => {
    const kaynak = { ...new YerelKaynak(rastgeleKur(1), () => 'x'), tuket: async () => false } as unknown as EsyaKaynagi;
    const oyun = kur(esya({ satilabilir: true }), kaynak);
    expect((await oyun.depo.kartBas('a', true)).tamam).toBe(false);
    expect(oyun.durum.canta[0]).toEqual(esya({ satilabilir: true, goz: oyun.durum.canta[0]!.goz! }));
    expect(oyun.durum.materyal.kartEfsanevi).toBe(10);
  });
  it('her eşya yalnızca kendi renginin kartını harcar', async () => {
    for (let nadirlik = 1; nadirlik < veri.nadirlikler.length; nadirlik++) {
      const oyun = kur(esya({ nadirlik }));
      const { materyal } = oyun.durum;
      expect((await oyun.depo.kartBas('a', true)).tamam).toBe(true);
      expect(KARTLAR.filter((ad) => materyal[ad] === 9)).toEqual([kartAdi(nadirlik)]);
      materyal[kartAdi(nadirlik)] = 0; // Öteki renkler bol olsa da olmaz
      if (nadirlik > 1) expect(await oyun.depo.kartBas('a', true)).toEqual({ tamam: false, hata: 'hata.kartYok' });
      if (nadirlik >= 3) expect(oyun.depo.yenidenIsle('a', 0)).toEqual({ tamam: false, hata: 'hata.kartYok' });
    }
  });
  it('bossun kartı zorluğun ağırlığına uyar', () => {
    const r = rastgeleKur(6);
    for (const [zorluk, agirlik] of ekonomi.kartAgirligi.entries()) {
      const sayi = Object.fromEntries(KARTLAR.map((ad) => [ad, 0]));
      for (let i = 0; i < 20_000; i++) sayi[kartSec(zorluk + 1, r)]!++;
      const toplam = agirlik.reduce((a, b) => a + b, 0);
      KARTLAR.forEach((ad, i) => expect(sayi[ad]! / 20_000).toBeCloseTo(agirlik[i]! / toplam, 1));
      expect(KARTLAR.filter((ad, i) => agirlik[i] === 0 && sayi[ad]! > 0)).toEqual([]);
    }
  });
  it('renksiz eski kartlar kaybolmadan renklenir, bir kez', () => {
    const ham = { ...yeniDurum(0), surum: 15, materyal: { veriKarti: 8, kartEpik: 1 } };
    const { materyal } = kayitCoz(JSON.stringify(ham));
    expect(materyal).toEqual({ kartNadir: 3, kartEpik: 4, kartEfsanevi: 2 });
    expect(kayitCoz(JSON.stringify({ ...ham, surum: 16, materyal })).materyal).toEqual(materyal);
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
    expect(oyun.durum.materyal.kartEpik).toBe(9);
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
      expect(oyun.durum.materyal[kartAdi(nadirlik)]).toBe(10 - hak);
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

describe('birleştirme', () => {
  const dokuz = (ek: (i: number) => Partial<Esya> = () => ({}), adet = 9) => Array.from({ length: adet }, (_, i) => esya({ id: `b${i}`, seviye: 10, nadirlik: 2, ekler: [], ...ek(i) }));
  const idler = dokuz().map((e) => e.id);
  const sansli = (oyun: Oyun, deger: number) => Object.assign(oyun.depo, { rastgele: () => deger });

  it('aynı nadirlik ve seviye grubundan 9 eşya bir üst nadirlikten 1 eşya olur', async () => {
    const oyun = kur();
    oyun.durum.canta = [...dokuz((i) => ({ seviye: i < 5 ? 10 : 15 })), esya({ id: 'kalan' })];
    const sonuc = await oyun.depo.birlestir(idler);
    if (!sonuc.tamam || !sonuc.esya) throw new Error('olmadı');
    expect(sonuc.esya).toMatchObject({ nadirlik: 3, satilabilir: true });
    expect([10, 15]).toContain(sonuc.esya.seviye);
    expect(oyun.durum.canta.map((e) => e.id).sort()).toEqual([sonuc.esya.id, 'kalan'].sort());
  });
  it('çıkan seviye konan eşyaların oranındadır, kristal katılmaz', async () => {
    expect(seviyeOlasiliklari(dokuz((i) => ({ seviye: i < 5 ? 10 : 15 })))).toEqual([{ seviye: 10, oran: 5 / 9 }, { seviye: 15, oran: 4 / 9 }]);
    const oyun = kur();
    let ust = 0;
    for (let i = 0; i < 2000; i++) {
      oyun.durum.materyal.kristalMavi = 20;
      oyun.durum.canta = dokuz((k) => ({ seviye: k ? 10 : 15 }), 5);
      const s = await oyun.depo.birlestir(idler.slice(0, 5));
      if (s.tamam && s.esya?.seviye === 15) ust++;
    }
    expect(Math.abs(ust / 2000 - 0.2)).toBeLessThan(0.03);
  });
  it('seviye grupları ikişerlidir', () => {
    expect(SEVIYE_GRUPLARI).toHaveLength(12);
    expect(SEVIYE_GRUPLARI.slice(10)).toEqual([[100, 105], [110, 110]]);
    expect(SEVIYE_GRUPLARI[0]).toEqual([1, 5]);
    expect(SEVIYE_GRUPLARI[9]).toEqual([90, 95]);
    expect(SEVIYELER.map(seviyeGrubu)).toEqual(SEVIYELER.map((_, i) => Math.floor(i / 2)));
  });
  it('Kadim ve Kozmik yalnızca birleştirmeyle çıkar', async () => {
    for (const { oranlar } of Object.values(veri.sandiklar)) expect(oranlar).toHaveLength(5);
    for (const nadirlik of [4, 5]) {
      const oyun = kur(esya());
      sansli(oyun, 0);
      oyun.durum.canta = dokuz(() => ({ nadirlik }));
      expect(await oyun.depo.birlestir(idler)).toMatchObject({ tamam: true, esya: { nadirlik: nadirlik + 1, satilabilir: true } });
      expect(kayitCoz(JSON.stringify(oyun.durum)).canta[0]!.nadirlik).toBe(nadirlik + 1);
    }
  });
  it('Kadim ve Kozmik %50 şansla çıkar, olmazsa 9 eşyanın hepsi kaybolur', async () => {
    for (const [nadirlik, sans] of [[3, 1], [4, 0.5], [5, 0.5]] as const) {
      const oyun = kur(esya());
      let oldu = 0;
      for (let i = 0; i < 2000; i++) {
        oyun.durum.canta = dokuz(() => ({ nadirlik }));
        const sonuc = await oyun.depo.birlestir(idler);
        if (!sonuc.tamam) throw new Error(sonuc.hata);
        expect(oyun.durum.canta).toHaveLength(sonuc.esya ? 1 : 0);
        if (sonuc.esya) expect(sonuc.esya.nadirlik).toBe(nadirlik + 1);
        oldu += Number(!!sonuc.esya);
      }
      expect(Math.abs(oldu / 2000 - sans)).toBeLessThan(0.04);
    }
  });
  it('başarısızlık kayda geçer: kaydı yeniden açmak eşyaları geri getirmez', async () => {
    const oyun = kur();
    sansli(oyun, 0.99);
    oyun.durum.canta = dokuz(() => ({ nadirlik: 5 }));
    oyun.durum.altin = 1e8;
    expect(await oyun.depo.birlestir(idler, 'motor')).toEqual({ tamam: true });
    expect(oyun.durum.altin).toBe(1e8); // Parça seçme altını alınmaz
    expect(kayitCoz(JSON.stringify(oyun.durum)).canta).toEqual([]);
  });
  it('eksik yer kristalle dolar: yer başına 5, en fazla 4 yer; Efsanevi ve Kadim\'de olmaz', async () => {
    const dene = async (nadirlik: number, adet: number, materyal = { kristalMavi: 100, kristalMor: 100 }) => {
      const oyun = kur();
      sansli(oyun, 0);
      oyun.durum.materyal = { ...materyal };
      oyun.durum.canta = dokuz(() => ({ nadirlik }), adet);
      const { tamam } = await oyun.depo.birlestir(idler.slice(0, adet));
      expect(oyun.durum.canta).toHaveLength(tamam ? 1 : adet);
      return tamam ? oyun.durum.materyal : null;
    };
    expect(await dene(0, 5)).toEqual({ kristalMavi: 80, kristalMor: 100 });
    expect(await dene(2, 7)).toEqual({ kristalMavi: 90, kristalMor: 100 });
    expect(await dene(3, 8)).toEqual({ kristalMavi: 100, kristalMor: 95 });
    expect(await dene(0, 4)).toBeNull();
    expect(await dene(4, 8)).toBeNull();
    expect(await dene(5, 8)).toBeNull();
    expect(await dene(2, 7, { kristalMavi: 9, kristalMor: 100 })).toBeNull();
  });
  it('altınla parça seçilir, ücret en yüksek seviyeden hesaplanır; ağaç ücreti düşürür', async () => {
    const oyun = kur();
    oyun.durum.canta = dokuz((i) => ({ seviye: i ? 10 : 15 }));
    expect(await oyun.depo.birlestir(idler, 'motor')).toMatchObject({ esya: { yuva: 'motor' } });
    expect(oyun.durum.altin).toBe(1e6 - 310_000);
    const ucret = (seviye: number, nadirlik: number, parcaSecme = 0) => parcaUcreti([esya({ seviye, nadirlik })], { ...genelBonus({}, {}), parcaSecme });
    // TASARIM.md 9, ölçülen saatlik altınla
    expect([5, 15, 30, 50, 75, 95].map((sv) => ucret(sv, 0))).toEqual([16_000, 26_000, 54_000, 150_000, 510_000, 1_400_000]);
    expect([0, 1, 2, 3, 4, 5].map((n) => ucret(95, n))).toEqual([1.4e6, 4.1e6, 17e6, 50e6, 170e6, 500e6]);
    expect([ucret(95, 5, 0.1), ucret(95, 5, 0.3), ucret(95, 5, 0.9)]).toEqual([450e6, 350e6, 350e6]); // İndirim en çok %30
    oyun.durum.canta = dokuz();
    oyun.durum.altin = 239_999;
    expect(await oyun.depo.birlestir(idler, 'motor')).toMatchObject({ hata: 'hata.altinYetmez' });
    expect(oyun.durum.canta).toHaveLength(9);
    expect((await oyun.depo.birlestir(idler)).tamam).toBe(true); // Rastgele parça ücretsiz
  });
  it('rastgele silah yalnızca sahip olunan sınıflardan, seçilen silah oynanan gemiden gelir', async () => {
    const oyun = kur();
    oyun.dlcAyarla([]);
    const ucretsiz = new Set((['avci', 'muhafiz', 'bombaci'] as const).flatMap((s) => [siniflar[s].anaSilah, siniflar[s].yanSilah]));
    const cikan = new Set<string>();
    for (let i = 0; i < 400; i++) {
      oyun.durum.canta = dokuz();
      const s = await oyun.depo.birlestir(idler);
      if (s.tamam && s.esya?.yuva.endsWith('Silah')) cikan.add(s.esya.model);
      oyun.durum.canta = dokuz();
      const secilen = await oyun.depo.birlestir(idler, 'anaSilah');
      expect(secilen).toMatchObject({ esya: { model: siniflar[oyun.durum.sinif].anaSilah } });
      oyun.durum.altin = 1e6;
    }
    expect([...cikan].sort()).toEqual([...ucretsiz].sort());
  });
  it('eksik, tekrarlı, karışık, kilitli ya da Kozmik eşyalar birleşmez', async () => {
    const dene = async (canta: Esya[], kimlik = idler) => {
      const oyun = kur();
      oyun.durum.materyal = {};
      oyun.durum.canta = canta;
      expect((await oyun.depo.birlestir(kimlik)).tamam).toBe(false);
      expect(oyun.durum.canta).toHaveLength(canta.length);
    };
    await dene(dokuz(), idler.slice(1));
    await dene(dokuz(), [...idler.slice(1), 'b1']);
    await dene(dokuz(), [...idler, 'b1']);
    await dene(dokuz((i) => ({ seviye: i ? 15 : 20 })));
    await dene(dokuz((i) => ({ nadirlik: i ? 2 : 3 })));
    await dene(dokuz((i) => ({ ...(i === 4 && { kilitli: true }) })));
    await dene(dokuz((i) => ({ ...(i === 4 && { zincir: { no: '1' } }) })));
    await dene(dokuz(() => ({ nadirlik: 6 })));
    await dene([]);
  });
  it('aynı istek iki kez gelirse eşya çoğalmaz', async () => {
    const oyun = kur();
    oyun.durum.canta = dokuz();
    const [a, b] = await Promise.all([oyun.depo.birlestir(idler), oyun.depo.birlestir(idler)]);
    expect([a.tamam, b.tamam]).toEqual([true, false]);
    expect((await oyun.depo.birlestir(idler)).tamam).toBe(false);
    expect(oyun.durum.canta).toHaveLength(1);
  });
  it('geçersiz komutlar reddedilir', async () => {
    const oyun = kur(esya());
    for (const k of [{ tur: 'uret', tarif: 'temel', seviye: 1 }, { tur: 'birlestir', idler: 'aaaaaaaaa' }, { tur: 'birlestir', idler: ['a'], parca: '__proto__' },
      { tur: 'yenidenIsle', id: 'a', yuva: '__proto__' }]) {
      expect((await komutUygula(oyun, k as never)).tamam).toBe(false);
    }
  });
  it('en zayıf eşya önce, kart basılmış olan en son seçilir', () => {
    const liste = birlestirmeAdaylari(dokuz((i) => (i === 1 ? { ekler: [{ ad: 'altin', deger: 0.03 }] } : { seviye: i === 0 ? 15 : 10 })), 1, 2);
    expect(liste.slice(-2).map((e) => e.id)).toEqual(['b0', 'b1']);
  });
  it('eski kayıtta cevher dişliye katılır, dişli dörtte bire iner, bir kez', () => {
    const ham = { ...yeniDurum(0), surum: 15, materyal: { disli: 10, cevher1: 5, cevher5: 7, kristalMor: 3 } };
    const { materyal } = kayitCoz(JSON.stringify(ham));
    expect(materyal).toEqual({ disli: 6, kristalMor: 3 });
    expect(kayitCoz(JSON.stringify({ ...ham, surum: 16, materyal })).materyal).toEqual(materyal);
  });
  it('Yeniden İşle bedelini ağaç düşürür', () => {
    const b = { ...genelBonus({}, {}), islemeMaliyeti: 0.25 };
    expect(islemeBedeli(esya(), b)).toEqual({ altin: Math.round(veri.isleme.altin * 0.75 * veri.uretimAltinArtisi ** (-7 / 20)), materyal: { kartEfsanevi: 1 } });
  });
});

describe('birleştirme canlandırması', () => {
  it('şanslı basamakta iki sonuç da gerilim bitene kadar aynıdır; kesin basamakta gerilim yoktur', () => {
    const [iyi, kotu] = [bolumSirasi(true, true), bolumSirasi(true, false)];
    for (let s = 0; s < 2.34; s += 0.01) expect(bolumdeki(iyi, s)).toEqual(bolumdeki(kotu, s));
    expect(bolumdeki(kotu, 2.4)!.bolum).toBe('patla');
    expect(bolumSirasi(false, true)).not.toContain('gerilim');
    const sure = (sira: ReturnType<typeof bolumSirasi>) => { let s = 0; while (bolumdeki(sira, s)) s += 0.01; return s; };
    expect(sure(kotu)).toBeCloseTo(3.5, 1);
    expect(sure(bolumSirasi(false, true))).toBeCloseTo(2.75, 1);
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
