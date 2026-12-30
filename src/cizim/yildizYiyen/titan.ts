import I from '../../../gorseller/yildiz_yiyen/iskelet.json';
import veri from '../../veri/yildizYiyen.json';
import { dumanKaymasi, KolInisi, titanDurusu } from '../../mantik/titanHareketi';
import { gorselYukle, tuvalAc } from '../gorseller';

type C = CanvasRenderingContext2D;
type Nokta = readonly number[];
const B = veri.bekleme;
const RAD = Math.PI / 180;
const KLASOR = 'yildiz_yiyen/';
/** Dönen parça keskin kalsın diye resimler çizilecek boydan bu kadar büyük tutulur. */
const PAY = 1.5;
/** Zırh omuzda kalır, kolun dönüşünün yalnızca bu kadarını yapar. */
const ZIRH_PAYI = 0.18;
/** Küçük el karelerinin büyük ele oranı ve bilek eklemi, `titan_kareler` hücresinde. */
const EL_KARESI = { oran: 595 / 141, eklem: [112, 106.5] } as const;

const parca = (ad: string) => I.parcalar.find((p) => p.ad === ad)!;
const [DUMAN, ARKA_KOL, BAS, ON_KOL, EL_ACIK, EL_PENCE, ZIRH] = ['duman', 'arka_kol', 'bas_kapali', 'on_kol', 'el_acik', 'el_pence', 'omuz_zirhi'].map(parca) as unknown as [P, P, P, P, P, P, P];
type P = { eklem: Nokta; govdede: Nokta; olcek: number; aci: number; el_noktasi_eklemden: Nokta };

