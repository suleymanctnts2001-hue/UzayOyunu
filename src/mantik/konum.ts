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

/** Diskten okunan konum bozuksa null döner. */
export function konumCoz(ham: unknown): Nokta | null {
  if (typeof ham !== 'object' || ham === null) return null;
  const { x, y } = ham as Record<string, unknown>;
  return Number.isFinite(x) && Number.isFinite(y) ? { x: x as number, y: y as number } : null;
}
