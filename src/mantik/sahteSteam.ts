/**
 * AppID gelene kadar Steam'in yerine geçer, yalnız geliştirici sürümünde. Steamworks'e yüklenecek tanımları okur ve
 * kuralları onlardan uygular: takas tarifleri, haftalık sayaç, oyun süresi ve DLC belgesi.
 */
import { cevirici } from '../dil';
import veri from '../veri/steamEsya.json';
import type { SteamBaglantisi, SteamKalemi } from './steamCekme';
import { steamCesitleri, steamNo, steamTanimlari } from './steamTanim';

interface Tanim { tags?: string;
  itemdefid: number; type: string; marketable: boolean; bundle?: string; exchange?: string; promo?: string;
  drop_interval?: number; drop_window?: number; drop_max_per_window?: number;
}
export const SAHTE_ISLEMLER = ['kes', 'reddet', 'kopar', 'sat', 'pazardan', 'hafta', 'sure'] as const;
export type SahteIslem = (typeof SAHTE_ISLEMLER)[number];

export interface SahteDurum {
  kalemler: SteamKalemi[];
  sayac: number;
  /** Üretecin verdiği haklar: ne zaman ve oyun süresinin kaçıncı dakikasında. */
  dusen: Record<number, { an: number; dakika: number }[]>;
  verilen: number[];
  ileri: number; // Saat kaç ms ileri alındı
  ekDakika: number;
}
export const sahteDurumCoz = (ham: unknown): SahteDurum =>
  ({ kalemler: [], sayac: 0, dusen: {}, verilen: [], ileri: 0, ekDakika: 0, ...(ham as object | null) });

export class SahteSteam implements SteamBaglantisi {
  readonly onbellek = 0;
  readonly sahte = true;
  kesik = false;
  eksik = false;
  /** Sıradaki işlem: `ret` kesin ret, `once` olmadan koptu, `sonra` olduktan sonra koptu. */
  aksilik: 'ret' | 'once' | 'sonra' | null = null;
  private readonly tanimlar: Map<number, Tanim>;

  constructor(
    readonly d: SahteDurum,
    private readonly dakika: () => number,
    private readonly dlcVar: () => boolean,
    private readonly yaz: () => void = () => {},
    private readonly saat: () => number = Date.now,
  ) {
    this.tanimlar = new Map((steamTanimlari(1, 2, cevirici('tr'), cevirici('en')).items as Tanim[]).map((t) => [t.itemdefid, t]));
  }

  simdi = () => this.saat() + this.d.ileri;
  bagli = () => !this.kesik;

  private async cevap<T>(ret: T, is: () => T): Promise<T> {
    if (this.kesik) throw new Error('bağlantı yok');
    const { aksilik } = this;
    this.aksilik = null;
    if (aksilik === 'ret') return ret;
    if (aksilik === 'once') throw new Error('koptu');
    const sonuc = is();
    this.yaz();
    if (aksilik === 'sonra') throw new Error('koptu');
    return sonuc;
  }
  private ekle(tanim: number): SteamKalemi[] {
    const t = this.tanimlar.get(tanim)!;
    if (t.bundle) return t.bundle.split(';').flatMap((x) => this.ekle(Number(x.split('x')[0])));
    const kalem = { no: `sahte-${++this.d.sayac}`, tanim };
    this.d.kalemler.push(kalem);
    return [kalem];
  }

  envanter = async () => {
    if (this.kesik) throw new Error('bağlantı yok');
    return this.eksik ? null : this.d.kalemler.map((x) => ({ ...x }));
  };
  hakIste = (uretec: number) => this.cevap<SteamKalemi | null>(null, () => {
    const t = this.tanimlar.get(uretec)!;
    const dakika = this.dakika() + this.d.ekDakika;
    const eski = (this.d.dusen[uretec] ??= []);
    const son = eski.at(-1);
    const pencerede = eski.filter((x) => this.simdi() - x.an < t.drop_window! * 60_000).length;
    if (dakika - (son?.dakika ?? 0) < t.drop_interval! || pencerede >= t.drop_max_per_window!) return null;
    eski.push({ an: this.simdi(), dakika });
    return this.ekle(uretec)[0]!;
  });
  belgeIste = (tanim: number) => this.cevap<SteamKalemi | null>(null, () => {
    const [tur, deger] = this.tanimlar.get(tanim)!.promo!.split(':') as [string, string];
    const uygun = tur === 'owns' ? this.dlcVar() : this.dakika() + this.d.ekDakika >= Number(deger.split('/')[1]);
    if (!uygun || this.d.verilen.includes(tanim)) return null; // Steam belgeyi bir kez verir
    this.d.verilen.push(tanim);
    return this.ekle(tanim)[0]!;
  });
  takas = (hedef: number, malzeme: readonly string[]) => this.cevap<SteamKalemi[] | null>(null, () => {
    const tanimlar = malzeme.map((no) => this.d.kalemler.find((x) => x.no === no)?.tanim);
    const verilen = tanimlar.join();
    const sirali = [...tanimlar].sort().join();
    const etiketli = (etiket: string) => malzeme.length === 1 && !!this.tanimlar.get(Number(verilen))?.tags?.split(';').includes(etiket);
    const olur = this.tanimlar.get(hedef)?.exchange?.split(';').some((x) => (x.includes(':') ? etiketli(x) : x.split(',').map(Number).sort().join() === sirali));
    if (!olur) return null;
    this.d.kalemler = this.d.kalemler.filter((x) => !malzeme.includes(x.no));
    return this.ekle(hedef);
  });
  tuket = (no: string) => this.cevap(false, () => {
    const adet = this.d.kalemler.length;
    this.d.kalemler = this.d.kalemler.filter((x) => x.no !== no);
    return this.d.kalemler.length < adet;
  });

  /** Admin panelindeki deneme düğmeleri. */
  dene(is: SahteIslem): boolean {
    const satilir = this.d.kalemler.filter((x) => this.tanimlar.get(x.tanim)?.marketable);
    switch (is) {
      case 'kes': this.kesik = !this.kesik; break;
      case 'reddet': this.aksilik = 'ret'; break;
      case 'kopar': this.aksilik = 'sonra'; break;
      case 'sat':
        if (satilir.length === 0) return false;
        this.d.kalemler = this.d.kalemler.filter((x) => x !== satilir[0]);
        break;
      case 'pazardan': {
        const hepsi = steamCesitleri().filter((c) => c.seviye <= 30);
        this.ekle(steamNo(hepsi[Math.floor(Math.random() * hepsi.length)]!)!);
        break;
      }
      case 'hafta': this.d.ileri += veri.cekme.gun * 24 * 3600_000; break;
      case 'sure': this.d.ekDakika += 120 * 60; break;
      default: return false;
    }
    this.yaz();
    return true;
  }
}
