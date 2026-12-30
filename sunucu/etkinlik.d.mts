import type veri from '../src/veri/yildizYiyen.json';
import type { EtkinlikDurumu, EtkinlikListesi } from '../src/mantik/dunyaEtkinligi';

type Istek = { id: string; anahtar?: string; sinif?: unknown; no?: unknown; hasar?: unknown; hafta?: unknown };
export interface Hafta {
  no: number;
  bas: number;
  bitis: number;
  sonraki: number;
  acik: boolean;
}
interface Ortam {
  siniflar: string[];
  degisti(): void;
  oyuncu(id: string): { ad: string; bot?: boolean; yonetici?: boolean; engelli?: boolean } | null;
  kendisi(b: Istek): object | number;
  seviye(id: string): number;
  reset(id: string): number;
  etiketi?(id: string): { etiket?: string };
  /** Filo görevi ve olayları için. `kimlik` saldırıya özeldir, hasarı arttıkça yinelenir. */
  saldirdi?(id: string): void;
  hasarVerdi?(id: string, kimlik: string, hasar: number): void;
}
export function etkinlikKur(ayar: typeof veri, depo: { etkinlik?: unknown }, ortam: Ortam, simdi?: () => number): {
  durum(b: Istek): EtkinlikDurumu | number;
  basla(b: Istek): (EtkinlikDurumu & { no: number }) | number;
  hasar(b: Istek): EtkinlikDurumu | number;
  odul(b: Istek): number;
  liste(id: string | null): EtkinlikListesi;
  suslu(id: string): { unvan?: number; rozet?: true };
  haftalik(id: string): { hasar: number; saldiri: number };
  hafta(): Hafta;
  sil(id: string): void;
  guncelle(): number;
};
