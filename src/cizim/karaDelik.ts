import type { Goruntu } from '../mantik/oyun';
import { govdesi, soyu, type KapiGoruntusu, type KapiOlayi, type MermiTuru, type VurusEfekti, type YaratikGoruntusu } from '../mantik/karaDelikSavasi';
import type { Cevir } from '../dil';
import ayar from '../veri/serit.json';
import veri from '../veri/karaDelik.json';
import { boyutlandir, gorselYukle, tuvalAc } from './gorseller';
import type { Nokta } from './skillEfektleri';

type C = CanvasRenderingContext2D;
type Dusman = Goruntu['dusmanlar'][number];
type KapiDusmani = Dusman & { yaratik: YaratikGoruntusu };
export const yaratikli = (d: Dusman): d is KapiDusmani => !!d.yaratik;

const { delik: D, kurtcuk: K, ari: A, binici: B } = veri;
const KLASOR = 'kara_delik/';
const RAD = Math.PI / 180;
/** Oyun adımının süresi: iki adım arası bu kadar sürede yumuşatılır. */
const TIK = ayar.tikSuresi / 1000;
/** Deliğin ortası, `kara_delik.png` pikseli. */
const DELIK_ORTASI = { x: 117, y: 83 };
/** Deliğin karanlık ortasının yarı boyları, kaynak pikseli. */
const KARANLIK = { en: 31, boy: 22 };
/** Karelerin kaynak boyu: çapaları piksel olarak verilenler için. */
const ARI_KARESI = [242, 210] as const;
const BINICI_KARESI = [186, 131] as const;
/** Zemin şeritten biraz geniştir, ağır ağır iki yana kayar. */
const ZEMIN = { kat: 1.05, ust: 33, sure: 90 };
const GOSTERGE = { en: 230, ust: 1, buyume: 0.55 };

interface Dizi {
  kareler: HTMLCanvasElement[];
  capa: Nokta; // Tuval pikseli
  /** Kare tam boyundan küçük hazırlandıysa çizerken büyütülür. */
  kat: number;
}
const sirala = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

