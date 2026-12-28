import veri from '../veri/savas.json';
import siniflar from '../veri/siniflar.json';
import { BOLUM_SAYISI, yenilgiBolumu } from './bolum';
import { beklenenOzellikler } from './gelisimProfili';
import type { Rastgele } from './rastgele';
import { Savas, type BossDurumu, type Dusman, type Mermi, type SavasOlayi, type SavasSonucu } from './savas';

/** Çizim tarafına giden anlık görüntü. Düz veridir, süreçler arasında kopyalanabilir. */
export interface Goruntu {
  /** Her yeni savaşta artar, çizim eski savaşın kalıntılarını buna bakarak temizler. */
  savasNo: number;
  n: number;
  dalga: number;
  dalgaSayisi: number;
  sonuc: SavasSonucu;
  can: number;
  enCokCan: number;
  dusmanlar: Pick<Dusman, 'id' | 'tip' | 'yuva' | 'can' | 'enCokCan' | 'giris'>[];
  mermiler: Pick<Mermi, 'id' | 'kaynak' | 'hedef' | 'yol'>[];
  bossDurumlari: BossDurumu[];
}

/** Savaşları arka arkaya yürütür: kazanınca ilerler, yenilince 2 bölüm geri gider. */
export class Oyun {
  n = 0;
  enYuksek = 0;
  savas!: Savas;
  private savasNo = 0;
  private ara = 0;

  constructor(private readonly rastgele: Rastgele) {
    this.savasBaslat(0);
  }

  bolumeGit(n: number): void {
    this.savasBaslat(Math.max(0, Math.min(n, BOLUM_SAYISI - 1)));
  }

  ilerle(dt: number): SavasOlayi[] {
    if (this.savas.sonuc === 'suruyor') return this.savas.ilerle(dt);
    this.ara += dt;
    if (this.ara >= veri.bolumArasi) {
      const { n } = this;
      this.bolumeGit(this.savas.sonuc === 'kazandi' ? n + 1 : yenilgiBolumu(n, veri.yenilgideGeri));
    }
    return [];
  }

  goruntu(): Goruntu {
    const s = this.savas;
    return {
      savasNo: this.savasNo,
      n: this.n,
      dalga: s.dalga,
      dalgaSayisi: s.dalgaSayisi,
      sonuc: s.sonuc,
      can: s.can,
      enCokCan: s.oyuncu.can,
      dusmanlar: s.dusmanlar.map(({ id, tip, yuva, can, enCokCan, giris }) => ({ id, tip, yuva, can, enCokCan, giris })),
      mermiler: s.mermiler.map(({ id, kaynak, hedef, yol }) => ({ id, kaynak, hedef, yol })),
      bossDurumlari: s.bossDurumlari,
    };
  }

  private savasBaslat(n: number): void {
    this.n = n;
    this.enYuksek = Math.max(this.enYuksek, n);
    this.ara = 0;
    this.savasNo++;
    this.savas = new Savas(n, beklenenOzellikler(siniflar.avci.temel, this.enYuksek), this.rastgele);
  }
}
