const adresler = import.meta.glob<string>(
  [
    '../../gorseller/{gemiler,haritalar,efektler,durum,materyal,menu,harita_ekrani,hayat_agaci,bar,panel,sandiklar,sembol,rutbe}/*.png',
    '../../gorseller/efektler/mermi/*.png',
    '../../gorseller/{dusmanlar,esyalar,yetenekler}/*/*.png',
  ],
  { query: '?url', import: 'default', eager: true },
);

/** `yol`, `gorseller/` klasörüne göredir, örneğin `gemiler/avci_yan.png`. */
export function gorselAdresi(yol: string): string {
  const adres = adresler[`../../gorseller/${yol}`];
  if (!adres) throw new Error(`Görsel bulunamadı: ${yol}`);
  return adres;
}

export async function gorselYukle(yol: string): Promise<HTMLImageElement> {
  const resim = new Image();
  resim.src = gorselAdresi(yol);
  await resim.decode();
  return resim;
}

/** Aynı görselin başka renklisi, `suzgec` tuval süzgecidir. */
export function renkCevir(kaynak: HTMLCanvasElement, suzgec: string): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(kaynak.width, kaynak.height);
  c.filter = suzgec;
  c.drawImage(kaynak, 0, 0);
  return tuval;
}

/** Görselin arkasına renkli parıltı ekler, yetenek mermileri normal atıştan böyle ayrılır. */
export function parlat(kaynak: HTMLCanvasElement, renk: string, kalinlik: number): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(kaynak.width + kalinlik * 4, kaynak.height + kalinlik * 4);
  c.shadowColor = renk;
  c.shadowBlur = kalinlik * 2;
  for (let i = 0; i < 3; i++) c.drawImage(kaynak, kalinlik * 2, kalinlik * 2);
  return tuval;
}

export function tuvalAc(genislik: number, yukseklik: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const tuval = document.createElement('canvas');
  tuval.width = Math.max(1, Math.round(genislik));
  tuval.height = Math.max(1, Math.round(yukseklik));
  const c = tuval.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  return [tuval, c];
}

/** Görseli çizileceği boyuta bir kez küçültür. `ters` ise sola çevirir. */
export function boyutlandir(kaynak: HTMLImageElement, genislik: number, ters = false): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(genislik, (genislik * kaynak.height) / kaynak.width);
  if (ters) {
    c.translate(tuval.width, 0);
    c.scale(-1, 1);
  }
  c.drawImage(kaynak, 0, 0, tuval.width, tuval.height);
  return tuval;
}

/** Resmin yalnızca şeklini tek renge boyar. */
export function siluet(resim: HTMLCanvasElement, renk: string): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(resim.width, resim.height);
  c.drawImage(resim, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = renk;
  c.fillRect(0, 0, tuval.width, tuval.height);
  return tuval;
}

/** Koyu düşmanların uzayda seçilmesi için çevresine ince açık çizgi ekler. */
export function disCizgi(resim: HTMLCanvasElement, kalinlik: number, renk: string): HTMLCanvasElement {
  const k = Math.max(1, Math.round(kalinlik));
  const [tuval, c] = tuvalAc(resim.width + 2 * k, resim.height + 2 * k);
  const golge = siluet(resim, renk);
  for (const [x, y] of [[0, k], [2 * k, k], [k, 0], [k, 2 * k]] as const) c.drawImage(golge, x, y);
  c.drawImage(resim, k, k);
  return tuval;
}

/** Görselin yalnızca kenarını saran çizgi. Her yanı `kalinlik` kadar taşar, içi boştur. */
export function kenarCizgisi(resim: HTMLCanvasElement, kalinlik: number, renk: string): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(resim.width + 2 * kalinlik, resim.height + 2 * kalinlik);
  const golge = siluet(resim, renk);
  for (let i = 0; i < 16; i++) {
    const aci = (i * Math.PI) / 8;
    c.drawImage(golge, kalinlik * (1 + Math.cos(aci)), kalinlik * (1 + Math.sin(aci)));
  }
  c.globalCompositeOperation = 'destination-out';
  c.drawImage(golge, kalinlik, kalinlik);
  return tuval;
}

/** Şeridin köşeleri kesik dış hattı. */
export function cerceveYolu(w: number, h: number, kose: number, ic: number): Path2D {
  const yol = new Path2D();
  yol.moveTo(kose, ic);
  yol.lineTo(w - ic, ic);
  yol.lineTo(w - ic, h - kose);
  yol.lineTo(w - kose, h - ic);
  yol.lineTo(ic, h - ic);
  yol.lineTo(ic, kose);
  yol.closePath();
  return yol;
}

/** Sağa yatık dörtgen. Ölçüler şerit pikselidir, `kayma` üst kenarın sağa kaymasıdır. */
export function egik(olcek: number, x: number, y: number, en: number, boy: number, kayma: number): Path2D {
  const yol = new Path2D();
  yol.moveTo((x + kayma) * olcek, y * olcek);
  yol.lineTo((x + en + kayma) * olcek, y * olcek);
  yol.lineTo((x + en) * olcek, (y + boy) * olcek);
  yol.lineTo(x * olcek, (y + boy) * olcek);
  yol.closePath();
  return yol;
}