async function yukle(o: number) {
  const kucuk = async (ad: string, olcek: number) => {
    const r = await gorselYukle(`${KLASOR}${ad}.png`);
    return boyutlandir(r, r.width * olcek * o);
  };
  /** `tam`: düşmanın kendi boyundaki ölçek, kareler başka ölçekte hazırlanabilir. */
  const dizi = async (ad: string, { kare, olcek, capa = [0.5, 0.5] }: { kare: number; olcek: number; capa?: number[] }, tam = olcek): Promise<Dizi> => {
    const kareler = await Promise.all(sirala(kare).map((i) => kucuk(ad.includes('#') ? ad.replace('#', String(i)) : kare === 1 ? ad : `${ad}_${i}`, olcek)));
    return { kareler, kat: tam / olcek, capa: { x: kareler[0]!.width * capa[0]!, y: kareler[0]!.height * capa[1]! } };
  };
  const ari = async (ad: string, boy: number) => {
    const olcek = A.olcek * boy;
    const poz = (poz: string, kare: number) => Promise.all(sirala(kare).map((i) => dizi(`ari/${ad}_${poz}${i}_kanat#`, { kare: A.kanat.kare, olcek, capa: A.goz.map((g, j) => g / ARI_KARESI[j]!) })));
    const [ucus, sokma] = await Promise.all([poz('ucus', A.ucus.kare), poz('sokma', A.sokma.kare)]);
    return { ucus, sokma };
  };
  const binici = (poz: 'ucus' | 'mizrak' | 'isir' | 'firlat' | 'olum') => dizi(`binici/${poz}`, { kare: B[poz].kare, olcek: B.olcek, capa: B.goz.map((g, j) => g / BINICI_KARESI[j]!) });
  const efektler = async () => Object.fromEntries(await Promise.all(Object.entries(veri.efekt).map(async ([ad, e]) => [ad, await dizi(`efekt/${e.dizi}`, e)] as const))) as Record<keyof typeof veri.efekt, Dizi>;
  const mermiler = async () => Object.fromEntries(await Promise.all(Object.entries(veri.mermi).map(async ([ad, m]) => [ad, await dizi(`efekt/${m.dizi}`, m)] as const))) as Record<MermiTuru, Dizi>;
  const zemin = async () => {
    const r = await gorselYukle(`${KLASOR}arka_plan.png`);
    const [t, c] = tuvalAc(ayar.genislik * ZEMIN.kat * o, ayar.yukseklik * o);
    const kat = t.width / r.width;
    c.drawImage(r, 0, -ZEMIN.ust * o, t.width, r.height * kat);
    return t;
  };
  // Ana Kurtçuk aynı karelerin büyüğüdür, küçükten büyütülünce bulanır
  const buyuk = <T extends { olcek: number }>(d: T): T => ({ ...d, olcek: Math.min(1 / o, d.olcek * veri.anaKurtcuk.boy) });
  const [arka, delik, mermi, efekt, normalAri, zirhliAri, ucus, mizrak, bIsir, firlat, bOlum, yuz, isir, tukur, olum, buyukYuz, buyukIsir, buyukTukur, buyukOlum] = await Promise.all([
    zemin(), kucuk('efekt/kara_delik', D.olcek), mermiler(), efektler(), ari('normal', 1), ari('zirhli', A.zirhliBoy),
    binici('ucus'), binici('mizrak'), binici('isir'), binici('firlat'), binici('olum'),
    dizi('kurtcuk/yuz', K.yuzme), dizi('kurtcuk/isir', K.isirma), dizi('kurtcuk/tukur', K.tukurme), dizi('kurtcuk/olum', K.olum),
    dizi('kurtcuk/yuz', buyuk(K.yuzme), K.yuzme.olcek), dizi('kurtcuk/isir', buyuk(K.isirma), K.isirma.olcek), dizi('kurtcuk/tukur', buyuk(K.tukurme), K.tukurme.olcek), dizi('kurtcuk/olum', buyuk(K.olum), K.olum.olcek),
  ]);
  return { arka, delik, mermi, efekt, ari: { ari: normalAri, zirhliAri }, binici: { ucus, mizrak, isir: bIsir, firlat, olum: bOlum }, kucuk: { yuz, isir, tukur, olum }, buyuk: { yuz: buyukYuz, isir: buyukIsir, tukur: buyukTukur, olum: buyukOlum } };
}

interface Olen {
  tur: YaratikGoruntusu['tur'];
  yer: Nokta;
  aci: number;
  yon: number;
  boy: number;
  bas: number;
}
interface KapiEfekti {
  ad: VurusEfekti;
  /** Geminin merkezine göre, gemiyle salınır. */
  x: number;
  y: number;
  aci: number;
  boy: number;
  bas: number;
}
/** Düşmanın yalnızca çizimi ilgilendiren hâli. */
interface Iz {
  once: YaratikGoruntusu;
  simdi: YaratikGoruntusu;
  /** 1 sola, -1 sağa bakar. Dönerken arada kalır, düşman daralarak döner. */
  yon: number;
  faz: number;
}

/** Kara Delik Geçidi'nin sahnesi: zemin, delikler, kurtçuklar, efektler ve dalga göstergesi. */
export class KapiSahnesi {
  azalt = false;
  private readonly izler = new Map<number, Iz>();
  private olenler: Olen[] = [];
  private efektler: KapiEfekti[] = [];
  private g: KapiGoruntusu | null = null;
  private onceki: KapiGoruntusu | null = null;
  private gelis = 0;
  private dalgaAni = -9;
  private oran = 0;
  private readonly gosterge: DalgaGostergesi;

