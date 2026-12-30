// #gelistirici
import { KAPI_GUNLERI } from '../../mantik/admin';
// #son
import { ADMIN_HIZLARI, YENI_DUSMANLAR, type AdminDurumu, type AdminIslemi } from '../../mantik/admin';
import { BOLUM_SAYISI, bolumBul, bolumYazisi, SEKTOR_BOLUMU, sektorBasi, zorlukAdi } from '../../mantik/bolum';
import { EN_YUKSEK_SEVIYE } from '../../mantik/gelisimProfili';
// #gelistirici
import { SAHTE_ISLEMLER } from '../../mantik/sahteSteam';
// #son
import { SETLER } from '../../mantik/esya';
import { bossKunyesi, type Kademe } from '../../mantik/bossSavasi';
import harita from '../../veri/harita.json';
import type { Anahtar } from '../../dil';
import { SINIFLAR } from '../../mantik/kayit';
import { agac, agacAktifleri } from '../../mantik/yetenek';
import { yetenekIkonu } from '../yetenekYazisi';
import { el, resim } from './el';
import type { PanelOrtak } from './yetenekler';

/** Kara Delik'in denenecek dalgaları. */
const KAPI_DALGALARI = [1, 10, 15, 20, 30, 45, 60];
const TITAN_SKILI = ['etkinlik.normal', 'etkinlik.ozel', 'etkinlik.rage'] as const;
const SEVIYELER = [1, 10, 15, 30, 50, 75, 99, ...(EN_YUKSEK_SEVIYE > 99 ? [EN_YUKSEK_SEVIYE] : [])];

/** Hesabı sıfırlama iki tıklama ister, ikincisi 5 saniye içinde. */
let onayAni = 0;
let sifirlamaHatasi = false;

