import veri from '../veri/galaksi2.json';

/** 1. galaksinin bölüm sayısından sonra gelir, numaralar oradan sürer. */
export interface GalaksiVerisi {
  acik: boolean;
  asamalar: readonly string[];
  asamaBolumu: number;
  gezegenler: readonly { ad: string; acik: boolean }[];
}

/** 2. galaksideki yer. Kayıtta hep bu biçimde durur: numaralar yeni gezegen eklenince kayar, bu kaymaz. */
export interface Yer {
  gezegen: string;
  asama: string;
  /** 1'den başlar. Son aşamada 11, gezegen savaşıdır. */
  bolum: number;
}
/** Gezegen ve aşama başına geçilen bölüm. Anahtarı olan aşama açılmıştır ve bir daha kapanmaz. */
export type Gecilenler = Record<string, Record<string, number>>;

interface Blok {
  gezegen: string;
  asama: string;
  /** Listedeki sıraları, 0'dan. */
  g: number;
  a: number;
  bas: number;
  adet: number;
}

/** Açık gezegenlerin aşamalarını dizer: önce hepsinin yüzeyi, sonra tünelleri, sonra çekirdekleri. */
export function galaksiKur(v: GalaksiVerisi, ilk: number) {
  const bloklar: Blok[] = [];
  let son = ilk;
  v.asamalar.forEach((asama, a) => v.gezegenler.forEach(({ ad, acik }, g) => {
    if (!v.acik || !acik) return;
    const adet = v.asamaBolumu + (a === v.asamalar.length - 1 ? 1 : 0); // Son aşamanın ardında gezegen savaşı durur
    bloklar.push({ gezegen: ad, asama, g, a, bas: son, adet });
    son += adet;
  }));
  const blok = (n: number) => bloklar.find((b) => n >= b.bas && n < b.bas + b.adet)!;
  const blokBul = (y: Pick<Yer, 'gezegen' | 'asama'>) => bloklar.find((b) => b.gezegen === y.gezegen && b.asama === y.asama);
  const gecilen = (k: Gecilenler, b: Pick<Yer, 'gezegen' | 'asama'>) => k[b.gezegen]?.[b.asama];
  const bitti = (k: Gecilenler, b: Blok) => (gecilen(k, b) ?? 0) >= b.adet;
  const yaz = (k: Gecilenler, b: Blok, deger: number) => { (k[b.gezegen] ??= {})[b.asama] = deger; };

  /** Sırada bitmemiş ilk aşamayı açar. Yeni gezegen eklenen kayıtta onun yüzeyi böyle açılır. */
  const ac = (k: Gecilenler) => {
    const siradaki = bloklar.find((b) => !bitti(k, b));
    if (siradaki && gecilen(k, siradaki) === undefined) yaz(k, siradaki, 0);
  };
  const acikMi = (k: Gecilenler, n: number) => {
    const b = blok(n);
    const x = b && gecilen(k, b);
    return x !== undefined && n - b.bas <= x;
  };

  return {
    /** Son bölümün bir sonrası. Galaksi kapalıyken `ilk`e eşittir. */
    son,
    bloklar: bloklar as readonly Blok[],
    /** `n` bu galakside bir yer mi? */
    var: (n: number) => n >= ilk && n < son,
    blok,
    yer: (n: number): Yer => { const b = blok(n); return { gezegen: b.gezegen, asama: b.asama, bolum: n - b.bas + 1 }; },
    /** Yerin bugünkü numarası. Gezegen artık yoksa ya da bölüm bozuksa null. */
    no: (y: Yer | null | undefined): number | null => {
      const b = y && blokBul(y);
      return b && Number.isInteger(y.bolum) && y.bolum >= 1 && y.bolum <= b.adet ? b.bas + y.bolum - 1 : null;
    },
    ac,
    acikMi,
    /** Haritadaki aşama satırları: bütün açık gezegenlerin toplamı. Gezegen savaşı bölüm sayılmaz. */
    asamaDurumlari: (k: Gecilenler) => v.asamalar.map((asama, i) => {
      const bunlar = bloklar.filter((b) => b.a === i);
      const gecti = bunlar.reduce((x, b) => x + Math.min(gecilen(k, b) ?? 0, v.asamaBolumu), 0);
      const toplam = bunlar.length * v.asamaBolumu;
      return { asama, acik: bunlar.some((b) => gecilen(k, b) !== undefined), gecilen: gecti, toplam, bitti: toplam > 0 && gecti === toplam };
    }),
    /** Gezegenin haritadaki hâli: son aşaması açılınca çatlar, savaşı kazanılınca enkaz olur. */
    gezegenHali: (k: Gecilenler, ad: string): 'saglam' | 'catlak' | 'enkaz' => {
      const x = k[ad]?.[v.asamalar.at(-1)!];
      return x === undefined ? 'saglam' : x > v.asamaBolumu ? 'enkaz' : 'catlak';
    },
    /** Bölüm kazanıldı. */
    gec: (k: Gecilenler, n: number) => {
      const b = blok(n);
      yaz(k, b, Math.max(gecilen(k, b) ?? 0, n - b.bas + 1));
      ac(k);
    },
    /** Kazanınca gidilecek bölüm. Aşama bitince sırada bitmemiş olana geçer, bitirilenleri yeniden dolaşmaz. */
    sonraki: (k: Gecilenler, n: number): number => {
      const b = blok(n);
      if (n + 1 < b.bas + b.adet) return n + 1;
      const siradaki = bloklar.find((x) => !bitti(k, x));
      return siradaki ? siradaki.bas + (gecilen(k, siradaki) ?? 0) : Math.min(n + 1, son - 1);
    },
    /** Yenilince geri gidilir, aşamanın başından öteye düşülmez. */
    yenilgi: (n: number, geri: number) => {
      const b = blok(n);
      return Math.max(b.bas, n - Math.max(geri, n - b.bas === v.asamaBolumu ? 2 : 0)); // Gezegen savaşından 9. bölüme
    },
    /** Açık olan en ileri bölüm, hiçbiri açık değilse null. */
    enIleri: (k: Gecilenler): number | null => {
      for (let n = son - 1; n >= ilk; n--) if (acikMi(k, n)) return n;
      return null;
    },
  };
}

