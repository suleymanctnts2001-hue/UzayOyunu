import veri from '../../veri/yildizYiyen.json';
import { pozNoktasi, TITAN_ZAMANI, titanPozu, TOPLAMA_BASI } from '../../mantik/titanSkilleri';
import { titanDurusu, yumusak } from '../../mantik/titanHareketi';
import type { Kademe } from '../../mantik/bossSavasi';
import { isinUcu, ucuSil, type SkilIsigi } from '../bossSkilleri';
import { gorselYukle, onYuz, tuvalAc } from '../gorseller';
import type { Nokta } from '../skillEfektleri';

type C = CanvasRenderingContext2D;
type Resim = HTMLCanvasElement;
const S = veri.serit.skiller;
/** Dizilerin kare eni, `iskelet.json`. */
const [SKIL_ENI, VURUS_ENI] = [334, 185];
/** Şok dalgasının ucu, her karede karenin sol kenarından. */
const DALGA_UCU = [48, 54, 102, 123, 111, 83];
/** Işının parlak topunun ortası ve gövdenin başladığı yer, 7. karede. */
const TOP = { x: 264, sol: 212 } as const;
const YAKIN_YUZ = 0.6;
const SONME = 0.12;
const ISIK = '#ffb040';

/** `videodan`: video pikselinden şerit pikseline. */
type Yer = (x: number, y: number) => Nokta;

export interface TitanSkili {
  kademe: Kademe;
  bas: number;
}

async function yukle(o: number) {
  const kareler = async (yol: string, en: number, boy: number, adet: number): Promise<Resim[]> => {
    const r = await gorselYukle(`yildiz_yiyen/${yol}.png`);
    return Array.from({ length: adet }, (_, i) => {
      const [t, c] = tuvalAc(en * boy * o, r.height * boy * o);
      c.drawImage(r, i * en, 0, en, r.height, 0, 0, t.width, t.height);
      return t;
    });
  };
  const dizi = async (yol: string, boy: number) => {
    const r = await gorselYukle(`yildiz_yiyen/${yol}.png`);
    const [t, c] = tuvalAc(r.width * boy * o, r.height * boy * o);
    c.drawImage(r, 0, 0, t.width, t.height);
    return t;
  };
  const [dalga, meteor, isin, kure, sarmal, yildizHalka, elHalkasi, catlak, patlama] = await Promise.all([
    kareler('skiller/sok_dalgasi', SKIL_ENI, S.dalga, 6), kareler('skiller/meteor', SKIL_ENI, S.meteor, 6),
    gorselYukle('yildiz_yiyen/skiller/isin.png'), kareler('skiller/kuyruklu_kure', SKIL_ENI, S.kure, 5), kareler('vurus/sarmal', VURUS_ENI, S.sarmal, 5),
    dizi('vurus/yildiz_halka', S.vurus), dizi('vurus/yildiz_halka', S.el), dizi('vurus/catlak', S.vurus), dizi('vurus/patlama', S.vurus),
  ]);
  const k = S.isin * o;
  const x0 = SKIL_ENI * 6;
  const [top, tc] = tuvalAc((SKIL_ENI - TOP.sol) * k, isin.height * k);
  tc.drawImage(isin, x0 + TOP.sol, 0, SKIL_ENI - TOP.sol, isin.height, 0, 0, top.width, top.height);
  // Yalnızca yuvarlak top kalır, solundaki ışın kesik durmasın
  const g = tc.createRadialGradient((TOP.x - TOP.sol) * k, top.height / 2, 0, (TOP.x - TOP.sol) * k, top.height / 2, top.height * 0.62);
  g.addColorStop(0.72, '#000');
  g.addColorStop(1, '#0000');
  tc.globalCompositeOperation = 'destination-in';
  tc.fillStyle = g;
  tc.fillRect(0, 0, top.width, top.height);
  // Işının gövdesi boyuna uzatılır, gemiye değen ucu erir
  const [govde, gc] = tuvalAc(S.isinBoyu * o, isin.height * k);
  gc.drawImage(isin, x0 + 4, 0, TOP.sol, isin.height, 0, 0, govde.width, govde.height);
  ucuSil(govde);
  return { dalga, meteor, kure, sarmal, yildizHalka, elHalkasi, catlak, patlama, top, govde, uc: isinUcu(govde) };
}

/** Titanın üç skili. Süreleri `titanSkilleri.ts` söyler, hasar aynı sürelerle işler. */
export class TitanSkilleri {
  isiklar: SkilIsigi[] = [];
  private constructor(readonly r: Awaited<ReturnType<typeof yukle>>, private readonly o: number, private readonly videodan: Yer) {}

