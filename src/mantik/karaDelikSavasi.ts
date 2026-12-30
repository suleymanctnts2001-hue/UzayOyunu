import type { KapiEkleri } from './karaDelik';
import veri from '../veri/karaDelik.json';
import { dusmanCan, dusmanSaldiri } from './formuller';
import type { Rastgele } from './rastgele';

const { gemi, delik: D, kurtcuk: K, anaKurtcuk: ANA, ari: A, binici: B } = veri;
const TIK_PAYI = 1e-9;

export type YaratikTuru = 'kurtcuk' | 'anaKurtcuk' | 'ari' | 'zirhliAri' | 'binici';
/** Aynı türden sayılanlar gemideki yerleri paylaşır. */
export type YaratikSoyu = 'kurtcuk' | 'anaKurtcuk' | 'ari' | 'binici';
export const soyu = (tur: YaratikTuru): YaratikSoyu => (tur === 'zirhliAri' ? 'ari' : tur);
/** `cikiyor`: kara delikten çıkıyor. `atiyor`: uzaktan saldırı. `saldiriyor`: gemideki yerinde vuruyor. `cekiliyor`: vurdu, bekleyeceği yere dönüyor. */
export type YaratikHali = 'cikiyor' | 'bekliyor' | 'atiyor' | 'gidiyor' | 'saldiriyor' | 'cekiliyor';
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
  /** Hâlin o anki vuruşu yapıldı. */
  vurdu: boolean;
  /** Yaklaşmadan önce uzaktan attıkları. */
  atilan: number;
  /** Gemide yaptığı vuruşlar. */
  vurus: number;
  /** Yolundaki hızı, `hiz`e göre. */
  hizKati: number;
}
export type MermiTuru = 'tukuruk' | 'igne' | 'mizrak';
export type VurusEfekti = MermiTuru | 'isirik' | 'sokma' | 'biniciVurusu';
/** Çizime giden kısmı. */
export type YaratikGoruntusu = Pick<Yaratik, 'tur' | 'x' | 'y' | 'aci' | 'ters' | 'hal' | 'an' | 'boy' | 'vurus'>;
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
export interface KapiMermisi extends Nokta {
  id: number;
  tur: MermiTuru;
  hx: number;
  hy: number;
  hiz: number;
  hasar: number;
  kaynak: number;
}
export type KapiOlayi =
  /** Saldırı gemiye değdi. */
  | { tur: 'yaratikVurdu'; efekt: VurusEfekti; x: number; y: number; aci: number; boy: number }
  | { tur: 'kapiDalgasi'; dalga: number };
