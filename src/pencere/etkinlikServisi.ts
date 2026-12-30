import type { Anahtar } from '../dil';
import {
  bekleyenleriAl, filoAltini, oduluYaz, type EtkinlikCevabi, type EtkinlikDurumu, type EtkinlikIstegi, type EtkinlikKarti, type EtkinlikListesi, type HaftaOdulu,
} from '../mantik/dunyaEtkinligi';
import type { Oyun } from '../mantik/oyun';
import { gezegenAsamasi } from '../mantik/yildizYiyen';
import type { DenemeSunucusu } from './denemeSunucusu';
import { oku, saglamYaz } from './kucukKayit';

/** Sunucunun daha bilmediği hasar. Oyun kapanırsa sonraki açılışta gönderilir. */
interface Bekleyen {
  hafta: number;
  no: number;
  hasar: number;
}
interface Dosya {
  bekleyen: Bekleyen | null;
  /** Son saldırıdan önceki sıra. */
  oncekiSira: { hafta: number; sira: number } | null;
}
const sayiMi = (x: unknown): x is number => Number.isInteger(x);
const dosyaCoz = (ham: unknown): Dosya => {
  const { bekleyen: b, oncekiSira: o } = (ham ?? {}) as Partial<Dosya>;
  return {
    bekleyen: b && sayiMi(b.hafta) && sayiMi(b.no) && sayiMi(b.hasar) ? b : null,
    oncekiSira: o && sayiMi(o.hafta) && sayiMi(o.sira) ? o : null,
  };
};
const YENILEME = 60_000;
const GONDERME = 5000;
const HATA: Record<number, Anahtar> = { 0: 'etkinlik.baglantiYok', 404: 'isim.baslik', 423: 'etkinlik.molada', 429: 'etkinlik.hakYok' };

/** Dünya Bossu'nun oyundaki ucu: hakları ve sıralamayı sunucudan alır, saldırının hasarını yollar, ödülleri verir. */
export class EtkinlikServisi {
  private readonly dosya: Dosya;
  private durum: EtkinlikDurumu | null = null;
  /** `durum` geldiğindeki süreölçer. Bilgisayar saati kullanılmaz. */
  private alindi = 0;
  private liste: { veri: EtkinlikListesi; an: number } | null = null;
  private saldirida = false;
  private readonly sayaclar: NodeJS.Timeout[];
  /** Şeritte gösterilen kart değişince. */
  kartDegisince: (kart: EtkinlikKarti | null) => void = () => {};
  kart: EtkinlikKarti | null = null;

  constructor(
    private readonly oyun: Oyun,
    private readonly sunucu: DenemeSunucusu,
    private readonly yol: string,
    /** Kaydı diske yazar, yazılamazsa false. */
    private readonly kaydet: () => boolean,
  ) {
    this.dosya = oku(yol, dosyaCoz);
    oyun.dunyaBitti = (savas) => {
      if (this.saldirida) void this.bitir(savas.titan!.hasar, savas.titan!.kesim);
    };
    oyun.menuKaynagi.dunya = () => {
      const e = this.durum;
      if (!e) return { durum: this.sunucu.hazir() ? 'baglantiYok' : 'isimYok' };
      return e.acik ? { durum: 'acik', hak: e.hak, enCok: e.enCok, kalan: e.bitis - this.an } : { durum: 'kapali', kalan: e.acilis - this.an };
    };
    this.sayaclar = [setInterval(() => void this.yenile(), YENILEME), setInterval(() => void this.ilerlemeyiYolla(), GONDERME)];
    void this.yenile();
  }

  private get an(): number {
    return this.durum ? this.durum.simdi + performance.now() - this.alindi : Date.now();
  }
  private al(cevap: EtkinlikDurumu | number): cevap is EtkinlikDurumu {
    if (typeof cevap === 'number') {
      if (cevap === 0 || cevap === 404) this.durum = null; // Başka ret, bilinenleri değiştirmez
    } else {
      this.durum = cevap;
      this.alindi = performance.now();
      if (cevap.rozet) this.oyun.durum.etkinlik.rozet = true;
      this.odulSor();
    }
    Object.assign(this.oyun.dunyaBilgisi, { hak: this.durum?.hak ?? 0, iz: this.durum?.unvan ?? 0 });
    return typeof cevap !== 'number';
  }

  /** Önce sunucuya ulaşmamış hasar gider, sonra durum sorulur. */
  private async yenile(): Promise<void> {
    if (!this.sunucu.hazir()) return void (this.durum = null);
    if (!this.saldirida && this.dosya.bekleyen && !(await this.hasarYolla())) return;
    if (!this.saldirida) this.al(await this.sunucu.etkinlik<EtkinlikDurumu>('durum'));
  }

  private async hasarYolla(): Promise<boolean> {
    const b = this.dosya.bekleyen;
    if (!b) return true;
    const cevap = await this.sunucu.etkinlik<EtkinlikDurumu>('hasar', b);
    const oldu = this.al(cevap);
    if (!this.saldirida && cevap !== 0 && cevap !== 500 && this.dosya.bekleyen?.no === b.no) this.dosyaYaz({ bekleyen: null }); // Ret kesindir, yinelenmez
    return oldu;
  }
  private dosyaYaz(yeni: Partial<Dosya>): void {
    Object.assign(this.dosya, yeni);
    saglamYaz(this.yol, this.dosya);
  }
  private hasariTazele(): void {
    const titan = this.oyun.dunya?.savas.titan;
    if (this.saldirida && titan && this.dosya.bekleyen) this.dosyaYaz({ bekleyen: { ...this.dosya.bekleyen, hasar: Math.floor(titan.hasar) } });
  }
  private async ilerlemeyiYolla(): Promise<void> {
    if (!this.saldirida || !this.oyun.dunya) return;
    this.hasariTazele();
    await this.hasarYolla();
  }

