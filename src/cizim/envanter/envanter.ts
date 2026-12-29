import { cevirici, dilSec, sayiYaz, yuzdeYaz, type Anahtar } from '../../dil';
import { destekBedeli, DESTEKLER, type DestekSecimi } from '../../mantik/destek';
import type { Materyal, Materyaller } from '../../mantik/ekonomi';
import { esyaGucu, esyaOzellikleri, esyaSerisi, takilabilir, YUVALAR, type Esya, type EsyaOzelligi, type SandikTuru, type Yuva } from '../../mantik/esya';
// #gelistirici
import { adminPaneli } from './admin';
// #son
import { ayarPaneli } from './ayarlar';
import { hayatAlinabilir, hayatPaneli, type HayatArayuzu } from './hayat';
import { haritaPaneli, yeniHaritaArayuzu } from './harita';
import { zorlukMenusunuKapat } from './zorlukMenusu';
import { yetenekPaneli, yeniYetenekArayuzu } from './yetenekler';
import { el, materyalGorseli, resim, type Cocuk } from './el';
import { ekYaz, islemePenceresi, type EsyaOrtak, type IslemeArayuzu } from './isleme';
import { ekipmanRozetleri, setListesi } from './setler';
import { uretilebilenler, uretimPaneli, yeniUretimArayuzu } from './uretim';
import { ekYuvaSayisi } from '../../mantik/uretim';
import { resetOnayiniTemizle, resetPaneli } from './reset';
import { duzenPaneli, type DuzenArayuzu } from './duzen';
import { rutbeAdi, rutbeGorseli, tebrikYazisi } from '../rutbe';
import { statEkrani } from './statlar';
import { surukleKur } from './surukle';
import { SIRALAMA_OLCUTLERI } from '../../mantik/depo';
import type { Komut } from '../../mantik/komut';
import type { EnvanterKoprusu, PencereDurumu, Sekme } from '../../pencere/kanallar';
import { steamPaneli, yeniSteamArayuzu, yuvayaKoy, zincirCiz } from './steamCek';
import { siralamaPaneli, yeniSiralamaArayuzu } from './siralama';
import { cesittenEsya } from '../../mantik/steamTanim';
import { cekilebilir } from '../../mantik/steamCekme';
import { SEKME_IKONU } from '../sekmeler';
import veri from '../../veri/esyalar.json';
import { SINIFLAR, type Sinif } from '../../mantik/kayit';
import siniflar from '../../veri/siniflar.json';
import { gorselAdresi } from '../gorseller';

declare global {
  interface Window {
    envanter: EnvanterKoprusu;
  }
}

const dil = dilSec(new URLSearchParams(location.search).get('dil') ?? 'en');
const t = cevirici(dil);
const kok = document.querySelector<HTMLElement>('#kok')!;
document.documentElement.lang = dil;

const ESYA_KLASORU = ['1_hurda', '2_buzul', '3_kovan', '4_gunes', '5_bosluk'];
const SANDIK: Record<SandikTuru, { kapali: string; acilis: string }> = {
  normal: { kapali: 'sandiklar/normal_kapali.png', acilis: 'sandiklar/normal_acilis_8kare.png' },
  boss: { kapali: 'sandiklar/boss_kapali.png', acilis: 'sandiklar/boss_acilis_8kare.png' },
};
const SUZGECLER = ['tumu', 'takilir', 'silah', 'modul', 'materyal', 'depo'] as const;
const ORAN_MI: ReadonlySet<EsyaOzelligi> = new Set([
  'kritikHasari', 'yetenekHasari', 'saldiriOrani', 'beklemeAzaltma', 'kritikSansi', 'hizOrani', 'canOrani', 'savunmaOrani', 'bossHasari',
]);

let d: PencereDurumu | null = null;
let sekme: Sekme = 'envanter';
let suzgec: (typeof SUZGECLER)[number] = 'tumu';
let secili: string | null = null;
const duzenArayuzu: DuzenArayuzu = { bolum: 'ana', secim: null, incelenen: null, incelenenSkil: null };
/** Envanterin büyüyen ekranları: ayrıntılı özellikler ve rütbe. */
let buyukEkran: 'stat' | 'rutbe' | null = null;
let ekranYeni = false;
const ekranAc = (x: typeof buyukEkran) => {
  buyukEkran = x;
  ekranYeni = true;
  resetOnayiniTemizle();
  ciz();
};
let haritaArayuzu = yeniHaritaArayuzu();
const hayatArayuzu: HayatArayuzu = { secili: 'kok', harita: null };
const yetenekArayuzu = yeniYetenekArayuzu();
const uretimArayuzu = yeniUretimArayuzu();
const siralamaArayuzu = yeniSiralamaArayuzu();
const steamArayuzu = yeniSteamArayuzu();
const islemeArayuzu: IslemeArayuzu = { id: null, onay: false };
let parcalaOnayi: string | null = null;
let bildirim: { metin: string; kotu: boolean } | null = null;
let bildirimSayaci = 0;
let mesgul = false;
let suruklenen: Esya | null = null;
/** Bir sayfadaki göz sayısı: 5 sıra, 8 sütun. Sayfa aşağı kayar. */
const SAYFA = 40;
let sayfa = 0;
const sayfayaGit = (e: Esya) => (sayfa = Math.floor((e.goz ?? 0) / SAYFA));
/** Sürüklerken üstünde beklenen sayfa düğmesi. */
const basaSar = () => document.querySelector('.izgara')?.scrollTo(0, 0);
let beklenenSayfa: { no: number; sayac: number } | null = null;

