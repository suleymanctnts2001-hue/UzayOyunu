import { describe, expect, it } from 'vitest';
import { isinlanmaHali } from '../src/cizim/skillEfektleri';
import type { Ozellikler } from '../src/mantik/formuller';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas, type SavasOlayi } from '../src/mantik/savas';
import type { Aktif, SavasYetenekleri, SinifKurallari } from '../src/mantik/yetenek';
import siniflar from '../src/veri/siniflar.json';

type Dlc = 'hayalet' | 'firtina' | 'tasiyici';
/** Saldırı 1, kritik yok: hasar yüzdesi doğrudan okunur. `atissiz` normal atışı susturur. */
const kur = (sinif: Dlc, aktif: Aktif[] = [], ek: Partial<Ozellikler> = {}, usta: SavasYetenekleri['usta'] = null, tohum = 1) => {
  const { temel, kurallar } = siniflar[sinif];
  const s = new Savas(4, { ...temel, can: 1000, savunma: 0, saldiri: 1, kritikSansi: 0, kacinma: 0, ...ek }, rastgeleKur(tohum), ['tank', 'sifaci'],
    { aktifler: aktif.map((id) => ({ id, seviye: 1 })), usta, kurallar: kurallar as SinifKurallari });
  s.dusmanlar.forEach((d) => Object.assign(d, { can: 1e6, enCokCan: 1e6, giris: 1, atisaKalan: 1e9, kalkan: 0, saldiri: 1 }));
  return s;
};
const atissiz = { saldiriHizi: 1e-6 };
const yurut = (s: Savas, sn: number): SavasOlayi[] => Array.from({ length: Math.round(sn * 20) }, () => s.ilerle(0.05)).flat();
type Vurus = Extract<SavasOlayi, { tur: 'vurus' }>;
const vuruslar = (o: SavasOlayi[], id?: Aktif) => o.filter((x): x is Vurus => x.tur === 'vurus' && x.hedef > 0 && x.yetenek === id && !x.yanma);
const zehirler = (o: SavasOlayi[]) => o.filter((x): x is Vurus => x.tur === 'vurus' && !!x.zehir);
const yuvarla = (x: number) => +x.toFixed(4);
const toplam = (v: Vurus[]) => yuvarla(v.reduce((t, x) => t + x.hasar, 0));

describe('Hayalet', () => {
  it('atışı zehirler, en çok 5 kat birikir, kat başına saniyede %8', () => {
    const s = kur('hayalet');
    const o = yurut(s, 10);
    expect(s.dusmanlar[0]!.zehir.kat).toBe(5);
    expect(yuvarla(zehirler(o).at(-1)!.hasar)).toBe(0.4);
    s.oyuncu = { ...s.oyuncu, ...atissiz };
    s['oyuncuAtisi'] = 1e9;
    expect(zehirler(yurut(s, 8)).length).toBeLessThanOrEqual(5);
    expect(s.dusmanlar[0]!.zehir.kat).toBe(0);
  });
  it('torpido 5 kat bırakır, Zehir Patlaması kat başına %90 vurur ve zehirli düşman bekler', () => {
    const s = kur('hayalet', ['zehirli_torpido']);
    s['oyuncuAtisi'] = 1e9;
    expect(toplam(vuruslar(yurut(s, 2), 'zehirli_torpido'))).toBe(2.5);
    expect(s.dusmanlar[0]!.zehir.kat).toBe(5);
    const p = kur('hayalet', ['zehir_patlamasi']);
    p['oyuncuAtisi'] = 1e9;
    expect(yurut(p, 2).some((o) => o.tur === 'yetenek')).toBe(false);
    p.dusmanlar[0]!.zehir = { kat: 3, kalan: 9, hasar: 0 };
    expect(vuruslar(yurut(p, 1), 'zehir_patlamasi').map((v) => yuvarla(v.hasar))).toEqual([2.7]);
  });
  it('Görünmezlik desteklere yöneltir, korur, sonraki atışı iki katına çıkarır', () => {
    const s = kur('hayalet', ['gorunmezlik']);
    s.can = 400;
    s['oyuncuAtisi'] = 0.5;
    s.dusmanlar.forEach((d) => (d.atisaKalan = 0.2));
    const o = yurut(s, 2.8);
    expect(o.some((x) => x.tur === 'vurus' && x.hedef === 0)).toBe(false);
    expect(o.some((x) => x.tur === 'vurus' && x.hedef < 0)).toBe(true);
    expect(vuruslar(o).slice(0, 2).map((v) => v.hasar)).toEqual([2, 1]);
  });
  it('Can Emici verdiği hasarın %30u kadar, en çok canın %20si kadar onarır', () => {
    const emen = (saldiri: number) => {
      const s = kur('hayalet', ['can_emici'], { saldiri });
      s.can = 300;
      return yurut(s, 1).find((x) => x.tur === 'sifa' && x.hedef === 0) as Extract<SavasOlayi, { tur: 'sifa' }>;
    };
    expect(emen(10).miktar).toBeCloseTo(9);
    expect(emen(1e4).miktar).toBeCloseTo(200);
  });
  it('İyon Kesiği 3, Hayalet Gemi bütün, Işınlanma tek düşmana vurur', () => {
    const v = (id: Aktif) => { const s = kur('hayalet', [id]); return [vuruslar(yurut(s, 3), id).map((x) => x.hasar), s.dusmanlar.length] as const; };
    const [iyon, n] = v('iyon_kesigi');
    expect(iyon).toEqual(Array(Math.min(3, n)).fill(2.2));
    expect(v('hayalet_gemi')[0]).toEqual(Array(n).fill(4.8));
    expect(v('isinlanma_saldirisi')[0]).toEqual([5.5]);
    expect([isinlanmaHali(0.05)!.orada, isinlanmaHali(0.4), isinlanmaHali(2)]).toEqual([false, { orada: true, alfa: 1 }, null]);
  });
  it('ustalar: skillden sonraki atış 2 kat, kaçınma +%10, zehir ölünce yayılır', () => {
    const s = kur('hayalet', ['golge_vurusu'], {}, 'arkadan_vurus');
    expect(vuruslar(yurut(s, 3)).slice(0, 2).map((v) => v.hasar)).toEqual([2, 1]);
    const k = kur('hayalet', [], {}, 'golge_zirhi');
    let kacan = 0;
    for (let i = 0; i < 2000; i++) if (!k['oyuncuyuVur'](0, 1)) kacan++;
    expect(kacan / 2000).toBeCloseTo(0.1, 1);
    const y = kur('hayalet', [], {}, 'salgin');
    y.dusmanlar[0]!.zehir = { kat: 4, kalan: 2, hasar: 0.1 };
    y.dusmanlar[0]!.yedek = 0;
    y['oldur']([y.dusmanlar[0]!]);
    expect(y.dusmanlar.map((d) => d.zehir.kat)).toEqual(y.dusmanlar.map(() => 4));
  });
});

