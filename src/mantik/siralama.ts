import veri from '../veri/siralama.json';
import { BOLUM_SAYISI, bolumPuani, enIleriBolum, puanGecerli } from './bolum';
import ekonomi from '../veri/ekonomi.json';
import { haftaBul, type Istatistik, type SinifRekoru, type ToplamAdi } from './istatistik';
import type { OyunDurumu, Sinif } from './kayit';

export const TABLOLAR = ['seviye', 'bolum', 'hasar', 'sure', 'rutbe', 'guc', 'boss', 'dusman', 'altin', 'efsanevi', 'hizli_boss', 'sandik'] as const;
export type Tablo = (typeof TABLOLAR)[number];
const HAFTALIK: ReadonlySet<Tablo> = new Set<ToplamAdi & Tablo>(['hasar', 'sure', 'boss', 'dusman', 'altin', 'efsanevi', 'sandik']);
const SINIFLI: ReadonlySet<Tablo> = new Set<Tablo>(['seviye', 'bolum', 'hasar', 'guc', 'hizli_boss']);
/** Kuyrukta toplamlardan önce gidenler. */
const REKOR: ReadonlySet<Tablo> = new Set<Tablo>(['seviye', 'bolum', 'hasar', 'rutbe', 'guc', 'hizli_boss']);

export const haftalikMi = (t: Tablo) => HAFTALIK.has(t);
export const sinifliMi = (t: Tablo) => SINIFLI.has(t);
/** Küçük puan mı üstte? */
export const artanMi = (t: Tablo) => t === 'hizli_boss';

export interface SiralamaIstegi {
  tablo: Tablo;
  hafta: boolean;
  arkadaslar: boolean;
  sinif: Sinif | null;
}
/** Pencereden gelen istek, açık olmayan süzgeçler düşürülerek. Tanınmazsa null. */
export function istekCoz(ham: unknown): SiralamaIstegi | null {
  const h = (ham ?? {}) as Partial<SiralamaIstegi>;
  if (!TABLOLAR.includes(h.tablo as Tablo)) return null;
  const tablo = h.tablo!;
  const hafta = h.hafta === true && haftalikMi(tablo);
  const sinif = !hafta && sinifliMi(tablo) && veri.siniflar.includes(h.sinif as string) ? h.sinif! : null;
  return { tablo, hafta, arkadaslar: h.arkadaslar === true, sinif };
}

/** Steam'deki listenin adı: `hasar`, `hasar_avci`, `hasar_h20261228`. */
export function listeAdi(tablo: Tablo, { hafta = null, sinif = null }: { hafta?: number | null; sinif?: string | null } = {}): string {
  if (hafta !== null) return `${tablo}_h${new Date(hafta).toISOString().slice(0, 10).replaceAll('-', '')}`;
  return sinif ? `${tablo}_${sinif}` : tablo;
}

export const INT32 = 2_147_483_647;
export const int32 = (x: number) => Math.max(0, Math.min(INT32, Math.floor(Number.isFinite(x) ? x : 0)));

export interface EkVeri {
  sinif: Sinif;
  seviye: number;
  /** Terfi sayısı. */
  rutbe: number;
  gemi: Sinif;
  /** Ekranda yazan gerçek değer. */
  deger: number;
}
const EK_BICIMI = 1;
const PARCA = 1_000_000_000;
export function ekYaz(e: EkVeri): number[] {
  const deger = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.round(e.deger)));
  return [EK_BICIMI, veri.siniflar.indexOf(e.sinif), int32(e.seviye), int32(e.rutbe), veri.siniflar.indexOf(e.gemi), Math.floor(deger / PARCA), deger % PARCA];
}
/** Başkasının ek verisi bozuk olabilir, o zaman null. */
export function ekOku(d: readonly number[]): EkVeri | null {
  const [bicim, sinif, seviye, rutbe, gemi, ust, alt] = d;
  const s = veri.siniflar[sinif!] as Sinif | undefined;
  const g = veri.siniflar[gemi!] as Sinif | undefined;
  if (bicim !== EK_BICIMI || !s || !g || ![seviye, rutbe, ust, alt].every((x) => Number.isInteger(x) && x! >= 0)) return null;
  return { sinif: s, seviye: Math.min(seviye!, ekonomi.enYuksekSeviye), rutbe: rutbe!, gemi: g, deger: ust! * PARCA + alt! };
}