  private constructor(private readonly r: Awaited<ReturnType<typeof yukle>>, private readonly o: number, t: Cevir) {
    this.gosterge = new DalgaGostergesi(o, t('kapi.dalga'));
  }
  static async yukle(olcek: number, t: Cevir): Promise<KapiSahnesi> {
    return new KapiSahnesi(await yukle(olcek), olcek, t);
  }

  temizle(): void {
    this.izler.clear();
    this.olenler = [];
    this.efektler = [];
    this.g = this.onceki = null;
  }

  al(g: KapiGoruntusu, dusmanlar: readonly Dusman[], saniye: number): void {
    if (this.g?.dalga !== g.dalga) this.dalgaAni = saniye;
    [this.onceki, this.g, this.gelis] = [this.g, g, saniye];
    const canli = new Set<number>();
    for (const d of dusmanlar) {
      if (!yaratikli(d)) continue;
      canli.add(d.id);
      const iz = this.izler.get(d.id);
      if (iz) [iz.once, iz.simdi] = [iz.simdi, d.yaratik];
      else this.izler.set(d.id, { once: d.yaratik, simdi: d.yaratik, yon: 1, faz: (d.id * 0.37) % 1 });
    }
    for (const id of this.izler.keys()) if (!canli.has(id)) this.izler.delete(id);
  }

  olay(olay: KapiOlayi, saniye: number): void {
    if (olay.tur !== 'yaratikVurdu') return;
    const { efekt, x, y, aci, boy } = olay;
    this.efektler.push({ ad: efekt, x: x - veri.gemi.x, y: y - veri.gemi.y, aci, boy: boy > 2 ? 1.8 : 1, bas: saniye });
    if (this.efektler.length > (this.azalt ? 5 : 14)) this.efektler.shift();
  }
  /** Ölen düşman yerinde dağılır. Görüntüden silinmeden çağrılır. */
  oldu(id: number, saniye: number): boolean {
    const iz = this.izler.get(id);
    if (!iz) return false;
    const { x, y, aci, boy, tur } = iz.simdi;
    this.olenler.push({ tur, yer: { x, y }, aci, yon: iz.yon, boy, bas: saniye });
    return true;
  }

  zeminCiz(c: C, saniye: number): void {
    const { arka } = this.r;
    const pay = arka.width - ayar.genislik * this.o;
    c.drawImage(arka, this.azalt ? 0 : -pay * (0.5 - 0.5 * Math.cos((saniye / ZEMIN.sure) * 2 * Math.PI)), 0);
  }

  /** İki oyun adımının arasındaki yer, tuval pikseli. */
  private yer(iz: Iz, saniye: number): { x: number; y: number; aci: number } {
    const p = Math.max(0, Math.min(1, (saniye - this.gelis) / TIK));
    const ara = (a: number, b: number) => a + (b - a) * p;
    return { x: ara(iz.once.x, iz.simdi.x) * this.o, y: ara(iz.once.y, iz.simdi.y) * this.o, aci: ara(iz.once.aci, iz.simdi.aci) };
  }
  /** Gövdenin ortası: mermi ve sayılar buraya gelir. `gemi`: geminin o anki kayması. */
  merkez(id: number, saniye: number, gemi: Nokta): Nokta | null {
    const iz = this.izler.get(id);
    if (!iz) return null;
    const { x, y, aci } = this.yer(iz, saniye);
    const { ters, boy, hal, tur } = iz.simdi;
    const [ox, oy] = govdesi(tur).orta.map((n) => n * boy * this.o) as [number, number];
    const [a, bagli] = [-aci * RAD, hal === 'saldiriyor' ? 1 : 0];
    const ex = ters ? -ox : ox;
    return { x: x + bagli * gemi.x + Math.cos(a) * ex - Math.sin(a) * oy, y: y + bagli * gemi.y + Math.sin(a) * ex + Math.cos(a) * oy };
  }
  boyut(id: number): { en: number; boy: number } {
    const y = this.izler.get(id)?.simdi;
    const kat = (y?.boy ?? 1) * this.o;
    const { en, boy } = govdesi(y?.tur ?? 'kurtcuk');
    return { en: en * kat, boy: boy * kat };
  }

