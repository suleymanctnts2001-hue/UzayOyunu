import { bolumYazisi, bolumBul } from '../mantik/bolum';
import { salinim } from '../mantik/hareket';
import type { DusmanTipi } from '../mantik/formuller';
import type { Goruntu } from '../mantik/oyun';
import { OYUNCU, type BossDurumu } from '../mantik/savas';
import type { Anahtar } from '../dil';
import type { Kare } from '../pencere/kanallar';
import dusmanVerisi from '../veri/dusmanlar.json';
import savasVerisi from '../veri/savas.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import type { Gemi } from './gemi';
import { boyutlandir, disCizgi, gorselYukle, siluet } from './gorseller';

interface Nokta {
  x: number;
  y: number;
}
interface DusmanResmi {
  resim: HTMLCanvasElement;
  beyaz: HTMLCanvasElement;
}
interface Efekt {
  resim: CanvasImageSource & { width: number; height: number };
  kare: number; // Yatay dizideki kare sayısı
  boy: number;
  x: number;
  y: number;
  gecen: number;
  sure: number;
}
interface Yazi {
  metin: string;
  renk: string;
  boy: number;
  x: number;
  y: number;
  gecen: number;
}
/** Düşmanın yalnızca çizimi ilgilendiren hâli. */
interface DusmanIzi {
  yer: Nokta;
  parlama: number;
  tepme: number;
  can: number; // Yumuşak azalan can barı
}

const DURUM_IKONU: Record<BossDurumu, string> = { ofke: 'durum/ofke.png', hurdaZirhi: 'durum/savunma_artis.png' };
const YAZI_SURESI = 0.8;
const DOSYA = Object.keys(dusmanVerisi.tipler) as DusmanTipi[];

async function resimleriYukle(olcek: number) {
  const klasor = sektorler[0]!.dusmanKlasoru;
  const dusman = async (tip: DusmanTipi): Promise<[DusmanTipi, DusmanResmi]> => {
    const kaynak = await gorselYukle(`${klasor}/${tip}.png`);
    const resim = disCizgi(boyutlandir(kaynak, dusmanVerisi.tipler[tip].genislik * olcek), olcek, '#a9b8d8');
    return [tip, { resim, beyaz: siluet(resim, '#ffffff') }];
  };
  const kucuk = async (yol: string, boy: number, ters = false) => boyutlandir(await gorselYukle(yol), boy * olcek, ters);
  const [dusmanlar, plazma, dusmanMermisi, vurusMavi, vurusTuruncu, kritik, namlu, patlama, ofke, hurdaZirhi] =
    await Promise.all([
      Promise.all(DOSYA.map(dusman)),
      kucuk('efektler/mermi/plazma.png', 34),
      kucuk('efektler/mermi/dusman.png', 26, true),
      kucuk('efektler/vurus_mavi.png', 34),
      kucuk('efektler/vurus_turuncu.png', 30),
      kucuk('efektler/kritik.png', 52),
      kucuk('efektler/namlu.png', 26),
      gorselYukle('efektler/patlama_8kare.png'),
      kucuk(DURUM_IKONU.ofke, 16),
      kucuk(DURUM_IKONU.hurdaZirhi, 16),
    ]);
  return {
    dusman: Object.fromEntries(dusmanlar) as Record<DusmanTipi, DusmanResmi>,
    plazma, dusmanMermisi, vurusMavi, vurusTuruncu, kritik, namlu, patlama,
    durum: { ofke, hurdaZirhi } satisfies Record<BossDurumu, HTMLCanvasElement>,
  };
}

/** Savaşı çizer. Kural bilmez: gelen görüntüyü ve olayları gösterir. */
export class SavasCizimi {
  private g: Goruntu | null = null;
  private gelisAni = 0;
  private izler = new Map<number, DusmanIzi>();
  private efektler: Efekt[] = [];
  private yazilar: Yazi[] = [];
  private oyuncuCani = 1;

  private constructor(
    private readonly r: Awaited<ReturnType<typeof resimleriYukle>>,
    private readonly oyuncu: Gemi,
    private readonly olcek: number,
    private readonly t: (anahtar: Anahtar) => string,
  ) {}

  static async yukle(oyuncu: Gemi, olcek: number, t: (anahtar: Anahtar) => string): Promise<SavasCizimi> {
    return new SavasCizimi(await resimleriYukle(olcek), oyuncu, olcek, t);
  }

  get bossOdasi(): boolean {
    return this.g !== null && bolumBul(this.g.n).tur !== 'normal';
  }

