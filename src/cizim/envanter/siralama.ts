import { BOLUM_SAYISI, bolumAdi, bolumBul } from '../../mantik/bolum';
import type { Sinif } from '../../mantik/kayit';
import { haftalikMi, sinifliMi, TABLOLAR, type Satir, type SiralamaCevabi, type SiralamaIstegi, type Tablo } from '../../mantik/siralama';
import type { Anahtar, Cevir, Dil } from '../../dil';
import siralamaVerisi from '../../veri/siralama.json';
import siniflar from '../../veri/siniflar.json';
import { gorselAdresi } from '../gorseller';
import { zorlukSimgesi } from '../zorluk';
import { terfiVar } from '../../mantik/reset';
import { rutbeAdi, rutbeGorseli } from '../rutbe';
import { el, resim, type Cocuk } from './el';
import { filoEtiketi, stilliAd } from './filoEkrani';

export interface SiralamaArayuzu {
  istek: SiralamaIstegi;
  cevap: SiralamaCevabi | null;
  /** `cevap`ın hangi isteğe ait olduğu ve ne zaman istendiği. */
  gelen: string;
  istenen: string;
  an: number;
  sinifMenusu: boolean;
  /** Arkadaş denemesinde ad kutusu. Yazarken ekran yenilenirse yazı kaybolmasın diye saklanır. */
  isimAcik: boolean;
  isimAlani: HTMLInputElement | null;
  isimHatasi: Anahtar | null;
}
export const yeniSiralamaArayuzu = (): SiralamaArayuzu => ({
  istek: { tablo: 'seviye', hafta: false, arkadaslar: false, sinif: null }, cevap: null, gelen: '', istenen: '', an: 0, sinifMenusu: false, isimAcik: false, isimAlani: null, isimHatasi: null,
});
/** Açık kalan ekran bu kadar milisaniyede bir yenilenir. */
const YENILEME = siralamaVerisi.onbellek * 1000 + 500;

/** Kürsüdeki gemilerin tabanı, yazının yeri ve madalya rengi: birinci, ikinci, üçüncü. Ölçüler kürsü panelinin içidir. */
const KURSU = [
  { x: 350.4, gemi: 127.5, yazi: 171.7, en: 104, renk: '#ffd45a' },
  { x: 173.9, gemi: 151.5, yazi: 184.3, en: 92, renk: '#d0def2' },
  { x: 528.1, gemi: 157.8, yazi: 188.1, en: 92, renk: '#f0a064' },
];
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

const ISIM_HATASI = { alinmis: 'isim.alinmis', gecersiz: 'isim.kural', baglantiYok: 'siralama.sunucuYok' } as const satisfies Record<string, Anahtar>;
/** Arkadaş denemesi: sıralamada görünecek adı sorar. `eski` boşsa ilk giriştir. */
function isimKutusu(t: Cevir, a: SiralamaArayuzu, eski: string, ciz: () => void): HTMLElement {
  const kaydet = async () => {
    const { isimAlani } = a;
    if (!isimAlani || isimAlani.disabled) return;
    isimAlani.disabled = true;
    const sonuc = await window.envanter.isimSec(isimAlani.value);
    isimAlani.disabled = false;
    if (sonuc === 'tamam') Object.assign(a, { isimAcik: false, isimAlani: null, isimHatasi: null, istenen: '', gelen: '' });
    else a.isimHatasi = ISIM_HATASI[sonuc];
    ciz();
  };
  a.isimAlani ??= el('input', { value: eski, maxLength: 16, spellcheck: false, placeholder: t('isim.ornek'), onkeydown: (olay) => { if (olay.key === 'Enter') void kaydet(); } });
  const { isimAlani } = a;
  requestAnimationFrame(() => isimAlani.focus());
  return el('div', { className: 'sisim' }, el('section', { className: 'kutu' },
    el('h2', {}, t('isim.baslik')), el('p', {}, t('isim.aciklama')), isimAlani,
    el('small', { className: a.isimHatasi ? 'hata' : '' }, t(a.isimHatasi ?? 'isim.kural')),
    el('div', {}, el('button', { className: 'dugme kutu', onclick: () => void kaydet() }, t('isim.kaydet')),
      eski !== '' && el('button', { className: 'dugme kutu', onclick: () => { Object.assign(a, { isimAcik: false, isimAlani: null, isimHatasi: null }); ciz(); } }, t('isim.vazgec')))));
}

