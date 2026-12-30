import { kalanYaz, type Anahtar, type Cevir } from '../dil';
import { GRUPLAR, grupMu, grupOzeti, type EtkinlikOzeti, type GrupAdi } from '../mantik/menu';
import type { Goruntu } from '../mantik/oyun';
import type { Sekme } from '../pencere/kanallar';
import veri from '../veri/menu.json';
import { el, resim } from './envanter/el';
import { gorselAdresi } from './gorseller';
import { SEKME_IKONU } from './sekmeler';

interface Dugme {
  ad: string;
  kok: HTMLButtonElement;
  sayi: HTMLElement;
}
interface Satir {
  ad: Sekme;
  kok: HTMLButtonElement;
  durum: HTMLElement;
  sag: HTMLElement;
}
interface Yazi {
  durum: string;
  /** Sağdaki kutucuk: kalan hak, sayı ya da "Açık". */
  rozet?: string;
  kirmizi?: boolean;
  soluk?: boolean;
}

export interface MenuCubugu {
  /** Her karede çağrılır. `bildirim` false ise kırmızı sayılar çıkmaz. */
  yaz(g: Goruntu, bildirim: boolean): void;
  /** Bu derlemede ya da bu oyuncuda olmayan ekranlar gizlenir. */
  gizle(gizli: readonly Sekme[]): void;
}

const yaz = (e: HTMLElement, metin: string) => { if (e.textContent !== metin) e.textContent = metin; };