const renk = (e: Esya) => veri.nadirlikler[e.nadirlik]!.renk;
/** Eşya kutusunun nadirlik rengindeki kenarı ve zemini. */
const esyaStili = (e: Esya) => `--c:${renk(e)};--z:${veri.nadirlikler[e.nadirlik]!.zemin}`;
/** DLC silahlarının tek görseli vardır, seriye göre değişmez. */
const SILAH_KLASORU = new Map(Object.values(siniflar).flatMap((s) => ('silahKlasoru' in s ? [s.anaSilah, s.yanSilah].map((m) => [m, s.silahKlasoru] as const) : [])));
const esyaResmi = (e: Esya) => resim(`esyalar/${SILAH_KLASORU.get(e.model) ?? ESYA_KLASORU[esyaSerisi(e) - 1]}/${e.model}.png`, e.nadirlik > 4 ? 'ustun' : '');
const seriAdi = (e: Esya) => t(`seri.${veri.seriler[esyaSerisi(e) - 1]}` as Anahtar);
const sadeAd = (e: Esya) => t('esya.ad', { seri: seriAdi(e), parca: t(`parca.${e.model}` as Anahtar) });
const esyaAdi = (e: Esya) => t('esya.seviyeliAd', { ad: sadeAd(e), seviye: e.seviye });
/** Geminin seviyesi bu eşyaya yetmiyor. */
const yuksek = (e: Esya) => e.seviye > d!.seviye;
/** Ortak eşya kutusunun içi (`dokuman/ARAYUZ.md` 1): seviye, sınıf amblemi, güç oku, damga, zincir ve seçim çerçevesi. */
const esyaIci = (e: Esya): Cocuk[] => {
  const sinif = e.yuva.endsWith('Silah') ? (SINIFLAR.find((s) => takilabilir(e, siniflar[s])) ?? false) : false;
  const fark = gucFarki(e);
  return [esyaResmi(e),
    el('span', { className: `sv${yuksek(e) ? ' yuksek' : ''}` }, String(e.seviye)),
    sinif && resim(`sembol/sinif_${sinif}.png`, 'amblem'),
    fark !== 0 && el('i', { className: `ok ${fark > 0 ? 'yukari' : 'asagi'}` }),
    !e.zincir && e.satilabilir && resim('sembol/steam_damga.png', 'damga'),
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
const ortakKur = (): EsyaOrtak => ({ d: d!, t, dil, gonder, ciz, yuzde, renk, esyaStili, esyaResmi, esyaIci, esyaAdi });

const esyaBul = (id: string | null) => {
  if (!d || !id) return null;
  const takili = Object.values(d.kusanilan).find((e) => e.id === id);
  const esya = takili ?? d.canta.find((e) => e.id === id);
  if (esya) return { esya, takili: !!takili, depoda: false };
  const depodaki = d.ozelDepo.esyalar.find((e) => e?.id === id);
  return depodaki ? { esya: depodaki, takili: false, depoda: true } : null;
};
const sec = (id: string) => {
  secili = id;
  parcalaOnayi = null;
  ciz();
};
const kusan = (id: string) => void gonder({ tur: 'kusan', id });

const takabilir = (e: Esya) => takilabilir(e, siniflar[d!.sinif]) && !yuksek(e) && !e.zincir;

function yuvaKutusu(yuva: Yuva): HTMLElement {
  const e = d!.kusanilan[yuva];
  const hedef = suruklenen?.yuva === yuva ? ' hedef' : '';
  if (!e) return el('div', { className: `yuva kutu ekutu bos${hedef}` }, el('span', {}, t(`yuva.${yuva}`)));
  return el('button', {
    esya: e.id, className: `yuva kutu ekutu${hedef}${secili === e.id ? ' secili' : ''}`, stil: esyaStili(e), title: esyaAdi(e), onclick: () => sec(e.id),
  }, ...esyaIci(e));
}

function gemiPaneli(): HTMLElement {
  const o = d!.ozellikler;
  const sayi = (ad: Anahtar, deger: string) => el('div', {}, el('span', {}, t(ad)), el('b', {}, deger));
  return el('section', { className: 'gemi kutu' },
    el('div', { className: 'sutun' }, ...YUVALAR.slice(0, 5).map(yuvaKutusu)),
    el('div', { className: 'orta' },
      el('div', { className: 'platform' }),
      resim(siniflar[d!.sinif].gorselUst, 'ust'),
      el('div', { className: 'seviye' }, `${t(`sinif.${d!.sinif}`)} · ${t('serit.seviye', { seviye: d!.seviye })}`),
      el('button', { className: `rutbe kutu${d!.reset.acik ? ' acik' : ''}`, title: t(d!.reset.acik ? 'reset.acikIpucu' : 'reset.giris'), onclick: () => ekranAc('rutbe') },
        resim(rutbeGorseli(d!.reset.sayi)), el('b', {}, rutbeAdi(d!.reset.sayi, t)), d!.reset.acik && el('span', {}, t('reset.hazir'))),
      ekipmanRozetleri(ortakKur())),
    el('div', { className: 'sutun' }, ...YUVALAR.slice(5).map(yuvaKutusu)),
    el('div', { className: 'ozellikler kutu' },
      el('button', { className: 'buyutec kutu', title: t('stat.ac'), ariaLabel: t('stat.ac'), onclick: () => ekranAc('stat') }, el('i')),
      sayi('ozellik.saldiri', sayiYaz(o.saldiri, dil)), sayi('ozellik.can', sayiYaz(o.can, dil)),
      sayi('ozellik.savunma', sayiYaz(o.savunma, dil)),
      sayi('ozellik.saldiriHizi', o.saldiriHizi.toLocaleString(dil, { maximumFractionDigits: 2 })),
      sayi('ozellik.kritikSansi', yuzde(o.kritikSansi)), sayi('ozellik.kritikHasari', yuzde(o.kritikHasari))));
}

/** Resette silinmeyen 4 göz. DLC yoksa içindekiler yalnızca geri alınabilir. */
function ozelDepo(): HTMLElement {
  const { acik, esyalar } = d!.ozelDepo;
  return el('div', { className: 'izgaraKutusu odepo kutu' },
    el('div', { className: 'ogozler' }, ...esyalar.map((e, i) => {
      const hucre = e
        ? el('button', { esya: e.id, className: `hucre kutu ekutu${secili === e.id ? ' secili' : ''}`, stil: esyaStili(e), title: esyaAdi(e), onclick: () => sec(e.id) },
            ...esyaIci(e))
        : el('div', { className: 'hucre kutu ekutu bos' }, !acik && resim('menu/kilit.png'));
      hucre.dataset['depo'] = String(i);
      return hucre;
    })),
    el('p', {}, t(acik ? 'ozelDepo.aciklama' : 'ozelDepo.kilitli')));
}

function izgara(): HTMLElement {
  const materyaller = (Object.entries(d!.materyal) as [Materyal, number][]).filter(([, n]) => n > 0);
  const silahMi = (e: Esya) => e.yuva.endsWith('Silah');
  const esyalar = d!.canta.filter((e) => suzgec === 'tumu' || (suzgec === 'takilir' ? takabilir(e) : suzgec === 'silah' ? silahMi(e) : suzgec === 'modul' && !silahMi(e)));
  const bosHucre = () => el('div', { className: 'hucre kutu ekutu bos' });
  const hepsi: HTMLElement[] = suzgec === 'materyal'
    ? materyaller.map(([ad, n]) => el('div', { className: 'hucre kutu ekutu', title: t(`materyal.${ad}`) },
        resim(materyalGorseli(ad)), el('span', { className: 'adet' }, sayiYaz(n, dil))))
    : esyalar.map((e) => el('button', {
        esya: e.id,
        className: `hucre kutu ekutu${secili === e.id ? ' secili' : ''}`, stil: esyaStili(e), title: esyaAdi(e),
        // İlk tıklama ızgarayı yeniden çizdiği için dblclick olayı gelmez, tıklama sayısına bakılır.
        onclick: (olay: MouseEvent) => (olay.detail === 2 ? kusan(e.id) : sec(e.id)),
      }, ...esyaIci(e)));
  // Süzgeç açıkken eşyalar baştan dizilir, gerçek gözler yalnızca "Tümü"nde görünür ve değiştirilir.
  const gozler = suzgec === 'tumu' ? Array.from({ length: Math.max(d!.cantaYeri, ...esyalar.map((e) => e.goz! + 1)) }, bosHucre) : hepsi;
  if (suzgec === 'tumu') {
    esyalar.forEach((e, i) => (gozler[e.goz!] = hepsi[i]!));
    gozler.forEach((h, i) => (h.dataset['goz'] = String(i)));
  }
  const sayfaSayisi = Math.max(1, Math.ceil(gozler.length / SAYFA));
  sayfa = Math.min(sayfa, sayfaSayisi - 1);
  const hucreler = gozler.slice(sayfa * SAYFA, (sayfa + 1) * SAYFA);
  if (suzgec !== 'tumu') while (hucreler.length < SAYFA) hucreler.push(bosHucre());
  const sayfalar = Array.from({ length: sayfaSayisi }, (_, i) => {
    const dugme = el('button', { className: `kutu${i === sayfa ? ' secili' : ''}`, title: t('canta.sayfa', { no: i + 1 }), onclick: () => { sayfa = i; basaSar(); ciz(); } }, String(i + 1));
    dugme.dataset['sayfa'] = String(i);
    return dugme;
  });
  return el('div', { className: `izgaraKutusu kutu${suruklenen ? ' surukleniyor' : ''}` },
    el('div', { className: 'izgara' }, ...hucreler), el('div', { className: 'altSatir' }, el('nav', { className: 'sayfalar' }, ...sayfalar),
      suzgec === 'tumu' && el('div', { className: 'sirala' }, el('span', {}, t('sirala.baslik')), ...SIRALAMA_OLCUTLERI.map((olcut) =>
        el('button', { className: 'kutu', onclick: () => void gonder({ tur: 'sirala', olcut }) }, t(`sirala.${olcut}`))))));
}

/** Takılı eşyada olup yenisinde olmayan özellikler de farkıyla görünsün. */
const sifirla = (o: object | null) => Object.fromEntries(Object.keys(o ?? {}).map((ad) => [ad, 0]));

function kart(): HTMLElement {
  const s = esyaBul(secili);
  if (!s) return el('div', { className: 'kart kutu' }, el('div', { className: 'bosyazi' }, t(d!.canta.length ? 'kart.sec' : 'kart.bos')));
  const { esya: e, takili, depoda } = s;
  const erken = yuksek(e);
  const guc = esyaGucu(e);
  const takiliEsya = takili ? undefined : d!.kusanilan[e.yuva];
  const kartFarki = takili || e.zincir || !takilabilir(e, siniflar[d!.sinif]) ? 0 : guc - (takiliEsya ? esyaGucu(takiliEsya) : 0);
  const yeni = esyaOzellikleri(e);
  const eski = takili ? null : d!.kusanilan[e.yuva] ? esyaOzellikleri(d!.kusanilan[e.yuva]!) : {};
  const degerler = (Object.entries({ ...sifirla(eski), ...yeni }) as [EsyaOzelligi, number][])
    .sort(([a], [b]) => Number(b in yeni) - Number(a in yeni)).map(([ad, x]) => {
    const fark = eski ? x - (eski[ad] ?? 0) : 0;
    const isaret = fark > 0 ? '+' : '−';
    // Yalnızca birinde olan özellik tek sayıyla yazılır: gelen yeşil, giden kırmızı
    if (eski && !(ad in eski && ad in yeni)) return el('div', { className: 'deger' }, `${t(`ozellik.${ad}`)} `, el('span', { className: fark > 0 ? 'arti' : 'eksi' }, `${isaret}${ozellikYaz(ad, Math.abs(fark))}`));
    return el('div', { className: 'deger' }, `${t(`ozellik.${ad}`)} +${ozellikYaz(ad, x)} `,
      Math.abs(fark) > 1e-9 && el('span', { className: fark > 0 ? 'arti' : 'eksi' }, `(${isaret}${ozellikYaz(ad, Math.abs(fark))})`));
  });
  const { ad: nadirlik } = veri.nadirlikler[e.nadirlik]!;
  const ekYuva = ekYuvaSayisi(e);
  const steameGec = () => {
    if (cekilebilir(e) && !takili) yuvayaKoy(steamArayuzu, d!, e.id);
    window.envanter.sekmeAc('steam');
  };
  const isle = () => {
    islemeArayuzu.id = e.id;
    islemeArayuzu.onay = false;
    ciz();
  };
  const parcala = async () => {
    if (e.nadirlik >= 3 && parcalaOnayi !== e.id) {
      parcalaOnayi = e.id;
      ciz();
      return;
    }
    const sonuc = await gonder({ tur: 'parcala', id: e.id });
    if (sonuc) bildir(t('bildirim.parcalandi', { altin: sayiYaz(sonuc.altin ?? 0, dil), adet: Object.values(sonuc.materyal ?? {}).reduce((a, b) => a + b, 0) }));
    ciz();
  };
  return el('div', { className: 'kart kutu' },
    el('div', { className: `resim kutu${erken ? ' yuksek' : ''}`, stil: `--c:${renk(e)}` }, esyaResmi(e)),
    el('div', {}, el('h3', {}, sadeAd(e), el('b', { className: 'kguc' }, t('kart.guc', { guc: sayiYaz(guc, dil) }),
      kartFarki !== 0 && el('i', { className: kartFarki > 0 ? 'arti' : 'eksi' }, `${kartFarki > 0 ? '▲' : '▼'} ${sayiYaz(Math.abs(kartFarki), dil)}`))),
      !takilabilir(e, siniflar[d!.sinif]) && el('p', { className: 'erken' }, t('kart.sinifi', { sinif: silahSinifi(e) })),
      el('span', { className: `etiket seviyesi${erken ? ' eksi' : ''}` }, t('esya.seviye', { seviye: e.seviye })), el('span', { className: 'etiket seriAdi' }, t('kart.seri', { seri: seriAdi(e) })),
      el('span', { className: 'etiket', stil: `color:${renk(e)}` }, t(`nadirlik.${nadirlik}` as Anahtar)),
      !!e.uretildi && e.nadirlik >= veri.satisEnAzNadirlik && el('span', { className: 'etiket uretildi' }, t('kart.uretildi')),
      e.set && el('span', { className: 'etiket setli', stil: 'color:#8fd8ff' }, t('kart.set', { set: t(`set.${e.set}`) }), setListesi(ortakKur(), e.set)),
      el('div', { className: `degerler${degerler.length > (e.uretildi && e.nadirlik >= veri.satisEnAzNadirlik ? 1 : 2) ? ' cok' : ''}` }, ...degerler)),
    el('div', { className: `ekler${ekYuva > 4 ? ' cok' : ''}` }, ...Array.from({ length: ekYuva }, (_, i) => {
      const ek = e.ekler?.[i];
      return ek ? el('span', {}, ekYaz({ t, yuzde }, ek)) : el('span', { className: 'bos' }, t('isleme.bosYuva'));
    })),
    e.zincir ? el('div', { className: 'dugmeler zincirDugme' }, el('p', {}, t(e.zincir.no ? 'kart.steamde' : 'kart.belirsiz')),
      el('button', { className: 'dugme ana kutu', onclick: steameGec }, resim('sembol/steam_damga.png'), t('kart.steamAc')))
    : depoda ? el('div', { className: 'dugmeler' },
      el('button', { className: 'dugme ana kutu', onclick: () => void gonder({ tur: 'depodanAl', id: e.id }) }, t('ozelDepo.al'))) : el('div', { className: 'dugmeler' },
      takili
        ? el('button', { className: 'dugme kutu', onclick: () => void gonder({ tur: 'cikar', yuva: e.yuva }) }, t('dugme.cikar'))
        : el('button', { className: `dugme ana kutu${erken ? ' erkenDugme' : ''}`, disabled: !takabilir(e), onclick: () => kusan(e.id) }, erken ? t('kart.seviyede', { seviye: e.seviye }) : t('dugme.kusan')),
      !takili && d!.ozelDepo.acik && el('button', { className: 'dugme kutu isle', disabled: !d!.ozelDepo.esyalar.includes(null), onclick: () => void gonder({ tur: 'depoyaKoy', id: e.id }) },
        resim('menu/depo.png'), t('ozelDepo.koy')),
      ekYuva > 0 && el('button', { className: 'dugme kutu isle', onclick: isle },
        resim('materyal/veri_karti.png'), t(e.bekleyenEk ? 'isleme.secimBekliyor' : 'dugme.isle')),
      !takili && cekilebilir(e) && el('button', { className: 'dugme kutu steamKisa', title: t('sekme.steam'), ariaLabel: t('sekme.steam'), onclick: steameGec }, resim('sembol/steam_damga.png')),
      !takili && el('button', { className: `dugme kutu${parcalaOnayi === e.id ? ' uyari' : ''}`, onclick: () => void parcala() },
        t(parcalaOnayi === e.id ? 'dugme.parcalaOnay' : 'dugme.parcala'))));
}

/** Silahı takabilen sınıfın adı. */
const silahSinifi = (e: Esya) => t(`sinif.${SINIFLAR.find((s) => takilabilir(e, siniflar[s])) ?? d!.sinif}`);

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

const materyalListesi = (m: Materyaller) => (Object.entries(m) as [Materyal, number][]).map(([ad, n]) =>
  el('span', { title: t(`materyal.${ad}`) }, resim(materyalGorseli(ad)), `×${n}`));

async function sandikAc(tur: SandikTuru): Promise<void> {
  const sonuc = await gonder({ tur: 'sandikAc', sandik: tur });
  if (!sonuc?.esya) return;
  esyaGoster(sonuc.esya, sonuc.materyal, tur);
}

/** Yeni eşyayı ortada gösterir. `tur` verilirse önce o sandığın açılışı oynar. */
function esyaGoster(e: Esya, materyal: Materyaller = {}, tur?: SandikTuru): void {
  secili = e.id;
  suzgec = 'tumu';
  sayfayaGit(e);
  const ac = Date.now();
  const perde = el('div', { className: `acilis${tur ? '' : ' uretilen'}` },
    !!tur && el('div', { className: 'kareler', stil: `background-image:url("${gorselAdresi(SANDIK[tur].acilis)}")` }),
    el('div', { className: 'cikan' },
      e.nadirlik >= 2 && el('div', { className: 'isilti', stil: `background-image:url("${gorselAdresi('efektler/yildiz_isilti_8kare.png')}")` }),
      el('div', { className: 'resim kutu', stil: `--c:${renk(e)}` }, esyaResmi(e)),
      el('h3', { stil: `color:${renk(e)}` }, esyaAdi(e)), el('span', {}, t(`nadirlik.${veri.nadirlikler[e.nadirlik]!.ad}` as Anahtar)),
      el('div', { className: 'odul' }, ...materyalListesi(materyal))),
    el('div', { className: 'ipucu' }, t('sandik.kapat')));
  perde.onclick = () => {
    if (Date.now() - ac > 900) perde.remove(); // Çift tıklama eşyayı görmeden kapatmasın
  };
  document.querySelector('.acilis')?.remove();
  kok.append(perde);
  ciz();
  document.querySelector(`[data-esya="${e.id}"]`)?.scrollIntoView({ block: 'nearest' });
}

const bildirimYazisi = () => el('div', { className: `bildirim ${bildirim?.kotu ? 'eksi' : 'arti'}`, role: 'status' }, bildirim?.metin ?? '');

/** Sıradaki otomatik açmanın durumu. Kalan süre her saniye değişir, bütün pencere yenilenmeden yazılır. */
function otoYazisi(): string {
  if (!d!.otomatikAcma) return t('sandik.kapali');
  if (d!.sandiklar.normal + d!.sandiklar.boss === 0) return t('sandik.bekleniyor');
  if (d!.canta.length >= d!.cantaYeri) return t('sandik.cantaDolu');
  const { otomatikKalan: sn } = d!;
  return t('sandik.siradaki', { sure: `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, '0')}` });
}

/** Ortak alt çubuk: altın, otomatik açma anahtarı ve iki sandık. */
function altBar(): HTMLElement {
  const sandikDugmesi = (tur: SandikTuru) => {
    const seviye = d!.sandikSeviyesi[tur];
    return el('button', {
      className: 'sandik kutu', disabled: d!.sandiklar[tur] === 0, onclick: () => void sandikAc(tur),
      title: seviye === null ? t(`sandik.${tur}`) : `${t(`sandik.${tur}`)} · ${t('esya.seviye', { seviye })}`,
    }, resim(SANDIK[tur].kapali), el('b', {}, `${d!.sandiklar[tur]}/${d!.sandikSiniri[tur]}`));
  };
  const acik = d!.otomatikAcma;
  const oto = el('button', { className: `oto kutu${acik ? ' acik' : ''}`, title: t('sandik.otomatik', { dk: d!.otomatikAralik / 60 }), onclick: () => void gonder({ tur: 'otomatikAcma', acik: !acik }) },
    el('i', { className: `salter${acik ? ' acik' : ''}` }), el('span', {}, el('b', {}, t('sandik.otomatikAc')), el('small', {}, otoYazisi())));
  oto.setAttribute('role', 'switch');
  oto.setAttribute('aria-checked', String(acik));
  return el('footer', {},
    el('div', { className: 'kese kutu' }, resim('materyal/altin.png'), Math.floor(d!.altin).toLocaleString(dil)),
    bildirimYazisi(), oto, sandikDugmesi('normal'), sandikDugmesi('boss'));
}

function resetBitti(yeniRutbe: number, altin: number, oz: number): void {
  buyukEkran = null;
  secili = null;
  sayfa = 0;
  Object.assign(uretimArayuzu, yeniUretimArayuzu());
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
const kayanlar = ['.izgara', '.bliste', '.ayarlar', '.yliste', '.sliste', '.kizgara', '.ksteamListe'];
// #gelistirici
kayanlar.push('.admin');
// #son
const KAYAN = kayanlar.join();
function ciz(): void {
  if (!d) return;
  const yazilan = document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text' ? document.activeElement : null;
  const kaydirma = document.querySelector(KAYAN)?.scrollTop ?? 0;
  const ortak = ortakKur();
  const yeniRutbe = d.reset.sayi + 1;
  const icerik = sekme === 'duzen' ? [duzenPaneli({ ...ortak, sinifaGec: (x) => void sinifaGec(x), duzenKaydet: (x) => void duzenKaydet(x) }, duzenArayuzu)]
    : sekme === 'yetenek' ? [yetenekPaneli(ortak, yetenekArayuzu)]
    : sekme === 'hayat' ? [hayatPaneli(ortak, hayatArayuzu)]
    : sekme === 'uretim' ? [uretimPaneli({ ...ortak, goster: esyaGoster, bildir }, uretimArayuzu)]
    : sekme === 'harita' ? [haritaPaneli(ortak, haritaArayuzu)]
    : sekme === 'ayarlar' ? [ayarPaneli(ortak, d.ayarlar)]
    : sekme === 'steam' ? [steamPaneli({ ...ortak, bildir }, steamArayuzu)]
    : sekme === 'siralama' ? [siralamaPaneli(t, dil, siralamaArayuzu, ciz)]
    // #gelistirici
    : sekme === 'admin' ? [adminPaneli(ortak, d.admin)]
    // #son
    : buyukEkran === 'stat' ? [statEkrani(ortak, ekranYeni, () => ekranAc(null))]
    : buyukEkran === 'rutbe' ? [resetPaneli(ortak, () => ekranAc(null), (altin, oz) => resetBitti(yeniRutbe, altin, oz))] : [
    gemiPaneli(),
    el('section', { className: 'sag' },
      el('div', { className: `suzgec${suruklenen ? ' surukleniyor' : ''}` }, ...SUZGECLER.map((s) => {
        const dugme = el('button', { className: `kutu${suzgec === s ? ' secili' : ''}`, onclick: () => { suzgec = s; sayfa = 0; basaSar(); ciz(); } }, t(`suzgec.${s}`));
        if (s === 'depo') dugme.dataset['depo'] = '';
        return dugme;
      }), el('span', { className: 'yer' }, t('canta.yer', { dolu: d.canta.length, yer: d.cantaYeri }))),
      suzgec === 'depo' ? ozelDepo() : izgara(), kart()),
  ];
  ekranYeni = false;
  const perde = document.querySelector('.acilis');
  const kapat = el('button', { className: 'kapat kutu', title: t('dugme.kapat'), ariaLabel: t('dugme.kapat'), onclick: () => window.envanter.kapat() });
  const steam = sekme === 'envanter' && !buyukEkran && el('button', { className: 'dugme kutu basDugme', onclick: () => window.envanter.sekmeAc('steam') }, resim('sembol/steam_damga.png'), t('sekme.steam'));
  // Yetenek, Sıralama ve Steam ekranlarının kendi başlığı, son ikisinin çerçevesi de vardır.
  const cerceveli = sekme === 'yetenek' || sekme === 'siralama' || sekme === 'steam';
  kok.className = sekme === 'siralama' || sekme === 'steam' ? 'cerceveli' : cerceveli ? 'cerceveli kutu' : 'kutu';
  if (cerceveli) kok.replaceChildren(...icerik, kapat, bildirimYazisi());
  else kok.replaceChildren(el('header', {}, resim(SEKME_IKONU[sekme]), el('h1', {}, t(`sekme.${sekme}`))), ...(steam ? [steam] : []), kapat, el('main', {}, ...icerik), altBar());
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
  if (perde) perde.remove();
  else if (yetenekArayuzu.sifirlaOnayi) {
    yetenekArayuzu.sifirlaOnayi = false;
    ciz();
  } else if (sekme === 'steam' && steamArayuzu.onay) {
    steamArayuzu.onay = false;
    ciz();
  } else if (islemeArayuzu.id) {
    islemeArayuzu.id = null;
    ciz();
  } else window.envanter.kapat();
});
function sayfaBeklemesiniBitir(): void {
  clearTimeout(beklenenSayfa?.sayac);
  beklenenSayfa = null;
}
const sayfaNo = (hedef: Element | null) => {
  const no = hedef?.closest<HTMLElement>('[data-sayfa]')?.dataset['sayfa'];
  return no === undefined ? null : Number(no);
};
/** Bir göze bırakıldıysa o göz, sayfa düğmesine bırakıldıysa o sayfanın ilk boş gözü. */
function birakilanGoz(hedef: Element | null): number | 'dolu' | null {
  const goz = hedef?.closest<HTMLElement>('[data-goz]')?.dataset['goz'];
  if (goz !== undefined) return Number(goz);
  const no = sayfaNo(hedef);
  if (no === null || suzgec !== 'tumu') return null;
  const dolu = new Set(d!.canta.map((e) => e.goz));
  for (let i = no * SAYFA; i < Math.min((no + 1) * SAYFA, d!.cantaYeri); i++) if (!dolu.has(i)) return i;
  return 'dolu';
}
surukleKur({
  basla: (id) => {
    if (!d) return;
    suruklenen = esyaBul(id)?.esya ?? null;
    secili = id;
    parcalaOnayi = null;
    ciz();
  },
  // Sayfa düğmesinin üstünde biraz bekleyince o sayfa açılır.
  uzerinde: (hedef) => {
    const no = sayfaNo(hedef);
    if (no === (beklenenSayfa?.no ?? null)) return;
    sayfaBeklemesiniBitir();
    if (no === null || no === sayfa) return;
    beklenenSayfa = { no, sayac: window.setTimeout(() => { sayfa = no; basaSar(); ciz(); }, 350) };
  },
  birak: (id, hedef) => {
    const e = suruklenen;
    suruklenen = null;
    if (sekme === 'steam') {
      if (hedef?.closest('.kgonder')) yuvayaKoy(steamArayuzu, d!, id);
      return ciz();
    }
    // Özel Depo düğmesine ya da gözüne bırakılan çanta eşyası oraya girer.
    const depoGozu = hedef?.closest<HTMLElement>('[data-depo]')?.dataset['depo'];
    if (e && depoGozu !== undefined && d?.canta.some((x) => x.id === id)) {
      void gonder({ tur: 'depoyaKoy', id, ...(depoGozu !== '' && { yer: Number(depoGozu) }) });
      return;
    }
    if (esyaBul(id)?.depoda) return ciz();
    const takili = !!e && d?.kusanilan[e.yuva]?.id === id;
    sayfaBeklemesiniBitir();
    const goz = birakilanGoz(hedef);
    if (goz === 'dolu') bildir(t('hata.sayfaDolu'), true);
    if (e && !takili && hedef?.closest('.gemi')) kusan(id);
    else if (e && takili && hedef?.closest('.izgaraKutusu')) void gonder({ tur: 'cikar', yuva: e.yuva, ...(typeof goz === 'number' && { goz }) });
    else if (e && !takili && typeof goz === 'number') void gonder({ tur: 'tasi', id, goz });
    else ciz();
  },
});

// Küçük ekranda pencere küçülür, içerik de onunla aynı oranda küçülür.
const olcekle = () => (kok.style.zoom = String(innerWidth / kok.offsetWidth));
window.addEventListener('resize', () => {
  olcekle();
  if (sekme === 'yetenek') ciz(); // Dar pencerede listesi kayar
});
window.addEventListener('click', (olay) => {
  if ((olay.target as Element).closest('button:not(:disabled), input')) window.envanter.dugmeSesi();
}, true);
// Açık kalan sıralama kendini tazeler
setInterval(() => { if (sekme === 'siralama') ciz(); }, 5000);
setInterval(() => { if (sekme === 'steam' && !suruklenen) ciz(); }, 30_000); // Kalan süreler
olcekle();

window.envanter.sekmeGelince((yeni, terfi) => {
  sekme = yeni;
  duzenArayuzu.secim = null;
  buyukEkran = terfi ? 'rutbe' : null;
  ekranYeni = terfi;
  haritaArayuzu = yeniHaritaArayuzu();
  zorlukMenusunuKapat();
  resetOnayiniTemizle();
  yetenekArayuzu.sifirlaOnayi = yetenekArayuzu.yuvaSecimi = false;
  islemeArayuzu.id = null;
  siralamaArayuzu.sinifMenusu = false;
  steamArayuzu.onay = false;
  if (yeni === 'steam') void window.envanter.komut({ tur: 'steamYenile' });
  document.querySelector('.acilis')?.remove();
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
    ? [yeni.hayat, yeni.yasamOzu, hayatAlinabilir(yeni, hayatArayuzu.secili), yeni.sandiklar, yeni.otomatikAcma, yeni.ayarlar]
    : { ...yeni, altin: 0, otomatikKalan: 0, yeterler, uretim: uretilebilenler(yeni, uretimArayuzu) });
  if (metin === onceki) {
    const oto = document.querySelector('.oto small');
    if (oto) oto.textContent = otoYazisi();
    const kese = document.querySelector('.kese');
    if (kese?.lastChild) kese.lastChild.textContent = Math.floor(yeni.altin).toLocaleString(dil);
    return;
  }
  onceki = metin;
  ciz();
});
