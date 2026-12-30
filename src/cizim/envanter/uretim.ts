import Y from '../../../gorseller/uretim/yerlesim.json';
import { sayiYaz, type Anahtar } from '../../dil';
import type { Materyal } from '../../mantik/ekonomi';
import { YUVALAR, type Esya, type Yuva } from '../../mantik/esya';
import {
  BIRLESTIRME_ADEDI, birlestirmeAdaylari, birlestirmeEngeli, birlestirmeSansi, kristalBedeli, parcaUcreti, SEVIYE_GRUPLARI, seviyeOlasiliklari,
} from '../../mantik/uretim';
import type { PencereDurumu } from '../../pencere/kanallar';
import veri from '../../veri/esyalar.json';
import { Birlesme } from './birlesme';
import { el, makineGorseli, materyalGorseli, nadirlikTasi, resim } from './el';
import type { EsyaOrtak } from './isleme';

type UretimOrtak = EsyaOrtak & { goster(e: Esya): void; esyaGorseli(e: Esya): string; parcaResmi(yuva: Yuva): HTMLElement };
export interface UretimArayuzu {
  /** null: ekran açılırken en uygunu seçilir. */
  nadirlik: number | null;
  grup: number | null;
  /** Makineye konanlar, konma sırasıyla. */
  secilen: string[];
  /** Altınla seçilen parça, null rastgele. */
  parca: Yuva | null;
  menu: 'grup' | 'parca' | null;
  onay: boolean;
  /** Süren birleştirme. Sonuç kaydedilmiştir, ama canlandırma bitene kadar ekran önceki durumu gösterir. */
  oynayan: { d: PencereDurumu; canlandirma: Birlesme | null; acildi: boolean } | null;
  /** Son birleştirmenin sonucu, `esya` yoksa başarısız. */
  sonuc: { esya?: Esya; hedef: number; giden: number } | null;
}
export const yeniUretimArayuzu = (): UretimArayuzu =>
  ({ nadirlik: null, grup: null, secilen: [], parca: null, menu: null, onay: false, oynayan: null, sonuc: null });

const EN_UST = veri.nadirlikler.length - 1;
const SUTUN = 5;
const EN_AZ_GOZ = 25;
const YUVA_YERI = Y.yuvalar.map(([x, y]) => `left:${x! - 362}px;top:${y! - 102}px`);

/** Kırmızı ışıklı makine, başarısızlıkta gösterilir. */
const BASARISIZ_MAKINE = 5;
/** Aynı öge yeniden kullanılır: her çizimde baştan yüklense makine göz kırpardı. */
const makineler = new Map<number, HTMLImageElement>();
function makineResmi(hedef: number): HTMLImageElement {
  let m = makineler.get(hedef);
  if (!m) makineler.set(hedef, (m = Object.assign(resim(makineGorseli(hedef), 'ureaktor'), { decoding: 'sync' as const })));
  return m;
}

const adaylari = (d: PencereDurumu, grup: number, nadirlik: number) => birlestirmeAdaylari(d.canta, grup, nadirlik);
const hepsi = (d: PencereDurumu, nadirlik: number) => SEVIYE_GRUPLARI.flatMap((_, grup) => adaylari(d, grup, nadirlik));

/** Bu grupta birleştirme yapılabiliyor mu? Kristalle tamamlanan da sayılır. */
function tamamlanir(d: PencereDurumu, grup: number, nadirlik: number): boolean {
  const adet = Math.min(BIRLESTIRME_ADEDI, adaylari(d, grup, nadirlik).length);
  const kristal = nadirlik < EN_UST ? kristalBedeli(nadirlik, adet) : null;
  return !!kristal && (Object.entries(kristal) as [Materyal, number][]).every(([ad, n]) => (d.materyal[ad] ?? 0) >= n);
}
/** En yüksek uygun grup, yoksa eşya olan en yüksek grup, o da yoksa geminin seviyesi. */
function grupSec(d: PencereDurumu, nadirlik: number): number {
  const gruplar = SEVIYE_GRUPLARI.map((_, i) => i).reverse();
  return gruplar.find((g) => tamamlanir(d, g, nadirlik)) ?? gruplar.find((g) => adaylari(d, g, nadirlik).length > 0)
    ?? gruplar.find((g) => SEVIYE_GRUPLARI[g]![0] <= d.seviye) ?? 0;
}
/** 9 eşyası tamam olan en düşük nadirlik, yoksa en çok eşyası olan. */
function nadirlikSec(d: PencereDurumu): number {
  const liste = veri.nadirlikler.map((_, i) => i).slice(0, EN_UST);
  const tam = liste.find((n) => SEVIYE_GRUPLARI.some((_, g) => adaylari(d, g, n).length >= BIRLESTIRME_ADEDI));
  return tam ?? liste.reduce((a, b) => (hepsi(d, b).length > hepsi(d, a).length ? b : a));
}

