import type { Anahtar } from '../../dil';
import type { Esya } from '../../mantik/esya';
import { cekilebilir } from '../../mantik/steamCekme';
import { cesitBul, cesittenEsya } from '../../mantik/steamTanim';
import type { PencereDurumu } from '../../pencere/kanallar';
import veri from '../../veri/esyalar.json';
import steam from '../../veri/steamEsya.json';
import Y from '../../../gorseller/steam_ekrani/yerlesim.json';
import { gorselAdresi } from '../gorseller';
import { el, resim, type Cocuk } from './el';
import type { EsyaOrtak } from './isleme';

const SUZGEC = ['hepsi', 'cekilebilir', 'zincirli'] as const;
export interface SteamArayuzu {
  suzgec: (typeof SUZGEC)[number];
  /** Yuvalara konan, henüz gönderilmemiş eşyalar. */
  secilen: string[];
  onay: boolean;
  isleniyor: boolean;
  dlcBilgi: boolean;
  /** Sonucu bildirilecek gönderme. */
  sonuc: Set<string> | null;
}
export const yeniSteamArayuzu = (): SteamArayuzu => ({ suzgec: 'hepsi', secilen: [], onay: false, isleniyor: false, dlcBilgi: false, sonuc: null });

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
/** GEÇİCİ: `gorseller/zincir/zincir_8kare.png` gelene kadar kodla çizilir. */
export function zincirCiz(id: string, var_: boolean): SVGSVGElement | false {
  const onceki = zincirAni.get(id);
  if (!onceki) zincirAni.set(id, { var_, an: -Infinity });
  else if (onceki.var_ !== var_) zincirAni.set(id, { var_, an: performance.now() });
  const yas = performance.now() - zincirAni.get(id)!.an;
  if (!var_ && yas > SURE) return false;
  const halkalar = (x1: number, y1: number, x2: number, y2: number) => {
    const aci = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    return Array.from({ length: 9 }, (_, i) => {
      const [x, y] = [x1 + ((x2 - x1) * i) / 8, y1 + ((y2 - y1) * i) / 8];
      return `<rect x="${x - 7}" y="${y - (i % 2 ? 1.6 : 3.6)}" width="14" height="${i % 2 ? 3.2 : 7.2}" rx="${i % 2 ? 1.6 : 3.6}" transform="rotate(${aci} ${x} ${y})"/>`;
    }).join('');
  };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', `zincir${yas < SURE ? (var_ ? ' kilitlenir' : ' kirilir') : ''}`);
  if (yas < SURE) svg.style.setProperty('--yas', `-${Math.round(yas)}ms`);
  svg.innerHTML = `<g class="halka bir">${halkalar(27, 27, 96, 96)}</g><g class="halka iki">${halkalar(96, 4, 4, 96)}</g>
    <g class="asma"><path d="M39 50V40a11 11 0 0 1 22 0v10" fill="none" stroke="#1b2536" stroke-width="10"/><path d="M39 50V40a11 11 0 0 1 22 0v10" fill="none" stroke="#c3cfdf" stroke-width="5.5"/>
    <rect x="31" y="47" width="38" height="31" rx="5" fill="#8d9db3" stroke="#1b2536" stroke-width="2.5"/><rect x="33.5" y="49.5" width="33" height="9" rx="3" fill="#b7c4d6"/><circle cx="50" cy="60" r="4.5" fill="#38c6ff"/><rect x="48" y="61" width="4" height="10" rx="2" fill="#38c6ff"/></g>`;
  return svg;
}

const yer = (x: number, y: number, en: number, boy: number) => `left:${x}px;top:${y}px;width:${en}px;height:${boy}px;`;
const panel = ([x, y, x2, y2]: readonly number[]) => yer(x!, y!, x2! - x!, y2! - y!);

