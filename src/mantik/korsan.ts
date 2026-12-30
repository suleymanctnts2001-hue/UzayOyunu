import veri from '../veri/korsan.json';
import type { Sinif } from './kayit';
import type { Rastgele } from './rastgele';
import { bolumSeviyesi, SEVIYELER } from './esyaSeviyesi';
import { agirlikliSec, esyaYap, YUVALAR, type Esya, type SinifSilahi, type Yuva } from './esya';

export type KorsanGemisi = keyof typeof veri.gemiler;
export const KORSAN_GEMILERI = Object.keys(veri.gemiler) as KorsanGemisi[];
/** Avın hâli: gemi beklenir, gözler parlar, gemi limandan çıkar, vurulur, patlar ya da kaçar. */
export type AvAsamasi = 'bekle' | 'uyari' | 'cikis' | 'savas' | 'patlama' | 'kacis';

/** Çizimin avdan bildiği her şey. Sıradaki geminin süresi burada YOKTUR: oyuncu bilemez. */
export interface AvGoruntusu {
  asama: AvAsamasi;
  /** Aşamanın başından beri geçen saniye, beklerken 0. */
  an: number;
  gemi: KorsanGemisi | null;
  /** Kaçışın dolan payı, gemi yerini alınca 0'dan başlar. */
  kacis: number;
  /** Korsan DLC'si olana gemi yaklaşıyor uyarısı. */
  yaklasiyor: boolean;
  para: number;
}
export type AvOlayi =
  | { tur: 'korsanUyari' }
  | { tur: 'korsanCikti'; gemi: KorsanGemisi }
  | { tur: 'korsanKacti'; gemi: KorsanGemisi }
  | { tur: 'korsanPatladi'; gemi: KorsanGemisi; para: number };

/** Üçgen dağılım: çoğunlukla `enOlasi` çevresinde, `enAz` ile `enCok` arasında. Dakika. */
export function gelisDakikasi(rastgele: Rastgele): number {
  const { enAz, enCok, enOlasi } = veri.gelis;
  const r = rastgele();
  const [sol, tum] = [enOlasi - enAz, enCok - enAz];
  return r < sol / tum ? enAz + Math.sqrt(r * tum * sol) : enCok - Math.sqrt((1 - r) * tum * (enCok - enOlasi));
}

export function gemiSec(rastgele: Rastgele): KorsanGemisi {
  let r = rastgele() * KORSAN_GEMILERI.reduce((t, g) => t + veri.gemiler[g].sans, 0);
  return KORSAN_GEMILERI.find((g) => (r -= veri.gemiler[g].sans) < 0) ?? KORSAN_GEMILERI[0]!;
}

/** Gemiyle karşılaşan oyuncu. */
export interface AvOyuncusu {
  sinif: Sinif;
  seviye: number;
}
/**
 * O seviyedeki ortalama ekipmanlı oyuncunun bu gemiye saniyelik hasarı, `arac/avDenge` ile ölçüldü. Ara seviyeler oranla bulunur.
 * Sınıfların hasarı ve yeteneklerinin süresi farklı olduğundan her sınıfın ortalaması ayrıdır.
 */
export function ortalamaHasar(gemi: KorsanGemisi, { sinif, seviye }: AvOyuncusu): number {
  const S = veri.hasar.seviye;
  const sn: number[] = veri.hasar.sn[sinif][gemi];
  const i = Math.max(1, Math.min(S.length - 1, S.findIndex((s) => s >= seviye) < 0 ? S.length - 1 : S.findIndex((s) => s >= seviye)));
  const p = Math.max(0, (seviye - S[i - 1]!) / (S[i]! - S[i - 1]!));
  return sn[i - 1]! * (sn[i]! / sn[i - 1]!) ** p;
}
/** Geminin canı oyuncunun kendi hasarına değil, sınıfının ve seviyesinin ortalamasına göredir: iyi ekipman daha çok gemi patlatır. */
export const gemiCani = (gemi: KorsanGemisi, oyuncu: AvOyuncusu, zar: number) => {
  const { kacis, katsayi } = veri.gemiler[gemi];
  const [az, cok] = veri.canSapmasi as [number, number];
  return ortalamaHasar(gemi, oyuncu) * kacis * katsayi * (az + (cok - az) * zar);
};

interface AvBaglari {
  rastgele: Rastgele;
  oyuncu: () => AvOyuncusu;
  /** Limandan çıkan gemiyi sahneye koyar, kimliğini döner. */
  ekle: (can: number) => number;
  /** Gemi yerini aldı, vurulabilir. */
  hazir: (kimlik: number) => void;
  kaldir: (kimlik: number) => void;
  yasiyor: (kimlik: number) => boolean;
  olay: (o: AvOlayi) => void;
  // #gelistirici
  zayiflat?: (kimlik: number) => void;
  // #son
}

