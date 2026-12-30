import type { Cevir } from '../dil';
import type { Goruntu } from '../mantik/oyun';
import { konum, organikTanimi, ucar, ZIPLAMA, type OrganikAdi, type OrganikGoruntusu, type OrganikOlayi } from '../mantik/organik';
import galaksi2 from '../veri/galaksi2.json';
import veri from '../veri/organik.json';
import kareler from '../veri/organikKareler.json';
import ayar from '../veri/serit.json';
import { gorselYukle, tuvalAc } from './gorseller';
import type { Nokta } from './skillEfektleri';

type C = CanvasRenderingContext2D;
type Dusman = Goruntu['dusmanlar'][number];
export type OrganikDusman = Dusman & { organik: OrganikGoruntusu };
export const organikMi = (d: Dusman): d is OrganikDusman => !!d.organik;
/** Vururken geminin önünde çizilir. */
export const organikOnde = (d: Dusman): boolean => d.organik !== undefined && ['zipla', 'dal', 'vur'].includes(d.organik.hal);

interface KareBilgisi { kare: number; kat: number; taban: number; govde?: number[]; merkez?: number[]; boylar?: number[] }
const KARE = kareler as Record<string, KareBilgisi>;
const KLASOR = 'galaksi2/organix/kare/';
const EFEKTLER = ['carpma', 'kesik', 'sicrama', 'yigin', 'olum_patlamasi'] as const;
/** Kaynak kareler 1770 piksellik tuval içindir. Şerit onun yarısıdır, alttaki panele yer açmak için biraz daha küçülür. */
const YARI = 0.43;
/** Ayaklar zemin çizgisinin biraz altına basar. */
const AYAK = 3;
const MOR = '#eb50eb';
const PEMBE = '#c828aa';

/** Aşamanın zemini: görselin ölçeği, dikişin geçişi, kaydırma, orta alanın kararması ve parlayan yerlerin nabzı. */
const ZEMIN = { olcek: 0.272, gecis: 38, asama: {
  yuzey: { kay: 338, karart: 0.12, nabiz: 2.2, guc: 0.42, kalp: false },
  tuneller: { kay: -262, karart: 0.4, nabiz: 2.6, guc: 0.5, kalp: false },
  cekirdek: { kay: 106, karart: 0.36, nabiz: 2.6, guc: 0.4, kalp: true },
} };
type Asama = keyof typeof ZEMIN.asama;
/** Çekirdekteki kalbin yeri ve atışı. */
const KALP = { x: 478, y: 80, rx: 135, ry: 76, sure: 1.15 };

interface Dizi {
  resim: HTMLCanvasElement;
  en: number;
  boy: number;
  bilgi: KareBilgisi;
  /** Kaynak karenin bir pikseli kaç tuval pikseli? */
  s: number;
}
interface Iz {
  o: OrganikGoruntusu;
  gelis: number;
}
interface Olen { ad: OrganikAdi; yer: Nokta; ayak: Nokta; bas: number; faz: number }
interface GemiEfekti { ad: 'carpma' | 'kesik'; hedef: number; x: number; y: number; boy: number; bas: number }
interface Ucan { silah: 'diken' | 'asit'; hedef: number; bas: Nokta; an: number; sure: number; yay: number; sapma: Nokta }
interface Kirinti { x: number; y: number; vx: number; vy: number; bas: number; sure: number }

const sinirla = (x: number) => Math.max(0, Math.min(1, x));
/** Vuruş kareleri: hangi andan sonra kaçıncı kare. */
const sec = (an: number, sinirlar: readonly number[]) => sinirlar.filter((s) => an >= s).length;
const DOKUNAC_VURUSU = [[0, 0], [0.16, 1], [0.3, 2], [0.38, 3], [0.47, 4], [0.55, 5], [0.82, 4], [0.93, 3], [1.04, 0]] as const;

