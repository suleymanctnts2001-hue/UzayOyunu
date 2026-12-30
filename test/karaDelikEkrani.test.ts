import { describe, expect, it } from 'vitest';
import { karaDelikKur } from '../sunucu/karaDelik.mjs';
import { filoAltini, dakikalikAltin } from '../src/mantik/dunyaEtkinligi';
import { dalgaDakikasi, kapiOzellikleri, kapiSonucu, type KapiDurumu, type KapiGucu, type KapiKurali } from '../src/mantik/karaDelik';
import { yeniDurum } from '../src/mantik/kayit';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import veri from '../src/veri/karaDelik.json';

const SAAT = 3_600_000;
const cumartesi = Date.UTC(2027, 0, 2, 6); // 09.00 Türkiye
function kur() {
  const s = { an: cumartesi, reset: 0 };
  const sunucu = karaDelikKur(veri, {}, { degisti: () => {}, kendisi: () => ({}), reset: () => s.reset }, () => s.an);
  const durum = () => sunucu.durum({ id: 'a' }) as KapiDurumu;
  const basla = () => sunucu.basla({ id: 'a', guc: durum().gucler[0] });
  const dalga = (d: number) => { const { hafta, giris } = durum(); return sunucu.dalga({ id: 'a', hafta, no: giris?.no, dalga: d }); };
  return { s, sunucu, durum, basla, dalga };
}

describe('Kara Delik: hafta sonu', () => {
  it('cumartesi 09.00 açılır, pazartesi 08.00 kapanır', () => {
    const { s, durum } = kur();
    const acik = (an: number) => ((s.an = an), durum().acik);
    expect([acik(cumartesi - 1), acik(cumartesi), acik(cumartesi + 47 * SAAT - 1), acik(cumartesi + 47 * SAAT)]).toEqual([false, true, true, false]);
    expect(durum().acilis).toBe(cumartesi + 168 * SAAT);
  });
  it('günde 2 giriş, 09.00\'da yenilenir, birikmez, pazartesi sabahı pazar sayılır', () => {
    const { s, durum, basla } = kur();
    expect(durum().hak).toBe(2);
    basla(); basla();
    expect(durum().hak).toBe(0);
    expect(basla()).toBe(429);
    s.an = cumartesi + 24 * SAAT;
    expect(durum()).toMatchObject({ hak: 2, pazar: true });
    basla();
    s.an = cumartesi + 46 * SAAT;
    expect(durum().hak).toBe(1);
    s.an = cumartesi + 47 * SAAT;
    expect(basla()).toBe(423);
  });
  it('üç güç o gün değişmez, kurallar sırayla döner, listede olmayan güç seçilemez', () => {
    const { s, sunucu, durum } = kur();
    const ilk = durum().gucler;
    s.an += 20 * SAAT;
    expect(durum().gucler).toEqual(ilk);
    expect(new Set(ilk).size).toBe(3);
    expect(sunucu.basla({ id: 'a', guc: Object.keys(veri.gucler).find((g) => !ilk.includes(g as KapiGucu)) })).toBe(400);
    const kurallar = Array.from({ length: 5 }, (_, i) => ((s.an = cumartesi + i * 168 * SAAT), durum().kural));
    expect(new Set(kurallar.slice(0, 4)).size).toBe(4);
    expect(kurallar[4]).toBe(kurallar[0]);
    const gucler = Array.from({ length: 40 }, (_, i) => ((s.an = cumartesi + i * 168 * SAAT), durum().gucler)).flat();
    expect(new Set(gucler).size).toBe(6);
  });
  it('olamayacak dalgayı reddeder, rekoru bir kez sayar, başlangıç 10 geriden, terfide baştan', () => {
    const { s, durum, basla, dalga } = kur();
    basla();
    expect(dalga(30)).toBe(400); // Başlar başlamaz 30 dalga geçilemez
    s.an += 300_000;
    expect(dalga(61)).toBe(400);
    expect(dalga(12)).toMatchObject({ dalga: 12, rekorlar: [10], giris: { eski: 0, rekorlar: [10] } });
    expect(dalga(12)).toMatchObject({ giris: { rekorlar: [10] } });
    expect(dalga(25)).toMatchObject({ dalga: 25, giris: { rekorlar: [10, 20] } });
    expect(durum().baslangic).toBe(15);
    basla();
    s.an += 60_000;
    expect(dalga(14)).toBe(400); // Başlangıcın altında
    expect(dalga(16)).toMatchObject({ dalga: 25, giris: { dalga: 16, eski: 25, rekorlar: [] } });
    s.reset = 1;
    expect(durum().baslangic).toBe(1);
    s.reset = 0;
    s.an = cumartesi + 168 * SAAT;
    expect(durum()).toMatchObject({ dalga: 0, rekorlar: [], baslangic: 15, enler: [{ once: 1, dalga: 25 }] });
  });
});

