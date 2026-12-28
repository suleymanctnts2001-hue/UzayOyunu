import { sayiYaz, type Anahtar } from '../../dil';
import { DESTEKLER, yagmaOrani } from '../../mantik/destek';
import { alinanHasar } from '../../mantik/formuller';
import type { HayatBonusAdi } from '../../mantik/hayat';
import siniflar from '../../veri/siniflar.json';
import { destekEtkisi } from './destekEtkisi';
import { el, resim } from './el';
import type { PanelOrtak } from './yetenekler';

/** Büyüteçle açılan ayrıntılı özellik ekranı. `yeni`: açılış büyümesi yalnızca ilk çizimde oynar. */
export function statEkrani(o: PanelOrtak, yeni: boolean, kapat: () => void): HTMLElement {
  const { d, t, dil, yuzde } = o;
  const s = d.ozellikler;
  const sayi = (x: number) => (x < 1000 ? x.toLocaleString(dil, { maximumFractionDigits: 1 }) : sayiYaz(x, dil));
  const satir = (ad: Anahtar, deger: string, not: string | null = null) =>
    el('li', {}, el('span', {}, t(ad)), el('b', {}, deger), not !== null && el('small', {}, not));
  const dokum = (ad: 'saldiri' | 'can' | 'savunma') => {
    const { temel, sabit, oran, genel } = d.dokum[ad];
    return [t('stat.temel', { deger: sayi(temel) }), sabit > 0 && t('stat.esya', { deger: sayi(sabit) }),
      oran > 0 && t('stat.oran', { deger: yuzde(oran) }), genel > 0 && t('stat.agac', { deger: yuzde(genel) })].filter(Boolean).join('  ·  ');
  };
  const engellenen = 1 - alinanHasar(1, s.savunma, d.n);
  const grup = (baslik: Anahtar, ikon: string, ...satirlar: HTMLElement[]) =>
    el('div', { className: 'sgrup kutu' }, el('h3', {}, resim(ikon), t(baslik)), el('ul', {}, ...satirlar));
  const yagma = yagmaOrani(d.destekler, d.destekSeviye, d.hayatBonusu);
  // Yağmacı'nın eki ağacınkiyle çarpılır, bosslara da işler.
  const kazanc = (ad: HayatBonusAdi) =>
    satir(`stat.${ad}` as Anahtar, `+${yuzde(ad === 'altin' || ad === 'materyal' ? (1 + d.hayatBonusu[ad]) * (1 + yagma) - 1 : d.hayatBonusu[ad])}`);
  return el('section', { className: `statlar kutu${yeni ? ' acilan' : ''}` },
    el('div', { className: 'sust' }, resim(siniflar[d.sinif].gorselYan),
      el('div', {}, el('h2', {}, `${t(`sinif.${d.sinif}`)} · ${t('serit.seviye', { seviye: d.seviye })}`), el('p', {}, t('stat.aciklama'))),
      el('button', { className: 'dugme kutu', onclick: kapat }, `‹ ${t('stat.geri')}`)),
    el('div', { className: 'sgruplar' },
      grup('stat.saldiriGrubu', 'sembol/set_nova.png',
        satir('ozellik.saldiri', sayi(s.saldiri), dokum('saldiri')),
        satir('ozellik.saldiriHizi', s.saldiriHizi.toLocaleString(dil, { maximumFractionDigits: 2 }), t('stat.hizNotu')),
        satir('stat.saniyelik', sayi(s.saldiri * s.saldiriHizi * (1 + Math.min(1, s.kritikSansi) * (s.kritikHasari - 1))), t('stat.saniyelikNotu')),
        satir('ozellik.kritikSansi', yuzde(s.kritikSansi)),
        satir('ozellik.kritikHasari', yuzde(s.kritikHasari)),
        satir('stat.bossHasari', `+${yuzde(s.bossHasari)}`)),
      grup('stat.canGrubu', 'sembol/set_titan.png',
        satir('ozellik.can', sayi(s.can), dokum('can')),
        satir('ozellik.savunma', sayi(s.savunma), dokum('savunma')),
        satir('stat.engellenen', yuzde(engellenen), t('stat.engellenenNotu')),
        satir('ozellik.canYenileme', sayi(s.canYenileme)),
        satir('stat.kacinma', yuzde(s.kacinma)),
        satir('stat.yansitma', yuzde(s.yansitma)),
        satir('stat.bossAlinan', `-${yuzde(d.hayatBonusu.bossAlinan)}`)),
      grup('stat.yetenekGrubu', 'menu/yetenek.png',
        satir('ozellik.yetenekHasari', `+${yuzde(s.yetenekHasari)}`),
        satir('ozellik.beklemeAzaltma', `-${yuzde(s.beklemeAzaltma)}`),
        satir('stat.cevreHasari', yuzde(s.cevreHasari)),
        satir('stat.alanHasari', `+${yuzde(s.alanHasari)}`),
        satir('stat.patlamaGenisligi', `+${yuzde(s.patlamaGenisligi)}`),
        satir('stat.yanmaHasari', `+${yuzde(s.yanmaHasari)}`),
        ...(['zehirHasari', 'sicramaHasari', 'dronHasari'] as const).filter((x) => s[x] > 0).map((x) => satir(`stat.${x}`, `+${yuzde(s[x])}`)),
        satir('stat.kalkanGucu', `+${yuzde(s.kalkanGucu)}`)),
      grup('stat.kazancGrubu', 'materyal/altin.png',
        ...(['altin', 'bossAltin', 'tecrube', 'materyal', 'nadirMateryal', 'uretimSansi'] as const).map(kazanc)),
      grup('stat.destekGrubu', 'menu/destek.png', ...DESTEKLER.filter((x) => d.destekler.includes(x)).map((x) =>
        satir(`destek.${x}`, t('destek.seviye', { seviye: d.destekSeviye[x] }), destekEtkisi(o, x))))));
}
