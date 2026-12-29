import { sayiYaz, type Anahtar } from '../../dil';
import { DESTEKLER, yagmaOrani } from '../../mantik/destek';
import { setBonuslari } from '../../mantik/ekipman';
import { esyaOzellikleri, type Esya } from '../../mantik/esya';
import { alinanHasar, type Bonus, type Ozellikler } from '../../mantik/formuller';
import { hayatBonusu, hayatOzellikleri, type HayatBonusAdi } from '../../mantik/hayat';
import { gemiGucu } from '../../mantik/istatistik';
import { pasifBonuslari, type Yetenek } from '../../mantik/yetenek';
import siniflar from '../../veri/siniflar.json';
import { destekEtkisi } from './destekEtkisi';
import { el, resim, type Cocuk } from './el';
import type { EsyaOrtak } from './isleme';
import { yetenekAdi } from '../yetenekYazisi';

type Ozellik = keyof Ozellikler;
type Kazanc = Extract<HayatBonusAdi, 'altin' | 'tecrube' | 'materyal' | 'bossAltin' | 'nadirMateryal' | 'veriKarti'>;
export type StatSecimi = Ozellik | Kazanc | 'bossAlinan' | 'saniyelik';

/** Gemi, eşya, yetenek, hayat ağacı, Yağmacı. */
const RENKLER = ['#4292ff', '#ffa640', '#b460ff', '#54dc8c', '#ffd46e'];
const KAZANCLAR: readonly Kazanc[] = ['altin', 'tecrube', 'materyal', 'bossAltin', 'nadirMateryal', 'veriKarti'];
/** Özelliğe eklenen bonusların adları, ilki düz ya da doğrudan ek, ikincisi yüzde. */
const EKLERI: Partial<Record<Ozellik, (keyof Bonus)[]>> = {
  saldiri: ['saldiri', 'saldiriOrani'], can: ['can', 'canOrani'], savunma: ['savunma', 'savunmaOrani'],
  canYenileme: ['canYenileme', 'canYenilemeOrani'], saldiriHizi: ['hizOrani'],
};
const DUZ: ReadonlySet<string> = new Set(['saldiri', 'can', 'savunma', 'canYenileme']);