/** Korsan avının akışı. Süre çalışan oyunla ilerler, bilgisayarın saatine bakmaz. */
export class KorsanAvi {
  asama: AvAsamasi = 'bekle';
  gemi: KorsanGemisi | null = null;
  private an = 0;
  private kalan: number;
  private kimlik = -1;
  // #gelistirici
  private kolay = false;
  // #son

  constructor(private readonly b: AvBaglari) {
    this.kalan = gelisDakikasi(b.rastgele) * 60;
  }

  private gec(asama: AvAsamasi): void {
    this.asama = asama;
    this.an = 0;
  }

  ilerle(dt: number): void {
    const { b } = this;
    this.an += dt;
    switch (this.asama) {
      case 'bekle':
        if ((this.kalan -= dt) > veri.sure.uyari) return;
        this.gemi = gemiSec(b.rastgele);
        this.gec('uyari');
        return b.olay({ tur: 'korsanUyari' });
      case 'uyari':
        if (this.an < veri.sure.uyari) return;
        this.kimlik = b.ekle(gemiCani(this.gemi!, b.oyuncu(), b.rastgele()));
        // #gelistirici
        if (this.kolay) b.zayiflat?.(this.kimlik);
        // #son
        this.gec('cikis');
        return b.olay({ tur: 'korsanCikti', gemi: this.gemi! });
      case 'cikis':
        if (this.an < veri.sure.cikis) return;
        b.hazir(this.kimlik);
        return this.gec('savas');
      case 'savas':
        if (!b.yasiyor(this.kimlik)) {
          this.gec('patlama');
          return b.olay({ tur: 'korsanPatladi', gemi: this.gemi!, para: veri.gemiler[this.gemi!].para });
        }
        if (this.an < veri.gemiler[this.gemi!].kacis) return;
        b.kaldir(this.kimlik);
        this.gec('kacis');
        return b.olay({ tur: 'korsanKacti', gemi: this.gemi! });
      default:
        if (this.an < veri.sure[this.asama]) return;
        this.gemi = null;
        this.kalan = gelisDakikasi(b.rastgele) * 60;
        this.gec('bekle');
    }
  }

  // #gelistirici
  /** Deneme: sıradaki gemi hemen gelir. `kolay` olan bir iki atışta patlar. */
  hemen(gemi?: KorsanGemisi, kolay = false): void {
    if (this.asama !== 'bekle') return;
    this.kolay = kolay;
    this.kalan = 0;
    if (!gemi) return;
    this.gemi = gemi;
    this.gec('uyari');
    this.b.olay({ tur: 'korsanUyari' });
  }
  // #son

  goruntu(para: number, dlc: boolean): AvGoruntusu {
    const { asama, gemi } = this;
    const kacis = asama === 'savas' ? Math.min(1, this.an / veri.gemiler[gemi!].kacis) : asama === 'kacis' ? 1 : 0;
    return { asama, an: asama === 'bekle' ? 0 : this.an, gemi, kacis, yaklasiyor: dlc && asama === 'bekle' && this.kalan <= veri.dlcUyariDk * 60, para };
  }
}

export type HaftalikUrun = keyof typeof veri.magaza.haftalik;
export type KaliciUrun = keyof typeof veri.magaza.kalici;
export const HAFTALIK_URUNLER = Object.keys(veri.magaza.haftalik) as HaftalikUrun[];
export const KALICI_URUNLER = Object.keys(veri.magaza.kalici) as KaliciUrun[];

/** Terfide silinmez. Kalıcı ürünler güç vermez. */
export interface KorsanKaydi {
  para: number;
  /** Bugüne kadar kazanılan. */
  toplam: number;
  avlar: Record<KorsanGemisi, number>;
  kacan: number;
  /** Avda geçen saniye. */
  sure: number;
  /** Amiral Gemisi'nden çıkıp çantada yer bekleyen Korsan Sandıkları. */
  sandik: number;
  /** Son alışverişin haftası, sunucu saatiyle. Hafta ilerleyince stok dolar. */
  hafta: number;
  alinan: Record<HaftalikUrun, number>;
  kalici: KaliciUrun[];
  /** Yağma Kartı'nın normal savaşta kalan saniyesi. */
  yagma: number;
}
const sifirla = <T extends string>(adlar: readonly T[]) => Object.fromEntries(adlar.map((a) => [a, 0])) as Record<T, number>;
export const yeniStok = () => sifirla(HAFTALIK_URUNLER);
export const yeniKorsan = (): KorsanKaydi => ({ para: 0, toplam: 0, avlar: sifirla(KORSAN_GEMILERI), kacan: 0, sure: 0, sandik: 0, hafta: 0, alinan: yeniStok(), kalici: [], yagma: 0 });

