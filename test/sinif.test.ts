import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seviyeEsigi } from '../src/mantik/ekonomi';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import type { Ozellikler } from '../src/mantik/formuller';
import { kayitCoz, SINIFLAR, yeniDurum, type OyunDurumu } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { resetBilgisi, yeniTur } from '../src/mantik/reset';
import { Savas, type SavasOlayi } from '../src/mantik/savas';
import { agac, agacAktifleri, type Aktif, type SavasYetenekleri } from '../src/mantik/yetenek';
import siniflar from '../src/veri/siniflar.json';

const ozellik = (sinif: keyof typeof siniflar, ek: Partial<Ozellikler> = {}): Ozellikler => ({ ...siniflar[sinif].temel, can: 1e6, saldiri: 1, kritikSansi: 0, ...ek });
const kur = (o: Ozellikler, aktif: Aktif[] = [], usta: SavasYetenekleri['usta'] = null, n = 0) => {
  const s = new Savas(n, o, rastgeleKur(1), [], { aktifler: aktif.map((id) => ({ id, seviye: 1 })), usta });
  s.hayat = { ...s.hayat };
  for (const d of s.dusmanlar) d.can = d.enCokCan = 1e6; // Hesap bölünmesin
  return s;
};
const yurut = (s: Savas, sn: number): SavasOlayi[] => Array.from({ length: Math.round(sn * 20) }, () => s.ilerle(0.05)).flat();
const vuruslar = (olaylar: SavasOlayi[], sart: (o: Extract<SavasOlayi, { tur: 'vurus' }>) => boolean) =>
  olaylar.filter((o): o is Extract<SavasOlayi, { tur: 'vurus' }> => o.tur === 'vurus' && o.hedef > 0 && sart(o)).map((o) => o.hasar);
const YOK = { atisaKalan: 1e9 };
const sustur = (s: Savas) => s.dusmanlar.forEach((d) => Object.assign(d, YOK));

describe('Bombacı', () => {
  it('normal atış çevreye %40 yayılır, alan ve genişlik bunu artırır', () => {
    const olc = (ek: Partial<Ozellikler>) => {
      const s = kur(ozellik('bombaci', ek));
      sustur(s);
      expect(s.dusmanlar.length).toBeGreaterThan(1);
      return [...new Set(vuruslar(yurut(s, 4), () => true).map((h) => +h.toFixed(4)))].sort();
    };
    expect(olc({})).toEqual([0.4, 1]);
    expect(olc({ alanHasari: 0.5, patlamaGenisligi: 0.2 })).toEqual([0.9, 1]);
  });
  it('Füze Yağmuru herkese 5 kez %70 vurur', () => {
    const s = kur(ozellik('bombaci', { cevreHasari: 0 }), ['fuze_yagmuru']);
    sustur(s);
    const hasar = vuruslar(yurut(s, 4), (o) => o.yetenek === 'fuze_yagmuru');
    expect(hasar).toHaveLength(5 * s.dusmanlar.length);
    for (const h of hasar) expect(h).toBeCloseTo(0.7);
  });
  it('Ağır Bomba hedefe %520, çevreye %150 vurur', () => {
    const s = kur(ozellik('bombaci', { cevreHasari: 0 }), ['agir_bomba']);
    sustur(s);
    const hasar = vuruslar(yurut(s, 4), (o) => o.yetenek === 'agir_bomba');
    expect(hasar.map((h) => +h.toFixed(4))).toEqual([5.2, ...Array(s.dusmanlar.length - 1).fill(1.5)]);
  });
  it('Napalm 6 saniyede %360 yakar, Yanan Hedef yakılana fazla vurur', () => {
    const olc = (usta: SavasYetenekleri['usta']) => {
      const s = kur(ozellik('bombaci', { cevreHasari: 0, saldiriHizi: 1e-9 }), ['napalm'], usta);
      sustur(s);
      const ilk = s.dusmanlar[0]!;
      yurut(s, 12);
      return 1e6 - ilk.can;
    };
    // İlk normal atış da vurur: Yanan Hedef'te o da artar
    expect(olc(null)).toBeCloseTo(3.6 + 1);
    expect(olc('yanan_hedef')).toBeCloseTo((3.6 + 1) * 1.2);
  });
  it('Duman Perdesi atışların %60ını ıskalatır', () => {
    const s = kur(ozellik('bombaci', { saldiri: 0, savunma: 1e9 }), ['duman_perdesi']);
    s.can = 1;
    let [iska, isabet] = [0, 0];
    for (let i = 0; i < 6000; i++) {
      s.can = 1000;
      s.adminBeklemeSifirla();
      for (const o of s.ilerle(0.05)) {
        if (o.tur === 'kacinma') iska++;
        else if (o.tur === 'vurus' && o.hedef === 0) isabet++;
      }
    }
    expect(iska / (iska + isabet)).toBeGreaterThan(0.5);
    expect(iska / (iska + isabet)).toBeLessThan(0.7);
  });
  it('Zincir Patlama ölenin çevresine vurur, Kuşatma düşman başına %4 azaltır', () => {
    const s = kur(ozellik('bombaci', { cevreHasari: 0, saldiri: 10 }), [], 'zincir_patlama');
    sustur(s);
    const adet = s.dusmanlar.length;
    s.dusmanlar[0]!.can = 5;
    expect(vuruslar(yurut(s, 1.5), () => true).filter((h) => h === 10).length).toBeGreaterThanOrEqual(adet);
    const hasar = (usta: SavasYetenekleri['usta']) => {
      const k = kur(ozellik('bombaci', { saldiri: 0 }), [], usta);
      return yurut(k, 5).filter((o) => o.tur === 'vurus' && o.hedef === 0).map((o) => (o as { hasar: number }).hasar);
    };
    const [duz, az] = [hasar(null), hasar('kusatma')];
    expect(az[0]! / duz[0]!).toBeCloseTo(1 - 0.04 * adet);
  });
});

