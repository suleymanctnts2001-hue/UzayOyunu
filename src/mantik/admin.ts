/**
 * Deneme aracı. Bu dosyayı kullanan her satır `#yonetici` ile `#son` arasında durur ve Steam paketine girmez.
 * Geliştirici sürümünde gerçek kayda dokunmaz. Arkadaş denemesinde yalnızca sunucunun admin dediği hesapta açılır, orada kalıcıdır.
 */
import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';
import { BOLUM_SAYISI, bolumBul, SEKTOR_BOLUMU, sektorBasi, ZORLUK_BOLUMU } from './bolum';
import { bolumSeviyesi, sandikSeviyesi, SEVIYELER } from './esyaSeviyesi';
import type { Kademe } from './bossSavasi';
import type { DusmanTipi } from './formuller';
import { materyalEkle, MATERYALLER, seviyeEsigi } from './ekonomi';
import { EN_YUKSEK_SEVIYE } from './gelisimProfili';
import { esyaYap, sec, SETLER, YUVALAR, type SandikTuru, type SetAdi } from './esya';
import { DUGUMLER } from './hayat';
import type { Oyun } from './oyun';
import { bosYetenek, type Aktif } from './yetenek';
import karaDelik from '../veri/karaDelik.json';
import yildizYiyen from '../veri/yildizYiyen.json';
import yetenekVerisi from '../veri/yetenekler.json';

export const ADMIN_HIZLARI = [1, 2, 5, 10] as const;

export const YENI_DUSMANLAR = ['kamikaze', 'nisanci', 'kalkanci', 'yuva'] as const satisfies DusmanTipi[];
const sektorVar = (no: number) => Number.isInteger(no) && no >= 1 && no <= ZORLUK_BOLUMU / SEKTOR_BOLUMU;

export type AdminIslemi =
  | { is: 'bolum'; n: number }
  | { is: 'bolumuGec' | 'dalgayiGec' | 'bossaGit' | 'altin' | 'oz' | 'agacDoldur' | 'agacBosalt' | 'materyal' | 'sandik' | 'esya' | 'dokuzlu' | 'beklemeSifirla' | 'turuBitir' | 'barKir' }
  | { is: 'seviye'; seviye: number }
  | { is: 'hiz'; kat: number }
  | { is: 'set'; set: SetAdi }
  | { is: 'skill'; id: Aktif }
  | { is: 'boss' | 'dusman'; sektor: number; sira: number }
  | { is: 'bossSkilli'; sektor: number; sira: number; kademe: Kademe }
  | { is: 'olumsuz'; acik: boolean }
  /** Yıldız Yiyen sahnesi, 0 kapatır. */
  | { is: 'yildizYiyen'; asama: number }
  /** Sunucusuz deneme saldırısı, hak harcamaz. */
  | { is: 'dunyaSaldir'; asama: number }
  | { is: 'titanSkilli'; kademe: Kademe }
  /** Sunucusuz Kara Delik girişi, hak harcamaz, altın vermez. */
  | { is: 'kapi'; dalga: number }
  // #gelistirici
  /** Örnek Kara Delik: ekranlar sunucusuz denenir, null kapatır. Uydurma oyuncular içerir, arkadaş denemesine girmez. */
  | { is: 'kapiGunu'; gun: KapiGunu | null }
  // #son
  ;
// #gelistirici
export const KAPI_GUNLERI = ['filolu', 'filosuz', 'kopuk'] as const;
export type KapiGunu = (typeof KAPI_GUNLERI)[number];
// #son

export interface AdminDurumu {
  /** `gecici`: geliştirici sürümü, kayıt durur. `kalici`: arkadaş denemesindeki admin hesabı. */
  yetki: 'yok' | 'gecici' | 'kalici';
  /** Bir kez kullanıldıysa oyun kapanana kadar kayıt durur. */
  kullanildi: boolean;
  hiz: number;
  olumsuz: boolean;
}
export const yeniAdmin = (): AdminDurumu => ({ yetki: 'gecici', kullanildi: false, hiz: 1, olumsuz: false });

