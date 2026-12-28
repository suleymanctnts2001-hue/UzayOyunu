import type { Oyun } from '../mantik/oyun';
// #gelistirici
import { OrnekSiralama } from '../mantik/ornekSiralama';
// #son
import {
  istekCoz, kuyrukCoz, Siralama, SkorKuyrugu, skorlar, supheler, type KuyrukKaydi, type SiralamaCevabi, type SiralamaKaynagi, type SkorYazici,
} from '../mantik/siralama';
import steamAyari from '../veri/steam.json';
import { oku, yaz } from './kucukKayit';
import { SteamBaglantisi } from './steam';

interface Dosya {
  /** Skorların gönderildiği Steam hesabı. */
  hesap: string;
  kuyruk: KuyrukKaydi;
  /** Listelerde en son görülen sıralar. */
  siralar: Record<string, number>;
}
const dosyaCoz = (ham: unknown): Dosya => {
  const h = (ham ?? {}) as Partial<Dosya>;
  return {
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
  private readonly sayac: NodeJS.Timeout;

  constructor(private readonly oyun: Oyun, private readonly yol: string, sdk: string) {
    this.steam = new SteamBaglantisi(steamAyari.appId, sdk);
    let kaynak: SiralamaKaynagi & SkorYazici = this.steam;
    // #gelistirici
    // Geliştirici sürümü gerçek listelere hiç bağlanmaz, skor da gönderemez.
    kaynak = new OrnekSiralama(() => skorlar(oyun.durum));
    this.yol = `${yol}.ornek`;
    // #son
    this.kaynak = kaynak;
    this.dosya = oku(this.yol, dosyaCoz);
    this.kuyruk = new SkorKuyrugu(kaynak, this.dosya.kuyruk, Date.now, () => this.kaydet());
    this.siralama = new Siralama(() => this.kaynak, Date.now, this.dosya.siralar);
    if (kaynak === this.steam) this.steam.basla();
    this.sayac = setInterval(() => this.gonder(), ARALIK);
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
  }
  private skorlariTopla(): void {
    // #gelistirici
    if (this.oyun.admin.kullanildi) return;
    // #son
    const { durum } = this.oyun;
    if (supheler(durum.istatistik, Math.max(Date.now(), durum.sonZaman)).length === 0) this.kuyruk.ekle(skorlar(durum));
  }

  async getir(istek: unknown): Promise<SiralamaCevabi | null> {
    const gecerli = istekCoz(istek);
    return gecerli && this.siralama.getir(gecerli);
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
