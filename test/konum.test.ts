import { describe, expect, it } from 'vitest';
import { ayarCoz, VARSAYILAN_AYARLAR } from '../src/mantik/ayarlar';
import { hazirKonum, seritYeri, bitisikYer, kistir, konumCoz, sigdir, varsayilanKonum, yapistir, yenidenBoyutla } from '../src/mantik/konum';

const alan = { x: 0, y: 0, width: 1920, height: 1040 }; // 1080p, altta 40 px görev çubuğu
const boyut = { width: 720, height: 160 };

describe('şerit konumu', () => {
  it('ilk açılışta sağ altta, görev çubuğunun üstündedir', () => {
    expect(varsayilanKonum(alan, boyut, 8)).toEqual({ x: 1192, y: 880 });
  });
  it('ekran dışına çıkmaz', () => {
    expect(kistir({ x: -500, y: 5000 }, alan, boyut)).toEqual({ x: 0, y: 880 });
  });
  it('soldaki ikinci monitörde eksi koordinatla çalışır', () => {
    const sol = { x: -1280, y: 0, width: 1280, height: 680 };
    expect(kistir({ x: -2000, y: 100 }, sol, boyut)).toEqual({ x: -1280, y: 100 });
    expect(varsayilanKonum(sol, boyut, 8)).toEqual({ x: -728, y: 520 });
  });
  it('yalnızca görev çubuğuna yakınken yapışır', () => {
    expect(yapistir({ x: 300, y: 860 }, alan, boyut, 24)).toEqual({ x: 300, y: 880 });
    expect(yapistir({ x: 300, y: 1000 }, alan, boyut, 24)).toEqual({ x: 300, y: 880 });
    expect(yapistir({ x: 300, y: 500 }, alan, boyut, 24)).toEqual({ x: 300, y: 500 });
  });
  it('ekran şeritten darsa sol üst köşe görünür kalır', () => {
    expect(kistir({ x: 50, y: 50 }, { x: 0, y: 0, width: 600, height: 100 }, boyut)).toEqual({ x: 0, y: 0 });
  });
  it('ekrandan geniş şerit oranını koruyarak küçülür', () => {
    expect(sigdir({ width: 1180, height: 220 }, alan)).toEqual({ width: 1180, height: 220 });
    expect(sigdir({ width: 1180, height: 220 }, { ...alan, width: 590 })).toEqual({ width: 590, height: 110 });
  });
  it('boyut değişip geri dönünce aynı yerde kalır', () => {
    for (const x of [0, 8, 600, 1192, 1200]) {
      const buyuk = { width: 1080, height: 240 };
      const ara = { ...yenidenBoyutla({ x, y: 880, ...boyut }, alan, buyuk), ...buyuk };
      expect(ara.y).toBe(800);
      expect(Math.abs(yenidenBoyutla(ara, alan, boyut).x - x)).toBeLessThanOrEqual(1);
    }
  });
  it('bozuk kaydı reddeder', () => {
    for (const ham of [null, 3, {}, { x: '1', y: 2 }, { x: 1, y: null }]) expect(konumCoz(ham)).toBeNull();
    expect(konumCoz({ x: -5, y: 7 })).toEqual({ x: -5, y: 7 });
  });
});

describe('ana pencerenin yeri', () => {
  const ekran = { x: 0, y: 0, width: 1920, height: 1040 };
  const boyut = { width: 1180, height: 664 };
  it('şeridin üstüne boşluksuz oturur ve ekrandan taşmaz', () => {
    const y = bitisikYer({ x: 1192, y: 846, width: 720, height: 194 }, ekran, boyut);
    expect(y).toEqual({ x: 740, y: 182, ...boyut });
    expect(y.y + y.height).toBe(846);
  });
  it('şerit tepedeyse altına açılır', () => {
    expect(bitisikYer({ x: 100, y: 0, width: 720, height: 194 }, ekran, boyut)).toMatchObject({ x: 0, y: 194 });
  });
  it('küçük ekranda oranını koruyarak küçülür', () => {
    const y = bitisikYer({ x: 600, y: 526, width: 720, height: 194 }, { ...ekran, width: 1366, height: 720 }, boyut);
    expect(y.y + y.height).toBe(526);
    expect(y.width / y.height).toBeCloseTo(1180 / 664, 1);
  });
});

describe('ayarlar', () => {
  it('hazır şerit yerleri görev çubuğunun üstündedir', () => {
    expect((['sol', 'orta', 'sag'] as const).map((y) => hazirKonum(y, alan, boyut, 8))).toEqual([{ x: 8, y: 880 }, { x: 600, y: 880 }, { x: 1192, y: 880 }]);
    expect([{ x: 8, y: 880 }, { x: 601, y: 879 }, { x: 1192, y: 880 }, { x: 300, y: 880 }, { x: 8, y: 20 }].map((k) => seritYeri(k, alan, boyut, 8))).toEqual(['sol', 'orta', 'sag', null, null]);
  });
  it('bozuk değer yerine eskisi kalır', () => {
    for (const ham of [null, 3, { dil: 'xx', kareHizi: 1e9 }]) expect(ayarCoz(ham)).toEqual(VARSAYILAN_AYARLAR);
    expect(ayarCoz({ kareHizi: 60, seritBoyutu: 1.25, pencereBoyutu: 9 }, { ...VARSAYILAN_AYARLAR, dil: 'en', ozelDepoDeneme: true }))
      .toEqual({ ...VARSAYILAN_AYARLAR, dil: 'en', kareHizi: 60, seritBoyutu: 1.25, ozelDepoDeneme: true });
  });
});
