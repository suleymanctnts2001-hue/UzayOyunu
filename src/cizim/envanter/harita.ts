import { sayiYaz, type Anahtar } from '../../dil';
import { BOLUM_SAYISI, bolumBul, bolumGecildi, bolumYazisi, gecilenSayisi, SEKTOR_BOLUMU, ZORLUK_BOLUMU } from '../../mantik/bolum';
import { bolumKazanci } from '../../mantik/ekonomi';
import type { DusmanTipi } from '../../mantik/formuller';
import { bolumDalgalari } from '../../mantik/savas';
import dusmanVerisi from '../../veri/dusmanlar.json';
import sektorler from '../../veri/sektorler.json';
import galaksiler from '../../veri/galaksiler.json';
import harita from '../../veri/harita.json';
import { gorselAdresi } from '../gorseller';
import { anahtar } from './ayarlar';
import { el, materyalGorseli, resim } from './el';
import type { EsyaOrtak } from './isleme';
import { resetOnayiniTemizle, resetPaneli } from './reset';
import type { PanelOrtak } from './yetenekler';

const ZORLUK = SEKTOR_BOLUMU / ZORLUK_BOLUMU;
const DUGUM = 'harita_ekrani/dugum_';

export interface HaritaArayuzu {
  gorunum: 'galaksi' | 'sektor' | 'reset';
  /** Seçilenler. Boşsa oyunun o anki yeri gösterilir. */
  sektor: number | null; // 1-5
  /** Bakılan galaksinin sırası, 0'dan başlar. Boşsa seçili sektörünki. */
  galaksi: number | null;
  n: number | null;
}
export const yeniHaritaArayuzu = (): HaritaArayuzu => ({ gorunum: 'galaksi', sektor: null, galaksi: null, n: null });

export function haritaPaneli(o: EsyaOrtak & { resetBitti(altin: number, oz: number): void }, a: HaritaArayuzu): HTMLElement {
  if (a.gorunum === 'reset') {
    return resetPaneli(o, () => { a.gorunum = 'galaksi'; o.ciz(); }, (altin, oz) => {
      Object.assign(a, yeniHaritaArayuzu());
      o.resetBitti(altin, oz);
    });
  }
  return a.gorunum === 'sektor' ? sektorEkrani(o, a) : galaksiEkrani(o, a);
}

/** Noktalardan geçen yumuşak çizgi. Birim, kapladığı alanın yüzdesidir. */
function yol(noktalar: readonly { x: number; y: number }[], gecilen: number): SVGSVGElement {
  const ad = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ad, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  noktalar.slice(1).forEach((b, i) => {
    const c = noktalar[i]!;
    const orta = (c.x + b.x) / 2;
    const p = document.createElementNS(ad, 'path');
    p.setAttribute('d', `M${c.x} ${c.y} C${orta} ${c.y} ${orta} ${b.y} ${b.x} ${b.y}`);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', i < gecilen ? '#6fd3ff' : '#41608a');
    p.setAttribute('stroke-width', '3.5');
    p.setAttribute('vector-effect', 'non-scaling-stroke');
    if (i >= gecilen) p.setAttribute('stroke-dasharray', '7 7');
    svg.append(p);
  });
  return svg;
}

const arkaPlan = (gorsel: string, ...cocuklar: (Node | false)[]) =>
  el('section', { className: 'harita', stil: `background-image:url("${gorselAdresi(gorsel)}")` }, ...cocuklar);

/** Sektörün galaksisi, 0'dan başlar. */
const galaksisi = (sektor: number) => galaksiler.findIndex((g) => (g.sektorler as number[]).includes(sektor));

