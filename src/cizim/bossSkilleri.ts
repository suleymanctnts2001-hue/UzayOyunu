import type { BossOlayi, BossSkilli, Kademe } from '../mantik/bossSavasi';
import type { Goruntu } from '../mantik/oyun';
import efektler from '../../gorseller/boss_efektleri/efektler.json';
import veri from '../veri/bosslar.json';
import ayar from '../veri/serit.json';
import { boyutlandir, gorselYukle, onYuz, siluet, tuvalAc } from './gorseller';
import type { Nokta } from './skillEfektleri';

type C = CanvasRenderingContext2D;
type Atis = Extract<BossOlayi, { tur: 'bossAtisi' }> & { bas: number };
interface Resim {
  s: BossSkilli;
  resim: HTMLCanvasElement;
  /** Işın gibi uzayanların beyaz hâli, vuruşta parlar. */
  beyaz: HTMLCanvasElement | null;
}
/** Çizim sırası: `dip` bossun arkası, `arka` gemilerin arkası, `on` hepsinin önü. */
export type BossKati = 'dip' | 'arka' | 'on';
/** Alt çubuğun üstünde kalan savaş alanı. Efektler ve boss buna sığar. */
export const ALAN = 182;
/** Çağrılanların çıktığı kapının ortası, bossun hemen önü. */
export const KAPI_X = 556;
const KAPI_BOYU = 70;
/** Görseli sola aşağı eğik olanlar yukarıdan gelir. */
const YUKARIDAN = new Set(['demirdis_2', 'alev_titani_2', 'kor_akrep_nihai', 'dikenli_avci_2', 'bosluk_efendisi_2']);
/** Yerden çıkanlar savaş alanının tabanına basar. */
const YERDEN = new Set(['kristal_dev_nihai', 'kor_tasiyici_nihai']);
const GOZ = 'bin_goz_2'; // Akmaz, ortada açılıp solar
const COKLU = [{ dy: 0, kat: 1 }, { dy: -36, kat: 0.76 }, { dy: 32, kat: 0.88 }];
const BEKLEME = 0.22; // Hedefte açılanın tam boyda durduğu süre
const SOLMA = 0.18;
const KIRILMA = 0.5;
const yumusak = (p: number) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 3;

/** Bossun üç skilinin görselleri. Yalnızca olayların söylediğini çizer. */
export class BossSkilleri {
  private atislar: Atis[] = [];
  private kalkan: { kademe: Kademe; bas: number } | null = null;
  private kirilan: { kademe: Kademe; bas: number } | null = null;

  private constructor(private readonly r: readonly Resim[], private readonly olcek: number) {}

  /** Bütün görseller savaştan önce ekran boyunda hazırlanır. */
  static async yukle(skiller: readonly BossSkilli[], olcek: number): Promise<BossSkilleri> {
    const r = await Promise.all(skiller.map(async (s, i) => {
      const { dosya, boyut } = efektler[s.efekt as keyof typeof efektler];
      const boy = s.tip === 'cagir' ? KAPI_BOYU : s.efekt === GOZ || s.tip === 'ekran' ? ALAN * 0.95 : ALAN * veri.kademeler[i]!.boy;
      const resim = boyutlandir(await gorselYukle(`boss_efektleri/${dosya}`), ((boy * boyut[0]!) / boyut[1]!) * olcek);
      if (s.tip === 'isin') ucuSil(resim);
      return { s, resim, beyaz: s.tip === 'isin' ? siluet(resim, '#ffffff') : null };
    }));
    return new BossSkilleri(r, olcek);
  }

  temizle(): void {
    this.atislar = [];
    this.kalkan = this.kirilan = null;
  }
  atis(olay: Extract<BossOlayi, { tur: 'bossAtisi' }>, saniye: number): void {
    this.atislar.push({ ...olay, bas: saniye });
  }

