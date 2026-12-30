import I from '../../../gorseller/yildiz_yiyen/iskelet.json';
import ayar from '../../veri/serit.json';
import veri from '../../veri/yildizYiyen.json';
import { halkaNoktasi, taslar, titanDurusu } from '../../mantik/titanHareketi';
import type { EtkinlikGoruntusu } from '../../mantik/yildizYiyen';
import { gorselYukle, renkCevir, tuvalAc } from '../gorseller';
import { Titan } from './titan';

type C = CanvasRenderingContext2D;
const S = veri.serit;
const KLASOR = 'yildiz_yiyen/';
/** Yakındaki taş büyür, uzaktaki küçülür. */
const TAS_BOYU = [0.75, 1.5] as const;
const ISIK = '255,190,90';

/** Bir video pikselinin şeritteki yeri: titanın çevresindeki her şey videonun ölçüsünü kullanır. */
export const videodan = (x: number, y: number) => ({ x: S.titan.x + x * S.titan.olcek, y: S.titan.y + y * S.titan.olcek });
const DURUS = I.on_durus_yeri;

async function yukle(o: number) {
  const al = async (ad: string, boy: number, suzgec = 'none') => {
    const r = await gorselYukle(`${KLASOR}${ad}.png`);
    const [t, c] = tuvalAc(r.width * boy * o, r.height * boy * o);
    c.filter = suzgec;
    c.drawImage(r, 0, 0, t.width, t.height);
    return t;
  };
  // Arka plan ve zemin aynı boyda ve aynı yerdedir. Zeminin üst kenarı ufuk çizgisine oturur.
  const serit = async (ad: string) => {
    const r = await gorselYukle(`${KLASOR}${ad}.png`);
    const [t, c] = tuvalAc(ayar.genislik * o, ayar.yukseklik * o);
    const k = S.zemin.olcek * o;
    c.drawImage(r, S.zemin.x * o, S.zemin.ufuk * o - UFUK * k, r.width * k, r.height * k);
    return t;
  };
  const bar = S.bar.genislik / 2172;
  const [arka, zemin, cerceve, can, sure, titan, gezegenler, tasResimleri] = await Promise.all([
    serit('arka_plan'), serit('zemin'), al('can_bari/cerceve', bar), al('can_bari/can', bar), al('can_bari/sure', bar),
    Titan.yukle(DURUS.olcek * S.titan.olcek * o),
    Promise.all([1, 2, 3, 4].map((n) => al(`gezegen/gezegen_${n}`, S.gezegen.olcek, `brightness(${I.gezegen.parlaklik})`))),
    Promise.all(Array.from({ length: 9 }, (_, n) => al(`taslar/tas_${n}`, S.titan.olcek * TAS_BOYU[1]))),
  ]);
  const lekeYap = (renk: string) => {
    const [t, c] = tuvalAc(128, 128);
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${renk},1)`);
    g.addColorStop(0.5, `rgba(${renk},.45)`);
    g.addColorStop(1, `rgba(${renk},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return t;
  };
  const uzakTaslar = tasResimleri.map((t) => renkCevir(t, 'brightness(.6)'));
  return { uzakTaslar, arka, zemin, cerceve, can, sure, titan, gezegenler, tasResimleri, golge: lekeYap('0,0,0'), isik: lekeYap(ISIK) };
}
/** Zeminin düz üst kenarı, `zemin.png` pikseli. */
const UFUK = 592;

/** Yıldız Yiyen'in sahnesi. Sıra `iskelet.json` içindeki `sahne_sirasi`dır. */
export class EtkinlikSahnesi {
  azalt = false;
  private duran: { asama: number; tuval: HTMLCanvasElement } | null = null;
  private constructor(private readonly r: Awaited<ReturnType<typeof yukle>>, private readonly o: number) {}

  static async yukle(olcek: number): Promise<EtkinlikSahnesi> {
    return new EtkinlikSahnesi(await yukle(olcek), olcek);
  }

  /** Kıpırdamayan üç katman bir kez birleştirilir. */
  private duranZemin(asama: number): HTMLCanvasElement {
    if (this.duran?.asama === asama) return this.duran.tuval;
    const { r, o } = this;
    const [tuval, c] = tuvalAc(r.arka.width, r.arka.height);
    const g = r.gezegenler[asama - 1]!;
    c.drawImage(r.arka, 0, 0);
    c.drawImage(g, S.gezegen.x * o - g.width / 2, S.gezegen.y * o - g.height / 2);
    c.drawImage(r.zemin, 0, 0);
    this.duran = { asama, tuval };
    return tuval;
  }

