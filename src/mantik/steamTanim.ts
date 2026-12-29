import type { Anahtar, Cevir } from '../dil';
import veri from '../veri/esyalar.json';
import steam from '../veri/steamEsya.json';
import siniflar from '../veri/siniflar.json';
import { YUVALAR, type Esya, type Yuva } from './esya';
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

const CESITLER = new Map<number, SteamCesidi>();
/** Numaranın çeşidi, bizim çeşitlerimizden değilse null (haklar, belgeler). */
export function cesitBul(no: number): SteamCesidi | null {
  if (CESITLER.size === 0) for (const c of steamCesitleri()) CESITLER.set(steamNo(c)!, c);
  return CESITLER.get(no) ?? null;
}

const yuvaBul = (model: string): Yuva =>
  YUVALAR.find((y) => (veri.parcalar[y] as { model?: string }).model === model) ??
  (Object.values(siniflar).some((s) => s.anaSilah === model) ? 'anaSilah' : 'yanSilah');
/** Çeşidin oyundaki eşyası. Kart basılmamış eşyanın bütün değerleri çeşidinden gelir. */
export const cesittenEsya = (id: string, c: SteamCesidi): Esya => ({
  id, yuva: yuvaBul(c.model), model: c.model, seviye: c.seviye, nadirlik: c.nadirlik, set: c.set, satilabilir: true,
});

/** Bu seviyeyi çekmek için gereken hakkın basamağı: 0 düz hak, sonrakiler oyun süresi belgesi ister. */
export const hakBasamagi = (seviye: number) => steam.cekme.belgeler.filter((b) => seviye >= b.seviye).length;

/** "Boşluk Plazma Topu (Sv 90)" */
export const cesitAdi = (c: SteamCesidi, t: Cevir): string => t('esya.seviyeliAd', {
  ad: t('esya.ad', { seri: t(`seri.${veri.seriler[seviyeSerisi(c.seviye) - 1]}` as Anahtar), parca: t(`parca.${c.model}` as Anahtar) }), seviye: c.seviye,
});

/** Bütün oyun eşyalarında bulunur: geri dönüş fişi tek tarifle hepsini kabul eder. */
const ESYA_ETIKETI = 'kind:gear';

/** Steamworks'e yüklenecek tanım dosyası. */
export function steamTanimlari(appid: number, dlcAppid: number, tr: Cevir, en: Cevir) {
  const items = steamCesitleri().map((c) => {
    const { ad, renk } = veri.nadirlikler[c.nadirlik]!;
    const aciklama = (t: Cevir) => [t(`nadirlik.${ad}` as Anahtar), ...(c.set ? [t('kart.set', { set: t(`set.${c.set}`) })] : [])].join(' · ');
    return {
      itemdefid: steamNo(c)!, type: 'item',
      name: cesitAdi(c, en), name_english: cesitAdi(c, en), name_turkish: cesitAdi(c, tr),
      description: aciklama(en), description_english: aciklama(en), description_turkish: aciklama(tr),
      name_color: renk.slice(1), tradable: steam.pazarAcik, marketable: steam.pazarAcik,
      exchange: steam.ozel.haklar.slice(hakBasamagi(c.seviye)).join(';'),
      tags: [ESYA_ETIKETI, `rarity:${ad}`, `level:${c.seviye}`, `part:${c.model}`, ...(c.set ? [`set:${c.set}`] : [])].join(';'),
    };
  });
  return { appid, items: [...ozelTanimlar(appid, dlcAppid, tr, en), ...items] };
}

/**
 * Haklar ve belgeler. Haftalık sınırı, oyun süresini ve DLC sahipliğini burada Steam denetler:
 * takas malzemesini tükettiği için belge, hakla birlikte paketten geri çıkar.
 */
function ozelTanimlar(appid: number, dlcAppid: number, tr: Cevir, en: Cevir) {
  const { cekme, ozel } = steam;
  const tanim = (itemdefid: number, type: string, ad: Anahtar, ek: object) => ({
    itemdefid, type, name: en(ad), name_english: en(ad), name_turkish: tr(ad), tradable: false, marketable: false, game_only: true, ...ek,
  });
  const uretec = (no: number, verilen: number, adet: number) => tanim(no, 'playtimegenerator', 'steamTanim.hak', {
    bundle: `${verilen}x1`, drop_interval: cekme.dusmeAraligi, use_drop_window: true, drop_window: cekme.gun * 24 * 60, drop_max_per_window: adet,
  });
  return [
    uretec(ozel.hakUreteci, ozel.haklar[0]!, cekme.yuva),
    uretec(ozel.dlcUreteci, ozel.dlcHakki, cekme.dlcYuva),
    ...[...ozel.haklar, ozel.dlcHakki].map((no) => tanim(no, 'item', 'steamTanim.hak', {})),
    tanim(ozel.geriFisi, 'item', 'steamTanim.geriFisi', { exchange: ESYA_ETIKETI }),
    tanim(ozel.dlcBelgesi, 'item', 'steamTanim.dlcBelgesi', { promo: `owns:${dlcAppid}` }),
    tanim(ozel.dlcPaketi, 'bundle', 'steamTanim.hak', { bundle: `${ozel.haklar[0]}x1;${ozel.dlcBelgesi}x1`, exchange: `${ozel.dlcHakki},${ozel.dlcBelgesi}` }),
    ...cekme.belgeler.flatMap(({ saat }, i) => [
      tanim(ozel.sureBelgeleri[i]!, 'item', 'steamTanim.sureBelgesi', { promo: `played:${appid}/${saat * 60}` }),
      tanim(ozel.surePaketleri[i]!, 'bundle', 'steamTanim.hak', { bundle: `${ozel.haklar[i + 1]}x1;${ozel.sureBelgeleri[i]}x1`, exchange: `${ozel.haklar[0]},${ozel.sureBelgeleri[i]}` }),
    ]),
  ];
}