  static async yukle(o: number, videodan: Yer): Promise<TitanSkilleri> {
    return new TitanSkilleri(await yukle(o), o, videodan);
  }

  private nokta(kademe: Kademe, t: number, ad: 'el' | 'yildiz', saniye: number, azalt: boolean): Nokta | null {
    const p = pozNoktasi(titanPozu(kademe, t), ad, titanDurusu(saniye, azalt).yukselme);
    if (!p) return null;
    const { x, y } = this.videodan(p.x, p.y);
    return { x: x * this.o, y: y * this.o };
  }
  private orta(c: C, resim: Resim, { x, y }: Nokta, kat = 1): void {
    c.drawImage(resim, x - (resim.width * kat) / 2, y - (resim.height * kat) / 2, resim.width * kat, resim.height * kat);
  }

  /** Bütünü gemilerin arkasından (`arka`), yakın yüzü önünden (`on`) geçer. `hedef`: ana geminin ortası. */
  ciz(c: C, { kademe, bas }: TitanSkili, hedef: Nokta, saniye: number, azalt: boolean, kat: 'arka' | 'on'): void {
    if (kat === 'arka') this.isiklar = [];
    const t = saniye - bas;
    c.save();
    if (kademe === 2) this.rage(c, t, hedef, saniye, azalt, kat);
    else this.ucan(c, kademe, t, hedef, saniye, azalt, kat);
    c.restore();
  }

  private ucan(c: C, kademe: 0 | 1, t: number, hedef: Nokta, saniye: number, azalt: boolean, kat: 'arka' | 'on'): void {
    const { r, o } = this;
    const { cikis, darbeler: [darbe] } = TITAN_ZAMANI[kademe]!;
    if (kademe === 1 && t < cikis) {
      // Meteorlar avucun çevresinde toplanır ve büyür
      const el = this.nokta(1, t, 'el', saniye, azalt);
      if (!el || kat !== 'arka' || t < veri.savas.gecis + 0.3) return;
      const p = Math.min(1, (t - veri.savas.gecis - 0.3) / (cikis - veri.savas.gecis - 0.5));
      const resim = r.meteor[Math.min(5, Math.floor(p * 6))]!;
      const olcu = 0.3 + 0.22 * yumusak(p);
      c.globalAlpha = Math.min(1, p * 5);
      return this.orta(c, resim, { x: el.x - (1 - p) * 26 * o + Math.sin(saniye * 5) * 1.5 * o, y: Math.max((resim.height * olcu) / 2 + o, el.y - 8 * o) }, olcu);
    }
    const p = (t - cikis) / (darbe! - cikis);
    const son = (t - darbe!) / SONME;
    if (p < 0 || son >= 1) return;
    const el = this.nokta(kademe, cikis, 'el', bekle(saniye, t, cikis), azalt)!;
    const yol = Math.min(1, p) ** 1.25;
    const uc = { x: hedef.x + 26 * o, y: hedef.y };
    const yer = { x: el.x + (uc.x - el.x) * yol, y: el.y + (uc.y - el.y) * yol };
    c.translate(yer.x, yer.y);
    c.rotate(Math.atan2(uc.y - el.y, uc.x - el.x) - Math.PI);
    c.globalAlpha = (1 - Math.max(0, son)) * (kat === 'on' ? YAKIN_YUZ : 1) * (azalt ? 0.8 : 1);
    if (kat === 'arka') this.isiklar.push({ ...yer, renk: ISIK, alfa: 0.75 * (1 - Math.max(0, son)) });
    if (kademe === 0) {
      const no = Math.min(5, 2 + Math.floor(p * 6));
      const resim = r.dalga[no]!;
      const olcu = 0.65 + 0.35 * yumusak(p * 3);
      c.scale(olcu, olcu);
      return void c.drawImage(kat === 'on' ? onYuz(resim) : resim, (-DALGA_UCU[no]! / SKIL_ENI) * resim.width, -resim.height / 2);
    }
    const resim = r.meteor[5]!;
    c.rotate(azalt ? 0 : 0.05 * Math.sin(saniye * 13));
    const olcu = 0.52 + 0.48 * yumusak(p * 2.5);
    this.orta(c, kat === 'on' ? onYuz(resim) : resim, { x: resim.width * 0.12, y: 0 }, olcu);
  }