  delikleriCiz(c: C, saniye: number): void {
    const { g, o } = this;
    const { delik } = this.r;
    for (const d of g?.delikler ?? []) {
      const gecen = saniye - this.gelis;
      const acik = d.kapanma === null ? Math.min(1, (d.yas + gecen) / D.acilma) : 1 - Math.min(1, (d.kapanma + gecen) / D.kapanma);
      const boy = d.boy * acik * (2 - acik);
      if (boy <= 0.01) continue;
      c.save();
      c.translate(d.x * o, d.y * o);
      c.scale(boy, boy);
      // Yatık elips daireye açılır, döndürülür, geri yatırılır: halka yerinde kalıp içinde akar
      c.rotate(-D.yatiklik * RAD);
      c.scale(1, D.basiklik);
      c.rotate(this.azalt ? 0 : (-saniye * 2 * Math.PI) / D.donus - d.id);
      c.scale(1, 1 / D.basiklik);
      c.rotate(D.yatiklik * RAD);
      c.drawImage(delik, -DELIK_ORTASI.x * D.olcek * o, -DELIK_ORTASI.y * D.olcek * o);
      c.restore();
    }
  }

  /** Çıkan düşmanın deliğin gerisinde kalan kısmı çizilmez: deliğin karanlığının sağ kenarında biter. */
  private delikteKes(c: C, id: number): void {
    const d = this.g?.delikler.find((x) => x.cikan === id);
    if (!d) return;
    const { o } = this;
    const [x, y, kat] = [d.x * o, d.y * o, d.boy * D.olcek * o];
    c.beginPath();
    c.ellipse(x, y, KARANLIK.en * kat, KARANLIK.boy * kat, -D.yatiklik * RAD, 0, 2 * Math.PI);
    c.rect(-50 * o, -50 * o, x + 50 * o, (ayar.yukseklik + 100) * o);
    c.clip();
  }

