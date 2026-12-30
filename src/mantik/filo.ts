import veri from '../veri/filo.json';
import type { Sinif } from './kayit';

export type FiloRolu = 'amiral' | 'kaptan' | 'pilot';
export type FiloYetkisi = keyof typeof veri.yetkiler;
export type FiloRengi = keyof typeof veri.renkler;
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
}
interface FiloKisisi {
  id: string;
  ad: string;
  seviye: number;
  /** 1-150, sıralamadaki gibi. */
  bolum: number;
  gemi: Sinif;
  rutbe: number;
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
export type FiloDurumu = { simdi: number } & (
  | { filo: Filo }
  | { filo: null; bekleme: number; kurabilir: boolean; davetler: FiloOzeti[]; basvurular: number[] }
);
export type FiloAramasi = { filolar: (FiloOzeti & { tecrube: number; basvurdun?: true; davetli?: true })[] };
