import type { Cevir } from '../dil';
import type { Destek } from '../mantik/destek';
import type { Goruntu } from '../mantik/oyun';
import { donusBari, DONUS, dronlar, PATLAMA, tamirOrani } from '../mantik/tamir';
import type { Filo } from './filo';
import { boyutlandir, cerceveYolu, gorselYukle, siluet, tuvalAc } from './gorseller';
import type { Yaz } from './oyuncuPaneli';

type Resim = HTMLCanvasElement;
const ETIKET = { en: 63, boy: 13.5 };
const DUMAN = 7;
const TURUNCU = '#ffa04a';
const MAVI = '#7fe4ff';
const SONME = 0.35; // Savaş bitince enkazın kaybolma süresi

/** Canı biten desteğin görüntüsü: patlama, enkaz, iki tamir dronu, etiket ve dönüş. */
export class TamirCizimi {
  /** Vurulduğu ve döndüğü anlar. */
  private readonly vuruldu = new Map<Destek, number>();
  private readonly dondu = new Map<Destek, number>();
  private bitis: { an: number; oranlar: Map<Destek, number> } | null = null;
  azalt = false;

  private constructor(private readonly r: Awaited<ReturnType<typeof resimler>>, private readonly olcek: number, private readonly t: Cevir) {}

  static async yukle(olcek: number, t: Cevir): Promise<TamirCizimi> {
    return new TamirCizimi(await resimler(olcek), olcek, t);
  }

  /** Yeni bölüm: hiçbir şey kalmaz. */
  temizle(): void {
    this.vuruldu.clear();
    this.dondu.clear();
    this.bitis = null;
  }

  al(eski: Goruntu | null, yeni: Goruntu, saniye: number): void {
    if (eski?.savasNo !== yeni.savasNo) this.temizle();
    if (yeni.sonuc !== 'suruyor') {
      if (this.bitis) return;
      this.bitis = { an: saniye, oranlar: new Map(yeni.destekler.map((d, i) => [d, oranBul(yeni, i)] as const).filter((_, i) => yeni.destekCanlari[i]! <= 0)) };
      this.dondu.clear();
      return;
    }
    yeni.destekler.forEach((d, i) => {
      const saglam = yeni.destekCanlari[i]! > 0;
      if (!saglam && !this.vuruldu.has(d)) {
        // Oyun tamirin ortasında açıldıysa patlama yeniden oynamaz
        this.vuruldu.set(d, saniye - (eski?.savasNo === yeni.savasNo ? 0 : 60));
        this.dondu.delete(d);
      } else if (saglam && this.vuruldu.delete(d)) this.dondu.set(d, saniye);
    });
  }

  /** Vurulan geminin gövdesi: kararmış enkaz, soldan sağa renklenen kısım ve duman. */
  enkaz(c: CanvasRenderingContext2D, filo: Filo, d: Destek, saniye: number, g: Goruntu): void {
    const sonme = this.bitis ? 1 - (saniye - this.bitis.an) / SONME : 1;
    const oran = this.bitis ? (this.bitis.oranlar.get(d) ?? 0) : oranBul(g, g.destekler.indexOf(d));
    if (sonme <= 0) return;
    const gemi = filo.gemiler[d];
    const { x, y } = gemi.merkez(saniye);
    const o = this.olcek;
    const adet = this.azalt ? 3 : DUMAN;
    for (let i = 0; i < adet; i++) {
      const p = (saniye / 2.6 + i / adet) % 1;
      const boy = (9 + 15 * p) * o;
      c.globalAlpha = sonme * 0.3 * Math.sin(p * Math.PI) * (1 - 0.6 * oran);
      c.drawImage(this.r.duman, x + (-8 - 20 * p + 5 * Math.sin(i * 2.4)) * o - boy / 2, y + (-6 - 22 * p) * o - boy / 2, boy, boy);
    }
    c.globalAlpha = 1;
    gemi.enkazCiz(c, saniye, oran, sonme);
  }

