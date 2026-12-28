import { describe, expect, it } from 'vitest';
import { adminUygula } from '../src/mantik/admin';
import { seviyeEsigi } from '../src/mantik/ekonomi';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import type { Ozellikler } from '../src/mantik/formuller';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import { agac, aktifDegerleri, bosPuan, geriAlmaBedeli, type AgacSinifi, type SavasYetenekleri } from '../src/mantik/yetenek';
import siniflar from '../src/veri/siniflar.json';
import veri from '../src/veri/yetenekler.json';

const kur = (seviye: number, altin = 0) =>
  new Oyun({ ...yeniDurum(0), altin, tecrube: { avci: seviyeEsigi(seviye) } }, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
const guclu: Ozellikler = { ...siniflar.avci.temel, can: 1e9, kritikSansi: 0, canYenileme: 0 };
const savasKur = (y: Partial<SavasYetenekleri>, o = guclu) => new Savas(0, o, rastgeleKur(1), [], { aktifler: [], usta: null, ...y });
const yurut = (s: Savas, sn: number) => {
  const olaylar = [];
  for (let i = 0; i < sn * 20; i++) olaylar.push(...s.ilerle(0.05).map((o) => ({ ...o, an: i / 20 })));
  return olaylar;
};

const zincir = (o: Oyun) => {
  for (const id of ['seri_atis', 'saldiri', 'plazma_mizragi', 'savunma', 'kacis', 'bekleme', 'asiri_yuk'] as const) expect(o.yetenekArtir(id).tamam).toBe(true);
};

describe('ağaç', () => {
  it('öncekini açmadan sonraki açılmaz, üstü açıkken geri alınmaz', () => {
    const o = kur(80, 1e9);
    for (const id of ['can', 'plazma_mizragi', 'kacis', 'fuze_salvosu', 'cift_atis'] as const) {
      expect(o.yetenekArtir(id)).toEqual({ tamam: false, hata: 'hata.oncekiGerek' });
    }
    zincir(o);
    expect(o.yetenekGeriAl('saldiri')).toEqual({ tamam: false, hata: 'hata.ustuAcik' });
    o.yetenekArtir('can'); // Başka bir pasif zinciri ayakta tutar
    expect(o.yetenekGeriAl('saldiri').tamam).toBe(true);
    expect(o.yetenekGeriAl('seri_atis')).toEqual({ tamam: false, hata: 'hata.ustuAcik' });
    expect(o.yetenekGeriAl().tamam).toBe(true);
  });
  it('her sınıfta 5 aktif, 9 pasif, 3 usta var ve hepsi tanımlı', () => {
    for (const s of Object.keys(veri.agaclar) as AgacSinifi[]) {
      const { kademeler, usta } = agac(s);
      const aktif = kademeler.flatMap((k) => k.aktif);
      const pasif = kademeler.flatMap((k) => k.pasif);
      expect([aktif.length, pasif.length, usta.length]).toEqual([5, 9, 3]);
      for (const id of aktif) expect(veri.aktifler).toHaveProperty(id);
      for (const id of pasif) expect(veri.pasifler).toHaveProperty(id);
      for (const id of usta) expect(veri.ustalar).toHaveProperty(id);
    }
  });
  it('seviye başına 1 puan, kademe seviyesi gelmeden açılmaz', () => {
    const o = kur(14);
    expect(bosPuan(o.yetenek, o.seviye)).toBe(14);
    expect(o.yetenekArtir('plazma_mizragi')).toEqual({ tamam: false, hata: 'hata.seviyeYetmez' });
    expect(o.yetenekArtir('saldiri')).toEqual({ tamam: false, hata: 'hata.oncekiGerek' });
    o.yetenekArtir('seri_atis');
    for (let i = 0; i < 10; i++) expect(o.yetenekArtir('saldiri').tamam).toBe(true);
    expect(o.yetenekArtir('saldiri')).toEqual({ tamam: false, hata: 'hata.enYuksek' });
    for (let i = 0; i < 3; i++) o.yetenekArtir('can');
    expect(o.yetenekArtir('can')).toEqual({ tamam: false, hata: 'hata.puanYok' });
    expect(o.savas.oyuncu.saldiri).toBeCloseTo(12 * 1.025 ** 13 * 1.15);
  });
  it('yalnızca 1 usta pasif seçilir, başka sınıfın yeteneği alınamaz', () => {
    const o = kur(80);
    zincir(o);
    expect(o.yetenekArtir('cift_atis').tamam).toBe(true);
    expect(o.yetenekArtir('zaman_kirici')).toEqual({ tamam: false, hata: 'hata.tekUsta' });
    expect(o.yetenekArtir('napalm').tamam).toBe(false);
  });
  it('puan altınla geri alınır, yuva boşalır', () => {
    const o = kur(20, geriAlmaBedeli(20));
    o.yetenekArtir('seri_atis');
    expect(o.yetenek.yuvalar).toEqual(['seri_atis', null]);
    expect(o.yetenekGeriAl('seri_atis').tamam).toBe(true);
    expect([o.durum.altin, o.yetenek.yuvalar[0], bosPuan(o.yetenek, 20)]).toEqual([0, null, 20]);
    o.yetenekArtir('seri_atis');
    expect(o.yetenekGeriAl()).toEqual({ tamam: false, hata: 'hata.altinYetmez' });
  });
  it('2. yuva kök açılana kadar kilitli, dolu yuvalar yer değiştirir', () => {
    const o = kur(20);
    for (const id of ['seri_atis', 'can', 'plazma_mizragi'] as const) o.yetenekArtir(id);
    expect(o.yetenekKusan(1, 'plazma_mizragi')).toEqual({ tamam: false, hata: 'hata.yuvaKilitli' });
    o.durum.hayat = { kok: 1 };
    o.yetenekKusan(1, 'plazma_mizragi');
    o.yetenekKusan(0, 'plazma_mizragi');
    expect(o.yetenek.yuvalar).toEqual(['plazma_mizragi', 'seri_atis']);
    expect(o.savas.yetenekGoruntusu.map((y) => y.id)).toEqual(['plazma_mizragi', 'seri_atis']);
  });
  it('kayıtta fazla puan ve açılmamış yetenek atılır', () => {
    const d = { ...yeniDurum(0), tecrube: { avci: seviyeEsigi(2) }, yetenek: { avci: { puan: { can: 1, saldiri: 50, seri_atis: 1, plazma_mizragi: 1, napalm: 3 }, yuvalar: ['plazma_mizragi', null] } } };
    const { puan, yuvalar } = kayitCoz(JSON.stringify(d)).yetenek.avci!;
    expect([puan, yuvalar]).toEqual([{ seri_atis: 1, saldiri: 1 }, [null, null]]);
  });
  it('seviye: anlık yetenek %8 güçlenir, süreli olan %3 kısalır', () => {
    expect(aktifDegerleri('plazma_mizragi', 10)).toEqual({ etki: { hasar: expect.closeTo(5 * 1.72) }, bekleme: 10 });
    expect(aktifDegerleri('seri_atis', 10)).toEqual({ etki: { hizCarpani: 3, sure: 3 }, bekleme: expect.closeTo(12 * 0.73) });
  });
});

describe('savaşta', () => {
  it('Seri Atış 3 saniyede 3 kat atar ve beklemesi dolunca yinelenir', () => {
    const o = { ...guclu, saldiri: 0.001 };
    const say = (s: Savas) => yurut(s, 14);
    const y = say(savasKur({ aktifler: [{ id: 'seri_atis', seviye: 1 }] }, o));
    const kullanim = y.filter((e) => e.tur === 'yetenek');
    expect(kullanim).toHaveLength(2);
    expect(kullanim[1]!.an - kullanim[0]!.an).toBeCloseTo(12, 0);
    const atis = (olaylar: typeof y, bas: number) => olaylar.filter((e) => e.tur === 'atis' && e.kaynak === 0 && e.an >= bas && e.an < bas + 3).length;
    expect(atis(y, kullanim[0]!.an)).toBeGreaterThanOrEqual(8);
    expect(atis(say(savasKur({}, o)), kullanim[0]!.an)).toBeLessThanOrEqual(4);
  });
  it('Plazma Mızrağı 5 kat vurur', () => {
    const vuruslar = yurut(savasKur({ aktifler: [{ id: 'plazma_mizragi', seviye: 1 }] }, { ...guclu, saldiri: 0.1 }), 3).filter((e) => e.tur === 'vurus' && e.hedef !== 0);
    expect(Math.max(...vuruslar.map((e) => ('hasar' in e ? e.hasar : 0)))).toBeCloseTo(0.5);
  });
  it('Füze Salvosu 6 füzeyi düşmanlara dağıtır', () => {
    const s = savasKur({ aktifler: [{ id: 'fuze_salvosu', seviye: 1 }] }, { ...guclu, saldiri: 0.01 });
    while (!s.mermiler.some((m) => m.yetenek)) s.ilerle(0.05);
    const fuzeler = s.mermiler.filter((m) => m.yetenek);
    expect([fuzeler.length, new Set(fuzeler.map((m) => m.hedef)).size]).toEqual([6, 3]);
  });
  it('Kaçış yalnızca can yarının altındayken çalışır ve hasarı keser', () => {
    const s = savasKur({ aktifler: [{ id: 'kacis', seviye: 1 }] }, { ...guclu, saldiri: 0.001 });
    expect(yurut(s, 5).some((e) => e.tur === 'yetenek')).toBe(false);
    s.can = s.oyuncu.can * 0.4;
    s.ilerle(0.05);
    const can = s.can;
    yurut(s, 1.8);
    expect(s.can).toBe(can);
  });
  it('Çift Atış her 10. atışı ikiye katlar', () => {
    const v = yurut(savasKur({ usta: 'cift_atis' }, { ...guclu, saldiri: 0.01 }), 24).filter((e) => e.tur === 'vurus' && e.hedef !== 0);
    expect(v.filter((e) => 'hasar' in e && e.hasar > 0.015)).toHaveLength(2);
  });
  it('Külden Doğuş bölümde bir kez diriltir', () => {
    const s = savasKur({ usta: 'kulden_dogus' }, { ...guclu, can: 100 });
    s.can = 0;
    expect(s.ilerle(0.05).some((e) => e.tur === 'dogus')).toBe(true);
    expect([s.can, s.sonuc]).toEqual([30, 'suruyor']);
    s.can = 0;
    s.ilerle(0.05);
    expect(s.sonuc).toBe('yenildi');
  });
  it('Zaman Kırıcı kritikte beklemeyi 0,2 sn kısaltır', () => {
    const o = { ...guclu, saldiri: 0.001, kritikSansi: 1 };
    const kalan = (usta: 'zaman_kirici' | null) => {
      const s = savasKur({ usta, aktifler: [{ id: 'plazma_mizragi', seviye: 1 }] }, o);
      yurut(s, 6);
      return s.yetenekGoruntusu[0]!.kalan;
    };
    expect(kalan('zaman_kirici')).toBeLessThan(kalan(null) - 0.05);
  });
});

describe('admin paneli', () => {
  it('bölüm, dalga, seviye ve sandık', async () => {
    const o = kur(1);
    await komutUygula(o, { tur: 'admin', islem: { is: 'bolum', n: 9 } });
    adminUygula(o, { is: 'bossaGit' });
    expect([o.durum.n, o.savas.boss?.tip, o.admin.kullanildi]).toEqual([9, 'boss', true]);
    adminUygula(o, { is: 'dalgayiGec' });
    expect(o.savas.sonuc).toBe('kazandi');
    for (let t = 0; t < 4; t += 0.05) o.ilerle(0.05);
    expect(o.durum.n).toBe(10);
    adminUygula(o, { is: 'seviye', seviye: 99 });
    expect(o.seviye).toBe(99);
    for (let i = 0; i < 5; i++) o.yetenekArtir('can');
    adminUygula(o, { is: 'seviye', seviye: 1 });
    expect(bosPuan(o.yetenek, o.seviye)).toBe(1);
    adminUygula(o, { is: 'sandik' });
    adminUygula(o, { is: 'esya' });
    expect([o.durum.sandiklar.normal.length, o.durum.sandiklar.boss.length]).toEqual([10, 5]);
    expect(o.durum.canta.map((e) => e.nadirlik)).toEqual([6, 5, 4, 3, 2, 1, 0]);
    expect(new Set(o.durum.canta.map((e) => e.id)).size).toBe(7);
  });
  it('ölümsüzlük yeni bölümde de sürer, geçersiz istek reddedilir', () => {
    const o = kur(1);
    adminUygula(o, { is: 'olumsuz', acik: true });
    adminUygula(o, { is: 'bolum', n: 29 });
    for (let t = 0; t < 60; t += 0.05) o.ilerle(0.05);
    expect([o.durum.n, o.savas.sonuc]).toEqual([29, 'suruyor']);
    expect([adminUygula(o, { is: 'bolum', n: 999 }), adminUygula(o, { is: 'hiz', kat: 1e6 })]).toEqual([false, false]);
  });
});
