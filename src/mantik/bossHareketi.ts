import veri from '../../gorseller/bosslar/hareket.json';

/** 15 bossun hareket hesabı. Savaş kuralı içermez, vuruş yeri ve zamanlar buradan etkilenmez. */
export const DONGU = veri.dongu_sn;
const TUR = (2 * Math.PI) / DONGU;
/** Resmin her yanında, genişliğe göre bırakılan boşluk. */
export const PAY = 0.1;
export const IZGARA = { en: 32, boy: 20 } as const;

interface Bolge {
  tur: string;
  m: number[];
  r: number[];
  /** `don`: çevresinde dönülen nokta. */
  p?: number[];
  a: number | number[];
  /** Döngü başına tekrar, hep tam sayı. */
  k: number;
  f: number;
  dal?: number;
}
export interface BossHareketVerisi {
  parcacik: string;
  isik_rengi: number[];
  agir: boolean;
  hareket: Bolge[];
  /** Dönen parıltının merkezi ve yarıçapı: u, v, genişliğe göre r. */
  testere?: number[][];
}
export const TUM_HAREKETLER = veri.bosslar as Record<string, BossHareketVerisi>;

/** Izgara köşelerinin yeri ve kayması. Birim: resmin genişliği. `oran`: boy / en. */
export class Esneme {
  /** Köşe başına u, v. Boşluk yüzünden 0-1'in dışına taşar. */
  readonly uv: Float32Array;
  /** Köşe başına x, y kayması. */
  readonly kayma: Float32Array;
  private readonly agirlik: Float32Array[];

  constructor(private readonly v: BossHareketVerisi, private readonly oran: number) {
    const { en, boy } = IZGARA;
    const n = (en + 1) * (boy + 1);
    this.uv = new Float32Array(n * 2);
    this.kayma = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      this.uv[2 * i] = ((i % (en + 1)) / en) * (1 + 2 * PAY) - PAY;
      this.uv[2 * i + 1] = (Math.floor(i / (en + 1)) / boy) * (1 + (2 * PAY) / oran) - PAY / oran;
    }
    this.agirlik = v.hareket.map(({ m, r }) => Float32Array.from({ length: n }, (_, i) =>
      Math.exp(-0.75 * (((this.uv[2 * i]! - m[0]!) / r[0]!) ** 2 + ((this.uv[2 * i + 1]! - m[1]!) / r[1]!) ** 2))));
  }

  /** Son hesaptaki kayma, resimdeki bir noktanın en yakın köşesinde. */
  noktada(u: number, v: number): { x: number; y: number } {
    const { en, boy } = IZGARA;
    const i = Math.round(((u + PAY) / (1 + 2 * PAY)) * en) + Math.round(((v + PAY / this.oran) / (1 + (2 * PAY) / this.oran)) * boy) * (en + 1);
    return { x: this.kayma[2 * i]!, y: this.kayma[2 * i + 1]! };
  }

  /** `faz`: döngü içindeki saniye. `siddet`: beklemenin genişliği. `acilma`: çene, kol ve kanadın açılması, 0-1. */
  hesapla(faz: number, siddet = 1, acilma = 0): Float32Array {
    const { uv, kayma, oran } = this;
    kayma.fill(0);
    this.v.hareket.forEach((e, no) => {
      const w = this.agirlik[no]!;
      const ph = TUR * e.k * faz + e.f;
      if (e.tur === 'dalga') {
        const [ax, ay] = e.a as number[];
        for (let i = 0; i < w.length; i++) {
          const f = ph - 2 * Math.PI * e.dal! * (((uv[2 * i]! - e.m[0]!) / Math.max(e.r[0]!, 0.05)) * 0.5 + (uv[2 * i + 1]! - e.m[1]!) * 0.4);
          kayma[2 * i]! += w[i]! * Math.sin(f + 0.8) * ax! * siddet;
          kayma[2 * i + 1]! += w[i]! * Math.sin(f) * ay! * siddet;
        }
        return;
      }
      const donme = e.tur === 'don';
      const [ox, oy] = donme ? e.p! : e.m;
      const a = donme ? ((e.a as number) * Math.PI / 180) * (Math.sin(ph) * siddet + acilma * 1.7) : (e.a as number) * (Math.sin(ph) * siddet + acilma);
      const [c, s] = donme ? [Math.cos(a) - 1, Math.sin(a)] : [a, 0];
      for (let i = 0; i < w.length; i++) {
        const dx = uv[2 * i]! - ox!;
        const dy = (uv[2 * i + 1]! - oy!) * oran;
        kayma[2 * i]! += w[i]! * (dx * c - dy * s);
        kayma[2 * i + 1]! += w[i]! * (dx * s + dy * c);
      }
    });
    return kayma;
  }
}

