import type { Aktif } from '../mantik/yetenek';
import veri from '../veri/skillEfektleri.json';
import { boyutlandir, gorselYukle } from './gorseller';

export interface Nokta {
  x: number;
  y: number;
}
export type EfektResmi = keyof typeof veri.resimler;
interface Tek {
  resim: EfektResmi;
  sure: number;
}
/** Derinlik: gemilerin arkası, önü ya da ikisini birden saran (bütünü arkada, alt yarısı önde). */
export type Katman = 'arka' | 'on' | 'sarar';
/** Süresince geminin, düşmanların ortasının ya da her düşmanın üstünde duran görsel. */
interface Duran {
  resim: EfektResmi;
  alfa: number;
  dx?: number;
  dy?: number;
  suzul?: number;
  kat?: Katman;
}
/** Bir skillin görüntüsü, `skillEfektleri.json`. Kurala karışmaz. */
export interface SkillEfekti {
  /** `nisan`: atış yoldayken hedefin üstünde nişan durur. */
  mermi?: { resim: EfektResmi; kavis?: number; nisan?: boolean };
  vurus?: Tek;
  basla?: Tek & { yer: 'dusmanlar' | 'gemi' | 'hedef'; buyu?: boolean; dy?: number; kat?: Katman; /** Sönerek değil, belirip durarak görünür. */ tut?: boolean };
  namlu?: Tek;
  /** Gemiyi etkileyen güçlendirmelerin hepsi: süresince geminin kenarını saran çizginin rengi. */
  cizgi?: string;
  gemide?: Duran | Duran[];
  alanda?: Duran;
  dusmanda?: Duran;
  sarsinti?: { guc: number; sure: number };
  /** Nihai skil: savaş alanı bu kadar kararır, adı büyük yazılır. */
  karart?: { guc: number; sure: number };
  /** Kodla çizilenler. */
  ozel?: 'lazer' | 'kacis' | 'kopya' | 'karaDelik' | 'yansima' | 'isiDalgasi' | 'isaret' | 'hat' | 'geri' | 'isin'
    | 'gorunmez' | 'akis' | 'isinlan' | 'gecis' | 'top' | 'cekim' | 'firtina' | 'avcilar' | 'taret' | 'emir' | 'tamFilo';
  resim?: EfektResmi;
}
export const skillEfekti = (id: Aktif) => veri.skiller[id] as SkillEfekti;
export const efektSiniri = (azalt: boolean) => (azalt ? veri.azaltilmisEfekt : veri.enCokEfekt);

/** Yayılma sırası: ilki ortada, sonrakiler çevresinde ve daha küçük. */
const DAGILIM = { dusman: [[0, 0, 1], [-20, -13, 0.72], [18, 12, 0.72]], boss: [[0, 0, 1], [44, -34, 0.8], [30, 36, 0.8], [78, 6, 0.65], [-14, 22, 0.65]] } as const;
/** Aynı hedefte `sira` efekt daha dururken yenisinin yeri ve boyu. Yer kalmadıysa null. */
export function vurusDagilimi(sira: number, hedef: keyof typeof DAGILIM): (Nokta & { oran: number }) | null {
  const yer = DAGILIM[hedef][sira];
  return yer ? { x: yer[0], y: yer[1], oran: yer[2] } : null;
}

export interface EfektKaynagi {
  resim: HTMLCanvasElement;
  kare: number;
}

/** Görselleri çizileceği boyuta bir kez küçültüp saklar. İlk istenince yüklenir, gelene kadar null döner. */
export class EfektResimleri {
  private readonly hazir = new Map<EfektResmi, EfektKaynagi | null>();
  constructor(private readonly olcek: number) {}

  al(ad: EfektResmi): EfektKaynagi | null {
    const var_ = this.hazir.get(ad);
    if (var_ !== undefined) return var_;
    this.hazir.set(ad, null);
    const { yol, en, kare = 1 } = veri.resimler[ad] as { yol: string; en: number; kare?: number };
    void gorselYukle(yol).then((g) => this.hazir.set(ad, { resim: boyutlandir(g, Math.round(en * this.olcek) * kare), kare }));
    return null;
  }

  /** Skillerin görselleri ilk kullanımda gecikmesin. */
  hazirla(idler: readonly Aktif[]): void {
    for (const id of idler) {
      const { resim, mermi, vurus, basla, namlu, gemide, alanda, dusmanda } = skillEfekti(id);
      for (const ad of [resim, ...[mermi, vurus, basla, namlu, ...[gemide ?? []].flat(), alanda, dusmanda].map((x) => x?.resim)]) if (ad) this.al(ad);
    }
  }
}

