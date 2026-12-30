import veri from '../veri/bosslar.json';
import type { Bolum } from './bolum';
import type { DusmanTipi } from './formuller';

/** Gemiye bir süre yapışan etki. `oran`: zehir ve yanmada saniyede canın payı, yavaşlamada hız kaybı. */
export interface GemiEtkisi {
  tur: 'zehir' | 'yanma' | 'yavaslama';
  oran: number;
  sure: number;
}
type Hedef = 'gemi' | 'hepsi' | 'karisik';
export type SkillTipi = keyof typeof veri.tipler;
/** 0 NORMAL (×3'ten beri), 1 ÖZEL (×2'de açılır), 2 RAGE (×1'de açılır). */
export type Kademe = 0 | 1 | 2;
interface Cagri {
  tip: DusmanTipi;
  adet: number;
  enFazla: number;
  /** Yaşayan her yavrunun saniyede iyileştirdiği can payı. */
  sifaOrani?: number;
}
interface Kalkan {
  sure: number;
  azaltma: number;
  /** Bu kadar kritik vuruş kalkanı erken kırar. */
  kritik?: number;
}
export interface BossSkilli {
  ad: string;
  /** `gorseller/boss_efektleri/efektler.json` içindeki adı. */
  efekt: string;
  tip: SkillTipi;
  /** Verilmezse kademenin aralığı. */
  aralik?: number;
  hedef?: Hedef;
  /** Toplam hasar, bossun saldırısının katı. `vurus` sayısına bölünür. */
  hasar?: number;
  vurus?: number;
  etki?: GemiEtkisi;
  azCan?: { esik: number; kat: number };
  /** Hazırlanırken gemileri bossa doğru çeker. */
  ceker?: boolean;
  kalkan?: Kalkan;
  cagri?: Cagri;
}
export interface BossKunyesi {
  ad: string;
  /** `gorseller/bosslar/` içindeki yolu. */
  gorsel: string;
  can: number;
  /** Kademe sırasıyla: NORMAL, ÖZEL, RAGE. */
  skiller: [BossSkilli, BossSkilli, BossSkilli];
}

export const BOSS_BAR_SAYISI = veri.bar;
export const BOSS_GIRISI = veri.giris;
export const bossKunyesi = ({ sektor, zorluk }: Pick<Bolum, 'sektor' | 'zorluk'>) => veri.bosslar[sektor - 1]![zorluk - 1] as BossKunyesi;

export type BossOlayi =
  | { tur: 'barKirildi'; hedef: number; bar: number }
  /** Skilin görseli yola çıktı. `sure`: varış, ışın ve ekranda görünme süresi. `yer`: hedef kimliği, yoksa herkes. */
  | { tur: 'bossAtisi'; kademe: Kademe; tip: SkillTipi; sira: number; sure: number; yer: number | null; kapilar?: readonly number[] }
  | { tur: 'bossDarbesi'; kademe: Kademe; tip: SkillTipi; sira: number; yer: number | null }
  | { tur: 'zirhKirildi'; hedef: number };

/** Çizimin bilmesi gerekenler. */
export interface BossGoruntusu {
  bar: number;
  /** Bar kırıldıktan sonra hasar almadığı kalan saniye. */
  korunma: number;
  ofkeli: boolean;
  /** Hazırlanan ya da süren skil. `hazirlik` 0-1 dolar, 1 olunca skil çıkmıştır. */
  skil: { ad: string; kademe: Kademe; hazirlik: number; ceker: boolean } | null;
  /** Kalkanı duran kademe, yoksa null. */
  kalkan: Kademe | null;
  /** Yalnızca gezegen savaşında: çöküşün başından beri geçen saniye, çökmüyorsa null. */
  gezegen?: { cokus: number | null };
}

/** Bossun savaştan istedikleri. Hasar `kat` olarak verilir, kuralları savaş uygular. */
export interface BossOrtami {
  hedefSec(hedef: Hedef): number | null;
  vur(yer: number | null, kat: number, kademe: Kademe, etki?: GemiEtkisi): void;
  canOrani(): number;
  /** Çağrılanların geleceği boş yuvalar. */
  bosYuvalar(c: Cagri): number[];
  cagir(c: Cagri): void;
  yavruSayisi(): number;
  olay(o: BossOlayi): void;
}
interface Etkin {
  s: BossSkilli;
  kademe: Kademe;
  /** Çıkmasına kalan saniye, 0 ise çıktı. */
  hazirlik: number;
  gecen: number;
  hedefler: (number | null)[];
  atilan: number;
  vuran: number;
}
interface Can {
  id: number;
  can: number;
  enCokCan: number;
}