export interface KapiGoruntusu {
  /** 1'den başlar. */
  dalga: number;
  /** Dalgada ölenlerin payı, 0-1. */
  oran: number;
  /** Kalan saniye. */
  sure: number;
  delikler: Pick<Delik, 'id' | 'x' | 'y' | 'yas' | 'boy' | 'cikan' | 'kapanma'>[];
  mermiler: Pick<KapiMermisi, 'id' | 'tur' | 'x' | 'y' | 'hx' | 'hy'>[];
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
export function esBolum(dalga: number): number {
  const { ilk, artis, sonDalga, sonArtis } = veri.esBolum;
  return ilk + artis * (Math.min(dalga, sonDalga) - 1) + sonArtis * Math.max(0, dalga - sonDalga);
}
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
    can: (dusmanCan(esBolum(dalga), 'suru', 0, true) * veri.gucKati.can * oran.can) / 100,
    saldiri: (dusmanSaldiri(esBolum(dalga), 'suru', 0, true) * veri.gucKati.saldiri * oran.yakin) / 100,
  };
}
/** Kurtçuğun o dalgada yapışabildiği yerlerin sıraları. Arı ve binici gelince bazıları onlara kalır. */
export function acikYerler(dalga: number): number[] {
  const kapali: readonly number[] = K.kapali.find((k) => dalga >= k.dalga)?.yerler ?? [];
  return K.yerler.map((_, i) => i).filter((i) => !kapali.includes(i + 1));
}
const YERLER: Record<YaratikSoyu, readonly GemiYeri[]> = { kurtcuk: K.yerler, anaKurtcuk: ANA.yerler, ari: A.yerler, binici: B.yerler };
const yerler = (tur: YaratikTuru) => YERLER[soyu(tur)];
export const govdesi = (tur: YaratikTuru) => veri.govde[tur === 'anaKurtcuk' ? 'kurtcuk' : tur === 'zirhliAri' ? 'ari' : tur];
/** Uzaktan saldırı: aradaki bekleme, merminin çıktığı an, hareketin tamamı ve çıkış yeri. */
const ATIS: Record<YaratikSoyu, { mermi: MermiTuru; bekleme: number; atis: number; sure: number; hiz: number; cikis: readonly [number, number] }> = {
  kurtcuk: { mermi: 'tukuruk', bekleme: K.tukurme.bekleme, atis: K.tukurme.atis, sure: K.tukurme.kare * K.tukurme.kareSuresi, hiz: K.tukurme.mermiHizi, cikis: [-8, 0] },
  anaKurtcuk: { mermi: 'tukuruk', bekleme: K.tukurme.bekleme, atis: K.tukurme.atis, sure: K.tukurme.kare * K.tukurme.kareSuresi, hiz: K.tukurme.mermiHizi, cikis: [-20, 0] },
  ari: { mermi: 'igne', bekleme: Math.max(0, A.igne.aralik - A.sokma.kare * A.sokma.kareSuresi), atis: A.igne.atis, sure: A.sokma.kare * A.sokma.kareSuresi, hiz: A.igne.hiz, cikis: [0, 26] },
  binici: { mermi: 'mizrak', bekleme: B.firlat.bekleme, atis: B.firlat.atis, sure: B.firlat.kare * B.firlat.kareSuresi, hiz: B.firlat.hiz, cikis: [6, -36] },
};
/** Binicinin vuruşu: önce mızrak, sonra bineğin ısırığı. */
const BINICI_VURUSLARI = [B.mizrak, B.isir].map((v) => ({ vurus: v.vurus, sure: v.kare * v.kareSuresi }));
/** Gemiye yaklaşmadan önce yapacağı atışlar. Kurtçuk doğrudan gelir. */
const ONCE_ATAR: Record<YaratikSoyu, number> = { kurtcuk: 0, anaKurtcuk: 0, ari: A.igne.adet, binici: B.firlat.adet };

/** Dalganın delikten çıkacakları, Ana Kurtçuk hariç. Oranlar yuvarlanınca toplam değişmez. */
export function dalgaDusmanlari(dalga: number): Record<Exclude<YaratikTuru, 'anaKurtcuk'>, number> {
  const adet = dalgaSayisi(dalga);
  const k = dalgaKarisimi(dalga);
  const binici = Math.round((adet * k.binici) / 100);
  const arilar = Math.round((adet * k.ari) / 100);
  const zirhliAri = Math.round((arilar * k.zirhli) / 100);
  return { kurtcuk: adet - binici - arilar, ari: arilar - zirhliAri, zirhliAri, binici };
}
const uzak = (a: Nokta, b: Nokta) => Math.hypot(a.x - b.x, a.y - b.y);

/** Kara Delik Geçidi'nin düşmanları: delikler, dalgalar, hareket ve saldırı. Gemiyi ve skilleri `Savas` yürütür. */
export class KaraDelikSavasi {
  sure: number = veri.sure;
  /** Bu girişte temizlenen dalga sayısı. */
  gecilen = 0;
  /** Son temizlenen dalganın numarası. */
  sonGecilen = 0;
  bitti = false;
  private kuyruk: YaratikTuru[] = [];
  private toplam = 0;
  private olen = 0;
  private delikler: Delik[] = [];
  private mermiler: KapiMermisi[] = [];
  private aralik = 0;
  private sonNo = 0;

