import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/sesler.json';
import { gezegenSavasiMi } from './gezegenSavasi';
import { bolumBul } from './bolum';
import type { Sinif } from './kayit';
import type { Komut, KomutSonucu } from './komut';
import type { Goruntu, OyunOlayi } from './oyun';
import { OYUNCU } from './savas';

export type Efekt = keyof typeof veri.efektler;
/** `sesler/muzik/` içindeki döngüler. */
export type Muzik = `sektor${number}` | 'boss';
export interface CalinacakSes {
  ad: Efekt;
  /** Saniye. Eşya sandığın açılışından sonra göründüğü için bazı sesler bekler. */
  gecikme?: number;
}

const yetenekSesi = veri.yetenekSesi as Partial<Record<string, Efekt>>;
const sinifAtisi = veri.sinifAtisi as Partial<Record<Sinif, Efekt>>;

function olaySesi(olay: OyunOlayi, sinif: Sinif): Efekt | null {
  switch (olay.tur) {
    case 'atis': return olay.dron !== undefined ? null : olay.kaynak > OYUNCU ? 'dusmanAtisi' : olay.kaynak === OYUNCU ? (sinifAtisi[sinif] ?? 'plazma') : null;
    case 'vurus': return olay.yanma ? null : olay.kritik ? 'kritik' : 'vurus';
    case 'olum': return olay.hedef === OYUNCU ? 'buyukPatlama' : olay.tip && dusmanVerisi.tipler[olay.tip].boss ? 'bossOlumu' : 'kucukPatlama';
    case 'barKirildi':
    case 'carpma': return 'buyukPatlama';
    case 'bossAtisi': return olay.tip === 'cagir' ? 'kalkan' : 'dusmanAtisi';
    case 'bossDarbesi': return olay.sira > 0 ? null : olay.kademe === 2 || olay.tip === 'hedefte' ? 'buyukPatlama' : 'kucukPatlama';
    case 'titanSkilli': return olay.kademe === 2 ? 'bossUyarisi' : null;
    case 'titanDarbesi': return olay.kademe === 0 ? 'kucukPatlama' : olay.kademe === 1 || olay.sira === 0 ? 'buyukPatlama' : null;
    case 'yaratikVurdu': return olay.efekt === 'tukuruk' ? null : 'vurus';
    case 'organikAtis': return 'dusmanAtisi';
    case 'organikVurdu': return olay.guc === 2 ? 'kucukPatlama' : null;
    case 'organikDogdu': return 'kucukPatlama';
    case 'gezegenAtisi': return olay.saldiri === 'isin' || olay.saldiri === 'diken' ? 'bossUyarisi' : 'dusmanAtisi';
    case 'gezegenDarbesi': return olay.saldiri === 'isin' && olay.sira > 0 ? null : olay.saldiri === 'spor' ? 'kucukPatlama' : 'buyukPatlama';
    case 'gezegenCoktu': return 'bossOlumu';
    case 'kapiDalgasi': return 'yetenek';
    case 'korsanUyari': return 'bossUyarisi';
    case 'korsanPatladi': return 'buyukPatlama';
    case 'korsanKacti': return 'yetenek';
    case 'titanKesildi': return 'bossOlumu';
    case 'kalkanVurusu': return olay.kirildi ? 'kalkan' : 'vurus';
    case 'setPatlamasi': return 'kucukPatlama';
    case 'yetenek': return yetenekSesi[olay.id] ?? 'yetenek';
    case 'dayanma': return 'kalkan';
    case 'dogus': return 'yetenek';
    case 'sifa': return 'sifa';
    case 'guc': return 'guc';
    case 'sandik': return 'sandikDustu';
    case 'seviye':
    case 'galaksiAcildi':
    case 'zorlukAcildi': return 'seviye';
    default: return null;
  }
}

const bosslar = (g: Goruntu) => g.dusmanlar.filter((d) => dusmanVerisi.tipler[d.tip].boss);

/** Bir oyun adımında duyulacak sesler. Aynı ses bir kez geçer. */
export function kareSesleri(onceki: Goruntu | null, g: Goruntu, olaylar: OyunOlayi[], korsanAlarmi = true): Efekt[] {
  const sesler = new Set<Efekt>();
  for (const olay of olaylar) {
    if (olay.tur === 'korsanUyari' && !korsanAlarmi) continue;
    const ses = olaySesi(olay, g.sinif);
    if (ses) sesler.add(ses);
  }
  const eskiler = new Set(onceki?.savasNo === g.savasNo ? bosslar(onceki).map((d) => d.id) : []);
  if (bosslar(g).some((d) => !eskiler.has(d.id))) sesler.add('bossUyarisi');
  return [...sesler];
}

/** Orta ve ana bossun geldiği son dalgada boss odası açılır. */
export const bossOdasiMi = (g: Pick<Goruntu, 'n' | 'dalga' | 'dalgaSayisi'> & { av?: unknown }) =>
  !g.av && (bolumBul(g.n).tur !== 'normal' || gezegenSavasiMi(bolumBul(g.n))) && g.dalga === g.dalgaSayisi - 1;

export const muzikSec = (g: Pick<Goruntu, 'n' | 'dalga' | 'dalgaSayisi'> & { etkinlik?: unknown; kapi?: unknown; av?: unknown }): Muzik =>
  g.etkinlik || g.kapi || bossOdasiMi(g) ? 'boss' : `sektor${bolumBul(g.n).sektor}`;

/** Ana penceredeki işlemin sesi. `eskiNadirlik`: birleştirilen eşyaların nadirliği. */
export function komutSesleri(komut: Komut, sonuc: KomutSonucu): CalinacakSes[] {
  if (!sonuc.tamam) return [];
  switch (komut.tur) {
    // Birleştirmenin sonuç sesini ve sandığın seslerini, canlandırmanın anına göre pencere ister
    case 'birlestir': return [{ ad: 'uret' }];
    case 'kusan': case 'cikar': case 'yetenekKusan': case 'duzenKaydet': case 'sinifSec': return [{ ad: 'kusan' }];
    case 'parcala': case 'topluParcala': return [{ ad: 'parcala' }];
    case 'kartBas': case 'yenidenIsle': return [{ ad: 'kartBas' }];
    case 'dugumAl': case 'yetenekArtir': case 'destekGelistir': return [{ ad: 'dugum' }];
    case 'hurdaciAl': case 'hurdaciSat': return [{ ad: 'dugum' }];
    case 'reset': return [{ ad: 'reset' }];
    default: return [];
  }
}