function galaksiEkrani({ d, t, ciz }: PanelOrtak, a: HaritaArayuzu): HTMLElement {
  const secili = a.sektor ?? bolumBul(d.n).sektor;
  const no = a.galaksi ?? galaksisi(secili);
  const galaksi = galaksiler[no]!;
  const icindekiler: readonly number[] = galaksi.sektorler;
  const bas = (s: number) => (s - 1) * SEKTOR_BOLUMU;
  const hazir = (s: number) => bas(s) < BOLUM_SAYISI; // Verisi yazılmış sektörler
  const acik = (s: number) => hazir(s) && bas(s) <= d.enYuksek;
  const gecilen = (s: number) => (hazir(s) ? gecilenSayisi(d, bas(s), SEKTOR_BOLUMU) : 0);
  const bitenZorluk = (s: number, z: number) => hazir(s) && gecilenSayisi(d, bas(s) + z * ZORLUK_BOLUMU, ZORLUK_BOLUMU) === ZORLUK_BOLUMU;
  const acikSayisi = icindekiler.filter(acik).length;
  const bitenBolum = icindekiler.reduce((x, s) => x + gecilen(s), 0);
  const gec = (yeni: number) => {
    a.galaksi = yeni;
    a.sektor = galaksisi(secili) === yeni ? secili : (galaksiler[yeni]!.sektorler[0] ?? secili);
    ciz();
  };
  const ok = (metin: string, hedef: number) =>
    el('button', { className: 'gok', disabled: !galaksiler[hedef], ariaLabel: t(metin === '‹' ? 'harita.oncekiGalaksi' : 'harita.sonrakiGalaksi'), onclick: () => gec(hedef) }, metin);
  const baslik = el('div', { className: 'gbaslik kutu' }, ok('‹', no - 1),
    el('div', {}, el('b', {}, t(`galaksi.${galaksi.ad}` as Anahtar)),
      el('span', {}, icindekiler.length ? t('harita.galaksiYolu', { gecilen: bitenBolum, toplam: icindekiler.length * SEKTOR_BOLUMU }) : t('harita.yakindaKisa'))),
    ok('›', no + 1));
  if (icindekiler.length === 0) {
    const bos = arkaPlan('harita_ekrani/galaksi_arka_plan.png', baslik,
      el('div', { className: 'gyakinda' }, resim('menu/kilit.png'), el('h2', {}, t(`galaksi.${galaksi.ad}` as Anahtar)), el('p', {}, t('harita.galaksiYakinda'))));
    bos.classList.add('uzak');
    return bos;
  }
  const gir = (s: number) => {
    a.gorunum = 'sektor';
    a.sektor = s;
    a.n = null;
    ciz();
  };

  const h = harita[secili - 1]!;
  const panel = el('aside', { className: `hpanel kutu${acik(secili) ? '' : ' kilitli'}` },
    el('h2', {}, t(`sektor.${h.ad}` as Anahtar)),
    el('div', { className: 'boss' }, resim(`${h.dusmanKlasoru}/boss.png`)),
    ...Object.keys(sektorler[secili - 1]!.etki).map((e) => el('p', { className: 'etki' }, resim(`durum/${e === 'zayiflama' ? 'kirik_kalkan' : e}.png`), t(`etki.${e}` as Anahtar))),
    el('div', {}, el('p', {}, t('harita.anaBoss')), el('b', {}, t(`dusman.${h.boss}` as Anahtar))),
    el('div', { className: 'ilerleme' }, el('div', {}, el('i', { stil: `width:${(gecilen(secili) / SEKTOR_BOLUMU) * 100}%` })), `${gecilen(secili)} / ${SEKTOR_BOLUMU}`),
    !acik(secili) && el('p', {}, t(hazir(secili) ? 'harita.kilitli' : 'harita.yakinda')),
    el('button', { className: 'dugme ana kutu', disabled: !acik(secili), onclick: () => gir(secili) }, t('harita.gir')));

  return arkaPlan('harita_ekrani/galaksi_arka_plan.png',
    yol(icindekiler.map((s) => harita[s - 1]!), acikSayisi - 1),
    ...icindekiler.map((no) => {
      const s = harita[no - 1]!;
      return el('button', {
        className: `sektor${acik(no) ? '' : ' kilitli'}${no === secili ? ' secili' : ''}`, stil: `left:${s.x}%;top:${s.y}%`,
        onclick: () => { a.sektor = no; ciz(); }, ondblclick: () => { if (acik(no)) gir(no); },
      },
        el('span', { className: 'kure' }, resim(s.ikon),
          !acik(no) ? resim(`${DUGUM}kilitli.png`, 'rozet') : gecilen(no) === SEKTOR_BOLUMU && resim(`${DUGUM}gecildi.png`, 'rozet')),
        el('span', { className: 'ad kutu' }, t(`sektor.${s.ad}` as Anahtar)),
        el('span', { className: 'isaretler' }, ...Array.from({ length: ZORLUK }, (_, z) => el('i', { className: bitenZorluk(no, z) ? 'yanik' : '' }))));
    }),
    baslik,
    el('button', {
      className: `rgiris kutu${d.reset.acik ? ' acik' : ''}`, title: t(d.reset.acik ? 'reset.acikIpucu' : 'reset.kilitli'),
      onclick: () => { resetOnayiniTemizle(); a.gorunum = 'reset'; ciz(); },
    }, resim(d.reset.acik ? 'menu/reset.png' : 'menu/kilit.png'), el('b', {}, t('reset.tur', { no: d.reset.sayi + 1 })), el('span', {}, t('reset.giris'))),
    panel);
}

/** 10 bölümün haritadaki yeri, yüzde olarak. */
const YERLER = [44, 50, 41, 46, 38, 44, 37, 44, 39, 44].map((y, i) => ({ x: 6.5 + i * 9.6 + (i === 9 ? 0.8 : 0), y }));

