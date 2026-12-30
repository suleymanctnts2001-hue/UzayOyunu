import { sayiYaz, type Anahtar } from '../../dil';
import { bolumAcik, bolumBul, bolumYazisi, BOLUM_SAYISI } from '../../mantik/bolum';
import { bolumDalgalari } from '../../mantik/dalga';
import { yagmaOrani } from '../../mantik/destek';
import { bolumKazanci } from '../../mantik/ekonomi';
import { bolumSeviyesi } from '../../mantik/esyaSeviyesi';
import { galaksiKur, type Gecilenler } from '../../mantik/galaksi2';
import veri from '../../veri/galaksi2.json';
import { anahtar } from './ayarlar';
import { el, materyalGorseli, resim } from './el';
import type { HaritaArayuzu } from './harita';
import { arkaPlan, yol } from './haritaOrtak';
import type { PanelOrtak } from './yetenekler';

const DUGUM = 'harita_ekrani/dugum_';
const ADET = veri.asamaBolumu;
/** Harita, galaksi oyunda kapalıyken de gezilir. */
const Galaksi2 = galaksiKur({ ...veri, acik: true }, BOLUM_SAYISI);
const ONIZLEME = !veri.acik;
type Gezegen = (typeof veri.gezegenler)[number];

/** Ölçüler doğrudan 944×532 (`referans/organix/ekranlar`), CSS'teki `.g2 > div` büyütür. */
const ekran = (gorsel: string, sinif: string, ...cocuklar: (Node | false)[]) => {
  const kok = arkaPlan(`galaksi2/${gorsel}.png`, el('div', {}, ...cocuklar));
  kok.classList.add('g2', ...(sinif ? [sinif] : []));
  return kok;
};
const gezegenAdi = (o: PanelOrtak, g: { ad: string }) => o.t(`gezegen.${g.ad}` as Anahtar);
const asamaAdi = (o: PanelOrtak, asama: string) => o.t(`asama.${asama}` as Anahtar);
const gezegenGorseli = (g: Gezegen, k: Gecilenler) => (g.acik ? `galaksi2/${g.ad}/gezegen_${Galaksi2.gezegenHali(k, g.ad)}.png` : `galaksi2/gezegen_${g.ad}.png`);
const blokBul = (gezegen: string, asama: string) => Galaksi2.bloklar.find((b) => b.gezegen === gezegen && b.asama === asama)!;

/** Önizlemede ilerleme yoktur, yalnızca gezegen son aşamaya bakınca çatlak görünür. */
function onizlemeYeri(a: HaritaArayuzu): { k: Gecilenler; asama: string; gezegen: string } {
  const asama = a.asama ?? veri.asamalar[0]!;
  const gezegen = a.gezegen ?? Galaksi2.bloklar[0]!.gezegen;
  return { k: asama === veri.asamalar.at(-1) ? { [gezegen]: { [asama]: 0 } } : {}, asama, gezegen };
}

/** Bakılan aşama ve gezegen: seçilen, yoksa oyunun o anki yeri, o da yoksa en ileri açık yer. */
function bakilan(o: PanelOrtak, a: HaritaArayuzu) {
  if (ONIZLEME) return onizlemeYeri(a);
  const k = o.d.galaksi2 ?? {};
  const enIleri = Galaksi2.enIleri(k);
  const yer = bolumBul(o.d.n).yer ?? (enIleri === null ? undefined : Galaksi2.yer(enIleri));
  return { k, asama: a.asama ?? yer?.asama ?? veri.asamalar[0]!, gezegen: a.gezegen ?? yer?.gezegen ?? Galaksi2.bloklar[0]!.gezegen };
}

