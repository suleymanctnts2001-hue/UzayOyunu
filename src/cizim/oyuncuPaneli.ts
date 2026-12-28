import bilgi from '../../gorseller/panel/panel.json';
import type { Goruntu } from '../mantik/oyun';
import type { Aktif } from '../mantik/yetenek';
import ayar from '../veri/serit.json';
import siniflar from '../veri/siniflar.json';
import { boyutlandir, gorselYukle, siluet, tuvalAc } from './gorseller';

export type Yaz = (metin: string, x: number, y: number, boy: number, renk: string) => void;
/** İmlecin altındaki panel parçası. */
export type PanelParcasi = 'tecrube' | 'yetenek0' | 'yetenek1' | 'yetenekler';
type Dolgu = 'can' | 'can_az' | 'kalkan' | 'tecrube';
type Alan = [x: number, y: number, en: number, boy: number];

const AZ_CAN = 0.3;
const PARLAMA = 0.45; // Yetenek kullanılınca parlamanın süresi
const ETKIN_RENGI = '#ff6bf2';
/** Panelden sonra skill kutusuna kadar boşluk, şerit pikseli. */
const ARALIK = 5;

/** Şeridin sol altındaki portre, can, kalkan ve tecrübe paneli ile yanındaki 2 yetenek yuvası. */
export class OyuncuPaneli {
  private can = 1;
  private canIzi = 1;
  /** Kalkanın en son dolduğu miktar, dolgunun tamamı sayılır. */
  private enCokKalkan = 0;
  private parlamalar: Partial<Record<Aktif, number>> = {};
  private portre: { sinif: string; resim: HTMLCanvasElement | null } = { sinif: '', resim: null };

  private constructor(
    private readonly olcek: number,
    private readonly oran: number,
    private readonly kutuOrani: number,
    private readonly panel: HTMLCanvasElement,
    private readonly kutu: HTMLCanvasElement,
    private readonly dolgu: Record<Dolgu, HTMLCanvasElement>,
    private readonly canBeyazi: HTMLCanvasElement,
    private readonly kilit: HTMLCanvasElement,
    private readonly ikonlar: Partial<Record<Aktif, HTMLCanvasElement>>,
  ) {}

  static async yukle(olcek: number, aktifler: readonly Aktif[]): Promise<OyuncuPaneli> {
    const oran = (ayar.panelBoyu * olcek) / bilgi.panel.boyut[1]!;
    const kutuOrani = (ayar.yetenekKutusuBoyu * olcek) / bilgi.skill_kutusu_2.boyut[1]!;
    const yuva = bilgi.skill_kutusu_2.yuva[0]![2]! * kutuOrani;
    const { can, kalkan, tecrube } = bilgi.panel.pencere;
    const kucuk = async (yol: string, en: number) => boyutlandir(await gorselYukle(yol), en);
    const [panel, kutu, d1, d2, d3, d4, kilit, ...ikonlar] = await Promise.all([
      kucuk('panel/panel.png', bilgi.panel.boyut[0]! * oran),
      kucuk('panel/skill_kutusu_2.png', bilgi.skill_kutusu_2.boyut[0]! * kutuOrani),
      kucuk('panel/dolgu_can.png', can[2]! * oran),
      kucuk('panel/dolgu_can_az.png', can[2]! * oran),
      kucuk('panel/dolgu_kalkan.png', kalkan[2]! * oran),
      kucuk('panel/dolgu_tecrube.png', tecrube[2]! * oran),
      kucuk('menu/kilit.png', yuva * 0.62),
      ...aktifler.map(async (id) => [id, await kucuk(`yetenekler/aktif/${id}.png`, yuva)] as const),
    ]);
    return new OyuncuPaneli(olcek, oran, kutuOrani, panel, kutu, { can: d1, can_az: d2, kalkan: d3, tecrube: d4 },
      siluet(d1, '#f2f6ff'), kilit, Object.fromEntries(ikonlar));
  }