function sektorEkrani({ d, t, dil, gonder, ciz }: PanelOrtak, a: HaritaArayuzu): HTMLElement {
  const sektor = a.sektor!;
  const sektorBasi = (sektor - 1) * SEKTOR_BOLUMU;
  const secili = a.n ?? (bolumBul(d.n).sektor === sektor ? d.n : sektorBasi);
  const { zorluk } = bolumBul(secili);
  const zorlukBasi = sektorBasi + (zorluk - 1) * ZORLUK_BOLUMU;
  const h = harita[sektor - 1]!;
  const sec = (n: number) => {
    a.n = n;
    ciz();
  };

  const bolumler = YERLER.map((yer, i) => {
    const n = zorlukBasi + i;
    const { tur } = bolumBul(n);
    const kilitli = n > d.enYuksek;
    const gecildi = bolumGecildi(d, n);
    const durum = kilitli ? 'kilitli' : n === d.n ? 'simdiki' : gecildi ? 'gecildi' : 'bos';
    const simge = tur === 'boss' ? 'anaboss' : tur === 'ortaboss' ? 'miniboss' : durum;
    return el('button', {
      className: `bnokta${tur === 'boss' ? ' ana' : ''}${kilitli && tur !== 'normal' ? ' kilitli' : ''}${n === secili ? ' secili' : ''}`,
      stil: `left:${yer.x}%;top:${yer.y}%`, disabled: kilitli, title: bolumYazisi(n),
      onclick: (olay: MouseEvent) => (olay.detail === 2 ? void gonder({ tur: 'bolumSec', n }) : sec(n)),
    },
      el('span', { className: 'simge' }, resim(`${DUGUM}${simge}.png`),
        tur !== 'normal' && (kilitli || gecildi) && resim(`${DUGUM}${kilitli ? 'kilitli' : 'gecildi'}.png`, 'rozet')),
      String(i + 1));
  });
  const simdiki = d.n - zorlukBasi;
  const yer = YERLER[simdiki];
  const isaretci = yer !== undefined && Object.assign(resim('harita_ekrani/gemi_isareti.png', `isaretci${simdiki === 9 ? ' ana' : ''}`), { title: t('harita.buradasin') });
  // Pencere yeniden çizilince süzülme baştan başlamasın
  if (isaretci) isaretci.style.cssText = `left:${yer!.x}%;top:${yer!.y}%;animation-delay:-${Math.round(performance.now() % 2600)}ms`;

  const zorluklar = Array.from({ length: ZORLUK }, (_, z) => {
    const bas = sektorBasi + z * ZORLUK_BOLUMU;
    const kilitli = bas > d.enYuksek;
    const bitti = gecilenSayisi(d, bas, ZORLUK_BOLUMU) === ZORLUK_BOLUMU;
    const buradaki = d.n >= bas && d.n < bas + ZORLUK_BOLUMU;
    return el('button', { className: `dugme kutu${z + 1 === zorluk ? ' secili' : ''}`, disabled: kilitli, onclick: () => sec(buradaki ? d.n : bas) },
      t('harita.zorluk', { no: z + 1 }), (kilitli || bitti) && resim(`${DUGUM}${kilitli ? 'kilitli' : 'gecildi'}.png`));
  });

  const dalgalar = bolumDalgalari(secili);
  // Mini boss, elitin büyüğüdür: aynı resim iki kez gösterilmez.
  const dusmanlar = new Set((dalgalar.flat() as DusmanTipi[]).map((tip) => dusmanVerisi.tipler[tip].gorsel));
  const kazanc = bolumKazanci(secili, dalgalar, d.reset.sayi, d.hayatBonusu);
  const cevher = Object.keys(kazanc.materyal).find((m) => m.startsWith('cevher')) as 'cevher1';
  const goz = (gorsel: string, metin: string, baslik: string) =>
    el('div', { className: 'goz kutu', title: baslik }, resim(gorsel), metin);
  const ortalama = (x: number) => (x >= 10 ? sayiYaz(x, dil) : x.toLocaleString(dil, { maximumFractionDigits: 1 }));
  const alt = el('div', { className: 'halt kutu' },
    el('div', {}, el('h3', {}, t('harita.dusmanlar')), el('div', { className: 'dizi' }, ...[...dusmanlar].map((gorsel) =>
      el('div', { className: 'goz dusman kutu' }, resim(`${h.dusmanKlasoru}/${gorsel}.png`))))),
    el('div', {}, el('h3', {}, t('harita.oduller')), el('div', { className: 'dizi' },
      goz('materyal/altin.png', ortalama(kazanc.altin), t('materyal.altin')),
      goz('materyal/disli.png', ortalama(kazanc.materyal.disli ?? 0), t('materyal.disli')),
      goz(materyalGorseli(cevher), ortalama(kazanc.materyal[cevher] ?? 0), t(`materyal.${cevher}`)))),
    el('div', { className: 'kal' }, anahtar(t('harita.kal'), d.kal, (acik) => void gonder({ tur: 'kal', acik })), el('p', {}, t('harita.kalAciklama'))),
    el('div', { className: 'savas' }, el('b', {}, t('harita.bolum', { bolum: bolumYazisi(secili) })),
      el('button', { className: 'dugme ana kutu', disabled: secili > d.enYuksek, onclick: () => void gonder({ tur: 'bolumSec', n: secili }) }, t('harita.savas'))));

  return arkaPlan(h.harita,
    yol(YERLER, Math.min(d.enYuksek - zorlukBasi, 9)), ...bolumler, isaretci,
    el('div', { className: 'hust' },
      el('button', { className: 'dugme kutu', onclick: () => { Object.assign(a, yeniHaritaArayuzu(), { sektor }); ciz(); } }, `‹ ${t('harita.geri')}`),
      el('h2', {}, t(`sektor.${h.ad}` as Anahtar)), ...zorluklar),
    alt);
}
