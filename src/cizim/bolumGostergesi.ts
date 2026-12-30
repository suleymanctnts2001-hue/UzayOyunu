import karaDelik from '../veri/karaDelik.json';
import { bolumAdi, bolumBul, SEKTOR_BOLUMU } from '../mantik/bolum';
import type { Goruntu } from '../mantik/oyun';
import { sayiYaz, type Cevir, type Dil } from '../dil';
import harita from '../veri/harita.json';
import { boyutlandir, cerceveYolu, egik, gorselYukle } from './gorseller';
import { rutbeGorseli } from './rutbe';
import { ZORLUK_KODU, zorlukSimgesi } from './zorluk';
import type { Yaz } from './oyuncuPaneli';

// Ölçüler şerit pikselidir.
const GEZEGEN = { x: 456, y: 201, en: 33 };
const SIMGE = { x: 488, y: 194, en: 21 };
const YAZI_SOL = 501;
const YAZI_SAG = 699;
const SATIR = 194;
/** Sektörün 10 bölümü. */
const CIZGI = { sol: 478, en: 222, ust: 205, boy: 6, ara: 3 };
const TERFI = { x: 558, y: 184, en: 146, boy: 32 };

/** Alt çubuğun ortası: gezegen, zorluk, bölüm ve dalga. Terfi hazırsa altın düğme. */
export class BolumGostergesi {
  private readonly terfiYolu: Path2D;
  /** Son istenen rütbenin rozeti. */
  private rozet: { reset: number; resim: HTMLCanvasElement | null } = { reset: -1, resim: null };

  private constructor(private readonly olcek: number, private readonly gezegenler: readonly HTMLCanvasElement[], private readonly simgeler: readonly HTMLCanvasElement[], private readonly t: Cevir, private readonly dil: Dil) {
    this.terfiYolu = cerceveYolu(TERFI.en * olcek, TERFI.boy * olcek, 7 * olcek, 0);
  }

  static async yukle(olcek: number, t: Cevir, dil: Dil): Promise<BolumGostergesi> {
    return new BolumGostergesi(olcek, await Promise.all(harita.map(async (h) => boyutlandir(await gorselYukle(h.ikon), GEZEGEN.en * olcek))),
      await Promise.all(ZORLUK_KODU.map(async (_, i) => boyutlandir(await gorselYukle(zorlukSimgesi(i + 1)), SIMGE.en * olcek))), t, dil);
  }

  /** İmleç terfi düğmesinde mi? `x` ve `y` tuval pikselidir. */
  terfide(g: Goruntu, x: number, y: number): boolean {
    const [a, b] = [x / this.olcek - TERFI.x, y / this.olcek - TERFI.y];
    return g.terfi !== null && a >= 0 && a <= TERFI.en && b >= 0 && b <= TERFI.boy;
  }

  ciz(c: CanvasRenderingContext2D, g: Goruntu, saniye: number, yaz: Yaz): void {
    const o = this.olcek;
    if (g.kapi) return this.kapiCiz(c, g.kapi, yaz);
    if (g.av) return this.avCiz(c, g.av, yaz);
    if (g.etkinlik) return this.etkinlikCiz(c, g.etkinlik, yaz);
    const { sektor, zorluk, bolum } = bolumBul(g.n);
    const ortala = (resim: HTMLCanvasElement, x: number, y: number) => c.drawImage(resim, Math.round(x * o - resim.width / 2), Math.round(y * o - resim.height / 2));
    ortala(this.gezegenler[sektor - 1]!, GEZEGEN.x, GEZEGEN.y);
    ortala(this.simgeler[zorluk - 1]!, SIMGE.x, SIMGE.y);
    const ad = bolumAdi(g.n, this.t);
    if (g.terfi !== null) {
      yaz(ad.split(' · ')[1]!, YAZI_SOL * o, (SATIR - 0.5) * o, 11, '#e8f2ff', 'left');
      return this.terfiCiz(c, g.terfi, saniye, yaz);
    }
    yaz(ad, YAZI_SOL * o, SATIR * o, 12.5, '#e8f2ff', 'left');
    const bar = g.boss?.bar;
    const sag = g.boss ? (bar === 2 ? this.t('serit.bossFazi', { faz: this.t('serit.faz2') }) : bar === 1 ? this.t('serit.bossFazi', { faz: this.t('serit.faz1') }) : this.t('serit.boss'))
      : this.t('serit.dalga', { no: Math.min(g.dalga + 1, g.dalgaSayisi), toplam: g.dalgaSayisi });
    yaz(sag, YAZI_SAG * o, SATIR * o, 10.5, g.boss ? '#ff9678' : '#78cdff', 'right');

    const en = (CIZGI.en - (SEKTOR_BOLUMU - 1) * CIZGI.ara) / SEKTOR_BOLUMU;
    for (let i = 0; i < SEKTOR_BOLUMU; i++) {
      const son = i === SEKTOR_BOLUMU - 1; // Her sektör ana bossla biter
      const simdi = i === bolum - 1;
      c.fillStyle = simdi ? '#f0faff' : i < bolum - 1 ? '#5cc8ff' : son ? '#542520' : '#244454';
      const yol = egik(o, CIZGI.sol + i * (en + CIZGI.ara), CIZGI.ust, en, CIZGI.boy, 2);
      if (simdi) {
        c.strokeStyle = son ? '#ff6050' : '#5cc8ff';
        c.globalAlpha = 0.45 + 0.35 * Math.sin(saniye * 4);
        c.lineWidth = 3 * o;
        c.stroke(yol);
        c.globalAlpha = 1;
      }
      c.fill(yol);
    }
  }

