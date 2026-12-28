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
interface Saldiri {
  ad: BossSaldirisi;
  tur: 'saldiri';
  aralik: number;
  /** Kaç saniye önceden belli olur. */
  uyari: number;
  hedef: Hedef;
  /** `an`: saldırının başından sonraki saniye, `hasar`: bossun saldırısının katı. */
  darbeler: { an: number; hasar: number }[];
  /** Fırlatılan şeyin havada kaldığı süre. */
  ucus?: number;
  /** Görüntünün sürdüğü süre, verilmezse son darbeye kadar. */
  sure?: number;
  etki?: GemiEtkisi;
  azCan?: { esik: number; kat: number };
}
interface Cagri {
  ad: BossSaldirisi;
  tur: 'cagir';
  ilk: number;
  aralik: number;
  adet: number;
  enFazla: number;
  tip: DusmanTipi;
  /** Yaşayan her yavrunun saniyede iyileştirdiği can payı. */
  sifaOrani?: number;
}
interface Kalkan {
  ad: BossSaldirisi;
  tur: 'kalkan';
  ilk: number;
  aralik: number;
  sure: number;
  azaltma: number;
}
interface BuzZirhi {
  ad: BossSaldirisi;
  tur: 'buzZirhi';
  azaltma: number;
  kritik: number;
  yenilenme: number;
}
interface Zirh {
  ad: BossSaldirisi;
  tur: 'zirh';
  azaltma: number;
  /** Zırhın durduğu bar. */
  bar: number;
}
type Ozellik = Saldiri | Cagri | Kalkan | BuzZirhi | Zirh;
export type BossSaldirisi =
  | 'isirik' | 'testere' | 'suruCagrisi' | 'yaylim' | 'buzNefesi' | 'kalkan' | 'buzZirhi' | 'yumruk' | 'asit' | 'pence' | 'yavruCagrisi'
  | 'zehirBulutu' | 'gunes' | 'lavYagmuru' | 'buyukPatlama' | 'alevNefesi' | 'lazer' | 'tirpan' | 'zirh' | 'karaDelik';
export interface BossKunyesi {
  ad: string;
  /** `gorseller/bosslar/` içindeki yolu. */
  gorsel: string;
  can: number;
  ozel: Ozellik;
  ikinci?: Ozellik;
}

export const BOSS_BAR_SAYISI = veri.bar;
export const BOSS_GIRISI = veri.giris;
export const bossKunyesi = ({ sektor, zorluk }: Pick<Bolum, 'sektor' | 'zorluk'>) => veri.bosslar[sektor - 1]![zorluk - 1] as BossKunyesi;

export type BossOlayi =
  | { tur: 'barKirildi'; hedef: number; bar: number }
  /** Fırlatılan şey yola çıktı, `sure` sonra varır. `yer`: hedef kimliği, yoksa herkes. */
  | { tur: 'bossAtisi'; ad: BossSaldirisi; sira: number; sure: number; yer: number | null }
  | { tur: 'bossDarbesi'; ad: BossSaldirisi; sira: number; yer: number | null }
  | { tur: 'zirhKirildi'; hedef: number };

/** Çizimin bilmesi gerekenler. */
export interface BossGoruntusu {
  bar: number;
  /** Bar kırıldıktan sonra hasar almadığı kalan saniye. */
  korunma: number;
  ofkeli: boolean;
  /** Hazırlanan büyük saldırılar ve vuruşa kalan saniye. */
  uyarilar: { ad: BossSaldirisi; kalan: number }[];
  /** O an süren saldırılar. */
  surenler: BossSaldirisi[];
}

/** Bossun savaştan istedikleri. Hasar `kat` olarak verilir, kuralları savaş uygular. */
export interface BossOrtami {
  hedefSec(hedef: Hedef): number | null;
  vur(yer: number | null, kat: number, etki?: GemiEtkisi): void;
  canOrani(): number;
  cagir(c: Cagri): void;
  yavruSayisi(): number;
  olay(o: BossOlayi): void;
}
interface Suren {
  s: Saldiri;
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

/** 3 barlı bossun can barı, zırhı ve saldırıları. Kimin ne kadar hasar aldığını savaş hesaplar. */
export class BossSavasi {
  bar = veri.bar;
  korunma = 0;
  /** Özelliklerin bir sonraki kullanımına kalan saniye. */
  private readonly kalan = new Map<Ozellik, number>();
  private surenler: Suren[] = [];
  private kalkanKalan = 0;
  private kritikler = 0;
  private zirhKalan = 0;

  constructor(readonly kunye: BossKunyesi, private readonly ortam: BossOrtami) {}

  get ofkeli(): boolean {
    return this.bar === 1;
  }
  /** Saldırılarının hız çarpanı. */
  get hiz(): number {
    return this.ofkeli ? veri.ofkeHizi : 1;
  }

  private get acikOzellikler(): Ozellik[] {
    const { ozel, ikinci } = this.kunye;
    return [...(this.bar < veri.bar ? [ozel] : []), ...(ikinci && this.ofkeli ? [ikinci] : [])];
  }

