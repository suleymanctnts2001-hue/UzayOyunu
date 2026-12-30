import { describe, expect, it } from 'vitest';
import { dumanKaymasi, halkaNoktasi, KolInisi, taslar, titanDurusu } from '../src/mantik/titanHareketi';
import { etkinlikGunu, gezegenAsamasi } from '../src/mantik/yildizYiyen';
import { Oyun } from '../src/mantik/oyun';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { yeniDurum } from '../src/mantik/kayit';
import { rastgeleKur } from '../src/mantik/rastgele';

describe('Yıldız Yiyen: gün', () => {
  // 4 Ocak 2027 pazartesi, Türkiye saati
  const an = (gun: number, saat: string) => Date.parse(`2027-01-${String(4 + gun).padStart(2, '0')}T${saat}:00+03:00`);
  it('gün 09.00\'da değişir', () => {
    expect(etkinlikGunu(an(0, '08:59'))).toBe(6);
    expect(etkinlikGunu(an(0, '09:00'))).toBe(0);
    expect(etkinlikGunu(an(1, '08:59'))).toBe(0);
    expect(etkinlikGunu(an(6, '23:00'))).toBe(6);
  });
  it('gezegen 4 aşamada yenir', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((g) => gezegenAsamasi(an(g, '12:00')))).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });
});

describe('Yıldız Yiyen: bekleme hareketi', () => {
  const anlar = Array.from({ length: 1080 }, (_, i) => i / 60);
  it('sınırları aşmaz ve hiçbir karede sıçramaz', () => {
    for (const t of anlar) {
      const [a, b] = [titanDurusu(t), titanDurusu(t + 1 / 60)];
      expect(Math.abs(a.yukselme)).toBeLessThanOrEqual(7);
      expect(Math.abs(b.yukselme - a.yukselme)).toBeLessThan(0.2);
      expect(Math.abs(b.arkaKolAci - a.arkaKolAci)).toBeLessThan(0.3);
      expect(Math.abs(b.yildiz - a.yildiz)).toBeLessThan(0.02); // Yıldız yavaş parlar
    }
  });
  it('18 saniyede başa döner', () => {
    expect(titanDurusu(18).yukselme).toBeCloseTo(titanDurusu(0).yukselme, 6);
    expect(dumanKaymasi(18, 0.8).x).toBeCloseTo(dumanKaymasi(0, 0.8).x, 6);
  });
  it('dumanın üst kenarı sabittir', () => {
    for (const t of anlar) expect(dumanKaymasi(t, 0)).toSatisfy((k: { x: number; y: number }) => Math.abs(k.x) + Math.abs(k.y) === 0);
  });
  it('kol 6-10 saniyede bir iner, saldırı başlarken inmez', () => {
    const kol = new KolInisi(() => 0.5);
    const inisler: number[] = [];
    let once = 0;
    for (let t = 0; t < 60; t += 1 / 60) {
      const k = kol.al(t);
      expect(Math.abs(k - once)).toBeLessThan(0.03);
      if (once === 0 && k > 0) inisler.push(t);
      once = k;
    }
    expect(inisler.length).toBeGreaterThan(4);
    inisler.slice(1).forEach((t, i) => expect(t - inisler[i]!).toBeCloseTo(8, 0));
    const bagli = new KolInisi(() => 0.5);
    for (let t = 0; t < 30; t += 1 / 60) expect(bagli.al(t, false)).toBe(0);
  });
  it('taşların bir kısmı önden bir kısmı arkadan geçer, azaltınca durur', () => {
    const on = taslar(3).filter((x) => x.on).length;
    expect(on).toBeGreaterThan(1);
    expect(on).toBeLessThan(8);
    expect(taslar(3, true)).toEqual(taslar(8, true));
    expect(halkaNoktasi(Math.PI / 2).yakinlik).toBe(1);
  });
});

it('etkinlik açıkken normal savaş kaldığı yerde bekler', () => {
  const oyun = new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
  for (let i = 0; i < 100; i++) oyun.ilerle(0.05);
  const once = oyun.goruntu();
  oyun.etkinligiAc({ asama: 1, can: 1, sure: 1 });
  for (let i = 0; i < 400; i++) oyun.ilerle(0.05);
  expect(oyun.goruntu().dusmanlar).toEqual([]);
  oyun.etkinligiAc(null);
  const { savasNo: _, ...sonra } = oyun.goruntu();
  const { savasNo: __, ...ilk } = once;
  expect(sonra).toEqual(ilk);
});
