import noktalar from '../../gorseller/fare/tiklama_noktasi.json';
import './fare.css';

// Gömülü (data:) gelir: dosyadan yüklenen görselin kırpılmışı imleç yapılamaz
const gomulu = import.meta.glob<string>('../../gorseller/fare/*.png', { query: '?inline', import: 'default', eager: true });
const FARELER = { ok: 'ok', okParlak: 'ok_parlak', nisan: 'nisan', nisanParlak: 'nisan_parlak', el: 'el', elParlak: 'el_parlak', bekle: 'kum_saati' };
const BOYLAR = [32, 48, 64, 96];
const BOY = 32;
/** Kırpma bu kadar piksellik adımlarla değişir. */
const ADIM = 2;

/**
 * İşletim sistemi imleci olarak ayarlanır (CSS `cursor`), boyu ekran ölçeğine göre seçilir.
 * Chromium pencereden taşan imleci göstermeyip Windows'unkine döner, bu yüzden kenarda taşan kısım kırpılır.
 */
export async function fareKur(): Promise<void> {
  const { style } = document.documentElement;
  let olcek = 0;
  let kaynaklar: { ad: string; resim: HTMLImageElement; x: number; y: number }[] = [];
  let kat = 1;
  const onbellek = new Map<string, string>();
  const verilen = new Map<string, string>();
  const yer = { x: 100, y: 100 };

  const kirp = (tasan: number) => Math.max(0, Math.ceil(tasan / ADIM) * ADIM);
  const yaz = () => {
    for (const { ad, resim, x, y } of kaynaklar) {
      const [sol, ust] = [Math.min(x, kirp(x - yer.x)), Math.min(y, kirp(y - yer.y))];
      const en = BOY - sol - Math.min(BOY - x - 1, kirp(BOY - x - (innerWidth - yer.x)));
      const boy = BOY - ust - Math.min(BOY - y - 1, kirp(BOY - y - (innerHeight - yer.y)));
      const anahtar = `${ad} ${sol} ${ust} ${en} ${boy}`;
      if (verilen.get(ad) === anahtar) continue;
      verilen.set(ad, anahtar);
      let deger = onbellek.get(anahtar);
      if (!deger) {
        const tuval = document.createElement('canvas');
        [tuval.width, tuval.height] = [en * kat, boy * kat];
        tuval.getContext('2d')!.drawImage(resim, -sol * kat, -ust * kat);
        deger = `image-set(url("${tuval.toDataURL()}") ${kat}x) ${x - sol} ${y - ust}, auto`;
        onbellek.set(anahtar, deger);
      }
      style.setProperty(`--fare-${ad}`, deger);
    }
  };
  const yukle = async () => {
    const yeni = devicePixelRatio;
    if (yeni === olcek) return;
    olcek = yeni;
    const boy = BOYLAR.find((b) => b / BOY >= yeni - 0.01) ?? BOYLAR.at(-1)!;
    const gelen = await Promise.all(Object.entries(FARELER).map(async ([ad, dosya]) => {
      const resim = new Image();
      resim.src = gomulu[`../../gorseller/fare/${dosya}_${boy}.png`]!;
      await resim.decode();
      const [x, y] = noktalar[dosya.replace('_parlak', '') as keyof typeof noktalar]['32'] as [number, number];
      return { ad, resim, x, y };
    }));
    if (yeni !== olcek) return;
    kaynaklar = gelen;
    kat = boy / BOY;
    onbellek.clear();
    verilen.clear();
    yaz();
  };
  window.addEventListener('resize', () => void yukle());
  for (const olay of ['pointermove', 'pointerover'] as const) {
    window.addEventListener(olay, ({ clientX, clientY }) => {
      [yer.x, yer.y] = [clientX, clientY];
      yaz();
    }, true);
  }
  await yukle();
}
export const fareAyarla = (acik: boolean) => document.documentElement.classList.toggle('fare', acik);
