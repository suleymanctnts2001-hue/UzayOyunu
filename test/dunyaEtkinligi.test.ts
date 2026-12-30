import { beforeEach, describe, expect, it } from 'vitest';
import { etkinlikKur } from '../sunucu/etkinlik.mjs';
import { bekleyenleriAl, oduluYaz, saldiriYazisi, type EtkinlikDurumu, type HaftaOdulu } from '../src/mantik/dunyaEtkinligi';
import { esyaYap } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { cekilebilir } from '../src/mantik/steamCekme';
import siniflar from '../src/veri/siniflar.json';
import ayar from '../src/veri/yildizYiyen.json';

const PZT = Date.parse('2027-01-04T09:00:00+03:00');
const SAAT = 3_600_000;
const GUN = 24 * SAAT;
let dlc = false;
let an: number;
let depo: { etkinlik?: unknown };
let oyuncular: Record<string, { ad: string; bot?: boolean; yonetici?: boolean; engelli?: boolean }>;
let s: ReturnType<typeof etkinlikKur>;
const kur = () => etkinlikKur(ayar, depo, {
  siniflar: Object.keys(siniflar), degisti: () => {}, oyuncu: (id) => oyuncular[id] ?? null, kendisi: (b) => oyuncular[b.id] ?? 404, seviye: () => 99, reset: () => 0, dlc: () => dlc,
}, () => an);
const durum = (id: string) => s.durum({ id }) as EtkinlikDurumu;
const saldir = (id: string, hasar: number) => {
  const b = s.basla({ id, sinif: 'avci' }) as EtkinlikDurumu & { no: number };
  an += 90_000;
  return s.hasar({ id, no: b.no, hafta: b.hafta, hasar }) as EtkinlikDurumu;
};

beforeEach(() => {
  an = PZT + SAAT;
  dlc = false;
  depo = {};
  oyuncular = Object.fromEntries(['a', 'b', 'c'].map((id) => [id, { ad: id }]));
  s = kur();
});

