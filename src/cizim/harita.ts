import { dikisiYumusat } from '../mantik/dikis';
import { haritaKaymasi } from '../mantik/hareket';
import { tuvalAc } from './gorseller';

export interface Bant {
  ust: number;
  alt: number;
}

/** Haritanın kullanılan bandı, şerit yüksekliğine bir kez küçültülür ve sonra yalnızca kopyalanır. */
export class Harita {
  private readonly resim: HTMLCanvasElement;

  constructor(kaynak: HTMLImageElement, bant: Bant, yukseklik: number) {
    const kaynakBoy = bant.alt - bant.ust;
    const [tuval, c] = tuvalAc((kaynak.width * yukseklik) / kaynakBoy, yukseklik);
    c.drawImage(kaynak, 0, bant.ust, kaynak.width, kaynakBoy, 0, 0, tuval.width, tuval.height);
    const veri = c.getImageData(0, 0, tuval.width, tuval.height);
    dikisiYumusat(veri.data, tuval.width, tuval.height, Math.round(tuval.width / 12), Math.round(yukseklik / 12));
    c.putImageData(veri, 0, 0);
    this.resim = tuval;
  }

  ciz(c: CanvasRenderingContext2D, saniye: number, hiz: number): void {
    const dongu = this.resim.width;
    for (let x = -haritaKaymasi(saniye, hiz, dongu); x < c.canvas.width; x += dongu) c.drawImage(this.resim, x, 0);
  }
}
