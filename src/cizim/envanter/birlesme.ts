import Y from '../../../gorseller/uretim/yerlesim.json';
import { sarsintiKaymasi } from '../skillEfektleri';
import { gorselYukle, tuvalAc } from '../gorseller';
import { makineGorseli } from './el';

/*
 * Üretim makinesinin iki canlandırması (`dokuman/ARAYUZ.md` 5). Yalnızca gösterir: sonuç başlamadan önce belirlenip kaydedilmiştir.
 * Sarsıntı bu tuvalin içinde kalır, yazı ve düğmeler sabittir.
 */
const [MX, MY, EN, BOY] = Y.makine as [number, number, number, number];
const YUVA = Y.yuvalar.map(([x, y, b]) => ({ x: x! - MX + b! / 2, y: y! - MY + b! / 2 }));
const [CX, CY] = [Y.birlesme_merkez[0]! - MX, Y.birlesme_merkez[1]! - MY];
const AGIZ = Y.boru_agzi.map(([x, y]) => ({ x: x! - MX, y: y! - MY }));
const BORU_BASI = 259; // Boruların makineden çıktığı yer
const KARE = 320;

/** Bölümlerin süresi, saniye. Gerilim yalnızca şanslı basamaklarda oynar, bitene kadar sonuç belli olmaz. */
export type Bolum = 'akis' | 'gerilim' | 'parla' | 'acilis' | 'patla' | 'titre';
const SURE: Record<Bolum, number> = { akis: 1.35, gerilim: 1, parla: 0.75, acilis: 0.65, patla: 0.85, titre: 0.3 };
export const bolumSirasi = (sansli: boolean, oldu: boolean): Bolum[] =>
  ['akis', ...(sansli ? ['gerilim' as const] : []), ...(oldu ? ['parla' as const, 'acilis' as const] : ['patla' as const, 'titre' as const])];
/** `gecen` saniyede hangi bölümün neresinde (0-1)? Bittiyse null. */
export function bolumdeki(sira: readonly Bolum[], gecen: number): { bolum: Bolum; t: number } | null {
  for (const bolum of sira) {
    if (gecen < SURE[bolum]) return { bolum, t: gecen / SURE[bolum] };
    gecen -= SURE[bolum];
  }
  return null;
}

/** `birlesme_8kare.png` kareleri: [kare, boy, ışık, kırmızı mı]. */
type EfektKaresi = readonly [number, number, number, boolean?];
const GERILIM: readonly EfektKaresi[] = [[2, 150, 0.25], [3, 130, 0.3], [3, 150, 0.35, true], [3, 140, 0.4], [3, 165, 0.45, true], [3, 150, 0.5, true], [3, 175, 0.55], [3, 150, 0.6, true], [3, 120, 0.65, true], [3, 85, 0.7, true]];
const PARLA: readonly EfektKaresi[] = [[2, 150, 0.2], [2, 140, 0.3], [3, 150, 0.5], [3, 120, 0.7], [4, 210, 1], [4, 300, 1.1]];
const ACILIS: readonly EfektKaresi[] = [[5, 200, 0], [5, 260, 0], [6, 240, 0], [6, 260, 0], [7, 260, 0]];
const PATLA: readonly EfektKaresi[] = [[4, 150, 0.7, true], [5, 190, 0.5, true], [5, 240, 0.3, true], [6, 230, 0.1, true], [6, 250, 0, true], [6, 260, 0, true], [7, 260, 0, true], [7, 265, 0, true], [7, 270, 0, true]];
const TITRE = [0.4, 0, 0.3];
const KIRMIZI: Renk = [255, 60, 50];
const DUMAN: Renk = [170, 120, 120];
type Renk = [number, number, number];
const coz = (renk: string) => [1, 3, 5].map((i) => parseInt(renk.slice(i, i + 2), 16)) as Renk;

const secKare = <T>(liste: readonly T[], t: number) => liste[Math.min(liste.length - 1, Math.floor(t * liste.length))]!;

/** Efekt karelerini renge boyar, parlak ortası beyaz kalır. */
function boya(resim: HTMLImageElement, [r, g, b]: Renk): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(resim.width, resim.height);
  c.drawImage(resim, 0, 0);
  const veri = c.getImageData(0, 0, tuval.width, tuval.height);
  const p = veri.data;
  const acik = (x: number) => 255 - (255 - x) * 0.75;
  const [R, G, B] = [acik(r), acik(g), acik(b)];
  for (let i = 0; i < p.length; i += 4) {
    const a = p[i + 3]!;
    const beyaz = Math.min(1, Math.max(0, (a - 150) * 2.2) / 255);
    p[i] = R + (255 - R) * beyaz;
    p[i + 1] = G + (255 - G) * beyaz;
    p[i + 2] = B + (255 - B) * beyaz;
  }
  c.putImageData(veri, 0, 0);
  return tuval;
}

