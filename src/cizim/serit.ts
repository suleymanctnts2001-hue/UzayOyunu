import { cevirici, dilSec, sayiYaz, yuzdeYaz } from '../dil';
import { cerceveYolu, yuklenen } from './gorseller';
import type { Goruntu } from '../mantik/oyun';
import type { PanelParcasi } from './oyuncuPaneli';
import { beklemeYazisi, yetenekAciklamasi } from './yetenekYazisi';
import { VARSAYILAN_AYARLAR } from '../mantik/ayarlar';
import type { Bildirimler } from '../mantik/oyun';
import { MENU_SEKMELERI, type SeritKoprusu, type YeniSurum } from '../pencere/kanallar';
import { bolumAdi } from '../mantik/bolum';
import { el, resim } from './envanter/el';
import { kaynakYazisi } from './envanter/ipucu';
import { SEKME_IKONU } from './sekmeler';
import ayar from '../veri/serit.json';
import etkinlikVerisi from '../veri/yildizYiyen.json';
import { etkinlikKartiniGoster } from './etkinlikKarti';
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
    if (s === 'dunya' || s === 'filo' || s === 'karaDelik') dugme.hidden = true; // Yalnızca arkadaş denemesinde
    if (s === 'ayarlar' || s === 'duzen' || s === 'uretim' || s === 'hurdaci' || s === 'korsan' || s === 'harita' || s === 'siralama') dugme.title = t(`sekme.${s}`); // Etkinlik düğmeleri varken yalnızca simgesi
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
    for (const ad of ['envanter', 'yetenek', 'hayat', 'uretim', 'hurdaci', 'dunya', 'karaDelik', 'filo'] as const) {
      const [sayi, n] = [sayilar[ad]!, b?.[ad] ?? 0];
      const metin = ad === 'hurdaci' ? '' : n > 99 ? '99+' : String(n); // Hurdacı'da sayı yok, küçük nokta
      if (sayi.textContent !== metin) sayi.textContent = metin;
      sayi.hidden = n === 0;
    }
  };
}

/** Sağ üst köşe: şeridi gizle, oyunu kapat. */
function koseKur(): void {
  const dugme = (ad: 'gizle' | 'cik', cizgi: string) => {
    const d = el('button', { className: ad, title: t(`serit.${ad}`), onclick: () => window.serit[ad]() });
    d.setAttribute('aria-label', t(`serit.${ad}`));
    d.innerHTML = `<svg viewBox="0 0 10 10"><path d="${cizgi}"/></svg>`;
    return d;
  };
  document.querySelector('#kose')!.append(dugme('gizle', 'M1 8h8'), dugme('cik', 'M1.5 1.5l7 7M8.5 1.5l-7 7'));
}

