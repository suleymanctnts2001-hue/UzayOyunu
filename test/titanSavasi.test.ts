import { describe, expect, it } from 'vitest';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { yeniDurum } from '../src/mantik/kayit';
import { Oyun, type OyunOlayi } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { DIZI_ADI, pozNoktasi, TITAN_ZAMANI, titanPozu } from '../src/mantik/titanSkilleri';
import veri from '../src/veri/yildizYiyen.json';

const yeniOyun = () => new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
/** Saldırıyı baştan sona oynatır. */
const oynat = (oyun: Oyun, can = 1e9, kalan = can) => {
  let bitti = 0;
  const olaylar: (OyunOlayi & { an: number })[] = [];
  oyun.dunyaBitti = () => bitti++;
  oyun.dunyaBaslat({ can, kalan }, 1);
  const { savas } = oyun.dunya!;
  let an = 0;
  while (oyun.dunya && an < 200) { olaylar.push(...oyun.ilerle(0.05).map((o) => ({ ...o, an }))); an += 0.05; }
  return { savas, olaylar, bitti: () => bitti };
};

describe('Yıldız Yiyen: skiller', () => {
  it('süreler iskelet.json\'dakiyle aynıdır, hasar skil çıktıktan sonra işler', () => {
    expect(DIZI_ADI).toEqual(['NORMAL', 'OZEL', 'RAGE']);
    expect(TITAN_ZAMANI[0]!.son).toBeCloseTo(0.27 + 0.88 + 0.75 + 0.33 + 2 * 0.16);
    expect(TITAN_ZAMANI[2]!.cikis).toBeCloseTo(0.16 + 0.27 + 1);
    expect(TITAN_ZAMANI[2]!.darbeler.at(-1)! - TITAN_ZAMANI[2]!.cikis).toBeCloseTo(1.9);
    for (const z of TITAN_ZAMANI) for (const d of z.darbeler) expect(d).toBeGreaterThan(z.cikis);
  });
  it('bize dönük duruşla başlar ve biter, dönüş yatayda daralarak olur', () => {
    for (const k of [0, 1, 2] as const) {
      const { son } = TITAN_ZAMANI[k]!;
      expect(titanPozu(k, 0).poz).toBeNull();
      expect(titanPozu(k, son).poz).toBeNull();
      expect(titanPozu(k, 0.159).en).toBeCloseTo(0.84, 2);
      expect(titanPozu(k, 0.17).poz).toBe('don');
      expect(titanPozu(k, 0.17).en).toBeCloseTo(0.86, 1);
    }
  });
  it('şok dalgası yumruktan, ışın göğüs yıldızından çıkar', () => {
    expect(titanPozu(0, TITAN_ZAMANI[0]!.cikis).poz).toBe('yumruk');
    expect(titanPozu(1, TITAN_ZAMANI[1]!.cikis).poz).toBe('firlat');
    expect(pozNoktasi(titanPozu(2, TITAN_ZAMANI[2]!.cikis), 'yildiz', 0)).not.toBeNull();
    expect(pozNoktasi(titanPozu(0, 0.05), 'el', 0)).toBeNull();
  });
});

describe('Yıldız Yiyen: saldırı', () => {
  it('90 saniye sürer, sonra normal savaş kaldığı yerden devam eder', () => {
    const oyun = yeniOyun();
    for (let i = 0; i < 100; i++) oyun.ilerle(0.05);
    const { savasNo: _, etkinlik: __, ...once } = oyun.goruntu();
    const { savas, bitti } = oynat(oyun);
    expect(savas.sonuc).toBe('kazandi');
    expect(savas.sure).toBeCloseTo(veri.savas.sure, 0);
    expect(savas.titan!.hasar).toBeGreaterThan(0);
    expect(bitti()).toBe(1);
    const { savasNo: ___, etkinlik, ...sonra } = oyun.goruntu();
    expect(etkinlik).toBeNull();
    expect({ ...sonra, bildirimler: null }).toEqual({ ...once, bildirimler: null });
  });
  it('üç skil baştan açıktır, sırayla ve arada bekleyerek gelir, hasar değdiği anda işler', () => {
    const { olaylar } = oynat(yeniOyun());
    const skiller = olaylar.filter((o) => o.tur === 'titanSkilli');
    expect(skiller.slice(0, 6).map((o) => o.kademe)).toEqual([0, 1, 2, 0, 1, 2]);
    skiller.slice(1).forEach((o, i) => expect(o.an - skiller[i]!.an).toBeGreaterThan(veri.savas.bekleme + TITAN_ZAMANI[skiller[i]!.kademe]!.darbeler[0]!));
    const darbe = olaylar.find((o) => o.tur === 'titanDarbesi')!;
    expect(darbe.an - skiller[0]!.an).toBeCloseTo(TITAN_ZAMANI[0]!.darbeler[0]!, 0.7);
    expect(olaylar.some((o) => o.tur === 'vurus' && o.bossSkilli === 0 && o.an === darbe.an)).toBe(true);
  });
  it('ölen boss aynı canla yeniden gelir, hasar sayılmaya devam eder', () => {
    const { savas, olaylar } = oynat(yeniOyun(), 100, 30);
    const { hasar, kesim } = savas.titan!;
    expect(kesim).toBeGreaterThan(0);
    expect(kesim).toBe(Math.floor((hasar + 70) / 100));
    expect(olaylar.filter((o) => o.tur === 'titanKesildi')).toHaveLength(kesim);
    expect(savas.sonuc).toBe('kazandi');
  });
  it('gemi ölürse saldırı biter, o ana kadarki hasar kalır', () => {
    const oyun = yeniOyun();
    oyun.dunyaBaslat({ can: 1e9, kalan: 1e9 }, 1);
    const { savas } = oyun.dunya!;
    for (let i = 0; i < 200; i++) oyun.ilerle(0.05);
    savas.can = 0.01;
    while (oyun.dunya) oyun.ilerle(0.05);
    expect(savas.sonuc).toBe('yenildi');
    expect(savas.titan!.hasar).toBeGreaterThan(0);
  });
  it('altın, tecrübe, sandık ve istatistik vermez', () => {
    const oyun = yeniOyun();
    const once = structuredClone(oyun.durum);
    oynat(oyun, 100);
    for (const ad of ['altin', 'tecrube', 'sandiklar', 'n', 'yenilenBosslar'] as const) expect(oyun.durum[ad]).toEqual(once[ad]);
    const { sure: _, ...sayac } = oyun.durum.istatistik.toplam;
    const { sure: __, ...ilk } = once.istatistik.toplam;
    expect(sayac).toEqual(ilk);
  });
});
