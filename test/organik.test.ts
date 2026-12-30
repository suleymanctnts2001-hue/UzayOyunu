import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/veri/galaksi2.json', async (asil) => { const e = await asil<{ default: object }>(); return { ...e, acik: true, default: { ...e.default, acik: true } }; });
import { bolumDalgalari, dalgaGucu, dalgaOlcegi, organikDalgalari } from '../src/mantik/dalga';
import type { Ozellikler } from '../src/mantik/formuller';
import { gorevi, konum, organikTanimi, zeminde, type OrganikAdi } from '../src/mantik/organik';
import { rastgeleKur } from '../src/mantik/rastgele';
import { OYUNCU, Savas, type Dusman, type SavasOlayi } from '../src/mantik/savas';
import dusmanVerisi from '../src/veri/dusmanlar.json';
import galaksi2 from '../src/veri/galaksi2.json';
import siniflar from '../src/veri/siniflar.json';

const { tipler } = dusmanVerisi;
const N = Array.from({ length: 30 }, (_, i) => 150 + i);
/** Ölmez, vurduğu da öldürmez: yaratıkların davranışı izlenir. */
const seyirci: Ozellikler = { ...siniflar.avci.temel, can: 1e12, savunma: 0, saldiri: 1e-9, kacinma: 0 };
/** Yalnızca verilen yaratıklarla bir savaş. */
function sahne(adlar: OrganikAdi[], o = seyirci, destekler: ConstructorParameters<typeof Savas>[3] = []) {
  const s = new Savas(150, o, rastgeleKur(3), destekler);
  s.dusmanlar = [];
  s['organikGetir'](adlar);
  return s;
}
const bul = (s: Savas, ad: OrganikAdi) => s.dusmanlar.find((d) => d.organik?.ad === ad);
function yurut(s: Savas, saniye: number, her?: (olaylar: SavasOlayi[], t: number) => void) {
  const hepsi: (SavasOlayi & { t: number })[] = [];
  for (let i = 0; i < saniye * 20; i++) {
    const o = [...s.ilerle(0.05)];
    her?.(o, i / 20);
    hepsi.push(...o.map((x) => ({ ...x, t: i / 20 })));
  }
  return hepsi;
}
const gemiye = <T extends SavasOlayi>(o: T[]) => o.filter((x) => x.tur === 'vurus' && x.hedef === OYUNCU);

describe('2. galaksinin dalgaları', () => {
  it('her aşamada yalnızca o aşamanın yaratıkları gelir, büyüyenden dalgada bir tane olur', () => {
    for (const n of N) {
      const asama = (['yuzey', 'tuneller', 'cekirdek'] as const)[Math.floor((n - 150) / 10)]!;
      for (const d of organikDalgalari(n)) {
        for (const ad of d) expect(galaksi2.gezegenler[0]!.yaratiklar[asama]).toContain(ad);
        for (const ad of ['dokunac', 'kese'] as const) expect(d.filter((x) => x === ad).length).toBeLessThan(2);
      }
    }
    const gorulen = new Set(N.flatMap((n) => organikDalgalari(n).flat()));
    expect(gorulen.size).toBe(12);
  });
  it('son dalga en kalabalığıdır, gücü ve ödülü boss kadardır', () => {
    for (const n of N) {
      const dalgalar = organikDalgalari(n);
      const enCok = Math.max(...dalgalar.slice(0, -1).map((d) => d.length));
      expect(dalgalar.at(-1)!.length).toBeGreaterThan(enCok);
      expect(bolumDalgalari(n).at(-1)).toEqual([n % 10 === 9 ? 'boss' : n % 10 === 4 ? 'ortaboss' : 'miniboss']);
      const can = dalgaGucu(dalgalar.at(-1)!.map(gorevi)).can * dalgaOlcegi(n, dalgalar.length - 1).can;
      const boss = n % 10 === 9 ? 20 : n % 10 === 4 ? 10 : 5;
      expect(can / boss).toBeGreaterThan(0.75);
      expect(can / boss).toBeLessThan(1.35);
    }
  });
  it('sahnede boss yoktur, son dalganın payları bir boss ödülü eder', () => {
    const s = new Savas(154, seyirci, rastgeleKur(1));
    s.dalga = s.dalgaSayisi - 1;
    s.dusmanlar = [];
    s['dalgaGetir']();
    expect(s.boss).toBeUndefined();
    expect(s.dusmanlar.every((d) => d.odulTipi === 'ortaboss' && !tipler[d.tip].boss)).toBe(true);
    expect(s.dusmanlar.reduce((t, d) => t + d.pay, 0)).toBeCloseTo(1);
    s.oyuncu = { ...seyirci, saldiri: 1e12 };
    const olen = yurut(s, 40).filter((o) => o.tur === 'olum');
    expect(olen.filter((o) => o.tur === 'olum' && o.sonuncu)).toHaveLength(1);
    expect(s.sonuc).toBe('kazandi');
  });
});

