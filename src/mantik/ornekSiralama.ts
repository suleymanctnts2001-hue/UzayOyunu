/** Sahte oyunculu sıralama. Yalnız geliştirici sürümünde bulunur, satışa giren derlemeye girmez. */
import { BOLUM_SAYISI } from './bolum';
import { EN_YUKSEK_SEVIYE } from './gelisimProfili';
import type { Sinif } from './kayit';
import { rastgeleKur } from './rastgele';
import { ekOku, ekYaz, int32, sinifliMi, TABLOLAR, type HamListe, type Satir, type SiralamaKaynagi, type Skor, type SkorYazici, type Tablo } from './siralama';
import veri from '../veri/siralama.json';

const ADLAR = [
  'GeceAvcısı', 'KuzeyRüzgarı', 'DemirKanat', 'YıldızTozu', 'Karadelik42', 'Atmaca', 'Fırtına_TR', 'SonPilot', 'ÇelikYürek', 'MaviKuyruk',
  'Pulsar', 'Nebula_7', 'KızılŞahin', 'Orion', 'SessizMotor', 'VegaKaptan', 'Hurdacı', 'BuzKıran', 'KorAlev', 'Boşlukta',
];
const ADET = 240;
const ARKADAS_ARALIGI = 17;
const SINIFLAR = ['avci', 'muhafiz', 'bombaci', 'keskin', 'hayalet', 'firtina', 'tasiyici'] as const;
export const ORNEK_BEN = 'ben';
const BEKLEME = 250;

/** `q`: oyuncunun iyiliği, 0-1. */
function deger(tablo: Tablo, q: number, hafta: boolean): number {
  const h = hafta ? 0.04 : 1;
  switch (tablo) {
    case 'seviye': return Math.max(1, Math.round(EN_YUKSEK_SEVIYE * Math.min(1, q ** 0.6 * 1.05)));
    case 'bolum': return Math.max(1, Math.min(BOLUM_SAYISI, Math.round(160 * q ** 0.7)));
    case 'hasar': return Math.round(15 * 560 ** q);
    case 'guc': return Math.round(250 * 56 ** q);
    case 'rutbe': return Math.floor(16 * q ** 3);
    case 'sure': return Math.round(3600 * (1 + 2400 * q ** 2 * h));
    case 'boss': return Math.round(5 + 52_000 * q ** 2 * h);
    case 'dusman': return Math.round(200 + 1_900_000 * q ** 2 * h);
    case 'altin': return Math.round(5_000 + 9e10 * q ** 4 * h); // int32'yi aşan değerler de denensin
    case 'efsanevi': return Math.round(1 + 640 * q ** 2 * h);
    case 'sandik': return Math.round(3 + 21_000 * q ** 2 * h);
    case 'hizli_boss': return Math.round(14_000 + 210_000 * (1 - q) ** 1.5);
  }
}
function puan(tablo: Tablo, x: number, bolum: number): number {
  if (tablo === 'altin') return int32(x / veri.altinBoleni);
  if (tablo === 'seviye') return x * 1000 + Math.min(297, x * 2);
  if (tablo === 'bolum') return x * 1000;
  if (tablo === 'rutbe') return x * 1000 + bolum;
  return int32(x);
}

export class OrnekSiralama implements SiralamaKaynagi, SkorYazici {
  /** `benimSkorlarim`: oyuncunun o anki skorları, listeye kendisi de girsin diye. */
  constructor(private readonly benimSkorlarim: () => Skor[]) {}

  hazir(): boolean {
    return true;
  }
  benimId(): string {
    return ORNEK_BEN;
  }
  yaz(): Promise<boolean> {
    return Promise.resolve(true);
  }
  async listele(liste: string, artan: boolean, arkadaslar: boolean): Promise<HamListe> {
    await new Promise((r) => setTimeout(r, BEKLEME));
    const tablo = [...TABLOLAR].filter((t) => liste === t || liste.startsWith(`${t}_`)).sort((a, b) => b.length - a.length)[0]!;
    const ek = liste.slice(tablo.length + 1);
    const secilen = sinifliMi(tablo) && SINIFLAR.includes(ek as (typeof SINIFLAR)[number]) ? (ek as Sinif) : null;
    const tohum = [...liste].reduce((t, h) => (t * 31 + h.charCodeAt(0)) >>> 0, 7);
    const r = rastgeleKur(tohum);
    const oyuncular = Array.from({ length: ADET }, (_, i): Omit<Satir, 'sira'> => {
      const q = Math.max(0.02, 1 - (i / ADET) * 0.95 - r() * 0.08);
      const sinif = secilen ?? SINIFLAR[Math.floor(r() * SINIFLAR.length)]!;
      const x = deger(tablo, q, ek.startsWith('h2'));
      const seviye = tablo === 'seviye' ? x : deger('seviye', q, false);
      const rutbe = tablo === 'rutbe' ? x : deger('rutbe', q, false);
      const no = Math.floor(i / ADLAR.length);
      return {
        id: `ornek-${i}`, ad: ADLAR[i % ADLAR.length]! + (no ? no + 1 : ''), resim: null,
        puan: puan(tablo, x, deger('bolum', r(), false)), ek: ekOku(ekYaz({ sinif, gemi: sinif, seviye, rutbe, deger: x })),
      };
    }).filter((_, i) => !arkadaslar || i % ARKADAS_ARALIGI === 3);
    const benim = this.benimSkorlarim().find((s) => s.liste === liste);
    if (benim) oyuncular.push({ id: ORNEK_BEN, ad: '', resim: null, puan: benim.puan, ek: ekOku(benim.ek) });
    const satirlar = oyuncular.sort((a, b) => (artan ? a.puan - b.puan : b.puan - a.puan)).map((s, i) => ({ ...s, sira: i + 1 }));
    return { satirlar: satirlar.slice(0, veri.gorunen), ben: satirlar.find((s) => s.id === ORNEK_BEN) ?? null };
  }
}