export interface Skor {
  /** Steam'deki listenin adı. */
  liste: string;
  tablo: Tablo;
  puan: number;
  ek: number[];
}

/** Oyuncunun o anki bütün skorları. Yenilmemiş boss gibi boş olanlar yoktur. */
export function skorlar(d: Pick<OyunDurumu, 'istatistik' | 'sinif' | 'reset' | 'enYuksek' | 'yenilenBosslar' | 'galaksi2'>): Skor[] {
  const i = d.istatistik;
  const siniflar = Object.entries(i.sinif) as [Sinif, SinifRekoru][];
  const toplamSeviye = siniflar.reduce((t, [, r]) => t + r.seviye, 0);
  const seviyesi = (s: Sinif) => i.sinif[s]?.seviye ?? 1;
  const skor = (tablo: Tablo, puan: number, deger: number, sinif: Sinif, secim?: Parameters<typeof listeAdi>[1]): Skor => ({
    liste: listeAdi(tablo, secim), tablo, puan: int32(puan), ek: ekYaz({ sinif, gemi: sinif, seviye: seviyesi(sinif), rutbe: d.reset, deger }),
  });
  const cikti: Skor[] = [];
  const rekorlar: [Tablo, (r: SinifRekoru) => number | null, (x: number) => number][] = [
    ['seviye', (r) => r.seviye, (x) => x * 1000 + toplamSeviye],
    ['bolum', (r) => r.bolum, (x) => x * 1000 + Math.min(d.reset, 999)],
    ['hasar', (r) => r.hasar || null, (x) => x],
    ['guc', (r) => r.guc || null, (x) => x],
    ['hizli_boss', (r) => r.hizliBoss, (x) => x],
  ];
  for (const [tablo, oku, puan] of rekorlar) {
    let enIyi: [Sinif, number] | null = null;
    for (const [s, r] of siniflar) {
      const x = oku(r);
      if (x === null) continue;
      cikti.push(skor(tablo, puan(x), x, s, { sinif: s }));
      if (!enIyi || (artanMi(tablo) ? x < enIyi[1] : x > enIyi[1])) enIyi = [s, x];
    }
    if (enIyi) cikti.push(skor(tablo, puan(enIyi[1]), enIyi[1], enIyi[0]));
  }
  cikti.push(skor('rutbe', d.reset * 1000 + bolumPuani(enIleriBolum(d)), d.reset, d.sinif));
  for (const ad of ['hasar', 'sure', 'boss', 'dusman', 'altin', 'efsanevi', 'sandik'] satisfies ToplamAdi[]) {
    const bol = ad === 'altin' ? veri.altinBoleni : 1;
    if (ad !== 'hasar' && i.tum[ad] >= 1) cikti.push(skor(ad, i.tum[ad] / bol, i.tum[ad], d.sinif));
    if (i.hafta[ad] >= 1) cikti.push(skor(ad, i.hafta[ad] / bol, i.hafta[ad], d.sinif, { hafta: i.hafta.no }));
  }
  return cikti;
}

/** Gerçek olamayacak kayıt. Boş dizi ise skorlar gönderilebilir. */
export function supheler(i: Istatistik, simdi: number): string[] {
  const s: string[] = [];
  if (i.testli) s.push('test düğmesi kullanılmış');
  for (const [ad, r] of Object.entries(i.sinif)) {
    if (!r) continue;
    if (!Number.isInteger(r.seviye) || r.seviye < 1 || r.seviye > ekonomi.enYuksekSeviye) s.push(`${ad}: seviye`);
    if (!puanGecerli(r.bolum)) s.push(`${ad}: bölüm`);
    if (r.hasar > r.guc * veri.hasarSiniri) s.push(`${ad}: hasar`);
    if (r.hizliBoss !== null && (r.hizliBoss < 100 || r.bolum < BOLUM_SAYISI)) s.push(`${ad}: hızlı boss`);
  }
  const enCokHasar = Math.max(0, ...Object.values(i.sinif).map((r) => r!.hasar));
  if (i.tum.hasar > enCokHasar || i.hafta.hasar > i.tum.hasar) s.push('hasar toplamı');
  const gecen = (bas: number) => (simdi - bas) / 1000 + veri.surePayi;
  if (i.tum.sure > gecen(i.baslangic) || i.hafta.sure > gecen(Math.max(i.baslangic, i.hafta.no))) s.push('süre');
  if (i.hafta.no > haftaBul(simdi)) s.push('hafta');
  return s;
}

