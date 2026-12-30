import { sayiYaz, type Anahtar } from '../../dil';
import { kartMi, type Materyal } from '../../mantik/ekonomi';
import { cantadakiler, type Esya } from '../../mantik/esya';
import { ESYA_ADEDI, esyaFiyati, HURDA_URUNLERI, kalanStok, SATILABILIR, satisHakki, satisTutari, satisVergisi, tezgahBitti, urunFiyati, yuvaAdedi, type Alim, type HurdaUrunu } from '../../mantik/hurdaci';
import esyaVerisi from '../../veri/esyalar.json';
import veri from '../../veri/hurdaci.json';
import { kalanYaz } from '../../dil';
import { basiliTut, el, materyalGorseli, resim, type Cocuk } from './el';
import type { EsyaOrtak } from './isleme';

export const SOZLER = ['selam', 'firsat', 'aldi', 'satti', 'bitti', 'yetmedi'] as const;
export interface HurdaciArayuzu {
  /** null: ekran yeni açıldı, sözü duruma göre seçilir. */
  soz: (typeof SOZLER)[number] | null;
  /** Kartı açık olan eşyanın sırası. */
  esya: number | null;
  /** Epik ve Efsanevi için ikinci basış bekleniyor. */
  onay: boolean;
  /** Satış yuvasına konan. `ad` null: materyal listesi açık. */
  satis: { yuva: number; ad: Materyal | null; adet: number; onay?: boolean } | null;
}
export const yeniHurdaciArayuzu = (): HurdaciArayuzu => ({ soz: null, esya: null, onay: false, satis: null });

interface Yardimcilar {
  bildir(metin: string, kotu?: boolean): void;
  /** Eşyanın özellikleri ve takılıyla karşılaştırması, altında verilen düğmelerle. */
  kart(e: Esya, dugmeler: Cocuk[]): HTMLElement;
  steamSayfasi(): void;
}
/** Epik ve üstü alınırken bir kez daha sorulur. */
const ONAYLI = 3;
const KATMANLAR = ['dukkan', 'adam', 'tezgah'] as const;

