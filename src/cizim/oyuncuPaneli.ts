import type { Goruntu } from '../mantik/oyun';
import type { Aktif } from '../mantik/yetenek';
import ayar from '../veri/serit.json';
import { boyutlandir, egik, gorselYukle, tuvalAc } from './gorseller';

export type Yaz = (metin: string, x: number, y: number, boy: number, renk: string, hiza?: CanvasTextAlign, kenar?: number) => void;
/** İmlecin altındaki panel parçası. */
export type PanelParcasi = 'tecrube' | 'yetenek0' | 'yetenek1' | 'yetenekler';

const AZ_CAN = 0.3;
const PARLAMA = 0.45; // Yetenek kullanılınca parlamanın süresi
const ETKIN_RENGI = '#ff6bf2';
const NEON = '#4cc3ff';

// Ölçüler şerit pikselidir. Çubuğun sol yanı can ve yetenekler için biraz yükselir.
const UST = 184;
const YUKSEK = 172;
type Egik = readonly [x: number, y: number, en: number, boy: number, kayma: number];
const CAN: Egik = [54, 179, 232, 21, 9];
const TECRUBE: Egik = [52, 206, 232, 6, 3];
const YUVALAR: readonly Egik[] = [[302, 177, 35, 36, 9], [348, 177, 35, 36, 9]];
const AYRAC_X = [416, 662];

/** Şeridin altındaki neon çubuk: seviye, can, kalkan, tecrübe ve 2 yetenek yuvası. Hepsi kodla çizilir. */
export class OyuncuPaneli {
  private can = 1;
  private canIzi = 1;
  /** Kalkanın en son dolduğu miktar, çizginin tamamı sayılır. */
  private enCokKalkan = 0;
  private parlamalar: Partial<Record<Aktif, number>> = {};
  private readonly zemin: HTMLCanvasElement;

  private constructor(
    private readonly olcek: number,
    private readonly kilit: HTMLCanvasElement,
    private readonly ikonlar: Partial<Record<Aktif, HTMLCanvasElement>>,
    private readonly lvl: string,
  ) {
    this.zemin = zeminCiz(olcek);
  }

  static async yukle(olcek: number, aktifler: Partial<Record<Aktif, string>>, lvl: string): Promise<OyuncuPaneli> {
    const yuva = (YUVALAR[0]![2] + YUVALAR[0]![4]) * olcek;
    const [kilit, ...ikonlar] = await Promise.all([
      gorselYukle('menu/kilit.png').then((g) => boyutlandir(g, yuva * 0.5)),
      ...Object.entries(aktifler).map(async ([id, yol]) => [id, boyutlandir(await gorselYukle(yol), yuva)] as const),
    ]);
    return new OyuncuPaneli(olcek, kilit, Object.fromEntries(ikonlar), lvl);
  }

  yeniSavas(): void {
    this.can = this.canIzi = 1;
    this.enCokKalkan = 0;
  }
  yetenekKullanildi(id: Aktif): void {
    this.parlamalar[id] = PARLAMA;
  }

  /** Durum ikonları çubuğun üstüne, soldan dizilir. */
  get durumYeri(): { x: number; y: number } {
    return { x: 8 * this.olcek, y: (YUKSEK - 20) * this.olcek };
  }

  private yol([x, y, en, boy, kayma]: Egik, ic = 0): Path2D {
    return egik(this.olcek, x + ic, y + ic, en - 2 * ic, boy - 2 * ic, kayma * ((boy - 2 * ic) / boy));
  }

  /** `x` ve `y` tuval pikselidir. */
  parca(x: number, y: number): PanelParcasi | null {
    const o = this.olcek;
    const icinde = ([sol, ust, en, boy, kayma]: Egik, pay = 0) =>
      x >= (sol - pay) * o && x <= (sol + en + kayma + pay) * o && y >= (ust - pay) * o && y <= (ust + boy + pay) * o;
    if (icinde(TECRUBE, 3)) return 'tecrube';
    if (icinde(YUVALAR[0]!)) return 'yetenek0';
    if (icinde(YUVALAR[1]!)) return 'yetenek1';
    return null;
  }

