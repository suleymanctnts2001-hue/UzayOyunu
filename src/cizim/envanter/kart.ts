import { sayiYaz, type Anahtar } from '../../dil';
import { esyaGucu, esyaOzellikleri, takilabilir, type Esya, type EsyaOzelligi } from '../../mantik/esya';
import { SINIFLAR } from '../../mantik/kayit';
import { cekilebilir } from '../../mantik/steamCekme';
import { ekYuvaSayisi } from '../../mantik/uretim';
import veri from '../../veri/esyalar.json';
import siniflar from '../../veri/siniflar.json';
import { kartAdi } from '../../mantik/ekonomi';
import { el, materyalGorseli, nadirlikTasi, resim, type Cocuk } from './el';
import { ekYaz, type EsyaOrtak } from './isleme';
import { setListesi } from './setler';

export interface KartBilgisi {
  esya: Esya;
  takili: boolean;
  /** Kartın kendi düğmeleri yerine, örneğin Hurdacı'da satın alma. */
  dugmeler?: Cocuk[];
}
export interface KartEylemleri {
  sadeAd(e: Esya): string;
  ozellikYaz(ad: EsyaOzelligi, x: number): string;
  /** Oynanan gemi bu eşyayı şu an takabilir mi? */
  takabilir(e: Esya): boolean;
  tak(e: Esya): void;
  cikar(e: Esya): void;
  isle(e: Esya): void;
  steam(e: Esya): void;
  parcala(e: Esya): void;
}

/** Takılı eşyada olup yenisinde olmayan özellikler de farkıyla görünsün. */
const sifirla = (o: object | null) => Object.fromEntries(Object.keys(o ?? {}).map((ad) => [ad, 0]));

/** Silahı takabilen sınıf, ortak parçada null. */
export const silahSinifi = (e: Esya) => (e.yuva.endsWith('Silah') ? (SINIFLAR.find((s) => takilabilir(e, siniflar[s])) ?? null) : null);

