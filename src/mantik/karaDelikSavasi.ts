import veri from '../veri/karaDelik.json';
import { dusmanCan, dusmanSaldiri } from './formuller';
import type { Rastgele } from './rastgele';

const { gemi, delik: D, kurtcuk: K, anaKurtcuk: ANA } = veri;
const TIK_PAYI = 1e-9;

export type YaratikTuru = 'kurtcuk' | 'anaKurtcuk';
/** `cikiyor`: kara delikten çıkıyor. `bekliyor`: yapışacak yer yok, uzaktan tükürür. */
export type YaratikHali = 'cikiyor' | 'bekliyor' | 'tukuruyor' | 'gidiyor' | 'isiriyor';
interface Nokta {
  x: number;
  y: number;
}
interface GemiYeri {
  dx: number;
  dy: number;
  aci: number;
  ters?: boolean;
}
/** Yeri mantıkta tutulan düşman: hasar efekt gemiye değince işler. Konumlar şerit pikselidir ve başındadır. */
export interface Yaratik {
  tur: YaratikTuru;
  x: number;
  y: number;
  /** Derece, saat yönünün tersine. */
  aci: number;
  /** Geminin arkasından yapışan sağa bakar. */
  ters: boolean;
  hal: YaratikHali;
  /** Hâlin başından beri geçen saniye. */
  an: number;
  /** Kurtçuğun boyunun katı. */
  boy: number;
  hiz: number;
  /** Gemideki yerinin sırası, yoksa null. */
  yer: number | null;
  /** Yerine ya da bekleyeceği noktaya giderken sırayla geçtiği noktalar. */
  yol: Nokta[];
  /** Beklediği nokta, dağınık dursunlar diye herkesinki ayrıdır. */
  durak: Nokta | null;
  vurdu: boolean;
}
/** Çizime giden kısmı. */
export type YaratikGoruntusu = Pick<Yaratik, 'tur' | 'x' | 'y' | 'aci' | 'ters' | 'hal' | 'an' | 'boy'>;
export interface Delik extends Nokta {
  id: number;
  /** Açıldığından beri geçen saniye. */
  yas: number;
  boy: number;
  tur: YaratikTuru;
  /** İçinden çıkan, henüz çıkmadıysa null. */
  cikan: number | null;
  /** Kapanmaya başladığından beri geçen saniye, açıksa null. */
  kapanma: number | null;
}
export interface Tukuruk extends Nokta {
  id: number;
  hx: number;
  hy: number;
  hasar: number;
  kaynak: number;
}
export type KapiOlayi =
  /** Isırık ya da tükürük gemiye değdi. */
  | { tur: 'yaratikVurdu'; efekt: 'isirik' | 'tukuruk'; x: number; y: number; aci: number; boy: number }
  | { tur: 'kapiDalgasi'; dalga: number };
export interface KapiGoruntusu {
  /** 1'den başlar. */
  dalga: number;
  /** Dalgada ölenlerin payı, 0-1. */
  oran: number;
  /** Kalan saniye. */
  sure: number;
  delikler: Pick<Delik, 'id' | 'x' | 'y' | 'yas' | 'boy' | 'cikan' | 'kapanma'>[];
  tukurukler: Pick<Tukuruk, 'id' | 'x' | 'y' | 'hx' | 'hy'>[];
}

/** Savaşın Kara Delik'e verdikleri. */
interface KapiOrtami {
  rastgele: Rastgele;
  /** Sahneye yeni düşman koyar, kimliğini döner. */
  ekle(y: Yaratik, can: number, saldiri: number, giris: number): number;
  /** Gemiye hasar verir. */
  vur(hasar: number, vuran: number): void;
  olay(o: KapiOlayi): void;
}
/** Savaştaki düşmanın Kara Delik'i ilgilendiren yanı. */
export interface KapiDusmani {
  id: number;
  giris: number;
  saldiri: number;
  yaratik?: Yaratik;
}
type Canli = KapiDusmani & { yaratik: Yaratik };