  /** Çağırma kapıları, içinden çıkanların arkasında kalır. */
  kapilariCiz(c: C, saniye: number): void {
    const { acilis } = veri.tipler.cagir;
    for (const a of this.atislar) {
      if (a.tip !== 'cagir') continue;
      const { resim } = this.r[a.kademe]!;
      const g = saniye - a.bas;
      const kat = Math.min(yumusak(g / acilis), yumusak((a.sure - g) / 0.3)) * (1 + 0.04 * Math.sin(saniye * 18));
      if (kat <= 0) continue;
      for (const yuva of a.kapilar ?? []) {
        const { yuvalar, yuvaCikisi, bossYavrulari } = ayar.yerlesim;
        const { y } = bossYavrulari[yuva - yuvalar.length - yuvaCikisi.length]!;
        this.orta(c, resim, KAPI_X * this.olcek, y * this.olcek, kat);
      }
    }
  }

  /**
   * Işın gemilerin arkasından geçer. Hedefte açılan gemiyi, şeridi kaplayan herkesi sarar: bütünü arkada, yakın yüzü önde.
   * Çokludan uzak olan arkada, yakın olan önde uçar.
   * `agiz`: bossun ön tarafı. `gemi`: kimliği verilen geminin yeri, yoksa ana gemi.
   */
  ciz(c: C, agiz: Nokta, gemi: (kimlik: number | null) => Nokta, govde: number, g: Goruntu, saniye: number, azalt: boolean, kat: BossKati): void {
    this.atislar = this.atislar.filter((a) => saniye - a.bas < a.sure + BEKLEME + SOLMA);
    for (const a of this.atislar) {
      const r = this.r[a.kademe]!;
      const gecen = saniye - a.bas;
      c.globalAlpha = azalt ? 0.7 : 1;
      if (a.tip === 'mermi' || a.tip === 'coklu') {
        const uzak = a.tip === 'coklu' && COKLU[a.sira % COKLU.length]!.dy < 0;
        if (kat === (uzak ? 'arka' : 'on')) this.ucan(c, r, a, gecen, agiz, gemi(a.yer));
      } else if (a.tip === 'isin') {
        if (kat === 'arka') this.isin(c, r, a, gecen, agiz, gemi(a.yer), saniye);
      } else if (a.tip === 'hedefte' && kat !== 'dip') this.hedefte(c, r, a, gecen, gemi(a.yer), kat);
      else if (a.tip === 'ekran' && kat !== 'arka') this.ekran(c, r, a, gecen, kat);
      c.globalAlpha = 1;
    }
    if (kat === 'on') this.kalkaniCiz(c, { x: agiz.x + govde * 0.24, y: agiz.y }, g.boss?.kalkan ?? null, saniye);
  }

  private orta(c: C, resim: HTMLCanvasElement, x: number, y: number, kat: number, katY = kat): void {
    c.drawImage(resim, x - (resim.width * kat) / 2, y - (resim.height * katY) / 2, resim.width * kat, resim.height * katY);
  }
  /** Efektin ortası, tamamı savaş alanında kalacak yükseklikte. */
  private sigdir(y: number, boy: number): number {
    const yari = boy / 2;
    return Math.max(yari + 2 * this.olcek, Math.min(ALAN * this.olcek - yari - 2 * this.olcek, y));
  }

  private ucan(c: C, { s, resim }: Resim, a: Atis, gecen: number, agiz: Nokta, son: Nokta): void {
    const o = this.olcek;
    const p = gecen / a.sure;
    const { dy, kat: tam } = a.tip === 'coklu' ? COKLU[a.sira % COKLU.length]! : COKLU[0]!;
    // RAGE uçarken büyür, ötekiler ağızdan çıkar çıkmaz tam boya gelir
    const kat = tam * (a.kademe === 2 ? 0.42 + 0.58 * Math.min(1, p) : 0.6 + 0.4 * yumusak(p * 4));
    const boy = resim.height * kat;
    const basY = YUKARIDAN.has(s.efekt) ? agiz.y - 70 * o : agiz.y + dy * o;
    const sonX = son.x + resim.width * tam * 0.2; // Başı gemiye değer
    const yol = Math.min(1.12, p);
    c.globalAlpha *= Math.min(1, p * 8, 1 - (gecen - a.sure) / 0.14);
    if (c.globalAlpha <= 0 || gecen > a.sure + 0.14) return;
    const x = Math.max((resim.width * kat) / 2, agiz.x + (sonX - agiz.x) * yol); // Arkadaki gemide soldan taşmasın
    this.orta(c, resim, x, this.sigdir(basY + (son.y + dy * 0.6 * o - basY) * Math.min(1, yol), boy), kat);
  }

