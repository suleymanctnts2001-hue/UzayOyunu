import { DESTEKLER, type Destek } from '../mantik/destek';
import { SINIFLAR, type Sinif } from '../mantik/kayit';
import type { SavasSonucu } from '../mantik/savas';
import destekler from '../veri/destekler.json';
import ayar from '../veri/serit.json';
import siniflar from '../veri/siniflar.json';
import { izSikkeleri } from './avHareketi';
import { Gemi } from './gemi';
import { gorselYukle } from './gorseller';

/** Gemilerin sahnedeki yerleri, şerit birimi. */
export type Yerlesim = typeof ayar.yerlesim;

const GIRIS = 0.9; // Soldan sahneye giriş süresi
const TOPLANMA = 0.8; // Zaferden sonra kalkışa kadar bekleme
const KALKIS = 1.3; // Sağdan çıkış süresi
const PAY = 110; // Sağdan çıkan geminin gövdesi, alevi ve izi de görünmez olsun
const GERI = 470; // Sahnenin solundan görünmez olana kadar olan yol

/** En arkadaki gemi de sahnenin sağından tamamen çıkana kadar olan yol, şerit birimi. */
export const cikisYolu = (genislik: number, yerler: readonly { x: number }[]): number => genislik + PAY - Math.min(...yerler.map((y) => y.x));

const sinirla = (x: number) => Math.max(0, Math.min(1, x));
const yumusak = (x: number) => x * x * (3 - 2 * x);

/** Ana gemi ve destekler: sahneye giriş, tankın öne geçişi, bölüm sonunda sağdan çıkış. */
export class Filo {
  /** Oynanan sınıf, ana gemiyi belirler. */
  sinif: Sinif = 'avci';
  private girisAni = 0;
  private cikis: { an: number; sonuc: SavasSonucu } | null = null;

  private constructor(readonly gemiler: Record<Destek | Sinif, Gemi>, private readonly yerlesim: Yerlesim, private readonly olcek: number) {}

  get ana(): Gemi {
    return this.gemiler[this.sinif];
  }

  /** `siniflari`: yalnızca bu gemiler yüklenir, önizleme tek gemiyle çalışır. */
  static async yukle(olcek: number, yerlesim: Yerlesim = ayar.yerlesim, siniflari: readonly Sinif[] = SINIFLAR, destekleri: readonly Destek[] = DESTEKLER): Promise<Filo> {
    const [arka] = yerlesim.destekler;
    const cift = await Promise.all([
      ...siniflari.map(async (s) => [s, await Gemi.yukle(siniflar[s], yerlesim.oyuncu, olcek, 4.1)] as const),
      ...destekleri.map(async (d, i) => [d, await Gemi.yukle(destekler[d], arka!, olcek, i * 2.4)] as const),
    ]);
    return new Filo(Object.fromEntries(cift) as Record<Destek | Sinif, Gemi>, yerlesim, olcek);
  }

  /** Bossun çekişi: bütün filo bu kadar sağa kayar, şerit birimi. */
  cekilme = 0;
  /** Geri Çekiliş: ana gemi bu kadar geriler, şerit birimi. */
  geri = 0;
  /** Işınlanma: ana gemi yerinden bu kadar uzakta, şerit birimi. */
  isin = { x: 0, y: 0 };
  /** Ana geminin yerleşimdeki yerinden uzaklığı: Kara Delik'te daha solda ve aşağıda durur. Şerit birimi. */
  oteleme = { x: 0, y: 0 };
  /** Desteklerin bu sahnedeki yerleri, null ise yerleşimdekiler. Şerit birimi. */
  destekYerleri: Pick<Yerlesim, 'tankOnde'> & { destekler: readonly { x: number; y: number }[] } | null = null;
  /** Filonun yatay kayması, dronlar da onunla gider. */
  kayma = 0;