  /** `parlama`: vurulunca 1'den söner. `gemi`: geminin yerinden kayması, yapışan onunla salınır. */
  yaratikCiz(c: C, d: Dusman, saniye: number, dt: number, parlama: number, gemi: Nokta): void {
    const iz = this.izler.get(d.id);
    if (!iz) return;
    const { r, o } = this;
    const { hal, an, ters, tur, vurus } = iz.simdi;
    const soy = soyu(tur);
    const boy = tur === 'zirhliAri' ? 1 : iz.simdi.boy; // Zırhlının kareleri kendi boyundadır
    const { x, y, aci } = this.yer(iz, saniye);
    iz.yon += Math.sign((ters ? -1 : 1) - iz.yon) * Math.min(Math.abs((ters ? -1 : 1) - iz.yon), dt * 7);
    const gecen = an + (d.sersem > 0 ? 0 : saniye - this.gelis);
    const salla = d.sersem > 0 || this.azalt ? 0 : Math.sin(saniye * 3.4 + iz.faz * 7) * (hal === 'saldiriyor' ? 0.4 : soy === 'ari' ? 4 : 2.2) * o;
    c.save();
    if (hal === 'cikiyor') this.delikteKes(c, d.id);
    c.translate(x + (hal === 'saldiriyor' ? gemi.x : 0), y + salla + (hal === 'saldiriyor' ? gemi.y : 0));
    c.rotate(-aci * RAD);
    // Dönerken tam yandan görünüp kaybolmasın
    c.scale((Math.abs(iz.yon) < 0.2 ? 0.2 * (iz.yon < 0 ? -1 : 1) : iz.yon) * boy, boy);
    const ak = d.sersem > 0 ? iz.faz : saniye + iz.faz;
    const kareler: [Dizi, number][] = [];
    if (soy === 'ari') {
      const { ucus, sokma } = r.ari[tur as 'ari' | 'zirhliAri'];
      const poz = hal === 'atiyor' || hal === 'saldiriyor' ? sokma[Math.min(A.sokma.kare - 1, Math.floor(gecen / A.sokma.kareSuresi))]! : ucus[Math.floor(ak * A.ucus.hiz) % A.ucus.kare]!;
      kareler.push([poz, Math.floor(ak * A.kanat.hiz) % A.kanat.kare]);
    } else if (soy === 'binici') {
      const poz = hal === 'atiyor' ? 'firlat' : hal === 'saldiriyor' ? (vurus > 0 ? 'isir' : 'mizrak') : null;
      kareler.push(poz ? [r.binici[poz], Math.min(B[poz].kare - 1, Math.floor(gecen / B[poz].kareSuresi))] : [r.binici.ucus, Math.floor(ak * B.ucus.hiz) % B.ucus.kare]);
      // Hücumda ardında soluk izler bırakır
      if (hal === 'gidiyor' && !this.azalt) for (let i = B.iz; i > 0; i--) {
        const { kareler: ucus, capa } = r.binici.ucus;
        c.globalAlpha = 0.42 / i;
        c.drawImage(ucus[kareler[0]![1]]!, -capa.x + i * 15 * o, -capa.y);
      }
      c.globalAlpha = 1;
    } else {
      const set = boy > 1 ? r.buyuk : r.kucuk;
      kareler.push([set.yuz, Math.floor((d.sersem > 0 ? 0 : saniye * (boy > 1 ? 0.5 : 1) + iz.faz) * K.yuzme.hiz) % K.yuzme.kare]);
      // Isıran ve tüküren ağız, yüzen gövdenin başının üstüne çizilir
      if (hal === 'saldiriyor') kareler.push([set.isir, Math.min(K.isirma.kare - 1, Math.floor(gecen * K.isirma.hiz))]);
      if (hal === 'atiyor') kareler.push([set.tukur, Math.min(K.tukurme.kare - 1, Math.floor(gecen / K.tukurme.kareSuresi))]);
    }
    for (const [dizi, kare] of kareler) {
      const resim = dizi.kareler[kare]!;
      const ciz = () => c.drawImage(resim, -dizi.capa.x * dizi.kat, -dizi.capa.y * dizi.kat, resim.width * dizi.kat, resim.height * dizi.kat);
      ciz();
      if (parlama <= 0) continue;
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.min(1, parlama * 1.2);
      ciz();
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
  }

  olenleriCiz(c: C, saniye: number): void {
    const { r, o } = this;
    this.olenler = this.olenler.filter(({ tur, yer, aci, yon, boy, bas }) => {
      const soy = soyu(tur);
      const p = (saniye - bas) / (soy === 'ari' ? veri.efekt.ariOlumu.sure : soy === 'binici' ? B.olum.sure : K.olum.sure);
      if (p >= 1) return false;
      const buyuk = tur === 'anaKurtcuk' ? boy : 1;
      const kare = ({ kareler, capa, kat }: Dizi, sira: number) => {
        const resim = kareler[sira]!;
        c.drawImage(resim, -capa.x * kat, -capa.y * kat, resim.width * kat, resim.height * kat);
      };
      c.save();
      c.translate(yer.x * o, yer.y * o);
      c.rotate(-aci * RAD);
      c.scale((yon < 0 ? -1 : 1) * buyuk, buyuk);
      if (soy === 'ari') {
        // Gövde sönerken ortasında parlar
        c.globalAlpha = (1 - p) * 0.7;
        kare(r.ari[tur as 'ari' | 'zirhliAri'].ucus[0]!, 0);
        c.globalAlpha = this.azalt ? 0.6 : 1;
        c.translate(govdesi(tur).orta[0]! * o, govdesi(tur).orta[1]! * o);
        kare(r.efekt.ariOlumu, Math.floor(p * veri.efekt.ariOlumu.kare));
      } else if (soy === 'binici') kare(r.binici.olum, Math.floor(p * B.olum.kare));
      else kare((buyuk > 1 ? r.buyuk : r.kucuk).olum, Math.floor(p * K.olum.kare));
      c.restore();
      return true;
    });
  }

  /** Mermiler ve gemideki vuruşlar, geminin önünde. */
  ustCiz(c: C, saniye: number, gemi: Nokta): void {
    const { r, o } = this;
    const p = Math.max(0, Math.min(1, (saniye - this.gelis) / TIK));
    for (const t of this.g?.mermiler ?? []) {
      const once = this.onceki?.mermiler.find((x) => x.id === t.id) ?? t;
      c.save();
      c.translate((once.x + (t.x - once.x) * p) * o, (once.y + (t.y - once.y) * p) * o);
      c.rotate(Math.atan2(t.hy - t.y, t.hx - t.x) - Math.PI);
      const { kareler } = r.mermi[t.tur];
      const resim = kareler[Math.floor(saniye * 16) % kareler.length]!;
      c.drawImage(resim, -resim.width * veri.mermi[t.tur].uc, -resim.height / 2);
      c.restore();
    }
    this.efektler = this.efektler.filter((e) => {
      const { kare, sure } = veri.efekt[e.ad];
      const yol = (saniye - e.bas) / sure;
      if (yol >= 1) return false;
      const { kareler, capa } = r.efekt[e.ad];
      c.save();
      c.translate((veri.gemi.x + e.x) * o + gemi.x, (veri.gemi.y + e.y) * o + gemi.y);
      c.rotate(-e.aci * RAD);
      c.scale(e.boy, e.boy);
      if (this.azalt) c.globalAlpha = 0.6;
      c.drawImage(kareler[Math.floor(yol * kare)]!, -capa.x, -capa.y);
      c.restore();
      return true;
    });
  }

  gostergeCiz(c: C, saniye: number, dt: number): void {
    if (!this.g) return;
    // Dolan çizgi yumuşak ilerler, yeni dalgada hemen boşalır
    this.oran = this.g.oran < this.oran ? this.g.oran : this.oran + (this.g.oran - this.oran) * Math.min(1, dt * 9);
    this.gosterge.ciz(c, this.g.dalga, this.oran, this.azalt ? 1 : (saniye - this.dalgaAni) / GOSTERGE.buyume);
  }
}

/** Ölçüler `gorseller/kara_delik/dalga_gostergesi.svg` içindekilerdir (460×92). */
const PARCA = { ilk: 307, adim: 15.5, sayi: 10, en: 11, yatik: 3, orta: 42 };
class DalgaGostergesi {
  private readonly altigen: HTMLCanvasElement;
  private readonly parcalar: { dolu: HTMLCanvasElement; bos: HTMLCanvasElement };
  private readonly k: number;

