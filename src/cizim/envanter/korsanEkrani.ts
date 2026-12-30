import type { Anahtar } from '../../dil';
import { cantadakiler, YUVALAR, type Esya, type Yuva } from '../../mantik/esya';
import { HAFTALIK_URUNLER, KALICI_URUNLER, KORSAN_GEMILERI, korsanFiyati, korsanStogu, type HaftalikUrun, type KaliciUrun, type KorsanAlimi } from '../../mantik/korsan';
import veri from '../../veri/korsan.json';
import siniflar from '../../veri/siniflar.json';
import { gorselYukle } from '../gorseller';
import { korsanResmi } from '../korsanKaplama';
import { modelGorseli } from '../esyaAdi';
import { kalanYaz } from '../../dil';
import { el, resim, type Cocuk } from './el';
import type { EsyaOrtak } from './isleme';

export interface KorsanArayuzu {
  sekme: 'av' | 'magaza';
  /** 500 paradan pahalı alımda ikinci basış bekleniyor. */
  onay: HaftalikUrun | KaliciUrun | null;
  /** Set parçasının seçim penceresi açık, seçilen yer. */
  parca: { yuva: Yuva | null } | null;
}
export const yeniKorsanArayuzu = (): KorsanArayuzu => ({ sekme: 'av', onay: null, parca: null });

interface Yardimcilar {
  bildir(metin: string, kotu?: boolean): void;
  /** Yerin, oynanan sınıftaki parçası. */
  model(yuva: Yuva): string;
}
const URUN = {
  korsanSandigi: { gorsel: 'korsan_avi/para/sandik.png', c: '#b460ff', z: '#28114a' },
  amiralSandigi: { gorsel: 'korsan_avi/para/amiral_sandigi.png', c: '#ff8c28', z: '#4a2308' },
  setParcasi: { gorsel: '', c: '#ff8c28', z: '#4a2308' },
  yasamOzu: { gorsel: 'materyal/yasam_ozu.png', c: '#3fc4a8', z: '#08302c' },
  veriKarti: { gorsel: 'materyal/veri_karti.png', c: '#4292ff', z: '#09204c' },
  yagmaKarti: { gorsel: 'korsan_avi/para/cuval.png', c: '#ffcf66', z: '#33260e' },
} as const satisfies Record<HaftalikUrun, { gorsel: string; c: string; z: string }>;

/** Sınıfların kaplanmış resimleri, ilk gösterimde bir kez boyanır. */
const kaplamalar = new Map<string, string>();
function kaplamaResmi(yol: string): HTMLImageElement {
  const e = el('img', { alt: '', src: kaplamalar.get(yol) ?? '' });
  if (!e.getAttribute('src')) void gorselYukle(yol).then((r) => { kaplamalar.set(yol, korsanResmi(r).toDataURL()); e.src = kaplamalar.get(yol)!; });
  return e;
}