describe('Dünya Bossu sunucusu', () => {
  it('hafta pazartesi 09.00 ile sonraki pazartesi 08.00 arasıdır', () => {
    expect(durum('a')).toMatchObject({ acik: true, bitis: PZT + 7 * GUN - SAAT, acilis: PZT + 7 * GUN, yenilenme: PZT + GUN, hak: 3 });
    an = PZT + 7 * GUN - SAAT;
    expect(durum('a')).toMatchObject({ acik: false, hak: 0 });
    expect(s.basla({ id: 'a', sinif: 'avci' })).toBe(423);
    an = PZT + 7 * GUN;
    expect(durum('a')).toMatchObject({ acik: true, hak: 3, toplam: 0 });
  });
  it('günde 3 saldırı vardır, 09.00\'da yenilenir ve birikmez', () => {
    for (const kalan of [2, 1, 0]) expect(saldir('a', 100).hak).toBe(kalan);
    expect(s.basla({ id: 'a', sinif: 'avci' })).toBe(429);
    an = PZT + GUN - 1;
    expect(durum('a').hak).toBe(0);
    an = PZT + GUN;
    expect(durum('a').hak).toBe(3);
    an = PZT + 4 * GUN;
    expect(durum('a').hak).toBe(3);
  });
  it('hasar artarak gelir, yinelenen istek ve eski saldırı sayılmaz', () => {
    const b = s.basla({ id: 'a', sinif: 'avci' }) as EtkinlikDurumu & { no: number };
    an += 90_000;
    const yolla = (hasar: number, no = b.no, hafta = b.hafta) => s.hasar({ id: 'a', no, hafta, hasar });
    yolla(500);
    yolla(900);
    yolla(900);
    yolla(700);
    expect(durum('a')).toMatchObject({ toplam: 900, enIyi: 900, saldiri: 1 });
    expect(yolla(5, b.no + 1)).toBe(409);
    expect(yolla(5000, b.no, b.hafta - 1)).toBe(409);
    for (const x of [-1, 1.5, NaN]) expect(yolla(x)).toBe(400);
  });
  it('olamayacak kadar yüksek hasar reddedilir', () => {
    const b = s.basla({ id: 'a', sinif: 'avci' }) as EtkinlikDurumu & { no: number };
    const tavan = ayar.sunucu.tavan.at(-1)![1]!;
    an += 5000;
    expect(s.hasar({ id: 'a', no: b.no, hafta: b.hafta, hasar: tavan * 0.9 })).toBe(422); // Daha 5 saniye geçti
    an += 85_000;
    expect(s.hasar({ id: 'a', no: b.no, hafta: b.hafta, hasar: tavan + 1 })).toBe(422);
    expect(durum('a').toplam).toBe(0);
  });
  it('boss her oyuncuya özeldir, kesilince aynı canla gelir', () => {
    depo.etkinlik = { ...(durum('a'), depo.etkinlik as object), can: 1000 };
    expect(saldir('a', 2300)).toMatchObject({ kesim: 2, can: 1000, toplam: 2300 });
    expect(durum('b')).toMatchObject({ kesim: 0, toplam: 0 });
  });
  it('bot, admin ve engelli sıralamaya girmez, oyuncu komşularını görür', () => {
    Object.assign(oyuncular, { bot: { ad: 'bot', bot: true }, admin: { ad: 'admin', yonetici: true }, kotu: { ad: 'kotu', engelli: true } });
    saldir('a', 100);
    saldir('b', 300);
    for (const id of ['bot', 'admin', 'kotu']) saldir(id, 9000);
    saldir('c', 200);
    const l = s.liste('a');
    expect(l.satirlar.map((x) => [x.sira, x.ad])).toEqual([[1, 'b'], [2, 'c'], [3, 'a']]);
    expect(l.cevre.map((x) => x.ad)).toEqual(['b', 'c', 'a']);
    expect(l.satirlar.at(-1)!.ben).toBe(true);
    expect(durum('a').sonraki).toEqual({ son: 2, kalan: 101 });
  });
  it('ödüller pazartesi bir kez dağıtılır, herkes en yüksek basamağını alır', () => {
    for (let i = 1; i <= 101; i++) oyuncular[`o${i}`] = { ad: `o${i}` };
    for (let i = 1; i <= 101; i++) saldir(`o${i}`, 10_000 - i);
    an = PZT + 7 * GUN - SAAT + 10 * 60_000;
    const odul = (i: number) => durum(`o${i}`).oduller[0];
    for (const [i, boss, normal, kart] of [[1, 5, 0, 0], [2, 4, 0, 0], [3, 3, 0, 0], [4, 2, 0, 3], [10, 2, 0, 3], [11, 1, 0, 2], [30, 1, 0, 2], [31, 0, 3, 1], [50, 0, 3, 1], [51, 0, 2, 0], [100, 0, 2, 0]] as const) {
      expect(odul(i)).toMatchObject({ sira: i, boss, normal, kart });
    }
    expect(odul(101)).toBeUndefined(); // 5 saldırı yapmadı
    expect([1, 2, 3, 4].map((i) => durum(`o${i}`).unvan)).toEqual([1, 2, 3, 0]);
    const { hafta } = odul(1)!;
    s.odul({ id: 'o1', hafta });
    s.odul({ id: 'o1', hafta });
    an = PZT + 8 * GUN;
    s = kur(); // Sunucu yeniden açılınca da ikinci kez dağıtılmaz
    expect(durum('o1').oduller).toEqual([]);
    expect(durum('o2').oduller).toHaveLength(1);
    expect(durum('o1').unvan).toBe(1);
    an = PZT + 14 * GUN;
    expect(durum('o1').unvan).toBe(0); // Unvan bir hafta sürer
    expect(durum('o2').oduller).toHaveLength(1); // Alınmamış ödül kaybolmaz
  });
  it('bossunu kesip 10\'dan fazla saldırana rozet bir kez, sandık her hafta verilir', () => {
    const hafta = (n: number) => {
      for (let g = 0; g < 4; g++) {
        an = PZT + (n * 7 + g) * GUN + SAAT;
        durum('a');
        (depo.etkinlik as { can: number }).can = 1000;
        for (let i = 0; i < 3; i++) {
          saldir('a', 100);
          if (g < 3) saldir('b', 90);
        }
      }
      saldir('c', 5000);
      an = PZT + (n + 1) * 7 * GUN;
    };
    hafta(0);
    expect(durum('a').oduller[0]).toMatchObject({ sira: 2, boss: 5, kesen: true, rozet: true });
    expect(durum('b').oduller[0]).toMatchObject({ sira: 3, boss: 3 }); // 9 saldırı, kesmedi
    expect(durum('c').oduller[0]).toMatchObject({ sira: 1, boss: 5 }); // Kesti ama 1 saldırı
    expect(durum('c').oduller[0]!.kesen).toBeUndefined();
    hafta(1);
    const [, ikinci] = durum('a').oduller;
    expect(ikinci).toMatchObject({ boss: 5, kesen: true });
    expect(ikinci!.rozet).toBeUndefined();
    expect(durum('a').rozet).toBe(true);
  });
});

