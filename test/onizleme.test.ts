import { describe, expect, it } from 'vitest';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { SINIFLAR, yeniDurum } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Onizleme } from '../src/mantik/onizleme';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { agac, agacAktifleri, agacYetenekleri, aktifTanimi, type Aktif, type Yetenek } from '../src/mantik/yetenek';
import { seviyeEsigi } from '../src/mantik/ekonomi';
import siniflar from '../src/veri/siniflar.json';
import veri from '../src/veri/onizleme.json';
import yetenekler from '../src/veri/yetenekler.json';

const kur = (sinif: (typeof SINIFLAR)[number], id: Yetenek, n = 20) => new Onizleme({ sinif, id, seviye: 1, ozellikler: siniflar[sinif].temel, n });
const izle = (o: Onizleme, sn: number) => Array.from({ length: Math.round(sn * 20) }, () => o.ilerle(0.05));

describe('canlı önizleme', () => {
  it('7 sınıfın bütün aktifleri art arda oynar ve düşmanlara ya da gemiye etki eder', () => {
    for (const s of SINIFLAR) for (const id of agacAktifleri(agac(s))) {
      const kareler = izle(kur(s, id), 9);
      const olaylar = kareler.flatMap((k) => k.olaylar);
      const kac = olaylar.filter((o) => o.tur === 'yetenek' && o.id === id).length;
      expect([id, kac]).toEqual([id, 3]);
      const { etki } = aktifTanimi(id as Aktif);
      if (etki['hasar']) expect([id, olaylar.some((o) => o.tur === 'vurus' && o.yetenek === id) || id === 'napalm']).toEqual([id, true]);
      if (etki['kalkan']) expect([id, kareler.some((k) => k.goruntu.kalkan > 0)]).toEqual([id, true]);
      expect([id, kareler.every((k) => k.goruntu.can > 0 && k.goruntu.dusmanlar.length > 0)]).toEqual([id, true]);
    }
  });

  it('bütün pasif ve ustaların gösterimi vardır, etkisi başlayınca bildirilir', () => {
    const bonuslar = Object.values(yetenekler.pasifler).map((p) => p.bonus);
    expect(Object.keys(veri.pasif).sort()).toEqual([...new Set(bonuslar)].sort());
    expect(Object.keys(veri.usta).sort()).toEqual(Object.keys(yetenekler.ustalar).sort());
    for (const s of SINIFLAR) for (const id of agacYetenekleri(agac(s)).filter((x) => !agacAktifleri(agac(s)).includes(x as Aktif))) {
      const kareler = izle(kur(s, id), 13);
      expect([id, kareler.filter((k) => k.basladi).length >= 2]).toEqual([id, true]);
      expect([id, kareler.every((k) => k.goruntu.can > 0)]).toEqual([id, true]);
    }
  });

  it('seçilen ustaların görünen olayı gerçekten olur', () => {
    const olaylar = (s: (typeof SINIFLAR)[number], id: Yetenek) => izle(kur(s, id), 7).flatMap((k) => k.olaylar.map((o) => o.tur));
    expect(olaylar('avci', 'kulden_dogus')).toContain('dogus');
    expect(olaylar('muhafiz', 'patlayan_kalkan')).toContain('setPatlamasi');
    expect(olaylar('bombaci', 'zincir_patlama')).toContain('setPatlamasi');
    expect(olaylar('avci', 'kacinma')).toContain('kacinma');
  });

  it('bulunulan sektörün düşmanları gelir, asıl oyunun durumu değişmez', () => {
    const oyun = new Oyun({ ...yeniDurum(0), tecrube: { avci: seviyeEsigi(40) }, n: 47 }, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    const once = JSON.stringify([oyun.durum, oyun.goruntu(), oyun.ozellikler]);
    const o = new Onizleme({ sinif: 'avci', id: 'kara_delik', seviye: 1, ozellikler: oyun.ozellikler, n: oyun.durum.n });
    expect(izle(o, 8).every((k) => k.goruntu.n === 47)).toBe(true);
    expect(JSON.stringify([oyun.durum, oyun.goruntu(), oyun.ozellikler])).toBe(once);
  });
});

describe('Hepsini ver', () => {
  it('puanı bitene, yetenek dolana ya da öz yetmeyene kadar verir', async () => {
    const oyun = new Oyun({ ...yeniDurum(0), altin: 1e6, yasamOzu: 13, hayat: { kok: 1 }, tecrube: { avci: seviyeEsigi(7) } }, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    expect(await komutUygula(oyun, { tur: 'yetenekArtir', id: 'saldiri_1', adet: 9 })).toEqual({ tamam: true });
    expect(oyun.yetenek.puan).toEqual({ saldiri_1: 5 });
    await komutUygula(oyun, { tur: 'yetenekArtir', id: 'can_1', adet: 9 });
    expect(oyun.yetenek.puan).toEqual({ saldiri_1: 5, can_1: 2 });
    expect(await komutUygula(oyun, { tur: 'yetenekArtir', id: 'can_1', adet: 9 })).toMatchObject({ tamam: false });
    await komutUygula(oyun, { tur: 'dugumAl', id: 'savas.1.0', adet: 3 });
    expect([oyun.durum.hayat, oyun.durum.yasamOzu]).toEqual([{ kok: 1, 'savas.1.0': 3 }, 10]);
    await komutUygula(oyun, { tur: 'dugumAl', id: 'savas.1.1' }); // `adet` yoksa bir kez
    expect(oyun.durum.hayat['savas.1.1']).toBe(1);
  });
});