  yeniSavas(): void {
    this.can = this.canIzi = 1;
    this.enCokKalkan = 0;
  }
  yetenekKullanildi(id: Aktif): void {
    this.parlamalar[id] = PARLAMA;
  }

  private get ust(): number {
    return Math.round(ayar.yukseklik * this.olcek) - this.panel.height;
  }
  private get kutuSol(): number {
    return this.panel.width + Math.round(ARALIK * this.olcek);
  }
  private get kutuUst(): number {
    return Math.round((ayar.yukseklik - 2) * this.olcek) - this.kutu.height;
  }
  /** Skill kutusunun sağ üst köşesi, durum ikonları yanına dizilir. */
  get kutuKosesi(): { x: number; y: number } {
    return { x: this.kutuSol + this.kutu.width, y: this.kutuUst };
  }
  private yuvaAlani(i: number): Alan {
    const [x, y, en, boy] = bilgi.skill_kutusu_2.yuva[i] as Alan;
    const o = this.kutuOrani;
    return [Math.round(this.kutuSol + x * o), Math.round(this.kutuUst + y * o), Math.round(en * o), Math.round(boy * o)];
  }
  private pencere(ad: keyof typeof bilgi.panel.pencere): Alan {
    const [x, y, en, boy] = bilgi.panel.pencere[ad] as Alan;
    const o = this.oran;
    return [Math.round(x * o), Math.round(this.ust + y * o), en * o, boy * o];
  }

  /** `x` ve `y` tuval pikselidir. */
  parca(x: number, y: number): PanelParcasi | null {
    const icinde = ([sol, ust, en, boy]: Alan, pay = 0) => x >= sol - pay && x <= sol + en + pay && y >= ust - pay && y <= ust + boy + pay;
    if (icinde(this.pencere('tecrube'), 3 * this.olcek)) return 'tecrube';
    if (icinde(this.yuvaAlani(0))) return 'yetenek0';
    if (icinde(this.yuvaAlani(1))) return 'yetenek1';
    return icinde([this.kutuSol, this.kutuUst, this.kutu.width, this.kutu.height]) ? 'yetenekler' : null;
  }

  /** Portre bir kez hazırlanır: koyu daire ve üstten görünen gemi. */
  private portreHazirla(sinif: Goruntu['sinif']): void {
    if (this.portre.sinif === sinif) return;
    this.portre = { sinif, resim: null };
    void gorselYukle(siniflar[sinif].gorselUst).then((kaynak) => {
      const cap = bilgi.panel.portre.yaricap * 2 * this.oran;
      const [tuval, c] = tuvalAc(cap, cap);
      c.fillStyle = '#071025';
      c.beginPath();
      c.arc(cap / 2, cap / 2, cap / 2, 0, Math.PI * 2);
      c.fill();
      const k = (cap * 0.8) / Math.max(kaynak.width, kaynak.height);
      c.drawImage(kaynak, (cap - kaynak.width * k) / 2, (cap - kaynak.height * k) / 2, kaynak.width * k, kaynak.height * k);
      if (this.portre.sinif === sinif) this.portre.resim = tuval;
    });
  }

  /** Dolguyu sıkıştırmadan, soldan kırparak gösterir. */
  private kirp(c: CanvasRenderingContext2D, resim: HTMLCanvasElement, ad: keyof typeof bilgi.panel.pencere, son: number, bas = 0): void {
    const sinirla = (o: number) => Math.round(resim.width * Math.max(0, Math.min(1, o)));
    const [x, y] = this.pencere(ad);
    const [a, b] = [sinirla(bas), sinirla(son)];
    if (b > a) c.drawImage(resim, a, 0, b - a, resim.height, x + a, y, b - a, resim.height);
  }

