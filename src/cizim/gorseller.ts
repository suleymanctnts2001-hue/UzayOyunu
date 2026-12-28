const adresler = import.meta.glob<string>(['../../gorseller/gemiler/*.png', '../../gorseller/haritalar/*.png'], {
  query: '?url',
  import: 'default',
  eager: true,
});

/** `yol`, `gorseller/` klasörüne göredir, örneğin `gemiler/avci_yan.png`. */
export async function gorselYukle(yol: string): Promise<HTMLImageElement> {
  const adres = Object.entries(adresler).find(([anahtar]) => anahtar.endsWith(`gorseller/${yol}`))?.[1];
  if (!adres) throw new Error(`Görsel bulunamadı: ${yol}`);
  const resim = new Image();
  resim.src = adres;
  await resim.decode();
  return resim;
}

export function tuvalAc(genislik: number, yukseklik: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const tuval = document.createElement('canvas');
  tuval.width = Math.round(genislik);
  tuval.height = Math.round(yukseklik);
  const c = tuval.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  return [tuval, c];
}
