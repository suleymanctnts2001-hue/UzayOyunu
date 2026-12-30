import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { oyuncuyaCevir } from '../arac/oyuncuSurumu';
import { BOLUM_SAYISI } from '../src/mantik/bolum';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { bosRekor, ekle, haftaBul, istatistikCoz, vurusIsle, yeniIstatistik } from '../src/mantik/istatistik';
import { KAYIT_SURUMU, kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { eskiSeviyeEsigi } from '../src/mantik/ekonomi';
import { ORNEK_BEN, OrnekSiralama } from '../src/mantik/ornekSiralama';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import {
  artanMi, bosKuyruk, ekOku, ekYaz, haftalikMi, INT32, istekCoz, kuyrukCoz, listeAdi, Siralama, sinifliMi, SkorKuyrugu, skorlar, supheler, TABLOLAR, type Skor,
} from '../src/mantik/siralama';

const GUN = 86_400_000;
const PAZARTESI = Date.UTC(2026, 11, 28);
const ayar = JSON.parse(readFileSync('src/veri/siralama.json', 'utf8')) as { gonderAraligi: number; pencere: number };
const oynanmis = () => {
  const d = yeniDurum(PAZARTESI);
  d.istatistik.baslangic = PAZARTESI - 30 * GUN;
  d.istatistik.sinif = {
    avci: { seviye: 87, bolum: 130, hasar: 5000, guc: 7000, hizliBoss: null },
    muhafiz: { seviye: 40, bolum: 150, hasar: 900, guc: 9000, hizliBoss: 48_350 },
  };
  Object.assign(d.istatistik.tum, { hasar: 5000, sure: 128 * 3600, boss: 12, dusman: 5000, altin: 7e12, efsanevi: 3, sandik: 40 });
  Object.assign(d.istatistik.hafta, { hasar: 700, altin: 2500 });
  d.reset = 2;
  return d;
};
const bul = (s: Skor[], liste: string) => s.find((x) => x.liste === liste);

describe('puanlar', () => {
  it('12 sıralamanın puanı ve gerçek değeri', () => {
    const s = skorlar(oynanmis());
    const oku = (liste: string) => [bul(s, liste)!.puan, ekOku(bul(s, liste)!.ek)!.deger];
    expect(oku('seviye')).toEqual([87_127, 87]);
    expect(oku('bolum')).toEqual([150_002, 150]);
    expect(oku('hasar')).toEqual([5000, 5000]);
    expect(oku('sure')).toEqual([460_800, 460_800]);
    expect(oku('rutbe')).toEqual([2001, 2]);
    expect(oku('guc')).toEqual([9000, 9000]);
    expect(oku('hizli_boss')).toEqual([48_350, 48_350]);
    for (const [ad, x] of [['boss', 12], ['dusman', 5000], ['efsanevi', 3], ['sandik', 40]] as const) expect(oku(ad)).toEqual([x, x]);
    expect(oku('seviye_muhafiz')).toEqual([40_127, 40]);
    expect(ekOku(bul(s, 'hizli_boss')!.ek)).toMatchObject({ sinif: 'muhafiz', gemi: 'muhafiz', seviye: 40, rutbe: 2 });
    expect(bul(s, 'hizli_boss_avci')).toBeUndefined();
    expect(bul(skorlar(yeniDurum(0)), 'hizli_boss')).toBeUndefined();
  });
  it('taşma: puan int32 kalır, tam değer ek veridedir', () => {
    const d = oynanmis();
    expect(bul(skorlar(d), 'altin')!.puan).toBe(INT32);
    d.istatistik.tum.altin = 1_999_999_999_999;
    expect(bul(skorlar(d), 'altin')!.puan).toBe(1_999_999_999);
    d.istatistik.tum.altin = 9e15;
    d.istatistik.sinif.avci!.hasar = d.istatistik.tum.dusman = 3e9;
    const s = skorlar(d);
    expect(ekOku(bul(s, 'altin')!.ek)!.deger).toBe(9e15);
    expect(ekOku(bul(s, 'hasar')!.ek)!.deger).toBe(3e9);
    for (const x of s) {
      expect(x.ek.length).toBeLessThanOrEqual(64);
      for (const n of [x.puan, ...x.ek]) expect(Number.isInteger(n) && n >= 0 && n <= INT32, `${x.liste}: ${n}`).toBe(true);
    }
  });
  it('bozuk ek veri çizimi bozmaz', () => {
    expect(ekOku(ekYaz({ sinif: 'avci', gemi: 'avci', seviye: 5, rutbe: 1, deger: 12_345_678_901 }))!.deger).toBe(12_345_678_901);
    for (const d of [[], [9, 0, 1, 1, 0, 0, 1], [1, 99, 1, 1, 0, 0, 1], [1, 0, -4, 1, 0, 0, 1], [1, 0, 1, 1, 0, 0]]) expect(ekOku(d)).toBeNull();
  });
});

describe('haftalar ve süzgeçler', () => {
  it('hafta UTC pazartesi başlar', () => {
    expect(haftaBul(PAZARTESI)).toBe(PAZARTESI);
    expect(haftaBul(PAZARTESI - 1)).toBe(PAZARTESI - 7 * GUN);
    expect(haftaBul(PAZARTESI + 7 * GUN - 1)).toBe(PAZARTESI);
    expect(listeAdi('hasar', { hafta: PAZARTESI })).toBe('hasar_h20261228');
    expect(listeAdi('guc', { sinif: 'avci' })).toBe('guc_avci');
  });
  it('kapalı süzgeç istekten düşer', () => {
    expect(TABLOLAR.filter(haftalikMi)).toEqual(['hasar', 'sure', 'boss', 'dusman', 'altin', 'efsanevi', 'sandik']);
    expect(TABLOLAR.filter(sinifliMi)).toEqual(['seviye', 'bolum', 'hasar', 'guc', 'hizli_boss']);
    expect(istekCoz({ tablo: 'seviye', hafta: true, sinif: 'avci' })).toEqual({ tablo: 'seviye', hafta: false, arkadaslar: false, sinif: 'avci' });
    expect(istekCoz({ tablo: 'hasar', hafta: true, sinif: 'avci', arkadaslar: true })).toEqual({ tablo: 'hasar', hafta: true, arkadaslar: true, sinif: null });
    expect(istekCoz({ tablo: 'altin', sinif: 'avci' })!.sinif).toBeNull();
    expect([istekCoz({ tablo: '__proto__' }), istekCoz(null), istekCoz({ tablo: 'guc', sinif: 'x' })!.sinif]).toEqual([null, null, null]);
  });
});

describe('hile kontrolü', () => {
  it('olabilir kayıt geçer', () => {
    expect(supheler(oynanmis().istatistik, PAZARTESI)).toEqual([]);
    expect(supheler(yeniDurum(PAZARTESI).istatistik, PAZARTESI)).toEqual([]);
  });
  it.each<[string, (i: ReturnType<typeof oynanmis>['istatistik']) => void]>([
    ['seviye', (i) => (i.sinif.avci!.seviye = 115)],
    ['bölüm', (i) => (i.sinif.avci!.bolum = 151)],
    ['hasar', (i) => (i.sinif.avci!.hasar = i.tum.hasar = 40_000)],
    ['hasar toplamı', (i) => (i.tum.hasar = 5001)],
    ['hızlı boss', (i) => (i.sinif.avci!.hizliBoss = 9000)],
    ['süre', (i) => (i.tum.sure = 31 * 24 * 3600)],
    ['haftalık süre', (i) => (i.hafta.sure = 3600)],
    ['gelecek hafta', (i) => (i.hafta.no += 7 * GUN)],
    ['test düğmesi', (i) => (i.testli = true)],
  ])('%s', (_ad, boz) => {
    const { istatistik } = oynanmis();
    boz(istatistik);
    expect(supheler(istatistik, PAZARTESI).length).toBeGreaterThan(0);
  });
});

describe('kuyruk', () => {
  let saat = 0;
  let giden: string[] = [];
  let calisir = true;
  let ayniAnda = 0;
  let enCokAyniAnda = 0;
  const yazici = {
    hazir: () => true,
    yaz: async (s: Skor) => {
      enCokAyniAnda = Math.max(enCokAyniAnda, ++ayniAnda);
      await Promise.resolve();
      ayniAnda--;
      if (calisir) giden.push(s.liste);
      return calisir;
    },
  };
  beforeEach(() => {
    saat = PAZARTESI;
    giden = [];
    calisir = true;
    enCokAyniAnda = 0;
  });
  const kur = (kayit = bosKuyruk()) => new SkorKuyrugu(yazici, kayit, () => saat);

  it('önce rekorlar, tek tek; 10 dakikada en fazla 10', async () => {
    const k = kur();
    k.ekle(skorlar(oynanmis()));
    const toplam = Object.keys(k.kayit.bekleyen).length;
    const zamanlar: number[] = [];
    for (let i = 0; i < 400 && giden.length < toplam; i++, saat += 30_000) {
      await Promise.all([k.isle(), k.isle()]);
      while (zamanlar.length < giden.length) zamanlar.push(saat);
    }
    expect(giden.length).toBe(toplam);
    expect(enCokAyniAnda).toBe(1);
    for (const z of zamanlar) expect(zamanlar.filter((x) => x >= z && x < z + ayar.pencere * 1000).length).toBeLessThanOrEqual(10);
    const ilkToplam = giden.findIndex((l) => /^(sure|boss|dusman|altin|sandik|efsanevi)/.test(l));
    expect(giden.slice(ilkToplam).some((l) => /^(seviye|bolum|guc|rutbe|hizli_boss)/.test(l))).toBe(false);
  });
  it('yalnızca iyileşen gider, 5 dakikadan sık gitmez', async () => {
    const k = kur();
    const d = oynanmis();
    const tek = (ad: string) => skorlar(d).filter((s) => s.liste === ad);
    k.ekle([...tek('boss'), ...tek('hizli_boss')]);
    expect(await k.isle()).toBe(2);
    k.ekle([...tek('boss'), ...tek('hizli_boss')]);
    expect(Object.keys(k.kayit.bekleyen)).toEqual([]);
    d.istatistik.tum.boss++;
    d.istatistik.sinif.muhafiz!.hizliBoss = 50_000; // Daha yavaş, gitmez
    k.ekle([...tek('boss'), ...tek('hizli_boss')]);
    expect(Object.keys(k.kayit.bekleyen)).toEqual(['boss']);
    saat += ayar.gonderAraligi * 1000 - 1;
    expect(await k.isle()).toBe(0);
    saat++;
    expect(await k.isle()).toBe(1);
  });
  it('gönderilemeyen skor kapanıp açılınca da durur, geçen haftanınki kaybolmaz', async () => {
    const k = kur();
    k.ekle(skorlar(oynanmis()).filter((s) => s.liste === 'altin_h20261228'));
    calisir = false;
    expect(await k.isle()).toBe(0);
    const yeni = kur(kuyrukCoz(JSON.parse(JSON.stringify(k.kayit))));
    calisir = true;
    saat += 8 * GUN;
    expect(await yeni.isle()).toBe(1);
    expect(giden).toEqual(['altin_h20261228']);
  });
  it('saat geri alınınca kuyruk sonsuza dek durmaz, bozuk dosya boş açılır', async () => {
    const k = kur({ ...bosKuyruk(), sonTur: PAZARTESI + 365 * GUN });
    k.ekle(skorlar(oynanmis()).slice(0, 1));
    await k.isle();
    saat += ayar.gonderAraligi * 1000;
    expect(await k.isle()).toBe(1);
    expect(kuyrukCoz({ bekleyen: { x: { puan: 'a' } }, zamanlar: 4, sonTur: null })).toEqual(bosKuyruk());
  });
});

describe('listeler', () => {
  const istek = istekCoz({ tablo: 'boss' })!;
  it('60 sn saklanır, sıra değişimi bilinir', async () => {
    let saat = 0;
    let sira = 140;
    const listele = vi.fn(async () => ({ satirlar: [], ben: { id: 'b', ad: '', resim: null, sira, puan: 1, ek: null } }));
    const s = new Siralama(() => ({ hazir: () => true, benimId: () => 'b', listele }), () => saat);
    expect((await s.getir(istek)).degisim).toBe(0);
    sira = 128;
    saat = 59_000;
    await s.getir(istek);
    expect(listele).toHaveBeenCalledTimes(1);
    saat = 60_000;
    expect((await s.getir(istek)).degisim).toBe(12);
  });
  it('bağlantı yoksa ya da koparsa oyun sürer', async () => {
    const hata = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await new Siralama(() => null, () => 0).getir(istek)).durum).toBe('baglantiYok');
    const kopan = new Siralama(() => ({ hazir: () => true, benimId: () => '', listele: () => Promise.reject(new Error('x')) }), () => 0);
    expect((await kopan.getir(istek)).durum).toBe('baglantiYok');
    hata.mockRestore();
  });
  it('Örnek kaynak 12 listeyi doğru sırada verir, oyuncu içindedir', async () => {
    const d = oynanmis();
    const ornek = new OrnekSiralama(() => skorlar(d));
    for (const t of TABLOLAR) {
      const { satirlar, ben } = await ornek.listele(t, artanMi(t), false);
      expect(satirlar.length).toBe(100);
      expect(satirlar.map((s) => s.sira)).toEqual(satirlar.map((_, i) => i + 1));
      for (let i = 1; i < 100; i++) expect(artanMi(t) ? satirlar[i]!.puan >= satirlar[i - 1]!.puan : satirlar[i]!.puan <= satirlar[i - 1]!.puan).toBe(true);
      expect(satirlar.every((s) => s.ek !== null)).toBe(true);
      expect(ben?.id).toBe(ORNEK_BEN);
    }
    expect((await ornek.listele('boss', false, true)).satirlar.length).toBeLessThan(20);
    expect((await ornek.listele('hasar_bombaci', false, false)).ben).toBeNull();
    expect((await ornek.listele('hasar_bombaci', false, false)).satirlar.every((s) => s.ek!.sinif === 'bombaci')).toBe(true);
  });
});

