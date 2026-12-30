import type { Anahtar } from '../dil';
import ekonomi from '../veri/ekonomi.json';
import veri from '../veri/yetenekler.json';
import type { Bonus } from './formuller';

export type Aktif = keyof typeof veri.aktifler;
export type PasifTuru = keyof typeof veri.pasifler;
/** "I" ve "II" ayrı ayrı alınır ama aynı bonusu verir, toplanır. */
export type Pasif = PasifTuru | `${PasifTuru}_${1 | 2}`;
export type Usta = keyof typeof veri.ustalar;
export type Yetenek = Aktif | Pasif | Usta;
export type AgacSinifi = keyof typeof veri.agaclar;
export type YetenekTuru = 'aktif' | 'pasif' | 'usta';
export const DAL_ADLARI = ['saldiri', 'savunma', 'uzmanlik'] as const;
export type YetenekDali = (typeof DAL_ADLARI)[number];

export interface AktifTanimi {
  bekleme: number;
  hedef: 'tek' | 'cok' | 'kendi';
  /** Süreye dayalı: seviye atlayınca etkisi değil bekleme süresi iyileşir. */
  sureli: boolean;
  /** Can %50'nin altındayken kullanılır. */
  savunma: boolean;
  /** Kullanıldıktan bu kadar saniye sonra etki eder, görüntünün vuruş karesine denk gelir. */
  gecikme?: number;
  /** Mermisi normal atıştan bu kadar kat hızlı gider. */
  mermiHizi?: number;
  /** `hasar` saniyeliktir. */
  saniyelik?: boolean;
  /** Seviyeyle güçlenen değerler. */
  ana?: string | string[];
  /**
   * Nasıl işlediği, yoksa hedefe mermi gider.
   * `hat`: önden arkaya herkese değer. `isin`: gecikmeden sonra hedefe `hasar`, ötekilere `hat`.
   * `surekli`: süresince aralıklarla vurur. `herkese`: herkese ayrı mermi. `patlama`: gecikmeden sonra doğrudan vurur.
   * `zincir`: düşmandan düşmana sıçrar. `yildirim`: rastgele düşmanlara düşer. `zehirPatlat`: zehrin katı kadar vurur.
   */
  isle?: 'hat' | 'isin' | 'surekli' | 'herkese' | 'patlama' | 'zincir' | 'yildirim' | 'zehirPatlat';
  /** Art arda vuruşların arası, saniye. */
  adim?: number;
  kritiksiz?: boolean;
  /** Sürekli hasarı düşmanlara paylaştırır. */
  dagit?: boolean;
  /** Dron skilli: dron hasarı artışlarından yararlanır. */
  dron?: boolean;
  /** Düşmanlar ana gemiyi hedef almaz. */
  gorunmez?: boolean;
  bossSersemlemez?: boolean;
  /** `zehir`: zehirli düşman olmadan kullanılmaz. */
  kosul?: 'zehir';
  /** Süresince gemi hasar almaz. */
  dokunulmaz?: boolean;
  etki: Record<string, number>;
}
export interface Agac {
  /** Dalın pasifleri yukarıdan aşağı, `acilis.pasif` seviyeleriyle aynı sırada. */
  dallar: Record<YetenekDali, { pasif: Pasif[]; usta: Usta }>;
  /** `acilis.aktif` seviyelerinin her birinde iki aktif. */
  aktif: Aktif[][];
  nihai: Aktif;
}
/** Bir sınıfın harcanan puanları ve kuşanılan aktifleri. */
export interface YetenekDurumu {
  puan: Partial<Record<Yetenek, number>>;
  yuvalar: (Aktif | null)[];
}
export interface YetenekYeri {
  tur: YetenekTuru;
  /** Açıldığı gemi seviyesi. */
  seviye: number;
  /** En az 1 puan isteyen, aynı dalda hemen üstteki pasif. */
  onceki: Pasif | null;
}