/** Dalganın normal oyundaki karşılığı. Zorluk herkese aynıdır, savunma da buna göre işler. */
export const esBolum = (dalga: number) => veri.esBolum.ilk + veri.esBolum.artis * (dalga - 1);
export const dalgaKarisimi = (dalga: number) => veri.karisim.find((k) => dalga <= k.son) ?? veri.karisim.at(-1)!;
export const anaSayisi = (dalga: number) => (ANA.adet as Record<string, number>)[dalga] ?? 0;
/** Delikten çıkacak düşman sayısı, Ana Kurtçuk ayrıdır. Her 10. dalga baskındır. */
export function dalgaSayisi(dalga: number): number {
  const { temel, dalgaArtisi, baskinAraligi, baskinKati } = veri.sayi;
  return Math.round((temel + dalgaArtisi * (dalga - 1)) * (dalga % baskinAraligi === 0 ? baskinKati : 1));
}
/** Başlangıç dalgası: son terfiden beri ulaşılan en iyi dalganın 10 gerisi, en az 1. */
export const baslangicDalgasi = (enIyi: number) => Math.max(1, enIyi - veri.baslangicGeri);
export function yaratikGucu(tur: YaratikTuru, dalga: number): { can: number; saldiri: number } {
  const oran = veri.gucOrani[tur];
  return {
    can: (dusmanCan(esBolum(dalga), 'suru') * veri.gucKati.can * oran.can) / 100,
    saldiri: (dusmanSaldiri(esBolum(dalga), 'suru') * veri.gucKati.saldiri * oran.yakin) / 100,
  };
}
/** Kurtçuğun o dalgada yapışabildiği yerlerin sıraları. Arı ve binici gelince bazıları onlara kalır. */
export function acikYerler(dalga: number): number[] {
  const kapali: readonly number[] = K.kapali.find((k) => dalga >= k.dalga)?.yerler ?? [];
  return K.yerler.map((_, i) => i).filter((i) => !kapali.includes(i + 1));
}
const yerler = (tur: YaratikTuru): readonly GemiYeri[] => (tur === 'anaKurtcuk' ? ANA.yerler : K.yerler);
const uzak = (a: Nokta, b: Nokta) => Math.hypot(a.x - b.x, a.y - b.y);

/** Kara Delik Geçidi'nin düşmanları: delikler, dalgalar, hareket ve saldırı. Gemiyi ve skilleri `Savas` yürütür. */
export class KaraDelikSavasi {
  sure: number = veri.sure;
  /** Bu girişte temizlenen dalga sayısı. */
  gecilen = 0;
  bitti = false;
  private kuyruk: YaratikTuru[] = [];
  private toplam = 0;
  private olen = 0;
  private delikler: Delik[] = [];
  private tukurukler: Tukuruk[] = [];
  private aralik = 0;
  private sonNo = 0;

  constructor(public dalga: number, private readonly ortam: KapiOrtami) {
    this.dalgaKur();
  }

  get goruntu(): KapiGoruntusu {
    return {
      dalga: this.dalga, oran: this.olen / this.toplam, sure: this.sure,
      delikler: this.delikler.map(({ id, x, y, yas, boy, cikan, kapanma }) => ({ id, x, y, yas, boy, cikan, kapanma })),
      tukurukler: this.tukurukler.map(({ id, x, y, hx, hy }) => ({ id, x, y, hx, hy })),
    };
  }

  private dalgaKur(): void {
    const ana = anaSayisi(this.dalga);
    const adet = dalgaSayisi(this.dalga);
    this.kuyruk = Array.from({ length: adet }, () => 'kurtcuk' as const);
    // Ana Kurtçuk dalganın içinde gelir: birincisi başta, ikincisi ortada
    for (let i = 0; i < ana; i++) this.kuyruk.splice(2 + Math.floor((i * adet) / 2), 0, 'anaKurtcuk');
    this.toplam = adet + ana * (1 + ANA.cikan);
    this.olen = 0;
  }