describe('sayaçlar', () => {
  const oyunKur = (d = yeniDurum(PAZARTESI)) => new Oyun(d, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => `x${Math.random()}`));
  it('oynarken sayılır, seviye ve güç rekoru tutulur', () => {
    const o = oyunKur();
    for (let i = 1; i <= 4000; i++) {
      o.ilerle(0.05);
      o.zamaniIsle(PAZARTESI + i * 50);
    }
    const { tum, hafta, sinif } = o.durum.istatistik;
    expect(tum.sure).toBeCloseTo(200, 0);
    expect(tum.dusman).toBeGreaterThan(5);
    expect(tum.altin).toBeGreaterThan(0);
    expect(tum.hasar).toBe(sinif.avci!.hasar);
    expect(sinif.avci!.guc).toBeGreaterThan(0);
    expect(hafta).toEqual({ ...tum, no: PAZARTESI });
    expect(supheler(o.durum.istatistik, PAZARTESI + 200_000)).toEqual([]);
  });
  it('Boşluk Efendisi süresi ve boss sayısı', () => {
    const o = oyunKur({ ...yeniDurum(PAZARTESI), n: BOLUM_SAYISI - 1, enYuksek: BOLUM_SAYISI - 1 });
    const vur = (sure: number) => {
      o.savas['bossSayaci'] = sure;
      o['oldurmeSay']('boss');
    };
    vur(60);
    vur(48.35);
    vur(90);
    o['oldurmeSay']('miniboss');
    o['oldurmeSay']('suru');
    expect(o.durum.istatistik.sinif.avci!.hizliBoss).toBe(48_350);
    expect([o.durum.istatistik.tum.boss, o.durum.istatistik.tum.dusman]).toEqual([4, 1]);
  });
  it('hafta değişince yalnızca haftalık sayaç sıfırlanır', () => {
    const o = oyunKur();
    ekle(o.durum.istatistik, 'altin', 50);
    vurusIsle(o.durum.istatistik, 'avci', 9);
    o.zamaniIsle(PAZARTESI + 7 * GUN);
    expect(o.durum.istatistik.hafta).toMatchObject({ altin: 0, hasar: 0, no: PAZARTESI + 7 * GUN });
    expect(o.durum.istatistik.tum).toMatchObject({ altin: 50, hasar: 9 });
  });
  it('9. sürüm kaydı taşınır', () => {
    const { istatistik: _, ...eski } = yeniDurum(PAZARTESI);
    const k = kayitCoz(JSON.stringify({ ...eski, surum: 9, tecrube: { avci: eskiSeviyeEsigi(30) }, enYuksek: 41, n: 3, sayac: { ...eski.sayac, oynanan: 7200 } }));
    expect(k.surum).toBe(KAYIT_SURUMU);
    expect(k.istatistik.sinif).toEqual({ avci: { ...bosRekor(), seviye: 30, bolum: 42 } });
    expect(k.istatistik.tum.sure).toBe(7200);
    expect(supheler(k.istatistik, PAZARTESI)).toEqual([]);
  });
  it('bozuk sayaç sıfırlanır, oyun açılır', () => {
    expect(istatistikCoz({ tum: { altin: 'x', boss: -3 }, sinif: { avci: { seviye: null }, yok: {} } }, PAZARTESI, ['avci'])).toEqual({ ...yeniIstatistik(PAZARTESI), sinif: { avci: bosRekor() } });
  });
});

