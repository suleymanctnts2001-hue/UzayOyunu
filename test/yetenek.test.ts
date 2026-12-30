import { describe, expect, it } from 'vitest';
import { adminUygula } from '../src/mantik/admin';
import { eskiSeviyeEsigi, seviyeEsigi } from '../src/mantik/ekonomi';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import type { Ozellikler } from '../src/mantik/formuller';
import { kayitCoz, SINIFLAR, yeniDurum } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import {
  agac, agacAktifleri, agacPasifleri, agacUstalari, aktifDegerleri, bosPuan, DAL_ADLARI, pasifBonuslari, pasifTuru, yetenekYeri,
  type AgacSinifi, type SavasYetenekleri, type YetenekDali,
} from '../src/mantik/yetenek';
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

const dal = (o: Oyun, ad: YetenekDali, kac = 9) => {
  for (const id of agac('avci').dallar[ad].pasif.slice(0, kac)) expect(o.yetenekArtir(id)).toEqual({ tamam: true });
};

describe('ağaç', () => {
  it('her sınıfta 27 pasif, 9 aktif, 3 usta var, ortak pasif türlerinin hepsi ya da yerine sınıfınki kullanılır', () => {
    for (const s of Object.keys(veri.agaclar) as AgacSinifi[]) {
      const a = agac(s);
      const pasif = agacPasifleri(a);
      expect(DAL_ADLARI.map((d) => a.dallar[d].pasif.length)).toEqual([9, 9, 9]);
      expect([new Set(pasif).size, a.aktif.map((x) => x.length), new Set(agacAktifleri(a)).size, new Set(agacUstalari(a)).size]).toEqual([27, [2, 2, 2, 2], 9, 3]);
      // Sınıfa özgü pasif ortak bir ikonla gelir. İkonunu aldığı pasifin yerini tutar.
      const turler = new Set(pasif.map((p) => pasifTuru(p).tur));
      const ozel = Object.entries(veri.pasifler).flatMap(([ad, p]) => ('ikon' in p ? [[ad, p.ikon] as const] : []));
      for (const ad of Object.keys(veri.pasifler)) {
        if (ozel.some(([o]) => o === ad)) continue;
        expect(turler.has(ad as never) || ozel.some(([o, ikon]) => ikon === ad && turler.has(o as never)), `${s} ${ad}`).toBe(true);
      }
      // Her "II"nin aynı dalda, daha yukarıda bir "I"i vardır.
      for (const d of DAL_ADLARI) a.dallar[d].pasif.forEach((p, i, hepsi) => {
        if (p.endsWith('_2')) expect(hepsi.slice(0, i)).toContain(p.replace('_2', '_1'));
      });
      for (const id of agacAktifleri(a)) expect(veri.aktifler).toHaveProperty(id);
      for (const id of agacUstalari(a)) expect(veri.ustalar).toHaveProperty(id);
    }
    expect(Object.keys(veri.aktifler)).toHaveLength(9 * SINIFLAR.length);
  });
  it('açılış seviyeleri doğru', () => {
    const a = agac('avci');
    expect(a.dallar.savunma.pasif.map((id) => yetenekYeri(a, id)!.seviye)).toEqual([1, 10, 20, 30, 40, 50, 60, 70, 80]);
    expect(agacAktifleri(a).map((id) => yetenekYeri(a, id)!.seviye)).toEqual([10, 10, 30, 30, 50, 50, 70, 70, 99]);
    expect(agacUstalari(a).map((id) => yetenekYeri(a, id)!.seviye)).toEqual([99, 99, 99]);
  });
  it('pasif seviye ve üstündeki pasifi ister, aktif yalnızca seviye ister', () => {
    const o = kur(15);
    expect(bosPuan(o.yetenek, 15)).toBe(15);
    expect(o.yetenekArtir('saldiri_hizi_1')).toEqual({ tamam: false, hata: 'hata.oncekiGerek' });
    expect(o.yetenekArtir('boss_hasari_1')).toEqual({ tamam: false, hata: 'hata.seviyeYetmez' });
    expect(o.yetenekArtir('plazma_mizragi')).toEqual({ tamam: false, hata: 'hata.seviyeYetmez' });
    expect(o.yetenekArtir('cift_lazer').tamam).toBe(true);
    for (let i = 0; i < 5; i++) expect(o.yetenekArtir('saldiri_1').tamam).toBe(true);
    expect(o.yetenekArtir('saldiri_1')).toEqual({ tamam: false, hata: 'hata.enYuksek' });
    for (let i = 0; i < 9; i++) o.yetenekArtir('cift_lazer');
    expect(o.yetenekArtir('cift_lazer')).toEqual({ tamam: false, hata: 'hata.enYuksek' });
    expect(o.yetenekArtir('saldiri_hizi_1')).toEqual({ tamam: false, hata: 'hata.puanYok' });
    expect(o.savas.oyuncu.saldiri).toBeCloseTo(12 * 1.025 ** 14 * 1.075);
  });
  it('"I" ve "II" aynı bonusa toplanır', () => {
    expect(pasifBonuslari({ puan: { saldiri_1: 5, saldiri_2: 3, kacinma: 2, seri_atis: 4, cift_atis: 1 }, yuvalar: [] }))
      .toEqual({ saldiriOrani: expect.closeTo(0.12), kacinma: expect.closeTo(0.01) });
  });
  it('99dan sonraki seviyeler yetenek puanı vermez', () => {
    const y = kur(99).yetenek;
    expect([98, 99, 100, 114].map((sv) => bosPuan(y, sv) - bosPuan(y, 99))).toEqual([-1, 0, 0, 0]);
  });
  it('usta 99. seviyeyi ve dalın 9. pasifini ister, yalnızca biri seçilir', () => {
    expect(kur(98).yetenekArtir('cift_atis')).toEqual({ tamam: false, hata: 'hata.seviyeYetmez' });
    const o = kur(99);
    dal(o, 'saldiri', 8);
    expect(o.yetenekArtir('cift_atis')).toEqual({ tamam: false, hata: 'hata.oncekiGerek' });
    o.yetenekArtir('alan_hasari_2');
    dal(o, 'uzmanlik');
    expect(o.yetenekArtir('cift_atis').tamam).toBe(true);
    expect(o.yetenekArtir('cift_atis')).toEqual({ tamam: false, hata: 'hata.enYuksek' });
    expect(o.yetenekArtir('zaman_kirici')).toEqual({ tamam: false, hata: 'hata.tekUsta' });
    expect(o.yetenekArtir('kara_delik').tamam).toBe(true);
    expect(o.yetenekArtir('napalm').tamam).toBe(false);
  });
  it('puanlar altınla sıfırlanır, yuvalar boşalır', () => {
    const o = kur(20, 3 * 20 * veri.geriAlmaAltini);
    expect(o.yetenekSifirla()).toEqual({ tamam: false, hata: 'hata.puanVerilmedi' });
    for (const id of ['seri_atis', 'can_1', 'can_1'] as const) o.yetenekArtir(id);
    expect(o.yetenek.yuvalar).toEqual(['seri_atis', null]);
    expect(o.yetenekSifirla().tamam).toBe(true);
    expect([o.durum.altin, o.yetenek.yuvalar[0], bosPuan(o.yetenek, 20)]).toEqual([0, null, 20]);
    o.yetenekArtir('seri_atis');
    expect(o.yetenekSifirla()).toEqual({ tamam: false, hata: 'hata.altinYetmez' });
  });
  it('2. yuva kök açılana kadar kilitli, dolu yuvalar yer değiştirir', () => {
    const o = kur(20);
    for (const id of ['seri_atis', 'cift_lazer'] as const) o.yetenekArtir(id);
    expect(o.yetenekKusan(1, 'cift_lazer')).toEqual({ tamam: false, hata: 'hata.yuvaKilitli' });
    o.durum.hayat = { kok: 1 };
    o.yetenekKusan(1, 'cift_lazer');
    o.yetenekKusan(0, 'cift_lazer');
    expect(o.yetenek.yuvalar).toEqual(['cift_lazer', 'seri_atis']);
    expect(o.savas.yetenekGoruntusu.map((y) => y.id)).toEqual(['cift_lazer', 'seri_atis']);
  });
  it('kayıtta fazla puan ve açılmamış yetenek atılır', () => {
    const d = { ...yeniDurum(0), tecrube: { avci: seviyeEsigi(11) }, yetenek: { avci: { puan: { can_1: 50, seri_atis: 3, savunma_1: 2, plazma_mizragi: 1, napalm: 3 }, yuvalar: ['plazma_mizragi', 'seri_atis'] } } };
    const { puan, yuvalar } = kayitCoz(JSON.stringify(d)).yetenek.avci!;
    expect([puan, yuvalar]).toEqual([{ can_1: 5, savunma_1: 2, seri_atis: 3 }, [null, 'seri_atis']]);
  });
  it('eski kayıtta verilmiş puanlar ücretsiz geri döner', () => {
    const eski = { ...yeniDurum(0), surum: 8, altin: 77, tecrube: { avci: eskiSeviyeEsigi(30) }, yetenek: { avci: { puan: { seri_atis: 10, saldiri: 10 }, yuvalar: ['seri_atis', null] } } };
    const yeni = kayitCoz(JSON.stringify(eski));
    const o = new Oyun(yeni, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    expect([yeni.altin, bosPuan(o.yetenek, o.seviye), o.yetenek.yuvalar]).toEqual([77, 30, [null, null]]);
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
  it('Çift Lazer 4 saniyede tek hedefe toplam %360 vurur', () => {
    const s = savasKur({ aktifler: [{ id: 'cift_lazer', seviye: 1 }] }, { ...guclu, saldiri: 0.01 });
    const v = yurut(s, 8).filter((e) => e.tur === 'vurus' && e.yetenek === 'cift_lazer');
    expect(v).toHaveLength(8);
    expect(new Set(v.map((e) => 'hedef' in e && e.hedef)).size).toBe(1);
    expect(v.reduce((t, e) => t + ('hasar' in e ? e.hasar : 0), 0)).toBeCloseTo(0.01 * 3.6);
  });
  it('EMP düşmanları 2 sn, bossu 0,5 sn susturur', () => {
    const s = savasKur({ aktifler: [{ id: 'emp_darbesi', seviye: 1 }] }, { ...guclu, saldiri: 0.001 });
    while (!s.dusmanlar.some((d) => d.sersem > 0)) s.ilerle(0.05);
    expect(yurut(s, 1.9).some((e) => e.tur === 'atis' && e.kaynak > 0)).toBe(false);
    expect(yurut(s, 3).some((e) => e.tur === 'atis' && e.kaynak > 0)).toBe(true);
    s.adminDalga(s.dalgaSayisi - 1);
    while (s.boss!.giris < 1) s.ilerle(0.05);
    s.adminBeklemeSifirla();
    for (let i = 0; i < 40 && !s.boss!.sersem; i++) s.ilerle(0.05);
    expect(s.boss!.sersem).toBeGreaterThan(0.4);
    yurut(s, 0.5);
    expect(s.boss!.sersem).toBe(0);
  });
  it('Hayalet Kopya her atışa %50lik bir atış ekler', () => {
    const v = yurut(savasKur({ aktifler: [{ id: 'hayalet_kopya', seviye: 1 }] }, { ...guclu, saldiri: 0.01 }), 12).filter((e) => e.tur === 'vurus' && e.yetenek === 'hayalet_kopya');
    expect(v.length).toBeGreaterThanOrEqual(8);
    for (const e of v) expect('hasar' in e && e.hasar).toBeCloseTo(0.005);
  });
  it('Kara Delik 4 saniyede her düşmana %600 vurur, Alan Hasarı artırır', () => {
    const olc = (alanHasari: number) => {
      const s = savasKur({ aktifler: [{ id: 'kara_delik', seviye: 1 }] }, { ...guclu, saldiri: 0.01, alanHasari });
      return yurut(s, 8).filter((e) => e.tur === 'vurus' && e.yetenek === 'kara_delik').reduce((t, e) => t + ('hasar' in e ? e.hasar : 0), 0);
    };
    expect(olc(0)).toBeCloseTo(0.01 * 6 * 3);
    expect(olc(0.5)).toBeCloseTo(0.01 * 9 * 3);
  });
  it('Yanma, Yavaşlatma, Patlama Genişliği ve Kalkan Gücü Avcı\'da da işe yarar', () => {
    const o = { ...guclu, saldiri: 0.01, saldiriHizi: 1e-9 };
    const yanan = yurut(savasKur({}, { ...o, yanmaHasari: 0.1 }), 6).filter((e) => e.tur === 'vurus' && e.yanma);
    expect(yanan.reduce((t, e) => t + ('hasar' in e ? e.hasar : 0), 0)).toBeCloseTo(0.001);
    const cevre = yurut(savasKur({}, { ...o, patlamaGenisligi: 0.1 }), 3).filter((e) => e.tur === 'vurus' && e.hedef > 0).map((e) => ('hasar' in e ? +e.hasar.toFixed(5) : 0));
    expect(cevre).toEqual([0.01, 0.001, 0.001]);
    const yavas = savasKur({}, { ...o, yavaslatma: 0.1 });
    while (!yavas.dusmanlar[0]!.yavas) yavas.ilerle(0.05);
    expect(yavas.dusmanlar.map((d) => d.yavasOrani)).toEqual([0.1, 0, 0]);
    const kalkanli = savasKur({}, { ...o, can: 1000, kalkanGucu: 0.15 });
    kalkanli.ilerle(0.05);
    expect(kalkanli.kalkan).toBeCloseTo(1000 * 0.15 * veri.kalkanGucuDalgaPayi * 1.15);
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
    for (let i = 0; i < 5; i++) o.yetenekArtir('can_1');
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