  private basliyor = false;
  private async saldir(): Promise<Anahtar | null> {
    if (this.saldirida || this.oyun.dunya || this.oyun.kapi || this.basliyor) return 'hata.bekle';
    this.basliyor = true;
    try {
      if (this.dosya.bekleyen && !(await this.hasarYolla()) && this.dosya.bekleyen) return 'etkinlik.baglantiYok';
      const cevap = await this.sunucu.etkinlik<EtkinlikDurumu & { no: number }>('basla', { sinif: this.oyun.durum.sinif });
      if (!this.al(cevap)) return HATA[cevap as number] ?? 'hata.islemOlmadi';
      const { hafta, no, sira, can, toplam } = cevap as EtkinlikDurumu & { no: number };
      this.saldirida = true;
      this.karti(null);
      this.dosyaYaz({ bekleyen: { hafta, no, hasar: 0 }, oncekiSira: sira === null ? null : { hafta, sira } });
      this.oyun.dunyaBaslat({ can, kalan: can - (toplam % can) }, gezegenAsamasi(this.an));
      return null;
    } finally {
      this.basliyor = false;
    }
  }
  private async bitir(hasar: number, kesildi: number): Promise<void> {
    this.saldirida = false;
    if (this.dosya.bekleyen) this.dosyaYaz({ bekleyen: { ...this.dosya.bekleyen, hasar: Math.floor(hasar) } });
    const oldu = await this.hasarYolla();
    this.liste = null; // Kendi hasarı hemen görünsün
    if (this.saldirida) return;
    this.karti({ tur: 'sonuc', sonuc: { hasar: Math.floor(hasar), sira: oldu ? this.durum!.sira : null, hak: this.durum?.hak ?? null, kesildi } });
  }

  private karti(kart: EtkinlikKarti | null): void {
    this.kart = kart;
    this.kartDegisince(kart);
  }
  /** Alınmamış ödül varsa kartını çıkarır. Kayda geçmiş ama sunucuya bildirilememiş olanı bildirir. */
  private odulSor(): void {
    const yeni: HaftaOdulu[] = [];
    for (const o of this.durum!.oduller) {
      if (this.oyun.durum.etkinlik.alinan.includes(o.hafta)) {
        if (this.kaydet()) void this.sunucu.etkinlik('odul', { hafta: o.hafta });
      } else yeni.push(o);
    }
    for (const o of yeni) o.altin = o.filoSira ? filoAltini(this.oyun.durum, o.filoSira) : 0;
    this.durum!.oduller = yeni;
    const [odul] = yeni;
    if (!odul || this.kart || this.saldirida || this.oyun.dunya || this.oyun.kapi) return;
    const { sandiklar, etkinlik } = this.oyun.durum;
    const sigmaz = (['normal', 'boss'] as const).some((tur) => odul[tur] > 0 && sandiklar[tur].length + etkinlik.bekleyen[tur] + odul[tur] > this.oyun.depo.sinir(tur));
    this.karti({ tur: 'odul', odul, sigmaz });
  }
  /** Şeritteki kartın düğmesi. */
  async kartiKapat(al: boolean): Promise<void> {
    if (al) this.odulAl();
    this.karti(null);
    if (al || this.durum?.oduller.length) await this.yenile();
  }
  /** Önce kayda yazılır, sonra sunucuya söylenir: arada oyun kapanırsa ödül ne kaybolur ne de iki kez verilir. */
  private odulAl(): Anahtar | null {
    const { durum, depo } = this.oyun;
    if (depo.islem) return 'hata.bekle';
    const [odul] = this.durum?.oduller ?? [];
    const yazildi = odul !== undefined && oduluYaz(durum, odul);
    const { normal, boss } = bekleyenleriAl(durum, (tur) => depo.sinir(tur));
    depo.duzelt();
    if (this.kaydet() && yazildi) void this.sunucu.etkinlik('odul', { hafta: odul.hafta });
    if (this.durum) this.durum.oduller = this.durum.oduller.slice(1);
    const kaldi = durum.etkinlik.bekleyen.normal + durum.etkinlik.bekleyen.boss > 0;
    return normal + boss === 0 && !yazildi && kaldi ? 'etkinlik.yerYok' : null;
  }

  async getir(istek: EtkinlikIstegi): Promise<EtkinlikCevabi> {
    let hata: Anahtar | null = null;
    if (istek === 'saldir') hata = await this.saldir();
    else if (istek === 'odulAl') {
      hata = this.odulAl();
      if (this.kart?.tur === 'odul') this.karti(null);
    } else if (!this.saldirida && performance.now() - this.alindi > 5000) await this.yenile();
    if (this.durum && (!this.liste || performance.now() - this.liste.an > YENILEME)) {
      const veri = await this.sunucu.etkinlikListesi();
      if (veri) this.liste = { veri, an: performance.now() };
    }
    const { durum, dosya: { oncekiSira: o } } = this;
    return {
      baglanti: !this.sunucu.hazir() ? 'isimYok' : durum ? 'var' : 'yok',
      an: this.an, durum, liste: durum ? (this.liste?.veri ?? null) : null,
      yukselis: o && durum?.sira && o.hafta === durum.hafta ? o.sira - durum.sira : 0,
      saldirida: this.saldirida || this.oyun.dunya !== null, bekleyen: this.oyun.durum.etkinlik.bekleyen, ...(hata && { hata }),
    };
  }

  /** Çıkarken: hasar diske yazılır, yetişirse sunucuya da gider. */
  kapat(): void {
    this.sayaclar.forEach(clearInterval);
    if (!this.saldirida) return;
    this.hasariTazele();
    void this.hasarYolla();
  }
}