/** Makinenin yalnızca ışıkları: koyu zemin çıkınca parlatma zemini aydınlatmaz. */
function isiklar(makine: HTMLImageElement): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(makine.width, makine.height);
  c.drawImage(makine, 0, 0);
  c.globalCompositeOperation = 'difference';
  c.fillStyle = '#071126';
  c.fillRect(0, 0, tuval.width, tuval.height);
  return tuval;
}

export interface BirlesmeBilgisi {
  /** Konan eşya ve kristallerin görselleri, yuva sırasıyla. */
  gorseller: string[];
  hedef: number;
  /** Konanın ve hedefin nadirlik rengi. */
  renk: string;
  hedefRengi: string;
  sansli: boolean;
  oldu: boolean;
  sarsinti: boolean;
  /** Sonuç ekranda görünebilir. */
  acil(): void;
  bitti(): void;
}

export class Birlesme {
  readonly tuval: HTMLCanvasElement;
  private readonly c: CanvasRenderingContext2D;
  private bas = 0;
  private istek = 0;
  private acildi = false;
  private bitmis = false;
  private readonly parcalar: { i: number; q: number; aci: number; hiz: number; don: number }[];

  private constructor(
    private readonly b: BirlesmeBilgisi, private readonly esyalar: HTMLImageElement[],
    private readonly makine: HTMLImageElement, private readonly kirmizi: HTMLImageElement,
    private readonly isik: HTMLCanvasElement, private readonly kirmiziIsik: HTMLCanvasElement,
    private readonly efekt: HTMLCanvasElement, private readonly kirmiziEfekt: HTMLCanvasElement, private readonly duman: HTMLCanvasElement,
  ) {
    const olcek = Math.min(3, window.devicePixelRatio || 1);
    [this.tuval, this.c] = tuvalAc(EN * olcek, BOY * olcek);
    this.c.scale(this.tuval.width / EN, this.tuval.height / BOY);
    this.parcalar = esyalar.flatMap((_, i) => [0, 1, 2, 3].map((q) => ({ i, q, aci: Math.random() * 2 * Math.PI, hiz: 7 + Math.random() * 8, don: (Math.random() - 0.5) * 0.87 })));
  }

  static async kur(b: BirlesmeBilgisi): Promise<Birlesme> {
    const [makine, kirmizi, efekt, ...esyalar] = await Promise.all([makineGorseli(b.hedef), makineGorseli(5), 'uretim/birlesme_8kare.png', ...b.gorseller].map(gorselYukle));
    return new Birlesme(b, esyalar, makine!, kirmizi!, isiklar(makine!), isiklar(kirmizi!), boya(efekt!, coz(b.hedefRengi)), boya(efekt!, KIRMIZI), boya(efekt!, DUMAN));
  }

  baslat(): void {
    this.bas = performance.now();
    const adim = () => {
      this.ciz((performance.now() - this.bas) / 1000);
      if (!this.bitmis) this.istek = requestAnimationFrame(adim);
    };
    adim();
  }

  /** Basınca sonuca atlar. */
  atla = (): void => {
    if (this.bitmis) return;
    this.durdur();
    if (!this.acildi) this.b.acil();
    this.b.bitti();
  };
  durdur(): void {
    this.bitmis = true;
    cancelAnimationFrame(this.istek);
  }

