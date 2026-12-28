import type { Anahtar, Cevir, Dil } from '../../dil';
import { sayiYaz } from '../../dil';
import type { Komut, KomutSonucu } from '../../mantik/komut';
import type { PencereDurumu } from '../../pencere/kanallar';
import {
  agac, geriAlmaKilitli, onKosullar, aktifDegerleri, aktifTanimi, artirmaEngeli, bosPuan, geriAlmaBedeli, harcananPuan, yetenekYeri, YETENEK_YUVASI,
  type Aktif, type Pasif, type Usta, type Yetenek,
} from '../../mantik/yetenek';
import siniflar from '../../veri/siniflar.json';
import veri from '../../veri/yetenekler.json';
import { basiliTut, el, resim } from './el';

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
}

/** Yüzde olarak değil, düz sayı olarak yazılan değerler. */
const DUZ_SAYI = new Set(['sure', 'adet', 'hizCarpani', 'savunmaCarpani', 'aralik', 'kat']);
const KADEME_RENGI = ['#38b6ff', '#ff6a4a', '#4ade80', '#c58bff'];
const USTA_RENGI = '#ffb638';

export function yetenekPaneli({ d, t, dil, gonder, ciz, yuzde }: PanelOrtak, a: YetenekArayuzu): HTMLElement {
  const { sinif, seviye, yetenek: y } = d;
  const agaci = agac(sinif);
  const puan = (id: Yetenek) => y.puan[id] ?? 0;
  const yol = (id: Yetenek) => `yetenekler/${yetenekYeri(agaci, id)!.tur}/${id}.png`;
  const ustaMi = (id: Yetenek) => agaci.usta.includes(id as Usta);
  const enCok = (id: Yetenek) => (ustaMi(id) ? 1 : veri.enYuksekSeviye);
  const sec = (id: Yetenek) => {
    a.secili = id;
    ciz();
  };

  const dugum = (id: Yetenek, renk: string) => {
    const kosullar = onKosullar(agaci, id);
    const acik = seviye >= veri.kademeSeviyeleri[yetenekYeri(agaci, id)!.kademe]! && (!kosullar.length || kosullar.some((o) => puan(o) > 0));
    return el('button', {
      className: `dugum ${yetenekYeri(agaci, id)!.tur}${puan(id) ? ' alinmis' : ''}${acik ? '' : ' kilitli'}${a.secili === id ? ' secili' : ''}`,
      stil: `--c:${renk}`, title: t(`yetenek.${id}`), onclick: () => sec(id),
    }, el('span', { className: 'simge kutu' }, resim(yol(id)), !acik && resim('menu/kilit.png', 'kilit')),
      el('span', { className: 'ad' }, t(`yetenek.${id}`)), el('b', {}, `${puan(id)}/${enCok(id)}`));
  };
  const kademe = (no: number, baslik: string, satirlar: HTMLElement[]) => {
    const acik = seviye >= veri.kademeSeviyeleri[no]!;
    return el('div', { className: `kademe${acik ? '' : ' kapali'}` }, el('h3', {}, baslik), ...satirlar);
  };
  const seviyesi = (no: number) => veri.kademeSeviyeleri[no]!;
  const agacEl = el('div', { className: 'agac' },
    ...agaci.kademeler.map((k, i) => kademe(i, t('yetenekEkrani.kademe', { no: i + 1, seviye: seviyesi(i) }), [
      el('div', { className: 'sira' }, ...k.aktif.map((id) => dugum(id, KADEME_RENGI[i]!))),
      ...(k.pasif.length ? [el('div', { className: 'sira dal' }, ...k.pasif.map((id) => dugum(id, '#8f7bff')))] : []),
    ])),
    kademe(4, t('yetenekEkrani.ustaKademe', { seviye: seviyesi(4) }), [
      el('div', { className: 'sira' }, ...agaci.usta.map((id) => dugum(id, USTA_RENGI))),
    ]));

  const aciklama = (id: Yetenek, sv: number): string => {
    const tur = yetenekYeri(agaci, id)!.tur;
    const degerler: Record<string, number> = tur === 'aktif' ? aktifDegerleri(id as Aktif, sv).etki
      : tur === 'usta' ? veri.ustalar[id as Usta] : { deger: veri.pasifler[id as Pasif].deger * sv };
    const yazi = Object.fromEntries(Object.entries(degerler).map(([ad, x]) =>
      [ad, DUZ_SAYI.has(ad) ? x.toLocaleString(dil, { maximumFractionDigits: 1 }) : yuzde(x)]));
    return t(`yetenek.${id}.aciklama` as Anahtar, yazi);
  };

  const kart = (): HTMLElement => {
    const id = a.secili;
    if (!id) return el('aside', { className: 'ykart kutu' }, el('p', { className: 'bosyazi' }, t('yetenekEkrani.sec')));
    const { tur } = yetenekYeri(agaci, id)!;
    const sv = puan(id);
    const engel = artirmaEngeli(agaci, y, id, seviye);
    const bekleme = (s: number) => t('yetenekEkrani.bekleme', { sn: aktifDegerleri(id as Aktif, s).bekleme.toLocaleString(dil, { maximumFractionDigits: 1 }) });
    const satirlar = (s: number) => [
      el('p', {}, aciklama(id, s)), tur === 'aktif' && el('p', { className: 'bekleme' }, bekleme(s))];
    const takili = y.yuvalar.indexOf(id as Aktif);
    const bedel = geriAlmaBedeli(seviye, d.hayatBonusu.iadeUcreti);
    const kusan = (yuva: number, yeni: Aktif | null) => void gonder({ tur: 'yetenekKusan', yuva, id: yeni });
    return el('aside', { className: 'ykart kutu' },
      el('div', { className: 'ust' }, resim(yol(id)), el('div', {}, el('h3', {}, t(`yetenek.${id}`)),
        el('span', { className: `tur ${tur}` }, t(`yetenekEkrani.${tur}`)),
        el('b', {}, t('yetenekEkrani.seviye', { simdi: sv, enCok: enCok(id) })))),
      ...satirlar(Math.max(1, sv)),
      sv > 0 && sv < enCok(id) && el('div', { className: 'sonraki' }, el('h4', {}, t('yetenekEkrani.sonraki')), ...satirlar(sv + 1)),
      tur === 'aktif' && el('p', { className: 'not' }, t(aktifTanimi(id as Aktif).savunma ? 'yetenekEkrani.savunmaTuru' : 'yetenekEkrani.saldiriTuru')),
      el('div', { className: 'alt' },
        engel && el('p', { className: 'eksi' }, engel === 'hata.oncekiGerek'
          ? t('yetenekEkrani.onceki', { adlar: onKosullar(agaci, id).map((o) => t(`yetenek.${o}`)).join(', ') }) : t(engel)),
        el('button', { className: 'dugme ana kutu', disabled: !!engel, title: t('dugme.basiliTut'), ...basiliTut(() => gonder({ tur: 'yetenekArtir', id })) }, t('dugme.gelistir')),
        tur === 'aktif' && sv > 0 && el('div', { className: 'takma' }, ...Array.from({ length: d.acikYuva }, (_, i) =>
          el('button', { className: 'dugme kutu', onclick: () => kusan(i, takili === i ? null : (id as Aktif)) },
            takili === i ? t('dugme.yetenekCikar') : d.acikYuva === 1 ? t('dugme.yetenekKusan') : t('dugme.yuvayaTak', { no: i + 1 })))),
        sv > 0 && el('button', {
          className: 'dugme kucuk kutu', disabled: d.altin < bedel || geriAlmaKilitli(agaci, y, id), title: geriAlmaKilitli(agaci, y, id) ? t('hata.ustuAcik') : '', onclick: () => void gonder({ tur: 'yetenekGeriAl', id }),
        }, t('dugme.geriAl', { altin: sayiYaz(bedel, dil) }))));
  };

  const harcanan = harcananPuan(y);
  const toplamBedel = harcanan * geriAlmaBedeli(seviye, d.hayatBonusu.iadeUcreti);
  const sifirla = async () => {
    const onayli = a.sifirlaOnayi;
    a.sifirlaOnayi = !onayli;
    if (onayli) await gonder({ tur: 'yetenekGeriAl' });
    else ciz();
  };
  const yuvalar = Array.from({ length: YETENEK_YUVASI }, (_, i) => {
    const id = y.yuvalar[i];
    if (i >= d.acikYuva) return el('div', { className: 'yyuva kutu bos', title: t('yetenekEkrani.yuvaKilitli') }, resim('menu/kilit.png'), el('span', {}, t('yetenekEkrani.yuvaKilitli')));
    return id
      ? el('button', { className: 'yyuva kutu', stil: '--c:#ffb638', onclick: () => sec(id) }, resim(yol(id)), el('span', {}, t(`yetenek.${id}`)))
      : el('div', { className: 'yyuva kutu bos' }, el('span', {}, t('yetenekEkrani.yuvaBos')));
  });

  return el('section', { className: 'yetenekler' },
    el('aside', { className: 'ygemi kutu' },
      el('h3', {}, `${t(`sinif.${sinif}`)} · ${t('serit.seviye', { seviye })}`),
      resim(siniflar[sinif].gorselUst),
      el('div', { className: 'puan' }, el('b', {}, String(bosPuan(y, seviye))), el('span', {}, t('yetenekEkrani.puan'))),
      el('p', {}, `${t('yetenekEkrani.harcanan')}: ${harcanan}`),
      harcanan > 0 && el('button', { className: `dugme kucuk kutu${a.sifirlaOnayi ? ' uyari' : ''}`, disabled: d.altin < toplamBedel, onclick: () => void sifirla() },
        t(a.sifirlaOnayi ? 'dugme.sifirlaOnay' : 'dugme.sifirla', { altin: sayiYaz(toplamBedel, dil) }))),
    el('div', { className: 'yorta' }, el('div', { className: 'agacKutusu kutu' }, agacEl),
      el('div', { className: 'yyuvalar' }, el('h4', {}, t('yetenekEkrani.kusanilan')), ...yuvalar)),
    kart());
}