  constructor(o: number, private readonly yazi: string) {
    this.k = (GOSTERGE.en / 460) * o;
    const { k } = this;
    const cizgi = (dolu: boolean) => {
      const [t, c] = tuvalAc(460 * k, 92 * k);
      c.scale(k, k);
      c.lineWidth = 0.8;
      for (let i = 0; i < PARCA.sayi; i++) {
        const yari = 4.5 - i * 0.28;
        for (const yan of [1, -1]) {
          const x = (a: number) => 230 + yan * (a - 230);
          const sol = PARCA.ilk + i * PARCA.adim;
          c.beginPath();
          for (const [a, b] of [[sol, -yari], [sol + PARCA.en, -yari], [sol + PARCA.en - PARCA.yatik, yari], [sol - PARCA.yatik, yari]] as const) c.lineTo(x(a), PARCA.orta + b);
          c.closePath();
          if (dolu) {
            const g = c.createLinearGradient(0, PARCA.orta - yari, 0, PARCA.orta + yari);
            g.addColorStop(0, '#ffd084');
            g.addColorStop(1, '#ff7a2e');
            [c.fillStyle, c.strokeStyle, c.shadowColor, c.shadowBlur] = [g, '#ffd9a0', 'rgba(255,122,46,.8)', 5 * k];
          } else [c.globalAlpha, c.fillStyle, c.strokeStyle] = [0.8, '#1a2350', '#33427e'];
          c.fill();
          c.shadowBlur = 0;
          c.stroke();
        }
      }
      return t;
    };
    this.parcalar = { dolu: cizgi(true), bos: cizgi(false) };
    const [t, c] = tuvalAc(200 * k, 100 * k);
    c.scale(k, k);
    c.translate(-130, 4);
    c.beginPath();
    for (const [x, y] of [[184, 8], [276, 8], [298, 42], [276, 76], [184, 76], [162, 42]] as const) c.lineTo(x, y);
    c.closePath();
    const ic = c.createLinearGradient(0, 8, 0, 76);
    ic.addColorStop(0, '#16205a');
    ic.addColorStop(1, '#070a20');
    const kenar = c.createLinearGradient(162, 8, 298, 76);
    for (const [yer, renk] of [[0, '#7cc4ff'], [0.55, '#8f5cff'], [1, '#d06bff']] as const) kenar.addColorStop(yer, renk);
    [c.fillStyle, c.strokeStyle, c.lineWidth, c.lineJoin, c.shadowColor, c.shadowBlur] = [ic, kenar, 2.6, 'round', 'rgba(122,77,255,.75)', 9 * k];
    c.globalAlpha = 0.94;
    c.fill();
    c.globalAlpha = 1;
    c.stroke();
    this.altigen = t;
  }