/** Listedeki bir oyuncu. */
export interface Satir {
  id: string;
  ad: string;
  /** Steam resmi, veri adresi. Henüz inmediyse null. */
  resim: string | null;
  sira: number;
  puan: number;
  ek: EkVeri | null;
  /** Arkadaş denemesindeki admin hesabı, adının yanında yazar. */
  yonetici?: boolean;
  /** Dünya Bossu: bu haftanın ilk üçünün unvanı (1-3) ve kalıcı titan rozeti. */
  unvan?: number;
  rozet?: boolean;
  /** Korsan Avcısı unvanı. */
  korsan?: boolean;
  /** Filosunun etiketi. */
  etiket?: string;
  /** Filosunun adının ve kendi adının stili. */
  stil?: string;
  adStil?: string;
}
export interface HamListe {
  satirlar: Satir[];
  /** Oyuncunun kendisi, ilk 100'de olmasa da. Listede yoksa null. */
  ben: Satir | null;
}
/** Oyunun sıralamaları okuduğu yer. Örnek ya da Steam, oyunun kalanı farkı bilmez. */
export interface SiralamaKaynagi {
  /** Bağlantı yoksa liste istenmez. */
  hazir(): boolean;
  benimId(): string;
  listele(liste: string, artan: boolean, arkadaslar: boolean): Promise<HamListe>;
}
/**
 * Skorun yazıldığı yer. Bugün oyuncunun Steam istemcisi yazar. Hile artarsa listeler Steam'de "Trusted" yapılır
 * ve yerine kendi sunucumuza gönderen bir yazıcı konur, oyunun kalanı değişmez.
 */
export interface SkorYazici {
  hazir(): boolean;
  /** Steam kendi en iyisini korur (KeepBest). Gönderilemezse false. */
  yaz(skor: Skor, artan: boolean): Promise<boolean>;
}

/** Diskte duran kısım: oyun kapansa da gönderilmemiş skor kaybolmaz. */
export interface KuyrukKaydi {
  /** Listeye en son gönderilen puan ve zamanı. */
  gonderilen: Record<string, { puan: number; an: number }>;
  bekleyen: Record<string, Skor>;
  /** Son gönderimlerin zamanları (ms). */
  zamanlar: number[];
  sonTur: number;
}
export const bosKuyruk = (): KuyrukKaydi => ({ gonderilen: {}, bekleyen: {}, zamanlar: [], sonTur: 0 });

export function kuyrukCoz(ham: unknown): KuyrukKaydi {
  const h = (ham ?? {}) as Partial<KuyrukKaydi>;
  const sayi = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const gecerli = (s: Skor) => TABLOLAR.includes(s?.tablo) && typeof s.liste === 'string' && sayi(s.puan) && Array.isArray(s.ek) && s.ek.every(sayi);
  return {
    gonderilen: Object.fromEntries(Object.entries(h.gonderilen ?? {}).filter(([, g]) => sayi(g?.puan) && sayi(g.an))),
    bekleyen: Object.fromEntries(Object.entries(h.bekleyen ?? {}).filter(([, s]) => gecerli(s))),
    zamanlar: (Array.isArray(h.zamanlar) ? h.zamanlar : []).filter(sayi),
    sonTur: sayi(h.sonTur) ? h.sonTur : 0,
  };
}

export type GonderimSiniri = Pick<typeof veri, 'gonderAraligi' | 'turdaEnCok' | 'pencere' | 'pencerede'>;

/** Skor kuyruğu: yalnızca değişeni, önce rekorları, Steam'in sınırlarını aşmadan gönderir. */
export class SkorKuyrugu {
  calisiyor = false;

  constructor(private readonly yazici: SkorYazici, readonly kayit: KuyrukKaydi, private readonly saat: () => number, private readonly degisti: () => void = () => {},
    private readonly sinir: GonderimSiniri = veri) {}

  ekle(yeniler: readonly Skor[]): void {
    const { bekleyen, gonderilen } = this.kayit;
    for (const s of yeniler) {
      const eski = bekleyen[s.liste]?.puan ?? gonderilen[s.liste]?.puan;
      if (eski === undefined || (artanMi(s.tablo) ? s.puan < eski : s.puan > eski)) bekleyen[s.liste] = s;
    }
  }

  private sirala(): Skor[] {
    const { bekleyen, gonderilen } = this.kayit;
    const an = (s: Skor) => gonderilen[s.liste]?.an ?? 0;
    return Object.values(bekleyen).sort((a, b) => Number(REKOR.has(b.tablo)) - Number(REKOR.has(a.tablo)) || an(a) - an(b));
  }

