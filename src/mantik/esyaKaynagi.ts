import veri from '../veri/esyalar.json';
import { esyaUret, type Esya, type SandikTuru, type SinifSilahi } from './esya';
import type { Rastgele } from './rastgele';

/**
 * Sandıkların ne zaman düştüğüne ve içinden ne çıktığına bu arayüz karar verir.
 * Oyunun kalanı yerel mi Steam mi olduğunu bilmez. İşlemler ağ üzerinden sürebileceği için hepsi beklenir.
 */
export interface EsyaKaynagi {
  /** Sandık düşme zamanı geldi mi? `gecen`: aynı türden son sandıktan beri oynanan saniye. */
  sandikIste(tur: SandikTuru, gecen: number): Promise<boolean>;
  /** Sandığı tüketir ve içindeki eşyayı verir. Olmazsa null, o zaman sandık harcanmaz. `silahlar`: silahı çıkabilen sınıflar. */
  sandikAc(tur: SandikTuru, seviye: number, silahlar?: readonly SinifSilahi[]): Promise<Esya | null>;
  /** Parçalama gibi eşyayı yok eden işlemler. Ödül ancak bu `true` dönünce verilir. */
  tuket(esya: Esya): Promise<boolean>;
  /** Birleştirme: eşyaların hepsini birden tüketir, olmazsa hiçbirini. Steam'de tek takas tarifidir. */
  tuketHepsi(esyalar: readonly Esya[]): Promise<boolean>;
  /** Resette açılmamış sandığı yok eder. */
  sandikTuket(tur: SandikTuru): Promise<boolean>;
}

/** Geliştirme sırasında Steam yerine geçer. */
export class YerelKaynak implements EsyaKaynagi {
  constructor(
    private readonly rastgele: Rastgele,
    private readonly kimlikUret: () => string,
  ) {}

  async sandikIste(tur: SandikTuru, gecen: number): Promise<boolean> {
    return gecen >= veri.sandiklar[tur].aralik;
  }
  async sandikAc(tur: SandikTuru, seviye: number, silahlar?: readonly SinifSilahi[]): Promise<Esya | null> {
    return esyaUret(this.kimlikUret(), tur, seviye, this.rastgele, silahlar);
  }
  async tuket(): Promise<boolean> {
    return true;
  }
  async tuketHepsi(): Promise<boolean> {
    return true;
  }
  async sandikTuket(): Promise<boolean> {
    return true;
  }
}
