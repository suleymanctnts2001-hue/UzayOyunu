import type { Cevir, Dil } from '../../dil';
import { sayiYaz } from '../../dil';
import type { Komut, KomutSonucu } from '../../mantik/komut';
import {
  agac, aktifDegerleri, aktifTanimi, artirmaEngeli, bosPuan, DAL_ADLARI, enYuksekPuan, harcananPuan, kilitNedeni, pasifTuru,
  sifirlamaBedeli, yetenekYeri, YETENEK_YUVASI, type Agac, type Aktif, type Pasif, type Yetenek,
} from '../../mantik/yetenek';
import type { PencereDurumu } from '../../pencere/kanallar';
import veri from '../../veri/yetenekler.json';
import { degerYazisi, pasifDegeri, yetenekAciklamasi, yetenekAdi, yetenekIkonu } from '../yetenekYazisi';
import { basiliTut, el, elmaslar, resim } from './el';
import { OnizlemeCizimi } from './onizleme';

export interface PanelOrtak {
  d: PencereDurumu;
  t: Cevir;
  dil: Dil;
  gonder(komut: Komut): Promise<(KomutSonucu & { tamam: true }) | null>;
  ciz(): void;
  yuzde(x: number): string;
}
export interface YetenekArayuzu {
  secili: Yetenek | null;
  sifirlaOnayi: boolean;
  sonTik: { id: Yetenek; an: number } | null;
  onizleme: OnizlemeCizimi | null;
}
export const yeniYetenekArayuzu = (): Omit<YetenekArayuzu, 'onizleme'> => ({ secili: null, sifirlaOnayi: false, sonTik: null });

type Durum = 'tam' | 'var' | 'acik' | 'kilit';
const CIFT_TIK = 350;
/** Satır başına bir açılış seviyesi, 944×532 tasarım pikseli. */
const SEVIYELER = [...veri.acilis.pasif, veri.acilis.usta];
const satirY = (i: number) => 108 + i * 42.4;
const DUGUM = 46;
const AKTIF = 54;
const NIHAI = 58;
const sutunX = (dal: number) => 62 + dal * 130;
const AKTIF_X = 452;
const DAL_IKONU = { saldiri: 'sembol/set_nova.png', savunma: 'sembol/set_titan.png', uzmanlik: 'menu/yetenek.png' };

/** Geminin seviyesinden sonra ilk açılacak aktifler. */
export function siradakiAktifler(a: Agac, seviye: number): { seviye: number; adet: number } | null {
  const { aktif, nihai } = veri.acilis;
  const i = aktif.findIndex((s) => s > seviye);
  return i >= 0 ? { seviye: aktif[i]!, adet: a.aktif[i]!.length } : nihai > seviye ? { seviye: nihai, adet: 1 } : null;
}

