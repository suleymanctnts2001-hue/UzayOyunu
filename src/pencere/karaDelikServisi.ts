import type { Anahtar } from '../dil';
import { kapiDakikaligi, kapiGucu, kapiSonucu, type KapiCevabi, type KapiDurumu, type KapiGucu, type KapiIstegi, type KapiSonucu } from '../mantik/karaDelik';
import type { Oyun } from '../mantik/oyun';
import { oku, saglamYaz } from './kucukKayit';

/** İstek, cevap ya da ret kodu döner. Sunucuya ulaşılamazsa 0. */
export interface KapiKaynagi {
  hazir(): boolean;
  istek(yol: 'durum' | 'basla' | 'dalga', icerik: object): Promise<KapiDurumu | number>;
}
/** Sonucu sunucuya ulaşmamış giriş. Oyun kapanırsa sonraki açılışta tamamlanır. */
interface Giris {
  hafta: number;
  no: number;
  guc: KapiGucu;
  /** Giriş başında sabitlenir. */
  dakikalik: number;
  dalga: number;
}
interface Dosya {
  giris: Giris | null;
  sonuc: KapiSonucu | null;
  kazanc: { hafta: number; altin: number };
}
const sayiMi = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
function dosyaCoz(ham: unknown): Dosya {
  const { giris: g, sonuc: s, kazanc: k } = (ham ?? {}) as Partial<Dosya>;
  return {
    giris: g && [g.hafta, g.no, g.dakikalik, g.dalga].every(sayiMi) && kapiGucu(g.guc) ? g : null,
    sonuc: s && [s.dalga, s.eski, s.dalgaAltini, s.rekorAltini, s.toplam].every(sayiMi) && Array.isArray(s.rekorlar) ? s : null,
    kazanc: k && sayiMi(k.hafta) && sayiMi(k.altin) ? k : { hafta: 0, altin: 0 },
  };
}
const YENILEME = 60_000;
const TAZELEME = 1000;
const HATA: Record<number, Anahtar> = { 0: 'etkinlik.baglantiYok', 404: 'isim.baslik', 423: 'kapi.kapali', 429: 'kapi.hakYok' };

/** Kara Delik Geçidi'nin oyundaki ucu: hakları sunucudan alır, geçilen dalgayı yollar, sonucu hazırlar. */
export class KaraDelikServisi {
  private dosya: Dosya;
  private durum: KapiDurumu | null = null;
  /** `durum` geldiğindeki süreölçer. */
  private alindi = 0;
  /** Bilinen son kapanış, süreölçere göre: bağlantı kopunca düğme kaybolmaz. */
  private kapanis = -Infinity;
  private suruyor = false;
  private basliyor = false;
  private acikti = false;
  private readonly sayaclar: NodeJS.Timeout[];
  /** Menü düğmesi görünür ya da gizlenir. */
  acilinca: () => void = () => {};
  /** Giriş bitti, sonuç ekranı açılabilir. */
  sonucGelince: () => void = () => {};

  constructor(private readonly oyun: Oyun, private kaynak: KapiKaynagi | null, private readonly yol: string | null) {
    this.dosya = yol ? oku(yol, dosyaCoz) : dosyaCoz(null);
    oyun.kapiBitti = (savas) => void this.bitir(savas.kapi!.sonGecilen);
    this.sayaclar = [setInterval(() => void this.yenile(), YENILEME), setInterval(() => this.tazele(), TAZELEME)];
    void this.yenile();
  }

  /** Etkinlik sürüyor, menüde düğmesi var. */
  get acik(): boolean {
    return performance.now() < this.kapanis;
  }
  get bekleyenSonuc(): boolean {
    return this.dosya.sonuc !== null;
  }
  // #yonetici
  /** Denemede örnek hafta sonuna geçer, kayıt dosyasına dokunulmaz. */
  kaynakDegistir(kaynak: KapiKaynagi | null): void {
    Object.assign(this, { kaynak, yol: null, dosya: dosyaCoz(null), durum: null, kapanis: -Infinity });
    void this.yenile();
  }
  // #son

  private al(cevap: KapiDurumu | number): cevap is KapiDurumu {
    if (typeof cevap === 'number') {
      if (cevap === 0 || cevap === 404) this.durum = null; // Başka ret, bilinenleri değiştirmez
    } else {
      this.durum = cevap;
      this.alindi = performance.now();
      this.kapanis = cevap.acik ? this.alindi + cevap.bitis - cevap.simdi : -Infinity;
    }
    this.bildir();
    return typeof cevap !== 'number';
  }
  private bildir(): void {
    this.oyun.kapiBilgisi.hak = this.acik ? (this.durum?.hak ?? 0) : 0;
    if (this.acik === this.acikti) return;
    this.acikti = this.acik;
    this.acilinca();
  }
  private dosyaYaz(yeni: Partial<Dosya>): void {
    Object.assign(this.dosya, yeni);
    if (this.yol) saglamYaz(this.yol, this.dosya);
  }

