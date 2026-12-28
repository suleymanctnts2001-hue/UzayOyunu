import { sayiYaz, type Anahtar } from '../../dil';
import { bolumAdi, bolumBul, bolumGecildi, bolumYazisi, gecilenSayisi, SEKTOR_BOLUMU, sektorBasi, ZORLUK_SAYISI, zorlukAdi } from '../../mantik/bolum';
import { yagmaOrani } from '../../mantik/destek';
import { bolumKazanci } from '../../mantik/ekonomi';
import { bossKunyesi } from '../../mantik/bossSavasi';
import { bolumSeviyesi } from '../../mantik/esyaSeviyesi';
import { bolumDalgalari } from '../../mantik/dalga';
import dusmanVerisi from '../../veri/dusmanlar.json';
import sektorler from '../../veri/sektorler.json';
import galaksiler from '../../veri/galaksiler.json';
import harita from '../../veri/harita.json';
import { gorselAdresi } from '../gorseller';
import { anahtar } from './ayarlar';
import { el, materyalGorseli, resim } from './el';
import type { PanelOrtak } from './yetenekler';

const DUGUM = 'harita_ekrani/dugum_';

export interface HaritaArayuzu {
  gorunum: 'galaksi' | 'sektor';
  /** Seçilenler. Boşsa oyunun o anki yeri gösterilir. */
  sektor: number | null; // 1-5
  zorluk: number | null; // 1-3
  /** Bakılan galaksinin sırası, 0'dan başlar. Boşsa seçili sektörünki. */
  galaksi: number | null;
  n: number | null;
}
export const yeniHaritaArayuzu = (): HaritaArayuzu => ({ gorunum: 'galaksi', sektor: null, zorluk: null, galaksi: null, n: null });

export function haritaPaneli(o: PanelOrtak, a: HaritaArayuzu): HTMLElement {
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

/** Kolay, Normal, Zor. Kilitli olan soluktur, açılma şartı üstüne gelince ve `sart` ise yanında yazar. */
function zorlukDugmeleri({ d, t }: PanelOrtak, secili: number, bas: (zorluk: number) => number, sec: (zorluk: number) => void, sart = false): (HTMLElement | false)[] {
  const kilitli = (z: number) => sektorBasi(z, 1) > d.enYuksek;
  const kosul = (z: number) => t('harita.zorlukSarti', { zorluk: zorlukAdi(z - 1, t) });
  const ilkKilitli = Array.from({ length: ZORLUK_SAYISI }, (_, i) => i + 1).find(kilitli);
  return [...Array.from({ length: ZORLUK_SAYISI }, (_, i) => {
    const z = i + 1;
    const kapali = sart ? kilitli(z) : bas(z) > d.enYuksek;
    return el('button', { className: `dugme kutu${z === secili ? ' secili' : ''}${kapali ? ' kilitli' : ''}`, disabled: kapali, title: kilitli(z) ? kosul(z) : '', onclick: () => sec(z) },
      zorlukAdi(z, t), kapali && resim(`${DUGUM}kilitli.png`));
  }), sart && ilkKilitli !== undefined && el('span', { className: 'sart' }, kosul(ilkKilitli))];
}

/** Sektörün galaksisi, 0'dan başlar. */
const galaksisi = (sektor: number) => galaksiler.findIndex((g) => (g.sektorler as number[]).includes(sektor));

function galaksiEkrani(o: PanelOrtak, a: HaritaArayuzu): HTMLElement {
  const { d, t, ciz } = o;
  const zorluk = a.zorluk ?? bolumBul(d.n).zorluk;
  const secili = a.sektor ?? bolumBul(d.n).sektor;
  const no = a.galaksi ?? galaksisi(secili);
  const galaksi = galaksiler[no]!;
  const icindekiler: readonly number[] = galaksi.sektorler;
  const bas = (s: number) => sektorBasi(zorluk, s);
  const hazir = (s: number) => s <= sektorler.length; // Verisi yazılmış sektörler
  const acik = (s: number) => hazir(s) && bas(s) <= d.enYuksek;
  const gecilen = (s: number) => (hazir(s) ? gecilenSayisi(d, bas(s), SEKTOR_BOLUMU) : 0);
  const bitenZorluk = (s: number, z: number) => hazir(s) && gecilenSayisi(d, sektorBasi(z, s), SEKTOR_BOLUMU) === SEKTOR_BOLUMU;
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
    a.zorluk = zorluk;
    a.n = null;
    ciz();
  };

  const h = harita[secili - 1]!;
  const boss = bossKunyesi({ sektor: secili, zorluk });
  const seviyeler = [...new Set([bolumSeviyesi(bas(secili)), bolumSeviyesi(bas(secili) + SEKTOR_BOLUMU - 1)])];
  const panel = el('aside', { className: `hpanel kutu${acik(secili) ? '' : ' kilitli'}` },
    el('h2', {}, t(`sektor.${h.ad}` as Anahtar)),
    el('div', { className: 'boss' }, resim(`bosslar/${boss.gorsel}.png`)),
    ...Object.keys(sektorler[secili - 1]!.etki).map((e) => el('p', { className: 'etki' }, resim(`durum/${e === 'zayiflama' ? 'kirik_kalkan' : e}.png`), t(`etki.${e}` as Anahtar))),
    el('div', {}, el('p', {}, t('harita.anaBoss')), el('b', {}, t(`dusman.${boss.ad}` as Anahtar))),
    el('div', { className: 'ilerleme' }, el('div', {}, el('i', { stil: `width:${(gecilen(secili) / SEKTOR_BOLUMU) * 100}%` })), `${gecilen(secili)} / ${SEKTOR_BOLUMU}`),
    el('p', { className: 'hesya' }, t('harita.esya', { seviye: seviyeler.join(', ') })),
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
        el('span', { className: 'isaretler' }, ...Array.from({ length: ZORLUK_SAYISI }, (_, z) => el('i', { className: bitenZorluk(no, z + 1) ? 'yanik' : '', title: zorlukAdi(z + 1, t) }))));
    }),
    baslik,
    el('div', { className: 'hzorluk' }, ...zorlukDugmeleri(o, zorluk, (z) => sektorBasi(z, 1), (z) => { a.zorluk = z; a.sektor = secili; ciz(); }, true)),
    panel);
}

