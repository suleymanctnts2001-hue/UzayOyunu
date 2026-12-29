import { cevirici, dilSec, yuzdeYaz } from '../dil';
import { cerceveYolu, yuklenen } from './gorseller';
import type { Goruntu } from '../mantik/oyun';
import type { PanelParcasi } from './oyuncuPaneli';
import { beklemeYazisi, yetenekAciklamasi } from './yetenekYazisi';
import { VARSAYILAN_AYARLAR } from '../mantik/ayarlar';
import type { Bildirimler } from '../mantik/oyun';
import { MENU_SEKMELERI, type SeritKoprusu } from '../pencere/kanallar';
import { el, resim } from './envanter/el';
import { SEKME_IKONU } from './sekmeler';
import ayar from '../veri/serit.json';
import { fareAyarla, fareKur } from './fare';
import { Filo } from './filo';
import { SavasCizimi } from './savasCizimi';
import { SesCalar } from './ses';
import { kareSesleri, muzikSec } from '../mantik/sesler';
import { surukleyiciKur } from './surukleme';

declare global {
  interface Window {
    serit: SeritKoprusu;
  }
}

const sorgu = new URLSearchParams(location.search);
const dil = dilSec(sorgu.get('dil') ?? 'en');
const kareHizi = Number(sorgu.get('kare')) || VARSAYILAN_AYARLAR.kareHizi;
const t = cevirici(dil);
const ses = new SesCalar();

/** Savaş alanının altındaki çubuk, ana pencerenin bölümlerini açar. */
function menuKur(): (b: Bildirimler | null) => void {
  const sayilar: Partial<Record<string, HTMLElement>> = {};
  const dugmeler = MENU_SEKMELERI.map((s) => {
    const sayi = (sayilar[s] = el('i', { hidden: true }));
    const dugme = el('button', { onclick: () => {
      ses.cal({ ad: 'dugme' });
      window.serit.tikla(s);
    } }, resim(SEKME_IKONU[s]), el('span', {}, t(`sekme.${s}`)), sayi);
    dugme.classList.add(s);
    // #yonetici
    if (s === 'admin') { // Yalnızca simgesi, yalnızca yetkisi olana görünür
      dugme.hidden = true;
      dugme.style.flex = '0 0 28px';
      dugme.querySelector('span')!.style.display = 'none';
    }
    // #son
    return [s, dugme] as const;
  });
  document.querySelector('#menu')!.append(...dugmeler.map(([, d]) => d));
  window.serit.acikSekmeGelince((acik) => dugmeler.forEach(([s, d]) => d.classList.toggle('acik', s === acik || (s === 'envanter' && acik === 'steam'))));
  return (b) => {
    for (const ad of ['envanter', 'yetenek', 'hayat', 'uretim'] as const) {
      const [sayi, n] = [sayilar[ad]!, b?.[ad] ?? 0];
      const metin = n > 99 ? '99+' : String(n);
      if (sayi.textContent !== metin) sayi.textContent = metin;
      sayi.hidden = n === 0;
    }
  };
}

/** İlk satır başlıktır. */
function ipucuYazisi(parca: PanelParcasi, g: Goruntu): string[] {
  if (parca === 'tecrube') return [t('serit.tecrube', { oran: yuzdeYaz(g.seviyeYolu, dil) })];
  if (parca === 'terfi') return [t('reset.acikIpucu')];
  const y = g.yuvalar[parca === 'yetenek0' ? 0 : 1];
  if (y === 'kilitli') return [t('yetenekEkrani.yuvaKilitli')];
  if (!y) return [t('serit.bosYuva')];
  return [t(`yetenek.${y.id}`), yetenekAciklamasi(t, dil, g.sinif, y.id, y.seviye), beklemeYazisi(t, dil, y.id, y.seviye)];
}

const sahneKur = async (olcek: number) => SavasCizimi.yukle(await Filo.yukle(olcek), olcek, t, dil);

