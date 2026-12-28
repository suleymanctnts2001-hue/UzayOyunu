import type { Anahtar } from '../dil';
import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';
import { bolumBul } from './bolum';
import { materyalEkle, type Materyaller } from './ekonomi';
import { gozleriDuzelt, parcalamaKazanci, rastgeleMateryal, takilabilir, type Esya, type SandikTuru, type Yuva } from './esya';
import type { EsyaKaynagi } from './esyaKaynagi';
import { bosHayatBonusu, type HayatBonusu } from './hayat';
import type { OyunDurumu } from './kayit';
import type { Rastgele } from './rastgele';

export type Sonuc<T = object> = ({ tamam: true } & T) | { tamam: false; hata: Anahtar };
const hata = (anahtar: Anahtar): { tamam: false; hata: Anahtar } => ({ tamam: false, hata: anahtar });

/** Çanta, kuşanılan eşyalar ve sandıklar. */
export class Depo {
  /** Kaynaktan cevap beklenen işlem. Aynı anda tek işlem yürür, böylece hiçbir şey iki kez harcanmaz. */
  islem: Promise<unknown> | null = null;

  /** Hayat ağacından gelen ekler, `Oyun` günceller. */
  hayat: HayatBonusu = bosHayatBonusu();

  constructor(
    private readonly durum: OyunDurumu,
    private readonly kaynak: EsyaKaynagi,
    private readonly rastgele: Rastgele,
    private readonly olay: (o: { tur: 'sandik'; sandik: SandikTuru }) => void,
  ) {}

  /** Çantaya dışarıdan eşya konunca çağrılır. */
  duzelt(): void {
    gozleriDuzelt(this.durum.canta, this.cantaYeri);
  }

  get cantaYeri(): number {
    return veri.cantaYeri + this.hayat.cantaYeri;
  }
  /** Bu sandıktan en fazla kaç tane birikir? */
  sinir(tur: SandikTuru): number {
    return veri.sandiklar[tur].sinir + (tur === 'normal' ? this.hayat.normalStok : this.hayat.bossStok);
  }
  /** Otomatik açma aralığı, saniye. */
  get otomatikAralik(): number {
    return veri.otomatikAcma - this.hayat.otomatikKisalma;
  }

  /** Oynanan süreyi sayar, zamanı gelen otomatik açmayı başlatır. */
  ilerle(dt: number): void {
    const { durum } = this;
    durum.sayac.oynanan += dt;
    if (!durum.otomatikAcma || this.islem) return;
    if (durum.sayac.oynanan - durum.sayac.sonOtomatik < this.otomatikAralik) return;
    const tur = durum.sandiklar.boss.length > 0 ? 'boss' : 'normal'; // Boss sandığı önceliklidir
    if (durum.sandiklar[tur].length === 0 || durum.canta.length >= this.cantaYeri) return;
    durum.sayac.sonOtomatik = durum.sayac.oynanan;
    void this.sandikAc(tur);
  }

  /** Düşman ölünce normal, orta ya da ana boss ölünce boss sandığı için sorulur. */
  sandikDene(tur: SandikTuru): void {
    const { durum } = this;
    const { aralik } = veri.sandiklar[tur];
    const gecen = durum.sayac.oynanan - durum.sayac.sonSandik[tur];
    if (this.islem || durum.sandiklar[tur].length >= this.sinir(tur) || gecen < aralik) return;
    const { sektor } = bolumBul(durum.n);
    void this.yurut(async () => {
      if (!(await this.kaynak.sandikIste(tur, gecen))) return;
      durum.sayac.sonSandik[tur] = durum.sayac.oynanan;
      durum.sandiklar[tur].push(sektor);
      this.olay({ tur: 'sandik', sandik: tur });
    });
  }

  async sandikAc(tur: SandikTuru): Promise<Sonuc<{ esya: Esya; materyal: Materyaller }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const sektor = durum.sandiklar[tur][0];
      if (sektor === undefined) return hata('hata.sandikYok');
      if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaDolu');
      const esya = await this.kaynak.sandikAc(tur, sektor);
      if (!esya) return hata('hata.islemOlmadi');
      durum.sandiklar[tur].shift();
      durum.canta.unshift(esya);
      this.duzelt();
      const materyal = rastgeleMateryal(veri.sandiklar[tur].materyal, sektor, 0.2, this.rastgele);
      materyalEkle(durum.materyal, materyal);
      return { tamam: true, esya, materyal };
    });
  }

  kusan(id: string): Sonuc {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    const i = durum.canta.findIndex((e) => e.id === id);
    const esya = durum.canta[i];
    if (!esya) return hata('hata.esyaYok');
    if (!takilabilir(esya, siniflar[durum.sinif])) return hata('hata.baskaSinif');
    const takili = (durum.kusanilan[durum.sinif] ??= {});
    const eski = takili[esya.yuva];
    // Çıkan eşya, takılanın boşalttığı göze girer.
    if (eski) durum.canta[i] = { ...eski, goz: esya.goz! };
    else durum.canta.splice(i, 1);
    const { goz: _, ...gozsuz } = esya;
    takili[esya.yuva] = gozsuz;
    this.duzelt();
    return { tamam: true };
  }

  /** Eşyayı çantada `goz`e koyar. Göz doluysa ikisi yer değiştirir. */
  tasi(id: string, goz: number): Sonuc {
    const { canta } = this.durum;
    if (this.islem) return hata('hata.bekle');
    const esya = canta.find((e) => e.id === id);
    if (!esya) return hata('hata.esyaYok');
    if (!Number.isInteger(goz) || goz < 0 || goz >= this.cantaYeri) return hata('hata.islemOlmadi');
    const oradaki = canta.find((e) => e.goz === goz);
    if (oradaki) oradaki.goz = esya.goz!;
    esya.goz = goz;
    return { tamam: true };
  }

  /** `goz` boşsa eşya oraya, doluysa ya da verilmediyse ilk boş göze gider. */
  cikar(yuva: Yuva, goz?: number): Sonuc {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    const takili = durum.kusanilan[durum.sinif] ?? {};
    const esya = takili[yuva];
    if (!esya) return hata('hata.esyaYok');
    if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaDolu');
    delete takili[yuva];
    // Yeni gelen sona eklenir ki göz doluysa yerinden olan o olsun.
    durum.canta.push(goz === undefined ? esya : { ...esya, goz });
    this.duzelt();
    return { tamam: true };
  }

  async parcala(id: string): Promise<Sonuc<{ altin: number; materyal: Materyaller }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const esya = durum.canta.find((e) => e.id === id);
      if (!esya) return hata('hata.esyaYok');
      if (!(await this.kaynak.tuket(esya))) return hata('hata.islemOlmadi'); // Önce tüketim, sonra ödül
      durum.canta = durum.canta.filter((e) => e !== esya);
      const kazanc = parcalamaKazanci(esya, this.rastgele, this.hayat);
      durum.altin += kazanc.altin;
      materyalEkle(durum.materyal, kazanc.materyal);
      return { tamam: true, ...kazanc };
    });
  }

  private async sirayla<T>(is: () => Promise<Sonuc<T>>): Promise<Sonuc<T>> {
    if (this.islem) return hata('hata.bekle');
    return this.yurut(is).catch((e: unknown) => {
      console.error('Eşya işlemi başarısız:', e);
      return hata('hata.islemOlmadi');
    });
  }

  private yurut<T>(is: () => Promise<T>): Promise<T> {
    const p = is();
    const bitince = p.catch(() => {}).then(() => {
      this.islem = null;
    });
    this.islem = bitince;
    return p.finally(() => bitince);
  }
}
