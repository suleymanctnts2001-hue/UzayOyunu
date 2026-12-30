import { cevirici, dilSec, sayiYaz, yuzdeYaz, type Anahtar } from '../../dil';
import { destekBedeli, DESTEKLER, type DestekSecimi } from '../../mantik/destek';
import { kartMi, MATERYALLER, materyalKimligi, type Materyal, type Materyaller } from '../../mantik/ekonomi';
import { cantadakiler, esyaGucu, takilabilir, YUVALAR, type Esya, type EsyaOzelligi, type SandikTuru, type Yuva } from '../../mantik/esya';
// #yonetici
import { adminPaneli } from './admin';
// #son
import { ayarPaneli, surguTutuluyor } from './ayarlar';
import { hayatAdedi, hayatPaneli, type HayatArayuzu } from './hayat';
import { haritaPaneli, yeniHaritaArayuzu } from './harita';
import { zorlukMenusunuKapat } from './zorlukMenusu';
import { sifirlanabilir, yetenekPaneli, yeniYetenekArayuzu, type YetenekArayuzu } from './yetenekler';
import { ipucuKur, yuvaYazisi } from './ipucu';
import { materyalBul, materyalKarti } from './materyalKarti';
import { el, materyalGorseli, resim, type Cocuk } from './el';
import { islemePenceresi, type EsyaOrtak, type IslemeArayuzu } from './isleme';
import { ekipmanRozetleri } from './setler';
import { uretimAltiniYeter, uretimPaneli, yeniUretimArayuzu } from './uretim';
import { nadirlikTasi } from './el';
import { terfiVar } from '../../mantik/reset';
import { resetOnayiniTemizle, terfiPaneli, type TerfiArayuzu } from './reset';
import { duzenPaneli, yeniDuzenArayuzu } from './duzen';
import { rutbeAdi, rutbeGorseli, tebrikYazisi } from '../rutbe';
import { esyaKarti, silahSinifi, type KartBilgisi } from './kart';
import { statEkrani, type StatSecimi } from './statlar';
import { surukleKur } from './surukle';
import { fareAyarla, fareKur } from '../fare';
import { topluPaneli, topluSurukleKur, yeniTopluArayuzu, type TopluArayuzu, parcalaOnayi as parcalamaSorusu } from './topluParcala';
import { SIRALAMA_OLCUTLERI } from '../../mantik/depo';
import type { Komut } from '../../mantik/komut';
import type { EnvanterKoprusu, PencereDurumu, Sekme } from '../../pencere/kanallar';
import { steamPaneli, yeniSteamArayuzu, yuvayaKoy, zincirCiz } from './steamCek';
import { korsanPaneli, yeniKorsanArayuzu } from './korsanEkrani';
import { hurdaciPaneli, hurdaciYeterler, yeniHurdaciArayuzu } from './hurdaciEkrani';
import { karaDelikPaneli, yeniKaraDelikArayuzu } from './karaDelikEkrani';
import { dunyaPaneli, yeniDunyaArayuzu } from './dunya';
import { filoPaneli, yeniFiloArayuzu } from './filoEkrani';
import { siralamaPaneli, yeniSiralamaArayuzu } from './siralama';
import { cesittenEsya } from '../../mantik/steamTanim';
import { cekilebilir } from '../../mantik/steamCekme';
import { SEKME_IKONU } from '../sekmeler';
import veri from '../../veri/esyalar.json';
import type { Sinif } from '../../mantik/kayit';
import siniflar from '../../veri/siniflar.json';
import { gorselAdresi } from '../gorseller';
import { esyaGorseli, modelGorseli, sadeAd as yalinAd } from '../esyaAdi';
import { SandikEkrani } from '../sandikEkrani';

declare global {
  interface Window {
    envanter: EnvanterKoprusu;
  }
}

const dil = dilSec(new URLSearchParams(location.search).get('dil') ?? 'en');
const t = cevirici(dil);
const kok = document.querySelector<HTMLElement>('#kok')!;
document.documentElement.lang = dil;

const SANDIK: Record<SandikTuru, string> = { normal: 'sandiklar/normal_kucuk_64.png', boss: 'sandiklar/boss_kucuk_64.png' };
const SUZGECLER = ['tumu', 'takilir', 'silah', 'modul', 'materyal', 'depo'] as const;
const ORAN_MI: ReadonlySet<EsyaOzelligi> = new Set([
  'kritikHasari', 'yetenekHasari', 'saldiriOrani', 'beklemeAzaltma', 'kritikSansi', 'hizOrani', 'canOrani', 'savunmaOrani', 'bossHasari',
]);

let d: PencereDurumu | null = null;
let sekme: Sekme = 'envanter';
let suzgec: (typeof SUZGECLER)[number] = 'tumu';
let secili: string | null = null;
const duzenArayuzu = yeniDuzenArayuzu();
const terfiArayuzu: TerfiArayuzu = { onay: false };
/** Terfi ekranından gelince depoya konacak eşyalar. */
let depoSecimi = new Set<string>();
/** Envanterin büyüyen ekranları: ayrıntılı özellikler ve rütbe. */
let buyukEkran: 'stat' | 'rutbe' | null = null;
let ekranYeni = false;
let statSecimi: StatSecimi | null = null;
const ekranAc = (x: typeof buyukEkran) => {
  statSecimi = null;
  toplu = null;
  buyukEkran = x;
  ekranYeni = true;
  terfiArayuzu.onay = false;
  resetOnayiniTemizle();
  ciz();
};
let haritaArayuzu = yeniHaritaArayuzu();
const hayatArayuzu: HayatArayuzu = { secili: 'kok', harita: null };
const yetenekArayuzu: YetenekArayuzu = { ...yeniYetenekArayuzu(), onizleme: null };
const uretimArayuzu = yeniUretimArayuzu();
/** Süren canlandırmayı bırakır, ekran baştan açılmış gibi olur. */
const uretimiKapat = () => { uretimArayuzu.oynayan?.canlandirma?.durdur(); Object.assign(uretimArayuzu, yeniUretimArayuzu()); };
const siralamaArayuzu = yeniSiralamaArayuzu();
const dunyaArayuzu = yeniDunyaArayuzu();
const karaDelikArayuzu = yeniKaraDelikArayuzu();
const hurdaciArayuzu = yeniHurdaciArayuzu();
const korsanArayuzu = yeniKorsanArayuzu();
const filoArayuzu = yeniFiloArayuzu();
const filoSiralamasi = () => {
  Object.assign(dunyaArayuzu, { sekme: 'siralama', filolar: true });
  window.envanter.sekmeAc('dunya');
};
const steamArayuzu = yeniSteamArayuzu();
const islemeArayuzu: IslemeArayuzu = { id: null, onay: false };
let parcalaOnayi: string | null = null;
let bildirim: { metin: string; kotu: boolean } | null = null;
let bildirimSayaci = 0;
let mesgul = false;
let suruklenen: Esya | null = null;
/** Çantanın sütunu ve boşken de görünen göz sayısı. */
const SUTUN = 8;
const EN_AZ_GOZ = 40;
const basaSar = () => document.querySelector('.izgara')?.scrollTo(0, 0);
/** Son seçilen sıralama, düğmesi parlak kalır. */
let sonSiralama: (typeof SIRALAMA_OLCUTLERI)[number] | null = null;
/** Toplu parçalamanın seçim modu, kapalıyken null. */
let toplu: TopluArayuzu | null = null;
/** Çift tıklamanın ilk basışı kartı açıp düzeni değiştirebilir, ikincisi altına ne gelirse gelsin bu eşyaya sayılır. */
let sonTik: { id: string; an: number } | null = null;

