import type { Oyun } from '../src/mantik/oyun';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { karaDelikKur } from '../sunucu/karaDelik.mjs';
import { yeniDurum, type OyunDurumu } from '../src/mantik/kayit';
import type { KapiDurumu } from '../src/mantik/karaDelik';
import { KaraDelikServisi } from '../src/pencere/karaDelikServisi';
import veri from '../src/veri/karaDelik.json';

const pazartesi = Date.UTC(2027, 0, 4, 6);
const bekle = () => new Promise((r) => setTimeout(r, 5));

describe('Kara Delik servisi', () => {
  let an: number;
  let kapali: boolean; // Sunucuya ulaşılamıyor
  let cevapKayip: boolean; // İstek işlenir, cevap gelmez
  let diskDolu: boolean;
  let kayitli: OyunDurumu; // Diskteki oyun kaydı
  let yol: string;
  let oyun: { durum: OyunDurumu; kapi: unknown; dunya: null; kapiBilgisi: { hak: number }; menuKaynagi: Oyun['menuKaynagi']; depo: { islem: null }; kapiBitti(s: unknown): void; kapiBaslat(): void };
  let sunucu: ReturnType<typeof karaDelikKur>;
  let servis: KaraDelikServisi;
  const ac = async () => {
    servis?.kapat();
    oyun = { durum: structuredClone(kayitli), kapi: null, dunya: null, kapiBilgisi: { hak: 0 }, menuKaynagi: { dunya: () => null, karaDelik: () => null }, depo: { islem: null }, kapiBitti: () => {}, kapiBaslat() { this.kapi = { savas: { kapi: { sonGecilen: 0 } } }; } };
    servis = new KaraDelikServisi(oyun as never, {
      hazir: () => true,
      istek: async (is, icerik) => {
        if (kapali) return 0;
        const cevap = sunucu[is]({ id: 'a', ...icerik });
        return cevapKayip ? 0 : structuredClone(cevap) as KapiDurumu | number;
      },
    }, yol, () => { if (!diskDolu) kayitli = structuredClone(oyun.durum); return !diskDolu; });
    await bekle();
  };
  const durum = () => servis.getir({ is: 'durum' });
  const basla = async () => servis.getir({ is: 'basla', guc: (await durum()).durum!.gucler[0]! });
  const bitir = async (dalga: number) => { const savas = { kapi: { sonGecilen: dalga } }; oyun.kapi = null; oyun.kapiBitti(savas); await bekle(); };
  beforeEach(async () => {
    [an, kapali, cevapKayip, diskDolu] = [pazartesi, false, false, false];
    kayitli = yeniDurum(0);
    yol = join(mkdtempSync(join(tmpdir(), 'kapi-')), 'karaDelik.json');
    sunucu = karaDelikKur(veri, {}, { degisti: () => {}, kendisi: () => ({}), reset: () => 0, dlc: () => false }, () => an);
    await ac();
  });
  afterEach(() => servis.kapat());

  it('altın AL\'a basınca bir kez gelir', async () => {
    expect((await basla()).hata).toBeUndefined();
    an += 200_000;
    await bitir(12);
    const { sonuc } = await durum();
    expect(sonuc).toMatchObject({ dalga: 12, rekorlar: [10] });
    expect(oyun.durum.altin).toBe(0);
    await Promise.all([servis.getir({ is: 'al' }), servis.getir({ is: 'al' })]);
    expect(kayitli.altin).toBe(sonuc!.toplam);
    expect((await durum()).sonuc).toBeNull();
    // İkinci giriş: rekor ödülü yinelenmez
    await basla();
    an += 200_000;
    await bitir(12);
    expect((await durum()).sonuc).toMatchObject({ rekorAltini: 0, dalgaAltini: sonuc!.dalgaAltini });
    await servis.getir({ is: 'al' });
    expect(kayitli.altin).toBe(sonuc!.toplam + sonuc!.dalgaAltini);
  });
  it('oyun kayıttan sonra kapanırsa altın ikinci kez verilmez, kayıt yazılamazsa sonuç bekler', async () => {
    await basla();
    an += 200_000;
    await bitir(5);
    const eskiDosya = readFileSync(yol, 'utf8');
    diskDolu = true;
    expect((await servis.getir({ is: 'al' })).hata).toBe('hata.islemOlmadi');
    diskDolu = false;
    await ac(); // Altın kayda geçmemişti, sonuç duruyor
    expect(oyun.durum.altin).toBe(0);
    await servis.getir({ is: 'al' });
    const { altin } = kayitli;
    expect(altin).toBeGreaterThan(0);
    const { writeFileSync } = await import('node:fs');
    writeFileSync(yol, eskiDosya); // Sonuç silinemeden kapanmış gibi
    await ac();
    expect(servis.bekleyenSonuc).toBe(true);
    await servis.getir({ is: 'al' });
    expect(kayitli.altin).toBe(altin);
    expect(servis.bekleyenSonuc).toBe(false);
  });
  it('giriş ortasında kapanırsa geçilen dalgalar sayılır, hak geri gelmez', async () => {
    await basla();
    an += 200_000;
    oyun.kapi = { savas: { kapi: { sonGecilen: 7 } } };
    await ac();
    expect((await durum()).sonuc).toMatchObject({ dalga: 7 });
    expect((await durum()).durum!.hak).toBe(1);
  });
  it('bağlantı giriş sonunda yoksa sonuç sonra gelir', async () => {
    await basla();
    an += 200_000;
    kapali = true;
    await bitir(9);
    expect(await durum()).toMatchObject({ sonuc: null, baglanti: 'yok' });
    kapali = false;
    await ac();
    expect((await durum()).sonuc).toMatchObject({ dalga: 9 });
  });
  it('giriş cevabı kaybolursa yeniden basınca ikinci hak düşmez', async () => {
    const guc = (await durum()).durum!.gucler[0]!;
    cevapKayip = true;
    expect((await servis.getir({ is: 'basla', guc })).hata).toBe('etkinlik.baglantiYok');
    cevapKayip = false;
    expect((await servis.getir({ is: 'basla', guc })).hata).toBeUndefined();
    expect((await durum()).durum!.hak).toBe(1);
  });
});
it('skorlar silinince rekor gider, hak ve alınmış rekor ödülü geri gelmez', () => {
  let an = pazartesi;
  const s = karaDelikKur(veri, {}, { degisti: () => {}, kendisi: () => ({}), reset: () => 0, dlc: () => false }, () => an);
  const durum = () => s.durum({ id: 'a' }) as KapiDurumu;
  const d = s.basla({ id: 'a', guc: durum().gucler[0] }) as KapiDurumu;
  an += 200_000;
  s.dalga({ id: 'a', hafta: d.hafta, no: 1, dalga: 12 });
  s.sil('a');
  expect(durum()).toMatchObject({ dalga: 0, hak: 1, rekorlar: [10], baslangic: 1, enler: [] });
  expect(s.basla({ id: 'a', guc: durum().gucler[0] })).toMatchObject({ giris: { no: 2 } });
});