describe('yaratıkların davranışı', () => {
  it('saniyedeki hasar görevinkidir, yalnızca değdiği anda vurur', () => {
    for (const ad of ['larva', 'raptor', 'ucan_parazit', 'golge_avcisi', 'zirhli_kovan', 'ravager', 'dokunac', 'diken_surungeni', 'asit_tukurucu'] as const) {
      const s = sahne([ad]);
      const guc = bul(s, ad)!.saldiri;
      const olaylar = yurut(s, 63);
      const degen = olaylar.filter((o) => o.tur === 'organikVurdu');
      const vuran = gemiye(olaylar);
      expect(vuran.length, ad).toBe(degen.length);
      expect(vuran[0]!.t, ad).toBeGreaterThan(1.4);
      const hiz = tipler[gorevi(ad)].hiz;
      const toplam = vuran.reduce((t, o) => t + (o.tur === 'vurus' ? o.hasar : 0), 0) / (guc * hiz * 60);
      expect(toplam, ad).toBeGreaterThan(0.85);
      expect(toplam, ad).toBeLessThan(1.08);
    }
  });
  it('mermiyi yalnızca Diken Sürüngeni ve Asit Tükürücü atar', () => {
    for (const ad of Object.keys({ larva: 0, raptor: 0, diken_surungeni: 5, asit_tukurucu: 1, ravager: 0 }) as OrganikAdi[]) {
      const s = sahne([ad]);
      const o = yurut(s, 6);
      expect(s.mermiler.filter((m) => m.kaynak > OYUNCU)).toHaveLength(0);
      const atis = o.filter((x) => x.tur === 'organikAtis');
      if (ad === 'diken_surungeni') expect(atis.length % 5).toBe(0);
      expect(atis.length > 0).toBe(ad === 'diken_surungeni' || ad === 'asit_tukurucu');
    }
  });
  it('yerdekiler zeminde, uçanlar havada; ekranın dışındayken hedef olmaz', () => {
    const s = sahne(['larva', 'zirhli_kovan', 'ucan_parazit', 'golge_avcisi', 'damar_emici']);
    yurut(s, 20, () => {
      for (const d of s.dusmanlar) {
        const { x, y } = konum(d.organik!);
        if (d.giris >= 1) expect(x).toBeLessThan(875);
        if (['ucan_parazit', 'golge_avcisi', 'damar_emici'].includes(d.organik!.ad)) expect(y).toBeLessThan(150);
        else if (d.organik!.hal !== 'zipla') expect(y).toBeCloseTo(169);
      }
    });
  });
  it('yaratık yerinden sıçramaz', () => {
    for (const ad of ['larva', 'raptor', 'ucan_parazit', 'golge_avcisi', 'ravager', 'zirhli_kovan'] as const) {
      const s = sahne([ad]);
      let once = konum(bul(s, ad)!.organik!);
      yurut(s, 25, () => {
        const simdi = konum(bul(s, ad)!.organik!);
        expect(Math.hypot(simdi.x - once.x, simdi.y - once.y), `${ad} ${bul(s, ad)!.organik!.hal}`).toBeLessThan(ad === 'golge_avcisi' ? 90 : 62);
        once = simdi;
      });
    }
  });
  it('Asit Böceği yaklaşınca 1,7 saniye şişer ve patlar, önce ölürse zarar vermez', () => {
    const s = sahne(['asit_bocegi']);
    let sisme = 0;
    const o = yurut(s, 8, () => { if (bul(s, 'asit_bocegi')?.organik!.hal === 'sis') sisme += 0.05; });
    expect(sisme).toBeCloseTo(1.7, 0);
    expect(o.filter((x) => x.tur === 'carpma')).toHaveLength(1);
    const patladi = o.find((x) => x.tur === 'carpma')!.t;
    expect(gemiye(o).filter((x) => x.t <= patladi)).toHaveLength(1);
    const k = sahne(['asit_bocegi']);
    yurut(k, 3);
    k['dusmaniVur']({ hedef: k.dusmanlar[0]!.id, hasar: 1e15, kritik: false });
    expect(gemiye(yurut(k, 1.8))).toHaveLength(0);
  });
  it('Damar Emici en yaralıyı iyileştirir, kendini iyileştirmez ve vurmaz', () => {
    const s = sahne(['golge_avcisi', 'ravager', 'damar_emici']);
    yurut(s, 4);
    for (const [ad, oran] of [['golge_avcisi', 0.6], ['ravager', 0.3], ['damar_emici', 0.2]] as const) bul(s, ad)!.can = bul(s, ad)!.enCokCan * oran;
    yurut(s, 3.6);
    const oran = (ad: OrganikAdi) => bul(s, ad)!.can / bul(s, ad)!.enCokCan;
    expect(oran('ravager')).toBeGreaterThan(0.42);
    expect(oran('golge_avcisi')).toBeCloseTo(0.6);
    expect(oran('damar_emici')).toBeCloseTo(0.2);
  });
  it('kalkanlı öndeyken mermiler arkasına geçmez', () => {
    const s = sahne(['zirhli_kovan', 'golge_avcisi']);
    yurut(s, 3);
    const arka = bul(s, 'golge_avcisi')!;
    s['atesEt'](OYUNCU, arka.id, 1, false);
    yurut(s, 0.5);
    expect(arka.can).toBeCloseTo(arka.enCokCan);
    expect(bul(s, 'zirhli_kovan')!.kalkan).toBeLessThan(bul(s, 'zirhli_kovan')!.enCokKalkan);
  });
  it('sersem yaratık havada bile durur', () => {
    const s = sahne(['raptor']);
    yurut(s, 2);
    const d = s.dusmanlar[0]!;
    d.sersem = 1;
    const once = konum(d.organik!);
    yurut(s, 0.9);
    expect(konum(d.organik!)).toEqual(once);
  });
});

