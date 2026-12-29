import type { Anahtar } from '../../dil';
import type { Esya } from '../../mantik/esya';
import { cekilebilir } from '../../mantik/steamCekme';
import { cesitBul, cesittenEsya } from '../../mantik/steamTanim';
import type { PencereDurumu } from '../../pencere/kanallar';
import veri from '../../veri/esyalar.json';
import steam from '../../veri/steamEsya.json';
import { gorselAdresi } from '../gorseller';
import { el, resim, type Cocuk, nadirlikTasi } from './el';
import type { EsyaOrtak } from './isleme';

export interface SteamArayuzu {
  /** Yuvalara konan, henüz gönderilmemiş eşyalar. */
  secilen: string[];
  onay: boolean;
  isleniyor: boolean;
  /** Onayı sorulan geri çekmenin Steam numarası. */
  geri: string | null;
  /** Sonucu bildirilecek gönderme. */
  sonuc: Set<string> | null;
}
export const yeniSteamArayuzu = (): SteamArayuzu => ({ secilen: [], onay: false, isleniyor: false, geri: null, sonuc: null });

const { yuva: HERKESE } = steam.cekme;
const simdiAcik = (d: PencereDurumu) => d.steam.yuvalar.flatMap((y, i) => ((!y || y.bitis <= Date.now() + d.steam.saatFarki) && (i < HERKESE || d.steam.dlc) ? [i] : []));

/** Çantadaki eşyayı boş yuvaya koyar. Oyunda hiçbir şey değişmez. */
export function yuvayaKoy(a: SteamArayuzu, d: PencereDurumu, id: string): boolean {
  const e = d.canta.find((x) => x.id === id);
  if (!e || !cekilebilir(e) || a.secilen.includes(id) || d.steam.sira.includes(id)) return false;
  if (a.secilen.length + d.steam.sira.length >= simdiAcik(d).length) return false;
  a.secilen.push(id);
  return true;
}

/** Eşyanın zincirlendiği ya da çözüldüğü an: pencere yeniden çizilse de hareket kaldığı yerden sürer. */
const zincirAni = new Map<string, { var_: boolean; an: number }>();
const SURE = 650;
/** `gorseller/zincir/zincir_8kare.png`: 1-4 kilitlenme, 5 duran, 6-8 kırılma. */
export function zincirCiz(id: string, var_: boolean): HTMLElement | false {
  const onceki = zincirAni.get(id);
  if (!onceki) zincirAni.set(id, { var_, an: -Infinity });
  else if (onceki.var_ !== var_) zincirAni.set(id, { var_, an: performance.now() });
  const yas = performance.now() - zincirAni.get(id)!.an;
  if (!var_ && yas > SURE) return false;
  return el('i', {
    className: `zincir${yas < SURE ? (var_ ? ' kilitlenir' : ' kirilir') : ''}`,
    stil: `background-image:url("${gorselAdresi('zincir/zincir_8kare.png')}")${yas < SURE ? `;--yas:-${Math.round(yas)}ms` : ''}`,
  });
}

const SUTUN = 6;
const EN_AZ_GOZ = 30;

