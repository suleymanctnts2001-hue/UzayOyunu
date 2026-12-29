import { BOLUM_SAYISI, bolumAdi, bolumBul } from '../../mantik/bolum';
import type { Sinif } from '../../mantik/kayit';
import { haftalikMi, sinifliMi, TABLOLAR, type Satir, type SiralamaCevabi, type SiralamaIstegi, type Tablo } from '../../mantik/siralama';
import type { Anahtar, Cevir, Dil } from '../../dil';
import siralamaVerisi from '../../veri/siralama.json';
import siniflar from '../../veri/siniflar.json';
import Y from '../../../gorseller/siralama_ekrani/yerlesim.json';
import { gorselAdresi } from '../gorseller';
import { zorlukSimgesi } from '../zorluk';
import { rutbeAdi, rutbeGorseli } from '../rutbe';
import { el, resim, type Cocuk } from './el';

export interface SiralamaArayuzu {
  istek: SiralamaIstegi;
  cevap: SiralamaCevabi | null;
  /** `cevap`ın hangi isteğe ait olduğu ve ne zaman istendiği. */
  gelen: string;
  istenen: string;
  an: number;
  sinifMenusu: boolean;
}
export const yeniSiralamaArayuzu = (): SiralamaArayuzu => ({
  istek: { tablo: 'seviye', hafta: false, arkadaslar: false, sinif: null }, cevap: null, gelen: '', istenen: '', an: 0, sinifMenusu: false,
});
/** Açık kalan ekran bu kadar milisaniyede bir yenilenir. */
const YENILEME = siralamaVerisi.onbellek * 1000 + 500;

// Bütün ölçüler 1536×1024'lük pencere.png pikselidir.
const yer = (x: number, y: number, en: number, boy: number) => `left:${x}px;top:${y}px;width:${en}px;height:${boy}px;`;
const nokta = ([x, y]: readonly number[]) => `left:${x}px;top:${y}px;`;
const RENKLER = Object.entries(Y.renk).map(([ad, renk]) => `--${ad}:${renk}`).join(';');
const MADALYA = ['altin', 'gumus', 'bronz'] as const;
/** Kürsüdeki gemilerin genişliği, birinciden üçüncüye. */
const KURSU_GEMISI = [190, 162, 162];
const siniflari = Object.keys(siniflar) as Sinif[];

const gemiResmi = (s: Satir) => resim((s.ek && siniflar[s.ek.gemi]?.gorselYan) || siniflar.avci.gorselYan);
/** Ek verisi bozuk ya da eski olan satırda değer puandan bulunur. */
const gercekDeger = (tablo: Tablo, s: Satir) =>
  s.ek?.deger ?? (tablo === 'altin' ? s.puan * siralamaVerisi.altinBoleni : ['seviye', 'bolum', 'rutbe'].includes(tablo) ? Math.floor(s.puan / 1000) : s.puan);