  al({ goruntu, olaylar }: Kare, saniye: number): void {
    if (this.g?.savasNo !== goruntu.savasNo) {
      this.izler.clear();
      this.oyuncuCani = 1;
    }
    this.g = goruntu;
    this.gelisAni = saniye;
    for (const d of goruntu.dusmanlar) {
      if (!this.izler.has(d.id)) this.izler.set(d.id, { yer: this.yuvaYeri(d.yuva), parlama: 0, tepme: 0, can: 1 });
    }
    for (const olay of olaylar) {
      const kimlik = 'hedef' in olay ? olay.hedef : 'kaynak' in olay ? olay.kaynak : OYUNCU;
      const yer = kimlik === OYUNCU ? this.oyuncu.merkez(saniye) : this.izler.get(kimlik)?.yer;
      if (!yer) continue;
      const iz = this.izler.get(kimlik);
      switch (olay.tur) {
        case 'atis':
          if (kimlik === OYUNCU) {
            this.oyuncu.tepme = 1;
            this.efektEkle(this.r.namlu, this.oyuncu.burun(saniye), 0.1);
          } else if (iz) iz.tepme = 1;
          break;
        case 'vurus': {
          if (kimlik === OYUNCU) this.oyuncu.parlama = 0.6;
          else if (iz) iz.parlama = 1;
          const sac = { x: yer.x + this.sapma(18), y: yer.y + this.sapma(10) };
          this.efektEkle(kimlik === OYUNCU ? this.r.vurusTuruncu : olay.kritik ? this.r.kritik : this.r.vurusMavi, sac, 0.18);
          this.yaziEkle(
            String(Math.max(1, Math.round(olay.hasar))),
            kimlik === OYUNCU ? '#ff8a7a' : olay.kritik ? '#ffd34d' : '#ffffff',
            olay.kritik ? 17 : 12,
            { x: yer.x + this.sapma(26), y: yer.y - 14 * this.olcek },
          );
          break;
        }
        case 'kacinma':
          this.yaziEkle(this.t('serit.kacindi'), '#9be7ff', 11, yer);
          break;
        case 'olum': {
          const tip = this.sonTipler.get(kimlik);
          const genislik = tip ? dusmanVerisi.tipler[tip].genislik : 130;
          this.efektler.push({ resim: this.r.patlama, kare: 8, boy: genislik * 1.35 * this.olcek, ...yer, gecen: 0, sure: 0.55 });
          break;
        }
      }
    }
    this.sonTipler = new Map(goruntu.dusmanlar.map((d) => [d.id, d.tip]));
  }
  private sonTipler = new Map<number, DusmanTipi>();

  ciz(c: CanvasRenderingContext2D, saniye: number, dt: number): void {
    const { g, olcek } = this;
    if (!g) return;
    this.sondur(dt);

    const gecen = saniye - this.gelisAni; // Oyun adımları arasını doldurur
    for (const d of g.dusmanlar) {
      const iz = this.izler.get(d.id)!;
      const { resim, beyaz } = this.r.dusman[d.tip];
      const kalan = (1 - Math.min(1, d.giris + (d.giris < 1 ? gecen / savasVerisi.girisSuresi : 0))) ** 2;
      const yuva = this.yuvaYeri(d.yuva);
      iz.yer = {
        x: yuva.x + kalan * (c.canvas.width - yuva.x + resim.width),
        y: yuva.y + salinim(saniye, 2.5 * olcek, 3.1, d.id * 1.3),
      };
      const sol = Math.round(iz.yer.x - resim.width / 2 + iz.tepme * 3 * olcek);
      const ust = Math.round(iz.yer.y - resim.height / 2);
      c.drawImage(resim, sol, ust);
      if (iz.parlama > 0) {
        c.globalAlpha = iz.parlama * 0.8;
        c.drawImage(beyaz, sol, ust);
        c.globalAlpha = 1;
      }
      iz.can += (d.can / d.enCokCan - iz.can) * Math.min(1, dt * 12);
      if (d.tip !== 'boss' && d.tip !== 'miniboss' && d.can < d.enCokCan) {
        const en = Math.min(resim.width * 0.8, 56 * olcek);
        this.bar(c, iz.yer.x - en / 2, ust - 6 * olcek, en, 3 * olcek, iz.can, '#ff5a4d');
      }
    }

    if (g.sonuc !== 'yenildi') this.oyuncu.ciz(c, saniye);
    for (const m of g.mermiler) {
      const oyuncudan = m.kaynak === OYUNCU;
      const bas = oyuncudan ? this.oyuncu.burun(saniye) : this.izler.get(m.kaynak)?.yer;
      const son = m.hedef === OYUNCU ? this.oyuncu.merkez(saniye) : this.izler.get(m.hedef)?.yer;
      if (!bas || !son) continue;
      const yol = Math.min(1, m.yol + gecen / savasVerisi.mermiSuresi);
      const resim = oyuncudan ? this.r.plazma : this.r.dusmanMermisi;
      c.drawImage(resim, bas.x + (son.x - bas.x) * yol - resim.width / 2, bas.y + (son.y - bas.y) * yol - resim.height / 2);
    }

    for (const e of this.efektler) {
      const kareEni = e.resim.width / e.kare;
      const kare = Math.min(e.kare - 1, Math.floor((e.gecen / e.sure) * e.kare));
      const yukseklik = (e.boy * e.resim.height) / kareEni;
      if (e.kare === 1) c.globalAlpha = Math.max(0, 1 - e.gecen / e.sure);
      c.drawImage(e.resim, kare * kareEni, 0, kareEni, e.resim.height, e.x - e.boy / 2, e.y - yukseklik / 2, e.boy, yukseklik);
      c.globalAlpha = 1;
    }
    for (const y of this.yazilar) {
      c.globalAlpha = Math.min(1, (1 - y.gecen / YAZI_SURESI) * 2);
      this.yaz(c, y.metin, y.x, y.y - y.gecen * 26 * olcek, y.boy, y.renk);
      c.globalAlpha = 1;
    }
    this.arayuz(c, g, dt);
  }

