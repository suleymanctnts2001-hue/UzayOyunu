import type { Oyun } from '../mantik/oyun';
// #gelistirici
import { OrnekSiralama } from '../mantik/ornekSiralama';
// #son
// #yonetici
import { yetkiVer } from '../mantik/admin';
// #son
import {
  istekCoz, kuyrukCoz, Siralama, SkorKuyrugu, skorlar, supheler, type IsimSonucu, type KuyrukKaydi, type SiralamaCevabi, type SiralamaKaynagi, type SkorYazici,
} from '../mantik/siralama';
import { SEZON } from '../mantik/kayit';
import siralamaVerisi from '../veri/siralama.json';
import steamAyari from '../veri/steam.json';
import { denemeAdresi, DenemeSunucusu } from './denemeSunucusu';
import { oku, yaz } from './kucukKayit';
import { SteamBaglantisi } from './steam';

interface Dosya {
  sezon: number;
  /** Skorların gönderildiği Steam hesabı. */
  hesap: string;
  kuyruk: KuyrukKaydi;
  /** Listelerde en son görülen sıralar. */
  siralar: Record<string, number>;
}
const dosyaCoz = (ham: unknown): Dosya => {
  const okunan = (ham ?? {}) as Partial<Dosya>;
  const h = okunan.sezon === SEZON ? okunan : { hesap: okunan.hesap }; // Yeni sezonda eski gönderilenler sayılmaz
  return {
    sezon: SEZON,
    hesap: typeof h.hesap === 'string' ? h.hesap : '', kuyruk: kuyrukCoz(h.kuyruk),
    siralar: Object.fromEntries(Object.entries(h.siralar ?? {}).filter(([, x]) => Number.isInteger(x))),
  };
};
const ARALIK = 30_000;

/** Sıralama penceresinin sorularını yanıtlar, skorları arka planda gönderir. */
export class SiralamaServisi {
  private readonly dosya: Dosya;
  private readonly kaynak: SiralamaKaynagi & SkorYazici;
  private readonly steam: SteamBaglantisi;
  private readonly kuyruk: SkorKuyrugu;
  private readonly siralama: Siralama;
  /** Yalnızca arkadaş denemesinde. */
  private readonly deneme: DenemeSunucusu | null;
  private readonly sayac: NodeJS.Timeout;

  constructor(private readonly oyun: Oyun, private readonly yol: string, sdk: string) {
    this.steam = new SteamBaglantisi(steamAyari.appId, sdk);
    let kaynak: SiralamaKaynagi & SkorYazici = this.steam;
    // #gelistirici
    // Geliştirici sürümü gerçek listelere hiç bağlanmaz, skor da gönderemez.
    kaynak = new OrnekSiralama(() => skorlar(oyun.durum));
    this.yol = `${yol}.ornek`;
    // #son
    // Arkadaş denemesinde Steam yerine kendi sunucumuz
    const adres = denemeAdresi();
    this.deneme = adres === null ? null : new DenemeSunucusu(adres, `${yol}.kimlik`);
    if (this.deneme) {
      kaynak = this.deneme;
      this.yol = `${yol}.deneme`;
    }
    this.kaynak = kaynak;
    this.dosya = oku(this.yol, dosyaCoz);
    this.kuyruk = new SkorKuyrugu(kaynak, this.dosya.kuyruk, Date.now, () => this.kaydet(), this.deneme ? siralamaVerisi.deneme : undefined);
    this.siralama = new Siralama(() => this.kaynak, Date.now, this.dosya.siralar);
    if (kaynak === this.steam) this.steam.basla();
    this.sayac = setInterval(() => this.gonder(), ARALIK);
    // #yonetici
    void this.yetkiSor();
    // #son
  }

  private gonder(): void {
    this.skorlariTopla();
    if (this.kaynak.hazir()) {
      const hesap = this.kaynak.benimId();
      if (hesap && hesap !== this.dosya.hesap) {
        // Başka Steam hesabı: önce gönderilenler ona ait değildir.
        this.dosya.hesap = hesap;
        this.dosya.kuyruk.gonderilen = {};
      }
    }
    void this.kuyruk.isle();
    // #yonetici
    void this.yetkiSor();
    // #son
  }
  // #yonetici
  private sifirlaniyor = false;
  yetkiDegisince = () => {};
  private async yetkiSor(): Promise<void> {
    if (!this.deneme?.hazir()) return;
    const cevap = await this.deneme.adminMi();
    const { admin } = this.oyun;
    if (cevap === null || cevap === (admin.yetki === 'kalici')) return;
    yetkiVer(admin, cevap ? 'kalici' : 'yok');
    if (!cevap) Object.assign(this.dosya.kuyruk, { gonderilen: {}, bekleyen: {} }); // Sunucu skorlarını sildi
    this.siralama.temizle();
    this.yetkiDegisince();
  }
  /** Admin hesabının sunucudaki skorlarını siler. Başarılıysa oyun kapanana kadar yenisi gönderilmez. */
  async sifirla(): Promise<boolean> {
    if (!this.deneme || this.sifirlaniyor) return false;
    this.sifirlaniyor = true;
    const { kuyruk } = this.dosya;
    kuyruk.bekleyen = {};
    while (this.kuyruk.calisiyor) await new Promise((tamam) => setTimeout(tamam, 50)); // Yoldaki skor silinenden sonra varmasın
    this.sifirlaniyor = await this.deneme.sifirla();
    if (this.sifirlaniyor) kuyruk.gonderilen = {};
    return this.sifirlaniyor;
  }
  // #son
  private skorlariTopla(): void {
    let izinli = false;
    // #yonetici
    if (this.oyun.admin.kullanildi || this.sifirlaniyor) return;
    izinli = this.oyun.admin.yetki === 'kalici'; // Admin hesabı listede etiketiyle görünür
    // #son
    const { durum } = this.oyun;
    if (izinli || supheler(durum.istatistik, Math.max(Date.now(), durum.sonZaman)).length === 0) this.kuyruk.ekle(skorlar(durum));
  }

  async getir(istek: unknown): Promise<SiralamaCevabi | null> {
    const gecerli = istekCoz(istek);
    if (!gecerli) return null;
    const cevap = await this.siralama.getir(gecerli);
    return this.deneme ? { ...cevap, isim: this.deneme.ad } : cevap;
  }
  /** Oyuncu daha adını seçmedi mi? */
  isimGerekli(): boolean {
    return this.deneme?.ad === '';
  }
  async isimSec(ad: unknown): Promise<IsimSonucu> {
    const sonuc = this.deneme ? await this.deneme.isimSec(ad) : 'gecersiz';
    if (sonuc === 'tamam') {
      this.siralama.temizle();
      this.gonder();
    }
    return sonuc;
  }
  private kaydet(): void {
    yaz(this.yol, this.dosya);
  }
  kapat(): void {
    clearInterval(this.sayac);
    this.skorlariTopla();
    this.kaydet();
    this.steam.kapat();
  }
}