describe('Fırtına', () => {
  it('atışı anında ulaşır, 2 düşmana %40 sıçrar; Sonsuz Zincir 2 düşman daha ekler', () => {
    const s = kur('firtina');
    const o = s.ilerle(0.05);
    const n = s.dusmanlar.length;
    expect(vuruslar(o).map((v) => v.hasar)).toEqual([1, ...Array(Math.min(2, n - 1)).fill(0.4)]);
    expect(o.filter((x) => x.tur === 'simsek').length).toBe(Math.min(3, n));
    expect(vuruslar(kur('firtina', [], {}, 'sonsuz_zincir').ilerle(0.05)).length).toBe(Math.min(5, n));
    expect(yuvarla(vuruslar(kur('firtina', [], { sicramaHasari: 0.5 }).ilerle(0.05))[1]!.hasar)).toBe(0.6);
  });
  it('sıçrayacak düşman yoksa şimşek aynı hedefe geri döner', () => {
    const s = kur('firtina');
    s.dusmanlar = s.dusmanlar.slice(0, 1);
    expect(vuruslar(s.ilerle(0.05)).map((v) => v.hasar)).toEqual([1, 0.4, 0.4]);
  });
  it('sürekli skiller toplam hasarını verir, Top Yıldırım en çok 3 düşmana', () => {
    const say = (id: Aktif, sn: number) => { const s = kur('firtina', [id], atissiz); s['oyuncuAtisi'] = 1e9; const v = vuruslar(yurut(s, sn), id); return [toplam(v.filter((x) => x.hedef === s.dusmanlar[0]!.id)), new Set(v.map((x) => x.hedef)).size, s.dusmanlar.length]; };
    expect(say('statik_alan', 6)[0]).toBeCloseTo(2.25);
    const [t, kac, n] = say('top_yildirim', 6);
    expect([t, kac]).toEqual([4, Math.min(3, n!)]);
    expect(say('buyuk_firtina', 6)[0]).toBeCloseTo(5.1);
  });
  it('Zincir Şimşek ayrı düşmanlara, Fırtına Bulutu 5 kez vurur', () => {
    const s = kur('firtina', ['zincir_simsek']);
    expect(vuruslar(yurut(s, 2), 'zincir_simsek').map((v) => v.hasar)).toEqual(Array(Math.min(5, s.dusmanlar.length)).fill(2));
    expect(vuruslar(yurut(kur('firtina', ['firtina_bulutu']), 3), 'firtina_bulutu').map((v) => v.hasar)).toEqual(Array(5).fill(1.3));
  });
  it('Manyetik Çekim sersemletir ama bossu sersemletmez; Aşırı Gerilim hızlandırır', () => {
    const s = kur('firtina', ['manyetik_cekim']);
    s.dusmanlar[0]!.yuva = 4;
    const boss = s.dusmanlar[0]!;
    yurut(s, 0.7);
    expect(boss.sersem).toBe(0);
    expect(s.dusmanlar.filter((d) => d !== boss).every((d) => d.sersem > 1)).toBe(true);
    const say = (a: Aktif[]) => yurut(kur('firtina', a), 6.9).filter((o) => o.tur === 'atis' && o.kaynak === 0).length;
    expect(say(['asiri_gerilim']) / say([])).toBeCloseTo(1.4, 0);
  });
  it('Elektrik Kalkanı ve Yüklü Gövde vurana çakar, Fırtına Gözü kalabalıkta artar', () => {
    const s = kur('firtina', ['elektrik_kalkani']);
    s.can = 300;
    s.ilerle(0.05);
    expect(s.kalkan).toBeCloseTo(250);
    s['olaylar'] = [];
    s['oyuncuyuVur'](1, s.dusmanlar[0]!.id);
    expect(vuruslar(s['olaylar']).map((v) => v.hasar)).toEqual([0.6]);
    const g = kur('firtina', [], {}, 'firtina_gozu');
    expect(yuvarla(vuruslar(g.ilerle(0.05))[0]!.hasar)).toBe(g.dusmanlar.length >= 3 ? 1.15 : 1);
    const y = kur('firtina', [], {}, 'yuklu_govde');
    y['olaylar'] = [];
    for (let i = 0; i < 1000; i++) y['oyuncuyuVur'](0, y.dusmanlar[0]!.id);
    expect(vuruslar(y['olaylar']).length / 1000).toBeCloseTo(0.2, 1);
  });
});