/** Seçili eşyanın ayrıntısı (`dokuman/ARAYUZ.md` 4). */
export function esyaKarti(o: EsyaOrtak, { esya: e, takili, dugmeler: ozelDugmeler }: KartBilgisi, y: KartEylemleri): HTMLElement {
  const { d, t, dil, gonder, renk } = o;
  const uygun = takilabilir(e, siniflar[d.sinif]);
  const erken = e.seviye > d.seviye;
  const oteki = takili ? undefined : d.kusanilan[e.yuva];
  const fark = takili || e.zincir || !uygun ? 0 : esyaGucu(e) - (oteki ? esyaGucu(oteki) : 0);
  const nadirlik = (x: Esya) => t(`nadirlik.${veri.nadirlikler[x.nadirlik]!.ad}` as Anahtar);

  const yeni = esyaOzellikleri(e);
  const eski = takili || !uygun ? null : oteki ? esyaOzellikleri(oteki) : {};
  const ozellikler = (Object.entries({ ...sifirla(eski), ...yeni }) as [EsyaOzelligi, number][]).sort(([a], [b]) => Number(b in yeni) - Number(a in yeni));
  const satirlar = ozellikler.map(([ad, x]) => {
    const f = eski && oteki ? x - (eski[ad] ?? 0) : 0;
    return el('div', { className: 'kdeger' }, el('span', {}, t(`ozellik.${ad}`)), el('b', {}, ad in yeni ? `+${y.ozellikYaz(ad, x)}` : '—'),
      Math.abs(f) > 1e-9 && el('i', { className: f > 0 ? 'arti' : 'eksi' }, `(${f > 0 ? '+' : '−'}${y.ozellikYaz(ad, Math.abs(f))})`));
  });
  const ekYuva = ekYuvaSayisi(e);
  const ekler = Array.from({ length: ekYuva }, (_, i) => {
    const ek = e.ekler?.[i];
    return el('span', { className: ek ? 'dolu' : '' }, ek ? ekYaz(o, ek) : t('kart.ekBos'));
  });
  // Az özellikli eşyada yanda takılı olan görünür. Çoksa bütün genişlik özelliklere kalır.
  const cok = satirlar.length > 2 || !!e.ekler?.length || ekYuva > 4;

  const sinif = silahSinifi(e);
  const serit = el('div', { className: `kserit kutu${uygun ? '' : ' olmaz'}${sinif ? ' silah' : ''}` },
    sinif && resim(`sembol/sinif_${sinif}.png`), sinif ? t('kart.silahi', { sinif: t(`sinif.${sinif}`).toLocaleUpperCase(dil) }) : t('kart.tumGemiler'));

  const dugme = (yazi: string, ek: object, ...ic: Cocuk[]) => el('button', { ...ek, className: `dugme kutu ${'className' in ek ? String(ek.className) : ''}` }, ...ic, yazi);
  const steamDugmesi = (ek: string) => dugme(t('sekme.steam'), { className: ek, disabled: !e.zincir && !cekilebilir(e), title: e.kilitli ? t('hata.kilitli') : e.ekler?.length ? t('hata.cekilemez') : '', onclick: () => y.steam(e) }, resim('sembol/steam_damga.png'));
  const dugmeler = ozelDugmeler ?? (e.zincir
    ? [el('p', {}, t(e.zincir.no ? 'kart.steamde' : 'kart.belirsiz')), steamDugmesi('ana')]
    : [
      takili ? dugme(t('dugme.cikar'), { className: 'buyuk', onclick: () => y.cikar(e) })
        : dugme(erken && uygun ? t('kart.seviyede', { seviye: e.seviye }) : t('dugme.tak'), { className: `ana buyuk${erken && uygun ? ' erken' : ''}`, disabled: !y.takabilir(e), onclick: () => y.tak(e) }),
      ekYuva > 0 && dugme(t(e.bekleyenEk ? 'isleme.secimBekliyor' : 'dugme.kartBas'), { onclick: () => y.isle(e) }, resim(materyalGorseli(kartAdi(e.nadirlik)))),
      dugme(t(e.kilitli ? 'dugme.kilitAc' : 'dugme.kilitle'), { onclick: () => void gonder({ tur: 'kilitle', id: e.id, acik: !e.kilitli }) }, resim('menu/kilit.png')),
      !takili && d.ozelDepo.acik && dugme(t('ozelDepo.koy'), { disabled: !d.ozelDepo.esyalar.includes(null), onclick: () => void gonder({ tur: 'depoyaKoy', id: e.id }) }, resim('menu/depo.png')),
      !takili && e.nadirlik >= veri.satisEnAzNadirlik && steamDugmesi(''),
      !takili && dugme(t('dugme.parcala'), { className: 'uyari', disabled: !!e.kilitli, title: e.kilitli ? t('hata.kilitli') : '', onclick: () => y.parcala(e) }),
    ]);

  return el('div', { className: `ekart kutu${cok ? ' cok' : ''}`, stil: `--c:${renk(e)};--r:${renk(e)}` },
    el('div', { className: `kresim kutu ekutu${erken ? ' yuksek' : ''}`, stil: o.esyaStili(e) }, o.esyaResmi(e)),
    el('h3', {}, y.sadeAd(e)),
    el('p', { className: 'knadirlik' }, nadirlikTasi(e.nadirlik), el('b', {}, nadirlik(e).toLocaleUpperCase(dil)), '  ·  ', el('span', { className: erken ? 'eksi' : '' }, t('esya.seviye', { seviye: e.seviye })),
      e.set && el('span', { className: 'setli' }, '  ·  ', t('kart.set', { set: t(`set.${e.set}`) }), setListesi(o, e.set))),
    serit,
    e.bagli === true && el('p', { className: 'kbagli' }, resim('yildiz_yiyen/amblem.png'), t('kart.bagli')),
    el('div', { className: 'kguc', title: t('ipucu.esyaGucu') }, el('b', {}, t('kart.guc', { guc: sayiYaz(esyaGucu(e), dil) })),
      takili ? el('span', {}, t('kart.takiliBu')) : fark !== 0 && el('span', { className: fark > 0 ? 'arti' : 'eksi' }, t(fark > 0 ? 'kart.guclu' : 'kart.zayif', { fark: sayiYaz(Math.abs(fark), dil) }))),
    el('div', { className: 'kdegerler' }, ...satirlar, !cok && ekYuva > 0 && el('div', { className: 'kdeger' }, el('span', {}, t('kart.ekOzellik')), el('div', { className: 'kekler' }, ...ekler))),
    cok && ekYuva > 0 && el('div', { className: 'kekler' }, ...ekler),
    !cok && !!oteki && el('div', { className: 'ktakili' }, el('small', {}, t('kart.takiliSu')),
      el('div', { className: 'kutu ekutu', stil: o.esyaStili(oteki) }, ...o.esyaIci(oteki)),
      el('div', {}, el('b', { stil: `color:${renk(oteki)}` }, y.sadeAd(oteki)), el('span', {}, `${nadirlik(oteki)} · ${t('esya.seviye', { seviye: oteki.seviye })}`),
        el('span', {}, (Object.entries(esyaOzellikleri(oteki)) as [EsyaOzelligi, number][]).slice(0, 1).map(([ad, x]) => `${t(`ozellik.${ad}`)} +${y.ozellikYaz(ad, x)}`).join('')))),
    el('div', { className: 'kdugmeler' }, ...dugmeler));
}