const renk = (e: Esya) => veri.nadirlikler[e.nadirlik]!.renk;
/** Eşya kutusunun nadirlik rengindeki kenarı ve zemini. */
const esyaStili = (e: Esya) => `--c:${renk(e)};--z:${veri.nadirlikler[e.nadirlik]!.zemin}`;
const esyaResmi = (e: Esya) => resim(esyaGorseli(e), e.nadirlik > 4 ? 'ustun' : '');
const sadeAd = (e: Esya) => yalinAd(t, e);
const esyaAdi = (e: Esya) => t('esya.seviyeliAd', { ad: sadeAd(e), seviye: e.seviye });
/** Geminin seviyesi bu eşyaya yetmiyor. */
const yuksek = (e: Esya) => e.seviye > d!.seviye;
/** Ortak eşya kutusunun içi (`dokuman/ARAYUZ.md` 1): seviye, sınıf amblemi, güç oku, damga, zincir ve seçim çerçevesi. */
const esyaIci = (e: Esya): Cocuk[] => {
  const sinif = silahSinifi(e);
  const fark = gucFarki(e);
  return [esyaResmi(e),
    el('span', { className: `sv${yuksek(e) ? ' yuksek' : ''}` }, String(e.seviye)),
    sinif && resim(`sembol/sinif_${sinif}.png`, 'amblem'),
    fark !== 0 && el('i', { className: `ok ${fark > 0 ? 'yukari' : 'asagi'}` }),
    !e.zincir && (e.kilitli ? resim('menu/kilit.png', 'damga') : e.bagli ? resim('yildiz_yiyen/amblem.png', 'damga') : e.satilabilir && resim('sembol/steam_damga.png', 'damga')),
    zincirCiz(e.id, !!e.zincir), el('i', { className: 'cer' })];
};
/** Takılı eşyaya göre güç farkı. Takılamayan ve takılı olan eşyada 0. */
function gucFarki(e: Esya): number {
  const takili = d!.kusanilan[e.yuva];
  return takabilir(e) && takili?.id !== e.id ? esyaGucu(e) - (takili ? esyaGucu(takili) : 0) : 0;
}
const yuzde = (x: number) => yuzdeYaz(x, dil);
const ozellikYaz = (ad: EsyaOzelligi, x: number) =>
  ORAN_MI.has(ad) ? yuzde(x) : x.toLocaleString(dil, { maximumFractionDigits: 1 });

function bildir(metin: string, kotu = false): void {
  bildirim = { metin, kotu };
  clearTimeout(bildirimSayaci);
  bildirimSayaci = window.setTimeout(() => {
    bildirim = null;
    ciz();
  }, 3500);
}

async function gonder(komut: Komut) {
  if (mesgul) return null;
  mesgul = true;
  try {
    const sonuc = await window.envanter.komut(komut);
    if (!sonuc.tamam) bildir(t(sonuc.hata), true);
    return sonuc.tamam ? sonuc : null;
  } finally {
    mesgul = false;
    ciz();
  }
}

/** Her panele verilen durum ve yardımcılar. */
const ortakKur = (): EsyaOrtak => ({ d: d!, t, dil, gonder, ciz, yuzde, renk, esyaStili, esyaResmi, esyaIci, esyaAdi, sadeAd });