  constructor(public dalga: number, private readonly ortam: KapiOrtami, private readonly ekler: KapiEkleri = { guc: null, kural: null }) {
    this.dalgaKur();
  }

  get goruntu(): KapiGoruntusu {
    return {
      dalga: this.dalga, oran: this.olen / this.toplam, sure: this.sure,
      delikler: this.delikler.map(({ id, x, y, yas, boy, cikan, kapanma }) => ({ id, x, y, yas, boy, cikan, kapanma })),
      mermiler: this.mermiler.map(({ id, tur, x, y, hx, hy }) => ({ id, tur, x, y, hx, hy })),
    };
  }

  private dalgaKur(): void {
    const ana = anaSayisi(this.dalga);
    const kat = this.ekler.kural === 'suru' ? veri.kurallar.suru.sayi : 1;
    const adet = dalgaSayisi(this.dalga) * kat;
    this.kuyruk = (Object.entries(dalgaDusmanlari(this.dalga)) as [YaratikTuru, number][]).flatMap(([tur, n]) => Array.from({ length: n * kat }, () => tur));
    for (let i = this.kuyruk.length - 1; i > 0; i--) {
      const j = Math.floor(this.ortam.rastgele() * (i + 1));
      [this.kuyruk[i], this.kuyruk[j]] = [this.kuyruk[j]!, this.kuyruk[i]!];
    }
    // Ana Kurtçuk dalganın içinde gelir: birincisi başta, ikincisi ortada
    for (let i = 0; i < ana; i++) this.kuyruk.splice(2 + Math.floor((i * adet) / 2), 0, 'anaKurtcuk');
    this.toplam = adet + ana * (1 + ANA.cikan);
    this.olen = 0;
  }

  /** Dalga değiştiyse true döner. */
  ilerle(dt: number, dusmanlar: readonly KapiDusmani[]): boolean {
    this.sure = Math.max(0, this.sure - dt);
    this.delikleriIlerlet(dt, dusmanlar);
    this.mermileriIlerlet(dt);
    this.yerDagit(dusmanlar.filter((d): d is Canli => !!d.yaratik));
    if (this.olen < this.toplam) return false;
    this.gecilen++;
    this.sonGecilen = this.dalga;
    if (this.dalga >= veri.dalgaSayisi) {
      this.bitti = true;
      return false;
    }
    this.dalga++;
    this.dalgaKur();
    this.ortam.olay({ tur: 'kapiDalgasi', dalga: this.dalga });
    return true;
  }

  // #yonetici
  adminGec(): void {
    this.olen = this.toplam;
  }
  // #son

  /** Ana Kurtçuk ölünce gövdesi boyunca küçüklere bölünür. */
  oldu({ yaratik: y }: KapiDusmani): void {
    this.olen++;
    if (y?.tur !== 'anaKurtcuk') return;
    for (let i = 0; i < ANA.cikan; i++) {
      const x = y.x + ((i + 0.5) / ANA.cikan) * veri.govde.kurtcuk.arka * y.boy;
      this.yaratikKoy('kurtcuk', { x: Math.min(860, x), y: Math.max(28, Math.min(158, y.y + (i % 2 ? 26 : -26))) }, 1);
    }
  }