/** Korsan Avı: av ve mağaza (`dokuman/TASARIM.md` 24). */
export function korsanPaneli(o: EsyaOrtak & Yardimcilar, a: KorsanArayuzu): HTMLElement {
  const { d, t, dil, ciz } = o;
  const k = d.korsan;
  const say = (x: number) => x.toLocaleString(dil);
  const para = (x: number) => el('span', { className: 'kopara' }, resim('korsan_avi/para/para.png'), el('b', {}, say(x)));
  /** Çevirideki *yıldızlı* yerler kalın yazılır. */
  const kalin = (yazi: string): Cocuk[] => yazi.split('*').map((x, i) => (i % 2 ? el('b', {}, x) : x));
  const sec = (x: KorsanArayuzu['sekme']) => () => { Object.assign(a, yeniKorsanArayuzu(), { sekme: x }); ciz(); };
  const sekmeler = el('nav', {}, ...(['av', 'magaza'] as const).map((x) => el('button', { className: `kutu${a.sekme === x ? ' secili' : ''}`, onclick: sec(x) }, t(`korsan.sekme.${x}`))));
  const satir = (ad: Anahtar, deger: Cocuk) => el('div', {}, el('span', {}, t(ad)), typeof deger === 'string' ? el('b', {}, deger) : deger);

  const av = (): Cocuk[] => {
    const cik = () => void o.gonder({ tur: 'av', cik: !k.avda }).then((oldu) => { if (oldu && !k.avda) window.envanter.kapat(); });
    const dk = Math.floor(k.sure / 60);
    return [
      el('section', { className: 'koafis kutu' }, el('div', {}), el('h2', {}, t('korsan.afis')), el('p', {}, t('korsan.afis.alt'))),
      el('section', { className: 'kokural kutu' }, el('h3', {}, t('korsan.neOlur')),
        el('ul', {}, ...([1, 2, 3, 4] as const).map((i) => el('li', {}, ...kalin(t(`korsan.kural${i}`))))),
        el('button', { className: `kocik kutu${k.avda ? ' avda' : ''}`, onclick: cik }, t(k.avda ? 'korsan.avdanCik' : 'korsan.avaCik'), el('small', {}, t(k.avda ? 'korsan.avdanCik.alt' : 'korsan.avaCik.alt'))),
        el('p', { className: 'koalt' }, t(k.avda ? 'korsan.avdasin' : 'korsan.ayniDugme')),
        el('p', { className: 'kodlc' }, ...(d.korsanDlc ? [] : [resim('menu/kilit.png')]), el('b', {}, t('korsan.dlc')), ` ${t('korsan.dlc.kisa')}`)),
      el('section', { className: 'kogemiler kutu' }, el('h3', {}, t('korsan.gemiler'), el('small', {}, t('korsan.gemiler.alt'))),
        ...KORSAN_GEMILERI.map((g) => el('div', { className: `kogemi kutu ${g}` }, resim(`korsan_avi/gemi_${g}.png`), el('b', {}, t(`av.gemi.${g}`)), el('small', {}, t(`korsan.siklik.${g}`)),
          el('span', {}, para(veri.gemiler[g].para), g === 'amiral' && resim('korsan_avi/para/sandik.png', 'kosandik'))))),
      el('section', { className: 'kokayit kutu' }, el('h3', {}, t('korsan.kayit')),
        satir('korsan.kayit.patlayan', say(KORSAN_GEMILERI.reduce((s, g) => s + k.avlar[g], 0))), satir('korsan.kayit.kacan', say(k.kacan)),
        satir('korsan.kayit.amiral', say(k.avlar.amiral)), satir('korsan.kayit.sure', dk < 60 ? t('etkinlik.dakika', { dakika: dk }) : t('etkinlik.saatDakika', { saat: Math.floor(dk / 60), dakika: dk % 60 })),
        satir('korsan.kayit.ganimet', para(k.toplam))),
    ];
  };

  const urunAdi = (u: HaftalikUrun | KaliciUrun) => t(`korsan.urun.${u}`);
  const al = async (alim: KorsanAlimi) => {
    Object.assign(a, { onay: null, parca: null });
    const sonuc = await o.gonder({ tur: 'korsanAl', al: alim });
    if (sonuc) o.bildir(sonuc.esya ? t('korsan.cikti', { ad: `${o.esyaAdi(sonuc.esya)}` }) : t('korsan.alindi', { ad: urunAdi(alim.urun) }));
    ciz();
  };
  const cantaDolu = cantadakiler(d.canta).length >= d.cantaYeri;
  const esyaliMi = (u: HaftalikUrun | KaliciUrun) => u === 'korsanSandigi' || u === 'amiralSandigi' || u === 'setParcasi';
  const bas = (u: HaftalikUrun | KaliciUrun) => (olay: MouseEvent) => {
    if (olay.detail > 1) return; // Çift tıklama iki kez almasın
    if (k.para < korsanFiyati(u)) return o.bildir(t('hata.korsanParasi'), true);
    if (esyaliMi(u) && cantaDolu) return o.bildir(t('hata.cantadaYerAc'), true);
    if (u === 'setParcasi') { a.parca = { yuva: null }; return ciz(); }
    if (korsanFiyati(u) > veri.magaza.onay) { a.onay = u; return ciz(); }
    void satinAl(u);
  };
  const satinAl = (u: HaftalikUrun | KaliciUrun) => al(KALICI_URUNLER.includes(u as KaliciUrun) ? { urun: u as KaliciUrun } : { urun: u as HaftalikUrun, kalan: korsanStogu(k, u as HaftalikUrun) });
  const dugme = (u: HaftalikUrun | KaliciUrun) => el('button', { className: `koal kutu${k.para < korsanFiyati(u) ? ' az' : ''}`, onclick: bas(u) }, para(korsanFiyati(u)));

  const haftalik = (u: HaftalikUrun) => {
    const { gorsel, c, z } = URUN[u];
    const { stok } = veri.magaza.haftalik[u];
    const kalan = korsanStogu(k, u);
    const { saat, kat } = veri.magaza.yagma;
    return el('div', { className: `kourun kutu${kalan < 1 ? ' bitti' : ''}`, stil: `--r:${c};--c:${c}88;--z:linear-gradient(${z}cc, #070c1c 70%)` },
      resim(gorsel || modelGorseli(siniflar[d.sinif].anaSilah, 5)), el('b', {}, urunAdi(u)),
      el('span', {}, t(`korsan.urun.${u}.aciklama`, { saat, oran: o.yuzde(kat) })),
      el('small', {}, u === 'yagmaKarti' && k.yagma > 0 ? t('korsan.yagmaKalan', { sure: kalanYaz(k.yagma * 1000, t) }) : kalan < 1 ? t('korsan.haftaya') : t('korsan.stok', { kalan, stok })),
      kalan < 1 ? el('div', { className: 'koyok kutu' }, t('korsan.tukendi')) : dugme(u));
  };
  const gemiYolu = siniflar[d.sinif].gorselYan;
  const ONIZLEME: Record<KaliciUrun, () => Cocuk[]> = {
    unvan: () => [el('em', {}, t('korsan.unvan'))],
    iz: () => [...[0, 1, 2, 3].map((i) => resim('korsan_avi/para/para.png', `kosikke s${i}`)), resim(gemiYolu)],
    kaplama: () => [kaplamaResmi(gemiYolu)],
  };
  const kalici = (u: KaliciUrun) => el('div', { className: `kokalici kutu ${u}` }, el('div', {}, ...ONIZLEME[u]()), el('b', {}, urunAdi(u)), el('span', {}, t(`korsan.urun.${u}.aciklama`)),
    k.kalici.includes(u) ? el('div', { className: 'koyok kutu senin' }, t('korsan.senin')) : dugme(u));

  const kapat = () => { Object.assign(a, { onay: null, parca: null }); ciz(); };
  const pencere = (...ic: Cocuk[]) => {
    const perde = el('div', { className: 'koperde' }, el('div', { className: `kosoru kutu${a.parca ? ' genis' : ''}` }, ...ic));
    perde.onclick = (olay) => { if (olay.target === perde) kapat(); };
    return perde;
  };
  const vazgec = () => el('button', { className: 'dugme kutu', onclick: kapat }, t('dugme.vazgec'));
  const onayPenceresi = (u: HaftalikUrun | KaliciUrun) => pencere(el('p', {}, t('korsan.onay', { ad: urunAdi(u), para: say(korsanFiyati(u)) })),
    el('div', { className: 'koikili' }, vazgec(), el('button', { className: 'koal kutu', onclick: (olay) => { if (olay.detail < 2) void satinAl(u); } }, t('korsan.al'))));
  const parcaPenceresi = (p: { yuva: Yuva | null }) => pencere(el('h3', {}, t('korsan.parcaSec')), el('small', {}, t('korsan.parcaSec.alt', { seviye: k.esyaSeviyesi })),
    el('div', { className: 'koparcalar' }, ...YUVALAR.map((yuva) => {
      const e: Esya = { id: '', yuva, model: o.model(yuva), seviye: k.esyaSeviyesi, nadirlik: 4, set: null, satilabilir: false };
      return el('button', { className: `kutu${p.yuva === yuva ? ' secili' : ''}`, onclick: () => { p.yuva = yuva; ciz(); } }, o.esyaResmi(e), el('span', {}, t(`yuva.${yuva}`)));
    })),
    el('div', { className: 'koikili' }, vazgec(), el('button', { className: 'koal kutu', disabled: !p.yuva, onclick: (olay) => { if (p.yuva && olay.detail < 2) void al({ urun: 'setParcasi', kalan: korsanStogu(k, 'setParcasi'), yuva: p.yuva }); } }, t('korsan.al'), ' ', para(korsanFiyati('setParcasi')))));

  const magaza = (): Cocuk[] => [
    el('section', { className: 'kohafta kutu' }, el('h3', {}, t('korsan.haftalik'), k.kalanDk === null ? el('small', {}, t('hurdaci.baglantiYok')) : el('small', {}, t('korsan.yenilenme'), ' ', el('b', {}, kalanYaz(k.kalanDk * 60_000, t)))),
      el('div', {}, ...HAFTALIK_URUNLER.map(haftalik))),
    el('section', { className: 'kokolek kutu' }, el('h3', {}, t('korsan.koleksiyon'), el('small', {}, t('korsan.koleksiyon.alt'))), ...KALICI_URUNLER.map(kalici)),
    el('section', { className: 'kokilit kutu' }, resim('menu/kilit.png'), t('korsan.satilamaz')),
    a.onay && onayPenceresi(a.onay), a.parca && parcaPenceresi(a.parca),
  ];
  return el('div', { className: 'korsan' }, sekmeler, el('div', { className: 'kokese kutu' }, para(k.para)), ...(a.sekme === 'av' ? av() : magaza()));
}