/** Diskteki kaydı denetler. */
export function korsanCoz(ham: unknown): KorsanKaydi {
  const k = (ham ?? {}) as Partial<KorsanKaydi>;
  const adet = (x: unknown, enCok = Number.MAX_SAFE_INTEGER) => (Number.isInteger(x) && (x as number) > 0 ? Math.min(x as number, enCok) : 0);
  return {
    para: adet(k.para),
    toplam: Math.max(adet(k.para), adet(k.toplam)),
    avlar: Object.fromEntries(KORSAN_GEMILERI.map((g) => [g, adet(k.avlar?.[g])])) as KorsanKaydi['avlar'],
    kacan: adet(k.kacan),
    sure: Number.isFinite(k.sure) ? Math.max(0, k.sure as number) : 0,
    sandik: adet(k.sandik),
    hafta: adet(k.hafta),
    alinan: Object.fromEntries(HAFTALIK_URUNLER.map((u) => [u, adet(k.alinan?.[u], veri.magaza.haftalik[u].stok)])) as KorsanKaydi['alinan'],
    kalici: KALICI_URUNLER.filter((u) => Array.isArray(k.kalici) && k.kalici.includes(u)),
    yagma: Number.isFinite(k.yagma) ? Math.max(0, k.yagma as number) : 0,
  };
}

export const korsanFiyati = (u: HaftalikUrun | KaliciUrun) => (u in veri.magaza.haftalik ? veri.magaza.haftalik[u as HaftalikUrun] : veri.magaza.kalici[u as KaliciUrun]).para;
export const korsanStogu = (k: Pick<KorsanKaydi, 'alinan'>, u: HaftalikUrun) => veri.magaza.haftalik[u].stok - k.alinan[u];
/** Haftalık alımda `kalan` oyuncunun gördüğü stoktur: ilk basış işlendiyse ikincisi almaz. `yuva` yalnızca set parçasında. */
export type KorsanAlimi = { urun: HaftalikUrun; kalan: number; yuva?: Yuva } | { urun: KaliciUrun };

/** Mağaza ve ganimet eşyasının seviyesi: ulaşılan en ileri bölümünki, ama en yüksek gemisinin takabileceği kadar. */
export function korsanEsyaSeviyesi(enYuksek: number, sv: number): number {
  const enCok = Math.min(bolumSeviyesi(enYuksek), sv);
  return SEVIYELER.filter((s) => s <= enCok).at(-1) ?? SEVIYELER[0]!;
}
const kimlik = (rastgele: Rastgele) => `k${Math.floor(rastgele() * 1e9).toString(36)}${Math.floor(rastgele() * 1e9).toString(36)}`;
/** Sandıktan çıkan eşya. Buradan gelen hiçbir eşya Steam'de satılamaz. */
export function korsanSandigi(tur: 'korsanSandigi' | 'amiralSandigi', seviye: number, silahlar: readonly SinifSilahi[], rastgele: Rastgele): Esya {
  const nadirlik = agirlikliSec(veri.magaza.haftalik[tur].sans, rastgele);
  const yuva = YUVALAR[Math.floor(rastgele() * YUVALAR.length)]!;
  return { ...esyaYap(kimlik(rastgele), yuva, seviye, nadirlik, silahlar[Math.floor(rastgele() * silahlar.length)]!, rastgele), bagli: true };
}
/** Oyuncunun seçtiği yerin Efsanevi Korsan parçası. Silahların seti yoktur, oynanan geminin silahı gelir. */
export function korsanParcasi(yuva: Yuva, seviye: number, silahlar: SinifSilahi, rastgele: Rastgele): Esya {
  const e = esyaYap(kimlik(rastgele), yuva, seviye, 4, silahlar, rastgele);
  return { ...e, set: e.set && 'korsan', bagli: true };
}

/** Pencerenin gördüğü av ve mağaza. */
export interface KorsanGoruntusu extends KorsanKaydi {
  avda: boolean;
  /** Haftalık ürünlerin yenilenmesine kalan dakika, sunucunun saati bilinmiyorsa null. */
  kalanDk: number | null;
  /** Şimdi alınacak eşyanın seviyesi. */
  esyaSeviyesi: number;
}