  /** Ağızdan gemiye uzar, titreşir, sonra solar. Sağ ucu bossun içinde kalır. */
  private isin(c: C, { s, resim, beyaz }: Resim, a: Atis, gecen: number, agiz: Nokta, son: Nokta, saniye: number): void {
    const o = this.olcek;
    if (gecen >= a.sure) return;
    const sag = agiz.x + (s.efekt === 'bin_goz_nihai' ? 4 : 42) * o; // Bin Işın gözden çıkar
    const en = (sag - son.x - 6 * o) * yumusak(gecen / 0.22);
    const boy = resim.height * (0.96 + 0.05 * Math.sin(saniye * 47)) * (1 - 0.35 * Math.max(0, 1 - (a.sure - gecen) / 0.25));
    const alfa = c.globalAlpha * Math.min(1, (a.sure - gecen) / 0.25);
    c.save();
    c.translate(sag, agiz.y);
    c.rotate(Math.atan2(this.sigdir(son.y, boy) - agiz.y, son.x - sag) - Math.PI);
    c.globalAlpha = alfa * (0.92 + 0.08 * Math.sin(saniye * 61));
    c.drawImage(resim, -en, -boy / 2, en, boy);
    if (beyaz) {
      c.globalAlpha = alfa * 0.16 * Math.max(0, Math.sin(saniye * 24));
      c.drawImage(beyaz, -en, -boy / 2, en, boy);
    }
    c.restore();
  }

  /** Geminin üstünde küçükten büyür, tam boya gelince vurur. */
  private hedefte(c: C, { s, resim }: Resim, a: Atis, gecen: number, son: Nokta, yuz: 'arka' | 'on'): void {
    const p = gecen / a.sure;
    const kat = p < 1 ? 0.15 + 0.85 * p * p * (3 - 2 * p) : 1 + 0.03 * Math.sin((gecen - a.sure) * 30);
    const boy = resim.height * kat;
    c.globalAlpha *= Math.min(1, p * 5, 1 - (gecen - a.sure - BEKLEME) / SOLMA);
    if (c.globalAlpha <= 0 || gecen > a.sure + BEKLEME + SOLMA) return;
    const y = YERDEN.has(s.efekt) ? ALAN * this.olcek - boy / 2 : this.sigdir(son.y, boy);
    this.orta(c, yuz === 'on' ? onYuz(resim) : resim, Math.max(son.x + 14 * this.olcek, (resim.width * kat) / 2), y, kat);
  }

  /** Şeridi kaplayıp sola akar. Göz ise ortada açılıp solar. */
  private ekran(c: C, { s, resim }: Resim, a: Atis, gecen: number, yuz: 'dip' | 'on'): void {
    const o = this.olcek;
    const [en, orta] = [ayar.genislik * o, (ALAN / 2) * o];
    const p = gecen / a.sure;
    if (p >= 1) return;
    if (s.efekt === GOZ) {
      if (yuz === 'on') return; // Göz herkesin arkasında açılır
      const acik = yumusak(gecen / 0.35);
      const alfa = c.globalAlpha * Math.min(1, p * 6, (1 - p) * 2.5);
      c.globalAlpha = alfa * 0.45;
      c.fillStyle = '#1a0636';
      c.fillRect(0, 0, en, ALAN * o);
      c.globalAlpha = alfa;
      this.orta(c, resim, en / 2, orta, 0.68 + 0.32 * p, (0.68 + 0.32 * p) * Math.max(0.06, acik));
      return;
    }
    c.globalAlpha *= (yuz === 'on' ? 0.45 : 0.95) * Math.sin(Math.PI * p) ** 1.8; // Gemiler en çok yarım saniye kapanır
    const adim = resim.width * 0.62; // Kenarları birbirine geçer, ek yeri görünmez
    const kayma = (gecen * 620 * o) % adim;
    for (let x = -kayma - adim; x < en; x += adim) c.drawImage(yuz === 'on' ? onYuz(resim) : resim, x, orta - resim.height / 2);
  }