  /** Arka plan, gezegen, zemin, titanın gölgesi ve ışığı. */
  zeminCiz(c: C, saniye: number, { asama }: EtkinlikGoruntusu): void {
    const { r, o } = this;
    c.drawImage(this.duranZemin(asama), 0, 0);
    const { yukselme, yildiz } = titanDurusu(saniye, this.azalt);
    const yer = videodan(I.yan_pozlar.bel_videoda[0]!, 0).x * o;
    const y = (S.zemin.ufuk + 14) * o;
    const leke = (resim: HTMLCanvasElement, en: number, boy: number, alfa: number) => {
      c.globalAlpha = alfa;
      c.drawImage(resim, yer - (en * o) / 2, y - (boy * o) / 2, en * o, boy * o);
    };
    c.globalCompositeOperation = 'lighter';
    leke(r.isik, 300, 44, 0.26 + 0.08 * yildiz);
    c.globalCompositeOperation = 'source-over';
    const kucuk = 1 - (yukselme / veri.bekleme.suzulme) * 0.1; // Titan yükselince gölge küçülür
    leke(r.golge, 150 * kucuk, 19 * kucuk, 0.85 * kucuk);
    c.globalAlpha = 1;
  }

  /** Titan ve çevresinde dönen taşlar. */
  titanCiz(c: C, saniye: number): void {
    const { r, o } = this;
    const { yukselme } = titanDurusu(saniye, this.azalt);
    this.halka(c, saniye, false);
    const [gx, gy] = DURUS.govde_sol_ust_videoda as [number, number];
    const yer = videodan(gx, gy - yukselme);
    const boy = DURUS.olcek * S.titan.olcek;
    c.drawImage(r.titan.ciz(saniye, this.azalt), (yer.x - Titan.KUTU.x * boy) * o, (yer.y - Titan.KUTU.y * boy) * o);
    this.halka(c, saniye, true);
  }

  /** Halkanın ve taşların bir yarısı: arkadaki titandan önce, öndeki sonra çizilir. */
  private halka(c: C, saniye: number, on: boolean): void {
    const { r, o } = this;
    c.save();
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = halkaNoktasi((on ? 0 : Math.PI) + (i / 40) * Math.PI);
      const { x, y } = videodan(p.x, p.y);
      c.lineTo(x * o, y * o);
    }
    c.globalCompositeOperation = 'lighter';
    for (const [kalin, alfa] of on ? [[2.6, 0.16], [0.9, 0.8]] as const : [[0.8, 0.42]] as const) {
      c.lineWidth = kalin * o;
      c.strokeStyle = `rgba(230,150,50,${alfa})`;
      c.stroke();
    }
    c.restore();
    for (const t of taslar(saniye, this.azalt).filter((t) => t.on === on).sort((a, b) => a.yakinlik - b.yakinlik)) {
      const resim = (on ? r.tasResimleri : r.uzakTaslar)[t.no]!;
      const { x, y } = videodan(t.x, t.y);
      const boy = (TAS_BOYU[0] + (TAS_BOYU[1] - TAS_BOYU[0]) * t.yakinlik) / TAS_BOYU[1];
      c.save();
      c.translate(x * o, y * o);
      c.rotate(t.donus);
      c.scale(boy, boy);
      c.drawImage(resim, -resim.width / 2, -resim.height / 2);
      c.restore();
    }
  }

  /** Üstte bossun canı, altta saldırının kalan süresi. Dolgu sağdan kırpılır, esnetilmez. */
  barCiz(c: C, { can, sure }: EtkinlikGoruntusu): void {
    const { r, o } = this;
    const k = (S.bar.genislik / 2172) * o;
    const [x, y] = [S.bar.x * o, S.bar.y * o];
    c.drawImage(r.cerceve, x, y);
    for (const [resim, oran, yer] of [[r.can, can, I.can_bari.can.yer], [r.sure, sure, I.can_bari.sure.yer]] as const) {
      const en = resim.width * Math.max(0, Math.min(1, oran));
      if (en >= 1) c.drawImage(resim, 0, 0, en, resim.height, x + yer[0]! * k, y + yer[1]! * k, en, resim.height);
    }
  }
}
