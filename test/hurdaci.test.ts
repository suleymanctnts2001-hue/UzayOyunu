import { describe, expect, it } from 'vitest';
import { KARTLAR, seviyeEsigi, type Materyal } from '../src/mantik/ekonomi';
import { parcalamaKazanci } from '../src/mantik/esya';
import { bolumSeviyesi } from '../src/mantik/esyaSeviyesi';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { ESYA_ADEDI, esyaFiyati, haftaSonu, HURDA_URUNLERI, hurdaciCoz, hurdaciGunu, hurdaciHaftasi, SATILABILIR, satisTutari, tezgahKur, urunFiyati, yuvaAdedi } from '../src/mantik/hurdaci';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { yeniTur } from '../src/mantik/reset';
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

describe('Hurdacı: satın alma', () => {
  const kur = (altin = 1e12) => {
    const d = { ...yeniDurum(0), altin, enYuksek: 90, tecrube: { avci: seviyeEsigi(45) } };
    const o = new Oyun(d, rastgeleKur(3), new YerelKaynak(rastgeleKur(4), () => 'x'));
    o.hurdaciSaati = () => pazartesi;
    o.hurdaciyaBak();
    return { d: o.durum, o, t: o.durum.hurdaci.tezgah! };
  };
  it('eşya: altın bir kez düşer, bağlı gelir, işareti özel depo ve kayıttan sonra da kalır', () => {
    const { d, o, t } = kur();
    const al = { hafta: t.hafta, esya: 1 };
    expect(o.hurdacidanAl(al)).toEqual({ tamam: true });
    expect(o.hurdacidanAl(al).tamam).toBe(false);
    expect(1e12 - d.altin).toBe(esyaFiyati(t, 1));
    expect(d.canta).toMatchObject([{ id: t.esyalar[1]!.esya.id, bagli: true, satilabilir: false, goz: 0 }]);
    o.depo.ozelDepoAcik = true;
    o.depo.depoyaKoy(d.canta[0]!.id);
    const okunan = kayitCoz(JSON.stringify(d));
    expect(okunan.ozelDepo[0]).toMatchObject({ bagli: true });
    expect(cekilebilir(okunan.ozelDepo[0]!)).toBe(false);
    expect(okunan.hurdaci.tezgah!.esyalar[1]!.alindi).toBe(true);
  });
  it('materyal: paket paket alınır, stok bitince durur, eski sayıyla gelen ikinci basış işlenmez', () => {
    const { d, o, t } = kur();
    const al = (urun: 'disli' | 'kart' | 'yasamOzu', kalan: number) => o.hurdacidanAl({ hafta: t.hafta, urun, kalan }).tamam;
    expect([al('disli', 5), al('disli', 5), al('disli', 4)]).toEqual([true, false, true]);
    expect(d.materyal.disli).toBe(50);
    expect([al('kart', 3), al('kart', 2), al('kart', 1), al('kart', 0)]).toEqual([true, true, true, false]);
    expect(d.materyal[t.kart]).toBe(3);
    al('yasamOzu', 3);
    expect(d.yasamOzu).toBe(1);
    expect(1e12 - d.altin).toBe(2 * urunFiyati(t, 'disli') + 3 * urunFiyati(t, 'kart') + urunFiyati(t, 'yasamOzu'));
  });
  it('altın yetmezse, çanta doluysa ya da tezgâh yenilendiyse hiçbir şey değişmez', () => {
    const az = kur(1);
    expect(az.o.hurdacidanAl({ hafta: az.t.hafta, esya: 0 })).toMatchObject({ hata: 'hata.altinYetmez' });
    expect(az.o.hurdacidanAl({ hafta: az.t.hafta, urun: 'disli', kalan: 5 })).toMatchObject({ hata: 'hata.altinYetmez' });
    expect(az.d.altin).toBe(1);
    const { d, o, t } = kur();
    d.canta = Array.from({ length: o.depo.cantaYeri }, (_, i) => ({ ...t.esyalar[0]!.esya, id: `d${i}` }));
    expect(o.hurdacidanAl({ hafta: t.hafta, esya: 0 })).toMatchObject({ hata: 'hata.cantadaYerAc' });
    expect([d.altin, t.esyalar[0]!.alindi]).toEqual([1e12, false]);
    o.hurdaciSaati = () => pazartesi + 168 * SAAT;
    expect(o.hurdacidanAl({ hafta: t.hafta, urun: 'disli', kalan: 5 })).toMatchObject({ hata: 'hata.tezgahYenilendi' });
    expect(d.hurdaci.tezgah).toMatchObject({ hafta: t.hafta + 1, alinan: { disli: 0 } });
  });
  it('terfi tezgâhı, stoğu ve fiyatı değiştirmez', () => {
    const { d, o, t } = kur();
    o.hurdacidanAl({ hafta: t.hafta, urun: 'disli', kalan: 5 });
    const once = structuredClone(d.hurdaci);
    yeniTur(d, o.hayat);
    o.hurdaciyaBak();
    expect(d.hurdaci).toEqual(once);
    expect(d.materyal).toEqual({});
  });
});