  private kalkaniCiz(c: C, yer: Nokta, kademe: Kademe | null, saniye: number): void {
    if (this.kalkan && kademe === null) this.kirilan = { kademe: this.kalkan.kademe, bas: saniye };
    if (kademe === null) this.kalkan = null;
    else this.kalkan ??= { kademe, bas: saniye };
    if (this.kalkan) {
      const { resim } = this.r[this.kalkan.kademe]!;
      const p = yumusak((saniye - this.kalkan.bas) / 0.3);
      c.globalAlpha = 0.4 * p + 0.04 * Math.sin(saniye * 5);
      this.orta(c, resim, yer.x, yer.y, 0.6 + 0.4 * p);
    }
    const k = this.kirilan;
    if (k) {
      const p = (saniye - k.bas) / KIRILMA;
      if (p >= 1) this.kirilan = null;
      else this.parcala(c, this.r[k.kademe]!.resim, yer, p);
    }
    c.globalAlpha = 1;
  }

  /** Kalkan 20 parçaya ayrılıp dağılır. */
  private parcala(c: C, resim: HTMLCanvasElement, yer: Nokta, p: number): void {
    const [en, boy] = [resim.width / 5, resim.height / 4];
    c.globalAlpha = 0.75 * (1 - p);
    for (let i = 0; i < 20; i++) {
      const [sx, sy] = [i % 5, Math.floor(i / 5)];
      const [dx, dy] = [sx - 2, sy - 1.5];
      c.save();
      c.translate(yer.x + dx * en * (1 + p * 1.5), yer.y + dy * boy * (1 + p * 1.2) + p * p * 40 * this.olcek);
      c.rotate(p * (((i * 7) % 5) - 2));
      c.scale(1 - p * 0.4, 1 - p * 0.4);
      c.drawImage(resim, sx * en, sy * boy, en, boy, -en / 2, -boy / 2, en, boy);
      c.restore();
    }
  }
}

/** Işının sağ ucu düz bir kesik gibi durmasın, bossun içinde kaybolsun. */
function ucuSil(resim: HTMLCanvasElement): void {
  const c = resim.getContext('2d')!;
  const g = c.createLinearGradient(resim.width * 0.86, 0, resim.width, 0);
  g.addColorStop(0, '#0000');
  g.addColorStop(1, '#000');
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = g;
  c.fillRect(0, 0, resim.width, resim.height);
  c.globalCompositeOperation = 'source-over';
}

/** RAGE'de şeridin kenarlarını saran kızıllık. */
export function ofkeKenari(olcek: number): HTMLCanvasElement {
  const [en, boy] = [Math.round(ayar.genislik * olcek), Math.round(ALAN * olcek)];
  const [tuval, c] = tuvalAc(en, boy);
  const serit = (x0: number, y0: number, x1: number, y1: number) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#c40a0acc');
    g.addColorStop(1, '#c40a0a00');
    c.fillStyle = g;
    c.fillRect(0, 0, en, boy);
  };
  serit(0, 0, en * 0.13, 0);
  serit(en, 0, en * 0.87, 0);
  serit(0, 0, 0, boy * 0.24);
  serit(0, boy, 0, boy * 0.76);
  return tuval;
}