  /** Dalga değiştiyse true döner. */
  ilerle(dt: number, dusmanlar: readonly KapiDusmani[]): boolean {
    this.sure = Math.max(0, this.sure - dt);
    this.delikleriIlerlet(dt, dusmanlar);
    this.tukurukleriIlerlet(dt);
    this.yerDagit(dusmanlar.filter((d): d is Canli => !!d.yaratik));
    if (this.olen < this.toplam) return false;
    this.gecilen++;
    if (this.dalga >= veri.dalgaSayisi) {
      this.bitti = true;
      return false;
    }
    this.dalga++;
    this.dalgaKur();
    this.ortam.olay({ tur: 'kapiDalgasi', dalga: this.dalga });
    return true;
  }

  /** Ana Kurtçuk ölünce gövdesi boyunca küçüklere bölünür. */
  oldu({ yaratik: y }: KapiDusmani): void {
    this.olen++;
    if (y?.tur !== 'anaKurtcuk') return;
    for (let i = 0; i < ANA.cikan; i++) {
      const x = y.x + ((i + 0.5) / ANA.cikan) * K.boy * y.boy;
      this.yaratikKoy('kurtcuk', { x: Math.min(860, x), y: Math.max(28, Math.min(158, y.y + (i % 2 ? 26 : -26))) }, 1);
    }
  }

  private yaratikKoy(tur: YaratikTuru, { x, y }: Nokta, giris: number): number {
    const { rastgele } = this.ortam;
    const { can, saldiri } = yaratikGucu(tur, this.dalga);
    const [yavas, hizli] = K.hiz as [number, number];
    return this.ortam.ekle({
      tur, x, y, aci: 0, ters: false, hal: giris < 1 ? 'cikiyor' : 'bekliyor', an: 0, boy: tur === 'anaKurtcuk' ? ANA.boy : 1,
      hiz: yavas + (hizli - yavas) * rastgele(), yer: null, yol: [], durak: null, vurdu: false,
    }, can, saldiri, giris);
  }

  private delikleriIlerlet(dt: number, dusmanlar: readonly KapiDusmani[]): void {
    for (const d of this.delikler) {
      d.yas += dt;
      if (d.kapanma !== null) d.kapanma += dt;
      else if (d.cikan === null) {
        if (d.yas >= D.acilma) d.cikan = this.yaratikKoy(d.tur, d, 0);
      } else if (!dusmanlar.some((e) => e.id === d.cikan && e.yaratik?.hal === 'cikiyor') && d.yas > D.acilma + dt) d.kapanma = 0;
    }
    this.delikler = this.delikler.filter((d) => (d.kapanma ?? 0) < D.kapanma);
    this.aralik -= dt;
    const { delik, dusman } = dalgaKarisimi(this.dalga);
    const acik = this.delikler.filter((d) => d.kapanma === null);
    const gelecek = acik.filter((d) => d.cikan === null).length;
    if (this.kuyruk.length === 0 || this.aralik > 0 || acik.length >= delik || dusmanlar.length + gelecek >= dusman) return;
    const boy = this.kuyruk[0] === 'anaKurtcuk' ? ANA.delikBoyu : 1;
    const yer = this.delikYeri(boy);
    if (!yer) return;
    this.delikler.push({ id: ++this.sonNo, ...yer, yas: 0, boy, tur: this.kuyruk.shift()!, cikan: null, kapanma: null });
    this.aralik = D.aralik;
  }
  /** Öteki deliklerden uzak bir yer, bulunamazsa null: sıradaki adımda yeniden denenir. */
  private delikYeri(boy: number): Nokta | null {
    const [[x1, x2], [y1, y2]] = [D.x, D.y] as [[number, number], [number, number]];
    for (let i = 0; i < 12; i++) {
      const yer = boy > 1 ? { x: x2 - 60, y: (y1 + y2) / 2 } : { x: x1 + (x2 - x1) * this.ortam.rastgele(), y: y1 + (y2 - y1) * this.ortam.rastgele() };
      if (this.delikler.every((d) => uzak(d, yer) >= D.enAzAra)) return yer;
    }
    return null;
  }

