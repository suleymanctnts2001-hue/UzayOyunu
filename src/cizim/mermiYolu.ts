import type { Nokta } from './skillEfektleri';

interface Iz {
  bas: Nokta;
  son: Nokta;
  hedef: number;
  yol: number;
  /** Bu parçanın başladığı yol: hedef değişince mermi olduğu yerden yeni hedefe döner. */
  ilkYol: number;
}
export interface YoldakiMermi {
  id: number;
  hedef: number;
}
/**
 * Yoldaki mermilerin ekrandaki yeri. Çıkış noktası atıldığı anda sabitlenir ve yol hiç geri gitmez:
 * gemi uçup giderken ya da savaş bitince mermi ileri geri oynamaz, son hedefine kadar gidip kaybolur.
 */
export class MermiYolu {
  private readonly izler = new Map<number, Iz>();

  temizle(): void {
    this.izler.clear();
  }
  /** Artık yolda olmayanlar unutulur. */
  ayikla(mermiler: readonly YoldakiMermi[]): void {
    const var_ = new Set(mermiler.map((m) => m.id));
    for (const id of this.izler.keys()) if (!var_.has(id)) this.izler.delete(id);
  }

  /** Atan ya da hedef ölmüşse merminin bilinen son yolu. */
  bilinen(id: number): Readonly<{ bas: Nokta; son: Nokta }> | undefined {
    return this.izler.get(id);
  }

  /**
   * `tahmin`: savaş sürerken merminin yolu (0-1). Savaş bittiyse null, mermi `adim` kadar kendi ilerler.
   * Hedefine varmış ve savaşı bitmiş mermi için null döner.
   */
  yurut(m: YoldakiMermi, bas: Nokta, son: Nokta, tahmin: number | null, adim: number): { bas: Nokta; son: Nokta; yol: number; kalan: number } | null {
    let iz = this.izler.get(m.id);
    if (!iz) {
      if (tahmin === null) return null; // Savaş bitince yeni mermi doğmaz
      this.izler.set(m.id, (iz = { bas: { ...bas }, son: { ...son }, hedef: m.hedef, yol: tahmin, ilkYol: 0 }));
    }
    if (tahmin !== null) {
      if (iz.hedef !== m.hedef) {
        const p = oran(iz);
        iz.bas = { x: iz.bas.x + (iz.son.x - iz.bas.x) * p, y: iz.bas.y + (iz.son.y - iz.bas.y) * p };
        iz.ilkYol = iz.yol;
        iz.hedef = m.hedef;
      }
      iz.son = { ...son };
      iz.yol = Math.max(iz.yol, Math.min(1, tahmin));
    } else if ((iz.yol += adim) >= 1) return null;
    return { bas: iz.bas, son: iz.son, yol: oran(iz), kalan: 1 - iz.ilkYol };
  }
}
const oran = ({ yol, ilkYol }: Iz) => (ilkYol >= 1 ? 1 : (yol - ilkYol) / (1 - ilkYol));

/** Merminin gövdeye değdiği yer: merkezden atıcıya doğru, gövdenin kenarında. */
export function temasNoktasi(bas: Nokta, merkez: Nokta, en: number, boy: number): Nokta {
  const [dx, dy] = [bas.x - merkez.x, bas.y - merkez.y];
  const uzak = Math.hypot(dx / (en * 0.36), dy / (boy * 0.36));
  if (uzak <= 1) return { ...merkez };
  return { x: merkez.x + dx / uzak, y: merkez.y + dy / uzak };
}