  private ciz(gecen: number): void {
    const { c, b } = this;
    const an = bolumdeki(bolumSirasi(b.sansli, b.oldu), gecen);
    if (!an) return this.atla();
    const { bolum, t } = an;
    c.clearRect(0, 0, EN, BOY);
    if (bolum === 'acilis') {
      // Makine ve çıkan eşya altta, sayfanın kendisinde durur
      if (!this.acildi) {
        this.acildi = true;
        b.acil();
      }
      return this.efektCiz(secKare(ACILIS, t));
    }
    c.save();
    if (b.sarsinti && (bolum === 'gerilim' || bolum === 'patla')) {
      const guc = bolum === 'gerilim' ? 1 + t * 4.5 : 6 * (1 - t);
      const { x, y } = sarsintiKaymasi(gecen, { guc, sure: 1e6 });
      c.translate(x, y);
    }
    const kare = bolum === 'gerilim' ? secKare(GERILIM, t) : bolum === 'parla' ? secKare(b.sansli ? PARLA.slice(4) : PARLA, t) : bolum === 'patla' ? secKare(PATLA, t) : null;
    const kirmizi = bolum === 'titre' || !!kare?.[3];
    this.makineCiz(kirmizi, bolum === 'titre' ? secKare(TITRE, t) : (kare?.[2] ?? 0));
    if (bolum === 'akis') this.akis(t);
    if (kare) this.efektCiz(kare, bolum === 'patla' && t > 0.55);
    if (bolum === 'patla') this.dagil(t * 9);
    c.restore();
  }

  private makineCiz(kirmizi: boolean, isik: number): void {
    const { c } = this;
    c.drawImage(kirmizi ? this.kirmizi : this.makine, 0, 0, EN, BOY);
    if (isik <= 0) return;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = Math.min(1, isik * 0.8);
    c.drawImage(kirmizi ? this.kirmiziIsik : this.isik, 0, 0, EN, BOY);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  private efektCiz([kare, boy, , kirmizi]: EfektKaresi, duman = false): void {
    this.c.drawImage(duman ? this.duman : kirmizi ? this.kirmiziEfekt : this.efekt, kare * KARE, 0, KARE, KARE, CX - boy / 2, CY - boy / 2, boy, boy);
  }

  /** Eşyalar borulardan reaktöre akar, borulara yakın olan önce gider. */
  private akis(t: number): void {
    const { c } = this;
    const k = t * 13;
    if (k > 4) this.efektCiz([Math.min(2, Math.floor(k / 5)), 130, 0]);
    this.esyalar.forEach((resim, i) => {
      const yol = Math.min(1, Math.max(0, (k - (2 - (i % 3)) * 1.3 - Math.floor(i / 3) * 0.5) / 8.5));
      if (yol >= 1) return;
      const agiz = AGIZ[Math.floor(i / 3)]!;
      const duraklar = [YUVA[i]!, { x: BORU_BASI, y: agiz.y }, agiz, { x: CX, y: CY }];
      const s = yol * 3;
      const j = Math.floor(s);
      const [p, q] = [duraklar[j]!, duraklar[j + 1]!];
      const [x, y] = [p.x + (q.x - p.x) * (s - j), p.y + (q.y - p.y) * (s - j)];
      const boy = 44 - 24 * yol;
      c.globalAlpha = 1 - 0.35 * yol;
      const hale = c.createRadialGradient(x, y, 0, x, y, boy * 0.65);
      hale.addColorStop(0, `${this.b.renk}90`);
      hale.addColorStop(1, `${this.b.renk}00`);
      c.fillStyle = hale;
      c.fillRect(x - boy, y - boy, boy * 2, boy * 2);
      sigdir(c, resim, x, y, boy);
      c.globalAlpha = 1;
    });
  }

  /** Konan eşyaların kendi resimleri dörde bölünüp dönerek dağılır. */
  private dagil(k: number): void {
    const { c } = this;
    c.globalAlpha = Math.max(0, 1 - k / 8.5);
    for (const { i, q, aci, hiz, don } of this.parcalar) {
      const resim = this.esyalar[i]!;
      const uzak = hiz * k * (1 - 0.035 * k) + 6;
      const olcek = 40 / Math.max(resim.width, resim.height);
      const [w, h] = [resim.width / 2, resim.height / 2];
      c.save();
      c.translate(CX + Math.cos(aci) * uzak, CY + Math.sin(aci) * uzak * 0.8 + 0.55 * k * k);
      c.rotate(don * k);
      c.drawImage(resim, (q % 2) * w, Math.floor(q / 2) * h, w, h, (-w * olcek) / 2, (-h * olcek) / 2, w * olcek, h * olcek);
      c.restore();
    }
    c.globalAlpha = 1;
  }
}

function sigdir(c: CanvasRenderingContext2D, resim: HTMLImageElement, x: number, y: number, boy: number): void {
  const olcek = boy / Math.max(resim.width, resim.height);
  c.drawImage(resim, x - (resim.width * olcek) / 2, y - (resim.height * olcek) / 2, resim.width * olcek, resim.height * olcek);
}