describe('Muhafız', () => {
  it('Şok Dalgası herkese %200 vurur ve 2 sn yavaşlatır', () => {
    const s = kur(ozellik('muhafiz', { yavaslatma: 0.1 }), ['sok_dalgasi']);
    const atis = kur(ozellik('muhafiz'));
    const adet = s.dusmanlar.length;
    const olaylar = yurut(s, 3);
    expect(vuruslar(olaylar, (o) => o.yetenek === 'sok_dalgasi').map((h) => +h.toFixed(4))).toEqual(Array(adet).fill(2));
    yurut(atis, 3);
    expect(s.dusmanlar[0]!.atisaKalan).not.toBeCloseTo(atis.dusmanlar[0]!.atisaKalan);
    expect(s.dusmanlar[0]!.yavas).toBeLessThan(2);
  });
  it('Enerji Kalkanı canın %30u kadardır, 4 sn sonra silinir, Patlayan Kalkan patlar', () => {
    const s = kur(ozellik('muhafiz', { can: 1000, kalkanGucu: 0.5 }), ['enerji_kalkani'], 'patlayan_kalkan');
    sustur(s);
    s.can = 400;
    // Dalga başı kalkanı (1000 × 0,5 × 0,4 × 1,5) üstüne eklenir.
    yurut(s, 1.2);
    expect(s.kalkan).toBeCloseTo(300 + 450);
    s.kalkan -= 300;
    const olaylar = yurut(s, 4);
    expect(s.kalkan).toBe(0);
    expect(vuruslar(olaylar, (o) => Math.abs(o.hasar - 3) < 1e-9)).toHaveLength(s.dusmanlar.length);
  });
  it('Acil Onarım 5 saniyede %25 can verir', () => {
    const s = kur(ozellik('muhafiz', { can: 1000 }), ['acil_onarim']);
    sustur(s);
    s.can = 400;
    yurut(s, 8);
    expect(s.can).toBeCloseTo(650, 0);
  });
  it('yansıtma vurana döner, Ayna Zırh %50 ekler', () => {
    const olc = (yansitma: number, aktif: Aktif[]) => {
      const s = kur(ozellik('muhafiz', { saldiri: 0, yansitma }), aktif);
      s.dusmanlar.forEach((d) => (d.saldiri = 100));
      return Math.max(0, ...vuruslar(yurut(s, 5), () => true));
    };
    expect(olc(0, [])).toBe(0);
    expect(olc(0.2, [])).toBeCloseTo(20);
    expect(olc(0.2, ['ayna_zirh'])).toBeCloseTo(70);
  });
  it('Son Direniş az canda %30 azaltır', () => {
    const ilk = (usta: SavasYetenekleri['usta']) => {
      const s = kur(ozellik('muhafiz', { saldiri: 0, can: 1000 }), [], usta);
      s.can = 200;
      return (yurut(s, 6).filter((o) => o.tur === 'vurus' && o.hedef === 0).at(0) as { hasar: number }).hasar;
    };
    expect(ilk('son_direnis')).toBeCloseTo(ilk(null) * 0.7);
  });
  it('Savaş Zırhı savunmanın %20sini saldırıya ekler', () => {
    const s = kur(ozellik('muhafiz', { savunma: 50 }), [], 'savas_zirhi');
    sustur(s);
    expect(vuruslar(yurut(s, 2), () => true)[0]).toBeCloseTo(11);
  });
});