async function zeminKur(gezegen: string, asama: Asama, o: number) {
  const z = ZEMIN.asama[asama];
  const kaynak = await gorselYukle(`galaksi2/${gezegen}/${asama}.png`);
  const [en, boy] = [Math.round(kaynak.width * ZEMIN.olcek * o), Math.round(ayar.yukseklik * o)];
  const gecis = Math.round(ZEMIN.gecis * o);
  const dongu = en - gecis;
  const [tek, t] = tuvalAc(en, boy);
  t.fillStyle = '#0a020c'; // Görselin altı panelin arkasında kalır
  t.fillRect(0, 0, en, boy);
  t.drawImage(kaynak, 0, 0, en, kaynak.height * ZEMIN.olcek * o);
  // Sağ uç sola yumuşak geçişle biner, yan yana gelince dikiş görünmez
  const [uc, u] = tuvalAc(gecis, boy);
  u.drawImage(tek, dongu, 0, gecis, boy, 0, 0, gecis, boy);
  u.globalCompositeOperation = 'destination-in';
  const g = u.createLinearGradient(0, 0, gecis, 0);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(0,0,0,${1 - (i / 8) ** 2 * (3 - i / 4)})`);
  u.fillStyle = g;
  u.fillRect(0, 0, gecis, boy);
  const [tuval, c] = tuvalAc(ayar.genislik * o, boy);
  for (let x = ((((z.kay * o) % dongu) + dongu) % dongu) - dongu; x < tuval.width; x += dongu) {
    c.drawImage(tek, 0, 0, dongu, boy, Math.round(x), 0, dongu, boy);
    c.drawImage(uc, Math.round(x), 0);
  }
  // Orta alan karartılır, yaratıklar seçilsin
  const k = c.createLinearGradient(0, 0, 0, boy);
  for (const [y, a] of [[34, 0], [62, 1], [158, 1], [166, 0]] as const) k.addColorStop(y / ayar.yukseklik, `rgba(10,2,12,${a * z.karart})`);
  c.fillStyle = k;
  c.fillRect(0, 0, tuval.width, boy);
  // Yalnızca parlak yerler: nabızda üstüne eklenir
  const [isik, i] = tuvalAc(tuval.width / 2, boy / 2);
  i.drawImage(tuval, 0, 0, isik.width, isik.height);
  const veriler = i.getImageData(0, 0, isik.width, isik.height);
  const d = veriler.data;
  for (let p = 0; p < d.length; p += 4) d[p + 3] = 255 * sinirla((Math.max(d[p]!, d[p + 1]!, d[p + 2]!) - 105) / 110);
  i.putImageData(veriler, 0, 0);
  return { tuval, isik, z };
}

/** 2. galaksinin savaş sahnesi. Bellekte yalnızca oynanan aşamanın kareleri durur. */
export class OrganikSahnesi {
  azalt = false;
  private readonly izler = new Map<number, Iz>();
  private olenler: Olen[] = [];
  private efektler: GemiEfekti[] = [];
  private ucanlar: Ucan[] = [];
  private kirintilar: Kirinti[] = [];
  private isilar: { hedef: number; x: number; y: number; bas: number }[] = [];
  private suruyor = true;

  private constructor(readonly anahtar: string, private readonly r: Record<string, Dizi>, private readonly zemin: Awaited<ReturnType<typeof zeminKur>>, private readonly o: number, private readonly t: Cevir) {}

  static async yukle(gezegen: string, asama: string, olcek: number, t: Cevir): Promise<OrganikSahnesi> {
    const kayit = galaksi2.gezegenler.find((g) => g.ad === gezegen)!.yaratiklar as Partial<Record<string, string[]>>;
    const liste = new Set(kayit[asama]);
    if (liste.has('kese')) liste.add('larva'); // Kese larva çıkarır
    const adlar = Object.keys(kareler).filter((ad) => (EFEKTLER as readonly string[]).includes(ad) || [...liste].some((y) => ad === y || ad.startsWith(`${y}_`)));
    const [zemin, ...diziler] = await Promise.all([
      zeminKur(gezegen, asama as Asama, olcek),
      ...adlar.map(async (ad): Promise<[string, Dizi]> => {
        const bilgi = KARE[ad]!;
        const y = [...liste].find((x) => ad === x || ad.startsWith(`${x}_`)) as OrganikAdi | undefined;
        const s = ((y ? organikTanimi(y).olcek : 1) * YARI * olcek) / bilgi.kat;
        const kaynak = await gorselYukle(`${KLASOR}${ad}.png`);
        const en = Math.round((kaynak.width / bilgi.kare) * s);
        const [resim, c] = tuvalAc(en * bilgi.kare, kaynak.height * s);
        const kare = kaynak.width / bilgi.kare;
        for (let i = 0; i < bilgi.kare; i++) c.drawImage(kaynak, i * kare, 0, kare, kaynak.height, i * en, 0, en, resim.height);
        return [ad, { resim, en, boy: resim.height, bilgi, s }];
      }),
    ]);
    return new OrganikSahnesi(`${gezegen}/${asama}`, Object.fromEntries(diziler), zemin, olcek, t);
  }

  temizle(): void {
    this.izler.clear();
    this.olenler = [];
    this.efektler = [];
    this.ucanlar = [];
    this.kirintilar = [];
    this.isilar = [];
  }

  al(g: Goruntu, saniye: number): void {
    this.suruyor = g.sonuc === 'suruyor';
    const canli = new Set<number>();
    for (const d of g.dusmanlar) {
      if (!organikMi(d)) continue;
      canli.add(d.id);
      const eski = this.izler.get(d.id);
      const ayni = eski?.o.hal === d.organik.hal && eski.o.an === d.organik.an;
      this.izler.set(d.id, { o: d.organik, gelis: ayni ? eski!.gelis : saniye });
    }
    for (const id of this.izler.keys()) if (!canli.has(id)) this.izler.delete(id);
  }

  /** İki oyun adımının arası da hesaplanır, hareket akıcı kalır. Savaş bitince başladığı hareketi tamamlar. */
  private an({ o, gelis }: Iz, saniye: number): number {
    return Math.min(o.sure, o.an + (this.suruyor ? Math.min(0.08, saniye - gelis) : saniye - gelis) * o.akis);
  }
  private ayak(iz: Iz, saniye: number): Nokta {
    const { x, y } = konum(iz.o, this.an(iz, saniye));
    const salinim = ucar(iz.o.ad) && iz.o.hal !== 'dal' && iz.o.akis > 0 ? Math.sin(saniye * 2.4 + iz.o.tohum * 9) * (iz.o.ad === 'ucan_parazit' ? 5 : 7) : 0;
    return { x: x * this.o, y: (y + salinim) * this.o };
  }
  private ana(ad: OrganikAdi): Dizi {
    return this.r[ad === 'kese' ? 'kese' : ad === 'dokunac' ? 'dokunac_durus' : `${ad}_yuru`]!;
  }
  /** Gövdenin ortası, tuval pikseli. */
  merkez(id: number, saniye: number): Nokta | undefined {
    const iz = this.izler.get(id);
    if (!iz) return undefined;
    const a = this.ayak(iz, saniye);
    return this.ortasi(iz.o.ad, a);
  }
  private ortasi(ad: OrganikAdi, a: Nokta): Nokta {
    if (ucar(ad)) return a;
    const { bilgi, s } = this.ana(ad);
    return { x: a.x + bilgi.merkez![0]! * s, y: a.y + AYAK * this.o + (bilgi.merkez![1]! + bilgi.taban) * s };
  }
  boyut(id: number): { en: number; boy: number } {
    const iz = this.izler.get(id);
    if (!iz) return { en: 50 * this.o, boy: 40 * this.o };
    const { bilgi, s } = this.ana(iz.o.ad);
    return { en: bilgi.govde![0]! * s, boy: bilgi.govde![1]! * s };
  }

  zeminCiz(c: C, saniye: number): void {
    const { tuval, isik, z } = this.zemin;
    c.drawImage(tuval, 0, 0);
    const o = this.o;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = z.guc * (this.azalt ? 0.4 : 0.5 + 0.5 * Math.sin(saniye * z.nabiz));
    c.drawImage(isik, 0, 0, tuval.width, tuval.height);
    if (z.kalp && !this.azalt) {
      // Çift atış: güçlü, ardından hafif
      const q = (saniye % KALP.sure) / KALP.sure;
      const at = Math.exp(-(((q - 0.1) / 0.07) ** 2)) + 0.65 * Math.exp(-(((q - 0.34) / 0.08) ** 2));
      c.globalAlpha = 0.55 * at;
      c.translate(KALP.x * o, KALP.y * o);
      c.scale(1, KALP.ry / KALP.rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, KALP.rx * o);
      g.addColorStop(0, '#ff7a3c');
      g.addColorStop(0.45, '#8a2a1a90');
      g.addColorStop(1, '#40100000');
      c.fillStyle = g;
      c.fillRect(-KALP.rx * o, -KALP.rx * o, 2 * KALP.rx * o, 2 * KALP.rx * o);
    }
    c.restore();
    if (z.kalp && !this.azalt) for (let i = 0; i < 30; i++) { // Yükselen kor taneleri
      const yol = (saniye * (14 + ((i * 37) % 21)) + i * 53) % 165;
      const k = Math.min(1, yol / 30, (165 - yol) / 45);
      const boy = (0.7 + ((i * 7) % 5) * 0.2) * o;
      c.fillStyle = `rgba(250,150,50,${0.75 * k})`;
      c.fillRect((((i * 191) % 885) + 9 * Math.sin(saniye * 1.3 + i)) * o, (172 - yol) * o, boy, boy);
    }
  }

  private kareCiz(c: C, d: Dizi, i: number, x: number, alt: number, olcek = 1, dik = olcek): void {
    const [en, boy] = [d.en * olcek, d.boy * dik];
    c.drawImage(d.resim, Math.max(0, Math.min(d.bilgi.kare - 1, i)) * d.en, 0, d.en, d.boy, x - en / 2, alt - boy, en, boy);
  }
  private parla(c: C, x: number, y: number, r: number, renk: string, alfa: number): void {
    if (alfa <= 0.01) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha *= Math.min(1, alfa);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, renk);
    g.addColorStop(1, `${renk}00`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }

  /** Yaratığın o anki karesi. */
  private kare(ad: OrganikAdi, hal: OrganikGoruntusu['hal'], an: number, sure: number, f: number): [string, number] {
    const yuru = (hiz: number): [string, number] => [`${ad}_yuru`, Math.floor(f * hiz) % 8];
    const saldir = (i: number): [string, number] => [`${ad}_saldir`, i];
    switch (ad) {
      case 'larva': return hal === 'zipla' ? saldir(sec(an, [0.12, ZIPLAMA.cok, 0.36, ZIPLAMA.temas, 0.85, ZIPLAMA.in, 1.25])) : hal === 'firla' ? ['larva_yara', 2] : hal === 'bek' ? yuru(3) : yuru(16);
      case 'raptor': return hal === 'zipla' ? saldir(sec(an, [0.12, ZIPLAMA.cok, 0.36, ZIPLAMA.temas, 0.85, ZIPLAMA.in, 1.25])) : hal === 'bek' ? saldir(0) : yuru(17);
      case 'asit_bocegi': return hal === 'sis' ? saldir(Math.floor((an / sure) * 8)) : yuru(15);
      case 'ucan_parazit': return yuru(15);
      case 'zirhli_kovan': return hal === 'vur' ? saldir(Math.floor(an / 0.13)) : hal === 'gel' ? yuru(12) : [`${ad}_yuru`, 0];
      case 'damar_emici': return hal === 'iyi' ? saldir(Math.floor(an / 0.15)) : yuru(8);
      case 'golge_avcisi': return hal === 'dal' ? saldir(sec(an, [0.15, 0.3, 0.6, 0.72, 0.83])) : yuru(10);
      case 'ravager': return hal === 'vur' ? saldir(sec(an, [0.14, 0.28, 0.36, 0.42, 0.7, 0.85, 1.05])) : hal === 'kuk' ? saldir(Math.min(1, Math.floor(an / 0.4))) : hal === 'kos' ? ['ravager_kosu', Math.floor(f * 15) % 8] : hal === 'cek' ? [`${ad}_yuru`, 7 - (Math.floor(f * 10) % 8)] : yuru(12);
      case 'diken_surungeni': case 'asit_tukurucu': return hal === 'atis' ? saldir(sec(an, [0.1, 0.2, 0.32, 0.45, 0.55, 0.85, 1.05])) : hal === 'gel' ? yuru(13) : [`${ad}_yuru`, 0];
      case 'dokunac': return hal === 'buyu' ? ['dokunac_buyume', Math.floor((an / sure) * 12.99)] : hal === 'vur' ? ['dokunac_vurus', DOKUNAC_VURUSU.findLast(([t]) => an >= t)![1]] : ['dokunac_durus', Math.floor(f * 7) % 8];
      case 'kese': return hal === 'buyu' ? ['kese', Math.floor((an / sure) * 7.99)] : ['kese', 7 + Math.min(3, Math.floor((an / sure) * 4))];
    }
  }

  yaratikCiz(c: C, d: OrganikDusman, saniye: number, parlama: number, kayma: Nokta): void {
    const iz = this.izler.get(d.id);
    if (!iz) return;
    const { o } = iz;
    const an = this.an(iz, saniye);
    const a = this.ayak(iz, saniye);
    const [x, y] = [a.x + kayma.x, a.y + kayma.y];
    const f = d.sersem > 0 ? o.tohum * 5 : saniye + o.tohum * 5;
    const [ad, i] = this.kare(o.ad, o.hal, an, o.sure, f);
    const dizi = this.r[ad]!;
    let olcek = 1;
    if (o.hal === 'buyu') {
      // Kareler arasında boy sıçramaz: hedef boy düzgün uzar, kare ona göre gerilir
      const { boylar } = dizi.bilgi;
      const u = (an / o.sure) * (boylar!.length - 1);
      const alt = Math.floor(u);
      const artan = boylar!.map((b, j) => Math.max(...boylar!.slice(0, j + 1), b));
      olcek = (artan[alt]! + ((artan[alt + 1] ?? artan[alt]!) - artan[alt]!) * (u - alt)) / boylar![i]!;
    } else if (o.hal === 'olgun') olcek = 1 + (0.02 + 0.05 * (an / o.sure)) * Math.sin(saniye * (6 + 14 * (an / o.sure) ** 2));
    else if (o.hal === 'sis') olcek = 1 + 0.03 * an * Math.sin(saniye * (14 + 14 * an));
    else if (o.hal === 'bek' && !ucar(o.ad)) olcek = 1 + 0.012 * Math.sin(saniye * 3 + o.tohum * 9);
    const yay = o.hal === 'gel' || o.hal === 'cek' ? Math.abs(Math.sin(f * 12)) * 2.5 * this.o : 0; // Adımla yaylanır
    const alt = ucar(o.ad) ? y + dizi.boy * 0.45 : y + AYAK * this.o + dizi.bilgi.taban * dizi.s * olcek - yay;
    const m = this.ortasi(o.ad, { x, y });
    const o_ = this.o;
    if (!ucar(o.ad) && (o.hal === 'zipla' || o.hal === 'firla')) { // Havadayken yerdeki gölgesi
      c.fillStyle = '#05010a70';
      c.beginPath();
      c.ellipse(x, (veri.zemin + 1) * o_, this.ana(o.ad).bilgi.govde![0]! * this.ana(o.ad).s * 0.36, 4 * o_, 0, 0, Math.PI * 2);
      c.fill();
    }
    if (o.hal === 'olgun') this.parla(c, m.x, m.y, 52 * o_, '#ff6e3c', 0.3 + 0.55 * (an / o.sure));
    if (o.hal === 'sis') this.parla(c, m.x, m.y, 60 * o_, MOR, 0.35 + (0.5 * an) / o.sure);
    if (o.hal === 'kos' && !this.azalt) for (const k of [3, 2, 1]) {
      c.globalAlpha = 0.13 * (4 - k);
      this.kareCiz(c, dizi, i, x + k * 13 * o_, alt);
      c.globalAlpha = 1;
    }
    this.kareCiz(c, dizi, i, x, alt, olcek);
    if (parlama > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = parlama * 0.55;
      this.kareCiz(c, dizi, i, x, alt, olcek);
      c.restore();
    }
    const t = organikTanimi(o.ad);
    if (o.hal === 'atis' && an < 0.6) { // Ağzında ya da sırtında biriken ışık vuruşun habercisidir
      this.parla(c, x + t.mermi!.x * o_ + (o.ad === 'diken_surungeni' ? 20 * o_ : 0), y + t.mermi!.y * o_, 52 * o_, MOR, (0.85 * an) / 0.6);
    }
    if (o.hal === 'iyi') {
      const hedef = o.hedef !== null && this.merkez(o.hedef, saniye);
      if (hedef) this.sifaIsini(c, { x: x - 25 * o_, y }, hedef, sinirla(Math.min(an / 0.2, (o.sure - an) / 0.2)), saniye);
    }
  }
  private sifaIsini(c: C, bas: Nokta, son: Nokta, k: number, saniye: number): void {
    const o = this.o;
    c.save();
    c.globalAlpha = k;
    c.globalCompositeOperation = 'lighter';
    for (const [w, renk, kalin] of [[0, '#6ed746', 1.4], [1, '#beff78', 2.2]] as const) {
      c.strokeStyle = renk;
      c.lineWidth = kalin * o;
      c.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const [x, y] = [bas.x + (son.x - bas.x) * u, bas.y + (son.y - bas.y) * u - 30 * o * Math.sin(u * Math.PI) + 4.5 * o * Math.sin(u * 14 - saniye * 16 + w * 3)];
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    this.parla(c, son.x, son.y, 60 * o, '#78dc5a', 0.5);
    c.strokeStyle = '#a0ff80';
    c.lineWidth = 2 * o;
    for (let i = 0; i < 4; i++) { // Yükselen artılar
      const u = (saniye * 1.25 + i / 4) % 1;
      const [x, y, b] = [son.x + (((i * 41) % 70) - 35) * o, son.y + (14 - 28 * u) * o, 3 * o];
      c.globalAlpha = k * (1 - u);
      c.beginPath();
      c.moveTo(x - b, y);
      c.lineTo(x + b, y);
      c.moveTo(x, y - b);
      c.lineTo(x, y + b);
      c.stroke();
    }
    c.restore();
  }

  /** Büyüyenin ve olgunlaşanın çubuğu. Can barı yokken yerine geçer. */
  cubukCiz(c: C, d: OrganikDusman, saniye: number, yaz: (metin: string, x: number, y: number, boy: number, renk: string) => void): void {
    const iz = this.izler.get(d.id);
    if (!iz || (iz.o.hal !== 'buyu' && iz.o.hal !== 'olgun')) return;
    const o = this.o;
    const u = this.an(iz, saniye) / iz.o.sure;
    const { x } = this.ayak(iz, saniye);
    const boy = this.boyut(d.id).boy;
    const cubuk = (y: number, oran: number, renk: string) => {
      const en = 54 * o;
      c.fillStyle = '#0c0410e0';
      c.fillRect(x - en / 2 - o, y - o, en + 2 * o, 5 * o);
      c.fillStyle = renk;
      c.fillRect(x - en / 2, y, en * oran, 3 * o);
    };
    if (iz.o.hal === 'olgun') return cubuk(Math.max(9 * o, (veri.zemin + AYAK) * o - boy - 3 * o), 1 - u, '#ffbe3c');
    const y = Math.max(16 * o, (veri.zemin + AYAK) * o - boy * (0.25 + 0.75 * u) - 14 * o);
    cubuk(y, u, '#be78aa');
    yaz(this.t('serit.buyuyor'), x, y - 4 * o, 9, '#f0c8ea');
  }

  oldu(id: number, saniye: number): void {
    const iz = this.izler.get(id);
    if (!iz) return;
    const ayak = this.ayak(iz, saniye);
    const yer = this.ortasi(iz.o.ad, ayak);
    this.olenler.push({ ad: iz.o.ad, yer, ayak, bas: saniye, faz: iz.o.hal === 'buyu' ? iz.o.an / iz.o.sure : 1 });
    if (this.olenler.length > 24) this.olenler.shift();
    this.sac(yer, Math.round(14 * this.guc(iz.o.ad)), 0.8 + 0.3 * this.guc(iz.o.ad), saniye);
  }
  private guc(ad: OrganikAdi): number {
    return Math.max(0.5, Math.min(1.7, (this.ana(ad).bilgi.govde![0]! * this.ana(ad).s) / (95 * this.o)));
  }
  private sac(yer: Nokta, adet: number, guc: number, saniye: number): void {
    if (this.azalt) return;
    for (let i = 0; i < adet; i++) {
      const [aci, hiz] = [Math.random() * 6.28, (30 + Math.random() * 110) * guc * this.o];
      this.kirintilar.push({ x: yer.x, y: yer.y, vx: Math.cos(aci) * hiz, vy: Math.sin(aci) * hiz - 30 * this.o, bas: saniye, sure: 0.35 + Math.random() * 0.5 });
    }
    if (this.kirintilar.length > 140) this.kirintilar.splice(0, this.kirintilar.length - 140);
  }

  olay(olay: OrganikOlayi, saniye: number): void {
    const o = this.o;
    if (olay.tur === 'organikAtis') {
      const bas = { x: olay.x * o, y: olay.y * o };
      this.ucanlar.push({ silah: olay.silah, hedef: olay.hedef, bas, an: saniye, sure: olay.sure, yay: olay.yay * o, sapma: { x: (olay.silah === 'diken' ? Math.random() * 40 - 12 : 34) * o, y: (Math.random() - 0.5) * (olay.silah === 'diken' ? 20 : 6) * o } });
      this.sac(bas, olay.silah === 'diken' ? 2 : 6, 0.6, saniye);
    } else if (olay.tur === 'organikVurdu') {
      const boy = olay.efekt === 'diken' ? 0.42 : [0.6, 0.85, 1.1][olay.guc]!;
      const yer = { x: (olay.efekt === 'diken' ? 10 + Math.random() * 34 : 42) * o, y: (Math.random() - 0.4) * 12 * o };
      this.efektler.push({ ad: 'carpma', hedef: olay.hedef, ...yer, boy, bas: saniye });
      if (olay.efekt === 'pence') this.efektler.push({ ad: 'kesik', hedef: olay.hedef, x: 46 * o, y: 5 * o, boy: 0.95, bas: saniye });
      this.isilar.push({ hedef: olay.hedef, ...yer, bas: saniye });
      if (this.efektler.length > 16) this.efektler.shift();
    }
  }

  /** Yerde kalan yığınlar, yaratıkların arkasında. */
  yiginCiz(c: C, saniye: number): void {
    this.olenler = this.olenler.filter((e) => saniye - e.bas < 4);
    for (const e of this.olenler) {
      const q = saniye - e.bas;
      if (ucar(e.ad) || e.ad === 'larva' || e.ad === 'dokunac' || e.ad === 'kese') continue;
      c.globalAlpha = Math.min(1, (4 - q) / 1.2);
      const b = this.guc(e.ad) * 0.8 * Math.min(1, 0.4 + q * 3);
      this.kareCiz(c, this.r.yigin!, q < 0.5 ? 0 : 1, e.ayak.x, (veri.zemin + 5) * this.o, b);
      c.globalAlpha = 1;
    }
  }
  /** Ölenlerin dağılması, yoldaki mermiler ve gemilerdeki vuruşlar. */
  ustCiz(c: C, saniye: number, gemi: (kimlik: number) => Nokta | undefined): void {
    const o = this.o;
    const alt = (veri.zemin + 5) * o;
    for (const e of this.olenler) {
      const q = saniye - e.bas;
      if (e.ad === 'dokunac' && q < 0.55) { // Köküne çekilir
        const d = this.r.dokunac_buyume!;
        c.globalAlpha = 1 - (q / 0.55) * 0.6;
        this.kareCiz(c, d, Math.floor(12 * e.faz * (1 - q / 0.55)), e.ayak.x, alt);
        c.globalAlpha = 1;
      } else if (e.ad === 'kese' && q < 0.75) this.kareCiz(c, this.r.kese!, 11 + Math.min(4, Math.floor((q / 0.75) * 5)), e.ayak.x, alt, 1 + 0.2 * q);
      else if (e.ad === 'larva' && q < 1.3) {
        c.globalAlpha = Math.min(1, (1.3 - q) / 0.5);
        this.kareCiz(c, this.r.larva_olum!, Math.min(2, Math.floor(q / 0.16)), e.ayak.x, alt);
        c.globalAlpha = 1;
      }
      if (e.ad === 'larva' || e.ad === 'kese') {
        if (q < 0.6) this.kareCiz(c, this.r.sicrama!, Math.min(4, Math.floor(q / 0.12)), e.ayak.x, alt, e.ad === 'kese' ? 1 : 0.62);
      } else if (q < 0.42) {
        const [u, b] = [q / 0.42, this.guc(e.ad) * 1.25];
        this.parla(c, e.yer.x, e.yer.y, 95 * b * o, '#ff5abe', 1 - u);
        const d = this.r.olum_patlamasi!;
        const k = b * (0.45 + 0.75 * Math.sqrt(u)) * 1.3;
        c.globalAlpha = u < 0.6 ? 1 : (1 - u) / 0.4;
        this.kareCiz(c, d, 0, e.yer.x, e.yer.y + (d.boy * k) / 2, k);
        c.globalAlpha = 1;
      }
    }
    this.kirintilar = this.kirintilar.filter((k) => saniye - k.bas < k.sure);
    for (const k of this.kirintilar) {
      const t = saniye - k.bas;
      const boy = (0.6 + 2.2 * (1 - t / k.sure)) * o;
      c.fillStyle = t / k.sure > 0.3 ? PEMBE : '#ffaaf5';
      c.fillRect(k.x + k.vx * t, k.y + k.vy * t + 130 * o * t * t, boy, boy);
    }
    this.ucanlar = this.ucanlar.filter((u) => saniye - u.an < u.sure);
    for (const u of this.ucanlar) this.mermiCiz(c, u, saniye, gemi(u.hedef));
    this.isilar = this.isilar.filter((i) => saniye - i.bas < 0.25);
    for (const i of this.isilar) {
      const m = gemi(i.hedef);
      if (m) this.parla(c, m.x + i.x, m.y + i.y, 48 * o, '#ff50aa', 0.8 * (1 - (saniye - i.bas) / 0.25));
    }
    this.efektler = this.efektler.filter((e) => saniye - e.bas < (e.ad === 'carpma' ? 0.48 : 0.42));
    for (const e of this.efektler) {
      const m = gemi(e.hedef);
      if (!m) continue;
      const d = this.r[e.ad]!;
      this.kareCiz(c, d, Math.floor((saniye - e.bas) / (e.ad === 'carpma' ? 0.06 : 0.07)), m.x + e.x, m.y + e.y + (d.boy * e.boy) / 2, e.boy);
    }
  }

  private mermiCiz(c: C, m: Ucan, saniye: number, gemi: Nokta | undefined): void {
    if (!gemi) return;
    const o = this.o;
    const u = sinirla((saniye - m.an) / m.sure);
    const son = { x: gemi.x + m.sapma.x, y: gemi.y + m.sapma.y };
    const P = (v: number) => ({ x: m.bas.x + (son.x - m.bas.x) * v, y: m.bas.y + (son.y - m.bas.y) * v - m.yay * 4 * v * (1 - v) });
    const [p, p2] = [P(u), P(u + 0.02)];
    const aci = Math.atan2(p2.y - p.y, p2.x - p.x);
    const top = (n: Nokta, r: number, renk: string) => {
      c.fillStyle = renk;
      c.beginPath();
      c.arc(n.x, n.y, r * o, 0, Math.PI * 2);
      c.fill();
    };
    if (m.silah === 'diken') {
      for (const k of [3, 2, 1]) top(P(Math.max(0, u - 0.05 * k)), 4 - k, '#d746d2');
      this.parla(c, p.x, p.y, 34 * o, '#dc46eb', 0.7);
      c.save();
      c.translate(p.x, p.y);
      c.rotate(aci);
      c.fillStyle = '#fa78d7';
      c.strokeStyle = '#320a32';
      c.lineWidth = o;
      c.beginPath();
      for (const [x, y] of [[23, 0], [-16, 6], [-9, 0], [-16, -6]] as const) c.lineTo(x * o, y * o);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = '#ffe6fa';
      c.beginPath();
      c.moveTo(-6 * o, 0);
      c.lineTo(17 * o, 0);
      c.stroke();
      c.restore();
      return;
    }
    for (let k = 6; k > 0; k--) {
      const n = P(Math.max(0, u - 0.035 * k));
      top({ x: n.x, y: n.y + k * o }, 7.5 - k, '#be28a0');
    }
    this.parla(c, p.x, p.y, 42 * o, '#dc46eb', 0.9);
    const g = 1 + 0.08 * Math.sin(saniye * 40);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(aci);
    for (const [rx, ry, renk] of [[11, 9, '#3c0a3c'], [9.5, 7.5, '#f046d7']] as const) {
      c.fillStyle = renk;
      c.beginPath();
      c.ellipse(0, 0, rx * g * o, (ry / g) * o, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    top({ x: p.x - 2.5 * o, y: p.y - 2.5 * o }, 3, '#ffbef5');
  }
}
