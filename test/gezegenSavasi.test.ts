import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/veri/galaksi2.json', async (asil) => { const e = await asil<{ default: object }>(); return { ...e, acik: true, default: { ...e.default, acik: true } }; });
import { bolumBul, Galaksi2 } from '../src/mantik/bolum';
import { bolumDalgalari, organikDalgalari } from '../src/mantik/dalga';
import type { Ozellikler } from '../src/mantik/formuller';
import { gezegenSavasiMi } from '../src/mantik/gezegenSavasi';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { bossOdasiMi, muzikSec } from '../src/mantik/sesler';
import { OYUNCU, Savas, type SavasOlayi } from '../src/mantik/savas';
import galaksi2 from '../src/veri/galaksi2.json';
import siniflar from '../src/veri/siniflar.json';
import veri from '../src/veri/gezegenSavasi.json';

const N = Galaksi2.no({ gezegen: 'organix', asama: 'cekirdek', bolum: 11 })!;
const seyirci: Ozellikler = { ...siniflar.avci.temel, can: 1e12, savunma: 0, saldiri: 1e-9, kacinma: 0 };
const kur = (o = seyirci) => new Savas(N, o, rastgeleKur(5));
function yurut(s: Savas, saniye: number) {
  const hepsi: (SavasOlayi & { t: number })[] = [];
  for (let i = 0; i < saniye * 20 && s.sonuc === 'suruyor'; i++) hepsi.push(...s.ilerle(0.05).map((x) => ({ ...x, t: i / 20 })));
  return hepsi;
}
const kir = (s: Savas) => { s['ana']!.korunma = 0; s['dusmaniVur']({ hedef: s.boss!.id, hasar: 1e18, kritik: false }); };
const cesitler = (o: SavasOlayi[]) => [...new Set(o.flatMap((x) => (x.tur === 'gezegenAtisi' ? [x.saldiri] : [])))].sort();

describe('gezegen savaşı', () => {
  it('Çekirdek 10’dan sonra gelir, tek dalgası gezegendir', () => {
    expect(gezegenSavasiMi(bolumBul(N))).toBe(true);
    expect(gezegenSavasiMi(bolumBul(N - 1))).toBe(false);
    expect(bolumDalgalari(N)).toEqual([['boss']]);
    expect(organikDalgalari(N)).toEqual([]);
    expect(kur().dusmanlar).toHaveLength(1);
    expect(bossOdasiMi({ n: N, dalga: 0, dalgaSayisi: 1 })).toBe(true);
    expect(muzikSec({ n: N, dalga: 0, dalgaSayisi: 1 })).toBe('boss');
  });
  it('her can barı kendi saldırılarını açar, diken ve kaya yalnızca sonuncuda gelir', () => {
    const s = kur();
    expect(cesitler(yurut(s, 25))).toEqual(['kes', 'spor']);
    kir(s);
    expect(s.bossGoruntusu!.bar).toBe(2);
    expect(cesitler(yurut(s, 25))).toEqual(['isin', 'kes', 'spor']);
    kir(s);
    expect(cesitler(yurut(s, 25))).toEqual(['diken', 'isin', 'kaya', 'kes']);
  });
  it('her saldırı değdiğinde vurur, ışın 1,15 saniye dolmadan yakmaz, ayrıca lazer atmaz', () => {
    const s = kur();
    kir(s);
    yurut(s, 3);
    kir(s);
    const o = yurut(s, 30);
    const atislar = o.filter((x) => x.tur === 'gezegenAtisi');
    for (const a of atislar) if (a.tur === 'gezegenAtisi') {
      const d = o.find((x) => x.tur === 'gezegenDarbesi' && x.saldiri === a.saldiri && x.sira === a.sira && x.t >= a.t);
      if (d) expect(d.t - a.t).toBeCloseTo(a.varis, 1);
      if (a.saldiri === 'isin') expect(a.varis).toBeGreaterThan(1.15);
    }
    expect(o.filter((x) => x.tur === 'vurus' && x.hedef === OYUNCU).length).toBeLessThanOrEqual(o.filter((x) => x.tur === 'gezegenDarbesi').length);
    expect(o.some((x) => x.tur === 'atis' && x.kaynak > OYUNCU)).toBe(false);
  });
  it('can bitince çöker, o sırada gemiye bir şey olmaz, sonra patlar ve savaş kazanılır', () => {
    const s = kur({ ...seyirci, can: 1000 });
    for (let i = 0; i < 60; i++) s.ilerle(0.05);
    for (let i = 0; i < 3; i++) kir(s);
    expect(s.bossGoruntusu!.gezegen!.cokus).toBe(0);
    expect(s.sonuc).toBe('suruyor');
    const can = s.can;
    const o = yurut(s, veri.cokus + 0.5);
    expect(o.some((x) => x.tur === 'gezegenDarbesi')).toBe(false);
    expect(s.can).toBeGreaterThanOrEqual(can);
    expect(o.find((x) => x.tur === 'olum')!.t).toBeCloseTo(veri.cokus, 0);
    expect(s.sonuc).toBe('kazandi');
  });
  it('ilk zaferde kesin boss sandığı ve kutlama gelir, sonra gelmez; yenilince 9. bölüme dönülür', () => {
    const oyun = new Oyun(yeniDurum(0), rastgeleKur(2), new YerelKaynak(rastgeleKur(3), () => 'x'));
    const { durum } = oyun;
    durum.enYuksek = 149;
    durum.yenilenBosslar = [149];
    durum.galaksi2 = { organix: { yuzey: 10, tuneller: 10, cekirdek: 10 } };
    oyun['bolumeGit'](N);
    const kazan = () => {
      const o = [];
      for (let i = 0; i < 60; i++) o.push(...oyun.ilerle(0.05));
      for (let i = 0; i < 3; i++) kir(oyun['savas']);
      while (oyun['savas'].sonuc === 'suruyor') o.push(...oyun.ilerle(0.05));
      return o;
    };
    durum.sayac.sonSandik.boss = durum.sayac.oynanan = 1e6; // Normal yoldan sandık düşmesin
    const once = durum.sandiklar.boss.length;
    expect(kazan().filter((x) => x.tur === 'gezegenYokEdildi')).toEqual([{ tur: 'gezegenYokEdildi', gezegen: 'organix' }]);
    expect(durum.sandiklar.boss).toHaveLength(once + 1);
    expect(Galaksi2.gezegenHali(durum.galaksi2, 'organix')).toBe('enkaz');
    oyun['bolumeGit'](N);
    expect(kazan().some((x) => x.tur === 'gezegenYokEdildi')).toBe(false);
    expect(durum.sandiklar.boss).toHaveLength(once + 1);
    expect(Galaksi2.yer(Galaksi2.yenilgi(N, 1))).toEqual({ gezegen: 'organix', asama: 'cekirdek', bolum: galaksi2.asamaBolumu - 1 });
  });
});