/** Bütün bossun hafif süzülmesi. Yerler genişliğe göre, açı radyan. */
export function suzulme(faz: number, agir: boolean): { x: number; y: number; aci: number } {
  const kat = agir ? 1 / 3 : 1;
  return { x: Math.sin(TUR * faz + 1) * 0.006 * kat, y: Math.sin(TUR * 2 * faz) * 0.012 * kat, aci: ((0.9 * Math.PI) / 180) * Math.sin(TUR * faz + 2) * kat };
}

const yumusak = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
export const GERILME = 0.45;
export const ATILMA = 0.15;
export const DONUS = 0.6;
/** Skil çıkmadan önceki hareket. `kalan`: çıkışa kalan saniye. 1 = tam öne atılmış, eksi = geri çekilmiş. */
export function hazirlikHareketi(kalan: number): number {
  const t = GERILME + ATILMA - kalan;
  if (t <= 0) return 0;
  return t < GERILME ? -0.45 * yumusak(t / GERILME) : -0.45 + 1.45 * yumusak((t - GERILME) / ATILMA);
}
/** Skil çıktıktan sonra. `ilk`: çıkış anındaki değer, art arda atışlarda sıçramayı önler. */
export function cikisHareketi(gecen: number, ilk: number): number {
  const TOPLAMA = 0.07;
  return gecen < TOPLAMA && ilk < 1 ? ilk + (1 - ilk) * yumusak(gecen / TOPLAMA) : 1 - yumusak((gecen - TOPLAMA) / (DONUS - TOPLAMA));
}

export const KUKREME = 1.3;
/** Faz geçişindeki kükremenin gücü, 0-1. */
export const kukreme = (gecen: number): number => (gecen < 0 || gecen > KUKREME ? 0 : yumusak(gecen / 0.18) * (1 - yumusak((gecen - 0.75) / (KUKREME - 0.75))));

export const BEYAZLAMA = 0.08;
export const OLUM_TITREMESI = 0.6;
const ITILME = { normal: 7, kritik: 10 } as const;
/** Vurulmanın geri itmesi. Birikmez: yeni vuruş en çok kendi değerine çıkarır. */
export class Itilme {
  private x = 0;
  private hedef = 0;
  private gecen = Infinity;

  vur(kritik: boolean): void {
    if (this.gecen < 0.22) return; // Sık vuruşta titreyip durmasın
    this.hedef = kritik ? ITILME.kritik : ITILME.normal;
    this.gecen = 0;
  }
  yurut(dt: number): void {
    this.gecen += dt;
    if (this.gecen > 0.05) this.hedef = 0;
    this.x += (this.hedef - this.x) * (1 - Math.exp(-dt * (this.hedef ? 60 : 11)));
  }
  get kayma(): number {
    return this.x;
  }
  get beyaz(): number {
    return Math.max(0, 1 - this.gecen / BEYAZLAMA);
  }
}

/** Bekleme hızı, genişliği ve parçacık katı: normal, ÖZEL, RAGE. */
export const EVRE = [
  { hiz: 1, siddet: 1, parcacik: 1 },
  { hiz: 1, siddet: 1, parcacik: 1.6 },
  { hiz: 1.7, siddet: 1.35, parcacik: 2.4 },
] as const;
export const PARCACIK = 12;
