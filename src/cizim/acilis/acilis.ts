import { cevirici, dilSec } from '../../dil';
import { AcilisAkisi, type YuklemeDurumu } from '../../mantik/acilis';
import type { AcilisKoprusu } from '../../pencere/kanallar';
import { fareAyarla, fareKur } from '../fare';
import { KISA_SURELER, sahneKur, SURELER } from './sahne';

declare global {
  interface Window {
    acilis: AcilisKoprusu;
  }
}

const sorgu = new URLSearchParams(location.search);
const dil = dilSec(sorgu.get('dil') ?? 'en');
const t = cevirici(dil);
const animasyon = sorgu.get('animasyon') !== '0';
const kopru = window.acilis;
let durum: YuklemeDurumu = { oran: 0, bitti: false, indirme: null, kurulum: false, hata: null };
const akis = new AcilisAkisi(animasyon ? SURELER : KISA_SURELER);
const hataKutusu = document.querySelector<HTMLElement>('#hata')!;

const oge = <K extends keyof HTMLElementTagNameMap>(ad: K, metin: string, tikla?: () => void) => Object.assign(document.createElement(ad), { textContent: metin, onclick: tikla ?? null });
kopru.durumGelince((yeni) => {
  durum = yeni;
  hataKutusu.hidden = yeni.hata === null;
  if (yeni.hata === null) return;
  const dugmeler = document.createElement('div');
  dugmeler.append(oge('button', t('acilis.yenidenDene'), kopru.yeniden), oge('button', t('dugme.kapat'), kopru.kapat));
  hataKutusu.replaceChildren(oge('h1', t('acilis.hata')), oge('p', t('acilis.hataBilgi')), oge('small', yeni.hata), dugmeler);
});
window.addEventListener('pointerdown', () => { if (durum.hata === null) akis.gec(); });
window.addEventListener('keydown', (olay) => {
  if (olay.key !== 'Escape') return;
  if (durum.hata === null) akis.gec();
  else kopru.kapat();
});

async function basla(): Promise<void> {
  const tuval = document.querySelector<HTMLCanvasElement>('#tuval')!;
  const c = tuval.getContext('2d', { alpha: false })!;
  void fareKur();
  fareAyarla(sorgu.get('fare') !== '0');
  const boyutla = () => {
    const kat = Math.min(devicePixelRatio, 2);
    [tuval.width, tuval.height] = [Math.round(innerWidth * kat), Math.round(innerHeight * kat)];
  };
  boyutla();
  window.addEventListener('resize', boyutla);
  const ciz = await sahneKur({ dil, t, animasyon, sade: sorgu.get('sade') === '1' });
  // #gelistirici
  Object.assign(window, { acilisKaresi: (an: number, dolum: number, patlamaAni: number | null, kapanmaAni: number | null) => { // Örnekle aynı anı karşılaştırmak için
    durdu = true;
    ciz(c, an, Object.assign(new AcilisAkisi(SURELER), { dolum, patlamaAni, kapanmaAni }));
  } });
  // #son
  let durdu = false;
  let ilk: number | null = null;
  const yurut = (): number => {
    ilk ??= performance.now() - (sorgu.get('suren') === '1' ? 6000 : 0);
    const an = (performance.now() - ilk) / 1000;
    akis.guncelle(an, durum);
    if (!durdu && akis.kararma(an) >= 1) {
      durdu = true;
      kopru.bitti();
    }
    return an;
  };
  const kare = () => {
    if (durdu) return;
    ciz(c, yurut(), akis, durum.indirme, durum.kurulum);
    requestAnimationFrame(kare);
  };
  kopru.hazir();
  requestAnimationFrame(kare);
  // Pencere başka pencerenin arkasındayken çizim durur, akış durmasın
  setInterval(() => { if (!durdu && document.hidden) yurut(); }, 200);
}
void basla().catch((hata: unknown) => {
  console.error('Açılış ekranı çizilemedi:', hata);
  kopru.bitti(); // Oyun yine de açılsın
});