/** Sıralama ekranı (`dokuman/ARAYUZ.md` 10). */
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
    document.querySelector('.siraListe')?.scrollTo(0, 0);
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
  let etiket = (_s: Satir): Cocuk => null;
  // #yonetici
  etiket = (s) => s.yonetici === true && el('i', { className: 'adminEtiketi' }, t('admin.etiket'));
  // #son
  const avatar = (s: Satir) => s.resim && el('img', { src: s.resim, alt: '', className: 'savatar' });

  // Dünya Bossu unvanı, rozeti ve gemi izi
  const unvanAdi = (s: Satir) => (s.unvan ? t(`etkinlik.unvan${s.unvan as 1 | 2 | 3}`) : '');
  const iz = (s: Satir) => (s.unvan ? ` diz iz${s.unvan}` : '');
  const rozeti = (s: Satir) => s.rozet === true && el('span', { className: 'drozet', title: t('etkinlik.rozet') }, resim('yildiz_yiyen/amblem.png'));
  const susu = (s: Satir): Cocuk[] => [rozeti(s), s.korsan === true && el('small', { className: 'sunvan korsanUnvani' }, t('korsan.unvan')), !!s.unvan && el('small', { className: `sunvan iz${s.unvan}`, title: unvanAdi(s) }, unvanAdi(s))];

  const kategoriler = TABLOLAR.filter((x) => x !== 'rutbe' || terfiVar()).map((x) => el('button', {
    className: `kutu${x === tablo ? ' secili' : ''}`, ariaPressed: String(x === tablo), onclick: () => sec({ tablo: x }),
  }, resim(`siralama_ekrani/ikonlar/${x}.png`), ad(x)));

  const suzgec = (yazi: Anahtar, secili: boolean, acik: boolean, onclick: () => void) =>
    el('button', { className: `kutu${secili ? ' secili' : ''}`, disabled: !acik, ariaPressed: String(secili), onclick }, t(yazi));
  const sinifAcik = !istek.hafta && sinifliMi(tablo);
  const suzgecler = el('div', { className: 'ssuzgecler' },
    suzgec('siralama.buHafta', istek.hafta, haftalikMi(tablo), () => sec({ hafta: true })),
    suzgec('siralama.tumZamanlar', !istek.hafta, true, () => sec({ hafta: false })), el('i'),
    suzgec('siralama.herkes', !istek.arkadaslar, true, () => sec({ arkadaslar: false })),
    suzgec('siralama.arkadaslar', istek.arkadaslar, true, () => sec({ arkadaslar: true })),
    el('button', { className: 'dugme kutu', disabled: !sinifAcik, onclick: () => { a.sinifMenusu = !a.sinifMenusu; ciz(); } },
      t('siralama.sinif', { sinif: istek.sinif ? t(`sinif.${istek.sinif}`) : t('siralama.hepsi') })),
    a.sinifMenusu && sinifAcik && el('div', { className: 'smenu kutu' },
      ...[null, ...siniflari].map((s) => el('button', { className: istek.sinif === s ? 'secili' : '', onclick: () => sec({ sinif: s }) }, s ? t(`sinif.${s}`) : t('siralama.hepsi')))));

  const satirlar = cevap?.satirlar ?? [];
  const kursu = el('section', { className: 'skursu kutu' }, el('div', { stil: `background-image:url("${gorselAdresi('siralama_ekrani/pencere.png')}")` }),
    ...satirlar.slice(0, 3).flatMap((s, i): Cocuk[] => {
      const { x, gemi, yazi, en, renk } = KURSU[i]!;
      const g = gemiResmi(s);
      g.style.width = `${en}px`;
      return [
        el('div', { className: 'skursuGemi', stil: `left:${x}px;top:${gemi}px;--m:${renk}` }, el('b', {}, String(s.sira)), el('span', { className: iz(s), title: unvanAdi(s) }, g)),
        el('div', { className: `skursuYazi${benMi(s) ? ' ben' : ''}`, stil: `left:${x}px;top:${yazi}px;--m:${renk}` },
          el('span', {}, s.ek && resim(rutbeGorseli(s.ek.rutbe)), avatar(s), filoEtiketi(s.etiket, s.stil, true), stilliAd('em', adi(s), s.adStil, true), etiket(s), rozeti(s)), el('b', {}, ...deger(s))),
      ];
    }));

  const rutbeVeSinif = (s: Satir): Cocuk[] => s.ek ? [
    el('span', { className: 'srutbe' }, resim(rutbeGorseli(s.ek.rutbe)), rutbeAdi(s.ek.rutbe, t)),
    el('span', { className: 'srutbe ssinif' }, resim(`sembol/sinif_${s.ek.sinif}.png`), t(`sinif.${s.ek.sinif}`)),
  ] : [];
  const satir = (s: Satir) => el('div', { className: `ssatir kutu${benMi(s) ? ' ben' : ''}` },
    el('b', { className: 'ssira' }, String(s.sira)), el('span', { className: `sgemi${iz(s)}` }, gemiResmi(s)),
    el('span', { className: 'sad' }, avatar(s), filoEtiketi(s.etiket, s.stil), stilliAd('em', adi(s), s.adStil), etiket(s), ...susu(s)), ...rutbeVeSinif(s), el('b', { className: 'sdeger' }, ...deger(s)));
  const yok = cevap?.durum === 'baglantiYok';
  const yokYazisi = cevap?.isim === undefined ? 'siralama.baglantiYok' : cevap.isim === '' ? 'isim.baslik' : 'siralama.sunucuYok';
  const bosluk = !cevap ? t('siralama.yukleniyor') : yok ? t(yokYazisi) : satirlar.length === 0 ? t('siralama.bos') : null;

  const ben = cevap?.ben ?? null;
  const degisim = cevap?.degisim ?? 0;
  const benimSiram = el('section', { className: `sben kutu${ben ? '' : ' yok'}` }, ...(ben ? [
    el('div', { className: 'ssira' }, el('b', {}, String(ben.sira)), el('small', {}, t('siralama.seninSiran'))),
    el('span', { className: `sgemi${iz(ben)}` }, gemiResmi(ben)), el('span', { className: 'sad' }, avatar(ben), filoEtiketi(ben.etiket, ben.stil, true), stilliAd('em', adi(ben), ben.adStil, true), etiket(ben), ...susu(ben)), ...rutbeVeSinif(ben),
    el('div', { className: 'sdeger' }, el('b', {}, ...deger(ben)),
      degisim !== 0 && el('small', { className: degisim > 0 ? 'arti' : 'eksi' }, degisim > 0 ? t('siralama.yukseldin', { n: degisim }) : t('siralama.dustun', { n: -degisim }))),
  ] : [el('p', {}, !cevap ? t('siralama.yukleniyor') : t(yok ? yokYazisi : 'siralama.degilsin'))]));

  return el('div', { className: 'siralamaEkrani' },
    el('nav', {}, ...kategoriler), kursu, suzgecler,
    el('div', { className: 'siraListe' }, ...(bosluk ? [el('p', {}, bosluk)] : satirlar.slice(3).map(satir))),
    benimSiram,
    !!cevap?.isim && el('button', { className: 'dugme kutu sisimDugme', onclick: () => { a.isimAcik = true; ciz(); } }, t('isim.degistir', { ad: cevap.isim })),
    cevap?.isim !== undefined && (cevap.isim === '' || a.isimAcik) && isimKutusu(t, a, cevap.isim, ciz));
}