void fareKur();
fareAyarla(VARSAYILAN_AYARLAR.oyunFaresi);
let acik = true;
/** Pencere gizlenince Electron sayfaya her zaman haber vermez, çizimi ana süreç durdurur. */
let gorunurluk = (_gorunur: boolean) => {};
window.serit.sesGelince((sesler) => sesler.forEach((s) => ses.cal(s)));
/** Sahne yeniden kurulunca da geçerli kalan efekt ayarı. */
let efektAyari = { efektAzalt: VARSAYILAN_AYARLAR.efektAzalt, sarsinti: VARSAYILAN_AYARLAR.sarsinti };
let bildirimAcik = VARSAYILAN_AYARLAR.menuBildirimleri;
let sahneyiAyarla = () => {};
/** "Sonra" denince kutu bu kadar dakika sonra yeniden çıkar. */
const HATIRLATMA = 30;
let gosterilenSurum: string | null = null;
/** Yeni sürüm inince şeridin üstünde çıkan kutu. */
function guncellemeyiGoster(surum: string | null): void {
  if (!surum || surum === gosterilenSurum) return;
  gosterilenSurum = surum;
  const kutu = document.querySelector<HTMLElement>('#guncelleme')!;
  const guncelle = el('button', { className: 'ana', onclick: () => {
    guncelle.disabled = true; // Kapanana kadar ikinci kez basılmasın
    guncelle.textContent = t('acilis.kuruluyor');
    window.serit.guncelle();
  } }, t('guncelleme.simdi'));
  kutu.replaceChildren(el('div', {}, el('b', {}, t('guncelleme.baslik', { surum })), t('guncelleme.aciklama')), guncelle,
    el('button', { onclick: () => {
      kutu.hidden = true;
      setTimeout(() => (kutu.hidden = false), HATIRLATMA * 60_000);
    } }, t('guncelleme.sonra')));
  kutu.hidden = false;
}
window.serit.ayarGelince((gelen) => {
  guncellemeyiGoster(gelen.guncelleme);
  const { gorunur, efektAzalt, sarsinti, menuBildirimleri, oyunFaresi, guncelleme: _, ...ayari } = gelen;
  // #yonetici
  const adminDugmesi = document.querySelector<HTMLElement>('#menu .admin');
  if (adminDugmesi) adminDugmesi.hidden = !gelen.admin;
  // #son
  fareAyarla(oyunFaresi);
  bildirimAcik = menuBildirimleri;
  ses.ayarla(ayari);
  efektAyari = { efektAzalt, sarsinti };
  sahneyiAyarla();
  if (gorunur === acik) return;
  acik = gorunur;
  ses.gorunurluk(gorunur);
  gorunurluk(gorunur);
});