export function degerYaz(tablo: Tablo, x: number, t: Cevir, dil: Dil): string {
  const tam = (n: number) => Math.floor(n).toLocaleString(dil);
  switch (tablo) {
    case 'seviye': return t('bilgi.seviye', { n: x });
    case 'bolum': return bolumAdi(Math.max(0, Math.min(BOLUM_SAYISI, x) - 1), t);
    case 'sure': return x >= 3600 ? t('siralama.saat', { n: tam(x / 3600) }) : t('sure.dakika', { dakika: Math.floor(x / 60) });
    case 'rutbe': return rutbeAdi(x, t);
    case 'hizli_boss': {
      const sn = (n: number) => n.toLocaleString(dil, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return x >= 60_000 ? t('siralama.dakikaSaniye', { dk: Math.floor(x / 60_000), sn: sn((x % 60_000) / 1000) }) : t('siralama.saniye', { sn: sn(x / 1000) });
    }
    default: return tam(x);
  }
}

export function siralamaPaneli(t: Cevir, dil: Dil, a: SiralamaArayuzu, ciz: () => void): HTMLElement {
  const { istek } = a;
  const anahtar = JSON.stringify(istek);
  if (a.istenen !== anahtar || Date.now() - a.an > YENILEME) {
    a.istenen = anahtar;
    a.an = Date.now();
    void window.envanter.siralama(istek).then((cevap) => {
      if (a.istenen !== anahtar || !cevap) return; // Bu sırada başka liste seçildi
      a.cevap = cevap;
      a.gelen = anahtar;
      ciz();
    });
  }
  const cevap = a.gelen === anahtar ? a.cevap : null;
  const sec = (yeni: Partial<SiralamaIstegi>) => {
    Object.assign(istek, yeni);
    if (!haftalikMi(istek.tablo)) istek.hafta = false;
    if (istek.hafta || !sinifliMi(istek.tablo)) istek.sinif = null;
    a.sinifMenusu = false;
    document.querySelector('.sliste')?.scrollTo(0, 0);
    ciz();
  };
  const { tablo } = istek;
  const ad = (x: Tablo) => t(`siralama.${x}` as Anahtar);
  const deger = (s: Satir): Cocuk[] => {
    const x = gercekDeger(tablo, s);
    // Bölüm tablosunda zorluğun simgesi de görünür
    return [tablo === 'bolum' && resim(zorlukSimgesi(bolumBul(Math.max(0, Math.min(BOLUM_SAYISI, x) - 1)).zorluk), 'zkucuk'), degerYaz(tablo, x, t, dil)];
  };
  const benMi = (s: Satir) => s.id === cevap?.benimId;
  const adi = (s: Satir) => s.ad || t(benMi(s) ? 'siralama.sen' : 'siralama.adsiz');
  const avatar = (s: Satir) => s.resim && el('img', { src: s.resim, alt: '', className: 'savatar' });

  const k = Y.kategoriler;
  const kategoriler = k.liste.map(({ kod }, i) => {
    const x = TABLOLAR.find((z) => z === kod)!;
    return el('button', {
      className: `s4 skategori${x === tablo ? ' secili' : ''}`, stil: yer(k.x, k.y + i * k.aralik, k.w, k.h), onclick: () => sec({ tablo: x }),
    }, resim(`siralama_ekrani/ikonlar/${kod}.png`), ad(x));
  });

  const f = Y.filtreler;
  const suzgec = (sol: number, en: number, yazi: Anahtar, secili: boolean, acik: boolean, onclick: () => void) =>
    el('button', { className: `s4 ssuzgec${secili ? ' secili' : ''}`, stil: yer(sol, f.y, en, f.h), disabled: !acik, onclick }, t(yazi));
  const sinifAcik = !istek.hafta && sinifliMi(tablo);
  const suzgecler = [
    suzgec(f.x, 112, 'siralama.buHafta', istek.hafta, haftalikMi(tablo), () => sec({ hafta: true })),
    suzgec(f.x + 118, 161, 'siralama.tumZamanlar', !istek.hafta, true, () => sec({ hafta: false })),
    suzgec(f.x + 324, 99, 'siralama.herkes', !istek.arkadaslar, true, () => sec({ arkadaslar: false })),
    suzgec(f.x + 429, 131, 'siralama.arkadaslar', istek.arkadaslar, true, () => sec({ arkadaslar: true })),
    el('button', { className: 'ssinif', stil: `right:${1536 - 1496}px;top:${f.y}px;height:${f.h}px`, disabled: !sinifAcik, onclick: () => { a.sinifMenusu = !a.sinifMenusu; ciz(); } },
      t('siralama.sinif', { sinif: istek.sinif ? t(`sinif.${istek.sinif}`) : t('siralama.hepsi') }), el('i', {}, '▼')),
    a.sinifMenusu && sinifAcik && el('div', { className: 's4 smenu', stil: `right:${1536 - 1496}px;top:${f.y + f.h + 4}px` },
      ...[null, ...siniflari].map((s) => el('button', { className: istek.sinif === s ? 'secili' : '', onclick: () => sec({ sinif: s }) }, s ? t(`sinif.${s}`) : t('siralama.hepsi')))),
  ];

  const satirlar = cevap?.satirlar ?? [];
  const kursu = satirlar.slice(0, 3).flatMap((s, i): Cocuk[] => {
    const { gemi_taban: taban, yazi_merkez: merkez } = Y.kursu[String(i + 1) as '1' | '2' | '3'];
    const gemi = gemiResmi(s);
    gemi.style.width = `${KURSU_GEMISI[i]}px`;
    const renk = `color:var(--${MADALYA[i]})`;
    return [
      el('div', { className: 'skursuGemi', stil: nokta(taban) }, el('b', { stil: renk }, `${s.sira}.`), gemi),
      el('div', { className: `skursuYazi${benMi(s) ? ' ben' : ''}`, stil: nokta(merkez) },
        el('span', {}, s.ek && resim(rutbeGorseli(s.ek.rutbe)), avatar(s), el('em', {}, adi(s))), el('b', { stil: renk }, ...deger(s))),
    ];
  });

  const { liste: l, benim_siram: b } = Y;
  const sut = l.sutun_x;
  const rutbeVeSinif = (s: Satir, x: number): Cocuk[] => s.ek ? [
    el('span', { className: 'srutbe', stil: `left:${sut.rutbe - x}px` }, resim(rutbeGorseli(s.ek.rutbe)), rutbeAdi(s.ek.rutbe, t)),
    el('span', { className: 'srutbe', stil: `left:${sut.sinif - x - 4}px` }, resim(`sembol/sinif_${s.ek.sinif}.png`), t(`sinif.${s.ek.sinif}`)),
  ] : [];
  const satir = (s: Satir) => el('div', { className: `s4 ssatir${benMi(s) ? ' ben' : ''}`, stil: `height:${l.satir}px;margin-bottom:${l.aralik - l.satir}px` },
    el('b', { className: 'ssira', stil: `left:${sut.sira - l.x}px` }, String(s.sira)),
    el('span', { className: 'sgemi', stil: `left:${sut.gemi - l.x}px` }, gemiResmi(s)),
    el('span', { className: 'sad', stil: `left:${sut.oyuncu - l.x}px` }, avatar(s), el('em', {}, adi(s))),
    ...rutbeVeSinif(s, l.x), el('b', { className: 'sdeger' }, ...deger(s)));
  const baslik = (x: number, yazi: string, sinif = '') => el('span', { className: `sbaslik ${sinif}`, stil: `left:${x}px` }, yazi);
  const yok = cevap?.durum === 'baglantiYok';
  const bosluk = !cevap ? t('siralama.yukleniyor') : yok ? t('siralama.baglantiYok') : satirlar.length === 0 ? t('siralama.bos') : null;

  const ben = cevap?.ben ?? null;
  const degisim = cevap?.degisim ?? 0;
  const benimSiram = el('div', { className: 'sben', stil: yer(b.x, b.y, b.w, b.h) }, ...(ben ? [
    el('div', { className: 'sbenSira' }, el('b', {}, String(ben.sira)), el('small', {}, t('siralama.seninSiran'))),
    el('span', { className: 'sgemi', stil: `left:${194 - b.x}px` }, gemiResmi(ben)),
    el('span', { className: 'sad', stil: `left:${275 - b.x}px` }, avatar(ben), el('em', {}, adi(ben))),
    ...rutbeVeSinif(ben, b.x),
    el('div', { className: 'sbenDeger' }, el('b', {}, ...deger(ben)),
      degisim !== 0 && el('small', { className: degisim > 0 ? 'arti' : 'eksi' }, degisim > 0 ? t('siralama.yukseldin', { n: degisim }) : t('siralama.dustun', { n: -degisim }))),
  ] : [el('p', {}, !cevap ? t('siralama.yukleniyor') : t(yok ? 'siralama.baglantiYok' : 'siralama.degilsin'))]));

  return el('section', { className: 'siralamaEkrani', stil: `background-image:url("${gorselAdresi('siralama_ekrani/pencere.png')}");${RENKLER}` },
    el('div', { className: 'spencereAdi', stil: nokta(Y.baslik_merkez) }, resim('menu/siralama.png'), t('sekme.siralama')),
    ...kategoriler, ...kursu, ...suzgecler,
    baslik(sut.sira, t('siralama.sira'), 'orta'), baslik(sut.oyuncu, t('siralama.oyuncu')), baslik(sut.rutbe, t('siralama.rutbeBaslik')), baslik(sut.sinif, t('siralama.sinifBaslik')),
    el('span', { className: 'sbaslik', stil: `right:${1536 - sut.puan_sag}px` }, ad(tablo)),
    el('div', { className: 'sliste', stil: yer(l.x, l.y, l.w + 10, l.aralik * l.gorunen) }, ...(bosluk ? [el('p', {}, bosluk)] : satirlar.slice(3).map(satir))),
    benimSiram);
}