/** Tam sayılara böler, toplamları gösterilen sayıyı tutar. */
export function payEt(paylar: readonly number[]): number[] {
  const toplam = Math.floor(paylar.reduce((a, b) => a + b, 0) + 1e-9);
  const sonuc = paylar.map((x) => Math.floor(x + 1e-9));
  const sira = paylar.map((x, i) => [x - sonuc[i]!, i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0, kalan = toplam - sonuc.reduce((a, b) => a + b, 0); k < kalan; k++) sonuc[sira[k % sira.length]![1]]!++;
  return sonuc;
}

/** Büyüteçle açılan ayrıntılı değerler ekranı. `yeni`: açılış büyümesi yalnızca ilk çizimde oynar. */
export function statEkrani(o: EsyaOrtak, yeni: boolean, kapat: () => void, secili: StatSecimi | null, sec: (x: StatSecimi | null) => void): HTMLElement {
  const { d, t, dil, yuzde } = o;
  const s = d.ozellikler;
  // Envanterdeki kısa değerlerle aynı yuvarlama
  const ondalik = (x: number, basamak = 1) => (x < 1000 ? x.toLocaleString(dil, { maximumFractionDigits: basamak }) : sayiYaz(x, dil));
  const agac = hayatBonusu(d.hayat);
  const yagma = yagmaOrani(d.destekler, d.destekSeviye, d.hayatBonusu);
  // Yağmacı'nın eki ötekilerle çarpılır, bosslara da işler.
  const kazanc = (ad: Kazanc) => (ad === 'altin' || ad === 'materyal' ? (1 + d.hayatBonusu[ad]) * (1 + yagma) - 1 : d.hayatBonusu[ad]);

  const deger = (ad: StatSecimi): { ad: Anahtar; yazi: string; sifir: boolean } => {
    const oran = (anahtar: Anahtar, x: number, isaret = '') => ({ ad: anahtar, yazi: `${x > 0 ? isaret : ''}${yuzde(x)}`, sifir: x <= 0 });
    switch (ad) {
      case 'saldiri': case 'can': case 'savunma': return { ad: `ozellik.${ad}`, yazi: sayiYaz(s[ad], dil), sifir: false };
      case 'saniyelik': return { ad: 'stat.saniyelik', yazi: ondalik(s.saldiri * s.saldiriHizi * (1 + Math.min(1, s.kritikSansi) * (s.kritikHasari - 1))), sifir: false };
      case 'saldiriHizi': return { ad: 'stat.atisHizi', yazi: ondalik(s.saldiriHizi, 2), sifir: false };
      case 'canYenileme': return { ad: 'stat.canYenileme', yazi: ondalik(s.canYenileme), sifir: s.canYenileme <= 0 };
      case 'kritikSansi': case 'kritikHasari': return oran(`ozellik.${ad}`, s[ad]);
      case 'yetenekHasari': return oran('ozellik.yetenekHasari', s.yetenekHasari, '+');
      case 'beklemeAzaltma': return oran('ozellik.beklemeAzaltma', s.beklemeAzaltma, '−');
      case 'bossHasari': return oran('stat.bossHasariKisa', s.bossHasari, '+');
      case 'cevreHasari': return oran('stat.cevreKisa', s.cevreHasari);
      case 'bossAlinan': return oran('stat.bossAlinanKisa', d.hayatBonusu.bossAlinan, '−');
      default:
        if (KAZANCLAR.includes(ad as Kazanc)) return oran(`stat.${ad as Kazanc}`, kazanc(ad as Kazanc), '+');
        return oran(`stat.${ad}` as Anahtar, s[ad as Ozellik], ad === 'kacinma' || ad === 'yansitma' ? '' : '+');
    }
  };

  const dugme = (ad: StatSecimi, sinif: string, ...ic: Cocuk[]) => el('button', { className: `${sinif}${secili === ad ? ' secili' : ''}`, title: `${t(deger(ad).ad)}\n${t(`statNe.${ad}`)}`, onclick: () => sec(ad) }, ...ic);
  const buyuk = (ad: 'saldiri' | 'can' | 'savunma' | 'saniyelik', ...alt: Cocuk[]) => {
    const x = deger(ad);
    return dugme(ad, 'dbuyuk kutu', el('span', {}, t(x.ad)), el('b', {}, x.yazi), ...alt);
  };
  const dagilim = (ad: 'saldiri' | 'can' | 'savunma'): Cocuk[] => {
    const paylar = payEt(d.kaynaklar[ad]);
    const toplam = d.kaynaklar[ad].reduce((a, b) => a + b, 0);
    return [
      el('i', { className: 'dserit' }, ...d.kaynaklar[ad].map((x, i) => x > 0 && el('u', { stil: `width:${(x / toplam) * 100}%;background:${RENKLER[i]}` }))),
      el('small', { className: 'dpay' }, ...paylar.map((x, i) => x > 0 && el('em', { stil: `--p:${RENKLER[i]}`, title: t(`stat.k${i}` as Anahtar) }, x.toLocaleString(dil)))),
    ];
  };
  const grup = (baslik: Anahtar, ikon: string, ...adlar: StatSecimi[]) => el('div', { className: 'dgrup kutu' }, el('h3', {}, resim(ikon), t(baslik)),
    ...adlar.map((ad) => {
      const x = deger(ad);
      return dugme(ad, `dsatir${x.sifir ? ' sifir' : ''}`, el('span', {}, t(x.ad)), el('b', {}, x.yazi));
    }));
  const sinifaOzel = (['zehirHasari', 'sicramaHasari', 'dronHasari'] as const).filter((x) => s[x] > 0);

  return el('section', { className: `degerler kutu${yeni ? ' acilan' : ''}` },
    el('div', { className: 'dust' }, resim(siniflar[d.sinif].gorselYan, 'dgemi'),
      el('div', {}, el('h2', {}, resim(`sembol/sinif_${d.sinif}.png`), t(`sinif.${d.sinif}`), el('em', {}, t('esya.seviye', { seviye: d.seviye }))), el('p', {}, t('stat.basinca'))),
      el('div', { className: 'dtoplam', title: `${t('stat.toplamGuc')}\n${t('ipucu.guc')}` }, el('span', {}, t('stat.toplamGuc')), el('b', {}, sayiYaz(gemiGucu(s), dil))),
      el('button', { className: 'dugme kutu', onclick: kapat }, `‹  ${t('stat.geri')}`)),
    el('div', { className: 'dbuyukler' },
      buyuk('saldiri', ...dagilim('saldiri')), buyuk('can', ...dagilim('can')),
      buyuk('savunma', el('small', { className: 'dnot' }, t('stat.keser', { oran: yuzde(1 - alinanHasar(1, s.savunma, d.n)) })), ...dagilim('savunma')),
      buyuk('saniyelik', el('small', { className: 'dnot' }, t('stat.kritikDahil')), el('small', { className: 'dcarpim' }, t('stat.carpim', { saldiri: sayiYaz(s.saldiri, dil), hiz: ondalik(s.saldiriHizi, 2) })))),
    el('p', { className: 'dkaynak' }, t('stat.kaynak'), ...[0, 1, 2, 3].map((i) => el('em', { stil: `--p:${RENKLER[i]}` }, t(`stat.k${i}` as Anahtar)))),
    el('div', { className: 'dgruplar' },
      grup('stat.saldiriGrubu', 'sembol/set_nova.png', 'saldiriHizi', 'kritikSansi', 'kritikHasari', 'cevreHasari', 'bossHasari', 'alanHasari'),
      grup('stat.canGrubu', 'sembol/set_titan.png', 'canYenileme', 'kalkanGucu', 'kacinma', 'yansitma', 'bossAlinan'),
      grup('stat.yetenekGrubu', 'menu/yetenek.png', 'yetenekHasari', 'beklemeAzaltma', 'patlamaGenisligi', 'yanmaHasari', ...sinifaOzel),
      grup('stat.kazancGrubu', 'materyal/altin.png', ...KAZANCLAR)),
    el('div', { className: 'ddestekler' }, ...DESTEKLER.filter((x) => d.destekler.includes(x)).map((x) =>
      el('div', { className: 'ddestek kutu' }, resim(`gemiler/destek_${x}.png`),
        el('div', {}, el('b', { className: x }, t(`destek.${x}`)), el('em', {}, t('esya.seviye', { seviye: d.destekSeviye[x] })), el('p', {}, destekEtkisi(o, x)))))),
    secili && dokum(secili));

  /** Değerin tek tek nereden geldiği. */
  function dokum(ad: StatSecimi): HTMLElement {
    const x = deger(ad);
    const satirlar: [number, string, string][] = [];
    const ekle = (kaynak: number, nereden: string, miktar: number, oranMi: boolean) => {
      if (Math.abs(miktar) > 1e-9) satirlar.push([kaynak, nereden, `+${oranMi ? yuzde(miktar) : ondalik(miktar)}`]);
    };
    const takili = Object.values(d.kusanilan) as Esya[];
    if ((KAZANCLAR as readonly string[]).includes(ad) || ad === 'bossAlinan') {
      const k = ad as Kazanc | 'bossAlinan';
      let kalan = d.hayatBonusu[k] - agac[k];
      for (const e of takili) {
        const pay = (e.ekler ?? []).filter((ek) => ek.ad === k).reduce((a, ek) => a + ek.deger, 0);
        ekle(1, o.esyaAdi(e), pay, true);
        kalan -= pay;
      }
      ekle(1, t('stat.setEki'), kalan, true); // Set ve Hurda serisi
      ekle(3, t('stat.agacOrani'), agac[k], true);
      if (k === 'altin' || k === 'materyal') ekle(4, t('stat.k4'), yagma, true);
    } else if (ad !== 'saniyelik') {
      const k = ad as Ozellik;
      ekle(0, t('stat.seviyeGucu', { seviye: d.seviye }), d.kaynaklar[k][0]!, !DUZ.has(k) && k !== 'saldiriHizi');
      const ekler = EKLERI[k] ?? [k as keyof Bonus];
      const hepsi = (kaynak: number, nereden: string, b: Bonus) => ekler.forEach((e) => ekle(kaynak, nereden, b[e] ?? 0, !DUZ.has(e)));
      for (const e of takili) {
        hepsi(1, o.esyaAdi(e), esyaOzellikleri(e));
        for (const ek of e.ekler ?? []) if ((ekler as string[]).includes(ek.ad)) ekle(1, `${o.esyaAdi(e)} · ${t('kart.ekOzellik')}`, ek.deger, true);
      }
      hepsi(1, t('stat.setEki'), setBonuslari(d.kusanilan));
      for (const [id, n] of Object.entries(d.yetenek.puan) as [Yetenek, number][]) hepsi(2, yetenekAdi(t, d.sinif, id), pasifBonuslari({ puan: { [id]: n }, yuvalar: [] }));
      hepsi(3, t('stat.agacOrani'), hayatOzellikleri(d.hayatBonusu));
      ekle(3, t('stat.agacTumu'), (1 + agac.tumOzellikler) * (DUZ.has(k) && k !== 'canYenileme' ? 1 + agac.guc : 1) - 1, true);
    }
    const perde = el('div', { className: 'operde' }, el('div', { className: 'okutu ddokum kutu' },
      el('h3', {}, t(x.ad), el('b', {}, x.yazi)),
      ad === 'saniyelik' && el('p', {}, t('stat.saniyelikAciklama')),
      satirlar.length === 0 && ad !== 'saniyelik' && el('p', {}, t('stat.kaynakYok')),
      satirlar.length > 0 && el('ul', {}, ...satirlar.map(([k, nereden, miktar]) => el('li', { stil: `--p:${RENKLER[k]}` }, el('span', {}, nereden), el('b', {}, miktar)))),
      el('button', { className: 'dugme kutu', onclick: () => sec(null) }, t('dugme.kapat'))));
    perde.onclick = (olay) => { if (olay.target === perde) sec(null); };
    return perde;
  }
}