  private tukurukleriIlerlet(dt: number): void {
    this.tukurukler = this.tukurukler.filter((t) => {
      const kalan = Math.hypot(t.hx - t.x, t.hy - t.y);
      const adim = K.tukurme.mermiHizi * dt;
      if (adim < kalan) {
        t.x += ((t.hx - t.x) * adim) / kalan;
        t.y += ((t.hy - t.y) * adim) / kalan;
        return true;
      }
      this.ortam.olay({ tur: 'yaratikVurdu', efekt: 'tukuruk', x: t.hx, y: t.hy, aci: 0, boy: 1 });
      this.ortam.vur(t.hasar, t.kaynak);
      return false;
    });
  }

  /** Boşalan yere en yakındaki hemen gider. */
  private yerDagit(canlilar: readonly Canli[]): void {
    for (const tur of ['kurtcuk', 'anaKurtcuk'] as const) {
      const ayni = canlilar.filter((d) => d.yaratik.tur === tur);
      const acik = tur === 'kurtcuk' ? acikYerler(this.dalga) : ANA.yerler.map((_, i) => i);
      for (const yer of acik) {
        if (ayni.some((d) => d.yaratik.yer === yer)) continue;
        const { dx, dy, ters } = yerler(tur)[yer]!;
        const hedef = { x: gemi.x + dx, y: gemi.y + dy };
        const y = ayni.map((d) => d.yaratik).filter((a) => a.yer === null && a.hal !== 'cikiyor').sort((a, b) => uzak(a, hedef) - uzak(b, hedef))[0];
        if (!y) break;
        const yan = dy > 4 || (Math.abs(dy) <= 4 && y.y > gemi.y) ? 1 : -1;
        Object.assign(y, {
          yer, hal: 'gidiyor', an: 0, durak: null,
          // Arkaya geçecek olan geminin üstünden ya da altından dolanır
          yol: ters ? [{ x: gemi.x + 60, y: gemi.y + yan * 58 }, { x: gemi.x - 60, y: gemi.y + yan * 56 }, { x: hedef.x - 50, y: hedef.y + yan * 18 }, hedef] : [hedef],
        } satisfies Partial<Yaratik>);
      }
    }
  }

