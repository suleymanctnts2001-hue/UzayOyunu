import type veri from '../src/veri/filo.json';
import type { Hafta } from './etkinlik.mjs';
import type { FiloAramasi, FiloDurumu, FiloOzeti, FiloSirasi } from '../src/mantik/filo';

type Istek = { id: string; [alan: string]: unknown };
export type Ret = { kod: number; hata: string; bitis?: number };
interface Ortam {
  degisti(): void;
  kendisi(b: Istek): { son?: number } | number;
  oyuncu(id: string): { ad: string; son?: number; adStil?: string; bot?: boolean; engelli?: boolean } | null;
  oyuncuBul(ad: string): string | null;
  bolum(id: string): number;
  seviye(id: string): number;
  gorunus(id: string): { gemi: string; rutbe: number };
  filoSiralari(): Map<number, FiloSirasi>;
  /** Geçen haftanın ilk üçüyse 1-3. */
  cercevesi(no: number): number | undefined;
  hafta(): Hafta;
  haftalik(id: string, no: number): { hasar: number; saldiri: number };
  dlc(b: Istek, ad: 'filoSimge' | 'filoStil' | 'adStil' | 'filoBuyut'): boolean;
}
export function filoKur(ayar: typeof veri, depo: { filo?: unknown }, ortam: Ortam, simdi?: () => number): {
  durum(b: Istek): FiloDurumu | number;
  islem(b: Istek): FiloDurumu | Ret | number;
  ara(b: Istek): FiloAramasi | number;
  etiketi(id: string): { etiket?: string; stil?: string; adStil?: string };
  filosu(id: string): number | null;
  uyeleri(id: string): string[] | null;
  filoOzeti(no: number): FiloOzeti | null;
  /** Yıldız Yiyen'e saldırı başladı, hasarı arttı. */
  saldirdi(id: string): void;
  hasarVerdi(id: string, kimlik: string, hasar: number): void;
  oyuncuSil(id: string): void;
  bildirilenler(): { no: number; ad: string; etiket: string; duyuru: string; sayi: number }[];
  duyuruSil(no: number): void;
  guncelle(): void;
};
