import type { Cevir, Dil } from '../../dil';
import type { Ayarlar } from '../../mantik/ayarlar';
import { bolumBul } from '../../mantik/bolum';
import type { Sinif } from '../../mantik/kayit';
import { Onizleme, type OnizlemeSecimi } from '../../mantik/onizleme';
import veri from '../../veri/onizleme.json';
import ayar from '../../veri/serit.json';
import { Filo } from '../filo';
import { SavasCizimi } from '../savasCizimi';

/** Tuvalin tasarım pikseli. */
const EN = 338;
const BOY = 150;
const KARE_ARASI = 1000 / 30;

/**
 * Yetenekler ekranındaki canlı önizleme: savaşın çizim koduyla, kendi küçük savaşını çizer.
 * Tuval sayfadan çıkınca (ekran değişince) kendiliğinden durur, geri gelince sürer.
 */
export class OnizlemeCizimi {
  readonly tuval = document.createElement('canvas');
  private readonly c = this.tuval.getContext('2d')!;
  private sahne: SavasCizimi | null = null;
  private sahneAdi = '';
  private savas: Onizleme | null = null;
  private savasAdi = '';
  private sinif: Sinif = 'avci';
  private metin = '';
  private ayarlar: Pick<Ayarlar, 'efektAzalt' | 'sarsinti'> = { efektAzalt: false, sarsinti: true };
  private bekleyen = 0;
  private sonKare = 0;
  private birikim = 0;

  constructor(private readonly t: Cevir, private readonly dil: Dil) {
    this.tuval.className = 'yonizleme';
  }

  /** Panel her çizildiğinde çağrılır, aynı yetenek seçiliyse gösterim baştan başlamaz. `metin`: pasifin üstte çıkan değeri. */
  goster(s: OnizlemeSecimi, metin: string, { efektAzalt, sarsinti }: Pick<Ayarlar, 'efektAzalt' | 'sarsinti'>): void {
    const { sektor, zorluk } = bolumBul(s.n);
    const ad = JSON.stringify([s.sinif, s.id, sektor, zorluk]);
    if (ad !== this.savasAdi) {
      this.savasAdi = ad;
      this.savas = new Onizleme(s);
      this.birikim = 0;
    }
    [this.sinif, this.metin] = [s.sinif, metin];
    this.ayarlar = { efektAzalt, sarsinti };
    this.sahne?.ayarla(this.ayarlar);
    if (!this.bekleyen) this.bekleyen = requestAnimationFrame((an) => this.kare(an));
  }

  /** Sahne, geminin görselleri ve ekran ölçeği için bir kez hazırlanır. */
  private sahneyiHazirla(olcek: number): void {
    const { sinif } = this;
    const ad = `${sinif} ${olcek}`;
    if (ad === this.sahneAdi) return;
    this.sahneAdi = ad;
    void Filo.yukle(olcek, veri.yerlesim, [sinif], [])
      .then((filo) => SavasCizimi.yukle(filo, olcek, this.t, this.dil, { genislik: EN / veri.olcek, yerlesim: veri.yerlesim, yalin: true }))
      .then((sahne) => {
        if (ad !== this.sahneAdi) return;
        sahne.ayarla(this.ayarlar);
        this.sahne = sahne;
      });
  }

  private kare(an: number): void {
    this.bekleyen = 0;
    if (!this.tuval.isConnected) return;
    this.bekleyen = requestAnimationFrame((x) => this.kare(x));
    if (an - this.sonKare < KARE_ARASI - 4) return;
    const dt = Math.min(0.1, (an - this.sonKare) / 1000);
    this.sonKare = an;
    const { c, tuval } = this;
    const oran = (tuval.getBoundingClientRect().width / EN) * devicePixelRatio;
    const en = Math.round(EN * oran);
    if (tuval.width !== en) {
      tuval.width = en;
      tuval.height = Math.round(BOY * oran);
    }
    this.sahneyiHazirla(Number((veri.olcek * oran).toFixed(3)));
    const { sahne, savas } = this;
    if (!sahne || !savas) return;
    const adim = ayar.tikSuresi / 1000;
    const saniye = an / 1000;
    this.birikim += dt;
    while (this.birikim >= adim) {
      this.birikim -= adim;
      const { goruntu, olaylar, basladi } = savas.ilerle(adim);
      if (goruntu.sinif !== this.sinif) return;
      sahne.al({ goruntu, olaylar }, saniye);
      if (basladi) sahne.etkiyiGoster(this.metin, saniye);
    }
    c.clearRect(0, 0, tuval.width, tuval.height);
    sahne.zeminCiz(c, saniye);
    sahne.ciz(c, saniye, dt);
  }
}
