import { beforeEach, describe, expect, it } from 'vitest';
import { etkinlikKur } from '../sunucu/etkinlik.mjs';
import { filoKur } from '../sunucu/filo.mjs';
import { filoAltini, oduluYaz, type EtkinlikDurumu } from '../src/mantik/dunyaEtkinligi';
import type { FiloDurumu } from '../src/mantik/filo';
import { yeniDurum } from '../src/mantik/kayit';
import filoAyari from '../src/veri/filo.json';
import siniflar from '../src/veri/siniflar.json';
import ayar from '../src/veri/yildizYiyen.json';

const PZT = Date.parse('2027-01-04T09:00:00+03:00');
const SAAT = 3_600_000;
const GUN = 24 * SAAT;
let an: number;
let oyuncular: Record<string, { ad: string; son: number; bot?: boolean; yonetici?: boolean }>;
let depo: { etkinlik?: unknown; filo?: unknown };
let e: ReturnType<typeof etkinlikKur>;
let f: ReturnType<typeof filoKur>;

/** Sunucudaki gibi iki parça birbirine bağlı. */
function kur(): void {
  const ortam = { degisti: () => {}, oyuncu: (id: string) => oyuncular[id] ?? null, kendisi: (b: { id: string }) => oyuncular[b.id] ?? 404, seviye: () => 99 };
  e = etkinlikKur(ayar, depo, { ...ortam, siniflar: Object.keys(siniflar), reset: () => 0, filosu: (id) => f.filosu(id), filoOzeti: (no) => f.filoOzeti(no) }, () => an);
  f = filoKur(filoAyari, depo, {
    ...ortam, oyuncuBul: () => null, bolum: () => 50, gorunus: () => ({ gemi: 'avci', rutbe: 0 }), dlc: () => true,
    haftalik: (id, no) => e.haftalik(id, no), filoSiralari: () => e.filoSiralari(), cercevesi: (no) => e.cercevesi(no), hafta: () => e.hafta(),
  }, () => an);
}
const islem = (id: string, is: string, ek: object = {}) => {
  const c = f.islem({ id, is, ...ek }) as FiloDurumu & { hata?: string };
  expect(c.hata, `${id} ${is}`).toBeUndefined();
  return c;
};
const HARF = 'ABCDEFGHIJKLMNOP';
/** İlk kişi kurar, ötekiler katılır. */
function filoAc(...kisiler: string[]): number {
  const n = Object.keys((depo.filo as { filolar: object }).filolar).length;
  const { no } = islem(kisiler[0]!, 'kur', { ad: `Filo ${HARF[n]}`, etiket: `ZZ${HARF[n]}`, simge: 'kartal', renk: 'mavi', katilim: 'acik' }).filo!;
  for (const id of kisiler.slice(1)) islem(id, 'katil', { no });
  return no;
}
function saldir(id: string, hasar: number, kez = 1): void {
  for (let i = 0; i < kez; i++) {
    let b = e.basla({ id, sinif: 'avci' });
    if (b === 429) {
      an += GUN;
      b = e.basla({ id, sinif: 'avci' });
    }
    const { no, hafta } = b as EtkinlikDurumu & { no: number };
    an += 90_000;
    expect(typeof e.hasar({ id, no, hafta, hasar })).toBe('object');
  }
}
const sira = () => e.liste(null).filolar.map((x) => [x.no, x.toplam]);
const odul = (id: string) => (e.durum({ id }) as EtkinlikDurumu).oduller[0];
const haftayaGec = () => { an = PZT + 7 * GUN + SAAT; };

beforeEach(() => {
  an = PZT + SAAT;
  oyuncular = Object.fromEntries(Array.from({ length: 45 }, (_, i) => [`o${i}`, { ad: `Oyuncu${i}`, son: an }]));
  depo = {};
  kur();
});