async function yukle(boy: number) {
  const al = async (ad: string, kat = 1) => {
    const r = await gorselYukle(`${KLASOR}${ad}.png`);
    const [t, c] = tuvalAc(r.width * boy * kat, r.height * boy * kat);
    c.drawImage(r, 0, 0, t.width, t.height);
    return t;
  };
  const [duman, arkaKol, govde, bas, onKol, elAcik, elPence, zirh, kareler] = await Promise.all([
    al('duman'), al('arka_kol'), al('govde'), al('bas_kapali'), al('on_kol'), al('el_acik'), al('el_pence'), al('omuz_zirhi'), gorselYukle(`${KLASOR}titan_kareler.png`),
  ]);
  // Hızlı geçişte kullanılan el kareleri: açık elden pençeye
  const [hen, hboy] = I.kareler.hucre as [number, number];
  const satir = I.kareler.satirlar.indexOf('el');
  const elKareleri = I.kareler.el_kapanisi.slice(0, 4).map((no) => {
    const k = EL_KARESI.oran * boy;
    const [t, c] = tuvalAc(hen * k, hboy * k);
    c.drawImage(kareler, no * hen, satir * hboy, hen, hboy, 0, 0, t.width, t.height);
    return t;
  });
  // Göğüs yıldızının ışığı: gövdenin yalnızca yıldız çevresi, toplamalı renkle üstüne biner
  const [yildiz, yc] = tuvalAc(govde.width, govde.height);
  const [yx, yy] = I.bekleme.merkez_yildiz_govdede.map((x) => x * boy) as [number, number];
  const g = yc.createRadialGradient(yx, yy, 0, yx, yy, 150 * boy);
  g.addColorStop(0, '#000');
  g.addColorStop(0.45, 'rgba(0,0,0,.8)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  yc.fillStyle = g;
  yc.fillRect(0, 0, yildiz.width, yildiz.height);
  yc.globalCompositeOperation = 'source-in';
  yc.drawImage(govde, 0, 0);
  return { duman, arkaKol, govde, bas, onKol, elAcik, elPence, zirh, elKareleri, yildiz };
}

/** Bize dönük bekleyen Titan: `iskelet.json`daki parçalar, arkadan öne. Kendi tuvaline çizilir. */
export class Titan {
  private readonly kol = new KolInisi();
  private readonly boya: C;
  private readonly bas: C;
  private readonly duman: readonly [C, C];
  /** Esneyen resimler bu kalınlıkta şeritlerle çizilir. */
  private readonly serit: number;
  /** Çizilen tuval ve gövdenin sol üst köşesinin ondaki yeri, iskelet pikseli. */
  static readonly KUTU = { x: 480, y: 270, en: 1420, boy: 1120 } as const;

  private constructor(private readonly r: Awaited<ReturnType<typeof yukle>>, private readonly boy: number) {
    const { KUTU } = Titan;
    this.serit = Math.max(2, Math.round(9 * boy * PAY));
    this.boya = tuvalAc(KUTU.en * boy, KUTU.boy * boy)[1];
    this.bas = tuvalAc(r.bas.width + 40 * boy * PAY, r.bas.height)[1];
    const d = () => tuvalAc(r.duman.width + 100 * boy * PAY, r.duman.height + 60 * boy * PAY)[1];
    this.duman = [d(), d()];
  }

  /** `boy`: bir iskelet pikselinin tuvaldeki boyu. */
  static async yukle(boy: number): Promise<Titan> {
    return new Titan(await yukle(boy * PAY), boy);
  }

  /** Parçayı eklemi `yer`e gelecek şekilde döndürerek çizer, iskelet pikseliyle. */
  private koy(resim: CanvasImageSource & { width: number; height: number }, eklem: Nokta, yer: Nokta, olcek = 1, aci = 0): void {
    const c = this.boya;
    c.save();
    c.translate(yer[0]!, yer[1]!);
    c.rotate(aci * RAD);
    c.scale(olcek, olcek);
    c.drawImage(resim, -eklem[0]!, -eklem[1]!, resim.width / (this.boy * PAY), resim.height / (this.boy * PAY));
    c.restore();
  }

  /** Yüz öne, saç geriye kayar: baş hafifçe döner gibi görünür. */
  private donenBas(donus: number): HTMLCanvasElement {
    const { bas: c, r: { bas } } = this;
    const [k, pay] = [this.boy * PAY, (c.canvas.width - bas.width) / 2];
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    const adim = this.serit * 2;
    for (let x = 0; x < c.canvas.width; x += adim) {
      const u = Math.max(0, Math.min(1, (x - pay) / bas.width));
      const kayma = -donus * (B.bas.yuz + (B.bas.sac - B.bas.yuz) * u) * k;
      c.drawImage(bas, x - pay - kayma, 0, adim, bas.height, x, 0, adim, bas.height);
    }
    return c.canvas;
  }

  /** Üst kenar sabit, dalga aşağı doğru büyür. Önce satırlar yana, sonra sütunlar düşey kayar. */
  private dalganan(t: number, azalt: boolean): HTMLCanvasElement {
    const { duman: [a, b], r: { duman } } = this;
    const k = this.boy * PAY;
    const pay = 50 * k;
    const { width: en, height: boy } = a.canvas;
    a.clearRect(0, 0, en, boy);
    b.clearRect(0, 0, en, boy);
    const adim = this.serit;
    for (let y = 0; y < duman.height; y += adim) a.drawImage(duman, 0, y, duman.width, adim, pay + dumanKaymasi(t, y / duman.height, azalt).x * k, y, duman.width, adim);
    for (let x = 0; x < en; x += adim) { // Sütun üstten asılıdır: alt ucu uzar ve kısalır
      const uzama = dumanKaymasi(t + x / en, 1, azalt).y * k;
      b.drawImage(a.canvas, x, 0, adim, duman.height, x, 0, adim, duman.height + uzama);
    }
    return b.canvas;
  }

  /** Duruşu kendi tuvaline çizer ve döndürür. `serbest` değilken kol inmez. */
  ciz(t: number, azalt: boolean, serbest = true): HTMLCanvasElement {
    const { r, boya: c, boy } = this;
    const d = titanDurusu(t, azalt);
    const inis = azalt ? 0 : this.kol.al(t, serbest);
    const { KUTU } = Titan;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(boy, 0, 0, boy, KUTU.x * boy, KUTU.y * boy);

    this.koy(this.dalganan(t, azalt), [DUMAN.eklem[0]! + 50, DUMAN.eklem[1]!], DUMAN.govdede, DUMAN.olcek, DUMAN.aci);
    this.koy(r.arkaKol, ARKA_KOL.eklem, [ARKA_KOL.govdede[0]!, ARKA_KOL.govdede[1]! + d.arkaKolY], ARKA_KOL.olcek, ARKA_KOL.aci + d.arkaKolAci);
    this.koy(r.govde, [0, 0], [0, 0]);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = (B.yildiz.cok - B.yildiz.az) * d.yildiz;
    this.koy(r.yildiz, [0, 0], [0, 0]);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    this.koy(this.donenBas(d.basDonus), [BAS.eklem[0]! + 20, BAS.eklem[1]!], BAS.govdede, BAS.olcek, BAS.aci + d.basAci);

    const kolAci = ON_KOL.aci + B.inis.aci * inis;
    this.koy(r.onKol, ON_KOL.eklem, ON_KOL.govdede, ON_KOL.olcek, kolAci);
    const [ex, ey] = ON_KOL.el_noktasi_eklemden as [number, number];
    const [cos, sin] = [Math.cos(kolAci * RAD), Math.sin(kolAci * RAD)];
    const bilek = [ON_KOL.govdede[0]! + ex * cos - ey * sin, ON_KOL.govdede[1]! + ex * sin + ey * cos];
    const elAci = B.inis.el * inis;
    const kare = Math.floor(inis * 5); // Parmaklar iniş boyunca kapanır
    if (kare === 0) this.koy(r.elAcik, EL_ACIK.eklem, bilek, EL_ACIK.olcek, elAci);
    else if (kare < 4) this.koy(r.elKareleri[kare]!, EL_KARESI.eklem.map((x) => x * EL_KARESI.oran), bilek, EL_ACIK.olcek, elAci);
    else this.koy(r.elPence, EL_PENCE.eklem, bilek, EL_PENCE.olcek, elAci);
    this.koy(r.zirh, ZIRH.eklem, ZIRH.govdede, ZIRH.olcek, ZIRH.aci + B.inis.aci * inis * ZIRH_PAYI);
    return c.canvas;
  }
}
