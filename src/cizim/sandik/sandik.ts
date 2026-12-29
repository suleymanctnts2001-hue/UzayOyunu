import { cevirici, dilSec } from '../../dil';
import { SandikEkrani } from '../sandikEkrani';
import { fareKur } from '../fare';

/** Şeritteki sandığa basılınca, envanter açılmadan savaşın üstünde çıkan küçük pencere. */
const dil = dilSec(new URLSearchParams(location.search).get('dil') ?? 'en');
document.documentElement.lang = dil;
const kok = document.querySelector<HTMLElement>('#kok')!;
const ekran = new SandikEkrani(kok, cevirici(dil), (ad) => window.envanter.dugmeSesi(ad), false);
const olcekle = () => (kok.style.zoom = String(innerHeight / kok.offsetHeight));
olcekle();
window.addEventListener('resize', olcekle);
window.addEventListener('keydown', (olay) => { if (olay.key === 'Escape') ekran.kapat(); });
void fareKur();

window.envanter.sandikGelince(({ tur, efektAzalt, sarsinti, adet }) => {
  if (ekran.acik) return;
  let kalan = adet;
  void ekran.oynat({
    tur, ayar: { efektAzalt, sarsinti },
    ac: async () => {
      const sonuc = await window.envanter.komut({ tur: 'sandikAc', sandik: tur });
      if (!sonuc.tamam || !sonuc.esya) return null;
      kalan--;
      return { esya: sonuc.esya, materyal: sonuc.materyal ?? {} };
    },
    kaldi: () => kalan > 0,
    kapaninca: () => window.envanter.sandikKapandi(),
  });
});
void ekran.hazirla().then(() => window.envanter.sandikHazir());