const esyaBul = (id: string | null) => {
  if (!d || !id) return null;
  const takili = Object.values(d.kusanilan).find((e) => e.id === id);
  const esya = takili ?? d.canta.find((e) => e.id === id);
  if (esya) return { esya, takili: !!takili, depoda: false };
  const depodaki = d.ozelDepo.esyalar.find((e) => e?.id === id);
  return depodaki ? { esya: depodaki, takili: false, depoda: true } : null;
};
const sec = (id: string) => {
  depoSecimi.clear();
  sonTik = { id, an: Date.now() };
  secili = id;
  parcalaOnayi = null;
  ciz();
  gorunurYap(id); // Çanta 3 sıraya inince seçilen altta kalmasın
};
const secimiBirak = () => {
  if (!secili) return;
  secili = parcalaOnayi = null;
  ciz();
};
const gorunurYap = (id: string) => document.querySelector(`.izgara [data-esya="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' });
/** Eşyaya çift tıklama: çantadakini takar, depo açıkken taşır, takılıyı çıkarır. */
function ciftTik(id: string): void {
  const s = esyaBul(id);
  if (!s) return;
  if (s.depoda) void gonder({ tur: 'depodanAl', id });
  else if (s.takili) void gonder({ tur: 'cikar', yuva: s.esya.yuva });
  else if (suzgec === 'depo') void gonder({ tur: 'depoyaKoy', id });
  else kusan(id);
}
const kusan = (id: string) => void gonder({ tur: 'kusan', id });

const takabilir = (e: Esya) => takilabilir(e, siniflar[d!.sinif]) && !yuksek(e) && !e.zincir;

/** Boş yuvada görünecek parçanın görseli. */
const ornekModel = (yuva: Yuva) => (yuva === 'anaSilah' || yuva === 'yanSilah' ? siniflar[d!.sinif][yuva] : (veri.parcalar[yuva] as { model: string }).model);
const ornekParca = (yuva: Yuva) => resim(modelGorseli(ornekModel(yuva)));
function yuvaKutusu(yuva: Yuva): HTMLElement {
  const e = d!.kusanilan[yuva];
  const hedef = suruklenen?.yuva === yuva ? ' hedef' : '';
  if (!e) return el('div', { className: `yuva kutu ekutu bos${hedef}`, title: yuvaYazisi(t, yuva) }, ornekParca(yuva), el('span', {}, t(`yuvaKisa.${yuva}`)));
  return el('button', {
    esya: e.id, className: `yuva kutu ekutu${hedef}${secili === e.id ? ' secili' : ''}`, stil: esyaStili(e), title: esyaAdi(e), onclick: () => sec(e.id),
  }, ...esyaIci(e));
}

function gemiPaneli(): HTMLElement {
  const o = d!.ozellikler;
  const { acik } = d!.reset;
  const sayi = (ad: Anahtar, deger: string, stat: 'saldiri' | 'can' | 'savunma' | 'saldiriHizi' | 'kritikSansi' | 'kritikHasari') => el('div', { title: `${t(stat === 'saldiriHizi' ? 'stat.atisHizi' : `ozellik.${stat}`)}\n${t(`statNe.${stat}`)}` }, el('span', {}, t(ad)), el('b', {}, deger));
  return el('section', { className: 'gemi kutu' },
    el('div', { className: 'isik' }), el('div', { className: 'platform' }), resim(siniflar[d!.sinif].gorselUst, 'ust'),
    el('div', { className: 'gad' }, resim(`sembol/sinif_${d!.sinif}.png`), t(`sinif.${d!.sinif}`), el('em', { title: t('ipucu.seviye') }, t('esya.seviye', { seviye: d!.seviye }))),
    !terfiVar() ? d!.reset.sayi > 0 && el('div', { className: 'rutbe kutu' }, resim(rutbeGorseli(d!.reset.sayi)), el('b', {}, rutbeAdi(d!.reset.sayi, t)))
    : el('button', { className: `rutbe kutu${acik ? ' acik' : ''}`, title: `${t(acik ? 'reset.acikIpucu' : 'reset.giris')}\n${t('reset.aciklama')}`, onclick: () => ekranAc('rutbe') },
      resim(rutbeGorseli(d!.reset.sayi)), el('b', {}, rutbeAdi(d!.reset.sayi, t)), el('span', {}, t('reset.dugme')), el('i')),
    ekipmanRozetleri(ortakKur()),
    el('div', { className: 'sutun' }, ...YUVALAR.slice(0, 5).map(yuvaKutusu)),
    el('div', { className: 'sutun sagda' }, ...YUVALAR.slice(5).map(yuvaKutusu)),
    el('div', { className: 'ozellikler kutu' },
      sayi('ozellik.saldiri', sayiYaz(o.saldiri, dil), 'saldiri'), sayi('ozellik.can', sayiYaz(o.can, dil), 'can'),
      sayi('ozellik.savunma', sayiYaz(o.savunma, dil), 'savunma'),
      sayi('ozellikKisa.saldiriHizi', o.saldiriHizi.toLocaleString(dil, { maximumFractionDigits: 2 }), 'saldiriHizi'),
      sayi('ozellikKisa.kritikSansi', yuzde(o.kritikSansi), 'kritikSansi'), sayi('ozellikKisa.kritikHasari', yuzde(o.kritikHasari), 'kritikHasari'),
      el('button', { className: 'buyutec kutu', title: t('stat.ac'), ariaLabel: t('stat.ac'), onclick: () => ekranAc('stat') }, el('i'))));
}

const esyaHucresi = (e: Esya) => el('button', {
  esya: e.id, className: `hucre kutu ekutu${secili === e.id || depoSecimi.has(e.id) ? ' secili' : ''}`, stil: esyaStili(e), title: esyaAdi(e), onclick: () => sec(e.id),
}, ...esyaIci(e));

/** Terfide silinmeyen 4 göz. DLC yoksa içindekiler yalnızca geri alınabilir. */
function ozelDepo(): HTMLElement {
  const { acik, esyalar } = d!.ozelDepo;
  return el('div', { className: 'odepo kutu' },
    el('h3', {}, resim('menu/depo.png'), t('ozelDepo.ad').toLocaleUpperCase(dil), el('b', {}, `${esyalar.filter((e) => e).length} / ${esyalar.length}`), el('span', {}, t('ozelDepo.silinmez'))),
    el('div', { className: 'ogozler' }, ...esyalar.map((e, i) => {
      const hucre = e ? esyaHucresi(e) : el('div', { className: 'hucre kutu ekutu bos' }, acik ? '+' : resim('menu/kilit.png'));
      hucre.dataset['depo'] = String(i);
      return hucre;
    })));
}

/** Çanta. Eşya seçilmemişken 5, seçiliyken 3 sıra görünür, altında eşya kartı açılır. Özel Depo sekmesinde 3 sıra kalır. */
function izgara(kartAcik: boolean): HTMLElement {
  const depoda = suzgec === 'depo';
  const hepsiMi = suzgec === 'tumu' || depoda;
  const silahMi = (e: Esya) => e.yuva.endsWith('Silah');
  const esyalar = cantadakiler(d!.canta).filter((e) => hepsiMi || (suzgec === 'takilir' ? takabilir(e) : suzgec === 'silah' ? silahMi(e) : suzgec === 'modul' && !silahMi(e)));
  const bosHucre = () => el('div', { className: 'hucre kutu ekutu bos' });
  const materyaller = MATERYALLER.filter((ad) => (d!.materyal[ad] ?? 0) > 0);
  const materyalHucresi = (ad: Materyal) => el('button', { esya: materyalKimligi(ad), className: `hucre kutu ekutu${secili === materyalKimligi(ad) ? ' secili' : ''}`, title: t(`materyal.${ad}`), onclick: () => sec(materyalKimligi(ad)) },
    resim(materyalGorseli(ad)), el('span', { className: 'adet' }, sayiYaz(d!.materyal[ad]!, dil)));
  const hepsi: HTMLElement[] = suzgec === 'materyal' ? materyaller.map(materyalHucresi) : esyalar.map(esyaHucresi);
  // Süzgeç açıkken eşyalar baştan dizilir, gerçek gözler yalnızca bütün çantada görünür ve değiştirilir.
  const gozler = hepsiMi ? Array.from({ length: Math.max(d!.cantaYeri + materyaller.length, ...esyalar.map((e) => e.goz! + 1)) }, bosHucre) : hepsi;
  if (hepsiMi) {
    esyalar.forEach((e, i) => (gozler[e.goz!] = hepsi[i]!));
    for (const ad of materyaller) gozler[d!.materyalGoz[ad]!] = materyalHucresi(ad);
    gozler.forEach((h, i) => (h.dataset['goz'] = String(i)));
  }
  while (gozler.length < EN_AZ_GOZ || gozler.length % SUTUN) gozler.push(bosHucre());
  const sirala = el('div', { className: 'sirala' }, el('span', {}, t('sirala.baslik')), ...SIRALAMA_OLCUTLERI.map((olcut) =>
    el('button', { className: `kutu${sonSiralama === olcut ? ' secili' : ''}`, onclick: () => { sonSiralama = olcut; void gonder({ tur: 'sirala', olcut }); } }, t(`sirala.${olcut}`))),
    el('button', { className: 'dugme kutu', title: t('canta.duzenleIpucu'), onclick: () => void gonder({ tur: 'duzenle' }) }, t('canta.duzenle')),
    el('button', { className: 'dugme kutu', onclick: () => { toplu = yeniTopluArayuzu(); secili = null; ciz(); } }, t('canta.topluParcala')));
  const s = depoda ? esyaBul(secili) : null;
  const m = depoda ? materyalBul(secili) : null;
  return el('div', { className: `izgaraKutusu kutu${kartAcik ? ' kisa' : ''}${depoda ? ' depolu' : ''}${suruklenen ? ' surukleniyor' : ''}` },
    depoda && el('h3', {}, t('canta.baslik'), el('span', {}, t('ozelDepo.surukle'))),
    el('div', { className: 'izgara' }, ...gozler),
    !kartAcik && !depoda && sirala,
    depoda && depoSecimi.size > 0 && el('button', { className: 'dugme ana kutu depola', onclick: () => void secilenleriDepola() }, t('ozelDepo.hepsiniKoy', { adet: depoSecimi.size })),
    !kartAcik && !(depoda && depoSecimi.size) && el('p', {}, ...(s ? [el('b', { stil: `color:${renk(s.esya)}` }, esyaAdi(s.esya)), ` · ${t('kart.guc', { guc: sayiYaz(esyaGucu(s.esya), dil) })}`]
      : m ? [el('b', {}, t(`materyal.${m}`)), ` · ${t(`materyalKisa.${m}`)}`]
      : [t(depoda ? (d!.ozelDepo.acik ? 'ozelDepo.geriAl' : 'ozelDepo.kilitli') : cantadakiler(d!.canta).length ? 'kart.sec' : 'kart.bos')])));
}

/** Kartın düğmesi materyalin harcandığı ekranı açar. Veri Kartı eşyanın kendi kartından basılır. */
function materyaleGit(ad: Materyal): void {
  if (ad === 'disli') duzenArayuzu.bolum = 'destek';
  secili = null;
  window.envanter.sekmeAc(ad === 'disli' ? 'duzen' : 'uretim');
}

function kart(s: KartBilgisi): HTMLElement {
  return esyaKarti(ortakKur(), s, {
    sadeAd, ozellikYaz, takabilir,
    tak: (e) => kusan(e.id),
    cikar: (e) => void gonder({ tur: 'cikar', yuva: e.yuva }),
    isle: (e) => {
      islemeArayuzu.id = e.id;
      islemeArayuzu.onay = false;
      ciz();
    },
    steam: (e) => {
      if (cekilebilir(e)) yuvayaKoy(steamArayuzu, d!, e.id);
      window.envanter.sekmeAc('steam');
    },
    parcala: (e) => { parcalaOnayi = e.id; ciz(); },
  });
}

const materyalAdedi = (m: Materyaller = {}) => Object.values(m).reduce((a, b) => a + b, 0);
async function parcala(e: Esya): Promise<void> {
  parcalaOnayi = null;
  const sonuc = await gonder({ tur: 'parcala', id: e.id });
  if (sonuc) bildir(t('bildirim.parcalandi', { altin: sayiYaz(sonuc.altin ?? 0, dil), adet: materyalAdedi(sonuc.materyal) }));
  ciz();
}

const parcalamadanVazgec = () => { parcalaOnayi = null; ciz(); };
const topluKapat = () => { toplu = null; ciz(); };
async function topluParcala(idler: string[]): Promise<void> {
  toplu = null;
  const sonuc = await gonder({ tur: 'topluParcala', idler });
  if (sonuc) bildir(t('bildirim.topluParcalandi', { adet: sonuc.adet ?? 0, altin: sayiYaz(sonuc.altin ?? 0, dil), materyal: materyalAdedi(sonuc.materyal) }));
  ciz();
}

/** Terfi'deki "Özel Depo'ya koy": boş göz kadar eşya seçili gelir, koyma düğmeyle onaylanır. */
function depoIcinSec(esyalar: Esya[]): void {
  const cantada = esyalar.filter((e) => d!.canta.some((x) => x.id === e.id));
  const bos = d!.ozelDepo.acik ? d!.ozelDepo.esyalar.filter((e) => !e).length : 0;
  secili = null;
  suzgec = 'depo';
  depoSecimi = new Set(cantada.slice(0, bos).map((e) => e.id));
  if (!d!.ozelDepo.acik) bildir(t('hata.ozelDepoKilitli'), true);
  else if (bos === 0) bildir(t('hata.ozelDepoDolu'), true);
  else if (depoSecimi.size === 0) bildir(t('bildirim.takiliCikar'), true);
  else bildir(t('bildirim.depoSecili', { adet: depoSecimi.size }));
  ekranAc(null);
  const [ilk] = depoSecimi;
  if (ilk) gorunurYap(ilk);
}
async function secilenleriDepola(): Promise<void> {
  for (const id of [...depoSecimi]) {
    if (!(await gonder({ tur: 'depoyaKoy', id }))) break;
    depoSecimi.delete(id);
  }
  if (depoSecimi.size === 0) bildirim = null; // Hata olduysa yazısı kalsın
  depoSecimi.clear();
  ciz();
}
/** Terfi'deki "Steam'e Çek": çekilebilenler boş yuvalara dizilir, gönderme orada onaylanır. */
function steamIcinSec(esyalar: Esya[]): void {
  steamArayuzu.secilen = [];
  for (const e of esyalar) yuvayaKoy(steamArayuzu, d!, e.id);
  if (steamArayuzu.secilen.length === 0) bildir(t(esyalar.some((e) => d!.canta.some((x) => x.id === e.id)) ? 'hata.cekilemez' : 'bildirim.takiliCikar'), true);
  window.envanter.sekmeAc('steam');
}

async function yedekAl(): Promise<void> {
  const dosya = await window.envanter.yedekAl();
  bildir(dosya ? t('bildirim.yedekAlindi', { dosya }) : t('bildirim.yedekHata'), !dosya);
  ciz();
}

async function sinifaGec(sinif: Sinif): Promise<void> {
  if (!(await gonder({ tur: 'sinifSec', sinif }))) return;
  Object.assign(yetenekArayuzu, yeniYetenekArayuzu()); // Öteki sınıfın yeteneği bu ağaçta yoktur
  bildir(t('bildirim.gemiSecildi', { sinif: t(`sinif.${sinif}`) }));
  ciz();
}

async function duzenKaydet(destekler: DestekSecimi): Promise<void> {
  if (!(await gonder({ tur: 'duzenKaydet', destekler }))) return;
  duzenArayuzu.secim = null;
  bildir(t('bildirim.duzenKaydedildi'));
  ciz();
}

async function steamSayfasi(dlc?: 'pazar'): Promise<void> {
  if (await window.envanter.steamSayfasi(dlc)) return;
  bildir(t('bildirim.steamSayfasiYok'), true);
  ciz();
}

const sandikEkrani = new SandikEkrani(kok, t, (ad) => window.envanter.dugmeSesi(ad));
window.addEventListener('load', () => void sandikEkrani.hazirla());
window.envanter.sandikGelince(({ tur }) => sandikAc(tur));

/** Açılış hemen başlar, eşya o sürerken gelir. Pencere kapanışta bir kez yenilenir: yenileme canlandırmayı takar. */
function sandikAc(tur: SandikTuru): void {
  if (sandikEkrani.acik || !d) return;
  let sonuncu: Esya | null = null;
  void sandikEkrani.oynat({
    tur, ayar: d.ayarlar,
    ac: async () => {
      const sonuc = await gonder({ tur: 'sandikAc', sandik: tur });
      sonuncu = sonuc?.esya ?? sonuncu;
      return sonuc?.esya ? { esya: sonuc.esya, materyal: sonuc.materyal ?? {} } : null;
    },
    kaldi: () => d!.sandiklar[tur] > 0,
    kapaninca: () => {
      if (sonuncu) {
        secili = sonuncu.id;
        suzgec = 'tumu';
      }
      ciz();
      if (sonuncu) gorunurYap(sonuncu.id);
    },
  });
}

/** Yeni eşyayı ortada gösterir. */
function esyaGoster(e: Esya): void {
  secili = e.id;
  suzgec = 'tumu';
  const ac = Date.now();
  const perde = el('div', { className: 'acilis uretilen' },
    el('div', { className: 'cikan' },
      e.nadirlik >= 2 && el('div', { className: 'isilti', stil: `background-image:url("${gorselAdresi('efektler/yildiz_isilti_8kare.png')}")` }),
      el('div', { className: 'resim kutu', stil: `--c:${renk(e)}` }, esyaResmi(e)),
      el('h3', { stil: `color:${renk(e)}` }, esyaAdi(e)), el('span', {}, nadirlikTasi(e.nadirlik), t(`nadirlik.${veri.nadirlikler[e.nadirlik]!.ad}` as Anahtar))),
    el('div', { className: 'ipucu' }, t('sandik.kapat')));
  perde.onclick = () => {
    if (Date.now() - ac > 900) perde.remove(); // Çift tıklama eşyayı görmeden kapatmasın
  };
  document.querySelector('.acilis')?.remove();
  kok.append(perde);
  ciz();
  gorunurYap(e.id);
}

const bildirimYazisi = () => el('div', { className: `bildirim ${bildirim?.kotu ? 'eksi' : 'arti'}`, role: 'status' }, bildirim?.metin ?? '');

/** Sıradaki otomatik açmanın durumu. Kalan süre her saniye değişir, bütün pencere yenilenmeden yazılır. */
function otoYazisi(): string {
  if (!d!.otomatikAcma) return t('sandik.kapali');
  if (d!.sandiklar.normal + d!.sandiklar.boss === 0) return t('sandik.bekleniyor');
  if (cantadakiler(d!.canta).length >= d!.cantaYeri) return t('sandik.cantaDolu');
  const { otomatikKalan: sn } = d!;
  return t('sandik.siradaki', { sure: `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, '0')}` });
}

/** Seçilen parçanın ücreti yalnızca başarıda alınır: canlandırma bitmeden altın değişirse sonuç belli olurdu. */
function keseYazisi(): string {
  const { oynayan } = uretimArayuzu;
  return Math.floor(oynayan && !oynayan.acildi ? oynayan.d.altin : d!.altin).toLocaleString(dil);
}

/** Ortak alt çubuk: altın, otomatik açma anahtarı ve iki sandık. */
function altBar(): HTMLElement {
  const sandikDugmesi = (tur: SandikTuru) => {
    const seviye = d!.sandikSeviyesi[tur];
    return el('button', {
      className: 'sandik kutu', disabled: d!.sandiklar[tur] === 0, onclick: () => void sandikAc(tur),
      title: `${t(`sandik.${tur}`)}${seviye === null ? '' : ` · ${t('esya.seviye', { seviye })}`}\n${t(`ipucu.sandik.${tur}`, { sinir: d!.sandikSiniri[tur], dk: veri.sandiklar[tur].aralik / 60 })}`,
    }, resim(SANDIK[tur]), el('b', {}, `${d!.sandiklar[tur]}/${d!.sandikSiniri[tur]}`));
  };
  const acik = d!.otomatikAcma;
  const oto = el('button', { className: `oto kutu${acik ? ' acik' : ''}`, title: `${t('sandik.otomatikAc')}\n${t('ipucu.otomatik', { dk: d!.otomatikAralik / 60 })}`, onclick: () => void gonder({ tur: 'otomatikAcma', acik: !acik }) },
    el('i', { className: `salter${acik ? ' acik' : ''}` }), el('span', {}, el('b', {}, t('sandik.otomatikAc')), el('small', {}, otoYazisi())));
  oto.setAttribute('role', 'switch');
  oto.setAttribute('aria-checked', String(acik));
  return el('footer', {},
    el('div', { className: 'kese kutu' }, resim('materyal/altin.png'), keseYazisi()),
    sekme === 'duzen' && el('div', { className: 'kese parca kutu', title: t('materyal.disli') }, resim(materyalGorseli('disli')), sayiYaz(d!.materyal.disli ?? 0, dil)),
    bildirimYazisi(), oto, sandikDugmesi('normal'), sandikDugmesi('boss'));
}

function resetBitti(yeniRutbe: number, altin: number, oz: number): void {
  buyukEkran = null;
  secili = null;
  uretimiKapat();
  terfiGoster(yeniRutbe, t('bildirim.reset', { altin: sayiYaz(altin, dil), oz }));
  ciz();
}

/** Terfi ekranı: yeni rozet büyüyerek gelir, tıklayınca kapanır. */
function terfiGoster(reset: number, odul: string): void {
  const ac = Date.now();
  const perde = el('div', { className: 'acilis terfi' },
    el('div', { className: 'rozet' },
      el('div', { className: 'isilti', stil: `background-image:url("${gorselAdresi('efektler/yildiz_isilti_8kare.png')}")` }), resim(rutbeGorseli(reset))),
    el('h2', {}, tebrikYazisi(reset, t)), el('p', {}, odul), el('div', { className: 'ipucu' }, t('sandik.kapat')));
  perde.onclick = () => {
    if (Date.now() - ac > 900) perde.remove();
  };
  document.querySelector('.acilis')?.remove();
  kok.append(perde);
}

/** Yeniden çizimde kaydırması korunan bölüm. */
const kayanlar = ['.izgara', '.uizgara', '.agenel .asatirlar', '.tesyalar', '.siraListe', '.sizgara', '.skartlar', '.fliste', '.ffilolar', '.fbasvuruListe', '.dliste'];
// #yonetici
kayanlar.push('.admin');
// #son
const KAYAN = kayanlar.join();
function ciz(): void {
  if (!d || surguTutuluyor() || sandikEkrani.acik) return;
  fareAyarla(d.ayarlar.oyunFaresi);
  document.documentElement.classList.toggle('surukluyor', !!suruklenen);
  document.documentElement.classList.toggle('bekliyor', sekme === 'steam' && steamArayuzu.isleniyor);
  const yazilan = document.activeElement instanceof HTMLInputElement ? document.activeElement : null;
  const kaydirma = document.querySelector(KAYAN)?.scrollTop ?? 0;
  const ortak = ortakKur();
  const yeniRutbe = d.reset.sayi + 1;
  if (esyaBul(secili)?.esya.zincir) secili = null; // Steam'e gitti
  const seciliEsya = esyaBul(secili);
  const materyal = materyalBul(secili);
  const materyalAdet = materyal ? (d.materyal[materyal] ?? 0) : 0;
  const icerik = sekme === 'duzen' ? [duzenPaneli({ ...ortak, sinifaGec: (x) => void sinifaGec(x), duzenKaydet: (x) => void duzenKaydet(x), steamSayfasi: () => void steamSayfasi() }, duzenArayuzu)]
    : sekme === 'yetenek' ? [yetenekPaneli(ortak, yetenekArayuzu)]
    : sekme === 'hayat' ? [hayatPaneli(ortak, hayatArayuzu)]
    : sekme === 'uretim' ? [uretimPaneli({ ...ortak, goster: esyaGoster, esyaGorseli, parcaResmi: ornekParca }, uretimArayuzu)]
    : sekme === 'harita' ? [haritaPaneli(ortak, haritaArayuzu)]
    : sekme === 'ayarlar' ? [ayarPaneli({ ...ortak, yedekAl: () => void yedekAl() }, d.ayarlar)]
    : sekme === 'steam' ? [steamPaneli({ ...ortak, bildir }, steamArayuzu)]
    : sekme === 'dunya' ? [dunyaPaneli({ ...ortak, bildir }, dunyaArayuzu)]
    : sekme === 'karaDelik' ? [karaDelikPaneli({ ...ortak, bildir }, karaDelikArayuzu)]
    : sekme === 'hurdaci' ? [hurdaciPaneli({ ...ortak, bildir, kart: (esya, dugmeler) => kart({ esya, takili: false, dugmeler }), steamSayfasi: () => void steamSayfasi('pazar') }, hurdaciArayuzu)]
    : sekme === 'korsan' ? [korsanPaneli({ ...ortak, bildir, model: ornekModel }, korsanArayuzu)]
    : sekme === 'filo' ? [filoPaneli({ ...ortak, bildir, filoSiralamasi }, filoArayuzu)]
    : sekme === 'siralama' ? [siralamaPaneli(t, dil, siralamaArayuzu, ciz)]
    // #yonetici
    : sekme === 'admin' ? [adminPaneli(ortak, d.admin)]
    // #son
    : buyukEkran === 'stat' ? [statEkrani(ortak, ekranYeni, () => ekranAc(null), statSecimi, (x) => { statSecimi = x; ciz(); })]
    : buyukEkran === 'rutbe' ? [terfiPaneli(ortak, terfiArayuzu, { bitti: (altin, oz) => resetBitti(yeniRutbe, altin, oz), steameCek: steamIcinSec, depoyaKoy: depoIcinSec })] : [
    gemiPaneli(),
    ...(toplu ? topluPaneli(ortak, toplu, { kapat: topluKapat, parcala: (idler) => void topluParcala(idler) }) : [
    el('div', { className: `suzgec${suruklenen ? ' surukleniyor' : ''}` }, ...SUZGECLER.map((s) => {
      const dugme = el('button', { className: `kutu${suzgec === s ? ' secili' : ''}`, onclick: () => { suzgec = s; secili = parcalaOnayi = null; depoSecimi.clear(); basaSar(); ciz(); } }, t(`suzgec.${s}`));
      if (s === 'depo') dugme.dataset['depo'] = '';
      return dugme;
    }), el('span', { className: 'yer', title: t('ipucu.cantaYeri') }, t('canta.yer', { dolu: cantadakiler(d.canta).length, yer: d.cantaYeri }))),
    ...(suzgec === 'depo' ? [ozelDepo(), izgara(false)] : seciliEsya ? [izgara(true), kart(seciliEsya), ...(parcalaOnayi === seciliEsya.esya.id ? [parcalamaSorusu(ortak, seciliEsya.esya, { vazgec: parcalamadanVazgec, parcala: () => void parcala(seciliEsya.esya) })] : [])]
      : materyal && materyalAdet > 0 ? [izgara(true), materyalKarti(t, dil, materyal, materyalAdet, kartMi(materyal) ? null : () => materyaleGit(materyal))] : [izgara(false)])]),
  ];
  ekranYeni = false;
  const perde = document.querySelector('.acilis');
  const kapat = el('button', { className: 'kapat kutu', title: t('dugme.kapat'), ariaLabel: t('dugme.kapat'), onclick: () => window.envanter.kapat() });
  const terfide = sekme === 'envanter' && buyukEkran === 'rutbe';
  const basDugme = sekme === 'envanter' && (!buyukEkran ? el('button', { className: 'dugme kutu basDugme', onclick: () => window.envanter.sekmeAc('steam') }, resim('sembol/steam_damga.png'), t('sekme.steam'))
    : terfide && el('button', { className: 'dugme kutu basDugme geri', onclick: () => ekranAc(null) }, `‹  ${t('sekme.envanter')}`));
  // `yeni`: içi 944×532 ölçüsüyle çizilen ekranlar
  let yeniOlcu = sekme !== 'harita';
  // #yonetici
  yeniOlcu &&= sekme !== 'admin';
  // #son
  if (toplu) secili = null; // Bu sırada açılan sandığın eşyası
  kok.className = `kutu${yeniOlcu ? ' yeni' : ''}${toplu ? ' topluda' : ''}${d.ayarlar.efektAzalt ? ' sakin' : ''}`;
  kok.replaceChildren(el('header', {}, resim(terfide ? 'menu/reset.png' : SEKME_IKONU[sekme]), el('h1', {}, t(terfide ? 'reset.ekran' : sekme === 'dunya' ? 'etkinlik.baslik' : sekme === 'karaDelik' ? 'kapi.baslik' : `sekme.${sekme}`))), ...(basDugme ? [basDugme] : []), kapat, el('main', {}, ...icerik),
    sekme === 'yetenek' || sekme === 'siralama' || sekme === 'dunya' || sekme === 'karaDelik' || sekme === 'filo' || sekme === 'hurdaci' || sekme === 'korsan' ? bildirimYazisi() : altBar());
  const islenen = esyaBul(islemeArayuzu.id);
  if (islenen) kok.append(islemePenceresi(ortak, islenen.esya, islemeArayuzu));
  if (perde) kok.append(perde);
  const yeni = document.querySelector(KAYAN);
  if (yeni) yeni.scrollTop = kaydirma;
  if (yazilan?.isConnected) yazilan.focus(); // Yeniden çizim yazmayı bölmesin
}

window.addEventListener('keydown', (olay) => {
  if (olay.key !== 'Escape') return;
  const perde = document.querySelector('.acilis');
  if (sandikEkrani.acik) sandikEkrani.kapat();
  else if (perde) perde.remove();
  else if (yetenekArayuzu.sifirlaOnayi) {
    yetenekArayuzu.sifirlaOnayi = false;
    ciz();
  } else if (sekme === 'uretim' && (uretimArayuzu.menu || uretimArayuzu.onay)) {
    uretimArayuzu.menu = null;
    uretimArayuzu.onay = false;
    ciz();
  } else if (sekme === 'duzen' && (duzenArayuzu.giren || duzenArayuzu.incelenen)) {
    duzenArayuzu.giren = duzenArayuzu.incelenen = null;
    ciz();
  } else if (terfiArayuzu.onay) {
    terfiArayuzu.onay = false;
    resetOnayiniTemizle();
    ciz();
  } else if (parcalaOnayi) parcalamadanVazgec();
  else if (toplu) {
    if (toplu.onay) toplu.onay = false;
    else toplu = null;
    ciz();
  } else if (statSecimi) {
    statSecimi = null;
    ciz();
  } else if (sekme === 'steam' && (steamArayuzu.onay || steamArayuzu.geri)) {
    steamArayuzu.onay = false;
    steamArayuzu.geri = null;
    ciz();
  } else if (sekme === 'hurdaci' && (hurdaciArayuzu.esya !== null || hurdaciArayuzu.satis)) {
    if (hurdaciArayuzu.esya !== null) hurdaciArayuzu.esya = null;
    else hurdaciArayuzu.satis = null;
    ciz();
  } else if (sekme === 'korsan' && (korsanArayuzu.onay || korsanArayuzu.parca)) {
    Object.assign(korsanArayuzu, { onay: null, parca: null });
    ciz();
  } else if (sekme === 'filo' && filoArayuzu.onay) {
    filoArayuzu.onay = null;
    ciz();
  } else if (islemeArayuzu.id) {
    islemeArayuzu.id = null;
    ciz();
  } else window.envanter.kapat();
});
/** Sürüklerken çantanın alt ya da üst kenarında durunca kaydırır. */
let kaydirma = 0;
const kaydirmayiDurdur = () => { clearInterval(kaydirma); kaydirma = 0; };
surukleKur({
  basla: (id) => {
    if (!d) return;
    suruklenen = esyaBul(id)?.esya ?? null;
    parcalaOnayi = null;
    ciz();
  },
  uzerinde: (hedef, y) => {
    kaydirmayiDurdur();
    const kutu = hedef?.closest('.izgara')?.getBoundingClientRect();
    const yon = !kutu ? 0 : y < kutu.top + 18 ? -1 : y > kutu.bottom - 18 ? 1 : 0;
    if (yon) kaydirma = window.setInterval(() => document.querySelector('.izgara')?.scrollBy(0, yon * 9), 30);
  },
  birak: (id, hedef) => {
    const e = suruklenen;
    suruklenen = null;
    kaydirmayiDurdur();
    if (sekme === 'steam') {
      if (hedef?.closest('.sgonder')) yuvayaKoy(steamArayuzu, d!, id);
      return ciz();
    }
    // Özel Depo düğmesine ya da gözüne bırakılan çanta eşyası oraya girer.
    const depoGozu = hedef?.closest<HTMLElement>('[data-depo]')?.dataset['depo'];
    if (e && depoGozu !== undefined && d?.canta.some((x) => x.id === id)) {
      void gonder({ tur: 'depoyaKoy', id, ...(depoGozu !== '' && { yer: Number(depoGozu) }) });
      return;
    }
    const s = esyaBul(id);
    const goz = hedef?.closest<HTMLElement>('[data-goz]')?.dataset['goz'];
    if (!s && goz && materyalBul(id)) return void gonder({ tur: 'tasi', id, goz: Number(goz) }); // Materyal
    if (s?.depoda) {
      if (hedef?.closest('.izgaraKutusu')) void gonder({ tur: 'depodanAl', id, ...(goz && { goz: Number(goz) }) });
      else ciz();
      return;
    }
    const takili = !!s?.takili;
    if (takili && depoGozu !== undefined) bildir(t('hata.takiliDepo'), true);
    if (e && !takili && hedef?.closest('.gemi')) kusan(id);
    else if (e && takili && hedef?.closest('.izgaraKutusu')) void gonder({ tur: 'cikar', yuva: e.yuva, ...(goz && { goz: Number(goz) }) });
    else if (e && !takili && goz) void gonder({ tur: 'tasi', id, goz: Number(goz) });
    else ciz();
  },
});

// Küçük ekranda pencere küçülür, içerik de onunla aynı oranda küçülür.
void fareKur();
ipucuKur(kok, t, dil);
topluSurukleKur(() => (sekme === 'envanter' ? toplu : null), ciz);
const olcekle = () => (kok.style.zoom = String(innerWidth / kok.offsetWidth));
window.addEventListener('resize', olcekle);
window.addEventListener('click', (olay) => {
  if (olay.detail === 2 && sekme === 'envanter' && sonTik && Date.now() - sonTik.an < 600) {
    olay.stopImmediatePropagation();
    const { id } = sonTik;
    sonTik = null;
    return ciftTik(id);
  }
  // Boş yere basınca eşya kartı kapanır
  if (secili && sekme === 'envanter' && !buyukEkran && !(olay.target as Element).closest('button, .ekart, .operde, .acilis, .ipencere')) secimiBirak();
  if ((olay.target as Element).closest('button:not(:disabled), input')) window.envanter.dugmeSesi();
}, true);
// Açık kalan sıralama kendini tazeler
setInterval(() => { if (sekme === 'siralama' && !document.querySelector('.sisim')) ciz(); }, 5000);
setInterval(() => { if (sekme === 'steam' && !suruklenen) ciz(); }, 30_000); // Kalan süreler
olcekle();

window.envanter.sekmeGelince((yeni, terfi) => {
  sekme = yeni;
  Object.assign(hurdaciArayuzu, yeniHurdaciArayuzu());
  Object.assign(korsanArayuzu, yeniKorsanArayuzu());
  karaDelikArayuzu.istenen = -Infinity; // Giriş az önce bitmiş olabilir
  uretimiKapat();
  Object.assign(duzenArayuzu, { secim: null, giren: null, incelenen: null });
  depoSecimi.clear();
  terfiArayuzu.onay = false;
  buyukEkran = terfi ? 'rutbe' : null;
  ekranYeni = terfi;
  haritaArayuzu = yeniHaritaArayuzu();
  zorlukMenusunuKapat();
  resetOnayiniTemizle();
  yetenekArayuzu.sifirlaOnayi = false;
  islemeArayuzu.id = null;
  siralamaArayuzu.sinifMenusu = siralamaArayuzu.isimAcik = false;
  steamArayuzu.onay = false;
  steamArayuzu.geri = null;
  toplu = null;
  if (yeni === 'steam') void window.envanter.komut({ tur: 'steamYenile' });
  document.querySelector('.acilis')?.remove();
  sandikEkrani.kapat();
  ciz();
});
let onceki = '';
window.envanter.durumGelince((yeni) => {
  d = yeni;
  const { haber } = yeni.steam;
  if (haber && haber.an > Number(localStorage.getItem('steamHaberi') ?? 0)) {
    localStorage.setItem('steamHaberi', String(haber.an));
    const ad = esyaAdi(cesittenEsya('', haber.cesit));
    bildir(haber.neden ? `${ad}: ${t(haber.neden)}` : t('steamCek.gitti', { ad }), true);
  }
  // Savaş sürerken yalnızca altın değişir, o zaman bütün pencere yeniden kurulmaz.
  const yeterler = DESTEKLER.map((x) => yeni.altin >= destekBedeli(yeni.destekSeviye[x], yeni.hayatBonusu.destekMaliyeti).altin);
  if (sekme === 'siralama') return void (onceki || ciz(), onceki = '-'); // Oyunun durumu bu ekranı değiştirmez
  const metin = JSON.stringify(sekme === 'hayat'
    // Ağaçta materyal ve çanta görünmez, onlar değişince ekran yenilenmez.
    ? [yeni.hayat, yeni.yasamOzu, hayatAdedi(yeni, hayatArayuzu.secili), yeni.sandiklar, yeni.otomatikAcma, yeni.ayarlar]
    : { ...yeni, altin: 0, otomatikKalan: 0, yeterler, sifirla: sekme === 'yetenek' && sifirlanabilir(yeni), uretim: uretimAltiniYeter(yeni, uretimArayuzu), hurdaci: sekme === 'hurdaci' && [yeni.hurdaci, hurdaciYeterler(yeni)] });
  if (metin === onceki) {
    const oto = document.querySelector('.oto small');
    if (oto) oto.textContent = otoYazisi();
    const kese = document.querySelector('.kese');
    if (kese?.lastChild) kese.lastChild.textContent = keseYazisi();
    return;
  }
  onceki = metin;
  ciz();
});