const HIZLI = 0.45; // Kara Delik'in açılışı, saniye. Hasar bundan sonra başlar.
const KAPANIS = 0.4;
/**
 * Kara Delik'in karesi: 1-3 açılış, 4-6 dönüş, 7 kapanış, 8 parlama. Bittiyse null.
 * `bitis`, etkinin sona erdiği andır.
 */
export function karaDelikKaresi(bas: number, bitis: number | null, saniye: number, azalt: boolean): number | null {
  if (bitis !== null) {
    const t = saniye - bitis;
    if (t >= KAPANIS) return null;
    return t < KAPANIS / 2 || azalt ? 6 : 7;
  }
  const t = saniye - bas;
  return t < HIZLI ? Math.floor((t / HIZLI) * 3) : 3 + (Math.floor((t - HIZLI) * 9) % 3);
}

/** Ekran sarsıntısının o andaki kayması, sönerek biter. */
export function sarsintiKaymasi(gecen: number, { guc, sure }: { guc: number; sure: number }): Nokta {
  if (gecen < 0 || gecen >= sure) return { x: 0, y: 0 };
  const kalan = guc * (1 - gecen / sure);
  return { x: Math.sin(gecen * 95) * kalan, y: Math.cos(gecen * 71) * kalan * 0.7 };
}

const ISIN = 0.95; // Dev ışının ekranda kaldığı süre, saniye
/** Dev ışın: namluda dolar (`dolum` 0-1), sonra birden açılır, incelerek söner (`kalinlik` 0-1). Bittiyse null. */
export function isinHali(gecen: number, gecikme: number): { dolum: number; kalinlik: number } | null {
  if (gecen < gecikme) return { dolum: gecen / gecikme, kalinlik: 0 };
  const t = (gecen - gecikme) / ISIN;
  if (t >= 1) return null;
  return { dolum: 1, kalinlik: t < 0.08 ? t / 0.08 : t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5 };
}

const [YOK, VURUS, DONUS] = [0.16, 0.24, 0.8]; // Işınlanma Saldırısı'nın anları, saniye
/** Işınlanan gemi: `orada` hedefin arkasında mı, `alfa` görünürlüğü. Bittiyse null. */
export function isinlanmaHali(gecen: number): { orada: boolean; alfa: number } | null {
  if (gecen < YOK) return { orada: false, alfa: 1 - gecen / YOK };
  if (gecen < DONUS) return { orada: true, alfa: Math.min(1, (gecen - VURUS + 0.08) / 0.08, (DONUS - gecen) / 0.12) };
  return gecen < DONUS + YOK ? { orada: false, alfa: (gecen - DONUS) / YOK } : null;
}
/** Dev geminin merkezi, şeridin soluna ve sağına taşarak geçer (0-1). */
export const GECIS_SURESI = 1.95;

/** Kavisli uçuş: iki nokta arasında yay ve o andaki yön. */
export function kavisliYol(bas: Nokta, son: Nokta, yol: number, kavis: number): Nokta & { aci: number } {
  const [dx, dy] = [son.x - bas.x, son.y - bas.y];
  const egim = Math.cos(yol * Math.PI) * Math.PI * kavis;
  return { x: bas.x + dx * yol, y: bas.y + dy * yol + Math.sin(yol * Math.PI) * kavis, aci: Math.atan2(dy + egim, dx) };
}

/** İki nokta arasında titreyen elektrik. `tohum` değişince biçimi değişir. */
export function simsek(c: CanvasRenderingContext2D, x: number, y: number, boy: number, tohum: number): void {
  const zar = (i: number) => {
    const s = Math.sin(tohum * 127.1 + i * 311.7) * 43758.5453;
    return s - Math.floor(s) - 0.5;
  };
  c.beginPath();
  c.moveTo(x + zar(0) * boy, y + zar(1) * boy * 0.6);
  let [px, py] = [x + zar(0) * boy, y + zar(1) * boy * 0.6];
  for (let i = 1; i <= 4; i++) {
    px += zar(i * 2) * boy * 0.7;
    py += zar(i * 2 + 1) * boy * 0.5;
    c.lineTo(px, py);
  }
  c.stroke();
}