const YAZI_KALISI = 0.6; // Skil bitince adının ekranda kaldığı süre

/** Skilin görsellerinin çıkış ve vuruş anları, çıktığı andan sonraki saniye. */
export function skilZamani({ tip, vurus = 0 }: Pick<BossSkilli, 'tip' | 'vurus'>): { cikislar: number[]; sure: number; darbeler: number[] } {
  const t = veri.tipler;
  const sira = Array.from({ length: vurus }, (_, i) => i);
  switch (tip) {
    case 'coklu': return { cikislar: sira.map((i) => i * t.coklu.ara), sure: t.coklu.ucus, darbeler: sira.map((i) => i * t.coklu.ara + t.coklu.ucus) };
    case 'mermi': return { cikislar: [0], sure: t.mermi.ucus, darbeler: [t.mermi.ucus] };
    case 'hedefte': return { cikislar: [0], sure: t.hedefte.ucus, darbeler: [t.hedefte.ucus] };
    case 'isin':
    case 'ekran': {
      const { sure, ilk } = t[tip];
      return { cikislar: [0], sure, darbeler: sira.map((i) => ilk + (i * (sure - ilk - 0.25)) / Math.max(1, vurus - 1)) };
    }
    case 'cagir': return { cikislar: [0], sure: t.cagir.sure, darbeler: [] };
    case 'kalkan': return { cikislar: [], sure: 0.4, darbeler: [] };
  }
}

/** 3 barlı bossun can barı, kalkanı ve skilleri. Kimin ne kadar hasar aldığını savaş hesaplar. */
export class BossSavasi {
  bar = veri.bar;
  korunma = 0;
  /** Skillerin yeniden kullanımına kalan saniye. */
  private readonly kalan = [veri.ilkSkill, veri.ilkSkill, veri.ilkSkill];
  /** Aynı anda tek skil kullanılır. */
  private etkin: Etkin | null = null;
  private mola = 0;
  private kalkan: { k: Kalkan; kademe: Kademe; kalan: number; kritikler: number } | null = null;
  // #yonetici
  private denenen: Kademe | null = null;
  // #son

  constructor(readonly kunye: BossKunyesi, private readonly ortam: BossOrtami) {}

  get ofkeli(): boolean {
    return this.bar === 1;
  }
  /** Saldırılarının hız çarpanı. */
  get hiz(): number {
    return this.ofkeli ? veri.ofkeHizi : 1;
  }
  /** Açık olan en yüksek kademe. */
  private get acik(): Kademe {
    return (veri.bar - this.bar) as Kademe;
  }
  get zirhli(): boolean {
    return this.kalkan !== null && !this.kalkan.k.kritik;
  }
  get buzZirhli(): boolean {
    return !!this.kalkan?.k.kritik;
  }
  private get sifaOrani(): number {
    return this.kunye.skiller.reduce((t, s, i) => t + (i <= this.acik ? (s.cagri?.sifaOrani ?? 0) : 0), 0);
  }
  get iyilesiyor(): boolean {
    return this.sifaOrani > 0 && this.ortam.yavruSayisi() > 0;
  }

  get goruntu(): BossGoruntusu {
    const e = this.etkin;
    return {
      bar: this.bar, korunma: this.korunma, ofkeli: this.ofkeli, kalkan: this.kalkan?.kademe ?? null,
      skil: e && { ad: e.s.ad, kademe: e.kademe, hazirlik: Math.min(1, 1 - e.hazirlik / veri.kademeler[e.kademe]!.uyari), ceker: !!e.s.ceker },
    };
  }

  // #yonetici
  /** Admin paneli: sıradaki işi bu skil olur, can barına bakmaz. */
  dene(kademe: Kademe): void {
    this.denenen = kademe;
  }
  // #son

