import { expect, it } from 'vitest';
import { VARSAYILAN_AYARLAR } from '../src/mantik/ayarlar';
import { DLC_SINIFLARI, sahipOlunanlar } from '../src/pencere/dlc';

it('arkadaş denemesinde bütün DLC\'ler açık, öbür sürümlerde kapalı', () => {
  expect(sahipOlunanlar(VARSAYILAN_AYARLAR, true)).toEqual({ ozelDepo: true, siniflar: DLC_SINIFLARI, pazar: true, korsan: true });
  expect(DLC_SINIFLARI).toHaveLength(4);
  expect(sahipOlunanlar(VARSAYILAN_AYARLAR)).toEqual({ ozelDepo: false, siniflar: [], pazar: false, korsan: false });
  expect(sahipOlunanlar({ ...VARSAYILAN_AYARLAR, pazarDeneme: true }).pazar).toBe(true);
});
