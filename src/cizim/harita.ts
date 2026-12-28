import { dikisiYumusat } from '../mantik/dikis';
import { haritaKaymasi } from '../mantik/hareket';
import { tuvalAc } from './gorseller';

export interface Bant {
  ust: number;
  alt: number;
}

/** Haritanın kullanılan bandı, şerit yüksekliğine bir kez küçültülür ve sonra yalnızca kopyalanır. */
function bandiKes(kaynak: HTMLImageElement, bant: Bant, yukseklik: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const kaynakBoy = bant.alt - bant.ust;
  const [tuval, c] = tuvalAc((kaynak.width * yukseklik) / kaynakBoy, yukseklik);
  c.drawImage(kaynak, 0, bant.ust, kaynak.width, kaynakBoy, 0, 0, tuval.width, tuval.height);
  return [tuval, c];
}

export interface Zemin {
  ciz(c: CanvasRenderingContext2D, saniye: number): void;
}

export function kayanHarita(kaynak: HTMLImageElement, bant: Bant, yukseklik: number, hiz: number): Zemin {
  const [tuval, c] = bandiKes(kaynak, bant, yukseklik);
  const veri = c.getImageData(0, 0, tuval.width, tuval.height);
  dikisiYumusat(veri.data, tuval.width, tuval.height, Math.round(tuval.width / 12), Math.round(yukseklik / 12));
  c.putImageData(veri, 0, 0);
  return {
    ciz(hedef, saniye) {
      const dongu = tuval.width;
      for (let x = -haritaKaymasi(saniye, hiz, dongu); x < hedef.canvas.width; x += dongu) hedef.drawImage(tuval, x, 0);
    },
  };
}

/** Boss odası kaymaz, ortalanır. */
export function sabitHarita(kaynak: HTMLImageElement, bant: Bant, yukseklik: number): Zemin {
  const [tuval] = bandiKes(kaynak, bant, yukseklik);
  return { ciz: (hedef) => hedef.drawImage(tuval, Math.round((hedef.canvas.width - tuval.width) / 2), 0) };
}
