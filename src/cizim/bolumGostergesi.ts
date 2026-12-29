import { bolumAdi, bolumBul } from '../mantik/bolum';
import type { Goruntu } from '../mantik/oyun';
import type { Cevir } from '../dil';
import harita from '../veri/harita.json';
import { boyutlandir, egik, gorselYukle } from './gorseller';
import { ZORLUK_KODU, zorlukSimgesi } from './zorluk';
import type { Yaz } from './oyuncuPaneli';

// Ölçüler şerit pikselidir.
const SOL = 446;
const IKON = 32;
const YAZI_SOL = SOL + IKON + 8;
const SIMGE = 17;
const UST_SATIR = 194;
const ALT_SATIR = 210;

/** Zorluğun yazı rengi: kolay, normal, zor. */
const RENK = ['#eaf6ff', '#d9c2ff', '#ffb3a8'];

/** Alt çubuğun ortası: gezegen, zorluk, sektör, bölüm ve dalgalar. */
export class BolumGostergesi {
  private constructor(private readonly olcek: number, private readonly gezegenler: readonly HTMLCanvasElement[], private readonly simgeler: readonly HTMLCanvasElement[], private readonly t: Cevir) {}

  static async yukle(olcek: number, t: Cevir): Promise<BolumGostergesi> {
    return new BolumGostergesi(olcek, await Promise.all(harita.map(async (h) => boyutlandir(await gorselYukle(h.ikon), IKON * olcek))),
      await Promise.all(ZORLUK_KODU.map(async (_, i) => boyutlandir(await gorselYukle(zorlukSimgesi(i + 1)), SIMGE * olcek))), t);
  }

  ciz(c: CanvasRenderingContext2D, g: Goruntu, saniye: number, yaz: Yaz): void {
    const o = this.olcek;
    const { sektor, zorluk } = bolumBul(g.n);
    const gezegen = this.gezegenler[sektor - 1]!;
    c.drawImage(gezegen, Math.round(SOL * o), Math.round(202 * o - gezegen.height / 2));

    const simge = this.simgeler[zorluk - 1]!;
    c.drawImage(simge, Math.round((YAZI_SOL - 1) * o), Math.round(UST_SATIR * o - simge.height / 2));
    yaz(bolumAdi(g.n, this.t), (YAZI_SOL + SIMGE + 3) * o, UST_SATIR * o, 12, RENK[zorluk - 1]!, 'left');
    for (let i = 0; i < g.dalgaSayisi; i++) {
      const son = i === g.dalgaSayisi - 1; // Her bölüm bossla kapanır
      c.globalAlpha = i < g.dalga ? 1 : i === g.dalga ? 0.75 + 0.25 * Math.sin(saniye * 4) : 0.28;
      c.fillStyle = son ? '#ff6a5a' : i === g.dalga ? '#d6f3ff' : '#4cc3ff';
      c.fill(egik(o, YAZI_SOL + i * 11, ALT_SATIR - 4, 8, 7, 3));
    }
    c.globalAlpha = 1;
  }
}
