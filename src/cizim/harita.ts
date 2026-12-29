import { dikisiYumusat } from '../mantik/dikis';
import { haritaKaymasi } from '../mantik/hareket';
import { tuvalAc } from './gorseller';

export interface Bant {
  ust: number;
  alt: number;
}

/** Haritanın kullanılan bandı, şerit yüksekliğine bir kez küçültülür ve sonra yalnızca kopyalanır. */
function bandiKes(kaynak: HTMLImageElement, bant: Bant, yukseklik: number, parlaklik: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const kaynakBoy = bant.alt - bant.ust;
  const [tuval, c] = tuvalAc((kaynak.width * yukseklik) / kaynakBoy, yukseklik);
  c.filter = `saturate(.85) brightness(${parlaklik})`; // Gemiler ve yazılar öne çıksın
  c.drawImage(kaynak, 0, bant.ust, kaynak.width, kaynakBoy, 0, 0, tuval.width, tuval.height);
  c.filter = 'none';
  return [tuval, c];
}

export interface Zemin {
  ciz(c: CanvasRenderingContext2D, saniye: number): void;
}

export function kayanHarita(kaynak: HTMLImageElement, bant: Bant, yukseklik: number, hiz: number, parlaklik: number): Zemin {
  const [tuval, c] = bandiKes(kaynak, bant, yukseklik, parlaklik);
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

/** Boss odası kaymaz, ortalanır. Şeritten dar kalıyorsa bandın ortası büyütülür. */
export function sabitHarita(kaynak: HTMLImageElement, bant: Bant, yukseklik: number, genislik: number, parlaklik: number): Zemin {
  const boy = Math.min(bant.alt - bant.ust, (kaynak.width * yukseklik) / genislik);
  const orta = (bant.ust + bant.alt) / 2;
  const [tuval] = bandiKes(kaynak, { ust: orta - boy / 2, alt: orta + boy / 2 }, yukseklik, parlaklik);
  return { ciz: (hedef) => hedef.drawImage(tuval, Math.round((hedef.canvas.width - tuval.width) / 2), 0) };
}