  /** Sık çağrılabilir, zamanı gelmediyse bir şey yapmaz. Gönderilen skor sayısını döner. */
  async isle(): Promise<number> {
    const { kayit, saat, sinir } = this;
    const simdi = saat();
    if (this.calisiyor || !this.yazici.hazir()) return 0;
    // Saat geri alındıysa beklemeler baştan başlar, kuyruk sonsuza dek durmaz.
    if (kayit.sonTur > simdi) kayit.sonTur = simdi;
    if (simdi - kayit.sonTur < sinir.gonderAraligi * 1000 || Object.keys(kayit.bekleyen).length === 0) return 0;
    this.calisiyor = true;
    let giden = 0;
    try {
      kayit.sonTur = simdi;
      for (const s of this.sirala().slice(0, sinir.turdaEnCok)) {
        kayit.zamanlar = kayit.zamanlar.filter((z) => z <= saat() && saat() - z < sinir.pencere * 1000);
        if (kayit.zamanlar.length >= sinir.pencerede) break;
        kayit.zamanlar.push(saat()); // Başarısız istek de Steam'in sınırına sayılır
        if (!(await this.yazici.yaz(s, artanMi(s.tablo)).catch(() => false))) break; // Bağlantı gitti, sonraki turda yeniden
        kayit.gonderilen[s.liste] = { puan: s.puan, an: saat() };
        if (kayit.bekleyen[s.liste] === s) delete kayit.bekleyen[s.liste]; // Gönderirken daha iyisi gelmediyse
        giden++;
      }
    } finally {
      this.calisiyor = false;
      this.degisti();
    }
    return giden;
  }
}

/** Arkadaş denemesinde ad seçmenin sonucu. */
export type IsimSonucu = 'tamam' | 'alinmis' | 'gecersiz' | 'baglantiYok';

export interface SiralamaCevabi {
  durum: 'tamam' | 'baglantiYok';
  satirlar: Satir[];
  ben: Satir | null;
  benimId: string;
  /** Son bakıştan beri kaç sıra yükseldi, düştüyse eksi. */
  degisim: number;
  /** Yalnızca arkadaş denemesinde: oyuncunun seçtiği ad, seçmediyse boş. Steam'de yoktur. */
  isim?: string;
}
const BAGLANTI_YOK: SiralamaCevabi = { durum: 'baglantiYok', satirlar: [], ben: null, benimId: '', degisim: 0 };

/** Pencerenin istediği listeyi getirir, 60 saniye saklar. */
export class Siralama {
  private readonly saklanan = new Map<string, { an: number; cevap: Promise<SiralamaCevabi> }>();

  /** `siralar`: listelerde en son görülen sıra. */
  constructor(private readonly kaynak: () => SiralamaKaynagi | null, private readonly saat: () => number, private readonly siralar: Record<string, number> = {}) {}

  /** Oyuncunun adı değişince listeler yeniden istenir. */
  temizle(): void {
    this.saklanan.clear();
  }

  getir(istek: SiralamaIstegi): Promise<SiralamaCevabi> {
    const kaynak = this.kaynak();
    if (!kaynak?.hazir()) return Promise.resolve(BAGLANTI_YOK);
    const liste = listeAdi(istek.tablo, { hafta: istek.hafta ? haftaBul(this.saat()) : null, sinif: istek.sinif });
    const anahtar = `${liste}|${istek.arkadaslar}`;
    const eski = this.saklanan.get(anahtar);
    const simdi = this.saat();
    if (eski && simdi >= eski.an && simdi - eski.an < veri.onbellek * 1000) return eski.cevap;
    const cevap = kaynak.listele(liste, artanMi(istek.tablo), istek.arkadaslar).then(({ satirlar, ben }): SiralamaCevabi => {
      const once = this.siralar[anahtar];
      if (ben) this.siralar[anahtar] = ben.sira;
      return { durum: 'tamam', satirlar: satirlar.slice(0, veri.gorunen), ben, benimId: kaynak.benimId(), degisim: ben && once ? once - ben.sira : 0 };
    }).catch((hata: unknown) => {
      console.error('Sıralama alınamadı:', hata);
      this.saklanan.delete(anahtar);
      return BAGLANTI_YOK;
    });
    this.saklanan.set(anahtar, { an: simdi, cevap });
    return cevap;
  }
}