describe('zeminde büyüyenler', () => {
  const buyuyen = (s: Savas): Dusman => s.dusmanlar.find((d) => zeminde(d.organik!.ad))!;
  it('büyürken ne vurur ne vurulur, alan hasarı da işlemez, silah başkasına döner', () => {
    const s = sahne(['dokunac', 'kese', 'raptor']);
    yurut(s, 3.8, (o) => {
      for (const d of s.dusmanlar) if (zeminde(d.organik!.ad)) {
        expect(d.giris).toBeLessThan(1);
        expect(d.can).toBe(d.enCokCan);
        expect(s['hedefBul']()).not.toBe(d);
      }
      expect(o.some((x) => x.tur === 'organikVurdu' && x.x < 330 && bul(s, 'raptor') === undefined)).toBe(false);
      s['herkesiPatlat'](1e-9);
      for (const d of s.dusmanlar) if (d.giris < 1) s['dusmaniVur']({ hedef: d.id, hasar: 1e15, kritik: false });
    });
    yurut(s, 0.6);
    expect(buyuyen(s).giris).toBe(1);
  });
  it('yalnızca büyüyen kalırsa 3 kat hızlı büyür', () => {
    const sure = (adlar: OrganikAdi[]) => {
      const s = sahne(adlar);
      let t = 0;
      while (buyuyen(s).giris < 1) (s.ilerle(0.05), (t += 0.05));
      return t;
    };
    expect(sure(['dokunac', 'raptor'])).toBeCloseTo(organikTanimi('dokunac').buyu!, 0);
    expect(sure(['dokunac'])).toBeCloseTo(organikTanimi('dokunac').buyu! / 3, 0);
  });
  it('olgunlaşan kese patlar ve ödülsüz 4 larva çıkarır, önce öldürülürse çıkarmaz', () => {
    const s = sahne(['kese', 'raptor']);
    const o = yurut(s, 10.5);
    expect(o.filter((x) => x.tur === 'organikDogdu')).toHaveLength(1);
    expect(bul(s, 'kese')).toBeUndefined();
    const larvalar = s.dusmanlar.filter((d) => d.organik!.ad === 'larva');
    expect(larvalar).toHaveLength(4);
    expect(larvalar.every((d) => d.odulsuz)).toBe(true);
    const k = sahne(['kese', 'raptor']);
    yurut(k, 6);
    k['dusmaniVur']({ hedef: bul(k, 'kese')!.id, hasar: 1e15, kritik: false });
    yurut(k, 8);
    expect(k.dusmanlar.map((d) => d.organik!.ad)).toEqual(['raptor']);
  });
  it('kim kaçıncı sırada gelirse gelsin vurulabileceği yerde durur', () => {
    const { tuneller = [], cekirdek = [] } = galaksi2.gezegenler[0]!.yaratiklar as Partial<Record<string, string[]>>;
    for (const ad of new Set([...tuneller, ...cekirdek]) as Set<OrganikAdi>) {
      const s = sahne([ad, ad, ad, ad]);
      const gorulen = new Set<number>();
      yurut(s, 14, () => s.dusmanlar.forEach((d) => d.giris >= 1 && gorulen.add(d.id)));
      expect(gorulen.size, ad).toBeGreaterThanOrEqual(4);
    }
  });
});