export function galaksi2Ekrani(o: PanelOrtak, a: HaritaArayuzu, baslik: (altYazi: string) => HTMLElement): HTMLElement {
  const { d, t, ciz } = o;
  const { k, asama, gezegen } = bakilan(o, a);
  const asamalar = Galaksi2.asamaDurumlari(k);
  const secili = veri.gezegenler.find((g) => g.ad === gezegen)!;
  const blok = blokBul(gezegen, asama);
  const gecilen = Math.min(k[gezegen]?.[asama] ?? 0, ADET);
  const acik = ONIZLEME || d.galaksi2 !== null && bolumAcik({ ...d, galaksi2: k }, blok.bas);
  const gir = () => { a.gorunum = 'asama'; a.asama = asama; a.gezegen = gezegen; a.n = null; ciz(); };

  const menu = el('div', { className: 'g2asamalar' }, ...asamalar.map((s, i) => el('button', {
    className: `kutu${s.asama === asama ? ' secili' : ''}${s.acik || ONIZLEME ? '' : ' kilitli'}`, disabled: !s.acik && !ONIZLEME, ariaPressed: String(s.asama === asama),
    onclick: () => { a.asama = s.asama; ciz(); },
  }, resim(`galaksi2/asama_${s.asama}.png`),
    el('span', {}, el('b', {}, asamaAdi(o, s.asama)),
      el('small', {}, ONIZLEME ? t('harita.yakindaKisa') : s.acik || i === 0 ? t('harita.galaksiYolu', { gecilen: s.gecilen, toplam: s.toplam }) : t('harita.asamaSarti', { asama: asamaAdi(o, veri.asamalar[i - 1]!) }))),
    ONIZLEME ? s.asama === asama && el('i', { className: 'nokta' }) : !s.acik ? resim('menu/kilit.png', 'kilit') : s.bitti ? el('i', { className: 'tik' }, '✓') : s.asama === asama && el('i', { className: 'nokta' }))));

  const seviyeler = ONIZLEME ? [] : [...new Set([bolumSeviyesi(blok.bas), bolumSeviyesi(blok.bas + ADET - 1)])];
  const satir = (ad: string, deger: string) => el('div', { className: 'satir' }, el('span', {}, ad), el('b', {}, deger));
  const enkaz = Galaksi2.gezegenHali(k, gezegen) === 'enkaz';
  const panel = el('aside', { className: 'g2panel kutu' },
    el('h2', {}, gezegenAdi(o, secili)), el('small', {}, asamaAdi(o, asama)),
    resim(gezegenGorseli(secili, k)),
    el('small', {}, t('harita.sonSavas')), el('b', {}, t('harita.gezegeninKendisi')),
    el('p', {}, ONIZLEME ? t('harita.onizleme') : d.galaksi2 === null ? t('harita.galaksi2Kilitli') : t(enkaz ? 'harita.gezegenYikildi' : 'harita.gezegenUyanir')),
    el('div', { className: 'cubuk' }, el('i', { stil: `width:${(gecilen / ADET) * 100}%` })),
    satir(t('harita.bolum'), `${gecilen} / ${ADET}`), satir(t('harita.esyaKisa'), ONIZLEME ? '?' : t('harita.seviye', { seviye: seviyeler.join(', ') })),
    el('button', { className: 'dugme ana kutu', disabled: !acik, onclick: gir }, t('harita.gezegeneGir')));

  const acikGezegen = veri.gezegenler.filter((g) => g.acik).length;
  return ekran('arka_plan', '',
    yol(veri.gezegenler, acikGezegen - 1, true),
    ...veri.gezegenler.map((g) => el('button', {
      className: `g2gezegen${g.acik ? '' : ' kilitli'}${g.ad === gezegen ? ' secili' : ''}`, disabled: !g.acik, stil: `left:${g.x}%;top:${g.y}%;--en:${g.en}px`,
      onclick: () => { a.gezegen = g.ad; ciz(); }, ondblclick: () => { if (acik && g.ad === gezegen) gir(); },
    }, resim(gezegenGorseli(g, k)), !g.acik && resim(`${DUGUM}kilitli.png`, 'rozet'),
      el('span', { className: 'ad kutu' }, g.acik ? gezegenAdi(o, g) : t('harita.gezegenYakinda', { gezegen: gezegenAdi(o, g) })),
      g.acik && el('span', { className: 'elmas' }, ...veri.asamalar.map((s) => el('i', { className: (k[g.ad]?.[s] ?? 0) >= ADET ? 'dolu' : '', title: asamaAdi(o, s) }))))),
    baslik(ONIZLEME ? t('harita.yakindaKisa') : t('harita.galaksiYolu', { gecilen: asamalar.reduce((x, s) => x + s.gecilen, 0), toplam: asamalar.reduce((x, s) => x + s.toplam, 0) })),
    menu, panel);
}

/** 10 bölümün yeri, yüzde olarak. */
const YERLER = [45.7, 51.7, 42.7, 47.7, 39.7, 45.7, 38.7, 45.7, 40.7, 45.7].map((y, i) => ({ x: 6.5 + i * 9.6 + (i === 9 ? 0.8 : 0), y }));