/** GEÇİCİ: deneme kolaylığı. Mantığı `src/mantik/admin.ts` içindedir. */
export function adminPaneli({ d, t, gonder }: PanelOrtak, admin: AdminDurumu): HTMLElement {
  const yap = (islem: AdminIslemi) => void gonder({ tur: 'admin', islem });
  const dugme = (metin: string, islem: AdminIslemi, secili = false) =>
    el('button', { className: `adugme kutu${secili ? ' secili' : ''}`, onclick: () => yap(islem) }, metin);
  const grup = (baslik: string, ...dugmeler: HTMLElement[]) =>
    el('div', { className: 'agrup' }, el('h3', {}, baslik), el('div', { className: 'adizi' }, ...dugmeler));
  const sifirla = async (olay: MouseEvent) => {
    const onayli = Date.now() - onayAni < 5000;
    onayAni = onayli ? 0 : Date.now();
    if (!onayli) (olay.currentTarget as HTMLElement).textContent = t('admin.sifirlaOnay');
    if (onayli) sifirlamaHatasi = !(await window.envanter.hesapSifirla()); // Olursa oyun yeniden açılır
  };
  const bolumler = Array.from({ length: BOLUM_SAYISI / SEKTOR_BOLUMU }, (_, z) =>
    el('div', { className: 'abolumler' }, el('span', {}, `${zorlukAdi(bolumBul(z * SEKTOR_BOLUMU).zorluk, t)} · ${t(`sektor.${harita[bolumBul(z * SEKTOR_BOLUMU).sektor - 1]!.ad}` as Anahtar)}`),
      ...Array.from({ length: SEKTOR_BOLUMU }, (_, i) => {
        const n = z * SEKTOR_BOLUMU + i;
        const b = dugme(bolumYazisi(n, t), { is: 'bolum', n }, d.n === n);
        b.classList.toggle('bosslu', bolumBul(n).tur !== 'normal');
        return b;
      })));
  const resimli = (ad: string, gorsel: string, islem: AdminIslemi) => {
    const b = dugme('', islem);
    b.title = ad;
    b.append(resim(gorsel), el('small', {}, ad));
    return b;
  };
  const sektorSatirlari = (sinif: string, dugmeler: (sektor: number) => HTMLElement[]) => harita.map((h, i) =>
    el('div', { className: `askiller ${sinif}` }, el('span', {}, t(`sektor.${h.ad}` as Anahtar)), ...dugmeler(i + 1)));
  const bosslar = sektorSatirlari('abosslar', (sektor) => [1, 2, 3].map((zorluk) => {
    const { ad, gorsel, skiller } = bossKunyesi({ sektor, zorluk });
    return el('div', { className: 'abossKutusu' },
      resimli(`${t(`dusman.${ad}` as Anahtar)} (${bolumYazisi(sektorBasi(zorluk, sektor) + SEKTOR_BOLUMU - 1, t)})`, `bosslar/${gorsel}.png`, { is: 'boss', sektor, sira: zorluk }),
      el('div', { className: 'abossSkilleri' }, ...skiller.map((s, i) => {
        const b = dugme(t(`bossSkilli.${s.ad}` as Anahtar), { is: 'bossSkilli', sektor, sira: zorluk, kademe: i as Kademe });
        b.classList.add(`kademe${i}`);
        return b;
      })));
  }));
  const dusmanlar = sektorSatirlari('adusmanlar', (sektor) => YENI_DUSMANLAR.map((tip, sira) =>
    resimli(t(`dusman.${tip}`), `${harita[sektor - 1]!.dusmanKlasoru}/${tip}.png`, { is: 'dusman', sektor, sira })));
  return el('section', { className: 'adminKutu kutu' }, el('div', { className: 'admin' },
    el('p', { className: 'auyari' }, t(admin.yetki === 'kalici' ? 'admin.kaliciUyari' : 'admin.uyari'), admin.kullanildi && el('b', {}, ` ${t('admin.kayitDurdu')}`)),
    admin.yetki === 'kalici' && grup(t('admin.hesap'),
      el('button', { className: 'adugme kutu', onclick: sifirla }, t(Date.now() - onayAni < 5000 ? 'admin.sifirlaOnay' : 'admin.sifirla')),
      el('span', { className: 'anot' }, t(sifirlamaHatasi ? 'siralama.sunucuYok' : 'admin.sifirlaAciklama'))),
    el('div', { className: 'aikili' },
      grup(t('admin.savas'), ...(['dalgayiGec', 'bossaGit', 'bolumuGec', 'beklemeSifirla', 'turuBitir'] as const).map((is) => dugme(t(`admin.${is}`), { is }))),
      grup(t('admin.hiz'), ...ADMIN_HIZLARI.map((kat) => dugme(`${kat}×`, { is: 'hiz', kat }, admin.hiz === kat)))),
    // #gelistirici
    grup(t('admin.steam'), ...SAHTE_ISLEMLER.map((is) => el('button', { className: 'adugme kutu', onclick: () => void gonder({ tur: 'sahteSteam', is }) }, t(`admin.steam.${is}`)))),
    // #son
    el('div', { className: 'agrup' }, el('h3', {}, t('admin.bosslar')), el('p', { className: 'anot' }, t('admin.bossAciklama'), ' ', dugme(t('admin.barKir'), { is: 'barKir' })), ...bosslar),
    el('div', { className: 'agrup' }, el('h3', {}, t('admin.dusmanlar')), ...dusmanlar),
    el('div', { className: 'agrup' }, el('h3', {}, t('admin.skill')), el('p', { className: 'anot' }, t('admin.skillAciklama')),
      ...SINIFLAR.map((s) => el('div', { className: 'askiller' }, el('span', {}, t(`sinif.${s}`)), ...agacAktifleri(agac(s)).map((id) => {
        const b = dugme('', { is: 'skill', id });
        b.title = t(`yetenek.${id}`);
        b.dataset['skill'] = id;
        b.append(resim(yetenekIkonu(s, id)), el('small', {}, t(`yetenek.${id}`)));
        return b;
      })))),
    el('div', { className: 'agrup' }, el('h3', {}, t('admin.bolum')), ...bolumler),
    el('div', { className: 'aikili' },
      grup(t('admin.seviye'), ...SEVIYELER.map((s) => dugme(String(s), { is: 'seviye', seviye: s }, d.seviye === s))),
      grup(t('admin.secenek'),
        dugme(t('admin.olumsuz'), { is: 'olumsuz', acik: !admin.olumsuz }, admin.olumsuz),
        ...(['agacDoldur', 'agacBosalt'] as const).map((is) => dugme(t(`admin.${is}`), { is })))),
    grup(t('admin.yildizYiyen'), ...[1, 2, 3, 4].map((asama) => dugme(t('admin.gezegen', { asama }), { is: 'yildizYiyen', asama })), dugme(t('admin.dunyaSaldir'), { is: 'dunyaSaldir', asama: 1 }), ...([0, 1, 2] as const).map((kademe) => dugme(t(TITAN_SKILI[kademe]), { is: 'titanSkilli', kademe })), dugme(t('admin.kapat'), { is: 'yildizYiyen', asama: 0 })),
    grup(t('admin.kapi'), ...KAPI_DALGALARI.map((dalga) => dugme(String(dalga), { is: 'kapi', dalga }))),
    // #gelistirici
    grup(t('admin.kapiGunu'), ...KAPI_GUNLERI.map((gun) => dugme(t(`admin.kapiGunu.${gun}`), { is: 'kapiGunu', gun })), dugme(t('admin.kapat'), { is: 'kapiGunu', gun: null })),
    // #son
    grup(t('admin.ver'), ...SETLER.map((set) => dugme(t('admin.set', { set: t(`set.${set}`) }), { is: 'set', set })), ...(['altin', 'oz', 'materyal', 'sandik', 'esya', 'dokuzlu'] as const).map((is) => dugme(t(`admin.${is}`), { is })))));
}