export const YETENEK_YUVASI = 2;
export const agac = (sinif: AgacSinifi) => veri.agaclar[sinif] as Agac;
export const aktifTanimi = (id: Aktif) => veri.aktifler[id] as AktifTanimi;
export const bosYetenek = (): YetenekDurumu => ({ puan: {}, yuvalar: [null, null] });
export const agacAktifleri = (a: Agac): Aktif[] => [...a.aktif.flat(), a.nihai];
export const agacUstalari = (a: Agac): Usta[] => DAL_ADLARI.map((d) => a.dallar[d].usta);
export const agacYetenekleri = (a: Agac): Yetenek[] => [...agacAktifleri(a), ...agacPasifleri(a), ...DAL_ADLARI.map((d) => a.dallar[d].usta)];
export const agacPasifleri = (a: Agac): Pasif[] => DAL_ADLARI.flatMap((d) => a.dallar[d].pasif);
/** `saldiri_2` → tür `saldiri`, sıra 2. Tek olan pasifin sırası 0'dır. */
export function pasifTuru(id: Pasif): { tur: PasifTuru; sira: 0 | 1 | 2 } {
  const m = /^(.+)_([12])$/.exec(id);
  return m ? { tur: m[1] as PasifTuru, sira: Number(m[2]) as 1 | 2 } : { tur: id as PasifTuru, sira: 0 };
}

export function yetenekYeri(a: Agac, id: Yetenek): YetenekYeri | null {
  const { acilis } = veri;
  if (id === a.nihai) return { tur: 'aktif', seviye: acilis.nihai, onceki: null };
  const satir = a.aktif.findIndex((s) => s.includes(id as Aktif));
  if (satir >= 0) return { tur: 'aktif', seviye: acilis.aktif[satir]!, onceki: null };
  for (const ad of DAL_ADLARI) {
    const { pasif, usta } = a.dallar[ad];
    if (id === usta) return { tur: 'usta', seviye: acilis.usta, onceki: pasif.at(-1)! };
    const i = pasif.indexOf(id as Pasif);
    if (i >= 0) return { tur: 'pasif', seviye: acilis.pasif[i]!, onceki: pasif[i - 1] ?? null };
  }
  return null;
}
export const enYuksekPuan = (tur: YetenekTuru) => veri.enYuksek[tur];

export const harcananPuan = (y: YetenekDurumu) => Object.values(y.puan).reduce((a, b) => a + b, 0);
/** Seviye başına 1 puan. 2. galaksinin seviyeleri puan vermez. */
export const bosPuan = (y: YetenekDurumu, seviye: number) => Math.min(seviye, ekonomi.enYuksekSeviye) - harcananPuan(y);
/** Boş puanlardan şu an bir yeteneğe verilebilecek olanlar, ağaç dolduysa 0. */
export function harcanabilirPuan(a: Agac, y: YetenekDurumu, seviye: number): number {
  const bos = bosPuan(y, seviye);
  return bos > 0 && agacYetenekleri(a).some((id) => !artirmaEngeli(a, y, id, seviye)) ? bos : 0;
}
/** Bütün puanları geri almanın altın bedeli. */
export const sifirlamaBedeli = (y: YetenekDurumu, seviye: number, indirim = 0) =>
  harcananPuan(y) * Math.round(veri.geriAlmaAltini * seviye * (1 - indirim));

/** Seviyesi gelmemişse ya da üstteki pasif boşsa kilitlidir. */
export function kilitNedeni(a: Agac, y: YetenekDurumu, id: Yetenek, seviye: number): Anahtar | null {
  const yer = yetenekYeri(a, id);
  if (!yer) return 'hata.islemOlmadi';
  if (seviye < yer.seviye) return 'hata.seviyeYetmez';
  return yer.onceki && !y.puan[yer.onceki] ? 'hata.oncekiGerek' : null;
}
/** Puan verilemiyorsa nedenini, verilebiliyorsa null döner. */
export function artirmaEngeli(a: Agac, y: YetenekDurumu, id: Yetenek, seviye: number): Anahtar | null {
  const kilit = kilitNedeni(a, y, id, seviye);
  if (kilit) return kilit;
  const { tur } = yetenekYeri(a, id)!;
  if ((y.puan[id] ?? 0) >= enYuksekPuan(tur)) return 'hata.enYuksek';
  if (tur === 'usta' && agacUstalari(a).some((u) => y.puan[u])) return 'hata.tekUsta';
  return bosPuan(y, seviye) < 1 ? 'hata.puanYok' : null;
}

