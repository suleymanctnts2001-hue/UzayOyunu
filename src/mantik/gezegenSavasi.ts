import galaksi2 from '../veri/galaksi2.json';
import veri from '../veri/gezegenSavasi.json';
import type { Bolum } from './bolum';
import type { BossGoruntusu, BossOlayi, Kademe } from './bossSavasi';
import type { AnaBoss } from './titanSavasi';

export type GezegenSaldirisi = keyof typeof veri.saldirilar;
type Hedef = 'gemi' | 'hepsi' | 'karisik';

export type GezegenOlayi =
  /** `yer`: vuracağı geminin kimliği, null ise hepsi. `varis`: saldırının değmesine kalan saniye. */
  | { tur: 'gezegenAtisi'; saldiri: GezegenSaldirisi; sira: number; yer: number | null; varis: number }
  | { tur: 'gezegenDarbesi'; saldiri: GezegenSaldirisi; sira: number; yer: number | null }
  /** Canı bitti, çöküyor. Sonunda patlar ve `olum` gelir. */
  | { tur: 'gezegenCoktu'; hedef: number };

interface Ortam {
  hedefSec(hedef: Hedef): number | null;
  vur(yer: number | null, kat: number, kademe: Kademe): void;
  olay(o: GezegenOlayi | Extract<BossOlayi, { tur: 'barKirildi' }>): void;
  /** Çöküş bitti. */
  patla(): void;
}

const BAR = 3;

/** Bölüm, 2. galaksideki bir gezegenle savaş mı? */
export const gezegenSavasiMi = ({ yer }: Pick<Bolum, 'yer'>) => !!yer && yer.bolum > galaksi2.asamaBolumu;

/** Gezegenle savaş: 3 can barı, barla açılan 5 saldırı, sonunda çöküş. Hasarın ne olduğunu savaş hesaplar. */
export class GezegenSavasi implements AnaBoss {
  korunma = 0;
  readonly hiz = 1;
  readonly zirhli = false;
  readonly buzZirhli = false;
  readonly iyilesiyor = false;
  private bar = BAR;
  private bekleme = veri.ilk;
  private sira = 0;
  private etkin: { ad: GezegenSaldirisi; kademe: Kademe; gecen: number; hedefler: (number | null)[]; atilan: number; vuran: number } | null = null;
  private cokus: number | null = null;
  // #yonetici
  private denenen: Kademe | null = null;
  // #son

  constructor(private readonly ortam: Ortam) {}

  get ofkeli(): boolean {
    return this.bar === 1;
  }
  get cokuyor(): boolean {
    return this.cokus !== null;
  }
  private get kademe(): Kademe {
    return (BAR - this.bar) as Kademe;
  }
  get goruntu(): BossGoruntusu {
    return { bar: this.bar, korunma: this.korunma, ofkeli: this.ofkeli, skil: null, kalkan: null, gezegen: { cokus: this.cokus } };
  }

  // #yonetici
  /** Admin paneli: sıradaki saldırı bu kademenin ilk saldırısı olur. */
  dene(kademe: Kademe): void {
    this.denenen = kademe;
    this.bekleme = 0;
  }
  // #son

  /** `durdu`: EMP yalnızca aradaki beklemeyi dondurur, başlamış saldırı sürer. */
  ilerle(_boss: unknown, dt: number, durdu: boolean): void {
    if (this.cokus !== null) {
      if ((this.cokus += dt) >= veri.cokus) this.ortam.patla();
      return;
    }
    this.korunma = Math.max(0, this.korunma - dt);
    if (this.etkin) return this.yurut(this.etkin, dt);
    if (durdu || (this.bekleme -= dt) > 0) return;
    let { kademe } = this;
    // #yonetici
    if (this.denenen !== null) {
      kademe = this.denenen;
      this.sira = 0;
      this.denenen = null;
    }
    // #son
    const liste = veri.sira[kademe]!;
    const ad = liste[this.sira++ % liste.length] as GezegenSaldirisi;
    const s = veri.saldirilar[ad];
    this.etkin = { ad, kademe, gecen: 0, atilan: 0, vuran: 0, hedefler: [] };
    let hedef: number | null = null;
    for (let i = 0; i < s.darbe.length; i++) this.etkin.hedefler.push((hedef = i === 0 || s.cikis.length > 1 ? this.ortam.hedefSec(s.hedef as Hedef) : hedef));
    this.yurut(this.etkin, 0);
  }

  private yurut(e: NonNullable<typeof this.etkin>, dt: number): void {
    const s = veri.saldirilar[e.ad];
    e.gecen += dt;
    for (; e.atilan < s.cikis.length && e.gecen >= s.cikis[e.atilan]! - 1e-9; e.atilan++) {
      this.ortam.olay({ tur: 'gezegenAtisi', saldiri: e.ad, sira: e.atilan, yer: e.hedefler[e.atilan]!, varis: s.darbe[e.atilan]! - s.cikis[e.atilan]! });
    }
    for (; e.vuran < s.darbe.length && e.gecen >= s.darbe[e.vuran]! - 1e-9; e.vuran++) {
      const yer = e.hedefler[e.vuran]!;
      this.ortam.olay({ tur: 'gezegenDarbesi', saldiri: e.ad, sira: e.vuran, yer });
      this.ortam.vur(yer, s.hasar / s.darbe.length, e.kademe);
    }
    if (e.gecen < s.sure) return;
    this.etkin = null;
    this.bekleme = veri.bekleme[this.kademe]!;
  }

  zirhtanGecen(): number {
    return 1;
  }

  /** Bar bitince fazlası silinir. Son barın sonunda gezegen ölmez, çökmeye başlar. */
  hasarAl(boss: { id: number; can: number; enCokCan: number }, hasar: number): void {
    if (this.cokus !== null) return;
    const taban = (boss.enCokCan * (this.bar - 1)) / BAR;
    boss.can = Math.max(taban, boss.can - hasar);
    if (boss.can > taban) return;
    this.etkin = null;
    if (this.bar === 1) {
      this.cokus = 0;
      this.korunma = Infinity;
      boss.can = boss.enCokCan * 1e-9; // Patlayana kadar sahnede kalır
      this.ortam.olay({ tur: 'gezegenCoktu', hedef: boss.id });
      return;
    }
    this.bar--;
    this.sira = 0;
    this.korunma = veri.korunma;
    this.bekleme = veri.ilk;
    this.ortam.olay({ tur: 'barKirildi', hedef: boss.id, bar: this.bar });
  }
}