  /** Kara Delik'te: ad, kalan süre ve süre çizgisi. */
  private kapiCiz(c: CanvasRenderingContext2D, { sure }: NonNullable<Goruntu['kapi']>, yaz: Yaz): void {
    const o = this.olcek;
    const sol = GEZEGEN.x - 10;
    const kalan = Math.ceil(sure);
    yaz(this.t('kapi.ad'), sol * o, SATIR * o, 12.5, '#d9a8ff', 'left');
    yaz(`${Math.floor(kalan / 60)}:${String(kalan % 60).padStart(2, '0')}`, YAZI_SAG * o, SATIR * o, 12, '#ffecc4', 'right');
    for (const [oran, renk] of [[1, '#2a1a44'], [sure / karaDelik.sure, '#a45cff']] as const) {
      c.fillStyle = renk;
      if (oran > 0.01) c.fill(egik(o, sol, CIZGI.ust, (CIZGI.sol + CIZGI.en - sol) * oran, CIZGI.boy, 2));
    }
  }

  /** Korsan avında: ad ve sahnedeki gemi. Sıradaki geminin süresi hiçbir yerde yazmaz. */
  private avCiz(c: CanvasRenderingContext2D, { gemi, asama }: NonNullable<Goruntu['av']>, yaz: Yaz): void {
    const o = this.olcek;
    const sol = GEZEGEN.x - 10;
    yaz(this.t('av.ad'), sol * o, 201 * o, 12.5, '#ffb45a', 'left');
    yaz(gemi && asama !== 'uyari' ? this.t(`av.gemi.${gemi}`) : this.t('av.bekleniyor'), YAZI_SAG * o, 201 * o, 11, '#ffe2b0', 'right');
  }

  /** Dünya bossunda: ad, bu saldırının hasarı ve kalan süre. */
  private etkinlikCiz(c: CanvasRenderingContext2D, { saldiri, sure }: NonNullable<Goruntu['etkinlik']>, yaz: Yaz): void {
    const o = this.olcek;
    yaz(this.t('etkinlik.ad'), (GEZEGEN.x - 10) * o, SATIR * o, 12.5, '#ffd777', 'left');
    if (saldiri) yaz(this.t('etkinlik.seritHasar', { hasar: sayiYaz(saldiri.hasar, this.dil), sure: Math.ceil(saldiri.kalan) }), YAZI_SAG * o, SATIR * o, 11, '#ffecc4', 'right');
    const sol = GEZEGEN.x - 10;
    const en = CIZGI.sol + CIZGI.en - sol;
    for (const [oran, renk] of [[1, '#3a2a14'], [sure, '#ffc44d']] as const) {
      c.fillStyle = renk;
      if (oran > 0.01) c.fill(egik(o, sol, CIZGI.ust, en * oran, CIZGI.boy, 2));
    }
  }

  private terfiCiz(c: CanvasRenderingContext2D, reset: number, saniye: number, yaz: Yaz): void {
    const o = this.olcek;
    if (this.rozet.reset !== reset) {
      const rozet = (this.rozet = { reset, resim: null as HTMLCanvasElement | null });
      void gorselYukle(rutbeGorseli(reset)).then((r) => (rozet.resim = boyutlandir(r, 24 * o)));
    }
    c.save();
    c.translate(TERFI.x * o, TERFI.y * o);
    c.strokeStyle = '#ffc846';
    for (const [en, alfa] of [[9, 0.1], [5, 0.2]] as const) {
      c.globalAlpha = alfa * (1.3 + 0.7 * Math.sin(saniye * 3));
      c.lineWidth = en * o;
      c.stroke(this.terfiYolu);
    }
    c.globalAlpha = 1;
    c.fillStyle = '#60400c';
    c.fill(this.terfiYolu);
    c.strokeStyle = '#ffd668';
    c.lineWidth = 2 * o;
    c.stroke(this.terfiYolu);
    c.restore();
    const { resim } = this.rozet;
    if (resim) c.drawImage(resim, Math.round((TERFI.x + 19) * o - resim.width / 2), Math.round((TERFI.y + TERFI.boy / 2) * o - resim.height / 2));
    const metin = this.t('serit.terfiHazir');
    yaz(metin, (TERFI.x + 85) * o, (TERFI.y + 16.6) * o, metin.length > 14 ? 11 : 12.5, '#ffeeb4');
  }
}