const SANDIK_TURU = { sandikNormal: 'normal', sandikBoss: 'boss' } as const;
/** İlk satır başlıktır. */
function ipucuYazisi(parca: PanelParcasi, g: Goruntu): string[] {
  if (parca === 'tecrube') return [t('serit.tecrube', { oran: yuzdeYaz(g.seviyeYolu, dil) })];
  if (parca === 'seviye') return t('ipucu.seviye').split('\n');
  if (parca === 'can') return [`${t('ipucu.can').split('\n')[0]!}: ${sayiYaz(g.can, dil)} / ${sayiYaz(g.enCokCan, dil)}`, t('ipucu.can').split('\n')[1]!];
  if (parca === 'altin') return kaynakYazisi(t, 'altin')!.split('\n');
  if (parca === 'bolum') return [bolumAdi(g.n, t), t('ipucu.bolum')];
  if (parca === 'etkiler') return g.oyuncuDurumlari.map(({ ad }) => t(`etki.${ad}`));
  if (parca === 'terfi') return [t('reset.acikIpucu')];
  if (parca === 'tamir0' || parca === 'tamir1') {
    const i = parca === 'tamir0' ? 0 : 1;
    const kalan = g.destekDonusleri[i] ?? 0;
    return kalan > 0 ? [t('serit.tamirIpucu', { ad: t(`destek.${g.destekler[i]!}`), sn: Math.ceil(kalan) })] : [];
  }
  if (parca === 'sandikNormal' || parca === 'sandikBoss') {
    const tur = SANDIK_TURU[parca];
    return [t(`sandik.${tur}`), t(g.sandiklar[tur] === 0 ? 'hata.sandikYok' : g.cantaDolu ? 'hata.cantaDolu' : 'sandik.tiklaAc')];
  }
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
let efektAyari = { efektAzalt: VARSAYILAN_AYARLAR.efektAzalt, sarsinti: VARSAYILAN_AYARLAR.sarsinti, korsanGorunumu: true };
let korsanAlarmi = VARSAYILAN_AYARLAR.korsanAlarmi;
let bildirimAcik = VARSAYILAN_AYARLAR.menuBildirimleri;
let sahneyiAyarla = () => {};
/** "Sonra" denince kutu bu kadar dakika sonra yeniden çıkar. */
const HATIRLATMA = 30;
let guncellemeAdimi = '';
/** Yeni sürüm bulununca şeridin üstünde çıkan kutu: önce indirme oranı, inince kurma düğmesi. */
function guncellemeyiGoster(yeni: YeniSurum | null): void {
  const kutu = document.querySelector<HTMLElement>('#guncelleme')!;
  const adim = yeni ? `${yeni.surum}/${yeni.oran === null}` : '';
  const oran = Math.floor((yeni?.oran ?? 0) * 100);
  if (adim === guncellemeAdimi) {
    if (yeni?.oran != null) kutu.querySelector('.oran')!.textContent = t('guncelleme.iniyor', { oran });
    return;
  }
  guncellemeAdimi = adim;
  kutu.hidden = !yeni;
  if (!yeni) return;
  const inmis = yeni.oran === null;
  const guncelle = el('button', { className: 'ana', onclick: () => {
    guncelle.disabled = true; // Kapanana kadar ikinci kez basılmasın
    guncelle.textContent = t('acilis.kuruluyor');
    window.serit.guncelle();
  } }, t('guncelleme.simdi'));
  kutu.replaceChildren(
    el('div', {}, el('b', {}, t(inmis ? 'guncelleme.baslik' : 'guncelleme.geldi', { surum: yeni.surum })),
      el('span', { className: 'oran' }, inmis ? t('guncelleme.aciklama') : t('guncelleme.iniyor', { oran }))),
    ...(inmis ? [guncelle] : []),
    el('button', { onclick: () => {
      kutu.hidden = true; // İnerken gizlenirse inince yeniden çıkar
      if (inmis) setTimeout(() => (kutu.hidden = false), HATIRLATMA * 60_000);
    } }, t(inmis ? 'guncelleme.sonra' : 'guncelleme.gizle')),
  );
}
window.serit.etkinlikKartiGelince((kart) => etkinlikKartiniGoster(document.querySelector('#etkinlikKarti')!, kart, t, dil));
window.serit.ayarGelince((gelen) => {
  guncellemeyiGoster(gelen.guncelleme);
  for (const d of document.querySelectorAll<HTMLElement>('#menu :is(.dunya, .filo)')) d.hidden = !gelen.etkinlik;
  document.querySelector<HTMLElement>('#menu .karaDelik')!.hidden = !gelen.karaDelik;
  const { gorunur, etkinlik: _e, karaDelik: _k, efektAzalt, sarsinti, menuBildirimleri, oyunFaresi, korsanAlarmi: alarm, korsanGorunumu, guncelleme: _, ...ayari } = gelen;
  // #yonetici
  const adminDugmesi = document.querySelector<HTMLElement>('#menu .admin');
  if (adminDugmesi) adminDugmesi.hidden = !gelen.admin;
  // #son
  fareAyarla(oyunFaresi);
  bildirimAcik = menuBildirimleri;
  korsanAlarmi = alarm;
  ses.ayarla(ayari);
  efektAyari = { efektAzalt, sarsinti, korsanGorunumu };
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
  koseKur();
  const avdanCik = document.querySelector<HTMLButtonElement>('#avdanCik')!;
  avdanCik.textContent = t('av.cik');
  avdanCik.onclick = () => {
    ses.cal({ ad: 'dugme' });
    window.serit.avdanCik();
  };
  let olcek = 0;
  let sahne: Awaited<ReturnType<typeof sahneKur>> | null = null;
  let dis = new Path2D();
  let cizgi = new Path2D();

  // Ekran ölçeği (%100, %150...) değişirse görseller yeni piksel boyutuna göre yeniden hazırlanır.
  // Şeritten dar ekranda pencere küçülür, içerik de onunla aynı oranda küçülür.
  const boyutla = async () => {
    const daralma = innerWidth / ayar.genislik;
    const oran = Math.abs(daralma - 1) < 0.01 ? 1 : daralma;
    for (const e of [menu, ipucu, ...document.querySelectorAll<HTMLElement>('#guncelleme, #kose, #avdanCik, #etkinlikKarti')]) e.style.zoom = String(oran);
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
    for (const ad of kareSesleri(sahne.goruntu, kare.goruntu, kare.olaylar, korsanAlarmi)) ses.cal({ ad });
    avdanCik.hidden = !kare.goruntu.av;
    bildirimYaz(bildirimAcik ? kare.goruntu.bildirimler : null);
    ses.muzikCal(muzikSec(kare.goruntu));
    sahne.al(kare, performance.now() / 1000);
  });

  const parcaBul = (olay: PointerEvent) =>
    sahne?.parca((olay.offsetX * tuval.width) / tuval.clientWidth, (olay.offsetY * tuval.height) / tuval.clientHeight) ?? null;
  surukleyiciKur(tuval, window.serit, (olay) => {
    const parca = parcaBul(olay);
    if (parca === 'terfi') return window.serit.terfiAc();
    if (parca === 'sandikNormal' || parca === 'sandikBoss') return window.serit.sandikAc(SANDIK_TURU[parca]);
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
    const eski = ustunde;
    ustunde = parcaBul(olay);
    if (ustunde !== eski && ustunde?.startsWith('sandik')) window.serit.sandikHazirla();
    const basilir = !!ustunde && /^(terfi|sandik|yetenek)/.test(ustunde);
    tuval.style.cursor = basilir ? 'pointer' : '';
    tuval.classList.toggle('parlakFare', basilir);
    ipucunuYenile();
  });
  tuval.addEventListener('pointerleave', () => {
    ustunde = null;
    ipucunuYenile();
  });

  let onceki = performance.now() / 1000;
  let oncekiOda = 'sektor';
  let odaDegisimi = -1;
  let oncekiAkici = false;
  const ciz = () => {
    if (!sahne) return;
    const saniye = performance.now() / 1000;
    const dt = Math.min(saniye - onceki, 0.1);
    onceki = saniye;
    c.clearRect(0, 0, tuval.width, tuval.height);
    c.save();
    c.clip(dis);
    const oda = sahne.zeminAdi;
    if (oda !== oncekiOda) {
      oncekiOda = oda;
      odaDegisimi = saniye;
    }
    if (sahne.akici !== oncekiAkici) {
      oncekiAkici = sahne.akici;
      gorunurluk(acik); // Etkinlik sahnesi daha akıcı çizilir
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
    cizici = gorunur ? window.setInterval(ciz, 1000 / (oncekiAkici ? etkinlikVerisi.kareHizi : kareHizi)) : undefined;
  };
  gorunurluk(acik);
  window.serit.yuklendi();
}

void basla().catch((hata: unknown) => {
  console.error('Şerit yüklenemedi:', hata);
  window.serit.yuklemeHatasi(hata instanceof Error ? hata.message : String(hata));
});