  get zirhli(): boolean {
    return this.kalkanKalan > 0 || this.acikOzellikler.some((o) => o.tur === 'zirh' && o.bar === this.bar);
  }
  get buzZirhli(): boolean {
    return this.zirhKalan === 0 && this.acikOzellikler.some((o) => o.tur === 'buzZirhi');
  }
  get iyilesiyor(): boolean {
    return this.acikOzellikler.some((o) => o.tur === 'cagir' && o.sifaOrani) && this.ortam.yavruSayisi() > 0;
  }

  get goruntu(): BossGoruntusu {
    const uyarilar = [...this.kalan].flatMap(([o, kalan]) => (o.tur === 'saldiri' && kalan <= o.uyari && kalan > 0 ? [{ ad: o.ad, kalan }] : []));
    return { bar: this.bar, korunma: this.korunma, ofkeli: this.ofkeli, uyarilar, surenler: this.surenler.map((x) => x.s.ad) };
  }

  /** `durdu`: EMP gibi etkiler saldırılarını dondurur, iyileşmesi ve korunması sürer. */
  ilerle(boss: Can, dt: number, durdu: boolean): void {
    this.korunma = Math.max(0, this.korunma - dt);
    this.zirhKalan = Math.max(0, this.zirhKalan - dt);
    this.kalkanKalan = Math.max(0, this.kalkanKalan - dt);
    for (const o of this.acikOzellikler) {
      if (o.tur !== 'cagir' || !o.sifaOrani) continue;
      const ust = (boss.enCokCan * this.bar) / veri.bar; // Kırılan bar geri gelmez
      boss.can = Math.min(ust, boss.can + boss.enCokCan * o.sifaOrani * this.ortam.yavruSayisi() * dt);
    }
    if (durdu) return;
    const adim = dt * this.hiz;
    for (const o of this.acikOzellikler) {
      if (o.tur === 'zirh' || o.tur === 'buzZirhi') continue;
      const kalan = (this.kalan.get(o) ?? ('ilk' in o ? o.ilk : Math.max(veri.ilkSaldiri, o.uyari))) - adim;
      this.kalan.set(o, kalan > 0 ? kalan : kalan + o.aralik);
      if (kalan <= 0) this.kullan(o);
    }
    for (const x of this.surenler) this.yurut(x, adim);
    this.surenler = this.surenler.filter((x) => x.gecen < (x.s.sure ?? 0) || x.vuran < x.s.darbeler.length);
  }

  private kullan(o: Exclude<Ozellik, Zirh | BuzZirhi>): void {
    if (o.tur === 'cagir') this.ortam.cagir(o);
    else if (o.tur === 'kalkan') this.kalkanKalan = o.sure;
    else this.surenler.push({ s: o, gecen: 0, hedefler: o.darbeler.map(() => this.ortam.hedefSec(o.hedef)), atilan: 0, vuran: 0 });
  }

  private yurut(x: Suren, dt: number): void {
    const { s } = x;
    x.gecen += dt;
    for (; x.atilan < s.darbeler.length && x.gecen >= s.darbeler[x.atilan]!.an; x.atilan++) {
      if (s.ucus) this.ortam.olay({ tur: 'bossAtisi', ad: s.ad, sira: x.atilan, sure: s.ucus / this.hiz, yer: x.hedefler[x.atilan]! });
    }
    for (; x.vuran < s.darbeler.length && x.gecen >= s.darbeler[x.vuran]!.an + (s.ucus ?? 0); x.vuran++) {
      const yer = x.hedefler[x.vuran]!;
      const agir = s.azCan && this.ortam.canOrani() < s.azCan.esik ? s.azCan.kat : 1;
      this.ortam.olay({ tur: 'bossDarbesi', ad: s.ad, sira: x.vuran, yer });
      this.ortam.vur(yer, s.darbeler[x.vuran]!.hasar * agir, s.etki);
    }
  }

  /** Zırhlardan geçen hasar payı. Kritikler buz zırhını kırar. */
  zirhtanGecen(id: number, kritik: boolean): number {
    let pay = 1;
    for (const o of this.acikOzellikler) {
      if ((o.tur === 'kalkan' && this.kalkanKalan > 0) || (o.tur === 'zirh' && o.bar === this.bar)) pay *= 1 - o.azaltma;
      if (o.tur !== 'buzZirhi' || !this.buzZirhli) continue;
      pay *= 1 - o.azaltma;
      if (kritik && ++this.kritikler >= o.kritik) {
        this.kritikler = 0;
        this.zirhKalan = o.yenilenme;
        this.ortam.olay({ tur: 'zirhKirildi', hedef: id });
      }
    }
    return pay;
  }

  /** Hasarı işler. Bar bitince fazlası silinir ve boss kısa süre hasar almaz. */
  hasarAl(boss: Can, hasar: number): void {
    const taban = (boss.enCokCan * (this.bar - 1)) / veri.bar;
    boss.can = Math.max(taban, boss.can - hasar);
    if (this.bar === 1 || boss.can > taban) return;
    this.bar--;
    this.korunma = veri.barKalkani;
    this.ortam.olay({ tur: 'barKirildi', hedef: boss.id, bar: this.bar });
  }
}
