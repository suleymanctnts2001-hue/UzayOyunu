import { sayiYaz, type Cevir, type Dil } from '../dil';
import { odulKartNadirligi, type EtkinlikKarti } from '../mantik/dunyaEtkinligi';
import { el, resim, type Cocuk } from './envanter/el';
import { odulParcalari } from './envanter/odul';

/** Sonuç kartı bu kadar saniye sonra kendiliğinden kapanır, ödül kartı "Al" denene kadar durur. */
const SONUC_SURESI = 20;
let kapatici: ReturnType<typeof setTimeout> | undefined;

/** Dünya Bossu'nun şeridin üstündeki kartı: saldırının sonucu ya da haftanın ödülü. */
export function etkinlikKartiniGoster(kutu: HTMLElement, kart: EtkinlikKarti | null, t: Cevir, dil: Dil): void {
  clearTimeout(kapatici);
  kutu.hidden = !kart;
  if (!kart) return;
  const kapat = (al: boolean) => {
    clearTimeout(kapatici);
    kutu.hidden = true;
    window.serit.etkinlikKartiKapat(al);
  };
  const baslik = (yazi: string) => el('h3', {}, resim('yildiz_yiyen/amblem.png'), yazi);
  const deger = (yazi: string, x: string) => el('span', { className: 'deger' }, el('b', {}, x), el('small', {}, yazi));
  let icerik: Cocuk[];
  if (kart.tur === 'sonuc') {
    const { hasar, sira, hak, kesildi } = kart.sonuc;
    icerik = [
      baslik(t(kesildi > 0 ? 'etkinlik.kartKesildi' : 'etkinlik.sureBitti')),
      el('div', {}, deger(t('etkinlik.kartHasar'), sayiYaz(hasar, dil)), sira !== null && deger(t('etkinlik.kartSira'), String(sira)), hak !== null && deger(t('etkinlik.kartHak'), String(hak))),
      hak === null && el('small', {}, t('etkinlik.kartGonderilecek')),
      el('button', { onclick: () => kapat(false) }, t('etkinlik.tamam')),
    ];
    kapatici = setTimeout(() => kapat(false), SONUC_SURESI * 1000);
  } else {
    const { odul } = kart;
    const unvan = odul.sira <= 3 ? (odul.sira as 1 | 2 | 3) : null;
    icerik = [
      baslik(`${t('etkinlik.kartOdul')} · ${t('etkinlik.kartSiran', { n: odul.sira })}`),
      el('div', {}, ...odulParcalari({ ...odul, kartNadirligi: odulKartNadirligi(odul.sira), altinYazi: !!odul.altin && sayiYaz(odul.altin, dil) }), unvan && el('span', { className: 'sus' }, t('etkinlik.unvani', { unvan: t(`etkinlik.unvan${unvan}`) }), el('small', {}, t(`etkinlik.iz${unvan}`))),
        odul.rozet === true && el('span', { className: 'sus' }, t('etkinlik.rozet'), el('small', {}, t('etkinlik.rozetAciklama')))),
      odul.filoSira !== undefined && el('small', {}, t(odul.filoSira <= 3 ? 'etkinlik.kartFiloCerceve' : 'etkinlik.kartFilo', { n: odul.filoSira })),
      kart.sigmaz && el('small', {}, t('etkinlik.kartYer')),
      el('button', { onclick: () => kapat(true) }, t('etkinlik.al')),
    ];
  }
  kutu.replaceChildren(...icerik.filter((x): x is Node => x instanceof Node));
}