  private yaratikKoy(tur: YaratikTuru, { x, y }: Nokta, giris: number): number {
    const { rastgele } = this.ortam;
    const { can, saldiri } = yaratikGucu(tur, this.dalga);
    const { kural } = this.ekler;
    const [yavas, hizli] = (tur === 'binici' ? B : soyu(tur) === 'ari' ? A : K).hiz as [number, number];
    return this.ortam.ekle({
      tur, x: x + (giris < 1 ? govdesi(tur).on * (tur === 'anaKurtcuk' ? ANA.boy : 1) : 0), y, aci: 0, ters: false, hal: giris < 1 ? 'cikiyor' : 'bekliyor', an: 0, boy: tur === 'anaKurtcuk' ? ANA.boy : tur === 'zirhliAri' ? A.zirhliBoy : 1,
      hiz: yavas + (hizli - yavas) * rastgele(), yer: null, yol: [], durak: null, vurdu: false, atilan: 0, vurus: 0, hizKati: 1,
    }, can * (kural === 'agirCekim' ? veri.kurallar.agirCekim.can : kural === 'suru' && tur !== 'anaKurtcuk' ? veri.kurallar.suru.can : 1), saldiri, giris);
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
    const yer = this.delikYeri(boy, govdesi(this.kuyruk[0]!).enUst);
    if (!yer) return;
    this.delikler.push({ id: ++this.sonNo, ...yer, yas: 0, boy, tur: this.kuyruk.shift()!, cikan: null, kapanma: null });
    this.aralik = D.aralik;
  }
  /** Öteki deliklerden uzak bir yer, bulunamazsa null: sıradaki adımda yeniden denenir. */
  private delikYeri(boy: number, enUst: number): Nokta | null {
    const [[x1, x2], [y1, y2]] = [D.x, D.y] as [[number, number], [number, number]];
    const ust = Math.max(y1, enUst);
    for (let i = 0; i < 12; i++) {
      const yer = boy > 1 ? { x: x2 - 60, y: (y1 + y2) / 2 } : { x: x1 + (x2 - x1) * this.ortam.rastgele(), y: ust + (y2 - ust) * this.ortam.rastgele() };
      if (this.delikler.every((d) => uzak(d, yer) >= D.enAzAra)) return yer;
    }
    return null;
  }

  private mermileriIlerlet(dt: number): void {
    this.mermiler = this.mermiler.filter((t) => {
      const kalan = Math.hypot(t.hx - t.x, t.hy - t.y);
      const adim = t.hiz * dt;
      if (adim < kalan) {
        t.x += ((t.hx - t.x) * adim) / kalan;
        t.y += ((t.hy - t.y) * adim) / kalan;
        return true;
      }
      this.ortam.olay({ tur: 'yaratikVurdu', efekt: t.tur, x: t.hx, y: t.hy, aci: 0, boy: 1 });
      this.ortam.vur(t.hasar, t.kaynak);
      return false;
    });
  }

  /** Boşalan yere en yakındaki hemen gider. Arı ve binici önce atışlarını bitirir. */
  private yerDagit(canlilar: readonly Canli[]): void {
    for (const soy of ['kurtcuk', 'anaKurtcuk', 'ari', 'binici'] as const) {
      const ayni = canlilar.map((d) => d.yaratik).filter((y) => soyu(y.tur) === soy);
      const once = ONCE_ATAR[soy];
      const acik = soy === 'kurtcuk' ? acikYerler(this.dalga) : YERLER[soy].map((_, i) => i);
      for (const yer of acik) {
        if (ayni.some((y) => y.yer === yer)) continue;
        const { dx, dy, ters } = YERLER[soy][yer]!;
        const hedef = { x: gemi.x + dx, y: gemi.y + dy };
        const gidebilir = (y: Yaratik) => y.yer === null && (once > 0 ? y.hal === 'bekliyor' && y.atilan >= once : y.hal !== 'cikiyor');
        const y = ayni.filter(gidebilir).sort((a, b) => uzak(a, hedef) - uzak(b, hedef))[0];
        if (!y) break;
        const yan = dy > 4 || (Math.abs(dy) <= 4 && y.y > gemi.y) ? 1 : -1;
        this.halGec(y, 'gidiyor');
        Object.assign(y, {
          yer, durak: null, vurus: 0, atilan: 0, hizKati: soy === 'ari' ? A.dalis : soy === 'binici' ? B.hucum : 1,
          // Arkaya geçecek olan geminin üstünden ya da altından dolanır
          yol: ters ? [{ x: gemi.x + 60, y: gemi.y + yan * 58 }, { x: gemi.x - 60, y: gemi.y + yan * 56 }, { x: hedef.x - 50, y: hedef.y + yan * 18 }, hedef] : [hedef],
        } satisfies Partial<Yaratik>);
      }
    }
  }