/** 10 bölümün haritadaki yeri, yüzde olarak. */
const YERLER = [44, 50, 41, 46, 38, 44, 37, 44, 39, 44].map((y, i) => ({ x: 6.5 + i * 9.6 + (i === 9 ? 0.8 : 0), y }));

function sektorEkrani(o: PanelOrtak, a: HaritaArayuzu): HTMLElement {
  const { d, t, dil, gonder, ciz } = o;
  const sektor = a.sektor!;
  const zorluk = a.zorluk ?? bolumBul(d.n).zorluk;
  const bas = sektorBasi(zorluk, sektor);
  const secili = a.n ?? (d.n >= bas && d.n < bas + SEKTOR_BOLUMU ? d.n : bas);
  const h = harita[sektor - 1]!;
  const sec = (n: number) => {
    a.n = n;
    ciz();
  };

  const bolumler = YERLER.map((yer, i) => {
    const n = bas + i;
    const { tur } = bolumBul(n);
    const kilitli = n > d.enYuksek;
    const gecildi = bolumGecildi(d, n);
    const durum = kilitli ? 'kilitli' : n === d.n ? 'simdiki' : gecildi ? 'gecildi' : 'bos';
    const simge = tur === 'boss' ? 'anaboss' : tur === 'ortaboss' ? 'miniboss' : durum;
    return el('button', {
      className: `bnokta${tur === 'boss' ? ' ana' : ''}${kilitli && tur !== 'normal' ? ' kilitli' : ''}${n === secili ? ' secili' : ''}`,
      stil: `left:${yer.x}%;top:${yer.y}%`, disabled: kilitli, title: `${bolumYazisi(n, t)} · ${t('harita.esya', { seviye: bolumSeviyesi(n) })}`,
      onclick: (olay: MouseEvent) => (olay.detail === 2 ? void gonder({ tur: 'bolumSec', n }) : sec(n)),
    },
      el('span', { className: 'simge' }, resim(`${DUGUM}${simge}.png`),
        tur !== 'normal' && (kilitli || gecildi) && resim(`${DUGUM}${kilitli ? 'kilitli' : 'gecildi'}.png`, 'rozet')),
      String(i + 1));
  });
  const simdiki = d.n - bas;
  const yer = YERLER[simdiki];
  const isaretci = yer !== undefined && Object.assign(resim('harita_ekrani/gemi_isareti.png', `isaretci${simdiki === 9 ? ' ana' : ''}`), { title: t('harita.buradasin') });
  // Pencere yeniden çizilince süzülme baştan başlamasın
  if (isaretci) isaretci.style.cssText = `left:${yer!.x}%;top:${yer!.y}%;animation-delay:-${Math.round(performance.now() % 2600)}ms`;

  const zorluklar = zorlukDugmeleri(o, zorluk, (z) => sektorBasi(z, sektor), (z) => { a.zorluk = z; a.n = null; ciz(); });

  const dalgalar = bolumDalgalari(secili);
  // Mini boss elitin, orta boss ağırın büyüğüdür: aynı resim iki kez gösterilmez.
  const dusmanlar = new Set(dalgalar.flat().map((tip) => (tip === 'boss' ? `bosslar/${bossKunyesi(bolumBul(secili)).gorsel}` : `${h.dusmanKlasoru}/${dusmanVerisi.tipler[tip].gorsel}`)));
  const kazanc = bolumKazanci(secili, dalgalar, d.reset.sayi, d.hayatBonusu, yagmaOrani(d.destekler, d.destekSeviye, d.hayatBonusu));
  const cevher = Object.keys(kazanc.materyal).find((m) => m.startsWith('cevher')) as 'cevher1';
  const goz = (gorsel: string, metin: string, baslik: string) =>
    el('div', { className: 'goz kutu', title: baslik }, resim(gorsel), metin);
  const ortalama = (x: number) => (x >= 10 ? sayiYaz(x, dil) : x.toLocaleString(dil, { maximumFractionDigits: 1 }));
  const alt = el('div', { className: 'halt kutu' },
    el('div', {}, el('h3', {}, t('harita.dusmanlar')), el('div', { className: 'dizi' }, ...[...dusmanlar].map((gorsel) =>
      el('div', { className: 'goz dusman kutu' }, resim(`${gorsel}.png`))))),
    el('div', {}, el('h3', {}, t('harita.oduller')), el('div', { className: 'dizi' },
      goz('materyal/altin.png', ortalama(kazanc.altin), t('materyal.altin')),
      goz('materyal/disli.png', ortalama(kazanc.materyal.disli ?? 0), t('materyal.disli')),
      goz(materyalGorseli(cevher), ortalama(kazanc.materyal[cevher] ?? 0), t(`materyal.${cevher}`)))),
    el('div', { className: 'kal' }, anahtar(t('harita.kal'), d.kal, (acik) => void gonder({ tur: 'kal', acik })), el('p', {}, t('harita.kalAciklama'))),
    el('div', { className: 'savas' }, el('b', {}, bolumAdi(secili, t)), el('span', { className: 'hesya' }, t('harita.esya', { seviye: bolumSeviyesi(secili) })),
      el('button', { className: 'dugme ana kutu', disabled: secili > d.enYuksek, onclick: () => void gonder({ tur: 'bolumSec', n: secili }) }, t('harita.savas'))));

  return arkaPlan(h.harita,
    yol(YERLER, Math.min(d.enYuksek - bas, 9)), ...bolumler, isaretci,
    el('div', { className: 'hust' },
      el('button', { className: 'dugme kutu', onclick: () => { Object.assign(a, yeniHaritaArayuzu(), { sektor, zorluk }); ciz(); } }, `‹ ${t('harita.geri')}`),
      el('h2', {}, t(`sektor.${h.ad}` as Anahtar)), ...zorluklar),
    alt);
}