  /** Eğik barı soldan `oran` kadar doldurur. Ucu da eğiktir. */
  private doldur(c: CanvasRenderingContext2D, [x, y, en, boy, kayma]: Egik, oran: number, renk: string | CanvasGradient): void {
    const dolu = en * Math.max(0, Math.min(1, oran));
    if (dolu <= 0) return;
    c.fillStyle = renk;
    c.fill(egik(this.olcek, x, y, dolu, boy, kayma));
  }

  private dikey(c: CanvasRenderingContext2D, y: number, boy: number, ...renkler: string[]): CanvasGradient {
    const g = c.createLinearGradient(0, y * this.olcek, 0, (y + boy) * this.olcek);
    renkler.forEach((r, i) => g.addColorStop(i / (renkler.length - 1), r));
    return g;
  }

  ciz(c: CanvasRenderingContext2D, g: Goruntu, saniye: number, dt: number, yaz: Yaz): void {
    const o = this.olcek;
    c.drawImage(this.zemin, 0, 0);
    yaz(this.lvl, 26 * o, 193 * o, 9, '#8fc7ff');
    yaz(String(g.seviye), 26 * o, 207 * o, 18, '#ffe9a8');

    this.can += (g.can / g.enCokCan - this.can) * Math.min(1, dt * 12);
    this.canIzi = this.canIzi <= this.can ? this.can : this.canIzi + (this.can - this.canIzi) * Math.min(1, dt * 2.5);
    const az = this.can < AZ_CAN;
    const [cx, cy, cen, cboy, ck] = CAN;
    const ic: Egik = [cx + 2.5, cy + 2, cen - 5, cboy - 4, ck - 1.5];
    c.fillStyle = '#02060f';
    c.fill(this.yol(CAN));
    this.doldur(c, ic, this.canIzi, '#f2f6ff');
    this.doldur(c, ic, this.can, az ? this.dikey(c, ic[1], ic[3], '#ffb0a2', '#ff5a4a', '#a81713') : this.dikey(c, ic[1], ic[3], '#a8ffc6', '#35d873', '#0d7a3e'));
    // Kalkan, can barının altını kaplayan parlak çizgidir.
    this.enCokKalkan = g.kalkan > 0 ? Math.max(this.enCokKalkan, g.kalkan) : 0;
    if (g.kalkan > 0) this.doldur(c, [ic[0], cy + cboy - 7, ic[2], 5, 2.2], g.kalkan / this.enCokKalkan, '#5fd8ff');
    c.lineWidth = Math.max(1, 1.3 * o);
    c.strokeStyle = az ? `rgba(255, 90, 77, ${0.65 + 0.35 * Math.sin(saniye * 5)})` : NEON;
    c.stroke(this.yol(CAN));
    const can = `${Math.min(Math.round(g.enCokCan), Math.max(0, Math.ceil(g.can)))} / ${Math.round(g.enCokCan)}`;
    yaz(g.kalkan >= 1 ? `${can}  +${Math.round(g.kalkan)}` : can, (cx + (cen + ck) / 2) * o, (cy + cboy / 2 + 0.5) * o, 12, '#ffffff');

    c.fillStyle = '#02060f';
    c.fill(this.yol(TECRUBE));
    const mor = c.createLinearGradient(TECRUBE[0] * o, 0, (TECRUBE[0] + TECRUBE[2]) * o, 0);
    mor.addColorStop(0, '#7a35e8');
    mor.addColorStop(1, '#e2a0ff');
    this.doldur(c, TECRUBE, g.seviyeYolu, mor);

    g.yuvalar.forEach((y, i) => this.yuvaCiz(c, g, y, YUVALAR[i]!, dt, yaz));
  }

