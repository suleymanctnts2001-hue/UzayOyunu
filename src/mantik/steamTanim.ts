import type { Anahtar, Cevir } from '../dil';
import veri from '../veri/esyalar.json';
import steam from '../veri/steamEsya.json';
import type { Esya } from './esya';
import { SEVIYELER, seviyeSerisi } from './esyaSeviyesi';

export type SteamCesidi = Pick<Esya, 'model' | 'seviye' | 'nadirlik' | 'set'>;

const PARCALAR = [...steam.ortak, ...steam.silahlar];

/** Çeşidin Steam'deki numarası: parça, seviye, nadirlik ve set. Steam'de karşılığı yoksa null. */
export function steamNo({ model, seviye, nadirlik, set }: SteamCesidi): number | null {
  const [p, s, n] = [PARCALAR.indexOf(model), SEVIYELER.indexOf(seviye), steam.nadirlikler.indexOf(nadirlik)];
  const setNo = set === null ? 0 : steam.setler.indexOf(set) + 1;
  if (p < 0 || s < 0 || n < 0 || (set !== null && setNo === 0) || steam.ortak.includes(model) !== setNo > 0) return null;
  return (p + 1) * 10_000 + (s + 1) * 100 + (n + 1) * 10 + setNo;
}

/** Steam'e konabilecek bütün çeşitler. */
export const steamCesitleri = (): SteamCesidi[] =>
  PARCALAR.flatMap((model) => SEVIYELER.flatMap((seviye) => steam.nadirlikler.flatMap((nadirlik) =>
    (steam.ortak.includes(model) ? steam.setler : [null]).map((set) => ({ model, seviye, nadirlik, set: set as Esya['set'] })))));

/** "Boşluk Plazma Topu (Sv 90)" */
export const cesitAdi = (c: SteamCesidi, t: Cevir): string => t('esya.seviyeliAd', {
  ad: t('esya.ad', { seri: t(`seri.${veri.seriler[seviyeSerisi(c.seviye) - 1]}` as Anahtar), parca: t(`parca.${c.model}` as Anahtar) }), seviye: c.seviye,
});

/** Steamworks'e yüklenecek tanım dosyası. */
export function steamTanimlari(appid: number, tr: Cevir, en: Cevir) {
  const items = steamCesitleri().map((c) => {
    const { ad, renk } = veri.nadirlikler[c.nadirlik]!;
    const aciklama = (t: Cevir) => [t(`nadirlik.${ad}` as Anahtar), ...(c.set ? [t('kart.set', { set: t(`set.${c.set}`) })] : [])].join(' · ');
    return {
      itemdefid: steamNo(c)!, type: 'item',
      name: cesitAdi(c, en), name_english: cesitAdi(c, en), name_turkish: cesitAdi(c, tr),
      description: aciklama(en), description_english: aciklama(en), description_turkish: aciklama(tr),
      name_color: renk.slice(1), tradable: steam.pazarAcik, marketable: steam.pazarAcik,
      tags: [`rarity:${ad}`, `level:${c.seviye}`, `part:${c.model}`, ...(c.set ? [`set:${c.set}`] : [])].join(';'),
    };
  });
  return { appid, items };
}