describe('Yıldız Yiyen filo sıralaması', () => {
  it('puan en çok hasar veren 10 üyenin toplamıdır, saldıran üye hepsidir', () => {
    const kisiler = Array.from({ length: 12 }, (_, i) => `o${i}`);
    const no = filoAc(...kisiler);
    kisiler.forEach((id, i) => saldir(id, 100 + i));
    expect(e.liste(null).filolar[0]).toMatchObject({ no, sira: 1, toplam: 1065, saldiran: 12, uye: 12 });
    expect(e.liste('o0').filom).toMatchObject({ sira: 1, katki: 100, yer: 12 });
    expect((f.durum({ id: 'o0' }) as FiloDurumu).filo!.siralama).toMatchObject({ sira: 1, hasar: 1065 });
  });
  it('hasar ilk saldırının yapıldığı filoya yazılır, filo değişince taşınmaz', () => {
    const a = filoAc('o0', 'o1');
    const b = filoAc('o2');
    saldir('o1', 500);
    saldir('o2', 100);
    islem('o1', 'ayril');
    an += filoAyari.cezaSaat * SAAT;
    islem('o1', 'katil', { no: b });
    saldir('o1', 700);
    expect(sira()).toEqual([[a, 1200], [b, 100]]);
    expect(e.liste('o1').filom).toMatchObject({ no: b, katki: 0, yer: 0, baskaFilo: true });
    expect((f.durum({ id: 'o1' }) as FiloDurumu).filo!.uyeler.find((u) => u.ben)).toMatchObject({ hasar: 0, saldiri: 2 });
    haftayaGec();
    saldir('o1', 50);
    expect(sira()).toEqual([[b, 50]]);
  });
  it('filosuzken başlayanın hasarı o hafta hiçbir filoya yazılmaz', () => {
    saldir('o0', 900);
    const no = filoAc('o0', 'o1');
    saldir('o0', 900);
    expect(sira()).toEqual([]);
    expect(e.liste('o0').filom).toMatchObject({ no, sira: null, toplam: 0, baskaFilo: true });
    expect(e.liste('o5').filom).toBeNull();
  });
  it('bot ve admin hasarı sayılmaz, dağılan filo listeden düşer', () => {
    const no = filoAc('o0', 'o1', 'o2');
    for (const id of ['o0', 'o1', 'o2']) saldir(id, 100);
    oyuncular['o1']!.bot = true;
    oyuncular['o2']!.yonetici = true;
    expect(sira()).toEqual([[no, 100]]);
    islem('o0', 'dagit', { ad: 'Filo A' });
    expect(sira()).toEqual([]);
  });
  it('ilk 100 filo görünür, 101. filonun üyesi yine kendi sırasını görür', () => {
    for (let i = 0; i < 101; i++) oyuncular[`k${i}`] = { ad: `Kaptan${i}`, son: an };
    filoAc('o0');
    const { filolar } = depo.filo as { filolar: Record<number, object> };
    const [asil] = Object.values(filolar);
    for (let i = 0; i < 101; i++) filolar[5000 + i] = { ...structuredClone(asil), no: 5000 + i, uyeler: { [`k${i}`]: { rol: 'amiral', katildi: 0, katki: 0 } } };
    kur();
    for (let i = 0; i < 101; i++) saldir(`k${i}`, 1000 - i);
    const l = e.liste('k100');
    expect(l.filolar).toHaveLength(100);
    expect(l.filom).toMatchObject({ no: 5100, sira: 101 });
  });
  it('yükseliş gün başındaki sıraya göredir', () => {
    filoAc('o0');
    const b = filoAc('o1');
    saldir('o0', 100);
    saldir('o1', 50);
    an += GUN;
    expect(e.liste('o1').filom).toMatchObject({ sira: 2, yukselis: 0 });
    saldir('o1', 100);
    expect(e.liste('o1').filom).toMatchObject({ no: b, sira: 1, yukselis: 1 });
    expect(e.liste('o0').filom).toMatchObject({ sira: 2, yukselis: 0 });
  });
  it('hafta bitince ilk üçe 1 hafta çerçeve, ilk 10\'un 5 kez saldıranlarına altın', () => {
    const nolar = Array.from({ length: 11 }, (_, i) => filoAc(`o${i}`, `o${i + 20}`));
    for (let i = 0; i < 11; i++) {
      an = PZT + SAAT;
      saldir(`o${i}`, 1000 - i * 10, 5);
      an = PZT + SAAT;
      saldir(`o${i + 20}`, 5, 4);
    }
    expect(nolar.map((no) => f.filoOzeti(no)!.cerceve)).toEqual(Array(11).fill(undefined));
    haftayaGec();
    expect(odul('o0')).toMatchObject({ sira: 1, filoSira: 1 });
    expect(odul('o9')).toMatchObject({ filoSira: 10 });
    expect(odul('o10')!.filoSira).toBeUndefined();
    expect(odul('o20')?.filoSira).toBeUndefined(); // 4 saldırı
    expect(nolar.slice(0, 4).map((no) => f.filoOzeti(no)!.cerceve)).toEqual([1, 2, 3, undefined]);
    an += 7 * GUN;
    e.guncelle();
    expect(f.filoOzeti(nolar[0]!)!.cerceve).toBeUndefined();
    expect((e.durum({ id: 'o0' }) as EtkinlikDurumu).oduller).toHaveLength(1);
  });
  it('altın bir kez verilir, sıraya ve bölüme göre artar', () => {
    const d = { ...yeniDurum(0), altin: 0, n: 40, kararli: { n: 40, sure: 90 } };
    const altin = [1, 2, 3, 7, 11].map((x) => filoAltini(d, x));
    expect(altin[0]).toBeGreaterThan(altin[1]!);
    expect(altin[2]).toBeCloseTo(altin[0]! / 2, -1);
    expect(altin[3]).toBeGreaterThan(0);
    expect(altin[4]).toBe(0);
    expect(filoAltini({ ...d, kararli: { n: 10, sure: 90 } }, 1)).toBeLessThan(altin[0]!);
    const o = { hafta: 3, sira: 40, normal: 0, boss: 0, kart: 0, filoSira: 1, altin: altin[0]! };
    expect([oduluYaz(d, o), oduluYaz(d, o)]).toEqual([true, false]);
    expect(d.altin).toBe(altin[0]);
  });
});