  private yuvaCiz(c: CanvasRenderingContext2D, g: Goruntu, y: Goruntu['yuvalar'][number], alan: Egik, dt: number, yaz: Yaz): void {
    const o = this.olcek;
    const [x, ust, en, boy, kayma] = alan;
    const [ortaX, ortaY] = [(x + (en + kayma) / 2) * o, (ust + boy / 2) * o];
    const yol = this.yol(alan);
    const kenar = (renk: string, kalin: number) => {
      c.strokeStyle = renk;
      c.lineWidth = Math.max(1, kalin * o);
      c.stroke(yol);
    };
    c.fillStyle = '#02060f';
    c.fill(yol);
    if (y === 'kilitli' || !y) {
      if (y) c.drawImage(this.kilit, Math.round(ortaX - this.kilit.width / 2), Math.round(ortaY - this.kilit.height / 2));
      else yaz('+', ortaX, ortaY, 18, '#6f93bd');
      return kenar('#2f5c91', 1.3);
    }
    const resim = this.ikonlar[y.id];
    const durum = g.yetenekler.find((a) => a.id === y.id);
    const bekliyor = !!durum && durum.kalan > 0 && !durum.etkin;
    c.save();
    c.clip(yol);
    if (resim) c.drawImage(resim, Math.round(ortaX - resim.width / 2), Math.round(ortaY - resim.height / 2));
    if (bekliyor) {
      // Karartma, bekleme bittikçe yukarıdan aşağı açılır.
      const kalan = boy * Math.min(1, durum.kalan);
      c.fillStyle = '#050b1c40';
      c.fill(yol);
      c.fillStyle = '#050b1c80';
      c.fillRect(x * o, (ust + boy - kalan) * o, (en + kayma) * o, kalan * o);
    }
    const parlama = this.parlamalar[y.id] ?? 0;
    if (parlama > 0) {
      c.globalAlpha = (parlama / PARLAMA) * 0.85;
      c.fillStyle = '#ffffff';
      c.fill(yol);
      this.parlamalar[y.id] = parlama - dt;
    }
    c.restore();
    if (bekliyor) {
      yaz(String(Math.ceil(durum.saniye)), ortaX, ortaY + o, 16, '#ffffff');
      return kenar('#3a6ea5', 1.3);
    }
    const renk = durum?.etkin ? ETKIN_RENGI : '#ffc64a';
    kenar(`${renk}38`, 6); // Işıma
    kenar(renk, 2);
  }
}

/** Çubuğun değişmeyen kısmı bir kez çizilir: cam gövde, neon üst kenar, ayraçlar. */
function zeminCiz(o: number): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(ayar.genislik * o, ayar.yukseklik * o);
  const ust = () => {
    c.beginPath();
    for (const [x, y] of [[-4, UST], [40, UST], [52, YUKSEK], [398, YUKSEK], [412, UST], [ayar.genislik + 4, UST]] as const) c.lineTo(x * o, y * o);
  };
  const cam = c.createLinearGradient(0, YUKSEK * o, 0, ayar.yukseklik * o);
  cam.addColorStop(0, '#1b4a86f2');
  cam.addColorStop(0.45, '#0b2248f2');
  cam.addColorStop(1, '#050d20f8');
  ust();
  c.lineTo((ayar.genislik + 4) * o, (ayar.yukseklik + 4) * o);
  c.lineTo(-4 * o, (ayar.yukseklik + 4) * o);
  c.closePath();
  c.fillStyle = cam;
  c.fill();
  ust();
  c.strokeStyle = NEON;
  c.lineWidth = 2 * o;
  c.shadowColor = NEON;
  c.shadowBlur = 7 * o;
  c.stroke();
  c.shadowBlur = 0;
  c.fillStyle = `${NEON}40`;
  for (const x of AYRAC_X) for (let i = 0; i < 2; i++) c.fill(egik(o, x + i * 8, UST + 6, 3.5, 25, 7));
  return tuval;
}