  /** `an`: yeni dalganın büyüme ve parlaması, 0'dan 1'e. */
  ciz(c: C, dalga: number, oran: number, an: number): void {
    const { k, parcalar } = this;
    const orta = (ayar.genislik / 2) * (k / (GOSTERGE.en / 460));
    const ust = GOSTERGE.ust * (k / (GOSTERGE.en / 460));
    c.drawImage(parcalar.bos, orta - 230 * k, ust);
    const uzun = (PARCA.ilk - 230 + PARCA.sayi * PARCA.adim * oran) * k;
    if (oran > 0) {
      c.save();
      c.beginPath();
      c.rect(orta - uzun, 0, 2 * uzun, 92 * k + ust);
      c.clip();
      c.drawImage(parcalar.dolu, orta - 230 * k, ust);
      c.restore();
    }
    const vurgu = an < 1 ? Math.sin(Math.max(0, an) * Math.PI) : 0;
    c.save();
    c.translate(orta, ust + 42 * k);
    c.scale(1 + 0.22 * vurgu, 1 + 0.22 * vurgu);
    const altigen = () => c.drawImage(this.altigen, -100 * k, -46 * k);
    altigen();
    if (vurgu > 0) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = vurgu;
      altigen();
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `700 ${13.5 * k}px Inter, "Segoe UI", system-ui, sans-serif`;
    c.letterSpacing = `${3 * k}px`;
    c.fillStyle = '#a9c8ff';
    c.fillText(this.yazi, 1.5 * k, -16 * k);
    c.letterSpacing = `${-k}px`;
    c.font = `800 ${39 * k}px Inter, "Segoe UI", system-ui, sans-serif`;
    const renk = c.createLinearGradient(0, -8 * k, 0, 24 * k);
    renk.addColorStop(0.2, '#fff');
    renk.addColorStop(1, '#ffc26a');
    c.fillStyle = renk;
    c.fillText(String(dalga), 0, 22 * k);
    c.letterSpacing = '0px';
    c.restore();
  }
}
