import { bossKunyesi } from '../src/mantik/bossSavasi';
import { describe, expect, it } from 'vitest';
import tr from '../src/dil/tr.json';
import { bolumGecildi, gecilenSayisi } from '../src/mantik/bolum';
import { destekBedeli, destekCarpani, ilkDestekSeviyeleri } from '../src/mantik/destek';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { KAYIT_SURUMU, kayitCoz, yeniDurum, type OyunDurumu } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import harita from '../src/veri/harita.json';
import sektorler from '../src/veri/sektorler.json';

const kur = (ek: Partial<OyunDurumu> = {}) => new Oyun({ ...yeniDurum(0), ...ek }, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
const bitir = (o: Oyun, sonuc: 'kazandi' | 'yenildi') => {
  o.savas.sonuc = sonuc;
  const no = o['savasNo'];
  for (let t = 0; t < 4 && o['savasNo'] === no; t += 0.05) o.ilerle(0.05);
  return o.durum.n;
};

describe('harita', () => {
  it('yalnızca ulaşılan bölümlere gidilir, en ileri bölüm korunur', async () => {
    const o = kur({ n: 7, enYuksek: 7 });
    for (const n of [8, -1, 1.5, NaN]) expect(o.bolumSec(n)).toEqual({ tamam: false, hata: 'hata.bolumKilitli' });
    expect(await komutUygula(o, { tur: 'bolumSec', n: 2 })).toEqual({ tamam: true });
    expect([o.durum.n, o.durum.enYuksek]).toEqual([2, 7]);
    expect(bitir(o, 'kazandi')).toBe(3);
  });
  it('bu bölümde kal: kazanınca da yenilince de aynı bölüm', async () => {
    const o = kur({ n: 5, enYuksek: 7 });
    await komutUygula(o, { tur: 'kal', acik: true });
    expect([bitir(o, 'kazandi'), bitir(o, 'yenildi')]).toEqual([5, 5]);
    await komutUygula(o, { tur: 'kal', acik: false });
    expect(bitir(o, 'yenildi')).toBe(3);
  });
  it('geçilen bölümler ve son boss', () => {
    const i = { enYuksek: 29, yenilenBosslar: [4, 9] };
    expect([bolumGecildi(i, 28), bolumGecildi(i, 29), gecilenSayisi(i, 0, 30)]).toEqual([true, false, 29]);
    expect(gecilenSayisi({ ...i, yenilenBosslar: [29] }, 20, 10)).toBe(10);
  });
  it('eski sürümde son bossu geçen kayıtta 2. sektör açılır', () => {
    const coz = (yenilenBosslar: number[]) => kayitCoz(JSON.stringify({ ...yeniDurum(0), n: 29, enYuksek: 29, yenilenBosslar })).enYuksek;
    expect([coz([9, 29]), coz([9]), coz([])]).toEqual([30, 29, 29]);
  });
  it('harita verisi sektörlerle uyuşur, adlar dil dosyasındadır', () => {
    expect(harita).toHaveLength(5);
    for (const h of harita) for (const ad of [`sektor.${h.ad}`, `dusman.${h.boss}`]) expect(tr).toHaveProperty([ad]);
    sektorler.forEach((s, i) => expect([bossKunyesi({ sektor: i + 1, zorluk: 3 }).ad, s.harita, s.dusmanKlasoru]).toEqual([harita[i]!.boss, harita[i]!.harita, harita[i]!.dusmanKlasoru]));
  });
});

describe('destek seviyesi', () => {
  it('altın ve dişliyle yükselir, etki hemen artar', () => {
    const { altin, disli } = destekBedeli(1);
    const o = kur({ altin, materyal: { disli }, destekler: ['guclendirici', 'tank'] });
    const once = o.savas['vurusGucu'](false);
    expect(o.destekGelistir('guclendirici').tamam).toBe(true);
    expect([o.durum.altin, o.durum.materyal.disli, o.durum.destekSeviye.guclendirici]).toEqual([0, 0, 2]);
    expect(o.savas['vurusGucu'](false) / once).toBeCloseTo((1 + 0.2 * 1.02) / 1.2);
    expect(o.destekGelistir('guclendirici')).toEqual({ tamam: false, hata: 'hata.altinYetmez' });
    o.durum.altin = 1e9;
    expect(o.destekGelistir('tank')).toEqual({ tamam: false, hata: 'hata.disliYetmez' });
  });
  it('maliyet seviye başına %9 artar, 99da durur', () => {
    expect(destekBedeli(11).altin / destekBedeli(1).altin).toBeCloseTo(1.09 ** 10, 2);
    expect(destekCarpani('tank', 99)).toBeCloseTo(1.98);
    const o = kur({ altin: 1e12, materyal: { disli: 1e9 }, destekSeviye: { ...ilkDestekSeviyeleri(), sifaci: 1, tank: 99, guclendirici: 1 } });
    expect(o.destekGelistir('tank')).toEqual({ tamam: false, hata: 'hata.enYuksek' });
  });
  it('kayıt gider gelir, 3. sürüm kaydı taşınır', () => {
    const d = { ...yeniDurum(0), kal: true, destekSeviye: { ...ilkDestekSeviyeleri(), sifaci: 4, tank: 7, guclendirici: 1 } };
    expect(kayitCoz(JSON.stringify(d))).toEqual(d);
    const { destekSeviye, kal, ...eski } = { ...d, surum: 3 };
    expect(kayitCoz(JSON.stringify(eski))).toMatchObject({ surum: KAYIT_SURUMU, kal: false, destekSeviye: { ...ilkDestekSeviyeleri(), sifaci: 1, tank: 1, guclendirici: 1 } });
    expect(() => kayitCoz(JSON.stringify({ ...d, destekSeviye: { ...destekSeviye, tank: 500 }, kal }))).toThrow();
  });
});

it('sektörler yassı bir yayın üstündedir: iki uç yukarıda, Kovan en altta ortada', () => {
  const [hurda, buz, kovan, gunes, bosluk] = harita.map((s) => s.y);
  expect(hurda).toBe(bosluk);
  expect(buz).toBe(gunes);
  expect(hurda!).toBeLessThan(buz!);
  expect(buz!).toBeLessThan(kovan!);
  const yatay = harita.map((s) => s.x);
  expect(yatay).toEqual([...yatay].sort((a, b) => a - b));
  expect(Math.max(...yatay)).toBeLessThan(75); // Sağ panelin altına girmez
});