  private async yenile(): Promise<void> {
    if (!this.kaynak?.hazir()) {
      this.durum = null;
      return this.bildir();
    }
    if (this.suruyor || this.basliyor) return;
    if (this.dosya.giris) return this.sonuclandir(); // Oyun giriş ortasında kapanmış
    this.al(await this.kaynak.istek('durum', {}));
  }
  /** Geçilen dalga her an diskte durur. */
  private tazele(): void {
    this.bildir();
    const kapi = this.oyun.kapi?.savas.kapi;
    const { giris } = this.dosya;
    if (!this.suruyor || !kapi || !giris) return;
    const dalga = kapi.sonGecilen;
    if (dalga === giris.dalga) return;
    this.dosyaYaz({ giris: { ...giris, dalga } });
    void this.dalgaYolla();
  }
  private async dalgaYolla(): Promise<KapiDurumu | number> {
    const { hafta, no, dalga } = this.dosya.giris!;
    return (await this.kaynak?.istek('dalga', { hafta, no, dalga })) ?? 0;
  }

  private async basla(guc: unknown): Promise<Anahtar | null> {
    const { oyun, kaynak } = this;
    if (!kaynak || !kapiGucu(guc)) return 'hata.islemOlmadi';
    if (this.basliyor || this.suruyor || oyun.kapi || oyun.dunya || this.dosya.giris || this.dosya.sonuc) return 'hata.bekle';
    this.basliyor = true;
    try {
      const cevap = await kaynak.istek('basla', { guc });
      if (!this.al(cevap)) return HATA[cevap as number] ?? 'hata.islemOlmadi';
      this.dosyaYaz({ giris: { hafta: cevap.hafta, no: cevap.giris!.no, guc, dakikalik: kapiDakikaligi(oyun.durum), dalga: 0 } });
      this.suruyor = true;
      oyun.kapiBaslat(cevap.baslangic, { guc, kural: cevap.kural });
      return null;
    } finally {
      this.basliyor = false;
    }
  }
  private async bitir(dalga: number): Promise<void> {
    if (!this.suruyor) return;
    this.suruyor = false;
    this.dosyaYaz({ giris: { ...this.dosya.giris!, dalga } });
    await this.sonuclandir();
  }
  /** Son dalga sunucuya gidince sonuç hazırlanır. Ulaşılamazsa bir sonraki yenilemede yeniden denenir. */
  private async sonuclandir(): Promise<void> {
    const g = this.dosya.giris!;
    const cevap = await this.dalgaYolla();
    if (this.dosya.giris !== g) return;
    if (!this.al(cevap)) {
      if (cevap !== 0 && cevap !== 500) this.dosyaYaz({ giris: null }); // Ret kesindir, yinelenmez
      return;
    }
    const sonuc = kapiSonucu(cevap.giris!, g.dakikalik, g.guc);
    const { kazanc } = this.dosya;
    this.dosyaYaz({ giris: null, sonuc, kazanc: { hafta: g.hafta, altin: (kazanc.hafta === g.hafta ? kazanc.altin : 0) + sonuc.toplam } });
    this.sonucGelince();
  }

  async getir(istek: KapiIstegi): Promise<KapiCevabi> {
    let hata: Anahtar | null = null;
    if (istek?.is === 'basla') hata = await this.basla(istek.guc);
    else if (istek?.is === 'al') this.dosyaYaz({ sonuc: null });
    else if (performance.now() - this.alindi > 5000) await this.yenile();
    const { durum, dosya: { sonuc, kazanc } } = this;
    return {
      baglanti: this.kaynak && !this.kaynak.hazir() ? 'isimYok' : durum ? 'var' : 'yok',
      an: durum ? durum.simdi + performance.now() - this.alindi : 0, durum, dakikalik: kapiDakikaligi(this.oyun.durum),
      kazanc: durum && kazanc.hafta === durum.hafta ? kazanc.altin : 0, suruyor: this.suruyor || this.oyun.kapi !== null, sonuc, ...(hata && { hata }),
    };
  }

  /** Çıkarken: geçilen dalga diske yazılır. */
  kapat(): void {
    this.sayaclar.forEach(clearInterval);
    this.tazele();
  }
}
