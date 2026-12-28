import { describe, expect, it } from 'vitest';
import { bozmaOrani, destekBedeli, DESTEKLER, ilkDestekSeviyeleri, yagmaOrani } from '../src/mantik/destek';
import { bolumKazanci, oldurmeKazanci } from '../src/mantik/ekonomi';
import type { Ozellikler } from '../src/mantik/formuller';
import { bosHayatBonusu, DAL_DUGUMLERI, hayatBonusu } from '../src/mantik/hayat';
import { kapaliKazancHesapla } from '../src/mantik/kapaliKazanc';
import { KAYIT_SURUMU, kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas, YAGMACI, type SavasOlayi } from '../src/mantik/savas';

const temel: Ozellikler = {
  saldiri: 12, can: 1e6, savunma: 5, saldiriHizi: 1, kritikSansi: 0, kritikHasari: 1.5, canYenileme: 0, bossHasari: 0, kacinma: 0,
  yetenekHasari: 0, beklemeAzaltma: 0, cevreHasari: 0, alanHasari: 0, patlamaGenisligi: 0, yanmaHasari: 0, yansitma: 0, kalkanGucu: 0, yavaslatma: 0, zehirHasari: 0, sicramaHasari: 0, dronHasari: 0,
};
const yurut = (s: Savas, sure: number) => {
  const o: SavasOlayi[] = [];
  for (let t = 0; t < sure; t += 0.05) o.push(...s.ilerle(0.05));
  return o;
};
/** Ana gemiye gelen ilk vuruş ve düşmana giden ilk vuruş. */
const vuruslar = (s: Savas) => {
  const o = yurut(s, 20).filter((e) => e.tur === 'vurus');
  return { gelen: o.find((e) => e.hedef === 0)!.hasar, giden: o.find((e) => e.hedef > 0)!.hasar };
};

describe('Bozucu', () => {
  it('yaşadıkça düşmanın saldırısını ve savunmasını %10 düşürür, bossta da', () => {
    for (const son of [false, true]) {
      const kur = (destekler: ('bozucu' | 'tank')[]) => {
        const s = new Savas(0, { ...temel, saldiri: 0.01 }, rastgeleKur(1), destekler);
        if (son) s.adminDalga(s.dalgaSayisi - 1);
        return s;
      };
      const yok = vuruslar(kur([]));
      const s = kur(['bozucu']);
      const var_ = vuruslar(s);
      expect(var_.gelen / yok.gelen).toBeCloseTo(0.9);
      expect(var_.giden / yok.giden).toBeCloseTo(1.1);
      s['destegiVur']('bozucu', 1e12);
      expect(s.bozma).toBe(0);
    }
  });
  it('seviyeyle artar, %30u geçmez', () => {
    const s = new Savas(0, temel, rastgeleKur(1), ['bozucu']);
    s.destekSeviyeleri = { ...ilkDestekSeviyeleri(), bozucu: 11 };
    expect(s.bozma).toBeCloseTo(0.12);
    expect(bozmaOrani(99)).toBe(0.3);
  });
});