  /** Göğüs yıldızında dönen sarmal büyür, sonra ışın gemiye uzar ve değdiği yerde yanar. */
  private rage(c: C, t: number, hedef: Nokta, saniye: number, azalt: boolean, kat: 'arka' | 'on'): void {
    const { r, o } = this;
    const { cikis } = TITAN_ZAMANI[2]!;
    const bitis = cikis + veri.savas.isin.sure;
    if (t < TOPLAMA_BASI || t > bitis + 0.2) return;
    const yildiz = this.nokta(2, Math.min(t, bitis), 'yildiz', saniye, azalt)!;
    const guc = yumusak((t - TOPLAMA_BASI) / (cikis - TOPLAMA_BASI)) * Math.min(1, (bitis + 0.2 - t) / 0.2);
    const uc = { x: hedef.x + 22 * o, y: hedef.y };
    const aci = Math.atan2(uc.y - yildiz.y, uc.x - yildiz.x) - Math.PI;
    if (t >= cikis) {
      const acik = yumusak((t - cikis) / veri.savas.isin.ilk);
      const sonme = Math.min(1, (bitis + 0.2 - t) / 0.35);
      const en = Math.hypot(uc.x - yildiz.x, uc.y - yildiz.y) * acik;
      const kalin = (0.35 + 0.65 * acik) * (0.6 + 0.4 * sonme) * (azalt ? 1 : 1 + 0.04 * Math.sin(saniye * 23));
      c.save();
      c.translate(yildiz.x, yildiz.y);
      c.rotate(aci);
      c.globalAlpha = sonme * (kat === 'on' ? YAKIN_YUZ : 1);
      const govde = kat === 'on' ? r.uc : r.govde;
      c.drawImage(govde, -en, (-govde.height * kalin) / 2, en * 1.13, govde.height * kalin); // Eriyen sağ ucu topun içinde kalır
      c.restore();
      if (acik >= 0.95) {
        // Işın değerken patlamanın 4. ve 5. karesi birbirine geçer
        const p = azalt ? 0 : 0.5 + 0.5 * Math.sin(saniye * 20);
        const kare = r.patlama.width / 8;
        const boy = (kat === 'arka' ? 1.3 : 0.62) * (azalt ? 0.8 : 1);
        for (const [no, alfa] of [[3, 1 - p], [4, p]] as const) {
          c.globalAlpha = sonme * alfa * (kat === 'on' ? 0.8 : 1);
          c.drawImage(r.patlama, no * kare, 0, kare, r.patlama.height, uc.x - (kare * boy) / 2, uc.y - r.patlama.height * boy * 0.6, kare * boy, r.patlama.height * boy);
        }
        if (kat === 'arka') this.isiklar.push({ ...uc, renk: ISIK, alfa: 0.8 * sonme });
      }
    }
    if (kat !== 'arka') return;
    c.translate(yildiz.x, yildiz.y);
    c.save();
    c.rotate(azalt ? 0 : -saniye * 3.2);
    c.globalAlpha = guc * (t < cikis ? 1 : 0.55);
    this.orta(c, r.sarmal[Math.min(4, Math.floor(guc * 5))]!, { x: 0, y: 0 }, 0.5 + 0.6 * guc);
    c.restore();
    c.rotate(aci);
    c.globalAlpha = guc;
    const olcu = 0.25 + 0.75 * guc;
    c.scale(olcu, olcu);
    const k = S.isin * o;
    c.drawImage(r.top, -(TOP.x - TOP.sol) * k, -r.top.height / 2);
  }

  /** Yumruğun ve fırlatmanın elde açtığı halka, `p` 0-1. */
  elParlamasi(c: C, { kademe }: TitanSkili, p: number, saniye: number, azalt: boolean): void {
    const el = this.nokta(kademe, TITAN_ZAMANI[kademe]!.cikis, 'el', saniye, azalt)!;
    const { elHalkasi: r } = this.r;
    const en = r.width / 8;
    c.globalAlpha = azalt ? 0.6 : 1;
    c.drawImage(r, Math.min(7, Math.floor(p * 8)) * en, 0, en, r.height, el.x - en / 2, el.y - r.height / 2, en, r.height);
    c.globalAlpha = 1;
  }

  /** Göğüs yıldızından çıkan normal atış, ucu solda. */
  mermiCiz(c: C, bas: Nokta, son: Nokta, yol: number, saniye: number): void {
    const resim = this.r.kure[azaltsiz(yol * 5 + 1, 4)]!;
    c.translate(bas.x + (son.x - bas.x) * yol, bas.y + (son.y - bas.y) * yol);
    c.rotate(Math.atan2(son.y - bas.y, son.x - bas.x) - Math.PI);
    c.scale(1, 1 + 0.05 * Math.sin(saniye * 18));
    c.drawImage(resim, -0.41 * resim.width, -0.46 * resim.height);
  }
}
const azaltsiz = (x: number, son: number) => Math.min(son, Math.floor(x));
/** Uçan skilin çıktığı yer sabittir: titan süzülse de el o andaki yerinde sayılır. */
const bekle = (saniye: number, t: number, cikis: number) => saniye - t + cikis;
