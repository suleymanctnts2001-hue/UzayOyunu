import { sayiYaz, type Cevir } from '../../dil';
import { odulKartNadirligi, basamakBul, FILO_ODULU, ODULLER, saldiriYazisi, type EtkinlikCevabi, type EtkinlikIstegi, type EtkinlikSatiri, type FiloSatiri } from '../../mantik/dunyaEtkinligi';
import { gezegenAsamasi } from '../../mantik/yildizYiyen';
import siniflar from '../../veri/siniflar.json';
import veri from '../../veri/yildizYiyen.json';
import { gorselAdresi } from '../gorseller';
import { PencereSahnesi, type Kesit } from '../yildizYiyen/pencereSahnesi';
import { el, resim, type Cocuk } from './el';
import { filoAdi, filoEtiketi, filoSimgesi, stilliAd } from './filoEkrani';
import type { EsyaOrtak } from './isleme';
import { bossSandigi, normalSandik, odulParcalari } from './odul';

const SEKMELER = ['saldiri', 'siralama', 'oduller'] as const;
export interface DunyaArayuzu {
  sekme: (typeof SEKMELER)[number];
  /** Sıralama ve Ödüller'de oyuncular yerine filolar. */
  filolar: boolean;
  cevap: EtkinlikCevabi | null;
  /** `cevap` geldiğindeki süreölçer, kalan süreler buradan sayılır. */
  alindi: number;
  istenen: number;
  bekliyor: boolean;
  zamanlayici?: ReturnType<typeof setTimeout>;
  sahne: PencereSahnesi;
}
export const yeniDunyaArayuzu = (): DunyaArayuzu => ({ sekme: 'saldiri', filolar: false, cevap: null, alindi: 0, istenen: -Infinity, bekliyor: false, sahne: new PencereSahnesi() });
const YENILEME = 10_000;
const DAKIKA = 60_000;
/** Afiş ve kürsü aynı sahnenin iki parçasıdır. */
const AFIS: Kesit = { en: 588, boy: 310, x: 508, y: 0 };
const KURSU: Kesit = { en: 912, boy: 186, x: 349, y: 34 };
const MADALYA = ['#ffcf66', '#dfe9f7', '#eba06c'] as const;
const KURSU_SIRASI = [1, 0, 2] as const;
const ORNEK_GEMILER = ['hayalet', 'firtina', 'bombaci'] as const;

export function kalanYaz(ms: number, t: Cevir): string {
  const dk = Math.max(0, Math.ceil(ms / DAKIKA));
  const [gun, saat] = [Math.floor(dk / 1440), Math.floor(dk / 60) % 24];
  if (gun > 0) return t('etkinlik.gunSaat', { gun, saat });
  return saat > 0 ? t('etkinlik.saatDakika', { saat, dakika: dk % 60 }) : t('etkinlik.dakika', { dakika: dk });
}
const SAAT_FARKI = veri.zaman.utcFarki * 3_600_000;
const turkiyeGunu = (an: number) => Math.floor((an + SAAT_FARKI) / 86_400_000);