/** Sıralama puanı: 1. galaksinin üstündedir ve yeni gezegen eklenince eski puanların anlamı değişmez. */
const PUAN = { ilk: 200, asama: 100, gezegen: 20 };
export const yerPuani = (y: Yer): number =>
  PUAN.ilk + veri.asamalar.indexOf(y.asama) * PUAN.asama + veri.gezegenler.findIndex((g) => g.ad === y.gezegen) * PUAN.gezegen + y.bolum;
/** Puandan yer. 1. galaksinin puanı ya da tanınmayan puan için null. */
export function puanYeri(puan: number): Yer | null {
  if (!Number.isInteger(puan) || puan <= PUAN.ilk) return null;
  const x = puan - PUAN.ilk - 1;
  const a = Math.floor(x / PUAN.asama);
  const asama = veri.asamalar[a];
  const gezegen = veri.gezegenler[Math.floor((x % PUAN.asama) / PUAN.gezegen)]?.ad;
  const bolum = (x % PUAN.gezegen) + 1;
  return asama && gezegen && bolum <= veri.asamaBolumu + (a === veri.asamalar.length - 1 ? 1 : 0) ? { gezegen, asama, bolum } : null;
}

export function gecilenleriCoz(ham: unknown): Gecilenler {
  const cikti: Gecilenler = {};
  if (typeof ham !== 'object' || ham === null) return cikti;
  // Bugün kapalı olan gezegenin ilerlemesi de saklanır
  for (const { ad } of veri.gezegenler) for (const [a, asama] of veri.asamalar.entries()) {
    const x = ((ham as Record<string, unknown>)[ad] as Record<string, unknown> | undefined)?.[asama];
    if (Number.isInteger(x) && (x as number) >= 0) (cikti[ad] ??= {})[asama] = Math.min(x as number, veri.asamaBolumu + (a === veri.asamalar.length - 1 ? 1 : 0));
  }
  return cikti;
}
