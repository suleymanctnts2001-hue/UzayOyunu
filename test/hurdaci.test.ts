import { describe, expect, it } from 'vitest';
import { KARTLAR, seviyeEsigi } from '../src/mantik/ekonomi';
import { parcalamaKazanci } from '../src/mantik/esya';
import { bolumSeviyesi } from '../src/mantik/esyaSeviyesi';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { ESYA_ADEDI, esyaFiyati, haftaSonu, HURDA_URUNLERI, hurdaciCoz, hurdaciGunu, hurdaciHaftasi, SATILABILIR, satisTutari, tezgahKur, urunFiyati, yuvaAdedi } from '../src/mantik/hurdaci';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { cekilebilir } from '../src/mantik/steamCekme';
import { saatlikFiyat } from '../src/mantik/uretim';
import siniflar from '../src/veri/siniflar.json';
import veri from '../src/veri/hurdaci.json';

const SAAT = 3_600_000;
const pazartesi = Date.UTC(2027, 0, 4, 6); // 09.00 Türkiye
const zar = rastgeleKur(7);
const tezgah = (enYuksek = 90, sv = 45, onceki: number | null = null) => tezgahKur(1, { enYuksek, sv, silahlar: siniflar.muhafiz }, zar, onceki);

describe('Hurdacı: zaman', () => {
  it('tezgâh pazartesi, satış hakkı her gün 09.00\'da yenilenir', () => {
    const h = hurdaciHaftasi(pazartesi);
    expect([hurdaciHaftasi(pazartesi - 1), hurdaciHaftasi(pazartesi + 168 * SAAT - 1), haftaSonu(h)]).toEqual([h - 1, h, pazartesi + 168 * SAAT]);
    expect(hurdaciGunu(pazartesi) - hurdaciGunu(pazartesi - 1)).toBe(1);
  });
});
describe('Hurdacı: haftalık tezgâh', () => {
  it('1 Nadir, 2 Epik, dördüncüsü çoğunlukla Epik; dört ayrı parça, en çok 1 silah, satılamaz', () => {
    const hepsi = Array.from({ length: 2000 }, () => tezgah());
    for (const t of hepsi) {
      const esyalar = t.esyalar.map((e) => e.esya);
      expect(esyalar.slice(0, 3).map((e) => e.nadirlik)).toEqual([2, 3, 3]);
      expect(new Set(esyalar.map((e) => e.yuva)).size).toBe(4);
      const silah = esyalar.filter((e) => e.yuva.endsWith('Silah'));
      expect(silah.length).toBeLessThan(2);
      for (const s of silah) expect([siniflar.muhafiz.anaSilah, siniflar.muhafiz.yanSilah]).toContain(s.model);
      expect(esyalar.some((e) => cekilebilir(e) || !e.bagli)).toBe(false);
      expect(KARTLAR.slice(0, 4)).toContain(t.kart);
    }
    const oran = hepsi.filter((t) => t.esyalar[3]!.esya.nadirlik === 4).length / hepsi.length;
    expect(oran).toBeGreaterThan(0.16);
    expect(oran).toBeLessThan(0.24);
  });
  it('eşya seviyesi ulaşılan bölümünkidir ama geminin takabileceğini geçmez', () => {
    expect(tezgah(90, 99).esyalar[0]!.esya.seviye).toBe(bolumSeviyesi(90));
    expect(tezgah(140, 23).esyalar[0]!.esya.seviye).toBe(20);
    expect(tezgah(0, 1).esyalar[0]!.esya.seviye).toBe(1);
  });
  it('fırsat %30 indirir, aynı ürün üst üste gelmez', () => {
    for (let i = 0, onceki: number | null = null; i < 300; i++) {
      const t = tezgah(90, 45, onceki);
      expect(t.firsat).not.toBe(onceki);
      expect(t.firsat).toBeLessThan(ESYA_ADEDI + HURDA_URUNLERI.length);
      onceki = t.firsat;
    }
    const t = { ...tezgah(), firsat: ESYA_ADEDI };
    expect([urunFiyati(t, 'disli'), urunFiyati({ ...t, firsat: 0 }, 'disli')]).toEqual([saatlikFiyat(0.7, 45), saatlikFiyat(1, 45)]);
  });
  it('ilk açılışta kurulur, hafta boyunca değişmez, yeni haftada yenilenir, saat bilinmiyorsa durur', () => {
    const d = yeniDurum(0);
    const o = new Oyun(d, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    o.hurdaciyaBak();
    expect(o.hurdaciGoruntusu()).toBeNull();
    let an: number | null = pazartesi;
    o.hurdaciSaati = () => an;
    o.hurdaciyaBak();
    const ilk = structuredClone(d.hurdaci.tezgah);
    d.tecrube.avci = seviyeEsigi(80);
    d.enYuksek = 120;
    an += 160 * SAAT;
    o.hurdaciyaBak();
    expect(d.hurdaci.tezgah).toEqual(ilk);
    an = pazartesi - 400 * SAAT; // Saat geri alındı
    o.hurdaciyaBak();
    expect(d.hurdaci.tezgah).toEqual(ilk);
    an = pazartesi + 168 * SAAT;
    o.hurdaciyaBak();
    expect(d.hurdaci.tezgah).toMatchObject({ hafta: ilk!.hafta + 1, sv: 80 });
    expect(kayitCoz(JSON.stringify(d)).hurdaci).toEqual(d.hurdaci);
  });
  it('bozuk ya da eski kayıtta boş başlar', () => {
    expect(hurdaciCoz(undefined, (e) => e as never)).toMatchObject({ tezgah: null, satilan: [] });
    expect(hurdaciCoz({ tezgah: { hafta: 'x' }, satilan: [{ ad: 'altin', adet: 5 }] }, (e) => e as never)).toMatchObject({ tezgah: null, satilan: [] });
  });
});
describe('Hurdacı: fiyatlar', () => {
  it('hiçbir satış indirimli alıştan pahalı değildir, hiçbir eşyanın parçalama altını alış fiyatını geçmez', () => {
    for (let sv = 1; sv <= 99; sv++) {
      for (const [i, urun] of HURDA_URUNLERI.entries()) for (const kart of KARTLAR) {
        const t = { ...tezgah(90, sv), kart, firsat: ESYA_ADEDI + i };
        if (urun !== 'yasamOzu') expect(satisTutari(urun === 'kart' ? kart : urun, veri.materyal[urun].adet, sv, true).alacak).toBeLessThan(urunFiyati(t, urun));
      }
      for (let i = 0; i < ESYA_ADEDI; i++) {
        const t = { ...tezgah(149, sv), firsat: i };
        // Hayat ağacının en yüksek parçalama bonusundan da fazlası
        expect(parcalamaKazanci(t.esyalar[i]!.esya, () => 0, { parcalaAltin: 2 } as never).altin).toBeLessThan(esyaFiyati(t, i));
      }
    }
  });
  it('satış: fiyatın %20\'si, vergi %5, DLC ile %3, aşağı yuvarlanır; Yaşam Özü satılmaz', () => {
    const paket = saatlikFiyat(1, 45);
    expect(satisTutari('disli', 25, 45, false)).toEqual({ tutar: paket * 0.2, vergi: Math.ceil(paket * 0.01 - 1e-6), alacak: Math.floor(paket * 0.19 + 1e-6) });
    expect(satisTutari('disli', 25, 45, true).alacak).toBe(Math.floor(paket * 0.194 + 1e-6));
    expect(yuvaAdedi('kartKozmik')).toBe(1);
    expect(SATILABILIR).not.toContain('yasamOzu');
  });
});
