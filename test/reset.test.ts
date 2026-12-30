import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { BOLUM_SAYISI } from '../src/mantik/bolum';
import type { Esya } from '../src/mantik/esya';
import { YerelKaynak, type EsyaKaynagi } from '../src/mantik/esyaKaynagi';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { seviyeEsigi } from '../src/mantik/ekonomi';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { ilkDestekSeviyeleri } from '../src/mantik/destek';
import { esyaAltini, resetBilgisi, sandikAltini } from '../src/mantik/reset';
import { KayitDosyasi } from '../src/pencere/kayitDosyasi';
import veri from '../src/veri/esyalar.json';

// Terfi oyunda kapalı, kuralları açıldığı güne kadar burada denenir.
vi.mock('../src/veri/ekonomi.json', async (asil) => { const e = await asil<{ default: object }>(); return { ...e, terfiAcik: true, default: { ...e.default, terfiAcik: true } }; });

const esya = (id: string, ek: Partial<Esya> = {}): Esya =>
  ({ id, yuva: 'zirh', model: 'zirh', seviye: 90, nadirlik: 2, guc: 100, satilabilir: true, ...ek }) as Esya;

function kur(kaynak: Partial<EsyaKaynagi> = {}, hayat: Record<string, number> = {}) {
  const r = rastgeleKur(1);
  const yerel = new YerelKaynak(r, () => 'y');
  const durum = yeniDurum(0);
  Object.assign(durum, {
    tecrube: { avci: 5e6 }, altin: 1000, yasamOzu: 7, n: 149, enYuksek: 149, yenilenBosslar: [4, 149], hayat,
    materyal: { disli: 50, kartNadir: 3 }, destekSeviye: { ...ilkDestekSeviyeleri(), sifaci: 9, tank: 9, guclendirici: 9 },
    canta: [esya('a', { goz: 0 }), esya('b', { goz: 1, seviye: 5, nadirlik: 0, satilabilir: false })],
    kusanilan: { avci: { zirh: esya('c') } }, sandiklar: { normal: [90, 90], boss: [85] },
  });
  const oyun = new Oyun(durum, r, {
    sandikIste: (...a) => yerel.sandikIste(...a), sandikAc: (...a) => yerel.sandikAc(...a),
    tuket: async () => true, tuketHepsi: async () => true, sandikTuket: async () => true, ...kaynak,
  });
  return { oyun, durum };
}

describe('reset', () => {
  it('son boss yenilmeden ve onaysız yapılamaz', async () => {
    const { oyun, durum } = kur();
    durum.yenilenBosslar = [4];
    expect(await komutUygula(oyun, { tur: 'reset', onay: true })).toEqual({ tamam: false, hata: 'hata.resetKilitli' });
    durum.yenilenBosslar = [149];
    expect((await komutUygula(oyun, { tur: 'reset' } as never)).tamam).toBe(false);
    expect(durum.canta).toHaveLength(2);
  });

  it('gösterilen altın ve öz aynen gelir, silinecekler silinir, kalacaklar kalır', async () => {
    const { oyun, durum } = kur({}, { kok: 1 });
    oyun.depo.ozelDepoAcik = true;
    expect(oyun.depo.depoyaKoy('b').tamam).toBe(true);
    const bilgi = resetBilgisi(durum, oyun.hayat);
    expect(bilgi.degerli).toEqual([]); // Nadir ve altı uyarılmaz
    expect(await komutUygula(oyun, { tur: 'reset', onay: true })).toEqual({ tamam: true, altin: bilgi.altin });
    expect(durum).toMatchObject({
      reset: 1, n: 0, enYuksek: 0, yenilenBosslar: [], canta: [], kusanilan: {}, materyal: {}, tecrube: {},
      sandiklar: { normal: [], boss: [] }, destekSeviye: { ...ilkDestekSeviyeleri(), sifaci: 1, tank: 1, guclendirici: 1 },
      altin: 1000 + bilgi.altin, yasamOzu: 7 + bilgi.oz, hayat: { kok: 1 },
    });
    expect(durum.ozelDepo[0]?.id).toBe('b');
    expect(oyun.seviye).toBe(1);
    expect(oyun.goruntu().n).toBe(0);
  });

  it('değerli liste: Epik ve üstü, en değerlisi başta; zincirli ve depodaki güvendedir, kart basılmış da sayılır', () => {
    const { oyun, durum } = kur();
    oyun.depo.ozelDepoAcik = true;
    durum.canta = [
      esya('nadir', { goz: 0 }), esya('epik', { goz: 1, nadirlik: 3, seviye: 10 }), esya('kozmik', { goz: 2, nadirlik: 6, seviye: 5 }),
      esya('zincirli', { goz: 3, nadirlik: 5, zincir: { no: '1' } }), esya('epik2', { goz: 4, nadirlik: 3, seviye: 40, satilabilir: false }), esya('depodaki', { goz: 5, nadirlik: 4 }),
    ];
    durum.kusanilan = { avci: { zirh: esya('takili', { nadirlik: 4 }) } };
    expect(oyun.depo.depoyaKoy('depodaki').tamam).toBe(true);
    expect(resetBilgisi(durum, oyun.hayat).degerli.map((e) => e.id)).toEqual(['kozmik', 'takili', 'epik2', 'epik']);
  });

  it('altın, parçalamanın altınından düşüktür', () => {
    veri.parcala.altin.forEach((altin, nadirlik) => expect(esyaAltini({ nadirlik, seviye: 45 })).toBeLessThan(altin * 4));
    expect(sandikAltini('boss', 95)).toBeGreaterThan(sandikAltini('normal', 95) * 0.99);
  });

  it('tüketim onaylanmazsa ödül verilmez ve ilerleme silinmez', async () => {
    const { oyun, durum } = kur({ tuket: async (e) => e.id !== 'b' });
    expect(await oyun.resetle()).toEqual({ tamam: false, hata: 'hata.resetYarim' });
    expect(durum.altin).toBe(1000 + esyaAltini(esya('a')));
    expect(durum.canta.map((e) => e.id)).toEqual(['b']);
    expect(durum).toMatchObject({ reset: 0, enYuksek: 149, materyal: { disli: 50, kartNadir: 3 } });
    expect(durum.kusanilan.avci?.zirh?.id).toBe('c');
  });

  it('her reset düşmanı ve ödülü %5 artırır', async () => {
    const { oyun } = kur();
    const ilk = () => { oyun.bolumeGit(0); while (!oyun.goruntu().dusmanlar.length) oyun.ilerle(0.05); return oyun.goruntu().dusmanlar[0]!; };
    const once = ilk().enCokCan;
    await oyun.resetle();
    expect(ilk().enCokCan / once).toBeCloseTo(1.05, 1);
  });

  it('ağaçtaki başlangıç bonusları işler, atlanan seviyelerin özü kaybolmaz', async () => {
    const { oyun, durum } = kur();
    Object.assign(oyun.hayat, { baslangicSeviyesi: 5, destekBaslangic: 10 });
    const { oz } = resetBilgisi(durum, oyun.hayat);
    expect(oz).toBe(29);
    await oyun.resetle();
    expect(oyun.seviye).toBe(5);
    expect(durum.destekSeviye).toEqual({ sifaci: 10, tank: 10, guclendirici: 10, bozucu: 10, yagmaci: 10 });
  });
});