/** Steam'e Çek ekranı (`dokuman/ARAYUZ.md` 8). */
export function steamPaneli(o: EsyaOrtak & { bildir: (metin: string, kotu?: boolean) => void }, a: SteamArayuzu): HTMLElement {
  const { d, t, ciz, gonder, renk, esyaStili, esyaIci, esyaAdi, sadeAd } = o;
  const s = d.steam;
  const simdi = Date.now() + s.saatFarki;
  a.secilen = a.secilen.filter((id) => !s.sira.includes(id) && d.canta.some((e) => e.id === id && cekilebilir(e))).slice(0, simdiAcik(d).length);
  const nadirlik = (e: Esya) => t(`nadirlik.${veri.nadirlikler[e.nadirlik]!.ad}` as Anahtar);
  const sureYaz = (ms: number, uzun = false) => {
    const dk = Math.max(1, Math.ceil(ms / 60_000));
    const gun = Math.floor(dk / 1440);
    return gun > 0 ? t(uzun ? 'steamCek.gunSaatUzun' : 'steamCek.gunSaat', { gun, saat: Math.floor((dk % 1440) / 60) }) : t('steamCek.saatDk', { saat: Math.floor(dk / 60), dk: dk % 60 });
  };

  // Çekilebilenler, sonda cevabı beklenenler. Steam'dekiler yalnızca aşağıdaki kartlarda. Basınca yuvaya girer, yeniden basınca çıkar
  const liste = [...d.canta].filter((e) => e.zincir?.no === '' || cekilebilir(e))
    .sort((x, y) => Number(!!x.zincir) - Number(!!y.zincir) || y.nadirlik - x.nadirlik || y.seviye - x.seviye || (x.goz ?? 0) - (y.goz ?? 0));
  const koy = (e: Esya) => {
    if (a.secilen.includes(e.id)) a.secilen = a.secilen.filter((x) => x !== e.id);
    else if (!yuvayaKoy(a, d, e.id)) o.bildir(t(e.zincir ? 'hata.zincirli' : 'hata.steamYuva'), true);
    ciz();
  };
  const hucreler: HTMLElement[] = liste.map((e) => el('button', {
    ...(cekilebilir(e) && { esya: e.id }), title: esyaAdi(e), stil: esyaStili(e),
    className: `hucre kutu ekutu${a.secilen.includes(e.id) || s.sira.includes(e.id) ? ' konmus' : ''}`, onclick: () => koy(e),
  }, ...esyaIci(e)));
  while (hucreler.length < EN_AZ_GOZ || hucreler.length % SUTUN) hucreler.push(el('div', { className: 'hucre kutu ekutu bos' }));

  // Gönderilecekler
  const acik = simdiAcik(d);
  const konan = [...s.sira.map((id) => ({ id, sirada: true })), ...a.secilen.map((id) => ({ id, sirada: false }))]
    .flatMap(({ id, sirada }) => { const e = d.canta.find((x) => x.id === id); return e ? [{ e, sirada }] : []; });
  const yuva = (sinif: string, kutu: HTMLElement, ...alt: Cocuk[]) => el('div', { className: `syuva ${sinif}` }, kutu, el('span', {}, ...alt));
  let siradaki = true;
  const yuvalar = s.yuvalar.map((y, i): HTMLElement => {
    if (y && y.bitis > simdi) {
      return yuva('gonderildi', el('div', { className: 'skutu kutu', title: `${esyaAdi(cesittenEsya('', cesitBul(y.tanim)!))} · ${t('steamCek.yuvaSuresi')}` }, el('i')), sureYaz(y.bitis - simdi));
    }
    if (!acik.includes(i)) return yuva('depo', el('div', { className: 'skutu kutu', title: t('steamCek.dlcBilgi') }, resim('menu/depo.png')), t('steamCek.dlc'));
    const k = konan[acik.indexOf(i)];
    if (!k) {
      const parlak = siradaki;
      siradaki = false;
      return yuva(parlak ? 'bosYuva parlak' : 'bosYuva', el('div', { className: 'skutu kutu' }, '+'), t('steamCek.esyaKoy'));
    }
    const neden = s.hatalar[k.e.id];
    return yuva(k.sirada ? 'dolu bekler' : 'dolu', el('button', {
      className: 'hucre kutu ekutu', stil: esyaStili(k.e), title: neden && k.sirada ? t(neden) : esyaAdi(k.e), disabled: a.isleniyor,
      onclick: () => { if (k.sirada) void gonder({ tur: 'steamIptal', id: k.e.id }); else koy(k.e); },
    }, ...esyaIci(k.e)), ...(k.sirada ? [t('steamCek.siradaKisa')] : [nadirlikTasi(k.e.nadirlik, ''), el('b', { stil: `color:${renk(k.e)}` }, nadirlik(k.e))]));
  });
  const herkese = s.dlc ? s.yuvalar.length : HERKESE;
  const adet = a.secilen.length;
  const cek = async () => {
    a.onay = false;
    a.isleniyor = true;
    const idler = a.secilen;
    ciz();
    const once = new Set(idler);
    const sonuc = await gonder({ tur: 'steamCek', idler });
    a.isleniyor = false;
    if (sonuc) a.secilen = [];
    a.sonuc = sonuc ? once : null;
    ciz();
  };
  // Bir önceki göndermenin sonucu, yeni durum gelince yazılır
  if (a.sonuc) {
    const gelen = [...a.sonuc].filter((id) => d.canta.some((e) => e.id === id && e.zincir?.no));
    const olmayan = [...a.sonuc].filter((id) => s.hatalar[id] || s.sira.includes(id));
    if (gelen.length + olmayan.length >= a.sonuc.size) {
      const ilk = olmayan.map((id) => s.hatalar[id]).find((x) => x);
      const neden = ilk && t(ilk);
      const metin = [gelen.length > 0 && t('steamCek.gonderildi', { adet: gelen.length }), neden].filter(Boolean).join(' ');
      a.sonuc = null;
      queueMicrotask(() => { o.bildir(metin, gelen.length === 0); ciz(); });
    }
  }
  const al = async (no: string) => {
    a.geri = null;
    a.isleniyor = true;
    ciz();
    const sonuc = await gonder({ tur: 'oyunaAl', no });
    a.isleniyor = false;
    if (sonuc?.esya) o.bildir(t('steamCek.geldi', { ad: esyaAdi(sonuc.esya) }));
    ciz();
  };

  const kartlar = s.esyalar.map(({ no, cesit, id, acilis, gorunmez }) => {
    const kalan = acilis - simdi;
    const e = d.canta.find((x) => x.id === id) ?? cesittenEsya('', cesit);
    return el('div', { className: 'skart kutu', stil: `--c:color-mix(in srgb, ${renk(e)} 60%, #000)` },
      el('div', { className: 'hucre kutu ekutu', stil: esyaStili(e) }, ...esyaIci(e)),
      el('div', {}, el('b', { stil: `color:${renk(e)}` }, sadeAd(e)), el('span', {}, `${nadirlik(e)} · ${t('esya.seviye', { seviye: e.seviye })}`)),
      gorunmez ? el('p', { className: 'gorunmez', title: t('steamCek.gorunmezBilgi') }, t('steamCek.gorunmez'))
        : kalan > 0 ? el('p', {}, t('steamCek.geriAlma', { sure: sureYaz(kalan, true) }), el('i', { stil: `--dolu:${100 - (100 * kalan) / (steam.cekme.geriAlmaGun * 86_400_000)}%` }))
        : el('p', { className: id ? 'hazir' : 'pazar' }, t(id ? 'steamCek.hazir' : 'steamCek.pazardanKisa')),
      el('button', { className: 'dugme kutu', disabled: !s.bagli || a.isleniyor || kalan > 0 || !!gorunmez, title: gorunmez ? t('steamCek.gorunmezBilgi') : kalan > 0 ? t('hata.steamErken') : id ? '' : t('steamCek.pazardan'), onclick: () => { a.geri = no; ciz(); } }, t(id ? 'steamCek.geriCek' : 'steamCek.oyunaAl')));
  });

  const sonraki = Math.min(...s.yuvalar.slice(0, herkese).flatMap((y) => (y && y.bitis > simdi ? [y.bitis] : [])));
  const geri = s.esyalar.find((x) => x.no === a.geri && !x.gorunmez);
  const geriOnayi = (): HTMLElement | false => {
    if (!geri) return false;
    const e = d.canta.find((x) => x.id === geri.id) ?? cesittenEsya('', geri.cesit);
    return el('div', { className: 'operde' }, el('div', { className: 'okutu kutu' },
      el('h3', {}, t(geri.id ? 'steamCek.geriBaslik' : 'steamCek.alBaslik')), el('div', { className: 'hucre kutu ekutu', stil: esyaStili(e) }, ...esyaIci({ ...e, zincir: undefined })),
      el('b', { stil: `color:${renk(e)}` }, esyaAdi(e)), el('p', {}, t('steamCek.geriOnay')),
      el('div', { className: 'oalt' }, el('button', { className: 'dugme kutu', onclick: () => { a.geri = null; ciz(); } }, t('steamCek.vazgec')),
        el('button', { className: 'dugme ana kutu', onclick: () => void al(geri.no) }, t(geri.id ? 'steamCek.geriCek' : 'steamCek.oyunaAl')))));
  };
  return el('section', { className: 'steamCek' }, geriOnayi(),
    el('div', { className: 'skalan kutu' }, el('span', {}, t('steamCek.bosYuvaKisa')), el('b', {}, `${acik.length - konan.length} / ${herkese}`),
      el('em', {}, Number.isFinite(sonraki) ? t('steamCek.sonraki', { sure: sureYaz(sonraki - simdi) }) : t('steamCek.yuvaSuresi'))),
    el('div', { className: 'spanel sliste nisanli kutu' }, el('h2', {}, t('steamCek.cekilebilirEsyalar'), el('em', {}, String(liste.filter((e) => !e.zincir).length))),
      el('div', { className: 'sizgara' }, ...hucreler), el('p', {}, t(liste.length ? 'steamCek.ipucu' : 'reset.satilabilirYok'))),
    el('div', { className: 'spanel sgonder kutu' }, el('h2', {}, t('steamCek.gonderilecek'), el('em', {}, t(s.sira.length > 0 ? 'steamCek.siraBilgi' : 'steamCek.zincirBilgi'))),
      el('div', { className: 'syuvalar' }, ...yuvalar),
      el('button', { className: 'scek kutu', disabled: adet === 0 || !s.bagli || a.isleniyor, onclick: () => { a.onay = true; ciz(); } },
        resim('sembol/steam_damga.png'), a.isleniyor ? t('steamCek.isleniyor') : adet > 0 ? t('steamCek.dugme', { adet }) : t('steamCek.dugmeBos'))),
    el('div', { className: 'spanel ssteam kutu' }, el('h2', {}, t('steamCek.steamdeki'), el('em', { className: s.bagli ? 'bagli' : 'kopuk' }, t(s.bagli ? 'steamCek.bagli' : 'steamCek.bagliDegil'))),
      kartlar.length > 0 ? el('div', { className: 'skartlar' }, ...kartlar) : el('p', { className: 'sbos' }, t('steamCek.bos'))),
    a.onay && adet > 0 && el('div', { className: 'operde' }, el('div', { className: 'okutu kutu' },
      el('h3', {}, t('steamCek.onayBaslik', { adet })), el('div', { className: 'odizi' }, ...a.secilen.map((id) => {
        const e = d.canta.find((x) => x.id === id)!;
        return el('div', { className: 'hucre kutu ekutu', stil: esyaStili(e), title: esyaAdi(e) }, ...esyaIci(e));
      })), el('p', {}, t('steamCek.onay')),
      el('div', { className: 'oalt' }, el('button', { className: 'dugme kutu', onclick: () => { a.onay = false; ciz(); } }, t('steamCek.vazgec')),
        el('button', { className: 'dugme ana kutu', onclick: () => void cek() }, t('steamCek.evet'))))));
}
