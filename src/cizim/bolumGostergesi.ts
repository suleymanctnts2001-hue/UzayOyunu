import { bolumBul, SEKTOR_BOLUMU, ZORLUK_BOLUMU } from '../mantik/bolum';
import type { Goruntu } from '../mantik/oyun';
import type { Anahtar, Cevir } from '../dil';
import harita from '../veri/harita.json';
import { boyutlandir, egik, gorselYukle } from './gorseller';
import type { Yaz } from './oyuncuPaneli';

const ZORLUK = SEKTOR_BOLUMU / ZORLUK_BOLUMU;
// Ölçüler şerit pikselidir.
const SOL = 446;
const IKON = 32;
const YAZI_SOL = SOL + IKON + 8;
const UST_SATIR = 194;
const ALT_SATIR = 210;

/** Alt çubuğun ortası: gezegen, sektör adı, zorluk elmasları, bölüm ve dalgalar. */
export class BolumGostergesi {
  private constructor(private readonly olcek: number, private readonly gezegenler: readonly HTMLCanvasElement[], private readonly t: Cevir) {}

  static async yukle(olcek: number, t: Cevir): Promise<BolumGostergesi> {
    return new BolumGostergesi(olcek, await Promise.all(harita.map(async (h) => boyutlandir(await gorselYukle(h.ikon), IKON * olcek))), t);
  }

  ciz(c: CanvasRenderingContext2D, g: Goruntu, saniye: number, yaz: Yaz): void {
    const o = this.olcek;
    const { sektor, zorluk } = bolumBul(g.n);
    const gezegen = this.gezegenler[sektor - 1]!;
    c.drawImage(gezegen, Math.round(SOL * o), Math.round(202 * o - gezegen.height / 2));

    const ad = this.t(`sektor.${harita[sektor - 1]!.ad}` as Anahtar);
    yaz(ad, YAZI_SOL * o, UST_SATIR * o, 12, '#eaf6ff', 'left');
    const adSonu = YAZI_SOL * o + c.measureText(ad).width; // `yaz` yazı tipini bırakır
    for (let i = 0; i < ZORLUK; i++) {
      const [x, y, r] = [adSonu + (13 + i * 12) * o, UST_SATIR * o, 4.5 * o];
      c.beginPath();
      c.moveTo(x, y - r);
      c.lineTo(x + r, y);
      c.lineTo(x, y + r);
      c.lineTo(x - r, y);
      c.closePath();
      c.fillStyle = i < zorluk ? '#ffc64a' : '#16294a';
      c.strokeStyle = i < zorluk ? '#fff0c4' : '#4a6c97';
      c.lineWidth = Math.max(1, o);
      c.fill();
      c.stroke();
    }

    const bolum = this.t('serit.bolum', { no: (g.n % ZORLUK_BOLUMU) + 1 });
    yaz(bolum, YAZI_SOL * o, ALT_SATIR * o, 11, '#a9c6ea', 'left');
    const bas = YAZI_SOL + c.measureText(bolum).width / o + 9;
    for (let i = 0; i < g.dalgaSayisi; i++) {
      const son = i === g.dalgaSayisi - 1; // Her bölüm bossla kapanır
      c.globalAlpha = i < g.dalga ? 1 : i === g.dalga ? 0.75 + 0.25 * Math.sin(saniye * 4) : 0.28;
      c.fillStyle = son ? '#ff6a5a' : i === g.dalga ? '#d6f3ff' : '#4cc3ff';
      c.fill(egik(o, bas + i * 11, ALT_SATIR - 4, 8, 7, 3));
    }
    c.globalAlpha = 1;
  }
}
