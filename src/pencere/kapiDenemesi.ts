// #gelistirici
import { karaDelikKur } from '../../sunucu/karaDelik.mjs';
import type { KapiGunu } from '../mantik/admin';
import type { KapiDurumu } from '../mantik/karaDelik';
import veri from '../veri/karaDelik.json';
import type { KapiKaynagi } from './karaDelikServisi';

const SAAT = 3_600_000;
/** 5 Ocak 1970 pazartesi 09.00, Türkiye saati. Örnek haftalar buradan sayılır. */
const ILK_PAZARTESI = 102 * SAAT;
const ORNEKLER = [{ id: 'a', ad: 'GeceAvcısı', sinif: 'hayalet', dalga: 52 }, { id: 'b', ad: 'DemirKanat', sinif: 'bombaci', dalga: 44 }] as const;

/** Admin panelinin örneği: gerçek sunucunun kuralları bellekte işler. `filosuz`: DLC de yok, `kopuk`: bağlantı yok. */
export function kapiDenemesi(gun: KapiGunu, reset: () => number): KapiKaynagi {
  // Her açılışta sıradaki haftanın kuralı görülsün
  hafta++;
  const bas = ILK_PAZARTESI + (2900 + hafta) * 168 * SAAT + 9 * SAAT;
  const ilk = performance.now();
  const simdi = () => bas + performance.now() - ilk;
  const depo = { karaDelik: {
    hafta: 2900 + hafta, enler: { ben: { reset: reset(), dalga: 37, haftalar: [[2900 + hafta, 37], [2899 + hafta, 33], [2896 + hafta, 24]] } },
    oyuncular: { ...Object.fromEntries(ORNEKLER.map((o) => [o.id, { dalga: o.dalga }])), ben: { gun: 0, kullanilan: 1, girisSayisi: 1, dalga: 37, rekorlar: [10, 20, 30], giris: null } },
  } };
  const sunucu = karaDelikKur(veri, depo, {
    degisti: () => {}, kendisi: () => ({}), reset, dlc: () => gun === 'filolu',
    filoDaslari: () => (gun === 'filolu' ? [...ORNEKLER, { id: 'ben', ad: '', sinif: 'avci' }] : null),
  }, simdi);
  return {
    hazir: () => true,
    istek: async (yol, icerik): Promise<KapiDurumu | number> => (gun === 'kopuk' ? 0 : sunucu[yol]({ id: 'ben', ...icerik })),
  };
}
let hafta = 0;
// #son