export function steamPaneli(o: EsyaOrtak & { bildir: (metin: string, kotu?: boolean) => void }, a: SteamArayuzu): HTMLElement {
  const { d, t, ciz, gonder, renk, esyaResmi, esyaIci, esyaAdi } = o;
  const s = d.steam;
  const simdi = Date.now() + s.saatFarki;
  a.secilen = a.secilen.filter((id) => !s.sira.includes(id) && d.canta.some((e) => e.id === id && cekilebilir(e))).slice(0, simdiAcik(d).length);
  const nadirlik = (e: Esya) => t(`nadirlik.${veri.nadirlikler[e.nadirlik]!.ad}` as Anahtar);
  const sureYaz = (ms: number) => {
    const dk = Math.max(1, Math.ceil(ms / 60_000));
    const gun = Math.floor(dk / 1440);
    return gun > 0 ? t('steamCek.gunSaat', { gun, saat: Math.floor((dk % 1440) / 60) }) : t('steamCek.saatDk', { saat: Math.floor(dk / 60), dk: dk % 60 });
  };

  // Çanta
  const g = Y.canta_izgara;
  const suzulen = [...d.canta].sort((x, y) => x.goz! - y.goz!)
    .filter((e) => a.suzgec === 'hepsi' || (a.suzgec === 'zincirli' ? !!e.zincir : cekilebilir(e)));
  const koy = (id: string) => {
    if (a.secilen.includes(id)) a.secilen = a.secilen.filter((x) => x !== id);
    else if (!yuvayaKoy(a, d, id)) {
      const e = d.canta.find((x) => x.id === id)!;
      o.bildir(t(e.zincir ? 'hata.zincirli' : e.uretildi ? 'kart.uretildi' : cekilebilir(e) ? 'hata.steamYuva' : 'hata.cekilemez'), true);
    }
    ciz();
  };
  const hucreler: HTMLElement[] = suzulen.map((e) => el('button', {
    ...(cekilebilir(e) && { esya: e.id }), title: esyaAdi(e), stil: `--r:${renk(e)}`,
    className: `khucre kutu${e.zincir ? ' zincirli' : cekilebilir(e) ? '' : ' olmaz'}${a.secilen.includes(e.id) || s.sira.includes(e.id) ? ' konmus' : ''}`,
    onclick: (olay: MouseEvent) => { if (olay.detail === 2) koy(e.id); },
  }, ...esyaIci(e)));
  while (hucreler.length < g.sutun * g.satir || hucreler.length % g.sutun) hucreler.push(el('div', { className: 'khucre kutu bos' }));

  // Gönderilecekler
  const c = Y.cekme_yuvalari;
  const acik = simdiAcik(d);
  const konan = [...s.sira.map((id) => ({ id, sirada: true })), ...a.secilen.map((id) => ({ id, sirada: false }))]
    .flatMap(({ id, sirada }) => { const e = d.canta.find((x) => x.id === id); return e ? [{ e, sirada }] : []; });
  const yuvalar = s.yuvalar.flatMap((y, i): Cocuk[] => {
    const stil = yer(c.x + i * c.adim, c.y, c.yuva, c.yuva);
    if (y && y.bitis > simdi) {
      const e = cesittenEsya('', cesitBul(y.tanim)!);
      return [el('div', { className: 'kyuva kutu dolu', stil: `${stil}--c:#2a5c58;`, title: esyaAdi(e) }, esyaResmi(e), el('i', {}, '🔒\uFE0E'), el('span', {}, sureYaz(y.bitis - simdi)))];
    }
    if (!acik.includes(i)) {
      return [el('button', { className: 'kyuva kutu dlc', stil, onclick: () => { a.dlcBilgi = !a.dlcBilgi; ciz(); } }, el('span', {}, t('steamCek.dlc')), el('b', {}, 'DLC'))];
    }
    const k = konan[acik.indexOf(i)];
    if (!k) return [el('div', { className: 'kyuva kutu bosYuva', stil }, '+')];
    const neden = s.hatalar[k.e.id];
    return [
      el('button', { className: `kyuva kutu${k.sirada ? ' bekler' : ''}`, stil: `${stil}--c:${renk(k.e)};--r:${renk(k.e)}`, title: neden && k.sirada ? t(neden) : esyaAdi(k.e), disabled: a.isleniyor,
        onclick: () => { if (k.sirada) void gonder({ tur: 'steamIptal', id: k.e.id }); else koy(k.e.id); } }, esyaResmi(k.e), k.sirada && el('span', {}, t('steamCek.siradaKisa'))),
      el('div', { className: 'kyuvaAdi', stil: `left:${c.x + i * c.adim + c.yuva / 2}px;top:${c.y + c.yuva + 16}px;color:${renk(k.e)}` }, nadirlik(k.e)),
    ];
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
    const sonuc = await gonder({ tur: 'oyunaAl', no });
    if (sonuc?.esya) o.bildir(t('steamCek.geldi', { ad: esyaAdi(sonuc.esya) }));
    ciz();
  };

  const r = Y.steam_satir;
  const satirlar = s.esyalar.map(({ no, cesit, id }) => {
    const e = d.canta.find((x) => x.id === id) ?? cesittenEsya('', cesit);
    return el('div', { className: 'ksatir kutu', stil: `height:${r.h}px` },
      el('div', { className: `khucre kutu${e.zincir ? ' zincirli' : ''}`, stil: `--r:${renk(e)}` }, esyaResmi(e), !!e.zincir && zincirCiz(e.id, true)),
      el('div', {}, el('b', { stil: `color:${renk(e)}` }, esyaAdi(e)), el('span', {}, t(id ? 'steamCek.cantandaZincirli' : 'steamCek.pazardan'))),
      el('button', { className: 'kal', disabled: !s.bagli || a.isleniyor, onclick: () => void al(no) }, t('steamCek.oyunaAl')));
  });

  const sonraki = Math.min(...s.yuvalar.slice(0, herkese).flatMap((y) => (y && y.bitis > simdi ? [y.bitis] : [])));
  const [ux, uy, ux2, uy2] = Y.uyari as [number, number, number, number];
  const [sx, sy, sx2, sy2] = Y.steam_panel as [number, number, number, number];
  return el('section', { className: 'steamCek', stil: `background-image:url("${gorselAdresi('steam_ekrani/pencere.png')}")` },
    el('h1', { stil: `left:${Y.baslik_merkez[0]}px;top:${Y.baslik_merkez[1]}px` }, t('steamCek.baslik')),
    el('div', { className: 'kpanel kutu', stil: panel(Y.canta_panel) }),
    el('h2', { stil: `left:${g.x}px;top:142px` }, t('steamCek.canta')),
    el('span', { className: 'ksag', stil: `right:${1536 - 616}px;top:142px;color:#9fb6dc` }, `${d.canta.length}/${d.cantaYeri}`),
    el('div', { className: 'ksuzgec', stil: yer(g.x, 164, 560, 33) }, ...SUZGEC.map((x) =>
      el('button', { className: `kutu${a.suzgec === x ? ' secili' : ''}`, onclick: () => { a.suzgec = x; document.querySelector('.kizgara')?.scrollTo(0, 0); ciz(); } }, t(`steamCek.${x}`)))),
    el('div', { className: 'kizgara', stil: yer(g.x - 1, g.y - 2, g.adim[0]! * g.sutun + 12, g.adim[1]! * g.satir + 2) }, ...hucreler),
    suzulen.length === 0 && el('p', { className: 'kbos', stil: yer(g.x, 480, 556, 40) }, t('steamCek.cantaBos')),
    el('div', { className: 'kpanel kutu kgonder', stil: panel(Y.gonderilecek_panel) }),
    el('h2', { stil: `left:${c.x}px;top:142px` }, t('steamCek.gonderilecek')),
    el('span', { className: 'ksag', stil: `right:${1536 - ux2}px;top:142px` }, t('steamCek.bosYuva', { bos: acik.length - konan.length, hepsi: herkese })),
    el('p', { className: 'kipucu', stil: `left:${c.x}px;top:174px` }, t(s.sira.length > 0 ? 'steamCek.siraBilgi' : 'steamCek.surukle')),
    el('div', { className: 'kgonder kyuvalar' }, ...yuvalar),
    a.dlcBilgi && !s.dlc && el('div', { className: 'kyuvaAdi dlcBilgi', stil: `left:${c.x + 4.96 * c.adim}px;top:${c.y + c.yuva + 16}px` }, t('steamCek.dlcBilgi')),
    el('div', { className: 'kuyari kutu', stil: yer(ux, uy, ux2 - ux, uy2 - uy) }, el('i', {}, '!'), el('div', {}, el('b', {}, t('steamCek.uyari')), el('span', {}, t('steamCek.uyariAlt')))),
    el('button', { className: 'kcek kutu', stil: panel(Y.dugme), disabled: adet === 0 || !s.bagli || a.isleniyor, onclick: () => { a.onay = true; ciz(); } },
      resim('sembol/steam_damga.png'), a.isleniyor ? t('steamCek.isleniyor') : adet > 0 ? t('steamCek.dugme', { adet }) : t('steamCek.dugmeBos')),
    el('div', { className: 'kpanel kutu', stil: panel(Y.steam_panel) }),
    el('h2', { stil: `left:${c.x}px;top:586px` }, t('steamCek.steamdeki')),
    el('div', { className: 'ksteamListe', stil: yer(r.x, r.y, r.w + 16, sy2 - r.y - 8) }, ...satirlar),
    satirlar.length === 0 && el('p', { className: 'kbos', stil: yer(sx, (sy + sy2) / 2, sx2 - sx, 40) }, t('steamCek.bos')),
    el('div', { className: 'kalt', stil: panel(Y.alt_bar) },
      el('span', { className: s.bagli ? 'bagli' : 'kopuk' }, t(s.bagli ? 'steamCek.bagli' : 'steamCek.bagliDegil')),
      el('b', {}, Number.isFinite(sonraki) ? t('steamCek.acilir', { sure: sureYaz(sonraki - simdi) }) : t('steamCek.hepsiBos', { adet: herkese })),
      el('em', {}, !s.dlc && t('steamCek.dlcAlt'))),
    a.onay && adet > 0 && el('div', { className: 'yperde' }, el('div', { className: 'yonay konay' },
      el('h3', {}, t('steamCek.onayBaslik', { adet })), el('div', { className: 'konayDizi' }, ...a.secilen.map((id) => {
        const e = d.canta.find((x) => x.id === id)!;
        return el('div', { className: 'khucre kutu', stil: `--r:${renk(e)}`, title: esyaAdi(e) }, esyaResmi(e));
      })), el('p', {}, t('steamCek.onay')),
      el('div', { className: 'konayAlt' }, el('button', { className: 'kal', onclick: () => { a.onay = false; ciz(); } }, t('steamCek.vazgec')),
        el('button', { className: 'kal evet', onclick: () => void cek() }, t('steamCek.evet'))))));
}