describe('Yağmacı', () => {
  const b = bosHayatBonusu();
  it('düşman altınını ve materyalini %15 artırır, tecrübeye dokunmaz', () => {
    const [az, cok] = [0, 0.15].map((y) => bolumKazanci(20, [['suru', 'elit'], ['boss']], 0, b, y)) as [ReturnType<typeof bolumKazanci>, ReturnType<typeof bolumKazanci>];
    expect(cok.altin / az.altin).toBeCloseTo(1.15);
    expect(cok.materyal.disli! / az.materyal.disli!).toBeCloseTo(1.15);
    expect(cok.tecrube).toBe(az.tecrube);
    const r = () => 0.5;
    expect(oldurmeKazanci(20, 'boss', r, 0, b, 0.15).altin / oldurmeKazanci(20, 'boss', r, 0, b).altin).toBeCloseTo(1.15);
  });
  it('saldırının %15iyle ateş eder, canı bitince ateşi ve bonusu durur', () => {
    const s = new Savas(0, { ...temel, saldiri: 1 }, rastgeleKur(1), ['yagmaci']);
    expect(yurut(s, 5).some((e) => e.tur === 'vurus' && e.hedef > 0 && Math.abs(e.hasar - 0.15) < 1e-9)).toBe(true);
    expect(s.yagma).toBeCloseTo(0.15);
    s['destegiVur']('yagmaci', 1e12);
    yurut(s, 1);
    expect(s.yagma).toBe(0);
    expect(yurut(s, 5).some((e) => e.tur === 'atis' && e.kaynak === YAGMACI)).toBe(false);
  });
  it('seçiliyse kapalıyken kazanca yansır', () => {
    const kazan = (destekler: ['yagmaci' | 'tank', 'sifaci']) =>
      kapaliKazancHesapla({ ...yeniDurum(0), kararli: { n: 5, sure: 60 }, destekler }, 3600e3, () => 0.5)!;
    expect(kazan(['yagmaci', 'sifaci']).altin / kazan(['tank', 'sifaci']).altin).toBeCloseTo(1.15);
    expect(yagmaOrani(['tank', 'sifaci'], ilkDestekSeviyeleri(), b)).toBe(0);
  });
});

describe('Filo dalı', () => {
  const h = hayatBonusu({ 'filo.1.0': 5, 'filo.1.1': 5, 'filo.1.2': 5, 'filo.1.3': 5 });
  it('4 küçük bonus beş gemiye de işler, düğüm sayısı ve öz değişmez', () => {
    for (const ad of ['destekEtkisi', 'destekCani', 'destekCezasi', 'destekMaliyeti'] as const) expect(h[ad]).toBeCloseTo(0.05);
    expect(DAL_DUGUMLERI).toHaveLength(180);
    expect(destekBedeli(1, h.destekMaliyeti).altin).toBeLessThan(destekBedeli(1).altin);
    for (const d of DESTEKLER) {
      const can = (hayat: typeof h) => {
        const s = new Savas(0, temel, rastgeleKur(1), [d]);
        s.hayat = hayat;
        s['destegiVur'](d, 1000);
        return 1 - s.destekOrani(d);
      };
      expect(can(bosHayatBonusu()) / can(h)).toBeCloseTo(1.05);
    }
  });
  it('canı biten desteğin etkisi durur, 30 saniyede döner, ağaç süreyi kısaltır', () => {
    for (const [hayat, sure] of [[bosHayatBonusu(), 30], [h, 28.5]] as const) {
      const s = new Savas(0, { ...temel, saldiri: 1e-9 }, rastgeleKur(1), ['bozucu', 'yagmaci']);
      s.hayat = hayat;
      s['destegiVur']('bozucu', 1e9);
      s['destegiVur']('yagmaci', 1e9);
      expect([s.bozma, s.yagma]).toEqual([0, 0]);
      expect(s.destekDonusu('bozucu')).toBeCloseTo(sure);
      yurut(s, sure - 1);
      expect(s.bozma).toBe(0);
      expect(yurut(s, 1.2).filter((e) => e.tur === 'donus')).toHaveLength(2);
      expect([s.destekOrani('bozucu'), s.destekDonusu('bozucu')]).toEqual([1, 0]);
      expect(s.yagma).toBeGreaterThan(0);
    }
  });
});

it('7. sürüm kaydı yeni desteklerle açılır, eski seviyeler kalır', () => {
  const eski = { ...yeniDurum(0), surum: 7, destekSeviye: { sifaci: 4, tank: 7, guclendirici: 2 } };
  expect(kayitCoz(JSON.stringify(eski))).toMatchObject({ surum: KAYIT_SURUMU, destekSeviye: { sifaci: 4, tank: 7, guclendirici: 2, bozucu: 1, yagmaci: 1 } });
});