  private arayuz(c: CanvasRenderingContext2D, g: Goruntu, dt: number): void {
    const o = this.olcek;
    const en = c.canvas.width;
    this.oyuncuCani += (g.can / g.enCokCan - this.oyuncuCani) * Math.min(1, dt * 12);
    this.bar(c, 124 * o, 139 * o, 108 * o, 6 * o, this.oyuncuCani, this.oyuncuCani < 0.3 ? '#ff5a4d' : '#3ddc84');

    this.yaz(c, bolumYazisi(g.n), 22 * o, 15 * o, 13, '#dff3ff', 'left');
    if (g.dalgaSayisi > 1) {
      for (let i = 0; i < g.dalgaSayisi; i++) {
        c.fillStyle = i <= g.dalga ? '#4cc3ff' : '#4cc3ff40';
        c.fillRect((74 + i * 11) * o, 12.5 * o, 8 * o, 5 * o);
      }
    }

    const oda = bolumBul(g.n);
    const boss = g.dusmanlar.find((d) => d.tip === 'boss' || d.tip === 'miniboss');
    if (boss) {
      const kunye = sektorler[oda.sektor - 1]![oda.tur === 'boss' ? 'boss' : 'miniboss'];
      const x = en / 2 - 130 * o;
      this.bar(c, x, 20 * o, 260 * o, 7 * o, this.izler.get(boss.id)!.can, '#ff5a4d');
      this.yaz(c, this.t(`dusman.${kunye.ad}` as Anahtar), en / 2, 12 * o, 11, '#ffd9d2');
      g.bossDurumlari.forEach((durum, i) => c.drawImage(this.r.durum[durum], x + (266 + i * 18) * o, 15 * o));
    }
    if (g.sonuc !== 'suruyor') {
      const kazandi = g.sonuc === 'kazandi';
      this.yaz(c, this.t(kazandi ? 'serit.kazandi' : 'serit.yenildi'), en / 2, 80 * o, 18, kazandi ? '#8ff0b5' : '#ff9d8f');
    }
  }

  private sondur(dt: number): void {
    for (const varlik of [this.oyuncu, ...this.izler.values()]) {
      varlik.parlama = Math.max(0, varlik.parlama - dt * 7);
      varlik.tepme = Math.max(0, varlik.tepme - dt * 8);
    }
    for (const e of [...this.efektler, ...this.yazilar]) e.gecen += dt;
    this.efektler = this.efektler.filter((e) => e.gecen < e.sure);
    this.yazilar = this.yazilar.filter((y) => y.gecen < YAZI_SURESI);
  }

  private yuvaYeri(yuva: number): Nokta {
    const y = ayar.yerlesim.yuvalar[yuva]!;
    return { x: y.x * this.olcek, y: y.y * this.olcek };
  }
  private sapma(miktar: number): number {
    return (Math.random() - 0.5) * miktar * this.olcek;
  }
  private efektEkle(resim: HTMLCanvasElement, yer: Nokta, sure: number): void {
    this.efektler.push({ resim, kare: 1, boy: resim.width, ...yer, gecen: 0, sure });
  }
  private yaziEkle(metin: string, renk: string, boy: number, yer: Nokta): void {
    this.yazilar.push({ metin, renk, boy, ...yer, gecen: 0 });
  }
  private bar(c: CanvasRenderingContext2D, x: number, y: number, en: number, boy: number, oran: number, renk: string): void {
    const p = this.olcek;
    c.fillStyle = '#4cc3ff80';
    c.fillRect(x - p, y - p, en + 2 * p, boy + 2 * p);
    c.fillStyle = '#050b1c';
    c.fillRect(x, y, en, boy);
    c.fillStyle = renk;
    c.fillRect(x, y, en * Math.max(0, Math.min(1, oran)), boy);
  }
  private yaz(c: CanvasRenderingContext2D, metin: string, x: number, y: number, boy: number, renk: string, hiza: CanvasTextAlign = 'center'): void {
    c.font = `700 ${boy * this.olcek}px "Segoe UI", system-ui, sans-serif`;
    c.textAlign = hiza;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 3 * this.olcek;
    c.strokeStyle = '#030814d0';
    c.strokeText(metin, x, y);
    c.fillStyle = renk;
    c.fillText(metin, x, y);
  }
}