/** Şeridin altındaki çubuk (`veri/menu.json`). Gruplar listesini düğmenin üstünde, şeridin içinde açar. */
export function menuKur(menu: HTMLElement, t: Cevir, ac: (s: Sekme) => void, ses: () => void, acikSekmeGelince: (f: (s: Sekme | null) => void) => void): MenuCubugu {
  let gizli: readonly Sekme[] = [];
  let acikSekme: Sekme | null = null;
  let acik: { ad: GrupAdi; kok: HTMLElement; satirlar: Satir[] } | null = null;
  let son: { g: Goruntu; bildirim: boolean } | null = null;
  const gorunenler = (ad: GrupAdi) => GRUPLAR[ad].satirlar.filter((s) => !gizli.includes(s as Sekme)) as Sekme[];

  const kapat = () => {
    acik?.kok.remove();
    acik = null;
    isaretle();
  };
  const isaretle = () => {
    for (const { ad, kok } of dugmeler) {
      const yanar = grupMu(ad) ? acik?.ad === ad || (acikSekme !== null && GRUPLAR[ad].satirlar.includes(acikSekme)) : ad === acikSekme || (ad === 'envanter' && acikSekme === 'steam');
      kok.classList.toggle('acik', yanar);
      if (grupMu(ad)) kok.ariaExpanded = String(acik?.ad === ad);
    }
    for (const s of acik?.satirlar ?? []) s.kok.classList.toggle('acik', s.ad === acikSekme);
  };
  const listeAc = (ad: GrupAdi, dugme: HTMLElement) => {
    const satirlar = gorunenler(ad).map((s): Satir => {
      const [durum, sag] = [el('small'), el('b')];
      const kok = el('button', { className: s, onclick: () => { ses(); kapat(); ac(s); } },
        resim(SEKME_IKONU[s]), el('span', {}, el('em', {}, t(`sekme.${s}`)), durum), sag);
      return { ad: s, kok, durum, sag };
    });
    const kok = el('div', { id: 'menuListesi', className: ad }, el('div', {}, ...satirlar.map((s) => s.kok)));
    kok.ariaLabel = t(`menu.${ad}`);
    menu.append(kok);
    kok.style.left = `${Math.max(2, Math.min(dugme.offsetLeft + (dugme.offsetWidth - kok.offsetWidth) / 2, menu.clientWidth - kok.offsetWidth - 2))}px`;
    acik = { ad, kok, satirlar };
    satirlariYaz();
    isaretle();
  };

  const etkinlik = (o: EtkinlikOzeti | null, tanitim: Anahtar): Yazi => {
    if (!o || !('kalan' in o)) return { durum: t(o?.durum === 'isimYok' ? 'isim.baslik' : 'etkinlik.baglantiYok'), soluk: true };
    if (o.durum === 'kapali') return { durum: t('menu.acilir', { sure: kalanYaz(o.kalan, t) }), rozet: t('menu.kapali'), soluk: true };
    return { durum: t(o.hak > 0 ? tanitim : 'menu.hakYarin'), rozet: t('menu.hak', { n: o.hak }), kirmizi: o.hak > 0 };
  };
  const YAZILAR: Partial<Record<Sekme, (g: Goruntu) => Yazi>> = {
    dunya: (g) => etkinlik(g.menu.dunya, 'menu.dunya'),
    karaDelik: (g) => etkinlik(g.menu.karaDelik, 'menu.karaDelik'),
    korsan: (g) => ({ durum: t(g.av ? 'menu.avda' : 'menu.korsan'), rozet: t('menu.acik') }),
    duzen: () => ({ durum: t('menu.duzen') }),
    uretim: ({ bildirimler: { uretim: n } }) => ({ durum: t('menu.uretim'), rozet: n > 0 ? String(n) : '', kirmizi: true }),
    hurdaci: ({ bildirimler: { hurdaci: yeni } }) => ({ durum: t(yeni ? 'menu.mallarGeldi' : 'menu.hurdaci'), rozet: yeni ? t('menu.yeni') : '', kirmizi: true }),
  };
  const satirlariYaz = () => {
    if (!acik || !son) return;
    for (const s of acik.satirlar) {
      const y = YAZILAR[s.ad]?.(son.g) ?? { durum: '' };
      yaz(s.durum, y.durum);
      yaz(s.sag, y.rozet ?? '');
      s.sag.hidden = !y.rozet;
      s.sag.classList.toggle('kirmizi', !!y.kirmizi);
      s.kok.classList.toggle('soluk', !!y.soluk);
    }
  };

  const sag = [...veri.sag];
  // #yonetici
  sag.push('admin');
  // #son
  const dugmeler = [...veri.sol, ...sag].map((ad): Dugme => {
    const sayi = el('i', { hidden: true });
    const grup = grupMu(ad);
    const metin = t(grup ? `menu.${ad}` : (`sekme.${ad}` as Anahtar));
    const kok = el('button', { className: ad, onclick: () => {
      ses();
      const ayni = acik?.ad === ad;
      kapat();
      if (!grup) ac(ad as Sekme);
      else if (!ayni) listeAc(ad, kok);
    } }, resim(grup ? GRUPLAR[ad].ikon ?? SEKME_IKONU[GRUPLAR[ad].satirlar[0] as Sekme] : SEKME_IKONU[ad as Sekme]), sayi);
    if (sag.includes(ad)) {
      kok.classList.add('simge');
      kok.title = kok.ariaLabel = metin;
    } else kok.append(el('span', {}, metin));
    if (grup) kok.append(el('u', {}, '▲'));
    return { ad, kok, sayi };
  });
  menu.append(...dugmeler.map((d) => d.kok));
  acikSekmeGelince((s) => {
    acikSekme = s;
    isaretle();
  });

  // Dışarı basış yalnızca listeyi kapatır, şeritte başka bir iş yapmaz. Çubuktaki düğmeler kendi işini yapar.
  window.addEventListener('pointerdown', (olay) => {
    if (!acik || menu.contains(olay.target as Node)) return;
    kapat();
    olay.stopPropagation();
    olay.preventDefault();
  }, true);
  window.addEventListener('keydown', (olay) => { if (olay.key === 'Escape') kapat(); });
  window.addEventListener('blur', kapat);

  return {
    yaz(g, bildirim) {
      son = { g, bildirim };
      const sayilar = g.bildirimler as unknown as Record<string, number>;
      for (const { ad, kok, sayi } of dugmeler) {
        let [n, nokta] = [grupMu(ad) ? 0 : sayilar[ad] ?? 0, false];
        if (grupMu(ad)) {
          const o = grupOzeti(GRUPLAR[ad], gorunenler(ad), sayilar);
          ({ sayi: n, nokta } = o);
          kok.classList.toggle('soluk', o.soluk);
          const adres = o.ikon && gorselAdresi(SEKME_IKONU[o.ikon as Sekme]);
          const img = kok.querySelector('img')!;
          if (adres && img.dataset['ikon'] !== o.ikon) {
            img.src = adres;
            img.dataset['ikon'] = o.ikon!;
          }
        }
        yaz(sayi, nokta ? '•' : n > 99 ? '99+' : String(n));
        sayi.hidden = !bildirim || (n === 0 && !nokta);
      }
      satirlariYaz();
    },
    gizle(yeni) {
      if (yeni.join() === gizli.join() && gizli.length) return;
      gizli = yeni;
      for (const { ad, kok } of dugmeler) kok.hidden = grupMu(ad) ? gorunenler(ad).length === 0 : gizli.includes(ad as Sekme);
      if (acik) kapat();
    },
  };
}