describe('Hurdacı: satış', () => {
  const kur = (materyal: Partial<Record<Materyal, number>>, pazar = false) => {
    const d = { ...yeniDurum(0), altin: 0, enYuksek: 90, tecrube: { avci: seviyeEsigi(45) }, materyal };
    const o = new Oyun(d, rastgeleKur(3), new YerelKaynak(rastgeleKur(4), () => 'x'));
    let an = pazartesi;
    o.hurdaciSaati = () => an;
    o.pazarAcik = pazar;
    o.hurdaciyaBak();
    const { hafta } = o.durum.hurdaci.tezgah!;
    return { d: o.durum, o, ilerle: (sa: number) => { an += sa * SAAT; }, sat: (ad: string, adet: number, sira: number, h = hafta) => o.hurdaciyaSat({ hafta: h, sira, ad: ad as Materyal, adet }) };
  };
  it('altın ve materyal birlikte değişir, çift tıklama bir kez satar, hak 2, DLC ile 5', () => {
    const { d, o, sat } = kur({ disli: 60 });
    const { alacak } = satisTutari('disli', 25, 45, false);
    expect(sat('disli', 25, 0)).toEqual({ tamam: true, altin: alacak });
    expect(sat('disli', 25, 0).tamam).toBe(false);
    expect([d.altin, d.materyal.disli, d.hurdaci.satilan]).toEqual([alacak, 35, [{ ad: 'disli', adet: 25 }]]);
    expect(sat('disli', 7, 1).tamam).toBe(true);
    expect(sat('disli', 1, 2)).toMatchObject({ hata: 'hurdaci.hakBitti' });
    const tezgah = structuredClone(d.hurdaci.tezgah);
    o.pazarAcik = true;
    const once = d.altin;
    expect([2, 3, 4, 5].map((i) => sat('disli', 1, i).tamam)).toEqual([true, true, true, false]);
    expect(d.altin - once).toBe(3 * satisTutari('disli', 1, 45, true).alacak);
    expect(d.hurdaci.tezgah).toEqual(tezgah);
    expect(kayitCoz(JSON.stringify(d)).hurdaci.satilan).toHaveLength(5);
  });
  it('eldekinden ya da yuvadan çoğu, bozuk adet ve Yaşam Özü satılmaz', () => {
    const { d, sat } = kur({ disli: 60, kristalMor: 3 });
    d.yasamOzu = 9;
    for (const [ad, adet] of [['disli', 26], ['disli', 0], ['disli', -5], ['disli', 1.5], ['disli', NaN], ['kristalMor', 4], ['yasamOzu', 1], ['kart', 1]] as const) expect(sat(ad, adet, 0).tamam).toBe(false);
    expect([d.altin, d.materyal, d.yasamOzu]).toEqual([0, { disli: 60, kristalMor: 3 }, 9]);
  });
  it('hak 09.00\'da yenilenir, birikmez, saat geri alınınca yenilenmez, bağlantı yokken sürer', () => {
    const { d, o, sat, ilerle } = kur({ disli: 200 });
    sat('disli', 1, 0); sat('disli', 1, 1);
    ilerle(-48);
    expect(sat('disli', 1, 0)).toMatchObject({ hata: 'hurdaci.hakBitti' });
    ilerle(48 + 23.9);
    expect(sat('disli', 1, 2).tamam).toBe(false);
    expect(o.hurdaciGoruntusu()!.satisDk).toBe(6);
    ilerle(0.2);
    expect(sat('disli', 1, 0).tamam).toBe(true);
    ilerle(72);
    expect([0, 1, 2].map((i) => sat('disli', 1, i).tamam)).toEqual([true, true, false]);
    o.hurdaciSaati = () => null;
    expect(sat('disli', 1, 0).tamam).toBe(false);
    expect(d.hurdaci.satilan).toHaveLength(2);
  });
  it('terfiden sonra düşük seviyenin fiyatı geçer, altın bonusu ve istatistik işlemez', () => {
    const { d, o, sat } = kur({});
    const i = structuredClone(d.istatistik);
    yeniTur(d, o.hayat);
    d.altin = 0;
    d.materyal = { disli: 25 };
    sat('disli', 25, 0);
    expect(d.altin).toBe(satisTutari('disli', 25, 1, false).alacak);
    expect(d.istatistik).toEqual(i);
  });
});