describe('Taşıyıcı', () => {
  const dronAtisi = (o: SavasOlayi[]) => o.filter((x) => x.tur === 'atis' && x.dron !== undefined).length;
  it('gemi %40, her dron saniyede bir %25 vurur; dron hasarı artışları çarpılır', () => {
    const v = vuruslar(yurut(kur('tasiyici'), 10));
    expect(new Set(v.map((x) => yuvarla(x.hasar)))).toEqual(new Set([0.4, 0.25]));
    expect(dronAtisi(yurut(kur('tasiyici'), 10))).toBeCloseTo(30, -1);
    expect(kur('tasiyici', [], {}, 'kalabalik_filo').dronSayisi).toBe(4);
    const k = vuruslar(yurut(kur('tasiyici', ['filo_emri'], { dronHasari: 0.1 }, 'drone_komutani'), 3));
    expect(k.map((x) => yuvarla(x.hasar))).toContain(yuvarla(0.25 * 1.1 * 1.6 * 1.25));
  });
  it('dron skilleri: salvo 5x%100, kamikaze 4x%150, avcılar ikisi birden saniyede %70', () => {
    expect(vuruslar(yurut(kur('tasiyici', ['drone_salvosu']), 5), 'drone_salvosu').map((v) => v.hasar)).toEqual(Array(5).fill(1));
    expect(vuruslar(yurut(kur('tasiyici', ['kamikaze_dronlar']), 5), 'kamikaze_dronlar').map((v) => v.hasar)).toEqual(Array(4).fill(1.5));
    expect(toplam(vuruslar(yurut(kur('tasiyici', ['avci_dronlar']), 9), 'avci_dronlar'))).toBeCloseTo(5.6);
    expect(toplam(vuruslar(yurut(kur('tasiyici', ['taret_kur']), 11), 'taret_kur'))).toBeCloseTo(5.5);
  });
  it('Tam Filo toplam %800 hasarı paylaştırır', () => {
    const s = kur('tasiyici', ['tam_filo']);
    const v = vuruslar(yurut(s, 10), 'tam_filo');
    expect(toplam(v)).toBeCloseTo(8);
    expect(new Set(v.map((x) => x.hedef)).size).toBe(s.dusmanlar.length);
  });
  it('kalkan, tamir, nabız ve geri dönüşüm', () => {
    const s = kur('tasiyici', ['kalkan_dronu']);
    s.can = 300;
    s.ilerle(0.05);
    expect(s.kalkan).toBeCloseTo(250);
    const t = kur('tasiyici', ['tamir_filosu']);
    t.can = 300;
    t['sifaSayaci'] = -1e9;
    yurut(t, 6);
    expect(t.can).toBeCloseTo(520, 0);
    const n = kur('tasiyici', ['nabiz_dalgasi']);
    let yavas = 0;
    for (let i = 0; i < 40; i++) { n.ilerle(0.05); yavas = Math.max(yavas, ...n.dusmanlar.map((d) => d.yavasOrani)); }
    expect(yavas).toBe(0.4);
    const g = kur('tasiyici', [], {}, 'geri_donusum');
    g.can = 500;
    g['oldur']([g.dusmanlar[0]!]);
    expect(g.can).toBeCloseTo(510);
  });
});