describe('Dünya Bossu ödülleri', () => {
  const ODUL: HaftaOdulu = { hafta: 5, sira: 1, normal: 0, boss: 5, kart: 3, rozet: true };
  const oyunKur = () => new Oyun({ ...yeniDurum(0), otomatikAcma: false, enYuksek: 40 }, rastgeleKur(3), new YerelKaynak(rastgeleKur(4), () => `e${Math.random()}`));
  it('aynı hafta ikinci kez verilmez, kayıttan sonra da', () => {
    const { durum: d } = oyunKur();
    expect(oduluYaz(d, ODUL)).toBe(true);
    expect(oduluYaz(d, ODUL)).toBe(false);
    const geri = kayitCoz(JSON.stringify(d));
    expect(oduluYaz(geri, ODUL)).toBe(false);
    expect(geri).toMatchObject({ materyal: { kartNadir: 3 }, etkinlik: { bekleyen: { boss: 5 }, rozet: true } });
  });
  it('sandık yeri doluysa ödül bekler, yer açıldıkça alınır', async () => {
    const { durum: d, depo: dp } = oyunKur();
    d.sandiklar.boss = [30, 30, 30];
    oduluYaz(d, ODUL);
    expect(bekleyenleriAl(d, (t) => dp.sinir(t))).toEqual({ normal: 0, boss: 2 });
    expect(d.etkinlik.bekleyen.boss).toBe(3);
    expect(bekleyenleriAl(d, (t) => dp.sinir(t)).boss).toBe(0);
    await dp.sandikAc('boss');
    expect(bekleyenleriAl(d, (t) => dp.sinir(t)).boss).toBe(1);
    expect(d.sandiklar.boss).toHaveLength(5);
  });
  it('etkinlik sandığından çıkan eşya satılamaz, işareti kayıtta ve Özel Depo\'da kalır', async () => {
    const { durum: d, depo: dp } = oyunKur();
    oduluYaz(d, ODUL);
    bekleyenleriAl(d, (t) => dp.sinir(t));
    const geri = kayitCoz(JSON.stringify(d));
    expect(geri.sandiklar).toEqual(d.sandiklar);
    dp.ozelDepoAcik = true;
    for (let i = 0; i < 5; i++) await dp.sandikAc('boss');
    expect(d.canta).toHaveLength(5);
    expect(d.canta.every((e) => e.bagli && !e.satilabilir && e.seviye > 0)).toBe(true);
    const { id } = d.canta[0]!;
    dp.depoyaKoy(id);
    const yeni = new Oyun(kayitCoz(JSON.stringify(d)), rastgeleKur(1), new YerelKaynak(Math.random, () => 'x'));
    yeni.depo.depodanAl(id);
    expect(yeni.durum.canta.find((e) => e.id === id)?.bagli).toBe(true);
  });
  it('kurcalanmış kayıtta da işaretli eşya satılır olamaz', () => {
    const d = yeniDurum(0);
    d.canta = [{ ...esyaYap('q', 'kalkan', 10, 5, siniflar.avci, () => 0.5), bagli: true, satilabilir: true }];
    const [e] = kayitCoz(JSON.stringify(d)).canta;
    expect(e).toMatchObject({ bagli: true, satilabilir: false });
    expect(cekilebilir({ ...e!, satilabilir: true })).toBe(false);
  });
  it('birleştirmede bir tanesi bile işaretliyse çıkan da satılamaz', async () => {
    for (const isaretli of [0, 1]) {
      const { durum: d, depo: dp } = oyunKur();
      d.canta = Array.from({ length: 9 }, (_, i) => ({ ...esyaYap(`k${i}`, 'kalkan', 10, 2, siniflar.avci, () => 0.5), ...(i < isaretli && { bagli: true as const }) }));
      const sonuc = await dp.birlestir(d.canta.map((e) => e.id));
      expect(sonuc.tamam && sonuc.esya).toMatchObject({ nadirlik: 3, satilabilir: isaretli === 0 });
      expect(!!(sonuc.tamam && sonuc.esya?.bagli)).toBe(isaretli === 1);
    }
  });
  it('etkinlik sandığı Terfi\'de altına çevrilir, bekleyen ödül kalır', async () => {
    const { durum: d, depo: dp } = oyunKur();
    d.sandiklar.boss = [30, 30, 30, 30];
    oduluYaz(d, ODUL);
    bekleyenleriAl(d, (t) => dp.sinir(t));
    const sonuc = await dp.hepsiniBozdur(() => {});
    expect(sonuc.tamam && sonuc.altin).toBeGreaterThan(0);
    expect(d.altin).toBeGreaterThan(0);
    expect(d.etkinlik.bekleyen.boss).toBe(4);
  });
});

it("Giriş Hakkı DLC'si günde 4 saldırı verir, dördü de toplama yazılır", () => {
  expect(durum('a')).toMatchObject({ hak: 3, enCok: 3 });
  dlc = true;
  expect(durum('a')).toMatchObject({ hak: 4, enCok: 4 });
  for (const kalan of [3, 2, 1, 0]) expect(saldir('a', 100).hak).toBe(kalan);
  expect(s.basla({ id: 'a', sinif: 'avci' })).toBe(429);
  expect(durum('a')).toMatchObject({ toplam: 400, saldiri: 4 });
  dlc = false; // Hak eksiye düşmez
  expect(durum('a')).toMatchObject({ hak: 0, enCok: 3 });
  expect([saldiriYazisi(21), saldiriYazisi(22), saldiriYazisi(5, 4)]).toEqual(['21 / 21', '22 / 28', '5 / 28']);
});