export function yetenekPaneli({ d, t, dil, gonder, ciz }: PanelOrtak, a: YetenekArayuzu): HTMLElement {
  const { sinif, seviye, yetenek: y } = d;
  const agaci = agac(sinif);
  const puan = (id: Yetenek) => y.puan[id] ?? 0;
  const artir = (id: Yetenek, adet = 1) => gonder({ tur: 'yetenekArtir', id, adet });
  if (a.secili && !yetenekYeri(agaci, a.secili)) a.secili = null; // Sınıf değişmiş, öteki ağacın yeteneği
  const secili = (a.secili ??= y.yuvalar[0] ?? agaci.dallar.saldiri.pasif[0]!);
  const bos = bosPuan(y, seviye);

  const tikla = (id: Yetenek) => {
    // Panel her tıklamada yeniden kurulduğu için çift tıklama elle sayılır.
    const simdi = Date.now();
    const cift = a.sonTik?.id === id && simdi - a.sonTik.an < CIFT_TIK;
    a.sonTik = cift ? null : { id, an: simdi };
    a.secili = id;
    if (cift) void artir(id);
    else ciz();
  };

  const durumu = (id: Yetenek): Durum => {
    if (puan(id) >= enYuksekPuan(yetenekYeri(agaci, id)!.tur)) return 'tam';
    if (puan(id)) return 'var';
    // Öteki usta seçildiyse bu artık açılamaz.
    return kilitNedeni(agaci, y, id, seviye) || artirmaEngeli(agaci, y, id, seviye) === 'hata.tekUsta' ? 'kilit' : 'acik';
  };

  // --- Sol: seviyeler, 3 dal, aktifler ---
  const dugum = (id: Yetenek, x: number, sy: number, boy: number) => {
    const durum = durumu(id);
    const enCok = enYuksekPuan(yetenekYeri(agaci, id)!.tur);
    const adi = yetenekAdi(t, sinif, id);
    return el('button', {
      className: `ydug ${durum}${secili === id ? ' secili' : ''}`,
      stil: `left:${x - boy / 2}px;top:${sy - boy / 2}px;width:${boy}px;height:${boy}px`,
      title: `${adi}\n${yetenekAciklamasi(t, dil, sinif, id, Math.max(1, puan(id)))}`,
      ariaLabel: `${adi} ${puan(id)}/${enCok}`,
      ariaPressed: String(secili === id),
      onclick: () => tikla(id),
    }, el('span', {}, resim(yetenekIkonu(sinif, id))),
    durum !== 'kilit' && el('b', {}, `${puan(id)}/${enCok}`),
    durum === 'acik' && el('i', {}, '+'), durum === 'kilit' && resim('menu/kilit.png', 'kilit'));
  };
  const cizgiler: string[] = [];
  const dallar = DAL_ADLARI.map((ad, no) => {
    const { pasif, usta } = agaci.dallar[ad];
    const yer = (i: number) => [sutunX(no) + (i % 2 ? 89 : 35), satirY(i)] as const;
    const hepsi: Yetenek[] = [...pasif, usta];
    hepsi.forEach((id, i) => {
      if (i === 0) return;
      const [[x1, y1], [x2, y2]] = [yer(i - 1), yer(i)];
      const acik = durumu(id) !== 'kilit';
      const kesik = `<path d="M${x1} ${y1}V${y2}H${x2}" stroke="${acik ? '#4aaaf0' : '#1e3454'}" stroke-width="${acik ? 2.4 : 1.5}"/>`;
      if (acik) cizgiler.push(kesik);
      else cizgiler.unshift(kesik);
    });
    return [
      el('div', { className: 'ydal kutu', stil: `left:${sutunX(no)}px` }, el('h2', {}, resim(DAL_IKONU[ad]), t(`yetenekEkrani.dal.${ad}`))),
      ...hepsi.map((id, i) => dugum(id, ...yer(i), DUGUM)),
    ];
  });
  const cizgi = el('div', { className: 'ycizgi' });
  cizgi.innerHTML = `<svg viewBox="0 0 594 532" fill="none">${cizgiler.join('')}</svg>`;
  const aktifler = [
    el('div', { className: 'ydal aktif kutu', stil: `left:${AKTIF_X}px` }, el('h2', {}, t('yetenekEkrani.aktifler'))),
    ...agaci.aktif.flatMap((cift, i) => cift.map((id, k) => dugum(id, AKTIF_X + (k ? 99 : 35), satirY(1 + 2 * i), AKTIF))),
    dugum(agaci.nihai, AKTIF_X + 67, satirY(9) - 4, NIHAI),
  ];

  // --- Sağ: önizleme ve seçili yetenek ---
  const { tur, seviye: acilis, onceki } = yetenekYeri(agaci, secili)!;
  const [sv, enCok] = [puan(secili), enYuksekPuan(tur)];
  const engel = artirmaEngeli(agaci, y, secili, seviye);
  const verilecek = engel ? 0 : Math.min(bos, enCok - sv);
  const gosterilen = Math.max(1, sv);
  const tanim = tur === 'aktif' ? aktifTanimi(secili as Aktif) : null;
  const sayi = (x: number) => x.toLocaleString(dil, { maximumFractionDigits: 1 });
  /** Seviyeyle değişen değer: hasar, kalkan, onarım; süreli skillde bekleme. */
  const deger = (): { ad: string; yaz(n: number): string } | null => {
    if (tur === 'usta') return null;
    if (tur === 'pasif') {
      const eksi = pasifTuru(secili as Pasif).tur === 'bekleme' ? '-' : '+';
      return { ad: t(`yetenek.${pasifTuru(secili as Pasif).tur}`), yaz: (n) => `${eksi}${degerYazisi(t, dil, 'deger', pasifDegeri(secili as Pasif, n))}` };
    }
    const [ana] = [tanim!.ana ?? []].flat();
    if (!ana) return { ad: t('bilgi.bekleme'), yaz: (n) => degerYazisi(t, dil, 'bekleme', aktifDegerleri(secili as Aktif, n).bekleme) };
    const ad = tanim!.saniyelik ? 'bilgi.saniyelik' : ana === 'kalkan' ? 'bilgi.kalkan' : ana === 'sifa' ? 'bilgi.sifa' : 'bilgi.hasar';
    return { ad: t(ad), yaz: (n) => degerYazisi(t, dil, ana, aktifDegerleri(secili as Aktif, n).etki[ana]!) };
  };
  const d1 = deger();
  const neden = sv >= enCok ? '' : seviye < acilis ? t('yetenekEkrani.acilir', { seviye: acilis })
    : onceki && !puan(onceki) ? t('yetenekEkrani.once', { ad: yetenekAdi(t, sinif, onceki) })
      : engel === 'hata.tekUsta' ? t('hata.tekUsta') : '';

  a.onizleme ??= new OnizlemeCizimi(t, dil);
  a.onizleme.goster({ sinif, id: secili, seviye: gosterilen, ozellikler: d.ozellikler, n: d.n },
    tur === 'pasif' ? `${d1!.yaz(gosterilen)} ${d1!.ad}` : yetenekAdi(t, sinif, secili), d.ayarlar);

  // --- Savaşta kullanılan 2 skill ---
  const takili = y.yuvalar.slice(0, d.acikYuva).indexOf(secili as Aktif);
  const takilabilir = tur === 'aktif' && sv > 0 && takili < 0;
  const yuvalar = Array.from({ length: YETENEK_YUVASI }, (_, i) => {
    const id = y.yuvalar[i];
    const kilitli = i >= d.acikYuva;
    const tak = () => void gonder({ tur: 'yetenekKusan', yuva: i, id: secili as Aktif });
    const sec = () => { a.secili = id!; ciz(); };
    const ad = kilitli ? t('yetenekEkrani.yuvaKilitli') : id ? t(`yetenek.${id}`) : t('yetenekEkrani.yuvaBos');
    return el('div', { className: `yyuva${kilitli ? ' kilitli' : id ? '' : ' bos'}${takilabilir && !kilitli ? ' takilir' : ''}` },
      el('button', { className: 'yikon', disabled: kilitli || (!id && !takilabilir), title: takilabilir && !kilitli ? t('dugme.yetenekKusan') : ad, onclick: takilabilir ? tak : sec },
        el('span', {}, kilitli ? resim('menu/kilit.png', 'kilit') : id ? resim(yetenekIkonu(sinif, id)) : null)),
      el('b', { className: 'no' }, String(i + 1)),
      !kilitli && !!id && el('b', { className: 'sv' }, t('esya.seviye', { seviye: puan(id) })),
      !kilitli && !!id && el('button', { className: 'cikar', title: t('dugme.yetenekCikar'), ariaLabel: t('dugme.yetenekCikar'), onclick: () => void gonder({ tur: 'yetenekKusan', yuva: i, id: null }) }, '×'),
      el('small', {}, ad));
  });

  const siradaki = siradakiAktifler(agaci, seviye);
  const bedel = sifirlamaBedeli(y, seviye, d.hayatBonusu.iadeUcreti);
  const onayla = (acik: boolean) => { a.sifirlaOnayi = acik; ciz(); };
  return el('section', { className: 'yetenekler' },
    el('div', { className: 'ysinif' }, resim(`sembol/sinif_${sinif}.png`), t(`sinif.${sinif}`), el('b', {}, t('esya.seviye', { seviye }))),
    el('div', { className: `ypuan kutu${bos > 0 ? '' : ' yok'}` }, t('yetenekEkrani.harcanacak'), el('b', {}, String(Math.max(0, bos)))),
    ...SEVIYELER.map((n, i) => el('div', { className: `yplaka kutu${seviye >= n ? '' : ' uzak'}`, stil: `top:${satirY(i) - 13}px` }, t('esya.seviye', { seviye: n }))),
    ...dallar.map((x) => x[0]!), aktifler[0]!, cizgi, ...dallar.flatMap((x) => x.slice(1)), ...aktifler.slice(1),
    el('aside', { className: 'ysag kutu' }, a.onizleme.tuval,
      el('span', { className: 'yrozet' }, t('yetenekEkrani.onizleme')),
      el('div', { className: 'ybuyuk' }, el('span', {}, resim(yetenekIkonu(sinif, secili)))),
      el('div', { className: 'ytanim' }, el('h2', {}, yetenekAdi(t, sinif, secili)),
        el('p', {}, el('b', {}, t(`yetenekEkrani.${tur}`)), tanim ? ` · ${t('yetenekEkrani.herSaniye', { sn: sayi(aktifDegerleri(secili as Aktif, gosterilen).bekleme) })}` : ''),
        el('p', { className: 'acikla' }, yetenekAciklamasi(t, dil, sinif, secili, gosterilen))),
      elmaslar(sv, enCok, !engel, 'yelmas'),
      el('b', { className: 'yseviye' }, t('yetenekEkrani.seviye', { simdi: sv, enCok })),
      el('span', { className: 'yneden' }, neden),
      el('div', { className: 'ydeger' }, ...(d1
        ? [el('span', {}, d1.ad), el('b', {}, sv ? d1.yaz(sv) : '–'), sv < enCok && el('i', {}), sv < enCok && el('b', { className: 'arti' }, d1.yaz(sv + 1))]
        : [el('span', {}, t('yetenekEkrani.tekUsta'))])),
      el('button', { className: 'dugme ana kutu ygelistir', disabled: !!engel, title: t(engel ?? 'dugme.basiliTut'), ...basiliTut(() => artir(secili)) },
        t(sv >= enCok ? 'hayat.dolu' : 'dugme.gelistir').toLocaleUpperCase(dil)),
      el('button', { className: 'dugme kutu yhepsi', disabled: verilecek < 1, onclick: () => void artir(secili, verilecek) },
        t('dugme.hepsiniVer') + (verilecek ? ` (${verilecek})` : '')),
      el('h3', { className: takilabilir ? 'takilir' : '' }, t(takilabilir ? 'yetenekEkrani.yuvaSec' : 'yetenekEkrani.kullanilan').toLocaleUpperCase(dil)),
      el('div', { className: 'yyuvalar' }, ...yuvalar),
      siradaki && el('span', { className: 'ysiradaki' }, t('yetenekEkrani.siradaki', siradaki)),
      el('button', { className: 'ysifirla', disabled: harcananPuan(y) === 0, onclick: () => onayla(true) }, t('yetenekEkrani.sifirla'))),
    a.sifirlaOnayi && el('div', { className: 'operde' }, el('div', { className: 'okutu kutu', role: 'alertdialog' },
      el('h3', {}, t('yetenekEkrani.sifirla')),
      el('p', {}, t('yetenekEkrani.sifirlaSoru', { puan: harcananPuan(y), altin: sayiYaz(bedel, dil) })),
      d.altin < bedel && el('p', { className: 'eksi' }, t('hata.altinYetmez')),
      el('div', { className: 'oalt' },
        el('button', { className: 'dugme uyari kutu', disabled: d.altin < bedel, onclick: () => { a.sifirlaOnayi = false; void gonder({ tur: 'yetenekSifirla' }); } }, t('dugme.yetenekSifirla')),
        el('button', { className: 'dugme kutu', onclick: () => onayla(false) }, t('dugme.vazgec'))))));
}

/** Puanları sıfırlamaya altın yetiyor mu? */
export const sifirlanabilir = (d: PencereDurumu) => d.altin >= sifirlamaBedeli(d.yetenek, d.seviye, d.hayatBonusu.iadeUcreti);
