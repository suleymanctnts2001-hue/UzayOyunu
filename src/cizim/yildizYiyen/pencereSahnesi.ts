import veri from '../../veri/yildizYiyen.json';
import type { EtkinlikGoruntusu } from '../../mantik/yildizYiyen';
import { EtkinlikSahnesi } from './sahne';

/** Pencerenin genişliğinde görünen şerit parçası, şerit birimi. */
export interface Kesit {
  /** Pencere pikseli. */
  en: number;
  boy: number;
  x: number;
  y: number;
}
const OLCEK = 1.7;

/** Bekleme sahnesinin penceredeki canlı hali. Tuval ekrandan kalkınca çizim durur, geri konunca sürer. */
export class PencereSahnesi {
  readonly tuval = document.createElement('canvas');
  private readonly c = this.tuval.getContext('2d')!;
  private sahne: EtkinlikSahnesi | null = null;
  private yukleniyor = false;
  private kesit: Kesit | null = null;
  private asama = 1;
  private sonraki = 0;
  private son = 0;

  /** Panel her çizildiğinde çağrılır. */
  goster(kesit: Kesit, asama: number, azalt: boolean): HTMLCanvasElement {
    const o = OLCEK * devicePixelRatio;
    if (this.kesit !== kesit) {
      this.kesit = kesit;
      this.tuval.width = Math.round(kesit.en * devicePixelRatio);
      this.tuval.height = Math.round(kesit.boy * devicePixelRatio);
    }
    this.asama = asama;
    if (this.sahne) this.sahne.azalt = azalt;
    else if (!this.yukleniyor) {
      this.yukleniyor = true;
      void EtkinlikSahnesi.yukle(o).then((s) => {
        this.sahne = s;
        s.azalt = azalt;
      });
    }
    cancelAnimationFrame(this.sonraki);
    this.sonraki = requestAnimationFrame(this.ciz);
    return this.tuval;
  }
  private readonly ciz = (an: number): void => {
    if (!this.tuval.isConnected) return;
    this.sonraki = requestAnimationFrame(this.ciz);
    if (!this.sahne || !this.kesit || an - this.son < 1000 / veri.kareHizi - 2) return;
    this.son = an;
    const { c, sahne } = this;
    const o = OLCEK * devicePixelRatio;
    const g: EtkinlikGoruntusu = { asama: this.asama, can: 1, sure: 1 };
    c.setTransform(1, 0, 0, 1, -this.kesit.x * o, -this.kesit.y * o);
    sahne.zeminCiz(c, an / 1000, g);
    sahne.titanCiz(c, an / 1000);
  };
}
