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
const pazartesi = Date.UTC(2027, 0, 4, 6); // 09.00 Türkiye
function kur() {
  const s = { an: pazartesi, reset: 0, dlc: false };
  const sunucu = karaDelikKur(veri, {}, { degisti: () => {}, kendisi: () => ({}), reset: () => s.reset, dlc: () => s.dlc }, () => s.an);
  const durum = () => sunucu.durum({ id: 'a' }) as KapiDurumu;
  const basla = () => sunucu.basla({ id: 'a', guc: durum().gucler[0] });
  const dalga = (d: number) => { const { hafta, giris } = durum(); return sunucu.dalga({ id: 'a', hafta, no: giris?.no, dalga: d }); };
  return { s, sunucu, durum, basla, dalga };
}

describe('Kara Delik: haftalık düzen', () => {
  it('her gün açık, kural ve rekorlar pazartesi 09.00\'da yenilenir', () => {
    const { s, durum } = kur();
    const { hafta, kural, bitis } = durum();
    expect(bitis).toBe(pazartesi + 168 * SAAT);
    for (let g = 0; g < 7; g++) {
      s.an = pazartesi + g * 24 * SAAT;
      expect(durum()).toMatchObject({ hak: 2, hafta, kural });
    }
    s.an = bitis;
    expect(durum().hafta).toBe(hafta + 1);
    expect(durum().kural).not.toBe(kural);
  });
  it('günde 2 giriş, DLC ile 3, 09.00\'da yenilenir, birikmez', () => {
    const { s, durum, basla } = kur();
    basla(); basla();
    expect(durum()).toMatchObject({ hak: 0, enCok: 2 });
    expect(basla()).toBe(429);
    s.dlc = true;
    expect(durum()).toMatchObject({ hak: 1, enCok: 3 });
    basla();
    expect(basla()).toBe(429);
    s.dlc = false; // Sahiplik gün içinde biterse hak eksiye düşmez
    expect(durum().hak).toBe(0);
    s.an = pazartesi + 24 * SAAT - 1;
    expect(basla()).toBe(429);
    s.an = pazartesi + 72 * SAAT;
    expect(durum().hak).toBe(2);
  });
  it('hafta dönerken süren giriş geçen haftaya sayılır', () => {
    const { s, sunucu, durum, basla } = kur();
    s.an = pazartesi + 168 * SAAT - 100_000;
    const { hafta } = basla() as KapiDurumu;
    s.an += 200_000;
    expect(sunucu.dalga({ id: 'a', hafta, no: 1, dalga: 12 })).toMatchObject({ hafta: hafta + 1, dalga: 0, rekorlar: [], hak: 2, giris: { no: 1, dalga: 12, rekorlar: [10] } });
    expect(durum()).toMatchObject({ giris: null, enler: [{ once: 1, dalga: 12 }] });
    s.an += 168 * SAAT;
    durum();
    expect(sunucu.dalga({ id: 'a', hafta, no: 1, dalga: 13 })).toBe(409);
  });
  it('üç güç o gün değişmez, kurallar sırayla döner, listede olmayan güç seçilemez', () => {
    const { s, sunucu, durum } = kur();
    const ilk = durum().gucler;
    s.an += 20 * SAAT;
    expect(durum().gucler).toEqual(ilk);
    expect(new Set(ilk).size).toBe(3);
    expect(sunucu.basla({ id: 'a', guc: Object.keys(veri.gucler).find((g) => !ilk.includes(g as KapiGucu)) })).toBe(400);
    const kurallar = Array.from({ length: 5 }, (_, i) => ((s.an = pazartesi + i * 168 * SAAT), durum().kural));
    expect(new Set(kurallar.slice(0, 4)).size).toBe(4);
    expect(kurallar[4]).toBe(kurallar[0]);
    const gucler = Array.from({ length: 40 }, (_, i) => ((s.an = pazartesi + i * 168 * SAAT), durum().gucler)).flat();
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
    s.an = pazartesi + 168 * SAAT;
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