export function asamaEkrani(o: PanelOrtak, a: HaritaArayuzu): HTMLElement {
  const { d, t, dil, gonder, ciz } = o;
  const { k, asama, gezegen } = bakilan(o, a);
  const { bas, adet } = blokBul(gezegen, asama);
  const gecilen = ONIZLEME ? -1 : k[gezegen]?.[asama] ?? 0;
  const simdiki = d.n >= bas && d.n < bas + adet ? d.n - bas : -1;
  const secili = a.n ?? (simdiki >= 0 ? d.n : bas + Math.max(0, Math.min(gecilen, adet - 1)));
  const savasMi = secili === bas + ADET;
  const dugum = (i: number) => ({ disabled: i > gecilen, title: ONIZLEME ? '' : `${bolumYazisi(bas + i, t)} · ${t('harita.esya', { seviye: bolumSeviyesi(bas + i) })}`,
    onclick: (olay: MouseEvent) => (olay.detail === 2 ? void gonder({ tur: 'bolumSec', n: bas + i }) : (a.n = bas + i, ciz())) });
  const hal = (i: number) => (i > gecilen ? 'kilitli' : i === simdiki ? 'simdiki' : i < gecilen ? 'gecildi' : 'bos');

  const isaretli = simdiki < 0 ? undefined : (YERLER[simdiki] ?? { x: 90.1, y: 17 });
  const isaretci = isaretli && Object.assign(resim('harita_ekrani/gemi_isareti.png', 'isaretci'), { title: t('harita.buradasin') });
  if (isaretci) isaretci.style.cssText = `left:${isaretli!.x}%;top:${isaretli!.y}%;animation-delay:-${Math.round(performance.now() % 2600)}ms`;

  const savasAdi = t('galaksi2.savas', { gezegen: t(`gezegen.${gezegen}` as Anahtar) });
  const savas = adet > ADET && el('button', { className: `g2savas${savasMi ? ' secili' : ''}${gecilen < ADET ? ' kilitli' : ''}`, ...dugum(ADET), title: savasAdi },
    resim(gezegenGorseli(veri.gezegenler.find((g) => g.ad === gezegen)!, k)), gecilen !== ADET && resim(`${DUGUM}${hal(ADET)}.png`, 'rozet'), el('span', { className: 'ad kutu' }, savasAdi));

  const hesap = ONIZLEME ? BOLUM_SAYISI - 1 : secili; // Kapalı galaksinin bölümü hesaplanamaz, sayılar gösterilmez
  const dalgalar = bolumDalgalari(hesap);
  const kazanc = bolumKazanci(hesap, dalgalar, d.reset.sayi, d.hayatBonusu, yagmaOrani(d.destekler, d.destekSeviye, d.hayatBonusu));
  const yaratiklar = (veri.gezegenler.find((g) => g.ad === gezegen)!.yaratiklar as Record<string, string[]>)[asama] ?? [];
  const goz = (gorsel: string, toplam: number, ad: Anahtar) => {
    const x = toplam / dalgalar.length;
    return el('div', { className: 'goz kutu', title: t(ad) }, resim(gorsel), ONIZLEME ? '?' : x >= 10 ? sayiYaz(x, dil) : x.toLocaleString(dil, { maximumFractionDigits: x < 1 ? 2 : 1 }));
  };
  return ekran(`${gezegen}/${asama}`, 'asama', yol(YERLER, Math.min(gecilen, 9)),
    ...YERLER.map((yer, i) => el('button', { className: `g2nokta${bas + i === secili && !ONIZLEME ? ' secili' : ''}`, stil: `left:${yer.x}%;top:${yer.y}%`, ...dugum(i) }, resim(`${DUGUM}${hal(i)}.png`), String(i + 1))),
    savas, isaretci ?? false,
    el('button', { className: 'g2geri kutu', onclick: () => { Object.assign(a, { gorunum: 'galaksi', galaksi: 1, n: null }); ciz(); } }, `‹ ${t('harita.geriDon')}`),
    el('h2', {}, `${t(`gezegen.${gezegen}` as Anahtar)} · ${asamaAdi(o, asama)}`),
    !ONIZLEME && el('div', { className: 'g2kal', title: t('harita.kalAciklama') }, anahtar(t('harita.kal'), d.kal, (acik) => void gonder({ tur: 'kal', acik }))),
    el('div', { className: 'g2alt kutu' },
      el('div', {}, el('h3', {}, t('harita.yaratiklar')), el('div', { className: 'dizi' }, ...yaratiklar.map((y) => el('div', { className: 'goz yaratik kutu', title: t(`yaratik.${y}` as Anahtar) }, resim(`galaksi2/${gezegen}/yaratik/${y}.png`))))),
      el('div', {}, el('h3', {}, t('harita.dalgaBasina')), el('div', { className: 'dizi' },
        goz('materyal/altin.png', kazanc.altin, 'materyal.altin'), goz('materyal/disli.png', kazanc.materyal.disli ?? 0, 'materyal.disli'),
        goz(materyalGorseli('kristalMavi'), kazanc.materyal.kristalMavi ?? 0, 'materyal.kristalMavi'))),
      el('div', {}, el('h3', {}, savasMi ? savasAdi : ONIZLEME ? asamaAdi(o, asama) : `${asamaAdi(o, asama)} ${secili - bas + 1}`, !ONIZLEME && el('small', {}, t('harita.esya', { seviye: bolumSeviyesi(secili) }))),
        el('button', { className: 'dugme ana kutu', disabled: d.galaksi2 === null || secili - bas > gecilen, onclick: () => void gonder({ tur: 'bolumSec', n: secili }) }, t(ONIZLEME ? 'harita.yakindaKisa' : 'harita.savas')))));
}
