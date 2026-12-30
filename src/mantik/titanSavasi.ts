import veri from '../veri/yildizYiyen.json';
import type { BossGoruntusu, BossSavasi, Kademe } from './bossSavasi';
import { TITAN_ZAMANI } from './titanSkilleri';

const S = veri.savas;

/** Yıldız Yiyen'e bir saldırının başlangıcı. `kalan`: bossun hafta boyunca saklanan canı. */
export interface DunyaBossu {
  can: number;
  kalan: number;
}
export type TitanOlayi =
  /** Skil başladı, pozları ve uçuşu `titanSkilleri.ts`deki süreleri izler. */
  | { tur: 'titanSkilli'; kademe: Kademe }
  /** Skil gemiye değdi. */
  | { tur: 'titanDarbesi'; kademe: Kademe; sira: number }
  /** Bossun canı bitti, aynı canla yeniden geldi. */
  | { tur: 'titanKesildi'; hedef: number };

/** Savaşın 3 barlı bosstan istedikleri. Titan da aynı arayüzle savaşır. */
export type AnaBoss = Pick<BossSavasi, 'korunma' | 'ofkeli' | 'hiz' | 'zirhli' | 'buzZirhli' | 'iyilesiyor' | 'goruntu' | 'ilerle' | 'zirhtanGecen' | 'hasarAl'
  // #yonetici
  | 'dene'
  // #son
>;
interface TitanOrtami {
  vur(kat: number, kademe: Kademe): void;
  olay(o: TitanOlayi): void;
}

/** Üç skil de baştan açıktır, sırayla gelir. Biri bitip bekleme dolmadan öteki başlamaz. Can barının çarpanı yalnızca kalan canı gösterir. */
export class TitanSavasi implements AnaBoss {
  readonly korunma = 0;
  readonly ofkeli = false;
  readonly hiz = 1;
  readonly zirhli = false;
  readonly buzZirhli = false;
  readonly iyilesiyor = false;
  /** Bu saldırıda verilen hasar. */
  hasar = 0;
  kesim = 0;
  private bar = 3;
  private bekleme = S.ilkSkil;
  private sira = 0;
  // #yonetici
  private istenen: Kademe | null = null;
  // #son
  private etkin: { kademe: Kademe; gecen: number; vuran: number } | null = null;

  constructor(private readonly ortam: TitanOrtami) {}

  get goruntu(): BossGoruntusu {
    const e = this.etkin;
    return {
      bar: this.bar, korunma: 0, ofkeli: false, kalkan: null,
      skil: e && { ad: '', kademe: e.kademe, hazirlik: Math.min(1, e.gecen / TITAN_ZAMANI[e.kademe]!.cikis), ceker: false },
    };
  }

  // #yonetici
  /** Sıradaki adımda bu skili başlatır. */
  dene(kademe: Kademe): void {
    this.etkin = null;
    this.bekleme = 0;
    this.istenen = kademe;
  }
  // #son
  private basla(kademe: Kademe): void {
    this.etkin = { kademe, gecen: 0, vuran: 0 };
    this.ortam.olay({ tur: 'titanSkilli', kademe });
  }

  /** `durdu`: EMP aradaki beklemeyi dondurur, başlamış skil yarıda kalmaz. */
  ilerle(boss: { can: number; enCokCan: number }, dt: number, durdu: boolean): void {
    this.barHesapla(boss);
    const e = this.etkin;
    if (!e) {
      if (!durdu && (this.bekleme -= dt) <= 0) {
        let kademe = S.sira[this.sira % S.sira.length] as Kademe;
        // #yonetici
        if (this.istenen !== null) {
          kademe = this.istenen;
          this.sira--;
          this.istenen = null;
        }
        // #son
        this.sira++;
        this.basla(kademe);
      }
      return;
    }
    e.gecen += dt;
    const { darbeler, son } = TITAN_ZAMANI[e.kademe]!;
    for (; e.vuran < darbeler.length && e.gecen >= darbeler[e.vuran]! - 1e-9; e.vuran++) {
      this.ortam.olay({ tur: 'titanDarbesi', kademe: e.kademe, sira: e.vuran });
      this.ortam.vur(S.skilHasari[e.kademe]! / darbeler.length, e.kademe);
    }
    if (e.gecen < Math.max(son, darbeler.at(-1)!)) return;
    this.etkin = null;
    this.bekleme = S.bekleme;
  }

  zirhtanGecen(): number {
    return 1;
  }
  hasarAl(boss: { id: number; can: number; enCokCan: number }, hasar: number): void {
    this.hasar += hasar;
    boss.can -= hasar;
    while (boss.can <= 0) {
      boss.can += boss.enCokCan;
      this.kesim++;
      this.ortam.olay({ tur: 'titanKesildi', hedef: boss.id });
    }
    this.barHesapla(boss);
  }
  private barHesapla({ can, enCokCan }: { can: number; enCokCan: number }): void {
    this.bar = Math.max(1, Math.ceil((can / enCokCan) * 3 - 1e-9));
  }
}