  ciz(c: CanvasRenderingContext2D, g: Goruntu, saniye: number, dt: number, yaz: Yaz): void {
    const { oran, ust } = this;
    this.portreHazirla(g.sinif);
    const { merkez, yaricap } = bilgi.panel.portre;
    if (this.portre.resim) c.drawImage(this.portre.resim, Math.round((merkez[0]! - yaricap) * oran), Math.round(ust + (merkez[1]! - yaricap) * oran));
    c.drawImage(this.panel, 0, ust);

    this.can += (g.can / g.enCokCan - this.can) * Math.min(1, dt * 12);
    this.canIzi = this.canIzi <= this.can ? this.can : this.canIzi + (this.can - this.canIzi) * Math.min(1, dt * 2.5);
    this.kirp(c, this.canBeyazi, 'can', this.canIzi, this.can);
    const az = this.can < AZ_CAN;
    if (az) c.globalAlpha = 0.72 + 0.28 * Math.sin(saniye * 4);
    this.kirp(c, this.dolgu[az ? 'can_az' : 'can'], 'can', this.can);
    c.globalAlpha = 1;
    this.enCokKalkan = g.kalkan > 0 ? Math.max(this.enCokKalkan, g.kalkan) : 0;
    if (g.kalkan > 0) this.kirp(c, this.dolgu.kalkan, 'kalkan', g.kalkan / this.enCokKalkan);
    this.kirp(c, this.dolgu.tecrube, 'tecrube', g.seviyeYolu);

    const ortala = (ad: 'can' | 'kalkan', metin: string) => {
      const [x, y, en, boy] = this.pencere(ad);
      yaz(metin, x + en / 2, y + boy / 2, 10.5, '#ffffff');
    };
    ortala('can', `${Math.max(0, Math.ceil(g.can))} / ${Math.round(g.enCokCan)}`);
    if (g.kalkan >= 1) ortala('kalkan', String(Math.round(g.kalkan)));
    const { merkez: s } = bilgi.panel.seviye;
    yaz(String(g.seviye), s[0]! * oran, ust + s[1]! * oran, 11, '#ffe9a8');

    c.drawImage(this.kutu, this.kutuSol, this.kutuUst);
    g.yuvalar.forEach((y, i) => this.yuvaCiz(c, g, y, this.yuvaAlani(i), dt, yaz));
  }

  private yuvaCiz(c: CanvasRenderingContext2D, g: Goruntu, y: Goruntu['yuvalar'][number], [x, ust, en, boy]: Alan, dt: number, yaz: Yaz): void {
    const ortaX = x + en / 2;
    const ortaY = ust + boy / 2;
    if (y === 'kilitli') {
      c.drawImage(this.kilit, Math.round(ortaX - this.kilit.width / 2), Math.round(ortaY - this.kilit.height / 2));
      return;
    }
    if (!y) {
      const [kol, kalin] = [en * 0.2, Math.max(1, Math.round(2 * this.olcek))];
      c.fillStyle = '#9fc4e85a';
      c.fillRect(Math.round(ortaX - kol), Math.round(ortaY - kalin / 2), Math.round(kol * 2), kalin);
      c.fillRect(Math.round(ortaX - kalin / 2), Math.round(ortaY - kol), kalin, Math.round(kol * 2));
      return;
    }
    const resim = this.ikonlar[y.id];
    const durum = g.yetenekler.find((a) => a.id === y.id);
    const bekliyor = !!durum && durum.kalan > 0 && !durum.etkin;
    if (resim) c.drawImage(resim, x, ust, en, boy);
    if (bekliyor) {
      c.fillStyle = '#050b1cb8';
      c.fillRect(x, ust, en, boy);
      yaz(String(Math.ceil(durum.saniye)), ortaX, ortaY, 16, '#ffffff');
    } else {
      const kalin = Math.max(1, Math.round(1.5 * this.olcek));
      c.strokeStyle = durum?.etkin ? ETKIN_RENGI : '#ffc64a';
      c.lineWidth = kalin;
      c.strokeRect(x + kalin / 2, ust + kalin / 2, en - kalin, boy - kalin);
    }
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