  /** Korsan mağazasının izi: gemi arkasından para saçar. */
  ganimetIzi = false;
  private izKareleri: HTMLImageElement[] | null = null;
  private izCiz(c: CanvasRenderingContext2D, saniye: number): void {
    if (!this.izKareleri) {
      this.izKareleri = [];
      void Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map((i) => gorselYukle(`korsan_avi/para/don_${i}.png`))).then((k) => { this.izKareleri = k; });
    }
    if (!this.izKareleri.length || this.ana.alfa < 1) return;
    const { x, y } = this.ana.merkez(saniye);
    for (const s of izSikkeleri(saniye)) {
      const kare = this.izKareleri[s.kare]!;
      const boy = s.boy * this.olcek;
      const en = (boy * kare.width) / kare.height;
      c.globalAlpha = s.alfa;
      c.drawImage(kare, x - this.ana.boyut.en * 0.46 - s.geri * this.olcek - en / 2, y + s.y * this.olcek - boy / 2, en, boy);
    }
    c.globalAlpha = 1;
  }

  /** Giriş uçuşu olmadan yerinde durur. */
  hazirBekle(): void {
    this.girisAni = -GIRIS * 3;
  }

  gir(saniye: number): void {
    this.girisAni = saniye;
    this.cikis = null;
  }

  cik(saniye: number, sonuc: SavasSonucu): void {
    this.cikis = { an: saniye, sonuc };
  }

  ciz(c: CanvasRenderingContext2D, saniye: number, secim: readonly Destek[], canlar: readonly number[], anaGemi: boolean, enkaz: (d: Destek) => void, katman: (d: Destek | null, kat: 'arka' | 'on') => void = () => {}): void {
    const gecen = saniye - this.girisAni;
    const { destekler: yerler, tankOnde } = this.destekYerleri ?? this.yerlesim;
    let kayma = -GERI * (1 - yumusak(sinirla(gecen / GIRIS)));
    let one = yumusak(sinirla((gecen - GIRIS * 0.7) / 0.7)); // Tankın öne geçişi
    if (this.cikis) {
      const t = saniye - this.cikis.an;
      one *= 1 - yumusak(sinirla(t / 0.7));
      // Kazanınca hızlanarak sağdan çıkarlar, yenilince destekler sola çekilir.
      kayma +=
        this.cikis.sonuc === 'kazandi' ? cikisYolu(c.canvas.width / this.olcek, [...yerler, this.yerlesim.oyuncu]) * sinirla((t - TOPLANMA) / KALKIS) ** 2 : -GERI * sinirla((t - 0.3) / 1) ** 2;
    }
    kayma += this.cekilme * 0.55;
    const [ilk] = this.yerlesim.destekler;
    secim.forEach((d, i) => {
      const yer = yerler[i]!;
      const onde = d === 'tank' ? one : 0;
      this.gemiler[d].kayma = {
        x: yer.x - ilk!.x + kayma + (tankOnde.x - yer.x) * onde,
        y: yer.y - ilk!.y + (tankOnde.y - yer.y) * onde,
      };
    });
    this.kayma = kayma + this.cekilme * 0.45 - this.geri;
    this.ana.kayma = { x: this.kayma + this.isin.x + this.oteleme.x, y: this.isin.y + this.oteleme.y };
    // Canı biten destek yerinde enkaz olarak kalır, süresi dolunca döner
    const destekCiz = (d: Destek) => (canlar[secim.indexOf(d)]! > 0 ? this.gemiler[d].ciz(c, saniye) : enkaz(d));
    // Yukarıdaki uzakta, aşağıdaki yakındadır. Her geminin efektleri kendi derinliğinde kalır.
    const derinlik = (d: Destek | null) => (d === null ? this.yerlesim.oyuncu.y + this.oteleme.y : ilk!.y + this.gemiler[d].kayma.y);
    for (const d of [...secim, null].sort((a, b) => derinlik(a) - derinlik(b))) {
      katman(d, 'arka');
      if (d !== null) destekCiz(d);
      else if (anaGemi) {
        if (this.ganimetIzi) this.izCiz(c, saniye);
        this.ana.ciz(c, saniye);
      }
      katman(d, 'on');
    }
  }
}