it('altın: atlananlar dahil her dalga, rekorlar ve Define yalnız dalga altınına', () => {
  expect(dalgaDakikasi(0)).toBe(0);
  expect(dalgaDakikasi(2)).toBeCloseTo(0.55 + 0.6);
  const giris = { no: 1, dalga: 12, eski: 0, rekorlar: [10] };
  const sade = kapiSonucu(giris, 100, 'yikim');
  expect(sade.dalgaAltini).toBe(Math.round(100 * (6 + 3.9)));
  expect(sade.rekorAltini).toBe(1500);
  expect(kapiSonucu(giris, 100, 'define')).toMatchObject({ dalgaAltini: Math.round(100 * 9.9 * 1.2), rekorAltini: 1500 });
  const d = yeniDurum(0);
  expect(filoAltini(d, 1)).toBe(Math.round(dakikalikAltin(d) * 120));
});

describe('Kara Delik: güçler ve kurallar', () => {
  const temel = new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x')).savas.oyuncu;
  const savas = (guc: KapiGucu | null, kural: KapiKurali | null, saldiri = 0) => new Savas(0, kapiOzellikleri({ ...temel, saldiri, can: 1e9, kacinma: 0, canYenileme: 0 }, { guc, kural }), rastgeleKur(5), [], undefined, 0, null, { dalga: 1, guc, kural });
  const oynat = (s: Savas, sure: number) => { const o = []; for (let i = 0; i < sure * 20; i++) o.push(...s.ilerle(0.05)); return o; };
  it('gemiye etkileri', () => {
    const o = (guc: KapiGucu | null, kural: KapiKurali | null = null) => kapiOzellikleri(temel, { guc, kural });
    expect(o('yikim').saldiri / temel.saldiri).toBeCloseTo(1.2);
    expect(o('dayaniklilik').can / temel.can).toBeCloseTo(1.25);
    expect(o('seriAtis', 'zamanKirilmasi').saldiriHizi / temel.saldiriHizi).toBeCloseTo(1.15 * 1.3);
    expect(o('keskinGoz').kritikSansi - temel.kritikSansi).toBeCloseTo(0.1);
    expect(o(null, 'kritikFirtina').kritikHasari / temel.kritikHasari).toBeCloseTo(2);
    expect(o('define')).toEqual(temel);
  });
  it('Onarım dalga sonunda canı yeniler', () => {
    const s = savas('onarim', null, 1e9);
    s.can = 5e8;
    for (let i = 0; i < 2000 && s.kapi!.dalga === 1; i++) s.ilerle(0.05);
    expect(s.can / s.oyuncu.can).toBeGreaterThan(0.54);
  });
  it('Sürü sayıyı iki katına çıkarır, canı yarılar; Kritik Fırtına düşmana da kritik verir; Zaman Kırılması sık vurdurur', () => {
    const [sade, suru] = [savas(null, null), savas(null, 'suru')];
    oynat(sade, 3); oynat(suru, 3);
    expect(suru.dusmanlar[0]!.enCokCan / sade.dusmanlar[0]!.enCokCan).toBeCloseTo(0.5);
    const say = (kural: KapiKurali | null) => oynat(savas(null, kural), 60).filter((o) => o.tur === 'yaratikVurdu').length;
    expect(say('zamanKirilmasi')).toBeGreaterThan(say(null) * 1.15);
    expect(say('agirCekim')).toBeLessThan(say(null) * 0.9);
    const kritik = (kural: KapiKurali | null) => oynat(savas(null, kural), 60).filter((o) => o.tur === 'vurus' && o.hedef === 0 && o.kritik).length;
    expect(kritik(null)).toBe(0);
    expect(kritik('kritikFirtina')).toBeGreaterThan(0);
  });
});
