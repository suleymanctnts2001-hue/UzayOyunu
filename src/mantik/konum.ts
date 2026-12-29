import { SERIT_YERLERI, type SeritYeri } from './ayarlar';

/** Şeridin ekrandaki yeri. Electron'a bağlı değildir, testlerle doğrulanır. */
export interface Dikdortgen {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Nokta {
  x: number;
  y: number;
}
export interface Boyut {
  width: number;
  height: number;
}

/** Sağ altta, görev çubuğunun hemen üstünde. `alan` görev çubuğu hariç ekrandır. */
export function varsayilanKonum(alan: Dikdortgen, boyut: Boyut, bosluk: number): Nokta {
  return kistir({ x: alan.x + alan.width - boyut.width - bosluk, y: alan.y + alan.height - boyut.height }, alan, boyut);
}

/** Ayarlardaki hazır yerler, hepsi görev çubuğunun üstünde. */
export function hazirKonum(yer: SeritYeri, alan: Dikdortgen, boyut: Boyut, bosluk: number): Nokta {
  const sag = varsayilanKonum(alan, boyut, bosluk);
  if (yer === 'sag') return sag;
  return kistir({ x: yer === 'sol' ? alan.x + bosluk : alan.x + (alan.width - boyut.width) / 2, y: sag.y }, alan, boyut);
}

/** Şerit hazır yerlerden birinde mi? Elle başka yere sürüklendiyse null. */
export const seritYeri = (konum: Nokta, alan: Dikdortgen, boyut: Boyut, bosluk: number): SeritYeri | null =>
  SERIT_YERLERI.find((yer) => {
    const hazir = hazirKonum(yer, alan, boyut, bosluk);
    return Math.abs(hazir.x - konum.x) <= 2 && Math.abs(hazir.y - konum.y) <= 2;
  }) ?? null;

export const buyut = ({ width, height }: Boyut, kat: number): Boyut => ({ width: Math.round(width * kat), height: Math.round(height * kat) });

/** Ekrandan geniş pencere aynı oranda küçülür. */
export function sigdir(boyut: Boyut, alan: Dikdortgen): Boyut {
  const oran = Math.min(1, alan.width / boyut.width);
  return { width: Math.floor(boyut.width * oran), height: Math.floor(boyut.height * oran) };
}

/** Şeridi alanın içinde tutar. Alan şeritten küçükse sol üst köşe görünür kalır. */
export function kistir(konum: Nokta, alan: Dikdortgen, boyut: Boyut): Nokta {
  const sinirla = (deger: number, enAz: number, enCok: number) => Math.round(Math.max(enAz, Math.min(deger, enCok)));
  return {
    x: sinirla(konum.x, alan.x, alan.x + alan.width - boyut.width),
    y: sinirla(konum.y, alan.y, alan.y + alan.height - boyut.height),
  };
}

/** Görev çubuğuna yeterince yakın bırakılan şerit tam üstüne oturur. */
export function yapistir(konum: Nokta, alan: Dikdortgen, boyut: Boyut, mesafe: number): Nokta {
  const icerde = kistir(konum, alan, boyut);
  const taban = kistir({ x: icerde.x, y: alan.y + alan.height - boyut.height }, alan, boyut);
  return taban.y - icerde.y <= mesafe ? taban : icerde;
}

/** Boyut değişince alt kenar yerinde kalır, sağa dayalı şerit sağda, ortadaki ortada durur. */
export function yenidenBoyutla(eski: Dikdortgen, alan: Dikdortgen, yeni: Boyut): Nokta {
  const bosluk = alan.width - eski.width;
  const oran = bosluk > 0 ? (eski.x - alan.x) / bosluk : 0.5;
  return kistir({ x: alan.x + oran * (alan.width - yeni.width), y: eski.y + eski.height - yeni.height }, alan, yeni);
}

/** Diskten okunan konum bozuksa null döner. */
export function konumCoz(ham: unknown): Nokta | null {
  if (typeof ham !== 'object' || ham === null) return null;
  const { x, y } = ham as Record<string, unknown>;
  return Number.isFinite(x) && Number.isFinite(y) ? { x: x as number, y: y as number } : null;
}

/**
 * Ana pencerenin yeri: şeride bitişik ve ortalı. Yer varsa üstünde, şerit ekranın tepesindeyse altında.
 * Sığmıyorsa aynı oranda küçülür.
 */
export function bitisikYer(serit: Dikdortgen, alan: Dikdortgen, boyut: Boyut): Dikdortgen {
  const ustte = serit.y - alan.y;
  const altta = alan.y + alan.height - serit.y - serit.height;
  const yukari = ustte >= boyut.height || ustte >= altta;
  const oran = Math.max(EN_KUCUK_ORAN, Math.min(1, (yukari ? ustte : altta) / boyut.height, alan.width / boyut.width));
  const b = { width: Math.floor(boyut.width * oran), height: Math.floor(boyut.height * oran) };
  const x = serit.x + (serit.width - b.width) / 2;
  return { ...kistir({ x, y: yukari ? serit.y - b.height : serit.y + serit.height }, alan, b), ...b };
}
const EN_KUCUK_ORAN = 0.5; // Daha küçüğünde yazılar okunmaz
