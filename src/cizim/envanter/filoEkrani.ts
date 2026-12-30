import { sayiYaz, type Anahtar, type Cevir } from '../../dil';
import { BOLUM_SAYISI, bolumAdi } from '../../mantik/bolum';
import {
  bekleyenKisiler, degisimAni, etiketCoz, FILO, filoAltinBonusu, filoBedeli, stilCoz, seviyeIlerlemesi, uyeIslemleri, uyeleriSirala, type Filo, type FiloGorevi, type GorevTuru, type FiloCevabi, type FiloIslemi, type FiloIstegi, type FiloOlayi, type FiloOzeti, type FiloRengi, type FiloStili, type FiloUyesi, type KatilimTuru, type UyeSirasi,
} from '../../mantik/filo';
import { HAFTALIK_HAK } from '../../mantik/dunyaEtkinligi';
import siniflar from '../../veri/siniflar.json';
import { gorselAdresi } from '../gorseller';
import { rutbeAdi, rutbeGorseli } from '../rutbe';
import { PencereSahnesi, type Kesit } from '../yildizYiyen/pencereSahnesi';
import { kalanYaz } from './dunya';
import { el, resim, type Cocuk } from './el';
import type { EsyaOrtak } from './isleme';

const ICERIDE = ['genel', 'uyeler', 'yonetim', 'ara'] as const;
const DISARIDA = ['ara', 'kur', 'davetler'] as const;
type FiloSekmesi = (typeof ICERIDE)[number] | (typeof DISARIDA)[number];
type Simge = Pick<FiloOzeti, 'simge' | 'renk'>;
type Onay =
  | { is: 'at' | 'devret'; kim: string; ad: string } | { is: 'ayril'; tek: boolean } | { is: 'dagit' | 'davet' | 'buyut' } | { is: 'yenile'; tur: GorevTuru }
  | { is: 'ad' | 'etiket'; deger: string } | ({ is: 'simge' } & Simge) | { is: 'filoStil' | 'adStil'; stil: FiloStili | '' };
const ALANLAR = { ara: 40, ad: FILO.ad.enCok, etiket: FILO.etiket.enCok, yeniAd: FILO.ad.enCok, yeniEtiket: FILO.etiket.enCok, duyuru: FILO.duyuru, davet: 16, dagit: FILO.ad.enCok };
type AramaSonucu = NonNullable<FiloCevabi['arama']>;

export interface FiloArayuzu {
  sekme: FiloSekmesi | null;
  cevap: FiloCevabi | null;
  /** `cevap` geldiğindeki süreölçer. */
  alindi: number;
  istenen: number;
  bekliyor: boolean;
  zamanlayici?: ReturnType<typeof setTimeout>;
  sirala: UyeSirasi;
  secili: string | null;
  onay: Onay | null;
  sonuc: AramaSonucu | null;
  yeriOlan: boolean;
  /** Yazarken ekran yenilenirse yazı kaybolmasın diye alanlar saklanır. */
  alan: Record<keyof typeof ALANLAR, HTMLInputElement>;
  kur: Simge & { katilim: KatilimTuru };
  sahne: PencereSahnesi;
}
export const yeniFiloArayuzu = (): FiloArayuzu => ({
  sekme: null, cevap: null, alindi: 0, istenen: -Infinity, bekliyor: false, sirala: 'hasar', secili: null, onay: null, sonuc: null, yeriOlan: true,
  alan: Object.fromEntries(Object.entries(ALANLAR).map(([ad, maxLength]) => [ad, el('input', { maxLength, spellcheck: false })])) as FiloArayuzu['alan'],
  kur: { simge: 'kartal', renk: 'mavi', katilim: 'acik' }, sahne: new PencereSahnesi(),
});

const YENILEME = 15_000;
const DAKIKA = 60_000;
const TITAN: Kesit = { en: 296, boy: 166, x: 700, y: 42 };
const MADALYA = ['#ffcf66', '#cfdcec', '#e39a62'] as const;
const GOREV_IKONU: Record<GorevTuru, string> = {
  saldiri: 'yildiz_yiyen/amblem.png', birlestirme: 'menu/uretim.png',
  dusman: 'siralama_ekrani/ikonlar/dusman.png', boss: 'siralama_ekrani/ikonlar/boss.png', bolum: 'siralama_ekrani/ikonlar/bolum.png', sandik: 'siralama_ekrani/ikonlar/sandik.png',
};
const DLC = new Set(FILO.dlcSimgeler);
/** Afişteki gemilerin yeri ve boyu: en çok hasar veren öndedir. */
const GEMI_YERLERI = [[628, 22, 96, 1], [560, 58, 86, .95], [716, 64, 82, .95], [606, 104, 80, .9], [790, 24, 76, .85], [800, 104, 72, .8], [508, 20, 66, .7]] as const;

const simgeYolu = (simge: string) => `filo/simgeler/${DLC.has(simge) ? 'dlc/' : ''}${DLC.has(simge) || FILO.simgeler.includes(simge) ? simge : 'kartal'}.png`;
const CERCEVELER = ['altin', 'gumus', 'bronz'] as const;
/** Işığıyla birlikte filo simgesi. İlk üçün simgesi `boy` kadar bir çerçevenin içindedir. */
export const filoSimgesi = ({ simge, renk, cerceve }: Pick<FiloOzeti, 'simge' | 'renk' | 'cerceve'>, boy: number): HTMLElement => {
  const ad = CERCEVELER[(cerceve ?? 0) - 1];
  return el('span', { className: `fsimge${ad ? ' cerceveli' : ''}`, stil: `width:${boy}px;height:${boy}px;--isik:${FILO.renkler[renk] ?? FILO.renkler.mavi}` }, resim(simgeYolu(simge)), !!ad && resim(`filo/cerceveler/cerceve_${ad}.png`, 'fcerceve'));
};
/** Renk geçişli, parlak yazı. `canli` olanın üstünden ışık geçer: uzun listelerde kullanılmaz, her kare yeniden boyanır. */
function boya(o: HTMLElement, stil: FiloStili, canli: boolean): HTMLElement {
  const { renk, isik } = FILO.stiller[stil];
  o.classList.add('stilli');
  o.classList.toggle('canli', canli);
  o.style.cssText = `--gecis:${[...renk, renk[0]].join(',')};--isik:${isik}${canli ? `;animation-delay:-${Math.round(performance.now() % 3600)}ms` : ''}`; // Yeniden çizilince başa dönmesin
  return o;
}
/** Oyuncu adı, kendi seçtiği stille. */
export function stilliAd(oge: 'em' | 'h2' | 'b', ad: string, stil?: string, canli = false): HTMLElement {
  const s = stilCoz(stil);
  const o = el(oge, {}, ad);
  return s ? boya(o, s, canli) : o;
}
/** `[STAR]`, amiral stil seçmişse süslü ayraçlarla. */
function stilliEtiket(etiket: string, stil?: string, canli = false): HTMLElement {
  const s = stilCoz(stil);
  if (!s) return el('span', { className: 'fetiket' }, `[${etiket}]`);
  return boya(el('span', { className: 'fetiket' }, el('i', {}, FILO.stiller[s].sol), etiket, el('i', {}, FILO.stiller[s].sag)), s, canli);
}
/** Sıralamalarda adın önündeki etiket, filonun stiliyle. */
export const filoEtiketi = (etiket: string | undefined, stil?: string, canli = false): Cocuk => {
  const e = etiketCoz(etiket);
  return e !== undefined && stilliEtiket(e, stil, canli);
};
export const filoAdi = (f: Pick<FiloOzeti, 'ad' | 'etiket' | 'stil'>, canli = false): Cocuk[] => {
  const s = stilCoz(f.stil);
  return [stilliEtiket(f.etiket, s, canli), ' ', s ? boya(el('span', {}, f.ad), s, canli) : f.ad];
};