describe('oyuncu sürümü', () => {
  it('bölgeler ve test yazıları silinir', () => {
    expect(oyuncuyaCevir('a.ts', 'a;\n  // #gelistirici\n  admin();\n  // #son\nb;\n')).toBe('a;\nb;\n');
    expect(oyuncuyaCevir('a.css', '/* #gelistirici */\n.admin {}\n/* #son */\n.b {}\n')).toBe('.b {}\n');
    // Arkadaş denemesinde yalnızca admin paneli kalır
    const iki = 'a;\n// #yonetici\nadmin();\n// #son\n// #gelistirici\ntest();\n// #son\n';
    expect(oyuncuyaCevir('a.ts', iki)).toBe('a;\n');
    expect(oyuncuyaCevir('a.ts', iki, 'deneme')).toBe('a;\n// #yonetici\nadmin();\n// #son\n');
    for (const l of ['tr', 'en']) {
      const yol = `src/dil/${l}.json`;
      const once = Object.keys(JSON.parse(readFileSync(yol, 'utf8')) as object);
      const sonra = Object.keys(JSON.parse(oyuncuyaCevir(yol, readFileSync(yol, 'utf8'))) as object);
      expect(once.filter((x) => !sonra.includes(x)).every((x) => /admin|^ayar\.(ozelDepo|dlcSinif)/.test(x))).toBe(true);
      expect(sonra.some((x) => /admin|^ayar\.(ozelDepo|dlcSinif)/.test(x))).toBe(false);
    }
  });
});