/** Altın sürekli değiştiği için ekran yalnızca seçilen parçanın ücreti yeter ya da yetmez olunca yenilenir. */
export function uretimAltiniYeter(d: PencereDurumu, a: UretimArayuzu): boolean {
  return !a.parca || d.altin >= parcaUcreti(d.canta.filter((e) => a.secilen.includes(e.id)), d.hayatBonusu);
}

export function uretimPaneli(ortak: UretimOrtak, a: UretimArayuzu): HTMLElement {
  const { t, dil, gonder, ciz, yuzde, parcaResmi } = ortak;
  const d = a.oynayan?.d ?? ortak.d;
  const nadirlik = (a.nadirlik ??= nadirlikSec(d));
  const grup = (a.grup ??= grupSec(d, nadirlik));
  const [dusuk, yuksek] = SEVIYE_GRUPLARI[grup]!;
  const enUst = nadirlik === EN_UST;
  const hedef = a.sonuc?.hedef ?? Math.min(EN_UST, nadirlik + 1);
  const mesgul = !!a.oynayan;
  const nadirlikAdi = (i: number) => t(`nadirlik.${veri.nadirlikler[i]!.ad}` as Anahtar);
  const renk = (i: number) => veri.nadirlikler[i]!.renk;
  const renkler = (i: number) => `--r:${renk(i)};--rz:color-mix(in srgb, ${renk(i)} 17%, #050a18)`;

  const adaylar = adaylari(d, grup, nadirlik);
  const kimlik = new Map(adaylar.map((e) => [e.id, e]));
  if (!mesgul) a.secilen = a.secilen.filter((id) => kimlik.has(id));
  const konan = a.oynayan?.canlandirma || a.sonuc ? [] : a.secilen.flatMap((id) => kimlik.get(id) ?? []);
  const degistir = (is: () => void) => () => {
    if (mesgul) return;
    a.sonuc = null;
    a.menu = null;
    a.onay = false;
    is();
    ciz();
  };

  // Nadirlik sekmeleri
  const sekmeler = el('div', { className: 'usekmeler' }, ...veri.nadirlikler.flatMap((_, i) => {
    const adet = hepsi(d, i).length;
    return [
      el('button', { className: `kutu${i === nadirlik ? ' secili' : ''}${adet ? '' : ' yok'}`, stil: renkler(i), onclick: degistir(() => { a.nadirlik = i; a.grup = null; a.secilen = []; }) },
        nadirlikTasi(i, ''), nadirlikAdi(i), el('b', {}, String(adet))),
      i < EN_UST && el('i', { stil: `left:${120 + i * 133.3 + 1}px` }),
    ];
  }));

  // Soldaki eşyalar
  const tikla = (e: Esya) => (enUst ? () => ortak.goster(e) : degistir(() => {
    if (a.secilen.includes(e.id)) a.secilen = a.secilen.filter((x) => x !== e.id);
    else if (a.secilen.length < BIRLESTIRME_ADEDI) a.secilen = [...a.secilen, e.id];
  }));
  const hucreler: HTMLElement[] = adaylar.map((e) => el('button', {
    className: `hucre kutu ekutu${!a.sonuc && a.secilen.includes(e.id) ? ' konmus' : ''}`, stil: ortak.esyaStili(e), title: ortak.esyaAdi(e), onclick: tikla(e),
  }, ...ortak.esyaIci(e)));
  while (hucreler.length < EN_AZ_GOZ || hucreler.length % SUTUN) hucreler.push(el('div', { className: 'hucre kutu ekutu bos' }));
  const grupYazisi = ([x, y]: readonly [number, number]) => (x === y ? t('esya.seviye', { seviye: x }) : t('uretim.grup', { a: x, b: y }));
  const liste = el('div', { className: 'uliste kutu' },
    el('h2', {}, nadirlikTasi(nadirlik, ''), t('uretim.adet', { adet: adaylar.length })),
    el('button', { className: 'dugme kutu usec', disabled: mesgul, onclick: () => { a.menu = a.menu === 'grup' ? null : 'grup'; ciz(); } }, grupYazisi([dusuk, yuksek]), el('i')),
    el('div', { className: 'uizgara nisanli' }, ...hucreler), el('p', {}, t('uretim.gorunmez')));

  // Makine
  const kristal = konan.length > 0 && !enUst ? kristalBedeli(nadirlik, konan.length) : null;
  const [kristalAdi, gereken] = (Object.entries(kristal ?? {}) as [Materyal, number][])[0] ?? [];
  const kristalYeri = kristalAdi ? BIRLESTIRME_ADEDI - konan.length : 0;
  const kristalYeter = !kristalAdi || (d.materyal[kristalAdi] ?? 0) >= gereken!;
  const engel = konan.length === 0 ? 'hata.birlestirilemez' : birlestirmeEngeli(konan, a.parca, d, d.hayatBonusu);
  const fiyat = parcaUcreti(konan.length ? konan : [{ seviye: yuksek, nadirlik }], d.hayatBonusu);
  const tamSayi = (x: number) => x.toLocaleString(dil);
  const altinYeter = d.altin >= fiyat;
  const sans = birlestirmeSansi(nadirlik);
  const olasilik = seviyeOlasiliklari(konan);
  const { enCokYer, yerBasina } = veri.birlestirmeKristali;

  const yuvalar = YUVA_YERI.flatMap((stil, i): HTMLElement[] => {
    const e = konan[i];
    if (e) return [el('button', { className: 'uyuva kutu ekutu', stil: `${stil};${ortak.esyaStili(e)}`, title: ortak.esyaAdi(e), disabled: mesgul, onclick: tikla(e) }, ...ortak.esyaIci(e))];
    return i < konan.length + kristalYeri
      ? [el('div', { className: `uyuva kristal${kristalYeter ? '' : ' yetmez'}`, stil, title: t(`materyal.${kristalAdi!}`) }, resim(materyalGorseli(kristalAdi!)), el('b', {}, `×${yerBasina}`))] : [];
  });
  const sayac = a.oynayan && !a.oynayan.acildi ? t('uretim.birlesiyor') : a.sonuc?.esya ? ortak.esyaAdi(a.sonuc.esya)
    : !kristalYeter ? t('uretim.kristalYok', { yer: kristalYeri, gereken: gereken!, olan: d.materyal[kristalAdi!] ?? 0 })
    : kristalYeri ? t('uretim.kristalli', { adet: konan.length, yer: kristalYeri }) : t('uretim.sayac', { adet: konan.length, hedef: BIRLESTIRME_ADEDI });
  const uyari = engel === 'hata.altinYetmez' && konan.length > 0 ? t('uretim.altinYok', { altin: tamSayi(fiyat - Math.floor(d.altin)) }) : null;
  const enOlasi = olasilik.at(-1);
  const gosterSonuc = a.sonuc && (!a.oynayan || a.oynayan.acildi) ? a.sonuc : null;
  const cikis = (): HTMLElement | false => {
    if (gosterSonuc?.esya) {
      const { esya } = gosterSonuc;
      return el('button', { className: `ucikis cikti${a.oynayan ? ' yeni' : ''}`, stil: renkler(esya.nadirlik), title: ortak.esyaAdi(esya), onclick: () => a.oynayan || ortak.goster(esya) },
        ortak.esyaResmi(esya), el('b', {}, nadirlikAdi(esya.nadirlik).toLocaleUpperCase(dil)), el('span', {}, t('esya.seviye', { seviye: esya.seviye })));
    }
    if (gosterSonuc) return el('div', { className: 'ucikis olmadi' }, nadirlikTasi(hedef, ''), el('b', {}, t('uretim.basarisiz')), el('span', {}, t('uretim.kayboldu', { adet: gosterSonuc.giden })));
    return el('div', { className: 'ucikis', stil: renkler(hedef) }, nadirlikTasi(hedef, ''), el('b', {}, nadirlikAdi(hedef).toLocaleUpperCase(dil)),
      el('span', {}, enUst ? t('uretim.enUst') : olasilik.length === 1 ? t('esya.seviye', { seviye: olasilik[0]!.seviye }) : t('uretim.svVeya', { a: dusuk, b: yuksek })));
  };

  const kartli = konan.filter((e) => e.ekler?.length).length;
  const bagli = konan.filter((e) => e.bagli).length;
  const birlestir = async () => {
    if ((sans < 1 || kartli > 0 || bagli > 0 || a.parca) && !a.onay) {
      a.onay = true;
      return ciz();
    }
    a.onay = false;
    a.menu = null;
    a.oynayan = { d, canlandirma: null, acildi: false };
    const { oynayan } = a;
    ciz();
    const gorseller = [...konan.map(ortak.esyaGorseli), ...Array.from({ length: kristalYeri }, () => materyalGorseli(kristalAdi!))];
    const sonuc = await gonder({ tur: 'birlestir', idler: konan.map((e) => e.id), parca: a.parca });
    if (a.oynayan !== oynayan) return; // Ekran bu arada kapandı
    const bitir = () => {
      if (a.oynayan !== oynayan) return;
      a.oynayan = null;
      a.secilen = [];
      if (sonuc) a.parca = null; // Her birleştirmeden sonra Rastgele
      ciz();
    };
    if (!sonuc) return bitir();
    a.sonuc = { ...(sonuc.esya && { esya: sonuc.esya }), hedef, giden: konan.length - veri.basarisizlikta_iade };
    try {
      oynayan.canlandirma = await Birlesme.kur({
        gorseller, hedef, renk: renk(nadirlik), hedefRengi: renk(hedef), sansli: sans < 1, oldu: !!sonuc.esya, sarsinti: d.ayarlar.sarsinti,
        acil: () => {
          oynayan.acildi = true;
          window.envanter.dugmeSesi(!sonuc.esya ? 'parcala' : sonuc.esya.nadirlik >= 4 ? 'efsanevi' : 'dugum');
          ciz();
        },
        bitti: bitir,
      });
    } catch (hata) {
      console.error('Birleştirme canlandırılamadı:', hata);
      return bitir();
    }
    if (a.oynayan !== oynayan) return;
    ciz();
    oynayan.canlandirma.baslat();
  };

  const canlandirma = a.oynayan?.canlandirma;
  if (canlandirma) canlandirma.tuval.onclick = canlandirma.atla;
  const makine = el('div', { className: 'umakine kutu' },
    makineResmi(gosterSonuc && !gosterSonuc.esya ? BASARISIZ_MAKINE : hedef),
    ...yuvalar, cikis(), canlandirma?.tuval ?? null,
    sans < 1 && !enUst && el('div', { className: 'usans kutu' }, t('uretim.sans'), el('b', {}, yuzde(sans))),
    el('p', { className: `usayac${!kristalYeter ? ' eksi' : ''}` }, sayac),
    !a.oynayan && !gosterSonuc && (uyari || enOlasi) ? el('p', { className: `uoran${uyari ? ' eksi' : ''}` }, uyari ?? t('uretim.ihtimal', { oran: yuzde(Math.round(enOlasi!.oran * 100) / 100), seviye: enOlasi!.seviye })) : null,
    el('div', { className: 'ualt' },
      el('button', { className: 'dugme kutu doldur', disabled: mesgul || enUst || adaylar.length === 0, onclick: degistir(() => { a.secilen = adaylar.slice(0, BIRLESTIRME_ADEDI).map((e) => e.id); }) }, t('uretim.doldur')),
      el('button', { className: 'dugme kutu bos', disabled: mesgul || konan.length === 0, onclick: degistir(() => { a.secilen = []; }) }, t('uretim.bosalt')),
      el('button', { className: 'dugme kutu uparca', disabled: mesgul || enUst, onclick: () => { a.menu = a.menu === 'parca' ? null : 'parca'; ciz(); } },
        ...(a.parca ? [parcaResmi(a.parca), el('span', {}, t(`yuvaKisa.${a.parca}`), el('small', {}, t('uretim.parcaBedeli', { altin: sayiYaz(fiyat, dil) })))] : [t('uretim.rastgele')])),
      el('button', { className: 'dugme ana kutu birlestirDugmesi', disabled: mesgul || engel !== null, title: konan.length < BIRLESTIRME_ADEDI - enCokYer ? t('uretim.kristalEnCok', { yer: enCokYer }) : '', onclick: () => void birlestir() }, t('uretim.birlestir'))));

  const menu = a.menu === 'grup' ? el('div', { className: 'umenu ugrup kutu' }, ...SEVIYE_GRUPLARI.map((g, i) => {
    const adet = adaylari(d, i, nadirlik).length;
    return el('button', { className: `${i === grup ? 'secili' : ''}${adet >= BIRLESTIRME_ADEDI ? ' dolu' : ''}`, onclick: degistir(() => { a.grup = i; if (i !== grup) a.secilen = []; }) }, grupYazisi(g), el('span', {}, String(adet)));
  })) : a.menu === 'parca' && el('div', { className: 'umenu uparcalar kutu' },
    el('h3', {}, t('uretim.parcaBaslik')),
    el('button', { className: `urastgele kutu${a.parca ? '' : ' secili'}`, onclick: degistir(() => { a.parca = null; }) }, t('uretim.rastgeleParca'), el('b', {}, t('uretim.ucretsiz'))),
    el('div', { className: 'ufiyat' }, t('uretim.kendinSec'), resim('materyal/altin.png'), el('b', {}, tamSayi(fiyat))),
    el('div', { className: 'uparcaIzgara' }, ...YUVALAR.map((yuva) => el('button', { className: yuva === a.parca ? 'secili' : '', disabled: !altinYeter, onclick: degistir(() => { a.parca = yuva; }) },
      el('span', { className: 'kutu' }, parcaResmi(yuva)), t(`yuvaKisa.${yuva}`)))),
    el('p', { className: altinYeter ? '' : 'eksi' }, altinYeter ? t('uretim.parcaAciklama') : t('uretim.altinYok', { altin: tamSayi(fiyat - Math.floor(d.altin)) })));

  const kapat = () => { a.onay = false; ciz(); };
  const panel = el('section', { className: 'uretim' }, sekmeler, liste, makine, menu,
    a.onay && engel === null && el('div', { className: 'operde' }, el('div', { className: 'okutu kutu' }, el('h3', {}, t('uretim.onayBaslik')),
      sans < 1 && el('p', {}, t('uretim.onaySans', { oran: yuzde(1 - sans), adet: konan.length })),
      a.parca && el('p', {}, t('uretim.onayParca', { parca: t(`yuvaKisa.${a.parca}`), altin: tamSayi(fiyat) })),
      kartli > 0 && el('p', {}, t('uretim.onayKart', { adet: kartli })),
      bagli > 0 && el('p', {}, t('uretim.onayBagli', { adet: bagli })),
      el('div', { className: 'oalt' }, el('button', { className: 'dugme kutu', onclick: kapat }, t('dugme.vazgec')), el('button', { className: 'dugme ana kutu', onclick: () => void birlestir() }, t('uretim.evet'))))));
  // Açık menü boş yere basınca kapanır
  panel.onclick = (olay) => {
    if (!a.menu || (olay.target as Element).closest('.umenu, .usec, .uparca')) return;
    a.menu = null;
    ciz();
  };
  return panel;
}