function sureYaz(ms: number, t: Cevir): string {
  const dk = Math.floor(ms / DAKIKA);
  if (dk < 1) return t('filo.az');
  if (dk < 60) return t('filo.dk', { n: dk });
  if (dk < 1440) return t('filo.sa', { n: Math.floor(dk / 60) });
  const gun = Math.floor(dk / 1440);
  return gun === 1 ? t('filo.dun') : gun < 14 ? t('filo.gun', { n: gun }) : t('filo.hafta', { n: Math.floor(gun / 7) });
}
const onceYaz = (ms: number, t: Cevir) => (ms < DAKIKA || Math.floor(ms / 86_400_000) === 1 ? sureYaz(ms, t) : t('filo.once', { sure: sureYaz(ms, t) }));

/** `{kim}` gibi yerlere kalın yazı koyar. */
function kalinli(metin: string, yer: Record<string, string>): Cocuk[] {
  return metin.split(/(\{\w+\})/).filter(Boolean).map((p) => (/^\{\w+\}$/.test(p) ? el('b', {}, yer[p.slice(1, -1)] ?? '') : p));
}

/** Filo penceresi (`dokuman/TASARIM.md` 21). */
export function filoPaneli(o: EsyaOrtak & { bildir(metin: string, kotu?: boolean): void; filoSiralamasi(): void }, a: FiloArayuzu): HTMLElement {
  const { d: oyuncu, t, dil, ciz } = o;
  const say = (x: number) => sayiYaz(x, dil);
  const iste = async (istek: FiloIstegi): Promise<FiloCevabi | null> => {
    if (a.bekliyor) return null;
    a.bekliyor = true;
    a.istenen = performance.now();
    if (istek.tur !== 'durum') ciz();
    const cevap = await window.envanter.filo(istek).catch(() => null);
    a.bekliyor = false;
    a.cevap = cevap ?? { baglanti: 'yok', an: 0, durum: null };
    a.alindi = a.istenen = performance.now();
    if (cevap?.arama) a.sonuc = cevap.arama;
    if (cevap?.hata) {
      const anahtar = `filo.hata.${cevap.hata}` as Anahtar;
      o.bildir(cevap.hata === 'bekleme' && cevap.bitis ? t('filo.bekleme', { sure: kalanYaz(cevap.bitis - cevap.an, t) }) : t(anahtar), true);
    }
    ciz();
    return cevap;
  };
  const ara = () => iste({ tur: 'ara', q: a.alan.ara.value, yeriOlan: a.yeriOlan });
  const yap = async (islem: FiloIslemi, oldu?: Anahtar): Promise<boolean> => {
    const cevap = await iste({ tur: 'islem', islem });
    if (!cevap || cevap.hata) return false;
    if (oldu) o.bildir(t(oldu));
    a.sonuc = null; // Üye sayıları değişti
    ciz();
    return true;
  };
  if (!a.bekliyor && performance.now() - a.istenen > YENILEME) setTimeout(() => void iste({ tur: 'durum' }));
  clearTimeout(a.zamanlayici);
  a.zamanlayici = setTimeout(() => { if (document.querySelector('.filo')) ciz(); }, YENILEME + 100);

  const durum = a.cevap?.durum ?? null;
  if (!durum) {
    const isimYok = a.cevap?.baglanti === 'isimYok';
    return el('div', { className: 'filo' }, el('section', { className: 'kutu fyok' }, resim('filo/simgeler/kartal.png'), ...(!a.cevap ? [el('p', {}, t('siralama.yukleniyor'))]
      : isimYok ? [el('h2', {}, t('isim.baslik')), el('p', {}, t('filo.isimGerek')), el('button', { className: 'dugme kutu', onclick: () => window.envanter.sekmeAc('siralama') }, t('sekme.siralama'))]
        : [el('h2', {}, t('etkinlik.baglantiYok')), el('p', {}, t('filo.baglantiAciklama'))])));
  }
  const an = a.cevap!.an + performance.now() - a.alindi;
  const f = durum.filo;
  const sekmeler: readonly FiloSekmesi[] = f ? ICERIDE.filter((s) => s !== 'yonetim' || f.rol !== 'pilot') : DISARIDA;
  const sekme = a.sekme && sekmeler.includes(a.sekme) ? a.sekme : sekmeler[0]!;
  const git = (s: FiloSekmesi) => { a.sekme = s; a.onay = null; ciz(); };
  const sandikAl = () => el('button', { className: 'kutu fd yesil fsandikAl', disabled: a.bekliyor, title: t('filo.sandikNot'), onclick: () => void iste({ tur: 'odul' }).then((c) => { if (c && !c.hata) o.bildir(t('filo.sandikAlindi')); }) },
    resim('sandiklar/normal_kucuk_64.png'), t('filo.sandikAl'));
  const ust: Cocuk[] = [
    !f && durum.oduller.length > 0 && sandikAl(),
    el('nav', { className: 'dsekmeler fsekmeler' }, ...sekmeler.map((s) => el('button', { className: `kutu${sekme === s ? ' secili' : ''}${s === 'yonetim' ? ' fyonetimSekme' : ''}`, ariaPressed: String(sekme === s), onclick: () => git(s) }, t(`filo.sekme.${s}`),
      ((s === 'davetler' && !f) || s === 'yonetim') && bekleyenKisiler(durum) > 0 && el('i', { className: 'fsayi' }, String(bekleyenKisiler(durum)))))),
    el('button', { className: `kutu fd fstilAc${f ? '' : ' disarida'}`, title: t('filo.adStilAciklama'), onclick: () => { a.onay = { is: 'adStil', stil: durum.adStil ?? '' }; ciz(); } }, '✦', stilliAd('b', t('filo.adStilAc'), durum.adStil)),
    !!f && el('div', { className: 'fno' }, t('filo.no'), el('b', {}, ` #${f.no}`)),
  ];
  const bildirDugmesi = (x: FiloOzeti) => x.duyuru !== '' && el('button', { className: 'fbildir', title: t('filo.bildir'), ariaLabel: t('filo.bildir'), onclick: () => void yap({ is: 'bildir', no: x.no }, 'filo.bildirildi') }, '⚑');
  const gemisi = (u: Pick<FiloUyesi, 'gemi'>) => resim(siniflar[u.gemi].gorselYan);
  const adi = (u: FiloUyesi) => (u.ben ? t('siralama.sen') : u.ad);

  /** Olayın dil dosyasına giren yazısı: hasar kısaltılır, görev ve katılım türünün adı yazılır. */
  const olayYazisi = (x: FiloOlayi): string => (x.tur === 'saldiri' ? say(Number(x.yazi)) : x.tur === 'gorevBitti' || x.tur === 'yenile' ? t(`filo.gorev.${x.yazi as GorevTuru}`)
    : x.tur === 'katilim' ? t(`filo.katilim.${x.yazi as KatilimTuru}`) : (x.yazi ?? ''));
  const olay = (x: FiloOlayi): Cocuk => {
    const anahtar = `filo.olay.${x.tur}` as Anahtar;
    return el('div', {}, el('small', {}, sureYaz(an - x.an, t)), el('span', {}, ...kalinli(t(anahtar), { kim: x.kim ?? '', hedef: x.hedef ?? '', yazi: olayYazisi(x) })));
  };
  /** Etiket kutusu yalnızca büyük harf tutar. */
  const buyukHarf = (alan: HTMLInputElement) => {
    const yer = alan.selectionStart;
    alan.value = alan.value.toUpperCase().slice(0, FILO.etiket.enCok);
    alan.setSelectionRange(yer, yer);
  };
  /** 6 herkese açık, 20 DLC simgesi ve ışık renkleri. */
  const simgeSecici = (secim: Simge): Cocuk[] => {
    const simge = (s: string) => {
      const kilitli = DLC.has(s) && !durum.dlc;
      const ad = t(`filo.simge.${s}` as Anahtar);
      return el('button', { className: `kutu fsec${secim.simge === s ? ' secili' : ''}`, disabled: kilitli, ariaPressed: String(secim.simge === s), title: kilitli ? `${ad}\n${t('filo.dlcKilit')}` : ad, onclick: () => { secim.simge = s; ciz(); } },
        resim(simgeYolu(s)), kilitli && resim('menu/kilit.png', 'fkilit'));
    };
    return [
      el('div', { className: 'fizgara' }, ...FILO.simgeler.map(simge)),
      el('h3', {}, t('filo.dlcSimgeleri'), el('em', { className: 'dlc kutu' }, t('duzen.dlc')), el('small', {}, t(durum.dlc ? 'filo.dlcAcik' : 'filo.dlcKilit'))), el('div', { className: 'fizgara kucuk' }, ...FILO.dlcSimgeler.map(simge)),
      el('div', { className: 'frenkler' }, el('span', {}, t('filo.isik')), ...(Object.keys(FILO.renkler) as FiloRengi[]).map((r) => el('button', { className: secim.renk === r ? 'secili' : '', title: t(`filo.renk.${r}`), ariaLabel: t(`filo.renk.${r}`), ariaPressed: String(secim.renk === r), stil: `background:${FILO.renkler[r]}`, onclick: () => { secim.renk = r; ciz(); } }))),
    ];
  };
  const katilimDugmeleri = (secili: KatilimTuru, sec: (k: KatilimTuru) => void) => el('nav', {}, ...(FILO.katilim as KatilimTuru[]).map((k) => el('button', { className: `kutu fd${secili === k ? ' acik' : ''}`, disabled: a.bekliyor, ariaPressed: String(secili === k), onclick: () => { if (k !== secili) sec(k); } }, t(`filo.katilim.${k}`))));

  const genel = (g: Filo): Cocuk[] => {
    const sirali = uyeleriSirala(g.uyeler, 'hasar');
    const yildizlar = sirali.filter((u) => u.hasar > 0).slice(0, 3);
    const saniye = performance.now() / 1000;
    const bonus = filoAltinBonusu(g.seviye);
    const yol = seviyeIlerlemesi(g.tecrube);
    const { hafta } = g;
    const gorev = (x: FiloGorevi) => el('div', { className: `fgorev kutu${x.bitti ? ' bitti' : ''}` }, resim(GOREV_IKONU[x.tur]), el('div', {}, el('b', {}, t(`filo.gorev.${x.tur}`), !!x.bitti && el('i', {}, '✓')),
      el('span', { className: 'fyol' }, el('i', { stil: `width:${(x.ilerleme / x.hedef) * 100}%` })), el('small', {}, el('b', {}, x.ilerleme.toLocaleString(dil)), ` / ${x.hedef.toLocaleString(dil)}`)));
    return [
      el('section', { className: 'fafis kutu' }, el('div', { className: 'fafisArka', stil: `background-image:linear-gradient(90deg,#030a1ae0,#030a1a55 45%,#0000 70%),linear-gradient(#0000 60%,#030a1ab0),url("${gorselAdresi('acilis/arka_plan.png')}")` }),
        ...sirali.slice(0, GEMI_YERLERI.length).map((u, i) => {
          const [x, y, en, donuk] = GEMI_YERLERI[i]!;
          const sure = 7 + i * 1.3;
          // Gecikme saatten gelir: ekran yeniden çizilince gemiler sıçramaz
          return el('span', { className: `fgemi${oyuncu.ayarlar.efektAzalt ? ' dur' : ''}`, title: u.ad, stil: `left:${x}px;top:${y}px;width:${en}px;opacity:${donuk};animation-duration:${sure}s;animation-delay:${-(saniye % (sure * 2)).toFixed(2)}s` }, gemisi(u));
        }),
        el('div', { className: 'fafisSimge' }, filoSimgesi(g, g.cerceve ? 144 : 136)),
        el('div', { className: 'fafisYazi' }, el('h2', {}, ...filoAdi(g, true)),
          el('p', {}, el('span', {}, `${t('filo.seviye')} `, el('b', {}, String(g.seviye))), bonus > 0 && el('b', { className: 'fbonus', title: t('filo.bonusNot') }, t('filo.bonus', { yuzde: Math.round(bonus * 100) })), el('span', {}, `${t('filo.uye')} `, el('b', {}, `${g.uye} / ${g.sinir}`))),
          el('div', { className: 'fseviyeYolu', title: t('filo.bonusNot') }, el('span', { className: 'fyol' }, el('i', { stil: `width:${yol ? (yol.var / yol.gereken) * 100 : 100}%` })), el('small', {}, yol ? `${yol.var.toLocaleString(dil)} / ${yol.gereken.toLocaleString(dil)}` : t('filo.enYuksek'))),
          el('div', { className: 'kutu fduyuru' }, el('b', {}, t('filo.duyuru')), el('span', { title: g.duyuru, className: g.duyuru ? '' : 'yok' }, g.duyuru || t('filo.duyuruYok')), bildirDugmesi(g)))),
      el('h3', { className: 'fgorevBaslik' }, t('filo.gorevler')),
      el('div', { className: 'fgorevOdul' }, ...(durum.oduller.length ? [sandikAl()] : [resim('sandiklar/normal_kucuk_64.png'), el('span', { title: t('filo.sandikNot') }, t(hafta.acik && !hafta.gorevler.every((x) => x.bitti) ? 'filo.gorevOdulu' : 'filo.gorevMola')), el('b', {}, kalanYaz(hafta.bitis - an, t))])),
      el('div', { className: `fgorevler${hafta.acik ? '' : ' molada'}` }, ...hafta.gorevler.map(gorev)),
      el('section', { className: 'ftitan kutu' }, a.sahne.goster(TITAN, 1, oyuncu.ayarlar.efektAzalt), el('div', { className: 'fperde' }),
        el('div', {}, el('h3', {}, t('etkinlik.ad')), g.siralama ? el('p', {}, el('b', {}, t('filo.sirasi', { n: g.siralama.sira })), el('span', {}, t('filo.filoSirasi'), g.siralama.yukselis > 0 && el('i', {}, t('etkinlik.yukseldiniz', { n: g.siralama.yukselis })))) : el('p', {}, el('span', {}, t('filo.sirasiz'))),
          el('span', { title: t('filo.hasarAciklama') }, `${t('filo.filoHasari')} `, el('b', {}, say(g.siralama?.hasar ?? 0))),
          el('button', { className: 'kutu fd altin', onclick: o.filoSiralamasi }, t('filo.siralamayaGit')))),
      el('section', { className: 'fyildizlar kutu' }, el('h3', {}, t('filo.yildizlar')), el('div', {}, ...(yildizlar.length === 0 ? [el('p', {}, t('filo.yildizYok'))]
        : yildizlar.map((u, i) => el('div', { className: 'fsatir kutu' }, el('b', { className: 'fsira', stil: `color:${MADALYA[i]}` }, String(i + 1)), gemisi(u), stilliAd('em', adi(u), u.adStil), el('b', {}, say(u.hasar))))))),
      el('section', { className: 'folaylar kutu' }, el('h3', {}, t('filo.olaylar')), el('div', {}, ...g.olaylar.slice(0, 5).map(olay))),
    ];
  };

  const rol = (u: FiloUyesi) => el('span', { className: `frol ${u.rol}` }, resim(`filo/roller/rol_${u.rol}.png`), t(`filo.rol.${u.rol}`));
  const uyeler = (g: Filo): Cocuk[] => {
    const sirali = uyeleriSirala(g.uyeler, a.sirala);
    const secili = g.uyeler.find((u) => u.id === a.secili) ?? g.uyeler.find((u) => u.ben)!;
    const satir = (u: FiloUyesi) => el('button', { className: `fsatir kutu${u.ben ? ' ben' : ''}${u === secili ? ' secili' : ''}`, onclick: () => { a.secili = u.id; ciz(); } },
      resim(rutbeGorseli(u.rutbe), 'frutbe'), gemisi(u), stilliAd('em', adi(u), u.adStil), rol(u), el('span', {}, `${u.saldiri} / ${HAFTALIK_HAK}`), el('span', {}, say(u.katki)),
      el('span', { className: u.cevrimici ? 'acik' : '' }, u.cevrimici ? t('filo.cevrimici') : onceYaz(an - u.son, t)), el('b', {}, say(u.hasar)));
    const bilgi = (yazi: string, deger: string) => el('div', { className: 'dozet' }, el('span', {}, yazi), el('b', {}, deger));
    const yer = uyeleriSirala(g.uyeler, 'hasar').indexOf(secili) + 1;
    const SINIF = { terfi: 'yesil', dusur: 'altin', devret: 'altin', at: 'kirmizi' } as const;
    const IKON = { terfi: 'kaptan', dusur: 'pilot', devret: 'amiral', at: null } as const;
    const isler = uyeIslemleri(g, secili);
    const dugmeler: Cocuk[] = secili.ben ? [
      el('button', { className: 'kutu fd kirmizi', disabled: a.bekliyor || (g.rol === 'amiral' && g.uye > 1), onclick: () => { a.onay = { is: 'ayril', tek: g.uye === 1 }; ciz(); } }, t('filo.is.ayril')),
      g.rol === 'amiral' && g.uye > 1 && el('small', {}, t('filo.onceDevret')),
    ] : [
      ...isler.map((is) => el('button', { className: `kutu fd ${SINIF[is]}`, disabled: a.bekliyor, onclick: () => {
        if (is !== 'at' && is !== 'devret') return void yap({ is, kim: secili.id });
        a.onay = { is, kim: secili.id, ad: secili.ad };
        ciz();
      } }, IKON[is] && resim(`filo/roller/rol_${IKON[is]}.png`), t(`filo.is.${is}`))),
      isler.includes('at') && el('small', {}, t('filo.onayNotu')),
    ];
    return [
      el('section', { className: 'fuyeler kutu' }, el('h3', {}, `${t('filo.sekme.uyeler')} `, el('span', {}, `${g.uye} / ${g.sinir}`)),
        el('nav', {}, ...(['hasar', 'katki', 'son'] as const).map((s) => el('button', { className: `kutu fd${a.sirala === s ? ' acik' : ''}`, ariaPressed: String(a.sirala === s), onclick: () => { a.sirala = s; ciz(); } }, t(`filo.sirala.${s}`)))),
        el('div', { className: 'fkolon' }, ...(['kolon.oyuncu', 'kolon.rol', 'kolon.saldiri', 'sirala.katki', 'sirala.son', 'sirala.hasar'] as const).map((k) => el('span', {}, t(`filo.${k}`)))),
        el('div', { className: 'fliste' }, ...sirali.map(satir))),
      el('section', { className: 'fkart kutu' }, el('div', { className: 'fkartArka', stil: `background-image:linear-gradient(#0000 45%,#071126),url("${gorselAdresi('acilis/arka_plan.png')}")` }), el('div', { className: 'fkartGemi' }, gemisi(secili)),
        el('div', { className: 'fkartYazi' }, el('div', { className: 'fkartAd' }, el('span', { title: rutbeAdi(secili.rutbe, t) }, resim(rutbeGorseli(secili.rutbe))), stilliAd('h2', adi(secili), secili.adStil, true), rol(secili)),
          bilgi(t('filo.haftaHasari'), secili.hasar > 0 ? t('filo.filoda', { hasar: say(secili.hasar), n: yer }) : '0'), bilgi(t('filo.saldirilar'), `${secili.saldiri} / ${HAFTALIK_HAK}`), bilgi(t('filo.gorevPayi'), say(secili.katki)),
          bilgi(t('filo.katilma'), onceYaz(an - secili.katildi, t)), el('hr'), ...dugmeler)),
    ];
  };

  const yonetim = (g: Filo): Cocuk[] => {
    const { alan } = a;
    const yapabilir = (is: Filo['yetkiler'][number]) => g.yetkiler.includes(is);
    // Kutu, yazan kişi dokunmadıkça filonun şu anki değerini gösterir
    for (const [kutu, deger] of [[alan.yeniAd, g.ad], [alan.yeniEtiket, g.etiket], [alan.duyuru, g.duyuru]] as const) {
      if (kutu.dataset['asil'] === deger) continue;
      kutu.value = kutu.dataset['asil'] = deger;
    }
    const basvurular = g.basvurular ?? [];
    const basvuru = (b: (typeof basvurular)[number]) => el('div', { className: 'fsatir kutu' }, gemisi(b), el('span', { title: rutbeAdi(b.rutbe, t) }, resim(rutbeGorseli(b.rutbe), 'frutbe')),
      el('div', {}, stilliAd('em', b.ad, b.adStil), el('small', {}, `${t('esya.seviye', { seviye: b.seviye })} · ${bolumAdi(Math.max(0, Math.min(BOLUM_SAYISI, b.bolum) - 1), t)}`)),
      el('button', { className: 'kutu fd yesil', disabled: a.bekliyor || g.uye >= g.sinir, onclick: () => void yap({ is: 'kabul', kim: b.id }, 'filo.kabulEdildi') }, `✓ ${t('filo.kabul')}`),
      el('button', { className: 'kutu fd kirmizi', disabled: a.bekliyor, onclick: () => void yap({ is: 'ret', kim: b.id }) }, t('filo.reddet')));

    const kimlikAlani = (ne: 'ad' | 'etiket', kutu: HTMLInputElement) => {
      const acilis = degisimAni(g, ne);
      const kapali = () => a.bekliyor || acilis > an || kutu.value.trim() === g[ne] || [...kutu.value.trim()].length < FILO[ne].enAz;
      const dugme = el('button', { className: 'kutu fd', disabled: kapali(), onclick: () => { a.onay = { is: ne, deger: kutu.value.trim() }; ciz(); } }, t('filo.degistir'));
      kutu.disabled = acilis > an;
      kutu.oninput = () => {
        if (ne === 'etiket') buyukHarf(kutu);
        dugme.disabled = kapali();
      };
      return el('div', { className: 'falanSatiri' }, el('span', {}, t(ne === 'ad' ? 'filo.adi' : 'filo.etiket'), el('small', {}, acilis > an ? t('filo.sonraDegisir', { sure: kalanYaz(acilis - an, t) }) : t('filo.gundeBir', { gun: FILO[ne].gun, altin: filoBedeli(ne).toLocaleString(dil) }))),
        el('div', {}, el('span', { className: 'kutu falan' }, kutu), dugme));
    };
    const simgeAni = degisimAni(g, 'simge');
    const kimlik = yapabilir('ad') && el('section', { className: 'fkimlik kutu' }, el('h3', {}, t('filo.kimlik'), el('small', {}, t('filo.yalnizAmiral'))),
      yapabilir('filoStil') && el('button', { className: 'kutu fd fadRengi', title: t('filo.filoStilAciklama'), onclick: () => { a.onay = { is: 'filoStil', stil: g.stil ?? '' }; ciz(); } }, '✦', t('filo.filoStilAc')),
      el('div', { className: 'fkimlikSimge' }, filoSimgesi(g, 112), el('button', { className: 'kutu fd acik', disabled: a.bekliyor || simgeAni > an, onclick: () => { a.onay = { is: 'simge', simge: g.simge, renk: g.renk }; ciz(); } }, t('filo.simgeDegistir')),
        simgeAni > an && el('small', {}, t('filo.sonraDegisir', { sure: kalanYaz(simgeAni - an, t) }))),
      el('div', { className: 'fkimlikAlanlari' }, kimlikAlani('ad', alan.yeniAd), kimlikAlani('etiket', alan.yeniEtiket),
        el('div', { className: 'falanSatiri' }, el('span', {}, t('filo.katilimTuru')), katilimDugmeleri(g.katilim, (k) => void yap({ is: 'katilim', katilim: k })), el('small', {}, t(`filo.katilimNot.${g.katilim}`)))));

    const sayac = el('small', { className: 'fsayac' });
    const yayinla = el('button', { className: 'kutu fd acik', onclick: () => void yap({ is: 'duyuru', yazi: alan.duyuru.value }, 'filo.yayinlandi') }, t('filo.yayinla'));
    const say80 = () => {
      sayac.textContent = `${[...alan.duyuru.value].length} / ${FILO.duyuru}`;
      yayinla.disabled = a.bekliyor || alan.duyuru.value.trim() === g.duyuru;
    };
    alan.duyuru.placeholder = t('filo.duyuruYeri');
    alan.duyuru.oninput = say80;
    alan.duyuru.onkeydown = (o2) => { if (o2.key === 'Enter' && !yayinla.disabled) yayinla.click(); };
    say80();
    const islem = (x: FiloOlayi): Cocuk => {
      const anahtar = `filo.islem.${x.tur}${x.ben ? '.ben' : ''}` as Anahtar;
      return el('div', {}, el('small', {}, sureYaz(an - x.an, t)), el('span', {}, ...(x.kim ? [el('b', {}, x.ben ? t('siralama.sen') : x.kim), ', '] : []), ...kalinli(t(anahtar), { hedef: x.hedef ?? '', yazi: olayYazisi(x) })));
    };
    return [
      el('section', { className: 'fbasvurular kutu' }, el('h3', {}, `${t('filo.basvurular')} `, el('span', {}, String(basvurular.length))),
        yapabilir('buyut') && g.sinir < FILO.buyukUye && el('button', { className: 'kutu fd altin fbuyut', onclick: () => { a.onay = { is: 'buyut' }; ciz(); } }, t('filo.buyut', { n: FILO.buyukUye }), el('em', { className: 'dlc kutu' }, t('duzen.dlc'))),
        el('button', { className: 'kutu fd acik', disabled: g.uye >= g.sinir, onclick: () => { a.alan.davet.value = ''; a.onay = { is: 'davet' }; ciz(); } }, t(g.uye >= g.sinir ? 'filo.dolu' : 'filo.davetEt')),
        el('div', { className: 'fbasvuruListe' }, ...(basvurular.length ? basvurular.map(basvuru) : [el('p', {}, t(g.katilim === 'basvuru' ? 'filo.basvuruYok' : 'filo.basvuruKapali'))]))),
      kimlik,
      el('section', { className: 'fyenile kutu' }, el('h3', {}, t('filo.gorevYenile')), el('small', { className: 'fhak' }, `${t('filo.buHafta')} `, el('b', {}, t('filo.hak', { n: g.hafta.yenilendi ? 0 : 1 }))),
        el('div', {}, ...g.hafta.gorevler.map((x) => el('div', { className: 'fsatir kutu' }, resim(GOREV_IKONU[x.tur]), el('em', {}, t(`filo.gorev.${x.tur}`)),
          x.bitti ? el('span', { className: 'fbitti' }, t('filo.tamamlandi')) : el('span', {}, `${x.ilerleme.toLocaleString(dil)} / ${x.hedef.toLocaleString(dil)}`),
          el('button', { className: `kutu fd${x.bitti || x.tur === 'saldiri' || g.hafta.yenilendi ? '' : ' altin'}`, disabled: a.bekliyor || !!x.bitti || x.tur === 'saldiri' || g.hafta.yenilendi || !g.hafta.acik, onclick: () => { a.onay = { is: 'yenile', tur: x.tur }; ciz(); } }, x.tur === 'saldiri' ? t('filo.sabit') : `↻ ${t('filo.yenile')}`)))),
        el('small', { className: 'fyenileNot' }, t('filo.yenileNot'))),
      el('section', { className: `fduyuruYaz kutu${kimlik ? '' : ' uzun'}` }, el('h3', {}, t('filo.duyuru')), sayac, el('span', { className: 'kutu falan' }, alan.duyuru), yayinla,
        el('h3', { className: 'fislemBaslik' }, t('filo.sonIslemler')), el('div', { className: 'fislemler' }, ...(g.islemler?.length ? g.islemler.map(islem) : [el('p', {}, t('filo.islemYok'))])),
        yapabilir('dagit') && el('button', { className: 'kutu fd kirmizi fdagit', onclick: () => { a.alan.dagit.value = ''; a.onay = { is: 'dagit' }; ciz(); } }, t('filo.is.dagit'))),
    ];
  };

  const araEkrani = (): Cocuk[] => {
    if (!a.sonuc && !a.bekliyor) setTimeout(() => { if (!a.sonuc && !a.bekliyor) void ara(); });
    a.alan.ara.placeholder = t('filo.araYeri');
    a.alan.ara.onkeydown = (olay) => { if (olay.key === 'Enter') void ara(); };
    const engel = !f && durum.bekleme > an;
    const satir = (x: AramaSonucu[number]): Cocuk => {
      const dugme = (yazi: Anahtar, ana: boolean, islem?: FiloIslemi, oldu?: Anahtar) => el('button', { className: `kutu fd${ana ? ' acik' : ''}`, disabled: !islem || a.bekliyor || engel, onclick: () => { if (islem) void yap(islem, oldu); } }, t(yazi));
      const { no } = x;
      const son = f ? (no === f.no ? el('b', { className: 'fsenin' }, t('filo.senin')) : el('b', { className: 'fsenin' }))
        : x.uye >= x.sinir ? dugme('filo.dolu', false)
          : x.katilim === 'acik' || x.davetli ? dugme('filo.katil', true, { is: 'katil', no }, 'filo.katildin')
            : durum.basvurular.includes(no) ? dugme('filo.basvuruGeri', false, { is: 'basvuruGeri', no })
              : x.katilim === 'basvuru' ? dugme('filo.basvur', false, { is: 'katil', no }, 'filo.basvurdun') : dugme('filo.davetle', false);
      return el('div', { className: 'ffilo kutu' }, filoSimgesi(x, 44), el('div', {}, el('b', {}, ...filoAdi(x)), el('small', { title: x.duyuru }, x.duyuru, bildirDugmesi(x))),
        el('span', {}, `${t('filo.seviye')} `, el('b', {}, String(x.seviye))), el('span', {}, `${t('filo.uye')} `, el('b', {}, `${x.uye} / ${x.sinir}`)), el('span', {}, `${t('etkinlik.baslik')} `, el('b', { className: 'fyy' }, x.sira ? t('filo.sirasi', { n: x.sira }) : '-')), son);
    };
    const bos = a.sonuc?.length === 0 ? t(a.alan.ara.value.trim() || a.yeriOlan ? 'filo.bulunamadi' : 'filo.hicYok') : !a.sonuc ? t('siralama.yukleniyor') : null;
    return [
      el('section', { className: 'farama kutu' }, el('label', { className: 'kutu falan' }, a.alan.ara), el('button', { className: 'kutu fd acik', disabled: a.bekliyor, onclick: () => void ara() }, t('filo.araDugme')),
        el('button', { className: 'fisaret', ariaPressed: String(a.yeriOlan), onclick: () => { a.yeriOlan = !a.yeriOlan; void ara(); } }, el('i', {}, a.yeriOlan ? '✓' : ''), t('filo.yeriOlan'))),
      el('div', { className: `ffilolar${f ? ' uzun' : ''}` }, ...(bos ? [el('p', {}, bos)] : a.sonuc!.map(satir))),
      !f && el('section', { className: 'fcagri kutu' }, el('p', {}, engel ? t('filo.bekleme', { sure: kalanYaz(durum.bekleme - an, t) }) : t('filo.kurCagri')), el('button', { className: 'kutu fd altin', onclick: () => git('kur') }, t('filo.sekme.kur'))),
    ];
  };

  const kurEkrani = (): Cocuk[] => {
    if (f) return [];
    const { kur, alan } = a;
    const onizle = () => {
      const ad = document.querySelector('.fonizleme h2');
      ad?.replaceChildren(...filoAdi({ ad: alan.ad.value.trim() || t('filo.adi'), etiket: alan.etiket.value || 'STAR' }).filter((x): x is Node | string => !!x));
      dugme.disabled = !hazir();
    };
    const engel: string | null = durum.bekleme > an ? t('filo.bekleme', { sure: kalanYaz(durum.bekleme - an, t) }) : !durum.kurabilir ? t('filo.kosulBolum') : oyuncu.altin < FILO.kurma.altin ? t('filo.kosulAltin') : null;
    const hazir = () => !engel && !a.bekliyor && [...alan.ad.value.trim()].length >= FILO.ad.enAz && [...alan.etiket.value].length >= FILO.etiket.enAz;
    alan.ad.oninput = onizle;
    alan.etiket.oninput = () => {
      buyukHarf(alan.etiket);
      onizle();
    };
    const dugme = el('button', { className: 'kutu fd altin fkurDugme', disabled: !hazir(), onclick: () => {
      a.sekme = null; // Kurulunca Genel açılır
      void yap({ is: 'kur', ad: alan.ad.value, etiket: alan.etiket.value, ...kur }, 'filo.kuruldu').then(() => {
        if (!a.cevap?.durum?.filo) a.sekme = 'kur';
        else alan.ad.value = alan.etiket.value = '';
        ciz();
      });
    } }, t('filo.kur'), resim('materyal/altin.png'), FILO.kurma.altin.toLocaleString(dil));
    return [
      el('section', { className: 'fkunye kutu' },
        el('div', { className: 'fonizleme' }, filoSimgesi(kur, 118), el('h2', {}, ...filoAdi({ ad: alan.ad.value.trim() || t('filo.adi'), etiket: alan.etiket.value || 'STAR' }))),
        el('div', { className: 'fikili' }, el('label', {}, el('span', {}, t('filo.adi'), el('small', {}, t('filo.adKural'))), el('span', { className: 'kutu falan' }, alan.ad)),
          el('label', {}, el('span', {}, t('filo.etiket'), el('small', {}, t('filo.etiketKural'))), el('span', { className: 'kutu falan' }, alan.etiket))),
        el('span', { className: 'fbaslik' }, t('filo.katilimTuru')),
        katilimDugmeleri(kur.katilim, (k) => { kur.katilim = k; ciz(); }),
        el('small', {}, t(`filo.katilimNot.${kur.katilim}`)),
        dugme, el('small', { className: engel ? 'fengel' : '' }, engel ?? '')),
      el('section', { className: 'fsimgeler kutu' }, el('h3', {}, t('filo.simge')), ...simgeSecici(kur)),
    ];
  };

  const davetEkrani = (): Cocuk[] => {
    if (f) return [];
    if (durum.davetler.length === 0) return [el('section', { className: 'kutu fyok' }, resim('filo/roller/rol_kaptan.png'), el('h2', {}, t('filo.davetYok')), el('p', {}, t('filo.davetAciklama')))];
    const engel = durum.bekleme > an;
    return [el('div', { className: 'ffilolar davet' }, ...durum.davetler.map((x) => el('div', { className: 'ffilo kutu' }, filoSimgesi(x, 44), el('div', {}, el('b', {}, ...filoAdi(x)), el('small', { title: x.duyuru }, x.duyuru, bildirDugmesi(x))),
      el('span', {}, `${t('filo.uye')} `, el('b', {}, `${x.uye} / ${x.sinir}`)),
      el('button', { className: 'kutu fd yesil', disabled: a.bekliyor || engel || x.uye >= x.sinir, onclick: () => void yap({ is: 'katil', no: x.no }, 'filo.katildin') }, t(x.uye >= x.sinir ? 'filo.dolu' : 'filo.katil')),
      el('button', { className: 'kutu fd kirmizi', disabled: a.bekliyor, onclick: () => void yap({ is: 'davetRet', no: x.no }) }, t('filo.reddet')))), engel && el('p', {}, t('filo.bekleme', { sure: kalanYaz(durum.bekleme - an, t) })))];
  };

  /** Filo adının (amiral) ya da kendi adının rengi. DLC'si olmayan dener ama kaydedemez. */
  const stilPenceresi = (y: { is: 'filoStil' | 'adStil'; stil: FiloStili | '' }, g: Filo | null): HTMLElement => {
    const filoda = y.is === 'filoStil';
    const simdiki = (filoda ? g?.stil : durum.adStil) ?? '';
    const acik = filoda ? durum.filoStilDlc : durum.adStilDlc;
    const ad = durum.ad;
    const kapat = () => { a.onay = null; ciz(); };
    const kart = (s: FiloStili | '') => el('button', { className: `kutu fstil${y.stil === s ? ' secili' : ''}`, ariaPressed: String(y.stil === s), onclick: () => { y.stil = s; ciz(); } },
      filoda && g ? stilliEtiket(g.etiket, s) : stilliAd('b', ad, s), el('small', {}, t(s ? `filo.stil.${s}` : 'filo.stil.duz')));
    return el('div', { className: 'fonay' }, el('section', { className: 'kutu fstilPenceresi' }, el('h2', {}, t(`filo.${y.is}Ac`), el('em', { className: 'dlc kutu' }, t('duzen.dlc'))), el('p', {}, t(`filo.${y.is}Aciklama`)),
      el('div', { className: 'fstilOnizleme' }, ...(filoda && g ? [filoSimgesi(g, 44), el('b', {}, ...filoAdi({ ...g, stil: y.stil || undefined }, true))] : [!!g && stilliEtiket(g.etiket, g.stil, true), stilliAd('b', ad, y.stil, true)])),
      el('div', { className: 'fstiller' }, ...(['', ...Object.keys(FILO.stiller)] as (FiloStili | '')[]).map(kart)),
      el('div', {}, el('small', {}, acik || !y.stil ? '' : t(`filo.${y.is}Kilit`)), el('button', { className: 'kutu fd', onclick: kapat }, t('filo.vazgec')),
        el('button', { className: 'kutu fd altin', disabled: a.bekliyor || y.stil === simdiki || (y.stil !== '' && !acik), onclick: () => void yap({ is: y.is, stil: y.stil }, 'filo.stilDegisti').then((oldu) => { if (oldu) kapat(); }) }, t('filo.kaydet')))));
  };
  const onayKutusu = (y: Exclude<Onay, { stil: string }>, g: Filo): HTMLElement => {
    const kapat = () => { a.onay = null; ciz(); };
    /** Olunca kapanır, olmazsa açık kalır ki yazı düzeltilebilsin. */
    const gonder = async (islem: FiloIslemi, oldu?: Anahtar) => { if (await yap(islem, oldu)) kapat(); };
    const vazgec = el('button', { className: 'kutu fd', onclick: kapat }, t('filo.vazgec'));
    if (y.is === 'simge') {
      return el('div', { className: 'fonay' }, el('section', { className: 'kutu fsimgePenceresi' }, el('h2', {}, t('filo.simgeSec')), el('div', { className: 'fsimgeSol' }, ...simgeSecici(y)),
        el('div', { className: 'fsimgeSag' }, filoSimgesi(y, 150), el('h2', {}, ...filoAdi(g, true)), el('small', {}, t('filo.simgeNot')),
          el('div', {}, vazgec, el('button', { className: 'kutu fd altin', disabled: a.bekliyor || (y.simge === g.simge && y.renk === g.renk), onclick: () => void gonder({ is: 'simge', simge: y.simge, renk: y.renk }, 'filo.simgeDegisti') }, t('filo.kaydet'))))));
    }
    const kutu = (soru: string, not: string, dugme: HTMLElement, alan?: HTMLInputElement) => el('div', { className: 'fonay' }, el('section', { className: 'kutu' }, el('h2', {}, soru), el('p', {}, not), !!alan && el('span', { className: 'kutu falan' }, alan), el('div', {}, vazgec, dugme)));
    const dugme = (renk: string, yazi: string, onclick: () => void) => el('button', { className: `kutu fd ${renk}`, disabled: a.bekliyor, onclick }, yazi);
    /** Yazı kutulu soru: düğme yazı uygun olunca açılır, Enter da basar. */
    const yazili = (soru: string, not: string, alan: HTMLInputElement, uygun: () => boolean, d: HTMLButtonElement) => {
      alan.oninput = () => { d.disabled = a.bekliyor || !uygun(); };
      alan.onkeydown = (olay) => { if (olay.key === 'Enter' && !d.disabled) d.click(); };
      d.disabled = a.bekliyor || !uygun();
      requestAnimationFrame(() => alan.focus());
      return kutu(soru, not, d, alan);
    };
    switch (y.is) {
      case 'davet':
        a.alan.davet.placeholder = t('filo.oyuncuAdi');
        return yazili(t('filo.davetEt'), t('filo.davetNot', { gun: FILO.davet.gun }), a.alan.davet, () => a.alan.davet.value.trim().length >= 3, dugme('acik', t('filo.davetGonder'), () => void gonder({ is: 'davet', ad: a.alan.davet.value.trim() }, 'filo.davetGitti')));
      case 'dagit':
        a.alan.dagit.placeholder = g.ad;
        return yazili(t('filo.sor.dagit'), t('filo.sor.dagitNot', { ad: g.ad }), a.alan.dagit, () => a.alan.dagit.value.trim() === g.ad, dugme('kirmizi', t('filo.is.dagit'), () => void gonder({ is: 'dagit', ad: a.alan.dagit.value }, 'filo.dagildi')));
      case 'ad':
      case 'etiket': {
        const bedel = filoBedeli(y.is);
        const yeter = oyuncu.altin >= bedel;
        const d = dugme('altin', t('filo.degistir'), () => void gonder(y.is === 'ad' ? { is: 'ad', ad: y.deger } : { is: 'etiket', etiket: y.deger }, 'filo.degisti'));
        d.append(resim('materyal/altin.png'), bedel.toLocaleString(dil));
        d.disabled ||= !yeter;
        return kutu(t(y.is === 'ad' ? 'filo.sor.ad' : 'filo.sor.etiket', { yeni: y.deger }), yeter ? t('filo.sor.degisimNot', { gun: FILO[y.is].gun }) : t('filo.kosulAltin'), d);
      }
      case 'yenile':
        return kutu(t('filo.sor.yenile', { gorev: t(`filo.gorev.${y.tur}`) }), t('filo.sor.yenileNot'), dugme('altin', t('filo.yenile'), () => void gonder({ is: 'yenile', tur: y.tur }, 'filo.yenilendi')));
      case 'buyut': {
        const d = dugme('altin', t('filo.buyut', { n: FILO.buyukUye }), () => void gonder({ is: 'buyut' }, 'filo.buyudu'));
        d.disabled ||= !durum.buyutDlc;
        return kutu(t('filo.sor.buyut', { n: FILO.buyukUye }), t(durum.buyutDlc ? 'filo.sor.buyutNot' : 'filo.hata.buyutDlcGerek'), d);
      }
      case 'ayril':
        return kutu(t('filo.sor.ayril'), t(y.tek ? 'filo.sor.dagilir' : 'filo.sor.ayrilNot'), dugme('kirmizi', t('filo.is.ayril'), () => void gonder({ is: 'ayril' }, 'filo.ayrildin')));
      default:
        return kutu(t(`filo.sor.${y.is}`, { ad: y.ad }), t(`filo.sor.${y.is}Not`), dugme(y.is === 'devret' ? 'altin' : 'kirmizi', t(`filo.is.${y.is}`), () => void gonder({ is: y.is, kim: y.kim })));
    }
  };
  const perde = (y: Onay | null): Cocuk => (!y ? null : 'stil' in y ? stilPenceresi(y, f) : f && onayKutusu(y, f));
  const EKRAN: Record<FiloSekmesi, () => Cocuk[]> = { genel: () => genel(f!), uyeler: () => uyeler(f!), yonetim: () => yonetim(f!), ara: araEkrani, kur: kurEkrani, davetler: davetEkrani };
  return el('div', { className: 'filo' }, ...ust, ...EKRAN[sekme](), perde(a.onay));
}
