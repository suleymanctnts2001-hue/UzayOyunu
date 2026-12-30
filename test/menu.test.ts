import { describe, expect, it } from 'vitest';
import { GRUPLAR, grupMu, grupOzeti } from '../src/mantik/menu';
import { SEKMELER } from '../src/pencere/kanallar';
import menu from '../src/veri/menu.json';

const { etkinlikler, us } = GRUPLAR;
const HEPSI = ['dunya', 'karaDelik', 'korsan'];

describe('menü çubuğu', () => {
  it('her ekran çubukta ya da bir grupta tam bir kez vardır', () => {
    const acilan = [...menu.sol, ...menu.sag].flatMap((ad) => (grupMu(ad) ? GRUPLAR[ad].satirlar : [ad]));
    expect([...acilan].sort()).toEqual(SEKMELER.filter((s) => s !== 'steam' && s !== 'admin').sort());
    expect(menu.sol).toEqual(['envanter', 'yetenek', 'hayat', 'harita', 'etkinlikler', 'us', 'filo']);
  });
  it('Etkinlikler hakları toplar, simgesi hakkı olan ilk etkinliğindir', () => {
    expect(grupOzeti(etkinlikler, HEPSI, { dunya: 3, karaDelik: 2 })).toEqual({ sayi: 5, nokta: false, ikon: 'dunya', soluk: false });
    expect(grupOzeti(etkinlikler, HEPSI, { dunya: 0, karaDelik: 2 })).toMatchObject({ sayi: 2, ikon: 'karaDelik', soluk: false });
    expect(grupOzeti(etkinlikler, HEPSI, { dunya: 0, karaDelik: 0 })).toEqual({ sayi: 0, nokta: false, ikon: 'dunya', soluk: true });
  });
  it('sunucusuz derlemede yalnızca Korsan Avı kalır ve soluk durmaz', () => {
    expect(grupOzeti(etkinlikler, ['korsan'], { dunya: 3 })).toEqual({ sayi: 0, nokta: false, ikon: 'korsan', soluk: false });
  });
  it('Üs, Üretim’in sayısını gösterir, nokta yalnızca sayı yokken ve Hurdacı yeniyken çıkar', () => {
    const ozet = (uretim: number, hurdaci: number) => { const { sayi, nokta } = grupOzeti(us, us.satirlar, { uretim, hurdaci }); return [sayi, nokta]; };
    expect([ozet(4, 1), ozet(0, 1), ozet(0, 0)]).toEqual([[4, false], [0, true], [0, false]]);
  });
});
