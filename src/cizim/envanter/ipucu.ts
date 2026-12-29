import type { Anahtar, Cevir, Dil } from '../../dil';
import ekonomi from '../../veri/ekonomi.json';
import veri from '../../veri/esyalar.json';
import type { Yuva } from '../../mantik/esya';
import type { Materyal } from '../../mantik/ekonomi';
import { el } from './el';

/** Görselin dosya adından kaynağın kimliği (`el.ts` `resim`). */
const MATERYAL: Record<string, Materyal> = { disli: 'disli', kristal_mavi: 'kristalMavi', kristal_mor: 'kristalMor', veri_karti: 'veriKarti' };
const BEKLEME = 220;

/** İlk satır başlıktır, `Ad: yazı` satırlarının adı renkli çıkar. */
export function kaynakYazisi(t: Cevir, kaynak: string): string | null {
  const satirlar = (ad: Anahtar, ise: string, nereden: string) => [t(ad), `${t('kart.neIseYarar')}: ${ise}`, `${t('kart.nereden')}: ${nereden}`].join('\n');
  if (kaynak === 'altin') return satirlar('materyal.altin', t('kaynakIse.altin'), t('kaynakNereden.altin'));
  if (kaynak === 'yasam_ozu') {
    const { seviyeOzu, resetOzu, boss } = ekonomi;
    return satirlar('hayat.oz', t('kaynakIse.oz'), t('kaynakNereden.oz', { seviye: seviyeOzu, orta: boss.ortaboss.ilkOz, ana: boss.boss.ilkOz, terfi: resetOzu }));
  }
  const ad = MATERYAL[kaynak];
  return ad ? satirlar(`materyal.${ad}`, t(`materyalIse.${ad}`, { adet: veri.birlestirmeKristali.yerBasina }), t(`materyalNereden.${ad}`)) : null;
}

/** Yuvanın adı, verdiği özellikler ve parçanın nereden geldiği. */
export function yuvaYazisi(t: Cevir, yuva: Yuva): string {
  const parca = veri.parcalar[yuva] as { duz?: object; oran?: object };
  const verir = Object.keys({ ...parca.duz, ...parca.oran }).map((ad) => t(`ozellik.${ad}` as Anahtar)).join(', ');
  return `${t(`yuva.${yuva}`)}\n${t('ipucu.yuva', { verir })}`;
}

/** Fare bir şeyin üstünde durunca açıklamasını gösterir. Yazı `title`dan ya da içindeki kaynak görselinden gelir. */
export function ipucuKur(kok: HTMLElement, t: Cevir, dil: Dil): void {
  const kutu = el('div', { className: 'ipucuKutusu', hidden: true });
  kutu.lang = dil;
  document.body.append(kutu);
  let hedef: HTMLElement | null = null;
  let metin = '';
  let fare = { x: -1, y: -1 };
  let sayac = 0;

  const yaziBul = (e: Element | null): [HTMLElement, string] | null => {
    for (let x = e as HTMLElement | null; x && x !== document.body; x = x.parentElement) {
      if (x.title) { // Tarayıcının kendi kutusu da çıkmasın
        x.dataset['ipucu'] = x.title;
        x.removeAttribute('title');
      }
      const yazi = x.dataset['ipucu'];
      const gorseller = x.dataset['kaynak'] ? [x] : [...x.children].filter((y): y is HTMLElement => y instanceof HTMLElement && !!y.dataset['kaynak']);
      const kaynak = gorseller.length === 1 ? kaynakYazisi(t, gorseller[0]!.dataset['kaynak']!) : null;
      // Yazı yalnızca kaynağın adıysa açıklaması gösterilir
      if (kaynak && (!yazi || kaynak.startsWith(`${yazi}\n`))) return [x, kaynak];
      if (yazi) return [x, yazi];
    }
    return null;
  };
  const gizle = () => {
    clearTimeout(sayac);
    hedef = null;
    kutu.hidden = true;
  };
  const goster = (yazi: string) => {
    const [ilk, ...kalan] = yazi.split('\n');
    kutu.replaceChildren(el('b', {}, ilk!), ...kalan.map((s) => {
      const i = s.indexOf(': ');
      return el('p', {}, ...(i > 0 && i < 20 && !/^\d/.test(s) ? [el('em', {}, s.slice(0, i)), s.slice(i + 1)] : [s]));
    }));
    kutu.hidden = false;
    const oran = Number(kok.style.zoom) || 1;
    kutu.style.zoom = String(oran);
    const [en, boy] = [kutu.offsetWidth, kutu.offsetHeight];
    const [x, y] = [fare.x / oran, fare.y / oran];
    const sol = Math.max(6, Math.min(innerWidth / oran - en - 6, x + 14));
    kutu.style.left = `${sol}px`;
    kutu.style.top = `${y + 20 + boy > innerHeight / oran - 6 ? Math.max(6, y - boy - 10) : y + 20}px`;
  };
  const bak = (e: Element | null) => {
    const bulunan = yaziBul(e);
    if (!bulunan) return gizle();
    if (bulunan[0] === hedef && bulunan[1] === metin) return;
    const acikti = !kutu.hidden;
    gizle();
    [hedef, metin] = bulunan;
    if (acikti) goster(bulunan[1]);
    else sayac = window.setTimeout(() => goster(bulunan[1]), BEKLEME);
  };
  window.addEventListener('pointermove', (olay) => {
    fare = { x: olay.clientX, y: olay.clientY };
    if (olay.buttons) gizle();
    else bak(olay.target as Element);
  });
  window.addEventListener('pointerdown', gizle, true);
  window.addEventListener('blur', gizle);
  document.documentElement.addEventListener('pointerleave', gizle);
  window.addEventListener('wheel', gizle, { passive: true });
  // Pencere yeniden çizilince altındaki öğe değişir, açıklama kapanmadan tazelenir
  setInterval(() => { if (hedef && !hedef.isConnected) bak(document.elementFromPoint(fare.x, fare.y)); }, 250);
}