  /** `durdu`: EMP gibi etkiler hazırlığını ve beklemelerini dondurur. Çıkmış skil, iyileşme ve korunma sürer. */
  ilerle(boss: Can, dt: number, durdu: boolean): void {
    this.korunma = Math.max(0, this.korunma - dt);
    if (this.kalkan && (this.kalkan.kalan -= dt) <= 0) this.kalkan = null;
    if (this.sifaOrani > 0) {
      const ust = (boss.enCokCan * this.bar) / veri.bar; // Kırılan bar geri gelmez
      boss.can = Math.min(ust, boss.can + boss.enCokCan * this.sifaOrani * this.ortam.yavruSayisi() * dt);
    }
    // #yonetici
    if (this.denenen !== null) {
      this.basla(this.denenen);
      this.denenen = null;
      this.kalan.forEach((x, i) => (this.kalan[i] = Math.max(x, 6)));
    }
    // #son
    const adim = dt * this.hiz;
    if (this.etkin && this.etkin.hazirlik <= 0) this.yurut(this.etkin, adim);
    if (durdu) return;
    for (let i = 0; i <= this.acik; i++) this.kalan[i]! -= adim;
    if (this.etkin) {
      if (this.etkin.hazirlik > 0 && (this.etkin.hazirlik -= adim) <= 0) this.cikar(this.etkin);
      return;
    }
    if ((this.mola -= adim) > 0) return;
    for (let i = this.acik; i >= 0; i--) {
      const { cagri } = this.kunye.skiller[i]!;
      if (this.kalan[i]! > 0 || (cagri && this.ortam.bosYuvalar(cagri).length === 0)) continue;
      this.basla(i as Kademe);
      return;
    }
  }

  private basla(kademe: Kademe): void {
    const s = this.kunye.skiller[kademe];
    this.kalan[kademe] = s.aralik ?? veri.kademeler[kademe]!.aralik;
    this.etkin = { s, kademe, hazirlik: veri.kademeler[kademe]!.uyari, gecen: 0, hedefler: [], atilan: 0, vuran: 0 };
  }

  private cikar(e: Etkin): void {
    const { s, kademe } = e;
    e.hazirlik = 0;
    e.hedefler = skilZamani(s).darbeler.map(() => this.ortam.hedefSec(s.hedef ?? 'gemi'));
    if (s.kalkan) this.kalkan = { k: s.kalkan, kademe, kalan: s.kalkan.sure, kritikler: 0 };
    this.yurut(e, 0);
  }

  private yurut(e: Etkin, dt: number): void {
    const { s, kademe } = e;
    const { cikislar, sure, darbeler } = skilZamani(s);
    const once = e.gecen;
    e.gecen += dt;
    for (; e.atilan < cikislar.length && e.gecen >= cikislar[e.atilan]!; e.atilan++) {
      this.ortam.olay({
        tur: 'bossAtisi', kademe, tip: s.tip, sira: e.atilan, sure: sure / this.hiz, yer: e.hedefler[e.atilan] ?? null,
        ...(s.cagri && { kapilar: this.ortam.bosYuvalar(s.cagri) }),
      });
    }
    const { acilis } = veri.tipler.cagir;
    if (s.cagri && once < acilis && e.gecen >= acilis) this.ortam.cagir(s.cagri);
    for (; e.vuran < darbeler.length && e.gecen >= darbeler[e.vuran]!; e.vuran++) {
      const yer = e.hedefler[e.vuran]!;
      const agir = s.azCan && this.ortam.canOrani() < s.azCan.esik ? s.azCan.kat : 1;
      this.ortam.olay({ tur: 'bossDarbesi', kademe, tip: s.tip, sira: e.vuran, yer });
      this.ortam.vur(yer, (s.hasar! / darbeler.length) * agir, kademe, s.etki);
    }
    if (e.gecen < Math.max(sure, darbeler.at(-1) ?? 0) + YAZI_KALISI) return;
    this.etkin = null;
    this.mola = veri.mola;
  }

  /** Kalkandan geçen hasar payı. Yeterince kritik kristal zırhı erken kırar. */
  zirhtanGecen(id: number, kritik: boolean): number {
    const z = this.kalkan;
    if (!z) return 1;
    if (kritik && z.k.kritik && ++z.kritikler >= z.k.kritik) {
      this.kalkan = null;
      this.ortam.olay({ tur: 'zirhKirildi', hedef: id });
    }
    return 1 - z.k.azaltma;
  }

  /** Hasarı işler. Bar bitince fazlası silinir ve boss kısa süre hasar almaz. */
  hasarAl(boss: Can, hasar: number): void {
    const taban = (boss.enCokCan * (this.bar - 1)) / veri.bar;
    boss.can = Math.max(taban, boss.can - hasar);
    if (this.bar === 1 || boss.can > taban) return;
    this.bar--;
    this.korunma = veri.barKalkani;
    if (this.etkin && this.etkin.hazirlik > 0) this.etkin = null; // Yeni aşama hazırlığı keser
    this.kalan[this.acik] = veri.ilkSkill;
    this.ortam.olay({ tur: 'barKirildi', hedef: boss.id, bar: this.bar });
  }
}
