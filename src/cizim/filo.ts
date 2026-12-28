import { DESTEKLER, type Destek, type DestekSecimi } from '../mantik/destek';
import type { SavasSonucu } from '../mantik/savas';
import destekler from '../veri/destekler.json';
import ayar from '../veri/serit.json';
import siniflar from '../veri/siniflar.json';
import { Gemi } from './gemi';

const GIRIS = 0.9; // Soldan sahneye giriş süresi
const TOPLANMA = 0.8; // Zaferden sonra kalkışa kadar bekleme
const KALKIS = 1.3; // Sağdan çıkış süresi
const YOL = 900; // Sahnenin sağından çıkana kadar olan yol
const GERI = 640; // Sahnenin solundan görünmez olana kadar olan yol

const sinirla = (x: number) => Math.max(0, Math.min(1, x));
const yumusak = (x: number) => x * x * (3 - 2 * x);

/** Ana gemi ve destekler: sahneye giriş, tankın öne geçişi, bölüm sonunda sağdan çıkış. */
export class Filo {
  private girisAni = 0;
  private cikis: { an: number; sonuc: SavasSonucu } | null = null;

  private constructor(readonly gemiler: Record<Destek | 'avci', Gemi>) {}

  static async yukle(olcek: number): Promise<Filo> {
    const [arka] = ayar.yerlesim.destekler;
    const [avci, ...yuklenen] = await Promise.all([
      Gemi.yukle(siniflar.avci, ayar.yerlesim.oyuncu, olcek, 4.1),
      ...DESTEKLER.map((d, i) => Gemi.yukle(destekler[d], arka!, olcek, i * 2.4)),
    ]);
    const cift = DESTEKLER.map((d, i) => [d, yuklenen[i]!] as const);
    return new Filo({ avci, ...(Object.fromEntries(cift) as Record<Destek, Gemi>) });
  }

  gir(saniye: number): void {
    this.girisAni = saniye;
    this.cikis = null;
  }

  cik(saniye: number, sonuc: SavasSonucu): void {
    this.cikis = { an: saniye, sonuc };
  }

  ciz(c: CanvasRenderingContext2D, saniye: number, secim: DestekSecimi, canlar: readonly number[], anaGemi: boolean): void {
    const gecen = saniye - this.girisAni;
    let kayma = -GERI * (1 - yumusak(sinirla(gecen / GIRIS)));
    let one = yumusak(sinirla((gecen - GIRIS * 0.7) / 0.7)); // Tankın öne geçişi
    if (this.cikis) {
      const t = saniye - this.cikis.an;
      one *= 1 - yumusak(sinirla(t / 0.7));
      // Kazanınca hızlanarak sağdan çıkarlar, yenilince destekler sola çekilir.
      kayma +=
        this.cikis.sonuc === 'kazandi' ? YOL * sinirla((t - TOPLANMA) / KALKIS) ** 2 : -GERI * sinirla((t - 0.3) / 1) ** 2;
    }
    const [ilk, ikinci] = ayar.yerlesim.destekler;
    secim.forEach((d, i) => {
      const yer = i === 0 ? ilk! : ikinci!;
      const onde = d === 'tank' ? one : 0;
      const { tankOnde } = ayar.yerlesim;
      this.gemiler[d].kayma = {
        x: yer.x - ilk!.x + kayma + (tankOnde.x - yer.x) * onde,
        y: yer.y - ilk!.y + (tankOnde.y - yer.y) * onde,
      };
    });
    this.gemiler.avci.kayma = { x: kayma, y: 0 };
    const yasiyor = (d: Destek) => (canlar[secim.indexOf(d)] ?? 0) > 0; // Ölen destek sonraki bölümde döner
    for (const d of secim) if (d !== 'tank' && yasiyor(d)) this.gemiler[d].ciz(c, saniye);
    if (anaGemi) this.gemiler.avci.ciz(c, saniye);
    if (yasiyor('tank')) this.gemiler.tank.ciz(c, saniye);
  }
}