  /** Gemilerin üstüne: patlama, dronlar, ışın, dönüş parlaması. */
  ust(c: CanvasRenderingContext2D, filo: Filo, saniye: number, g: Goruntu): void {
    const o = this.olcek;
    const isik = (r: Resim, x: number, y: number, boy: number, alfa: number) => {
      if (alfa <= 0) return;
      c.globalAlpha = Math.min(1, alfa);
      const en = boy * o;
      const yuk = (en * r.height) / r.width;
      c.drawImage(r, x - en / 2, y - yuk / 2, en, yuk);
    };
    c.save();
    for (const d of g.destekler) {
      const gemi = filo.gemiler[d];
      const { x, y } = gemi.merkez(saniye);
      const bas = this.vuruldu.get(d);
      const donus = this.dondu.get(d);
      const gecen = bas === undefined ? Infinity : saniye - bas;
      c.globalCompositeOperation = 'lighter';
      if (gecen < PATLAMA) {
        const p = gecen / PATLAMA;
        const s = this.azalt ? 0.5 : 1;
        for (const boy of [40 + 95 * p, 30 + 60 * p]) isik(this.r.patlama, x, y, boy, s * (1 - p) * 1.6);
        isik(this.r.parlama, x, y, 60 - 20 * p, s * (1 - p * 1.6));
        isik(this.r.halka, x, y, 20 + 120 * p, s * (1 - p) * 1.5);
        isik(this.r.kivilcim, x, y, 25 + 95 * p, s * (1 - p) * 1.2);
      }
      if (this.bitis) continue;
      const donusGecen = donus === undefined ? null : saniye - donus;
      if (donusGecen !== null && donusGecen < DONUS) {
        const p = donusGecen / DONUS;
        const s = this.azalt ? 0.4 : 1;
        isik(this.r.maviParlama, x, y, 95 - 30 * p, s * (1.3 - p * 1.8));
        for (const boy of [26 + 80 * p, 24 + 76 * p]) isik(this.r.maviHalka, x, y, boy, 1 - p);
      }
      if (bas === undefined && (donusGecen === null || donusGecen > 1)) continue;
      const oran = bas === undefined ? 1 : oranBul(g, g.destekler.indexOf(d));
      const { en, boy } = gemi.boyut;
      const sinirX = (oran - 0.5) * (en / o);
      const kaynak = { x: x + sinirX * o, y: y + 2 * o };
      if (bas !== undefined && gecen > PATLAMA) {
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 0.95;
        c.fillStyle = '#dff6ff';
        c.fillRect(kaynak.x - 0.6 * o, y - boy / 2 - 3 * o, 1.2 * o, boy + 6 * o);
      }
      dronlar(saniye, gecen, sinirX, bas === undefined ? donusGecen : null).forEach((dr, i) => {
        const [dx, dy] = [x + dr.x * o, y + dr.y * o];
        if (dr.isin) {
          const ucY = kaynak.y + (i === 0 ? -5 : 6) * o;
          const titreme = 0.65 + 0.35 * Math.sin(saniye * 40 + i);
          c.globalCompositeOperation = 'lighter';
          c.lineCap = 'round';
          for (const [renk, kalin, alfa] of [['#3fb4ff', 2.4, 0.35], ['#c8f4ff', 0.9, 0.95]] as const) {
            c.strokeStyle = renk;
            c.lineWidth = kalin * o;
            c.globalAlpha = alfa * titreme;
            c.beginPath();
            c.moveTo(dx, dy + (i === 0 ? 7 : -5) * o);
            c.lineTo(kaynak.x, ucY);
            c.stroke();
          }
          isik(this.r.parlama, kaynak.x, ucY, 11 + 6 * titreme, 0.9 * titreme);
        }
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = dr.alfa;
        c.drawImage(this.r.dron, dx - this.r.dron.width / 2, dy - this.r.dron.height / 2);
      });
    }
    c.restore();
  }

  /** "Tamir 9 sn" kutusu. `ustSira`: altındaki desteğin can barına taşmasın diye gemiye yakın durur. */
  etiket(c: CanvasRenderingContext2D, filo: Filo, d: Destek, saniye: number, g: Goruntu, yaz: Yaz, ustSira: boolean): void {
    const bas = this.vuruldu.get(d);
    if (bas === undefined || saniye - bas < PATLAMA * 0.7) return;
    const o = this.olcek;
    const { x, y } = filo.gemiler[d].merkez(saniye);
    const i = g.destekler.indexOf(d);
    const [w, h] = [Math.round(ETIKET.en * o), Math.round(ETIKET.boy * o)];
    const [sol, ust] = [Math.round(x - w / 2), Math.round(y + (ustSira ? 18.5 : 26) * o)];
    c.save();
    c.translate(sol, ust);
    c.fillStyle = '#06122af0';
    c.fill(cerceveYolu(w, h, 4 * o, 0));
    c.fillStyle = '#14304e';
    c.fillRect(4 * o, h - 3.2 * o, w - 8 * o, 1.6 * o);
    c.fillStyle = '#4fc0ee';
    c.fillRect(4 * o, h - 3.2 * o, (w - 8 * o) * oranBul(g, i), 1.6 * o);
    c.strokeStyle = '#58b4f0';
    c.lineWidth = o;
    c.stroke(cerceveYolu(w, h, 4 * o, 0.5 * o));
    c.restore();
    yaz(this.t('serit.tamir'), sol + 5 * o, ust + 6 * o, 8.5, '#b9d6f2', 'left', 1);
    yaz(this.t('serit.donus', { sn: Math.ceil(g.destekDonusleri[i]!) }), sol + w - 5 * o, ust + 6 * o, 8.5, '#ffffff', 'right', 1);
  }

  /** "GERİ DÖNDÜ" yazısının süresi. */
  yeniDondu(d: Destek, saniye: number): boolean {
    return saniye - (this.dondu.get(d) ?? -Infinity) < 1.4;
  }

  /** Yeni dönen geminin barı dolarak gelir. */
  bar(d: Destek, saniye: number, oran: number): number {
    const an = this.dondu.get(d);
    return an === undefined ? oran : donusBari(saniye - an, oran);
  }
}

const oranBul = (g: Goruntu, i: number) => tamirOrani(g.destekDonusleri[i]!, g.destekDonusSuresi);

async function resimler(olcek: number) {
  const efekt = async (ad: string, renk: string, boy: number) => siluet(boyutlandir(await gorselYukle(`sandiklar/efekt/${ad}.png`), boy * olcek), renk);
  const [patlama, halka, kivilcim, maviParlama, maviHalka, parlama] = await Promise.all([
    efekt('isik_patlamasi', TURUNCU, 115), efekt('halka', TURUNCU, 140), efekt('kivilcim', '#ffd08a', 120),
    efekt('parlama', '#c4f4ff', 85), efekt('halka', MAVI, 100), efekt('parlama', '#fff2c4', 60),
  ]);
  const [duman, c] = tuvalAc(24 * olcek, 24 * olcek);
  const r = duman.width / 2;
  const gecis = c.createRadialGradient(r, r, 0, r, r, r);
  gecis.addColorStop(0, '#9aa4b4');
  gecis.addColorStop(1, '#9aa4b400');
  c.fillStyle = gecis;
  c.fillRect(0, 0, duman.width, duman.height);
  return { patlama, halka, kivilcim, maviParlama, maviHalka, parlama, duman, dron: boyutlandir(await gorselYukle('dronlar/tamir_drone.png'), 20 * olcek) };
}