  /** `dt`: yavaşlatılmış düşmanda kısalmış adım. Sersemleyen için çağrılmaz. */
  yurut(d: KapiDusmani, dt: number, dusmanlar: readonly KapiDusmani[]): void {
    const y = d.yaratik;
    if (!y) return;
    y.an += dt;
    switch (y.hal) {
      case 'cikiyor': {
        const boy = K.boy * y.boy;
        d.giris = Math.min(1, d.giris + (y.hiz * dt) / boy);
        y.x -= y.hiz * dt;
        if (d.giris >= 1 - TIK_PAYI) {
          d.giris = 1;
          this.halGec(y, 'bekliyor');
        }
        return;
      }
      case 'bekliyor': {
        y.durak ??= this.durakSec(y, dusmanlar);
        if (this.git(y, y.durak, dt)) {
          y.yol = [];
          if (y.an >= K.tukurme.bekleme) this.halGec(y, 'tukuruyor');
        } else y.an = 0;
        return;
      }
      case 'tukuruyor': {
        this.cevir(y, 0, dt);
        const { atis, kare, kareSuresi } = K.tukurme;
        if (!y.vurdu && y.an >= atis) {
          y.vurdu = true;
          const [dx, sapma] = gemi.vurus as [number, number];
          const { yakin, uzak: uzaktan } = veri.gucOrani[y.tur];
          this.tukurukler.push({ id: ++this.sonNo, x: y.x - 8, y: y.y, hx: gemi.x + dx * (0.5 + 0.5 * this.ortam.rastgele()), hy: gemi.y + sapma * (2 * this.ortam.rastgele() - 1), hasar: (d.saldiri * uzaktan) / yakin, kaynak: d.id });
        }
        if (y.an >= kare * kareSuresi) this.halGec(y, 'bekliyor');
        return;
      }
      case 'gidiyor': {
        const yer = yerler(y.tur)[y.yer!]!;
        const son = y.yol.length === 1;
        if (yer.ters && y.yol.length <= 2) y.ters = true;
        if (this.git(y, y.yol[0]!, dt, son ? yer.aci : undefined)) y.yol.shift();
        if (y.yol.length === 0) this.halGec(y, 'isiriyor');
        return;
      }
      case 'isiriyor': {
        const { dx, dy, aci } = yerler(y.tur)[y.yer!]!;
        this.cevir(y, aci, dt);
        const { vurus, hiz, tekrar } = K.isirma;
        if (!y.vurdu && y.an >= vurus / hiz) {
          y.vurdu = true;
          this.ortam.olay({ tur: 'yaratikVurdu', efekt: 'isirik', x: gemi.x + dx * 0.85, y: gemi.y + dy * 0.85, aci, boy: y.boy });
          this.ortam.vur(d.saldiri, d.id);
        }
        if (y.an >= tekrar) {
          y.an -= tekrar;
          y.vurdu = false;
        }
      }
    }
  }

  private halGec(y: Yaratik, hal: YaratikHali): void {
    y.hal = hal;
    y.an = 0;
    y.vurdu = false;
  }
  private cevir(y: Yaratik, aci: number, dt: number): void {
    y.aci += (aci - y.aci) * Math.min(1, dt * 8);
  }
  /** Noktaya yüzer, varınca true döner. Başı gittiği yöne döner, `aci` verilirse yaklaşırken ona. */
  private git(y: Yaratik, hedef: Nokta, dt: number, aci?: number): boolean {
    const kalan = uzak(y, hedef);
    const adim = y.hiz * dt;
    if (kalan <= adim) {
      Object.assign(y, { x: hedef.x, y: hedef.y });
      this.cevir(y, aci ?? 0, dt);
      return true;
    }
    const [vx, vy] = [(hedef.x - y.x) / kalan, (hedef.y - y.y) / kalan];
    y.x += vx * adim;
    y.y += vy * adim;
    const yon = ((y.ters ? -1 : 1) * Math.atan2(vy, Math.max(0.6, Math.abs(vx))) * 180) / Math.PI;
    this.cevir(y, aci !== undefined && kalan < 45 ? aci : yon, dt);
    return false;
  }
  /** Bekleyenlerden en uzak kalan nokta: üst üste binmezler. */
  private durakSec(y: Yaratik, dusmanlar: readonly KapiDusmani[]): Nokta {
    const [[x1, x2], [y1, y2]] = [veri.bekleme.x, veri.bekleme.y] as [[number, number], [number, number]];
    const dolu = dusmanlar.flatMap((e) => (e.yaratik?.durak && e.yaratik !== y ? [e.yaratik.durak] : []));
    let secilen = { x: x2, y: y1 };
    let enUzak = -1;
    for (let i = 0; i < 24; i++) {
      const p = { x: x1 + (x2 - x1) * this.ortam.rastgele(), y: y1 + (y2 - y1) * this.ortam.rastgele() };
      // Gövdeler yatay uzandığı için dikey yakınlık daha çok sayılır
      const ara = Math.min(Infinity, ...dolu.map((q) => Math.hypot((p.x - q.x) * 0.55, p.y - q.y)));
      if (ara <= enUzak) continue;
      [secilen, enUzak] = [p, ara];
      if (ara >= veri.bekleme.enAzAra) break;
    }
    return secilen;
  }
}
