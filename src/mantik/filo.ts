import veri from '../veri/filo.json';
import type { Sinif } from './kayit';

export type FiloRolu = 'amiral' | 'kaptan' | 'pilot';
export type FiloYetkisi = keyof typeof veri.yetkiler;
export type FiloRengi = keyof typeof veri.renkler;
export type FiloStili = keyof typeof veri.stiller;
export type KatilimTuru = 'acik' | 'basvuru' | 'davet';

export interface FiloOzeti {
  no: number;
  ad: string;
  etiket: string;
  simge: string;
  renk: FiloRengi;
  katilim: KatilimTuru;
  duyuru: string;
  uye: number;
  /** Filo adının renkli stili, amiral seçer. */
  stil?: FiloStili;
}
interface FiloKisisi {
  id: string;
  ad: string;
  seviye: number;
  /** 1-150, sıralamadaki gibi. */
  bolum: number;
  gemi: Sinif;
  rutbe: number;
  /** Oyuncunun kendi adının stili. */
  adStil?: FiloStili;
}
export interface FiloUyesi extends FiloKisisi {
  rol: FiloRolu;
  katildi: number;
  katki: number;
  son: number;
  cevrimici: boolean;
  hasar: number;
  saldiri: number;
  ben?: true;
}
export interface FiloOlayi {
  an: number;
  tur: 'kuruldu' | 'katildi' | 'ayrildi' | 'kabul' | 'ret' | 'davet' | 'at' | 'terfi' | 'dusur' | 'devret' | 'amiralGecti' | 'duyuru' | 'ad' | 'etiket' | 'simge' | 'katilim';
  kim?: string;
  hedef?: string;
  yazi?: string;
  ben?: true;
}
export interface Filo extends FiloOzeti {
  tecrube: number;
  kuruldu: number;
  rol: FiloRolu;
  /** Oyuncunun bu filoda yapabildikleri. Yalnızca düğmeleri göstermek içindir, sunucu her işlemde yeniden denetler. */
  yetkiler: FiloYetkisi[];
  uyeler: FiloUyesi[];
  olaylar: FiloOlayi[];
  /** Bundan sonrası yalnızca amiral ve kaptana gelir. */
  basvurular?: (FiloKisisi & { an: number })[];
  islemler?: FiloOlayi[];
  degisim?: { ad?: number; etiket?: number; simge?: number };
}
export type FiloDurumu = {
  simdi: number;
  /** Oyuncunun kendi adı. */
  ad: string;
  /** DLC simgelerini seçebilir mi? */
  dlc: boolean;
  /** Filo adı stili DLC'si. Filo Simgeleri DLC'si de bunu açar. */
  filoStilDlc: boolean;
  adStilDlc: boolean;
  /** Kendi adının stili. */
  adStil?: FiloStili;
} & (
  | { filo: Filo }
  | { filo: null; bekleme: number; kurabilir: boolean; davetler: FiloOzeti[]; basvurular: number[] }
);
export type FiloAramasi = { filolar: (FiloOzeti & { tecrube: number; basvurdun?: true; davetli?: true })[] };

export interface FiloKurma {
  ad: string;
  etiket: string;
  simge: string;
  renk: FiloRengi;
  katilim: KatilimTuru;
}
/** Ana pencerenin istekleri. `islem` içindekiler olduğu gibi sunucuya gider, orada denetlenir. */
export type FiloIslemi =
  | ({ is: 'kur' } & FiloKurma)
  | { is: 'katil' | 'basvuruGeri' | 'davetRet' | 'bildir'; no: number }
  | { is: 'at' | 'terfi' | 'dusur' | 'devret' | 'kabul' | 'ret'; kim: string }
  | { is: 'davet' | 'ad' | 'dagit'; ad: string }
  | { is: 'etiket'; etiket: string }
  | { is: 'duyuru'; yazi: string }
  | { is: 'simge'; simge: string; renk: FiloRengi }
  | { is: 'katilim'; katilim: KatilimTuru }
  | { is: 'filoStil' | 'adStil'; stil: FiloStili | '' }
  | { is: 'ayril' };
export type FiloIstegi = { tur: 'durum' } | { tur: 'islem'; islem: FiloIslemi } | { tur: 'ara'; q: string; yeriOlan: boolean };
export interface FiloCevabi {
  baglanti: 'var' | 'yok' | 'isimYok';
  /** Sunucu saatiyle şu an. */
  an: number;
  durum: FiloDurumu | null;
  arama?: FiloAramasi['filolar'];
  /** Dil dosyasındaki `filo.hata.*`. */
  hata?: string;
  /** Beklemesi gereken işin açılacağı an. */
  bitis?: number;
}

export const FILO = veri;
/** İşlemin altın bedeli. Altın oyuncunun kaydındadır, sunucu görmez. */
export const filoBedeli = (is: string): number => (is === 'kur' ? veri.kurma.altin : is === 'ad' ? veri.ad.altin : is === 'etiket' ? veri.etiket.altin : 0);
/** Ad, etiket ya da simgenin yeniden değiştirilebileceği an. Hiç değişmemişse 0. */
export const degisimAni = (f: Filo, ne: 'ad' | 'etiket' | 'simge'): number => (f.degisim?.[ne] ? f.degisim[ne] + veri[ne].gun * 86_400_000 : 0);
/** Filonun haftalık puanı: en çok hasar veren 10 üyenin toplamı. */
export const filoHasari = (f: Filo): number => f.uyeler.map((u) => u.hasar).sort((a, b) => b - a).slice(0, veri.siralananUye).reduce((a, b) => a + b, 0);
/** Menüdeki kırmızı sayı: amiral ve kaptana başvurular, filosu olmayana davetler. */
export const filoBildirimi = (d: FiloDurumu | null): number => (!d ? 0 : d.filo ? (d.filo.basvurular?.length ?? 0) : d.davetler.length);

export type UyeSirasi = 'hasar' | 'katki' | 'son';
export function uyeleriSirala(uyeler: readonly FiloUyesi[], sira: UyeSirasi): FiloUyesi[] {
  const deger = (u: FiloUyesi) => (sira === 'son' && u.cevrimici ? Infinity : u[sira]);
  return [...uyeler].sort((a, b) => (deger(b) === deger(a) ? 0 : deger(b) - deger(a)) || a.katildi - b.katildi);
}
/** Üye kartındaki düğmeler, tablodaki yetkilere göre. */
export function uyeIslemleri(f: Filo, u: FiloUyesi): ('terfi' | 'dusur' | 'devret' | 'at')[] {
  if (u.ben) return [];
  const var_ = (y: FiloYetkisi) => f.yetkiler.includes(y);
  return [
    ...(u.rol === 'pilot' && var_('terfi') ? ['terfi' as const] : []),
    ...(u.rol === 'kaptan' && var_('dusur') ? ['dusur' as const] : []),
    ...(u.rol !== 'amiral' && var_('devret') ? ['devret' as const] : []),
    ...((u.rol === 'pilot' && var_('pilotAt')) || (u.rol === 'kaptan' && var_('kaptanAt')) ? ['at' as const] : []),
  ];
}
/** Sıralamadaki `[STAR]`. Sunucudan gelen yazı ekrana girmeden denetlenir. */
export const etiketCoz = (x: unknown): string | undefined => (typeof x === 'string' && /^\p{Lu}{3,4}$/u.test(x) ? x : undefined);
/** Sunucudan gelen ad stili. */
export const stilCoz = (x: unknown): FiloStili | undefined => (typeof x === 'string' && Object.hasOwn(veri.stiller, x) ? x as FiloStili : undefined);