/** Hurdacı Marketi (`dokuman/TASARIM.md` 23). */
export function hurdaciPaneli(o: EsyaOrtak & Yardimcilar, a: HurdaciArayuzu): HTMLElement {
  const { d, t, dil, ciz } = o;
  const h = d.hurdaci;
  if (!h) return el('div', { className: 'hurdaci' }, el('p', { className: 'hzbekle' }, t('hurdaci.baglanti')));
  const { tezgah } = h;
  const kese = Math.floor(d.altin);
  a.soz ??= tezgahBitti(tezgah) ? 'bitti' : new Date().getMinutes() % 2 ? 'selam' : 'firsat';
  const say = (x: number) => (x < 1e7 ? x.toLocaleString(dil) : sayiYaz(x, dil));
  const altin = (x: number) => el('span', { className: 'hzaltin' }, resim('materyal/altin.png'), el('b', {}, say(x)));
  const fiyat = (x: number, basinca: () => void) => el('button', { className: `hzal kutu${kese < x ? ' az' : ''}`, onclick: (olay) => {
    olay.stopPropagation();
    if (olay.detail > 1) return; // Çift tıklama iki kez almasın
    if (kese >= x) return basinca();
    a.soz = 'yetmedi';
    o.bildir(t('hata.altinYetmez'), true);
    ciz();
  } }, altin(x));
  const al = async (alim: Alim, ad: string) => {
    const oldu = await o.gonder({ tur: 'hurdaciAl', al: alim });
    if (!oldu) return ciz();
    Object.assign(a, { esya: null, onay: false, soz: 'aldi' });
    o.bildir(t('hurdaci.alindiBildirim', { ad }));
    ciz();
  };
  const sat = async (ad: Materyal, adet: number) => {
    const sonuc = await o.gonder({ tur: 'hurdaciSat', sat: { hafta: tezgah.hafta, sira: h.satilan.length, ad, adet } });
    if (!sonuc) return ciz();
    Object.assign(a, { satis: null, soz: 'satti' });
    o.bildir(t('hurdaci.satildiBildirim', { ad: `${adet} ${t(`materyal.${ad}`)}`, altin: (sonuc.altin ?? 0).toLocaleString(dil) }));
    ciz();
  };
  const indirim = () => el('em', { className: 'hzfirsat' }, t('hurdaci.indirim', { oran: o.yuzde(veri.firsat) }));

  const faz = (performance.now() / 1000).toFixed(2); // Yeniden çizimde nefes baştan başlamasın
  const adam = el('section', { className: 'hzadam kutu', stil: `--faz:-${faz}s` },
    el('div', { className: 'hzsahne' }, ...KATMANLAR.flatMap((k) => [resim(`hurdaci/${k}.png`, k), ...(k === 'dukkan' ? [el('i', { className: 'hzlamba' })] : [])]), el('i', { className: 'hzlamba on' })),
    el('div', { className: 'hzsoz' }, el('b', {}, t('hurdaci.ad')), el('p', {}, t(`hurdaci.soz.${a.soz}`))));

  const kartAc = (i: number) => { Object.assign(a, { esya: i, onay: false }); ciz(); };
  const esyaKutusu = ({ esya: e, alindi }: (typeof tezgah.esyalar)[number], i: number) => {
    const kart = el('div', { className: `hzesya kutu${alindi ? ' bitti' : ''}${tezgah.firsat === i ? ' firsat' : ''}`, stil: `--r:${o.renk(e)}`, title: o.esyaAdi(e), onclick: () => { if (!alindi) kartAc(i); } },
      el('div', { className: 'hzresim kutu ekutu', stil: o.esyaStili(e) }, ...o.esyaIci(e)),
      el('div', { className: 'hzad' }, el('b', {}, e.yuva.endsWith('Silah') ? o.sadeAd(e) : t(`yuva.${e.yuva}`)), el('span', { stil: `color:${o.renk(e)}` }, t(`nadirlik.${esyaVerisi.nadirlikler[e.nadirlik]!.ad}` as Anahtar)), tezgah.firsat === i && indirim()),
      alindi ? el('div', { className: 'hzyok kutu alindi' }, `${t('hurdaci.alindi')} ✓`) : fiyat(esyaFiyati(tezgah, i), () => kartAc(i)));
    return kart;
  };
  const materyalAdi = (u: HurdaUrunu) => (u === 'yasamOzu' ? t('hayat.oz') : t(`materyal.${u === 'kart' ? tezgah.kart : u}`));
  const gorsel = (u: HurdaUrunu) => (u === 'yasamOzu' ? 'materyal/yasam_ozu.png' : materyalGorseli(u === 'kart' ? tezgah.kart : u));
  const urunKutusu = (u: HurdaUrunu, i: number) => {
    const kalan = kalanStok(tezgah, u);
    const firsat = tezgah.firsat === ESYA_ADEDI + i;
    return el('div', { className: `hzurun kutu${kalan ? '' : ' bitti'}${firsat ? ' firsat' : ''}` }, resim(gorsel(u)),
      el('div', { className: 'hzad' }, el('b', { title: materyalAdi(u) }, u === 'kart' ? t('hurdaci.kart') : materyalAdi(u)), el('span', {}, `×${veri.materyal[u].adet}`, firsat && indirim()),
        el('small', {}, kalan ? t('hurdaci.kaldi', { kalan, stok: veri.materyal[u].stok }) : t('hurdaci.tukendi'))),
      kalan ? fiyat(urunFiyati(tezgah, u), () => void al({ hafta: tezgah.hafta, urun: u, kalan }, `${veri.materyal[u].adet} ${materyalAdi(u)}`)) : el('div', { className: 'hzyok kutu' }, t('hurdaci.haftaya')));
  };

  // Satılanlar soldan dizilir, bu yüzden hangi boş yuvaya basılırsa basılsın ilki dolar
  const hak = satisHakki(h.pazar);
  const { satis } = a;
  const elde = (ad: Materyal) => d.materyal[ad] ?? 0;
  if (satis && (satis.yuva < h.satilan.length || (satis.ad && elde(satis.ad) < 1))) a.satis = null;
  else if (satis?.ad) satis.adet = Math.min(satis.adet, elde(satis.ad), yuvaAdedi(satis.ad));
  const yuva = (_: unknown, i: number): HTMLElement => {
    const satildi = h.satilan[i];
    if (satildi) return el('div', { className: 'hzyuva kutu satildi' }, resim(materyalGorseli(satildi.ad)), el('b', {}, `×${satildi.adet}`), el('span', {}, `${t('hurdaci.satildi')} ✓`));
    if (i >= hak) return el('button', { className: 'hzyuva kutu kilitli', title: t('hurdaci.dlc.aciklama', { hak: veri.satis.dlcHak }), onclick: () => o.steamSayfasi() }, resim('menu/kilit.png'), el('b', {}, 'DLC'));
    const secili = a.satis?.yuva === i;
    const konan = secili ? a.satis!.ad : null;
    return el('button', { className: `hzyuva kutu${secili ? ' secili' : ''}`, title: t('hurdaci.yuva'), onclick: () => { a.satis = secili && !konan ? null : { yuva: h.satilan.length, ad: null, adet: 0 }; ciz(); } },
      ...(konan ? [resim(materyalGorseli(konan)), el('b', {}, `×${a.satis!.adet}`)] : [el('i', {}, '+')]));
  };
  const liste = () => {
    const eldekiler = SATILABILIR.filter((ad) => elde(ad) > 0);
    return el('div', { className: 'hzliste kutu' }, ...(eldekiler.length === 0 ? [el('p', {}, t('hurdaci.materyalYok'))] : eldekiler.map((ad) =>
      el('button', { className: 'hzyuva kutu', title: t(`materyal.${ad}`), onclick: () => { a.satis!.ad = ad; a.satis!.adet = Math.min(elde(ad), yuvaAdedi(ad)); ciz(); } }, resim(materyalGorseli(ad)), el('b', {}, sayiYaz(elde(ad), dil))))));
  };
  const ozet = (): Cocuk[] => {
    const s = a.satis;
    if (!s?.ad) return [el('p', {}, t(h.satilan.length >= hak ? 'hurdaci.hakBitti' : 'hurdaci.yuvaSec'))];
    const { ad } = s;
    const { tutar, vergi, alacak } = satisTutari(ad, s.adet, h.satisSv, h.pazar);
    const satDugmesi = (yazi: Anahtar, basinca: () => void) => el('button', { className: 'hzal kutu', onclick: (olay) => { if (olay.detail < 2) basinca(); } }, t(yazi));
    if (s.onay) {
      return [
        el('p', { className: 'sor' }, t('hurdaci.satOnay', { ad: t(`materyal.${ad}`), altin: alacak.toLocaleString(dil) })),
        el('div', { className: 'hzikili' }, el('button', { className: 'dugme kutu', onclick: () => { s.onay = false; ciz(); } }, t('dugme.vazgec')), satDugmesi('hurdaci.satEvet', () => void sat(ad, s.adet))),
      ];
    }
    const enCok = Math.min(elde(ad), yuvaAdedi(ad));
    const adet = (fark: number, yazi: string) => el('button', { className: 'hzadet kutu', disabled: fark < 0 ? s.adet <= 1 : s.adet >= enCok, ...basiliTut(async () => {
      const yeni = Math.max(1, Math.min(enCok, a.satis!.adet + fark));
      if (yeni === a.satis!.adet) return false;
      a.satis!.adet = yeni;
      ciz();
      return true;
    }) }, yazi);
    return [
      el('div', {}, el('span', { className: 'hzkac' }, ...(yuvaAdedi(ad) > 1 ? [adet(-1, '−'), el('b', {}, String(s.adet)), adet(1, '+')] : [el('b', {}, '1')]), el('em', { title: t(`materyal.${ad}`) }, t(`materyal.${ad}`))), altin(tutar)),
      el('div', {}, el('span', {}, t('hurdaci.vergi', { oran: o.yuzde(satisVergisi(h.pazar)) })), el('b', { className: 'eksi' }, vergi > 0 ? `−${say(vergi)}` : '0')),
      el('div', { className: 'hzalacak' }, el('span', {}, t('hurdaci.alacak')), altin(alacak)),
      satDugmesi('hurdaci.sat', () => { if (!kartMi(ad)) return void sat(ad, s.adet); s.onay = true; ciz(); }),
    ];
  };

  const acik = a.esya === null ? null : tezgah.esyalar[a.esya]!;
  const kapat = () => { Object.assign(a, { esya: null, onay: false }); ciz(); };
  const kartPenceresi = () => {
    const { esya: e } = acik!;
    const tutar = esyaFiyati(tezgah, a.esya!);
    const dolu = cantadakiler(d.canta).length >= d.cantaYeri;
    const satinAl = () => {
      if (e.nadirlik >= ONAYLI && !a.onay) { a.onay = true; return ciz(); }
      void al({ hafta: tezgah.hafta, esya: a.esya! }, o.sadeAd(e));
    };
    const perde = el('div', { className: 'hzperde' }, o.kart(e, [
      el('p', { className: `hznot${a.onay ? ' sor' : ''}` }, a.onay ? t('hurdaci.onay', { altin: tutar.toLocaleString(dil) }) : t('hurdaci.satilamaz')),
      el('button', { className: 'dugme kutu', onclick: kapat }, t('dugme.vazgec')),
      dolu ? el('button', { className: 'dugme kutu', disabled: true }, t('hata.cantadaYerAc'))
        : a.onay ? el('button', { className: 'hzal kutu', onclick: satinAl }, t('hurdaci.satinAl')) : fiyat(tutar, satinAl)]));
    perde.onclick = (olay) => { if (olay.target === perde) kapat(); };
    return perde;
  };

  return el('div', { className: 'hurdaci' },
    el('div', { className: 'hzkese kutu' }, resim('materyal/altin.png'), el('span', { className: 'kese' }, kese.toLocaleString(dil))),
    adam,
    el('section', { className: 'hzesyalar kutu' }, el('h3', {}, t('hurdaci.esyalar'), h.kalanDk === null ? el('small', {}, t('hurdaci.baglantiYok')) : el('small', {}, t('hurdaci.yenilenme'), ' ', el('b', {}, kalanYaz(h.kalanDk * 60_000, t)))), el('div', {}, ...tezgah.esyalar.map(esyaKutusu))),
    el('section', { className: 'hzurunler kutu' }, el('h3', {}, t('hurdaci.materyaller'), el('small', {}, t('hurdaci.stok'))), el('div', {}, ...HURDA_URUNLERI.map(urunKutusu))),
    el('section', { className: 'hzsatis kutu' },
      el('h3', {}, t('hurdaci.satBaslik'), el('small', { className: 'yan' }, t('hurdaci.yalnizMateryal')), el('small', {}, t('hurdaci.bugun'), ' ', el('b', {}, `${h.satilan.length} / ${hak}`), ' ', h.satisDk === null ? t('hurdaci.bugunSatis') : t('hurdaci.bugunSonu', { sure: kalanYaz(h.satisDk * 60_000, t) }))),
      el('div', { className: 'hzyuvalar' }, ...Array.from({ length: veri.satis.dlcHak }, yuva)),
      a.satis && !a.satis.ad ? liste() : null,
      el('p', { className: 'hzdlc' }, ...(h.pazar ? [] : [resim('menu/kilit.png')]), el('b', {}, t('hurdaci.dlc')), ` ${t('hurdaci.dlc.kisa', { hak: veri.satis.dlcHak, vergi: o.yuzde(veri.satis.vergi), dlcVergi: o.yuzde(veri.satis.dlcVergi) })}`),
      el('div', { className: 'hzozet kutu' }, ...ozet())),
    acik && !acik.alindi && kartPenceresi());
}
/** Kesedeki altın bu fiyatları geçince ya da altına inince ekran yenilenir. */
export const hurdaciYeterler = (d: EsyaOrtak['d']): boolean[] => (d.hurdaci
  ? [...d.hurdaci.tezgah.esyalar.map((_, i) => esyaFiyati(d.hurdaci!.tezgah, i)), ...HURDA_URUNLERI.map((u) => urunFiyati(d.hurdaci!.tezgah, u))].map((x) => d.altin >= x) : []);
