import type { Anahtar } from '../dil';
import veri from '../veri/yetenekler.json';
import type { Bonus } from './formuller';

export type Aktif = keyof typeof veri.aktifler;
export type Pasif = keyof typeof veri.pasifler;
export type Usta = keyof typeof veri.ustalar;
export type Yetenek = Aktif | Pasif | Usta;
export type AgacSinifi = keyof typeof veri.agaclar;
export type YetenekTuru = 'aktif' | 'pasif' | 'usta';

export interface AktifTanimi {
  bekleme: number;
  /** Süreye dayalı: seviye atlayınca etkisi değil bekleme süresi iyileşir. */
  sureli: boolean;
  /** Can %50'nin altındayken kullanılır. */
  savunma: boolean;
  /** Seviyeyle güçlenen değer. */
  ana?: string;
  etki: Record<string, number>;
}
export interface Agac {
  kademeler: { aktif: Aktif[]; pasif: Pasif[] }[];
  usta: Usta[];
}
/** Bir sınıfın harcanan puanları ve kuşanılan aktifleri. */
export interface YetenekDurumu {
  puan: Partial<Record<Yetenek, number>>;
  yuvalar: (Aktif | null)[];
}

export const YETENEK_YUVASI = 2;
export const agac = (sinif: AgacSinifi) => veri.agaclar[sinif] as Agac;
export const aktifTanimi = (id: Aktif) => veri.aktifler[id] as AktifTanimi;
export const bosYetenek = (): YetenekDurumu => ({ puan: {}, yuvalar: [null, null] });

const USTA_KADEMESI = 4;

export function yetenekYeri(a: Agac, id: Yetenek): { tur: YetenekTuru; kademe: number } | null {
  if (a.usta.includes(id as Usta)) return { tur: 'usta', kademe: USTA_KADEMESI };
  for (const [kademe, k] of a.kademeler.entries()) {
    if (k.aktif.includes(id as Aktif)) return { tur: 'aktif', kademe };
    if (k.pasif.includes(id as Pasif)) return { tur: 'pasif', kademe };
  }
  return null;
}

export const harcananPuan = (y: YetenekDurumu) => Object.values(y.puan).reduce((a, b) => a + b, 0);
export const bosPuan = (y: YetenekDurumu, seviye: number) => seviye - harcananPuan(y);
/** Bir puanı geri almanın altın bedeli. */
export const geriAlmaBedeli = (seviye: number, indirim = 0) => Math.round(veri.geriAlmaAltini * seviye * (1 - indirim));

/** Puan verilemiyorsa nedenini, verilebiliyorsa null döner. */
export function artirmaEngeli(a: Agac, y: YetenekDurumu, id: Yetenek, seviye: number): Anahtar | null {
  const yer = yetenekYeri(a, id);
  if (!yer) return 'hata.islemOlmadi';
  if (seviye < veri.kademeSeviyeleri[yer.kademe]!) return 'hata.seviyeYetmez';
  if ((y.puan[id] ?? 0) >= (yer.tur === 'usta' ? 1 : veri.enYuksekSeviye)) return 'hata.enYuksek';
  if (yer.tur === 'usta' && a.usta.some((u) => (y.puan[u] ?? 0) > 0)) return 'hata.tekUsta';
  return bosPuan(y, seviye) < 1 ? 'hata.puanYok' : null;
}

/** Aktifin o seviyedeki değerleri ve bekleme süresi (eşya ve pasif kısaltması hariç). */
export function aktifDegerleri(id: Aktif, seviye: number): { etki: Record<string, number>; bekleme: number } {
  const { etki, ana, bekleme, sureli } = aktifTanimi(id);
  const ek = Math.max(0, seviye - 1);
  return {
    etki: ana ? { ...etki, [ana]: etki[ana]! * (1 + veri.seviyeKazanci * ek) } : etki,
    bekleme: sureli ? bekleme * (1 - veri.seviyeBeklemeKisalmasi * ek) : bekleme,
  };
}

export function pasifBonuslari(y: YetenekDurumu): Bonus {
  const bonus: Bonus = {};
  for (const [id, { deger, ...p }] of Object.entries(veri.pasifler) as [Pasif, { deger: number; bonus?: string }][]) {
    if (p.bonus) bonus[p.bonus as keyof Bonus] = deger * (y.puan[id] ?? 0);
  }
  return bonus;
}

export interface SavasYetenekleri {
  aktifler: { id: Aktif; seviye: number }[];
  usta: Usta | null;
}
export function savasYetenekleri(a: Agac, y: YetenekDurumu): SavasYetenekleri {
  return {
    aktifler: y.yuvalar.flatMap((id) => (id && (y.puan[id] ?? 0) > 0 ? [{ id, seviye: y.puan[id]! }] : [])),
    usta: a.usta.find((u) => (y.puan[u] ?? 0) > 0) ?? null,
  };
}

/** Diskten gelen durum: ağaçta olmayan yetenekler ve fazla puanlar atılır. */
export function yetenekCoz(ham: unknown, sinif: AgacSinifi, seviye: number): YetenekDurumu {
  const sonuc = bosYetenek();
  const { puan, yuvalar } = (ham ?? {}) as Partial<YetenekDurumu>;
  for (const [id, n] of Object.entries(puan ?? {}) as [Yetenek, number][]) {
    for (let i = 0; i < n && !artirmaEngeli(agac(sinif), sonuc, id, seviye); i++) sonuc.puan[id] = (sonuc.puan[id] ?? 0) + 1;
  }
  if (Array.isArray(yuvalar)) {
    sonuc.yuvalar = sonuc.yuvalar.map((_, i) => {
      const id = yuvalar[i];
      return id && id in veri.aktifler && sonuc.puan[id] && yuvalar.indexOf(id) === i ? id : null;
    });
  }
  return sonuc;
}
