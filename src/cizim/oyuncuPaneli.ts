import type { Goruntu } from '../mantik/oyun';
import type { Aktif } from '../mantik/yetenek';
import ayar from '../veri/serit.json';
import siniflar from '../veri/siniflar.json';
import { boyutlandir, cerceveYolu, gorselYukle } from './gorseller';

export type Yaz = (metin: string, x: number, y: number, boy: number, renk: string, hiza?: CanvasTextAlign) => void;
/** İmlecin altındaki panel parçası. */
export type PanelParcasi = 'tecrube' | 'yetenek0' | 'yetenek1' | 'yetenekler';
type Alan = [x: number, y: number, en: number, boy: number];

const AZ_CAN = 0.3;
const PARLAMA = 0.45; // Yetenek kullanılınca parlamanın süresi
const ETKIN_RENGI = '#ff6bf2';
const NEON = '#4cc3ff';

// Ölçüler şerit pikselidir. Panel tek parça ince bir çubuktur: portre, barlar, 2 yetenek.
const EN = 282;
const BOY = 48;
const SOL = 7;
const UST = ayar.yukseklik - BOY - 7;
const PORTRE: Alan = [SOL + 5, UST + 5, 38, 38];
const CAN: Alan = [SOL + 50, UST + 8, 142, 18];
const TECRUBE: Alan = [SOL + 78, UST + 33, 114, 5];
const YUVALAR: readonly Alan[] = [[SOL + 200, UST + 6, 36, 36], [SOL + 241, UST + 6, 36, 36]];

/** Şeridin sol altındaki portre, can, kalkan, tecrübe ve 2 yetenek yuvası. Hepsi kodla çizilir. */
export class OyuncuPaneli {
  private can = 1;
  private canIzi = 1;
  /** Kalkanın en son dolduğu miktar, çizginin tamamı sayılır. */
  private enCokKalkan = 0;
  private parlamalar: Partial<Record<Aktif, number>> = {};
  private portre: { sinif: string; resim: HTMLCanvasElement | null } = { sinif: '', resim: null };
  private readonly zemin: Path2D;

  private constructor(
    private readonly olcek: number,
    private readonly kilit: HTMLCanvasElement,
    private readonly ikonlar: Partial<Record<Aktif, HTMLCanvasElement>>,
  ) {
    this.zemin = cerceveYolu(EN * olcek, BOY * olcek, 9 * olcek, olcek);
  }

  static async yukle(olcek: number, aktifler: readonly Aktif[]): Promise<OyuncuPaneli> {
    const yuva = YUVALAR[0]![2] * olcek;
    const [kilit, ...ikonlar] = await Promise.all([
      gorselYukle('menu/kilit.png').then((g) => boyutlandir(g, yuva * 0.6)),
      ...aktifler.map(async (id) => [id, boyutlandir(await gorselYukle(`yetenekler/aktif/${id}.png`), yuva)] as const),
    ]);
    return new OyuncuPaneli(olcek, kilit, Object.fromEntries(ikonlar));
  }

  yeniSavas(): void {
    this.can = this.canIzi = 1;
    this.enCokKalkan = 0;
  }
  yetenekKullanildi(id: Aktif): void {
    this.parlamalar[id] = PARLAMA;
  }

  /** Durum ikonları panelin üstüne, soldan dizilir. */
  get durumYeri(): { x: number; y: number } {
    return { x: (SOL + 2) * this.olcek, y: (UST - 24) * this.olcek };
  }

  /** Tuval pikseline çevirir. */
  private px([x, y, en, boy]: Alan): Alan {
    const o = this.olcek;
    return [Math.round(x * o), Math.round(y * o), Math.round(en * o), Math.round(boy * o)];
  }

  /** `x` ve `y` tuval pikselidir. */
  parca(x: number, y: number): PanelParcasi | null {
    const icinde = (alan: Alan, pay = 0) => {
      const [sol, ust, en, boy] = this.px(alan);
      return x >= sol - pay && x <= sol + en + pay && y >= ust - pay && y <= ust + boy + pay;
    };
    if (icinde(TECRUBE, 4 * this.olcek)) return 'tecrube';
    if (icinde(YUVALAR[0]!)) return 'yetenek0';
    if (icinde(YUVALAR[1]!)) return 'yetenek1';
    return null;
  }

  private portreHazirla(sinif: Goruntu['sinif']): void {
    if (this.portre.sinif === sinif) return;
    this.portre = { sinif, resim: null };
    void gorselYukle(siniflar[sinif].gorselUst).then((g) => {
      const k = (PORTRE[3] - 4) / Math.max(g.width, g.height);
      if (this.portre.sinif === sinif) this.portre.resim = boyutlandir(g, g.width * k * this.olcek);
    });
  }

  /** Koyu yuva içinde soldan dolan bar. */
  private bar(c: CanvasRenderingContext2D, alan: Alan, oran: number, renkler: readonly [string, string], iz = 0): void {
    const [x, y, en, boy] = this.px(alan);
    const son = (o: number) => Math.round(en * Math.max(0, Math.min(1, o)));
    c.fillStyle = '#02060f';
    c.fillRect(x, y, en, boy);
    c.fillStyle = '#f2f6ff';
    c.fillRect(x, y, son(iz), boy);
    const dolgu = c.createLinearGradient(0, y, 0, y + boy);
    dolgu.addColorStop(0, renkler[0]);
    dolgu.addColorStop(1, renkler[1]);
    c.fillStyle = dolgu;
    c.fillRect(x, y, son(oran), boy);
  }