export function yetkiVer(admin: AdminDurumu, yetki: AdminDurumu['yetki']): void {
  if (yetki === 'yok') Object.assign(admin, { hiz: 1, olumsuz: false });
  admin.yetki = yetki;
}

let sayac = 0;

export function adminUygula(oyun: Oyun, k: AdminIslemi): boolean {
  const { durum, savas, admin } = oyun;
  if (admin.yetki === 'yok') return false;
  switch (k?.is) {
    case 'bolum':
      if (!Number.isInteger(k.n) || k.n < 0 || k.n >= BOLUM_SAYISI) return false;
      oyun.bolumeGit(k.n);
      break;
    case 'bolumuGec':
      savas.adminBitir();
      break;
    case 'dalgayiGec':
      if (oyun.kapi) {
        oyun.kapi.savas.kapi!.adminGec();
        break;
      }
      savas.adminDalga(savas.dalga + 1);
      break;
    case 'bossaGit':
      savas.adminDalga(savas.dalgaSayisi - 1);
      break;
    case 'seviye': {
      if (!Number.isInteger(k.seviye) || k.seviye < 1 || k.seviye > EN_YUKSEK_SEVIYE) return false;
      durum.tecrube[durum.sinif] = seviyeEsigi(k.seviye);
      // Seviye düşünce harcanmış puan fazla kalmasın.
      if (oyun.yetenekFazla) Object.assign(oyun.yetenek, bosYetenek());
      break;
    }
    case 'altin':
      durum.altin += 100_000;
      break;
    case 'materyal':
      for (const ad of MATERYALLER) {
        materyalEkle(durum.materyal, { [ad]: 100 });
      }
      break;
    case 'sandik':
      for (const tur of ['normal', 'boss'] satisfies SandikTuru[]) {
        while (durum.sandiklar[tur].length < oyun.depo.sinir(tur)) durum.sandiklar[tur].push(sandikSeviyesi(tur, durum.n, Math.random));
      }
      break;
    case 'esya':
      // Her nadirlikten bir eşya, çantada yer kaldığı kadar
      for (let nadirlik = 0; nadirlik < veri.nadirlikler.length && !oyun.depo.cantaDolu; nadirlik++) {
        const esya = esyaYap(`admin-${Date.now()}-${sayac++}`, sec(YUVALAR, Math.random), bolumSeviyesi(durum.n), nadirlik, siniflar[durum.sinif], Math.random);
        durum.canta.unshift({ ...esya, satilabilir: nadirlik >= veri.satisEnAzNadirlik });
      }
      oyun.depo.duzelt();
      break;
    case 'dokuzlu':
      // Şanslı birleştirmeyi denemek için
      for (const nadirlik of [4, 5]) {
        for (let i = 0; i < veri.birlestirmeAdedi && !oyun.depo.cantaDolu; i++) {
          durum.canta.unshift(esyaYap(`admin-${Date.now()}-${sayac++}`, sec(YUVALAR, Math.random), bolumSeviyesi(durum.n), nadirlik, siniflar[durum.sinif], Math.random));
        }
      }
      oyun.depo.duzelt();
      break;
    case 'set': {
      // Setin 8 ortak parçası, epik, geminin takabileceği en yüksek seviyeden
      if (!SETLER.includes(k.set)) return false;
      const takilir = SEVIYELER.findLast((x) => x <= oyun.seviye)!;
      for (const yuva of YUVALAR.filter((y) => !y.endsWith('Silah'))) {
        if (oyun.depo.cantaDolu) break;
        const esya = esyaYap(`admin-${Date.now()}-${sayac++}`, yuva, takilir, 3, siniflar[durum.sinif], Math.random);
        durum.canta.unshift({ ...esya, set: k.set });
      }
      oyun.depo.duzelt();
      break;
    }
    case 'turuBitir':
      // Son bossu yenmiş say: reset açılır
      if (!durum.yenilenBosslar.includes(BOLUM_SAYISI - 1)) durum.yenilenBosslar.push(BOLUM_SAYISI - 1);
      oyun.bolumeGit(BOLUM_SAYISI - 1);
      break;
    case 'beklemeSifirla':
      savas.adminBeklemeSifirla();
      break;
    case 'skill':
      if (!Object.hasOwn(yetenekVerisi.aktifler, k.id)) return false;
      savas.adminSkill(k.id);
      break;
    case 'boss': // `sira`: zorluk
      if (!sektorVar(k.sektor) || ![1, 2, 3].includes(k.sira)) return false;
      oyun.bolumeGit(sektorBasi(k.sira, k.sektor) + SEKTOR_BOLUMU - 1);
      oyun.savas.adminDalga(oyun.savas.dalgaSayisi - 1);
      break;
    case 'bossSkilli': { // Boss sahnede değilse önce onu getirir
      if (!sektorVar(k.sektor) || ![1, 2, 3].includes(k.sira) || ![0, 1, 2].includes(k.kademe)) return false;
      const n = sektorBasi(k.sira, k.sektor) + SEKTOR_BOLUMU - 1;
      if (durum.n !== n || !savas.bossGoruntusu || savas.sonuc !== 'suruyor') {
        oyun.bolumeGit(n);
        oyun.savas.adminDalga(oyun.savas.dalgaSayisi - 1);
      }
      oyun.savas.adminBossSkilli(k.kademe);
      break;
    }
    case 'dusman': // `sira`: YENI_DUSMANLAR içindeki yeri
      if (!sektorVar(k.sektor) || !YENI_DUSMANLAR[k.sira]) return false;
      if (bolumBul(durum.n).sektor !== k.sektor || savas.sonuc !== 'suruyor') oyun.bolumeGit(sektorBasi(1, k.sektor));
      oyun.savas.adminDusman(YENI_DUSMANLAR[k.sira]!);
      break;
    case 'barKir':
      savas.adminBarKir();
      break;
    case 'hiz':
      if (!(ADMIN_HIZLARI as readonly number[]).includes(k.kat)) return false;
      admin.hiz = k.kat;
      break;
    case 'olumsuz':
      admin.olumsuz = k.acik === true;
      if (oyun.kapi) oyun.kapi.savas.olumsuz = admin.olumsuz;
      break;
    case 'yildizYiyen':
      if (![0, 1, 2, 3, 4].includes(k.asama)) return false;
      oyun.etkinligiAc(k.asama ? { asama: k.asama, can: 0.7, sure: 0.8 } : null);
      break;
    case 'dunyaSaldir':
      if (![1, 2, 3, 4].includes(k.asama)) return false;
      oyun.dunyaBaslat({ can: yildizYiyen.savas.can, kalan: yildizYiyen.savas.can }, k.asama);
      break;
    case 'titanSkilli':
      if (![0, 1, 2].includes(k.kademe)) return false;
      if (!oyun.dunya) oyun.dunyaBaslat({ can: yildizYiyen.savas.can, kalan: yildizYiyen.savas.can }, 1);
      oyun.dunya!.savas.adminBossSkilli(k.kademe);
      break;
    case 'kapi':
      if (!Number.isInteger(k.dalga) || k.dalga < 1 || k.dalga > karaDelik.dalgaSayisi) return false;
      oyun.kapiBaslat(k.dalga);
      break;
    // #gelistirici
    case 'kapiGunu':
      if (k.gun !== null && !KAPI_GUNLERI.includes(k.gun)) return false;
      oyun.kapiGunuSec(k.gun);
      break;
    // #son
    case 'oz':
      durum.yasamOzu += 500;
      durum.altin += 50_000_000;
      break;
    case 'agacDoldur':
      durum.hayat = Object.fromEntries(DUGUMLER.map((d) => [d.id, d.enCok]));
      break;
    case 'agacBosalt':
      durum.hayat = {};
      oyun.gucuYenile();
      oyun.depo.duzelt();
      break;
    default:
      return false;
  }
  if (admin.yetki === 'gecici') admin.kullanildi = true;
  durum.istatistik.testli = true; // Admin olmayan hesaptan sıralamaya skor gitmez
  oyun.gucuYenile();
  return true;
}
