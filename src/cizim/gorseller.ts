const adresler = import.meta.glob<string>(
  [
    '../../gorseller/{gemiler,haritalar,efektler,durum,materyal,menu,harita_ekrani,hayat_agaci,hayat_agaci/dugum,bar,panel,sandiklar,sembol,rutbe,skill_efektleri,siralama_ekrani,dronlar,zorluk,zincir}/*.png',
    '../../gorseller/siralama_ekrani/ikonlar/*.png',
    '../../gorseller/sandiklar/efekt/*.png',
    '../../gorseller/yildiz_yiyen/{,can_bari/,gezegen/,taslar/,yan_pozlar/}*.png',
    '../../gorseller/yildiz_yiyen/skiller/{sok_dalgasi,meteor,isin,kuyruklu_kure}.png',
    '../../gorseller/yildiz_yiyen/vurus/{yildiz_halka,patlama,catlak,sarmal}.png',
    '!../../gorseller/yildiz_yiyen/{el_isaret,el_yumruk,bas_kukreme}.png',
    '!../../gorseller/sandiklar/*_kapali.png', // Büyük boy, oyunda `_kucuk` olanlar kullanılır
    '../../gorseller/hurdaci/*.png',
    '../../gorseller/galaksi2/{,organix/,organix/yaratik/,organix/kare/,organix/savas/}*.png',
    '../../gorseller/korsan_avi/{,ekran/,kacis/,para/,patlama/}*.png',
    '../../gorseller/kara_delik/{,ari/,binici/,kurtcuk/,efekt/,ekran/}*.png',
    '../../gorseller/filo/{simgeler/,simgeler/dlc/,roller/,cerceveler/}*.png',
    '../../gorseller/acilis/arka_plan.png',
    '../../gorseller/logo/starbelt_logo_isikli.png',
    '../../gorseller/efektler/mermi/*.png',
    '../../gorseller/uretim/{,nadirlik/}*.png',
    '../../gorseller/{dusmanlar,bosslar,boss_efektleri,dlc_efektleri,esyalar,yetenek_ikonlari}/*/*.png',
  ],
  { query: '?url', import: 'default', eager: true },
);

/** `yol`, `gorseller/` klasörüne göredir, örneğin `gemiler/avci_yan.png`. */
export function gorselAdresi(yol: string): string {
  const adres = adresler[`../../gorseller/${yol}`];
  if (!adres) throw new Error(`Görsel bulunamadı: ${yol}`);
  return adres;
}

/** Bir klasördeki görsellerin yolları. */
export const gorselYollari = (klasor: string) => Object.keys(adresler).map((a) => a.slice('../../gorseller/'.length)).filter((y) => y.startsWith(klasor));

/** Açılış ekranının yüzdesi için: şimdiye kadar istenen ve biten görseller. */
export const yuklenen = { toplam: 0, biten: 0, degisince: () => {} };
export async function gorselYukle(yol: string): Promise<HTMLImageElement> {
  yuklenen.toplam++;
  const resim = new Image();
  resim.src = gorselAdresi(yol);
  await resim.decode().catch(() => { throw new Error(`Görsel yüklenemedi: ${yol}`); });
  yuklenen.biten++;
  yuklenen.degisince();
  return resim;
}

/** Aynı görselin başka renklisi, `suzgec` tuval süzgecidir. */
export function renkCevir(kaynak: HTMLCanvasElement, suzgec: string): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(kaynak.width, kaynak.height);
  c.filter = suzgec;
  c.drawImage(kaynak, 0, 0);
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

const onYuzler = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** Saran görselin yakın yüzü: üstü saydamlaşır, alt yarısı kalır. Bütünü geminin arkasına, bu yüzü önüne çizilir. */
export function onYuz(resim: HTMLCanvasElement): HTMLCanvasElement {
  let yuz = onYuzler.get(resim);
  if (yuz) return yuz;
  const [tuval, c] = tuvalAc(resim.width, resim.height);
  c.drawImage(resim, 0, 0);
  const g = c.createLinearGradient(0, resim.height * 0.5, 0, resim.height * 0.72);
  g.addColorStop(0, '#0000');
  g.addColorStop(1, '#000');
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = g;
  c.fillRect(0, 0, resim.width, resim.height);
  onYuzler.set(resim, (yuz = tuval));
  return yuz;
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