async function basla(): Promise<void> {
  const tuval = document.querySelector<HTMLCanvasElement>('#tuval')!;
  const c = tuval.getContext('2d')!;
  const menu = document.querySelector<HTMLElement>('#menu')!;
  const ipucu = document.querySelector<HTMLElement>('#ipucu')!;
  const bildirimYaz = menuKur();
  let olcek = 0;
  let sahne: Awaited<ReturnType<typeof sahneKur>> | null = null;
  let dis = new Path2D();
  let cizgi = new Path2D();

  // Ekran ölçeği (%100, %150...) değişirse görseller yeni piksel boyutuna göre yeniden hazırlanır.
  // Şeritten dar ekranda pencere küçülür, içerik de onunla aynı oranda küçülür.
  const boyutla = async () => {
    const daralma = innerWidth / ayar.genislik;
    const oran = Math.abs(daralma - 1) < 0.01 ? 1 : daralma;
    for (const e of [menu, ipucu, document.querySelector<HTMLElement>('#guncelleme')!]) e.style.zoom = String(oran);
    const yeni = window.devicePixelRatio * oran;
    if (yeni === olcek) return;
    olcek = yeni;
    const yeniSahne = await sahneKur(yeni);
    if (yeni !== olcek) return;
    tuval.width = Math.round(ayar.genislik * yeni);
    tuval.height = Math.round(ayar.yukseklik * yeni);
    dis = cerceveYolu(tuval.width, tuval.height, ayar.kesikKose * yeni, 0);
    cizgi = cerceveYolu(tuval.width, tuval.height, ayar.kesikKose * yeni, yeni);
    sahne = yeniSahne;
    sahneyiAyarla();
  };
  sahneyiAyarla = () => sahne?.ayarla(efektAyari);
  window.addEventListener('resize', () => void boyutla());
  yuklenen.degisince = () => window.serit.yukleme(yuklenen.biten, yuklenen.toplam);
  // #gelistirici
  const deneme = sorgu.get('deneme');
  if (deneme === 'hata') throw new Error('Deneme hatası');
  if (deneme?.startsWith('yavas')) await new Promise((r) => setTimeout(r, Number(deneme.slice(5)) * 1000));
  // #son
  await boyutla();
  yuklenen.degisince = () => {};
  window.serit.kareGelince((kare) => {
    if (!sahne) return;
    for (const ad of kareSesleri(sahne.goruntu, kare.goruntu, kare.olaylar)) ses.cal({ ad });
    bildirimYaz(bildirimAcik ? kare.goruntu.bildirimler : null);
    ses.muzikCal(muzikSec(kare.goruntu));
    sahne.al(kare, performance.now() / 1000);
  });

  const parcaBul = (olay: PointerEvent) =>
    sahne?.parca((olay.offsetX * tuval.width) / tuval.clientWidth, (olay.offsetY * tuval.height) / tuval.clientHeight) ?? null;
  surukleyiciKur(tuval, window.serit, (olay) => {
    const parca = parcaBul(olay);
    if (parca === 'terfi') return window.serit.terfiAc();
    window.serit.tikla(parca?.startsWith('yetenek') ? 'yetenek' : undefined);
  });
  let ustunde: PanelParcasi | null = null;
  const ipucunuYenile = () => {
    const g = sahne?.goruntu;
    const satirlar = ustunde && g ? ipucuYazisi(ustunde, g) : [];
    ipucu.hidden = satirlar.length === 0;
    const metin = satirlar.join('\n');
    if (ipucu.dataset['metin'] === metin) return;
    ipucu.dataset['metin'] = metin;
    ipucu.replaceChildren(...satirlar.map((s, i) => el(i === 0 ? 'b' : 'p', {}, s)));
  };
  tuval.addEventListener('pointermove', (olay) => {
    ustunde = parcaBul(olay);
    const basilir = !!ustunde && ustunde !== 'tecrube';
    tuval.style.cursor = basilir ? 'pointer' : '';
    tuval.classList.toggle('parlakFare', basilir);
    ipucunuYenile();
  });
  tuval.addEventListener('pointerleave', () => {
    ustunde = null;
    ipucunuYenile();
  });

  let onceki = performance.now() / 1000;
  let oncekiOda = false;
  let odaDegisimi = -1;
  const ciz = () => {
    if (!sahne) return;
    const saniye = performance.now() / 1000;
    const dt = Math.min(saniye - onceki, 0.1);
    onceki = saniye;
    c.clearRect(0, 0, tuval.width, tuval.height);
    c.save();
    c.clip(dis);
    const oda = sahne.bossOdasi;
    if (oda !== oncekiOda) {
      oncekiOda = oda;
      odaDegisimi = saniye;
    }
    sahne.zeminCiz(c, saniye);
    const karartma = 1 - (saniye - odaDegisimi) / 0.6; // Harita değişimi sert görünmesin
    if (karartma > 0) {
      c.fillStyle = `rgba(3, 8, 20, ${karartma})`;
      c.fillRect(0, 0, tuval.width, tuval.height);
    }
    sahne.ciz(c, saniye, dt);
    if (ustunde) ipucunuYenile();
    c.restore();
    c.lineWidth = 1.6 * olcek;
    c.strokeStyle = '#4096d6';
    c.stroke(cizgi);
  };
  ciz();
  let cizici: number | undefined = window.setInterval(ciz, 1000 / kareHizi);
  gorunurluk = (gorunur) => {
    clearInterval(cizici);
    cizici = gorunur ? window.setInterval(ciz, 1000 / kareHizi) : undefined;
  };
  gorunurluk(acik);
  window.serit.yuklendi();
}

void basla().catch((hata: unknown) => {
  console.error('Şerit yüklenemedi:', hata);
  window.serit.yuklemeHatasi(hata instanceof Error ? hata.message : String(hata));
});