  private kenar(c: CanvasRenderingContext2D, alan: Alan, renk: string, kalinlik = 1): void {
    const [x, y, en, boy] = this.px(alan);
    const kalin = Math.max(1, Math.round(kalinlik * this.olcek));
    c.strokeStyle = renk;
    c.lineWidth = kalin;
    c.strokeRect(x + kalin / 2, y + kalin / 2, en - kalin, boy - kalin);
  }

  ciz(c: CanvasRenderingContext2D, g: Goruntu, saniye: number, dt: number, yaz: Yaz): void {
    const o = this.olcek;
    this.portreHazirla(g.sinif);
    c.save();
    c.translate(Math.round(SOL * o), Math.round(UST * o));
    c.fillStyle = '#060e22d9';
    c.fill(this.zemin);
    c.strokeStyle = '#2f7fbe';
    c.lineWidth = Math.max(1, 1.2 * o);
    c.stroke(this.zemin);
    c.restore();

    const [px, py, pen, pboy] = this.px(PORTRE);
    c.fillStyle = '#10264d';
    c.fillRect(px, py, pen, pboy);
    const { resim } = this.portre;
    if (resim) c.drawImage(resim, Math.round(px + (pen - resim.width) / 2), Math.round(py + (pboy - resim.height) / 2));
    this.kenar(c, PORTRE, NEON);

    this.can += (g.can / g.enCokCan - this.can) * Math.min(1, dt * 12);
    this.canIzi = this.canIzi <= this.can ? this.can : this.canIzi + (this.can - this.canIzi) * Math.min(1, dt * 2.5);
    const az = this.can < AZ_CAN;
    this.bar(c, CAN, this.can, az ? ['#ff7a6b', '#b3201c'] : ['#5fe68a', '#168a49'], this.canIzi);
    // Kalkan, can barının altını kaplayan parlak çizgidir.
    this.enCokKalkan = g.kalkan > 0 ? Math.max(this.enCokKalkan, g.kalkan) : 0;
    if (g.kalkan > 0) {
      const [x, y, en] = CAN;
      const [sx, sy, sen, sboy] = this.px([x, y + CAN[3] - 5, en * Math.min(1, g.kalkan / this.enCokKalkan), 5]);
      c.fillStyle = '#5fd8ff';
      c.fillRect(sx, sy, sen, sboy);
    }
    this.kenar(c, CAN, az ? `rgba(255, 90, 77, ${0.65 + 0.35 * Math.sin(saniye * 5)})` : '#3a6ea5');
    const [cx, cy, cen, cboy] = CAN;
    const can = `${Math.max(0, Math.ceil(g.can))} / ${Math.round(g.enCokCan)}`;
    yaz(g.kalkan >= 1 ? `${can}  +${Math.round(g.kalkan)}` : can, (cx + cen / 2) * o, (cy + cboy / 2 + 0.5) * o, 11, '#ffffff');

    yaz(String(g.seviye), (cx + 1) * o, (TECRUBE[1] + 3) * o, 13, '#ffe9a8', 'left');
    this.bar(c, TECRUBE, g.seviyeYolu, ['#d88bff', '#8a3ff0']);

    g.yuvalar.forEach((y, i) => this.yuvaCiz(c, g, y, YUVALAR[i]!, dt, yaz));
  }

  private yuvaCiz(c: CanvasRenderingContext2D, g: Goruntu, y: Goruntu['yuvalar'][number], alan: Alan, dt: number, yaz: Yaz): void {
    const [x, ust, en, boy] = this.px(alan);
    const [ortaX, ortaY] = [x + en / 2, ust + boy / 2];
    c.fillStyle = '#02060f';
    c.fillRect(x, ust, en, boy);
    if (y === 'kilitli' || !y) {
      if (y) c.drawImage(this.kilit, Math.round(ortaX - this.kilit.width / 2), Math.round(ortaY - this.kilit.height / 2));
      else yaz('+', ortaX, ortaY, 18, '#6f93bd');
      return this.kenar(c, alan, '#27466f');
    }
    const resim = this.ikonlar[y.id];
    const durum = g.yetenekler.find((a) => a.id === y.id);
    const bekliyor = !!durum && durum.kalan > 0 && !durum.etkin;
    if (resim) c.drawImage(resim, x, ust, en, boy);
    if (bekliyor) {
      // Karartma, bekleme bittikçe yukarıdan aşağı açılır.
      const kalan = Math.round(boy * Math.min(1, durum.kalan));
      c.fillStyle = '#050b1c40';
      c.fillRect(x, ust, en, boy);
      c.fillStyle = '#050b1c80';
      c.fillRect(x, ust + boy - kalan, en, kalan);
      yaz(String(Math.ceil(durum.saniye)), ortaX, ortaY + 1, 16, '#ffffff');
    }
    this.kenar(c, alan, bekliyor ? '#3a6ea5' : durum?.etkin ? ETKIN_RENGI : '#ffc64a', bekliyor ? 1 : 2);
    const parlama = this.parlamalar[y.id] ?? 0;
    if (parlama > 0) {
      c.globalAlpha = (parlama / PARLAMA) * 0.85;
      c.fillStyle = '#ffffff';
      c.fillRect(x, ust, en, boy);
      c.globalAlpha = 1;
      this.parlamalar[y.id] = parlama - dt;
    }
  }
}