  /** `sure`: yavaşlatılmış düşmanda kısalmış adım. Sersemleyen için çağrılmaz. */
  yurut(d: KapiDusmani, sure: number, dusmanlar: readonly KapiDusmani[]): void {
    const y = d.yaratik;
    if (!y) return;
    const { kural } = this.ekler;
    const saldirida = y.hal === 'atiyor' || y.hal === 'saldiriyor';
    const dt = sure * (kural === 'agirCekim' ? veri.kurallar.agirCekim.hiz : kural === 'zamanKirilmasi' && saldirida ? 1 + veri.kurallar.zamanKirilmasi.hiz : 1);
    y.an += dt;
    switch (y.hal) {
      case 'cikiyor': {
        const { on, arka } = govdesi(y.tur);
        d.giris = Math.min(1, d.giris + (y.hiz * dt) / ((on + arka) * y.boy));
        y.x -= y.hiz * dt;
        if (d.giris >= 1 - TIK_PAYI) {
          d.giris = 1;
          this.halGec(y, 'bekliyor');
        }
        return;
      }
      case 'cekiliyor':
      case 'bekliyor': {
        y.durak ??= this.durakSec(y, dusmanlar);
        if (y.yol.length > 0) {
          if (this.git(y, y.yol[0]!, dt)) y.yol.shift();
          y.an = 0;
        } else if (!this.git(y, y.durak, dt)) y.an = 0;
        else {
          y.hizKati = 1;
          if (y.hal === 'cekiliyor') this.halGec(y, 'bekliyor');
          else if (y.an >= ATIS[soyu(y.tur)].bekleme) this.halGec(y, 'atiyor');
        }
        return;
      }
      case 'atiyor': {
        const { mermi, atis, sure, hiz, cikis } = ATIS[soyu(y.tur)];
        // Arı karnını öne kıvırırken gövdesini de geriye yatırır
        this.cevir(y, mermi === 'igne' && y.an < sure * 0.75 ? A.igne.aci : 0, dt * 1.6);
        if (!y.vurdu && y.an >= atis) {
          y.vurdu = true;
          y.atilan++;
          const [dx, sapma] = gemi.vurus as [number, number];
          const { yakin, uzak: uzaktan } = veri.gucOrani[y.tur];
          this.mermiler.push({ id: ++this.sonNo, tur: mermi, x: y.x + cikis[0], y: y.y + cikis[1], hx: gemi.x + dx * (0.5 + 0.5 * this.ortam.rastgele()), hy: gemi.y + sapma * (2 * this.ortam.rastgele() - 1), hiz, hasar: (d.saldiri * uzaktan) / yakin, kaynak: d.id });
        }
        if (y.an >= sure) this.halGec(y, 'bekliyor');
        return;
      }
      case 'gidiyor': {
        const yer = yerler(y.tur)[y.yer!]!;
        const son = y.yol.length === 1;
        if (yer.ters && y.yol.length <= 2) y.ters = true;
        if (this.git(y, y.yol[0]!, dt, son ? yer.aci : undefined)) y.yol.shift();
        if (y.yol.length === 0) this.halGec(y, 'saldiriyor');
        return;
      }
      case 'saldiriyor': this.saldir(d, y, dt, dusmanlar);
    }
  }