describe('Özel Depo', () => {
  it('DLC yoksa eşya konmaz ama alınır, dolu göze konmaz', () => {
    const { oyun, durum } = kur();
    expect(oyun.depo.depoyaKoy('a')).toEqual({ tamam: false, hata: 'hata.ozelDepoKilitli' });
    oyun.depo.ozelDepoAcik = true;
    expect(oyun.depo.depoyaKoy('a', 2).tamam).toBe(true);
    expect(oyun.depo.depoyaKoy('b', 2).tamam).toBe(false);
    expect(oyun.depo.depoyaKoy('b', 9).tamam).toBe(false);
    oyun.depo.ozelDepoAcik = false;
    expect(oyun.depo.depodanAl('a').tamam).toBe(true);
    expect(durum.ozelDepo).toEqual([null, null, null, null]);
    expect(durum.canta).toHaveLength(2);
  });

  it('terfiden sonra eşya, geminin seviyesi yetene kadar takılamaz', async () => {
    const { oyun, durum } = kur();
    oyun.depo.ozelDepoAcik = true;
    oyun.depo.depoyaKoy('a');
    await oyun.resetle();
    oyun.depo.depodanAl('a');
    expect(oyun.depo.kusan('a')).toEqual({ tamam: false, hata: 'hata.esyaSeviyesi' });
    durum.enYuksek = BOLUM_SAYISI - 1; // Bölüme ulaşmak yetmez
    expect(oyun.depo.kusan('a').tamam).toBe(false);
    durum.tecrube.avci = seviyeEsigi(90);
    expect(oyun.depo.kusan('a').tamam).toBe(true);
  });
});

it('oyuncunun yedeği tarihli kopyadır, bozuk ya da olmayan kayıt yedeklenmez', () => {
  const klasor = mkdtempSync(join(tmpdir(), 'yedek-'));
  try {
    const yol = join(klasor, 'kayit.json');
    const kayit = new KayitDosyasi(yol);
    expect(kayit.yedekAl(new Date(2026, 0, 5, 7, 8, 9))).toBeNull();
    const { durum } = kur();
    kayit.yaz(durum);
    const dosya = kayit.yedekAl(new Date(2026, 0, 5, 7, 8, 9));
    expect(dosya).toBe(join(klasor, 'yedekler', 'kayit-2026-01-05_07-08-09.json'));
    expect(readFileSync(dosya!, 'utf8')).toBe(readFileSync(yol, 'utf8'));
    writeFileSync(yol, '{bozuk');
    expect(kayit.yedekAl(new Date(2026, 0, 6))).toBeNull();
    expect(readdirSync(join(klasor, 'yedekler'))).toHaveLength(1);
  } finally {
    rmSync(klasor, { recursive: true });
  }
});

it('5. sürüm kaydı açılır, depo ve reset sayısı saklanır, resetten önce yedek alınır', () => {
  const eski: Record<string, unknown> = { ...yeniDurum(0), surum: 5 };
  delete eski['reset'];
  delete eski['ozelDepo'];
  expect(kayitCoz(JSON.stringify(eski))).toMatchObject({ reset: 0, ozelDepo: [null, null, null, null] });
  const { durum } = kur();
  durum.reset = 2;
  durum.ozelDepo[1] = esya('z');
  const klasor = mkdtempSync(join(tmpdir(), 'reset-'));
  try {
    const kayit = new KayitDosyasi(join(klasor, 'kayit.json'));
    expect(kayit.resetYedegi(durum)).toBe(true);
    const [dosya] = readdirSync(klasor);
    expect(dosya).toBe('kayit.json.reset-3');
    const geri = kayitCoz(readFileSync(join(klasor, dosya!), 'utf8'));
    expect(geri.reset).toBe(2);
    expect(geri.ozelDepo[1]?.id).toBe('z');
    expect(geri.ozelDepo[0]).toBeNull();
  } finally {
    rmSync(klasor, { recursive: true });
  }
});