/** Aktifin o seviyedeki değerleri ve bekleme süresi (eşya ve pasif kısaltması hariç). */
export function aktifDegerleri(id: Aktif, seviye: number): { etki: Record<string, number>; bekleme: number } {
  const { etki, ana, bekleme, sureli } = aktifTanimi(id);
  const ek = Math.max(0, seviye - 1);
  return {
    etki: { ...etki, ...Object.fromEntries((ana ? [ana].flat() : []).map((ad) => [ad, etki[ad]! * (1 + veri.seviyeKazanci * ek)])) },
    bekleme: sureli ? bekleme * (1 - veri.seviyeBeklemeKisalmasi * ek) : bekleme,
  };
}

export function pasifBonuslari(y: YetenekDurumu): Bonus {
  const bonus: Bonus = {};
  for (const [id, n] of Object.entries(y.puan) as [Pasif, number][]) {
    const pasif = veri.pasifler[pasifTuru(id).tur];
    if (!pasif) continue; // Aktif ya da usta
    const ad = pasif.bonus as keyof Bonus;
    bonus[ad] = (bonus[ad] ?? 0) + pasif.deger * n;
  }
  return bonus;
}

/** Sınıfın savaştaki kendine özgü kuralları, `siniflar.json` içindeki `kurallar`. */
export interface SinifKurallari {
  /** `guclu`: can sınırı en yüksek düşman. Yoksa öndeki. */
  hedef?: 'guclu';
  /** `simsek`: atış anında ulaşır, iki nokta arasında gerilen şimşek olarak çizilir. */
  atis?: 'simsek';
  /** Atış yakındaki `adet` düşmana daha, hasarın bu payıyla sıçrar. */
  sicrama?: { adet: number; hasar: number };
  /** Atış `sure` saniyelik zehir bırakır: kat başına saniyede saldırının `oran` kadarı. */
  zehir?: { oran: number; sure: number; enCok: number };
  /** Geminin kendi atışının çarpanı. */
  gemiVurusu?: number;
  /** Gemiyle gezen dronlar, her biri `aralik` saniyede bir vurur. Canları yoktur. */
  dron?: { adet: number; hasar: number; aralik: number };
}
export interface SavasYetenekleri {
  kurallar?: SinifKurallari;
  aktifler: { id: Aktif; seviye: number }[];
  usta: Usta | null;
}
export function savasYetenekleri(a: Agac, y: YetenekDurumu): SavasYetenekleri {
  return {
    aktifler: y.yuvalar.flatMap((id) => (id && (y.puan[id] ?? 0) > 0 ? [{ id, seviye: y.puan[id]! }] : [])),
    usta: agacUstalari(a).find((u) => y.puan[u]) ?? null,
  };
}

/** Diskten gelen durum: ağaçta olmayan, koşulu tutmayan ve fazla puanlar atılır, yani boş puana döner. */
export function yetenekCoz(ham: unknown, sinif: AgacSinifi, seviye: number): YetenekDurumu {
  const sonuc = bosYetenek();
  const { puan, yuvalar } = (ham ?? {}) as Partial<YetenekDurumu>;
  const a = agac(sinif);
  // Koşullar tutsun diye dalların sırasıyla işlenir.
  for (const id of [...agacPasifleri(a), ...agacAktifleri(a), ...agacUstalari(a)]) {
    const n = puan?.[id] ?? 0;
    for (let i = 0; i < n && !artirmaEngeli(a, sonuc, id, seviye); i++) sonuc.puan[id] = (sonuc.puan[id] ?? 0) + 1;
  }
  if (Array.isArray(yuvalar)) {
    sonuc.yuvalar = sonuc.yuvalar.map((_, i) => {
      const id = yuvalar[i];
      return id && id in veri.aktifler && sonuc.puan[id] && yuvalar.indexOf(id) === i ? id : null;
    });
  }
  return sonuc;
}