/** Dünya Bossu penceresi (`dokuman/TASARIM.md` 20). */
export function dunyaPaneli(o: EsyaOrtak & { bildir(metin: string, kotu?: boolean): void }, a: DunyaArayuzu): HTMLElement {
  const { d: durumu, t, dil, ciz } = o;
  const iste = async (istek: EtkinlikIstegi) => {
    if (a.bekliyor) return;
    a.bekliyor = true;
    a.istenen = performance.now();
    if (istek !== 'durum') ciz();
    const cevap = await window.envanter.etkinlik(istek);
    a.bekliyor = false;
    a.cevap = cevap ?? { baglanti: 'yok', an: 0, durum: null, liste: null, yukselis: 0, saldirida: false, bekleyen: { normal: 0, boss: 0 } };
    a.alindi = a.istenen = performance.now();
    if (a.cevap.hata) o.bildir(t(a.cevap.hata), true);
    else if (istek === 'odulAl') o.bildir(t('etkinlik.alindi'));
    ciz();
  };
  if (performance.now() - a.istenen > YENILEME) setTimeout(() => void iste('durum'));
  // Oyunda bir şey değişmese de süreler ilerlesin, sıralama tazelensin
  clearTimeout(a.zamanlayici);
  a.zamanlayici = setTimeout(() => { if (document.querySelector('.dunya')) ciz(); }, YENILEME + 100);
  const { cevap } = a;
  const e = cevap?.durum ?? null;
  const an = (cevap?.an ?? 0) + performance.now() - a.alindi;
  const say = (x: number) => sayiYaz(x, dil);

  const ust: Cocuk[] = [
    el('nav', { className: 'dsekmeler' }, ...SEKMELER.map((s) => el('button', { className: `kutu${a.sekme === s ? ' secili' : ''}`, ariaPressed: String(a.sekme === s), onclick: () => { a.sekme = s; ciz(); } }, t(`etkinlik.sekme.${s}`)))),
    !!e && a.sekme !== 'saldiri' && el('nav', { className: 'dsekmeler dsecim' }, ...[false, true].map((x) => el('button', { className: `kutu${a.filolar === x ? ' secili' : ''}`, ariaPressed: String(a.filolar === x), onclick: () => {
      a.filolar = x;
      document.querySelector('.dliste')?.scrollTo(0, 0);
      ciz();
    } }, t(x ? 'etkinlik.filolar' : 'etkinlik.oyuncular')))),
    !!e?.acik && el('div', { className: 'dbitis' }, el('span', {}, t('etkinlik.bitisine')), el('b', {}, kalanYaz(e.bitis - an, t))),
  ];
  if (!e) {
    const isimYok = cevap?.baglanti === 'isimYok';
    return el('div', { className: 'dunya' }, ...ust, el('section', { className: 'kutu dyok' }, resim('yildiz_yiyen/amblem.png'),
      ...(!cevap ? [el('p', {}, t('siralama.yukleniyor'))]
        : isimYok ? [el('h2', {}, t('isim.baslik')), el('p', {}, t('etkinlik.isimGerek')), el('button', { className: 'dugme kutu', onclick: () => window.envanter.sekmeAc('siralama') }, t('sekme.siralama'))]
          : [el('h2', {}, t('etkinlik.baglantiYok')), el('p', {}, t('etkinlik.baglantiAciklama'))])));
  }
  const sahne = (k: Kesit) => a.sahne.goster(k, gezegenAsamasi(e.acik ? an : an - 86_400_000), durumu.ayarlar.efektAzalt);
  const satirlar = cevap!.liste?.satirlar ?? [];
  const ilk = (n: number) => t(n <= 3 ? 'etkinlik.sirada' : 'etkinlik.ilk', { n });

  const gemi = (s: Pick<EtkinlikSatiri, 'sinif' | 'unvan'>) => el('span', { className: `dbgemi${s.unvan ? ` iz${s.unvan}` : ''}` }, resim(siniflar[s.sinif].gorselYan));
  const adi = (s: EtkinlikSatiri, unvanli = true) => el('span', { className: 'dad', title: s.unvan ? t(`etkinlik.unvan${s.unvan as 1 | 2 | 3}`) : '' }, filoEtiketi(s.etiket, s.stil, s.ben || !unvanli), stilliAd('em', s.ben ? t('siralama.sen') : s.ad, s.adStil, s.ben || !unvanli),
    s.rozet === true && el('span', { className: 'drozet', title: t('etkinlik.rozet') }, resim('yildiz_yiyen/amblem.png')),
    unvanli && !!s.unvan && el('small', { stil: `color:${MADALYA[s.unvan - 1]}` }, t(`etkinlik.unvan${s.unvan as 1 | 2 | 3}`)));
  const basamakYazisi = (sira: number, saldiri: number): Cocuk[] => {
    const b = ODULLER.basamaklar[basamakBul(sira)];
    if (!b) return saldiri >= ODULLER.katilim.enAz ? [normalSandik(), t('etkinlik.sonrasi', { n: 101 })] : [];
    return [(b.boss ?? 0) > 0 ? bossSandigi() : normalSandik(), ilk(b.son)];
  };

  const saldiriEkrani = (): Cocuk[] => {
    const kalan = e.can - (e.toplam % e.can);
    const dugme = (): Cocuk[] => {
      if (!e.acik) return [el('p', { className: 'dmola' }, t('etkinlik.molada'))];
      if (e.hak === 0 && !cevap!.saldirida) return [el('p', { className: 'dmola' }, t(turkiyeGunu(e.yenilenme) === turkiyeGunu(an) ? 'etkinlik.bugun' : 'etkinlik.yarin'))];
      const mesgul = cevap!.saldirida || a.bekliyor;
      return [
        el('button', { className: 'dsaldir kutu', disabled: mesgul, onclick: () => void iste('saldir') }, t(cevap!.saldirida ? 'etkinlik.suruyor' : 'etkinlik.saldir'), el('small', {}, t('etkinlik.saldirAlt'))),
        el('small', { className: 'dalt' }, t('etkinlik.devam')),
      ];
    };
    const satir = (s: EtkinlikSatiri) => el('div', { className: `dbsatir kutu${s.ben ? ' ben' : ''}` },
      el('b', { className: 'dsira', stil: s.sira <= 3 && !s.ben ? `color:${MADALYA[s.sira - 1]}` : '' }, String(s.sira)), gemi(s), adi(s, false), el('b', { className: 'dhasar' }, say(s.toplam)));
    const cevre = cevap!.liste?.cevre ?? [];
    const uzak = cevre.length > 0 && cevre.at(-1)!.sira > 6; // Oyuncu ilk altıdaysa liste kesilmez
    const ozet = (yazi: string, deger: string) => el('div', { className: 'dozet' }, el('span', {}, yazi), el('b', {}, deger));
    return [
      el('section', { className: 'dafis kutu' }, sahne(AFIS), el('div', { className: 'dafisUst' }, el('h2', {}, t('etkinlik.ad')), el('p', {}, t('etkinlik.slogan'))),
        el('div', { className: 'dafisAlt' }, el('div', {}, el('b', {}, t('etkinlik.bossCani')), el('span', {}, el('b', {}, say(kalan)), ` / ${say(e.can)}`)),
          el('div', { className: 'dcan' }, el('i', { stil: `width:${(kalan / e.can) * 100}%;background-image:url("${gorselAdresi('yildiz_yiyen/can_bari/can.png')}")` })))),
      el('section', { className: 'dhak kutu' }, el('h3', {}, t('etkinlik.hakkin')),
        el('div', { className: 'delmas' }, ...Array.from({ length: e.enCok }, (_, i) => el('i', { className: i < e.hak ? '' : 'yok' })), 
          e.enCok === veri.zaman.gunlukHak && el('span', { className: 'kdlc kutu', title: t('etkinlik.dlc.aciklama', { n: veri.zaman.gunlukHak + veri.zaman.dlcHak }) }, resim('menu/kilit.png'), t('kapi.dlc')), el('b', {}, `${e.hak} / ${e.enCok}`)),
        el('small', {}, ...(e.acik ? [`${t('etkinlik.yenilenmesine')} `, el('b', {}, kalanYaz(e.yenilenme - an, t)), t('etkinlik.birikmez')] : [])),
        el('div', { className: 'dbas' }, ...dugme())),
      el('section', { className: 'dilk kutu' }, el('h3', {}, t('etkinlik.haftaSiralamasi')), el('button', { className: 'dtumu', onclick: () => { Object.assign(a, { sekme: 'siralama', filolar: false }); ciz(); } }, t('etkinlik.tumu')),
        el('div', {}, ...(satirlar.length === 0 ? [el('p', {}, t('etkinlik.bosListe'))] : uzak ? [...satirlar.slice(0, 3).map(satir), el('i', {}, '•••'), ...cevre.map(satir)] : satirlar.slice(0, 6).map(satir)))),
      el('section', { className: 'ddurum kutu' }, el('h3', {}, t('etkinlik.durumun')),
        ozet(t('etkinlik.toplam'), say(e.toplam)), ozet(t('etkinlik.enIyi'), say(e.enIyi)), ozet(t('etkinlik.yapilan'), saldiriYazisi(e.saldiri, e.enCok)), el('hr'),
        el('div', { className: 'dozet' }, el('span', { className: 'dbasamak' }, bossSandigi(), el('b', {}, e.sonraki ? t('etkinlik.odulu', { basamak: ilk(e.sonraki.son) }) : t(e.sira === 1 ? 'etkinlik.zirve' : 'etkinlik.ilkSaldiri'))),
          e.sonraki && el('small', {}, t('etkinlik.hasarKaldi', { hasar: say(e.sonraki.kalan) }))),
        el('div', { className: 'dyol' }, el('i', { stil: `width:${e.sonraki ? (e.toplam / (e.toplam + e.sonraki.kalan)) * 100 : e.sira === 1 ? 100 : 0}%` }))),
    ];
  };

  const siralamaEkrani = (): Cocuk[] => {
    const satir = (s: EtkinlikSatiri) => el('div', { className: `dbsatir kutu${s.ben ? ' ben' : ''}` },
      el('b', { className: 'dsira' }, String(s.sira)), gemi(s), adi(s), el('span', { className: 'dsinif' }, resim(`sembol/sinif_${s.sinif}.png`), t(`sinif.${s.sinif}`)),
      el('span', { className: 'dadet' }, saldiriYazisi(s.saldiri)), el('span', { className: 'dbest' }, say(s.enIyi)), el('span', { className: 'dbas2' }, ...basamakYazisi(s.sira, s.saldiri)), el('b', { className: 'dhasar' }, say(s.toplam)));
    const ben = cevap!.liste?.cevre.find((s) => s.ben);
    return [
      el('section', { className: 'dkursu kutu' }, sahne(KURSU), el('div', { className: 'dperde' }), ...KURSU_SIRASI.flatMap((i): Cocuk[] => {
        const s = satirlar[i];
        return s ? [el('div', { className: `dbasamak${i + 1}`, stil: `--m:${MADALYA[i]}` }, el('b', { className: 'dno' }, String(i + 1)), gemi(s),
          el('div', { className: `kutu${s.ben ? ' ben' : ''}` }, adi(s), el('b', {}, say(s.toplam)), el('small', {}, t('etkinlik.saldiriKesme', { saldiri: s.saldiri, kesme: s.kesim }))))] : [];
      })),
      el('div', { className: 'dbaslik' }, ...(['sira', 'oyuncu', 'sinif', 'saldiri'] as const).map((k) => el('span', {}, t(`etkinlik.kolon.${k}`))), el('span', {}, t('etkinlik.enIyi')), el('span', {}, t('etkinlik.kolon.odul')), el('span', {}, t('etkinlik.toplam'))),
      el('div', { className: 'dliste' }, ...(satirlar.length === 0 ? [el('p', {}, t('etkinlik.bosListe'))] : satirlar.slice(3).map(satir))),
      el('section', { className: 'dben kutu' }, ...(ben ? [
        el('div', { className: 'dsira' }, el('b', {}, String(ben.sira)), el('small', {}, t('siralama.seninSiran'))), gemi(ben), adi(ben), el('span', { className: 'dadet' }, t('etkinlik.saldiriSayisi', { sayi: saldiriYazisi(ben.saldiri, e.enCok) })),
        el('span', { className: 'dbas2' }, ...basamakYazisi(ben.sira, ben.saldiri), e.sonraki && ` · ${t('etkinlik.icinKaldi', { basamak: ilk(e.sonraki.son), hasar: say(e.sonraki.kalan) })}`),
        el('div', { className: 'dhasar' }, el('b', {}, say(ben.toplam)), cevap!.yukselis > 0 && el('small', {}, t('siralama.yukseldin', { n: cevap!.yukselis }))),
      ] : [el('p', {}, t('etkinlik.ilkSaldiri'))])),
    ];
  };

  const filoSiralamasi = (): Cocuk[] => {
    const { filolar = [], filom = null } = cevap!.liste ?? {};
    const uye = (f: Pick<FiloSatiri, 'uye' | 'sinir'>) => `${f.uye} / ${f.sinir}`;
    const satir = (f: FiloSatiri) => el('div', { className: `dbsatir kutu${f.ben ? ' ben' : ''}` },
      el('b', { className: 'dsira' }, String(f.sira)), filoSimgesi(f, 30), el('span', { className: 'dfad' }, ...filoAdi(f)), el('span', { className: 'dfuye' }, uye(f)), el('span', { className: 'dfsaldiran' }, String(f.saldiran)), el('b', { className: 'dhasar' }, say(f.toplam)));
    const katki = (f: NonNullable<typeof filom>) => (f.katki > 0 ? t('etkinlik.katkin', { hasar: say(f.katki), n: f.yer }) : t(f.baskaFilo ? 'etkinlik.baskaFilo' : 'etkinlik.katkiYok'));
    return [
      el('section', { className: 'dkursu dfkursu kutu' }, sahne(KURSU), el('div', { className: 'dperde' }), ...KURSU_SIRASI.flatMap((i): Cocuk[] => {
        const f = filolar[i];
        return f ? [el('div', { className: `dbasamak${i + 1}`, stil: `--m:${MADALYA[i]}` }, el('div', { className: 'dfsimge' }, el('b', { className: 'dno' }, String(i + 1)), filoSimgesi({ ...f, cerceve: i + 1 }, i === 0 ? 110 : 94)),
          el('div', { className: `kutu${f.ben ? ' ben' : ''}` }, el('div', { className: 'dfad' }, ...filoAdi(f)), el('b', {}, say(f.toplam)), el('small', {}, t('etkinlik.uyeli', { uye: uye(f) }))))] : [];
      })),
      el('div', { className: 'dbaslik dfbaslik' }, ...(['sira', 'filo', 'uye', 'saldiran', 'enIyi10'] as const).map((k) => el('span', {}, t(`etkinlik.kolon.${k}`)))),
      el('div', { className: 'dliste' }, ...(filolar.length === 0 ? [el('p', {}, t('etkinlik.filoBos'))] : filolar.slice(3).map(satir))),
      el('section', { className: 'dben dfben kutu' }, ...(filom ? [
        el('div', { className: 'dsira' }, el('b', {}, filom.sira === null ? '-' : String(filom.sira)), el('small', {}, t('etkinlik.filonunSirasi'))), filoSimgesi(filom, 46), el('b', { className: 'dfad' }, ...filoAdi(filom)),
        el('span', { className: 'dfkatki' }, katki(filom)),
        el('div', { className: 'dhasar' }, el('b', {}, say(filom.toplam)), filom.yukselis > 0 && el('small', {}, t('etkinlik.yukseldiniz', { n: filom.yukselis }))),
      ] : [el('p', {}, t('etkinlik.filonYok')), el('button', { className: 'dugme kutu', onclick: () => window.envanter.sekmeAc('filo') }, t('filo.sekme.ara'))])),
    ];
  };

  const odulEkrani = (): Cocuk[] => {
    const yerim = basamakBul(e.sira);
    const buradasin = () => el('span', { className: 'dburada' }, t('etkinlik.buradasin', { n: e.sira! }));
    const kart = (i: 0 | 1 | 2) => {
      const n = (i + 1) as 1 | 2 | 3;
      const s = satirlar[i];
      return el('section', { className: `dkart kutu${yerim === i ? ' ben' : ''}`, stil: `left:${14 + i * 308}px;--c:${MADALYA[i]};--m:${MADALYA[i]}` },
        el('div', { className: 'dkartArka', stil: `background-image:linear-gradient(#050b1a22 35%,#050b1af2 72%),url("${gorselAdresi('acilis/arka_plan.png')}");background-position:0 0,${20 + i * 30}% 40%` }),
        el('b', { className: 'dno' }, String(n)), gemi({ sinif: s?.sinif ?? ORNEK_GEMILER[i], unvan: n }), yerim === i && buradasin(),
        el('div', {}, el('h3', {}, t('etkinlik.unvani', { unvan: t(`etkinlik.unvan${n}`) })), el('p', {}, t(`etkinlik.iz${n}`)), el('span', {}, ...odulParcalari(ODULLER.basamaklar[i]!), el('small', {}, t('etkinlik.bossSandigi')))));
    };
    const satir = (yazi: string, odul: Parameters<typeof odulParcalari>[0], burada: boolean, not = '') =>
      el('div', { className: `dbsatir kutu${burada ? ' ben' : ''}` }, el('b', {}, yazi), ...odulParcalari(odul), not && el('small', {}, not), burada && buradasin());
    const kosul = (yazi: string, x: number, n: number) => el('div', { className: `dozet${x >= n ? ' oldu' : ''}` }, el('span', {}, yazi), el('b', {}, `${Math.min(x, n)} / ${n}`));
    const { bekleyen } = cevap!;
    const bekliyor = e.oduller.length > 0 || bekleyen.normal + bekleyen.boss > 0;
    const toplam = e.oduller.reduce((x, y) => ({ normal: x.normal + y.normal, boss: x.boss + y.boss, altin: x.altin + (y.altin ?? 0), kart: x.kart + y.kart, kartNadirligi: y.kart > 0 ? odulKartNadirligi(y.sira) : x.kartNadirligi }), { ...bekleyen, altin: 0, kart: 0, kartNadirligi: 2 });
    const dakikalik = (dakika: number) => el('span', { className: 'dodul' }, resim('materyal/altin.png'), el('b', {}, t('etkinlik.dakikalikAltin', { n: dakika })));
    const filoOdulleri = (): Cocuk[] => {
      const { filolar = [], filom = null } = cevap!.liste ?? {};
      const sira = filom?.sira ?? null;
      const { basamaklar, enAz } = FILO_ODULU;
      return [
        ...basamaklar.slice(0, 3).map((b, i) => el('section', { className: `dkart dfkart kutu${sira === i + 1 ? ' ben' : ''}`, stil: `left:${14 + i * 308}px;--c:${MADALYA[i]};--m:${MADALYA[i]}` },
          el('div', { className: 'dkartArka', stil: `background-image:linear-gradient(#050b1a22 35%,#050b1af2 72%),url("${gorselAdresi('acilis/arka_plan.png')}");background-position:0 0,${20 + i * 30}% 40%` }),
          el('b', { className: 'dno' }, String(i + 1)), filoSimgesi({ ...(filolar[i] ?? { simge: 'kartal', renk: 'mavi' }), cerceve: i + 1 }, 108),
          el('div', {}, el('h3', {}, t(`etkinlik.cerceve${(i + 1) as 1 | 2 | 3}`)), el('p', {}, t('etkinlik.cerceveNot')), dakikalik(b.dakika)))),
        el('section', { className: 'dtablo dftablo kutu' }, el('h3', {}, t('etkinlik.filoOdulleri')), el('div', {},
          ...basamaklar.slice(3).map((b, i) => el('div', { className: `dbsatir kutu${sira !== null && sira <= b.son && sira > basamaklar[i + 2]!.son ? ' ben' : ''}` }, el('b', {}, `${basamaklar[i + 2]!.son + 1} - ${b.son}`), dakikalik(b.dakika))),
          el('p', {}, t('etkinlik.filoOdulNot', { n: enAz })), el('p', {}, t('etkinlik.filoYazilma')))),
        el('section', { className: 'dkesen dfkosul kutu' }, el('h3', {}, t('etkinlik.odulKosulu')), el('div', { className: 'dkosullar' }, kosul(t('etkinlik.enAzSaldiri', { n: enAz }), e.saldiri, enAz),
          el('div', { className: `dozet${sira !== null && sira <= basamaklar.at(-1)!.son && filom!.katki > 0 ? ' oldu' : ''}` }, el('span', {}, t('etkinlik.filonunSirasi')), el('b', {}, sira === null ? '-' : String(sira))))),
      ];
    };
    return [
      ...(a.filolar ? filoOdulleri() : [kart(0), kart(1), kart(2),
      el('section', { className: 'dtablo kutu' }, el('h3', {}, t('etkinlik.siralamaOdulleri')), el('div', {},
        ...ODULLER.basamaklar.slice(3).map((b, i) => satir(`${ODULLER.basamaklar[i + 2]!.son + 1} - ${b.son}`, b, yerim === i + 3)),
        satir(t('etkinlik.sonrasi', { n: 101 }), ODULLER.katilim, e.sira !== null && yerim < 0, t('etkinlik.katilim', { n: ODULLER.katilim.enAz })))),
      el('section', { className: 'dkesen kutu' }, el('h3', {}, t('etkinlik.kesene')), el('div', { className: 'dbuyukRozet' }, resim('yildiz_yiyen/amblem.png')),
        el('div', { className: 'drozetYazi' }, el('b', {}, t('etkinlik.rozet')), el('small', {}, t(e.rozet ? 'etkinlik.rozetVar' : 'etkinlik.rozetAciklama')), el('span', {}, ...odulParcalari({ boss: ODULLER.kesen.boss }), el('small', {}, t('etkinlik.bossSandigi')))),
        el('div', { className: 'dkosullar' }, kosul(t('etkinlik.kesKosul'), e.kesim, 1), kosul(t('etkinlik.saldiriKosul'), e.saldiri, ODULLER.kesen.enAz)))]),
      el('section', { className: `dalt2 kutu${bekliyor ? ' bekliyor' : ''}` }, ...(bekliyor
        ? [...odulParcalari({ ...toplam, altinYazi: toplam.altin > 0 && say(toplam.altin) }), el('p', {}, t('etkinlik.bekliyor')), el('button', { className: 'dugme ana kutu', disabled: a.bekliyor, onclick: () => void iste('odulAl') }, t('etkinlik.al'))]
        : [resim('menu/kilit.png'), el('p', {}, t('etkinlik.satilamaz')), el('small', {}, t('etkinlik.dagitim'))])),
    ];
  };
  const ekran = a.sekme === 'saldiri' ? saldiriEkrani() : a.sekme === 'siralama' ? (a.filolar ? filoSiralamasi() : siralamaEkrani()) : odulEkrani();
  return el('div', { className: 'dunya' }, ...ust, ...ekran);
}
