import type { Anahtar, Cevir, Dil } from '../../dil';
import { sayiYaz } from '../../dil';
import type { Komut, KomutSonucu } from '../../mantik/komut';
import {
  agac, aktifDegerleri, aktifTanimi, artirmaEngeli, bosPuan, DAL_ADLARI, enYuksekPuan, harcananPuan, kilitNedeni, pasifTuru, sifirlamaBedeli,
  yetenekYeri, YETENEK_YUVASI, type Aktif, type Pasif, type Yetenek, type YetenekDali,
} from '../../mantik/yetenek';
import type { PencereDurumu } from '../../pencere/kanallar';
import parcalar from '../../../gorseller/yetenek_ekrani/parcalar.json';
import veri from '../../veri/yetenekler.json';
import { gorselAdresi } from '../gorseller';
import { degerYazisi, pasifDegeri, yetenekAciklamasi, yetenekAdi, yetenekIkonu } from '../yetenekYazisi';
import { basiliTut, el, resim, type Cocuk } from './el';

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
  /** Kuşan düğmesi iki yuvaya ayrıldı. */
  yuvaSecimi: boolean;
  sonTik: { id: Yetenek; an: number } | null;
}
export const yeniYetenekArayuzu = (): YetenekArayuzu => ({ secili: null, sifirlaOnayi: false, yuvaSecimi: false, sonTik: null });

// Bütün ölçüler 1536×1024'lük pencere.png pikselidir, CSS hepsini birlikte küçültür.
const Y = parcalar.yerlesim;
type Cerceve = 'kirmizi' | 'yesil' | 'mavi' | 'pirinc' | 'kilitli' | 'secili' | 'final' | 'final_kilitli';
const DAL: Record<YetenekDali, { cerceve: Cerceve; renk: string }> = {
  saldiri: { cerceve: 'kirmizi', renk: '#e2504a' },
  savunma: { cerceve: 'yesil', renk: '#4fc34a' },
  uzmanlik: { cerceve: 'mavi', renk: '#4a97e8' },
};
const CIFT_TIK = 350;
/** Kaydırmalı listenin üst kenarı ve boyu. */
const LISTE = { ust: 178, boy: 764 };
/** Pencere bundan darsa yazılar okunmaz: soldaki liste büyür ve aşağı kayar. */
const DAR_PENCERE = 760;
const DAR_BUYUTME = 1.35;

const yer = (x: number, y: number, en: number, boy: number) => `left:${x}px;top:${y}px;width:${en}px;height:${boy}px`;
/** Ortası verilen kutu. */
const ortali = ([x, y, en, boy]: readonly number[]) => yer(x! - en! / 2, y! - boy! / 2, en!, boy!);
const yazi = (sinif: string, [x, y]: readonly number[], ...ic: Cocuk[]) => el('div', { className: `yy ${sinif}`, stil: `left:${x}px;top:${y}px` }, ...ic);
const zemin = (ad: string) => `background-image:url("${gorselAdresi(`yetenek_ekrani/${ad}.png`)}")`;