  /** Gemideki yerinde vurur. Kurtçuk ölene kadar kalır, arı ve binici işi bitince çekilir. */
  private saldir(d: KapiDusmani, y: Yaratik, dt: number, dusmanlar: readonly KapiDusmani[]): void {
    const { dx, dy, aci } = yerler(y.tur)[y.yer!]!;
    this.cevir(y, aci, dt);
    const soy = soyu(y.tur);
    const adim = soy === 'binici' ? BINICI_VURUSLARI[y.vurus]! : soy === 'ari' ? { vurus: A.sokma.vurus, sure: A.sokma.tekrar } : { vurus: K.isirma.vurus / K.isirma.hiz, sure: K.isirma.tekrar };
    if (!y.vurdu && y.an >= adim.vurus) {
      y.vurdu = true;
      const [efekt, kx, ky] = soy === 'ari' ? (['sokma', 0.7, 0.3] as const) : soy === 'binici' ? (['biniciVurusu', 0.62, 0.4] as const) : (['isirik', 0.85, 0.85] as const);
      this.ortam.olay({ tur: 'yaratikVurdu', efekt, x: gemi.x + dx * kx, y: gemi.y + dy * ky, aci: soy === 'ari' ? 0 : aci, boy: y.boy });
      this.ortam.vur(d.saldiri, d.id);
    }
    if (y.an < adim.sure) return;
    y.an -= adim.sure;
    y.vurdu = false;
    y.vurus++;
    if (soy === 'kurtcuk' || soy === 'anaKurtcuk' || y.vurus < (soy === 'ari' ? A.sokma.kacKez : BINICI_VURUSLARI.length)) return;
    const arkadan = y.ters;
    this.halGec(y, 'cekiliyor');
    Object.assign(y, { yer: null, ters: false, vurus: 0, durak: null } satisfies Partial<Yaratik>);
    y.durak = this.durakSec(y, dusmanlar);
    y.yol = arkadan ? [{ x: gemi.x + 40, y: gemi.y - 64 }] : [];
    if (soy === 'binici') y.hizKati = Math.max(0.5, uzak(y, y.durak) / B.geriCekilme / y.hiz);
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
    const adim = y.hiz * y.hizKati * dt;
    if (kalan <= adim) {
      Object.assign(y, { x: hedef.x, y: hedef.y });
      this.cevir(y, aci ?? 0, dt);
      return true;
    }
    const [vx, vy] = [(hedef.x - y.x) / kalan, (hedef.y - y.y) / kalan];
    y.x += vx * adim;
    y.y += vy * adim;
    const egim = soyu(y.tur) === 'kurtcuk' || soyu(y.tur) === 'anaKurtcuk' ? 1 : 0.45; // Uçanlar daha az eğilir
    const yon = vx > 0 && !y.ters ? 0 : ((y.ters ? -1 : 1) * Math.atan2(vy, Math.max(0.6, Math.abs(vx))) * 180 * egim) / Math.PI;
    this.cevir(y, aci !== undefined && kalan < 45 ? aci : yon, dt);
    return false;
  }
  /** Bekleyenlerden en uzak kalan nokta: üst üste binmezler. */
  private durakSec(y: Yaratik, dusmanlar: readonly KapiDusmani[]): Nokta {
    const [[x1, x2], [y1, y2]] = [veri.bekleme.x, veri.bekleme.y] as [[number, number], [number, number]];
    const ust = Math.max(y1, govdesi(y.tur).enUst);
    const dolu = dusmanlar.flatMap((e) => (e.yaratik?.durak && e.yaratik !== y ? [e.yaratik.durak] : []));
    let secilen = { x: x2, y: ust };
    let enUzak = -1;
    for (let i = 0; i < 24; i++) {
      const p = { x: x1 + (x2 - x1) * this.ortam.rastgele(), y: ust + (y2 - ust) * this.ortam.rastgele() };
      // Gövdeler yatay uzandığı için dikey yakınlık daha çok sayılır
      const ara = Math.min(Infinity, ...dolu.map((q) => Math.hypot((p.x - q.x) * 0.55, p.y - q.y)));
      if (ara <= enUzak) continue;
      [secilen, enUzak] = [p, ara];
      if (ara >= veri.bekleme.enAzAra) break;
    }
    return secilen;
  }
}
