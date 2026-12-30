import type veri from '../src/veri/karaDelik.json';
import type { KapiDurumu } from '../src/mantik/karaDelik';
import type { Sinif } from '../src/mantik/kayit';

type Istek = { id: string; anahtar?: string; guc?: unknown; istek?: unknown; hafta?: unknown; no?: unknown; dalga?: unknown };
interface Ortam {
  degisti(): void;
  kendisi(b: Istek): object | number;
  reset(id: string): number;
  dlc(b: Istek, ad: 'girisHakki'): boolean;
  /** Oyuncunun filosundakiler, kendisi de içinde. Filosu yoksa null. */
  filoDaslari?(id: string): { id: string; ad: string; sinif: Sinif }[] | null;
}
export function karaDelikKur(ayar: typeof veri, depo: { karaDelik?: unknown }, ortam: Ortam, simdi?: () => number): {
  durum(b: Istek): KapiDurumu | number;
  basla(b: Istek): KapiDurumu | number;
  dalga(b: Istek): KapiDurumu | number;
  sil(id: string): void;
};
