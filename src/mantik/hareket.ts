/** Haritanın sola kayma miktarı, her zaman [0, dongu) aralığında tam piksel. */
export function haritaKaymasi(saniye: number, hiz: number, dongu: number): number {
  return Math.floor(saniye * hiz) % dongu;
}

/** Geminin yukarı aşağı süzülmesi. */
export function salinim(saniye: number, genlik: number, periyot: number, faz = 0): number {
  return genlik * Math.sin((saniye / periyot) * Math.PI * 2 + faz);
}

/** Motor alevinin titreyen boyu, 0.75 ile 1.25 arasında. */
export function alevBoyu(saniye: number, faz: number): number {
  const t = saniye + faz;
  return 1 + 0.12 * Math.sin(t * 23) + 0.08 * Math.sin(t * 37 + 1.3) + 0.05 * Math.sin(t * 61 + 2.1);
}