export function yetenekPaneli({ d, t, dil, gonder, ciz, yuzde }: PanelOrtak, a: YetenekArayuzu): HTMLElement {
  const { sinif, seviye, yetenek: y } = d;
  const agaci = agac(sinif);
  const dar = innerWidth < DAR_PENCERE;
  const puan = (id: Yetenek) => y.puan[id] ?? 0;
  const artir = (id: Yetenek) => gonder({ tur: 'yetenekArtir', id });
  const secili = (a.secili ??= y.yuvalar[0] ?? agaci.dallar.saldiri.pasif[0]!);

  const tikla = (id: Yetenek) => {
    // Panel her tıklamada yeniden kurulduğu için çift tıklama elle sayılır.
    const simdi = Date.now();
    const cift = a.sonTik?.id === id && simdi - a.sonTik.an < CIFT_TIK;
    a.sonTik = cift ? null : { id, an: simdi };
    if (a.secili !== id) a.yuvaSecimi = false;
    a.secili = id;
    if (cift) void artir(id);
    else ciz();
  };

  // --- Soldaki liste ---
  const kat = dar ? DAR_BUYUTME : 1;
  const satirY = (no: number) => (no - LISTE.ust) * kat;
  const dugum = (id: Yetenek, x: number, sy: number, genislik: number, acikCerceve: Cerceve, enCokKat: number) => {
    const { tur } = yetenekYeri(agaci, id)!;
    const kilitli = kilitNedeni(agaci, y, id, seviye) !== null;
    const buyuk = acikCerceve === 'final';
    const ad: Cerceve = kilitli ? (buyuk ? 'final_kilitli' : 'kilitli') : secili === id && !buyuk ? 'secili' : acikCerceve;
    const { boyut, pencere } = parcalar[`cerceve_${ad}`] as { boyut: [number, number]; pencere: [number, number, number, number] };
    const oran = (genislik * Math.min(kat, enCokKat)) / boyut[0];
    const [px, py, pen, pboy] = pencere.map((n) => n * oran) as [number, number, number, number];
    const yuva = y.yuvalar.slice(0, d.acikYuva).indexOf(id as Aktif);
    const adi = yetenekAdi(t, sinif, id);
    return el('button', {
      className: `ydugum${kilitli ? ' kilitli' : puan(id) ? '' : ' bos'}${secili === id ? ' secili' : ''}`,
      stil: yer(x - px - pen / 2, satirY(sy) - py - pboy / 2, boyut[0] * oran, boyut[1] * oran),
      title: `${adi}\n${yetenekAciklamasi(t, dil, sinif, id, Math.max(1, puan(id)))}`,
      ariaLabel: `${adi} ${puan(id)}/${enYuksekPuan(tur)}`,
      ariaPressed: String(secili === id),
      onclick: () => tikla(id),
    },
    // İkon pencereden 1 piksel taşar ki çerçeveyle arasında boşluk kalmasın; köşeleri pencere gibi kesiktir.
    el('span', { className: 'ikon', stil: yer(px - 1, py - 1, pen + 2, pboy + 2) }, resim(yetenekIkonu(sinif, id))),
    el('span', { className: 'cerceve', stil: zemin(`cerceve_${ad}`) }),
    el('b', { stil: `left:${px + pen / 2}px;top:${py + pboy * 1.115}px` }, `${puan(id)}/${enYuksekPuan(tur)}`),
    yuva >= 0 && el('i', { stil: `${zemin('rozet')};left:${px + pen + 2}px;top:${py - 2}px` }, String(yuva + 1)));
  };

  const cizgiler: string[] = [];
  const dallar = DAL_ADLARI.flatMap((ad) => {
    const { pasif, usta } = agaci.dallar[ad];
    const sutun = Y.pasif.sutun_x[ad];
    const noktalar: { id: Yetenek; x: number; y: number }[] = [
      ...pasif.map((id, i) => ({ id: id as Yetenek, x: sutun + Y.pasif.kayma[i]!, y: Y.satir_y[i]! + Y.pasif.y_ek })),
      { id: usta, x: sutun, y: Y.usta.y },
    ];
    noktalar.slice(1).forEach((n, i) => {
      const o = noktalar[i]!;
      const orta = satirY(i === noktalar.length - 2 ? n.y - 54 : (o.y + n.y) / 2 + 5);
      const yol = `M${o.x} ${satirY(o.y)}V${orta}H${n.x}V${satirY(n.y)}`;
      const acik = puan(n.id) > 0;
      cizgiler.push(`<path d="${yol}" stroke="#08090c" stroke-width="7"/><path d="${yol}" stroke="${acik ? DAL[ad].renk : '#4a4e57'}" stroke-width="${acik ? 3.5 : 2.5}"/>`);
    });
    return noktalar.map(({ id, x, y: sy }) => id === usta
      ? dugum(id, x, sy, Y.usta.genislik, 'final', 1.2) : dugum(id, x, sy, Y.pasif.genislik, DAL[ad].cerceve, DAR_BUYUTME));
  });
  const aktifler = [
    ...agaci.aktif.flatMap((cift, i) => cift.map((id, k) =>
      dugum(id, Y.aktif.x[k]!, Y.satir_y[Y.seviyeler.indexOf(Y.aktif.satir[i]!)]! + Y.aktif.y_ek, Y.aktif.genislik, 'pirinc', 1.08))),
    dugum(agaci.nihai, Y.nihai.x, Y.nihai.y, Y.nihai.genislik, 'final', 1.2),
  ];
  const plakalar = Y.seviyeler.map((sv, i) => {
    const ad = [...veri.acilis.aktif, veri.acilis.nihai].includes(sv) ? 'plaka_pirinc' : 'plaka_celik';
    const [en, boy] = parcalar[ad].boyut as [number, number];
    const g = Y.seviye_plakasi.genislik;
    return el('div', { className: `plaka${seviye < sv ? ' uzak' : ''}`, stil: `${zemin(ad)};${ortali([Y.seviye_plakasi.x, satirY(Y.satir_y[i]!), g, (g * boy) / en])}` },
      el('small', {}, t('yetenekEkrani.sv')), el('b', {}, String(sv)));
  });
  const svg = el('div', { className: 'baglar' });
  svg.innerHTML = `<svg width="1040" height="${LISTE.boy * kat}" fill="none">${cizgiler.join('')}</svg>`;
  const liste = el('div', { className: `yliste${dar ? ' kayan' : ''}`, stil: yer(0, LISTE.ust, 1026, LISTE.boy) },
    el('div', { stil: `position:relative;height:${LISTE.boy * kat}px` }, svg, ...plakalar, ...dallar, ...aktifler));

  // --- Sağdaki bilgi paneli ---
  const { tur, seviye: acilis, onceki } = yetenekYeri(agaci, secili)!;
  const sv = puan(secili);
  const enCok = enYuksekPuan(tur);
  const engel = artirmaEngeli(agaci, y, secili, seviye);
  const satir = (ad: string, simdi: string, sonra?: string, kotu = false) => el('div', { className: 'satir' },
    el('span', {}, ad), el('b', { className: kotu ? 'eksi' : '' }, simdi), sonra !== undefined && sonra !== simdi && el('b', { className: 'arti' }, `> ${sonra}`));
  const aktifSatirlari = (id: Aktif) => {
    const tanim = aktifTanimi(id);
    const simdi = aktifDegerleri(id, Math.max(1, sv));
    const sonra = aktifDegerleri(id, sv > 0 && sv < enCok ? sv + 1 : Math.max(1, sv));
    const yaz = (ad: string, x: number) => degerYazisi(t, dil, ad, x);
    const etkiler = Object.keys(simdi.etki);
    return [
      ...etkiler.map((ad) => satir(t(`bilgi.${ad === 'hasar' && tanim.saniyelik ? 'saniyelik' : ad}` as Anahtar), yaz(ad, simdi.etki[ad]!), yaz(ad, sonra.etki[ad]!))),
      etkiler.length < 2 && satir(t(tanim.savunma ? 'bilgi.kullanim' : 'bilgi.hedef'), tanim.savunma ? t('bilgi.canAz', { oran: yuzde(veri.savunmaCanEsigi) }) : t(`bilgi.hedef.${tanim.hedef}`)),
      satir(t('bilgi.bekleme'), yaz('bekleme', simdi.bekleme), yaz('bekleme', sonra.bekleme)),
    ];
  };
  const pasifSatirlari = (id: Pasif) => {
    const { tur: p, sira } = pasifTuru(id);
    const yaz = (n: number) => `${p === 'bekleme' ? '-' : '+'}${yuzde(pasifDegeri(id, n))}`;
    return [
      satir(t(`yetenek.${p}`), yaz(sv), sv < enCok ? yaz(sv + 1) : undefined),
      sira > 0 && satir(t('bilgi.toplam'), yaz(puan(`${p}_1`) + puan(`${p}_2`))),
      p === 'kalkan_gucu' && satir(t('bilgi.dalgaKalkani'), `+${yuzde(pasifDegeri(id, sv) * veri.kalkanGucuDalgaPayi)}`),
    ];
  };
  const [bx, by, ben, bboy] = Y.sag.bilgi as [number, number, number, number];
  const bilgi = el('div', { className: 'bilgi', stil: `left:${bx}px;top:${by - bboy / 2}px;width:${ben}px` },
    ...(tur === 'aktif' ? aktifSatirlari(secili as Aktif) : tur === 'pasif' ? pasifSatirlari(secili as Pasif)
      : [el('p', {}, `${yetenekAciklamasi(t, dil, sinif, secili, 1)} ${t('yetenekEkrani.tekUsta')}`)]),
    onceki && satir(t('bilgi.sart'), yetenekAdi(t, sinif, onceki), undefined, !puan(onceki)),
    satir(t('bilgi.acilis'), t('bilgi.seviye', { n: acilis }), undefined, seviye < acilis));

  const dugme = (ad: 'pirinc' | 'yesil' | 'celik', alan: readonly number[], metin: string, ozellik: Partial<HTMLButtonElement>) =>
    el('button', { className: `ydugme ${ad}`, stil: `${ortali(alan)};${zemin(`dugme_${ad}`)}`, ...ozellik }, metin);
  const takili = y.yuvalar.slice(0, d.acikYuva).indexOf(secili as Aktif);
  const kusan = (yuva: number) => {
    a.yuvaSecimi = false;
    void gonder({ tur: 'yetenekKusan', yuva, id: takili === yuva ? null : (secili as Aktif) });
  };
  const kusanDugmeleri = () => {
    const [x, ky, en, boy] = Y.sag.kusan as [number, number, number, number];
    if (a.yuvaSecimi && d.acikYuva > 1) {
      return [0, 1].map((i) => dugme(takili === i ? 'celik' : 'pirinc', [x + (i ? en / 4 : -en / 4), ky, en / 2 - 4, boy], t('yetenekEkrani.yuva', { no: i + 1 }),
        { className: 'ydugme yarim', title: t(takili === i ? 'dugme.yetenekCikar' : 'dugme.yetenekKusan'), onclick: () => kusan(i) }));
    }
    return [dugme('pirinc', Y.sag.kusan, takili >= 0 ? t('yetenekEkrani.yuva', { no: takili + 1 }) : t('dugme.yetenekKusan'), {
      disabled: sv === 0,
      title: t(sv === 0 ? 'hata.yetenekAcilmadi' : d.acikYuva > 1 ? 'yetenekEkrani.yuvaSec' : takili >= 0 ? 'dugme.yetenekCikar' : 'dugme.yetenekKusan'),
      onclick: () => {
        if (d.acikYuva < 2) return kusan(0);
        a.yuvaSecimi = true;
        ciz();
      },
    })];
  };
  const gelistirYeri = tur === 'aktif' ? Y.sag.gelistir : [Y.sag.ad[0]!, ...Y.sag.gelistir.slice(1)];
  const [cx, cy, cen, cboy] = Y.sag.seviye_cubugu as [number, number, number, number];
  const yuvalar = Array.from({ length: YETENEK_YUVASI }, (_, i) => {
    const [x, yy, g] = Y.sag.yuvalar[i] as [number, number, number];
    const id = y.yuvalar[i];
    const stil = ortali([x, yy, g, g * 0.95]);
    if (i >= d.acikYuva) return el('div', { className: 'yyuva', stil, title: t('yetenekEkrani.yuvaKilitli') }, resim('yetenek_ekrani/kilit.png', 'kilit'));
    if (!id) return el('div', { className: 'yyuva', stil, title: t('yetenekEkrani.yuvaBos') }, String(i + 1));
    return el('button', { className: 'yyuva', stil, title: t(`yetenek.${id}`), onclick: () => { a.secili = id; a.yuvaSecimi = false; ciz(); } }, resim(yetenekIkonu(sinif, id)));
  });

  // --- Puanları Sıfırla ---
  const bedel = sifirlamaBedeli(y, seviye, d.hayatBonusu.iadeUcreti);
  const onayla = (acik: boolean) => { a.sifirlaOnayi = acik; ciz(); };
  const onay = a.sifirlaOnayi && el('div', { className: 'yperde' }, el('div', { className: 'yonay', role: 'alertdialog' },
    el('h3', {}, t('yetenekEkrani.sifirla')),
    el('p', {}, t('yetenekEkrani.sifirlaSoru', { puan: harcananPuan(y), altin: sayiYaz(bedel, dil) })),
    d.altin < bedel && el('p', { className: 'eksi' }, t('hata.altinYetmez')),
    dugme('yesil', [150, 212, 200, 62], t('dugme.yetenekSifirla'), { disabled: d.altin < bedel, onclick: () => { a.sifirlaOnayi = false; void gonder({ tur: 'yetenekSifirla' }); } }),
    dugme('celik', [370, 212, 200, 62], t('dugme.vazgec'), { onclick: () => onayla(false) })));

  const bos = bosPuan(y, seviye);
  const baslik = (x: number, ad: Anahtar, sinifAdi = '') => yazi(`dal ${sinifAdi}`, [x, Y.baslik.sutun_y], t(ad));
  const [gx, gy, gb] = Y.sag.gorsel as [number, number, number];
  return el('section', { className: 'yetenekEkrani', stil: zemin('pencere') },
    yazi('pencereAdi', Y.baslik.pencere, t('sekme.yetenek')),
    yazi('sinifAdi', Y.baslik.sinif, t(`sinif.${sinif}`), el('b', {}, t('bilgi.seviye', { n: seviye }))),
    yazi(`puanYazisi${bos > 0 ? ' var' : ''}`, Y.baslik.puan, t('yetenekEkrani.puanlar', { bos, tum: seviye })),
    ...DAL_ADLARI.map((ad) => baslik(Y.pasif.sutun_x[ad], `yetenekEkrani.dal.${ad}`)), baslik(Y.nihai.x, 'yetenekEkrani.aktifler', 'altin'),
    liste,
    el('div', { className: 'gorsel', stil: ortali([gx, gy, gb, gb]) }, resim(yetenekIkonu(sinif, secili))),
    yazi('ad', Y.sag.ad, yetenekAdi(t, sinif, secili)),
    yazi('altYazi', Y.sag.alt_yazi, t(`yetenekEkrani.${tur}`), el('b', {}, t('yetenekEkrani.seviye', { simdi: sv, enCok }))),
    el('div', { className: 'cubuk', stil: yer(cx, cy, cen, cboy) }, ...Array.from({ length: enCok }, (_, i) => el('i', { className: i < sv ? 'dolu' : '' }))),
    bilgi,
    ...(tur === 'aktif' ? kusanDugmeleri() : []),
    dugme('yesil', gelistirYeri, t('dugme.gelistir'), { disabled: !!engel, title: t(engel ?? 'dugme.basiliTut'), ...basiliTut(() => artir(secili)) }),
    ...yuvalar,
    yazi('not', [Y.sag.ad[0]!, 859], t('yetenekEkrani.otomatik')),
    dugme('celik', Y.sag.sifirla, t('yetenekEkrani.sifirla'), { disabled: harcananPuan(y) === 0, onclick: () => onayla(true) }),
    onay);
}