it('Düzen kartındaki 3 skill o sınıfın aktifidir', () => {
  for (const s of SINIFLAR) {
    expect(new Set(siniflar[s].onemli).size, s).toBe(3);
    for (const id of siniflar[s].onemli) expect(agacAktifleri(agac(s)), s).toContain(id);
  }
});

describe('sınıf değiştirme', () => {
  const kapat = (kapali: boolean) => { siniflar.muhafiz.acik = siniflar.bombaci.acik = !kapali; };
  beforeEach(() => kapat(false));
  afterAll(() => kapat(false));
  it('kapalı sınıf seçilemez, onunla kalmış kayıt Avcı ile sürer', () => {
    const o = oyunKur({ n: 20, enYuksek: 20 });
    o.sinifSec('muhafiz');
    o.bolumeGit(4);
    const kayit = JSON.stringify(o.durum);
    kapat(true);
    const donen = kayitCoz(kayit);
    expect([donen.sinif, donen.n, donen.sinifBolumu.muhafiz, donen.enYuksek]).toEqual(['avci', 20, 4, 20]);
    expect(oyunKur().sinifSec('bombaci').tamam).toBe(false);
  });
  const oyunKur = (ek: Partial<OyunDurumu> = {}) => new Oyun({ ...yeniDurum(0), ...ek }, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
  it('seviye, yetenek ve ekipman ayrıdır, kaldığı bölüme döner', async () => {
    const o = oyunKur({ tecrube: { avci: seviyeEsigi(40) }, n: 45, enYuksek: 45, kararli: { n: 44, sure: 60 }, altin: 100 });
    o.yetenekArtir('seri_atis');
    expect(await komutUygula(o, { tur: 'sinifSec', sinif: 'bombaci' })).toEqual({ tamam: true });
    expect([o.seviye, o.durum.n, o.durum.enYuksek, o.durum.altin, o.durum.kararli]).toEqual([1, 0, 45, 100, null]);
    expect(o.goruntu().yuvalar[0]).toBeNull();
    expect(o.savas.oyuncu.cevreHasari).toBe(0.4);
    o.bolumeGit(3);
    o.sinifSec('avci');
    expect([o.seviye, o.durum.n, o.yetenek.puan.seri_atis]).toEqual([40, 45, 1]);
    o.sinifSec('bombaci');
    expect(o.durum.n).toBe(3);
  });
  it('bilinmeyen sınıf reddedilir, aynı sınıf bölümü baştan başlatmaz', async () => {
    const o = oyunKur();
    const { savas } = o;
    for (const sinif of ['keskin', 'toString']) expect((await komutUygula(o, { tur: 'sinifSec', sinif } as never)).tamam).toBe(false);
    o.sinifSec('avci');
    expect(o.savas).toBe(savas);
  });
  it('kayıtta kalır, eski kayıt taşınır, resette silinir', () => {
    const o = oyunKur({ n: 5, enYuksek: 5 });
    o.sinifSec('muhafiz');
    const donen = kayitCoz(JSON.stringify(o.durum));
    expect([donen.sinif, donen.sinifBolumu]).toEqual(['muhafiz', { avci: 5 }]);
    const { sinifBolumu: _, ...eski } = yeniDurum(0);
    expect(kayitCoz(JSON.stringify({ ...eski, surum: 6 })).sinifBolumu).toEqual({});
    yeniTur(o.durum, o.hayat);
    expect([o.durum.sinif, o.durum.sinifBolumu]).toEqual(['muhafiz', {}]);
  });
  it('resette yalnızca oynanan sınıfın atlanan seviyeleri öz verir', () => {
    const o = oyunKur();
    const hayat = { ...o.hayat, baslangicSeviyesi: 5 };
    o.durum.tecrube = Object.fromEntries(SINIFLAR.map((s) => [s, seviyeEsigi(5)]));
    const hic = resetBilgisi(o.durum, hayat).oz;
    o.durum.tecrube.muhafiz = seviyeEsigi(20);
    expect(resetBilgisi(o.durum, hayat).oz - hic).toBe(4);
  });
});
