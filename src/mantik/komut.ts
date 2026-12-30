import type { Anahtar } from '../dil';
// #yonetici
import { adminUygula, type AdminDurumu, type AdminIslemi } from './admin';
// #son
// #gelistirici
import type { SahteIslem } from './sahteSteam';
// #son
import { KAPALI_STEAM, type SteamGoruntusu } from './steamCekme';
import { DESTEKLER, destekSecimiCoz, type Destek, type DestekSecimi } from './destek';
import { SIRALAMA_OLCUTLERI, type SiralamaOlcutu } from './depo';
import { seviyeBul, type Materyaller } from './ekonomi';
import { YUVALAR, type Esya, type Kusanilan, type SandikTuru, type Yuva } from './esya';
import { sandiginSeviyesi } from './dunyaEtkinligi';
import type { HayatBonusu } from './hayat';
import { galaksi2Acik } from './bolum';
import type { Gecilenler } from './galaksi2';
import type { KorsanAlimi, KorsanGoruntusu } from './korsan';
// #gelistirici
import type { KorsanGemisi } from './korsan';
// #son
import type { Alim, HurdaciGoruntusu, Satis } from './hurdaci';
import type { Ozellikler } from './formuller';
import type { Aktif, Yetenek, YetenekDurumu } from './yetenek';
import { SINIFLAR, type OyunDurumu, type Sinif } from './kayit';
import { resetBilgisi, type ResetBilgisi } from './reset';
import type { Oyun } from './oyun';

/** Envanter penceresinin oyundan isteyebileceği her şey. */
export type Komut =
  | { tur: 'sandikAc'; sandik: SandikTuru }
  | { tur: 'kusan'; id: string }
  | { tur: 'cikar'; yuva: Yuva; goz?: number }
  | { tur: 'tasi'; id: string; goz: number }
  | { tur: 'sirala'; olcut: SiralamaOlcutu }
  | { tur: 'duzenle' }
  | { tur: 'kilitle'; id: string; acik: boolean }
  | { tur: 'parcala'; id: string }
  | { tur: 'topluParcala'; idler: string[] }
  | { tur: 'kartBas'; id: string; onay: boolean }
  | { tur: 'yenidenIsle'; id: string; yuva: number }
  | { tur: 'islemeSec'; id: string; yeni: boolean }
  | { tur: 'birlestir'; idler: string[]; parca?: Yuva | null }
  | { tur: 'depoyaKoy'; id: string; yer?: number }
  | { tur: 'depodanAl'; id: string; goz?: number }
  | { tur: 'steamCek'; idler: string[] }
  | { tur: 'steamIptal'; id: string }
  | { tur: 'oyunaAl'; no: string }
  | { tur: 'steamYenile' }
  // #gelistirici
  | { tur: 'sahteSteam'; is: SahteIslem }
  | { tur: 'korsanHemen'; gemi?: KorsanGemisi; kolay?: boolean }
  // #son
  | { tur: 'av'; cik: boolean }
  | { tur: 'korsanAl'; al: KorsanAlimi }
  | { tur: 'hurdaciAl'; al: Alim }
  | { tur: 'hurdaciSat'; sat: Satis }
  | { tur: 'reset'; onay: true }
  | { tur: 'otomatikAcma'; acik: boolean }
  /** `adet` verilirse engel çıkana kadar en çok o kadar yinelenir. */
  | { tur: 'yetenekArtir'; id: Yetenek; adet?: number }
  | { tur: 'yetenekSifirla' }
  | { tur: 'yetenekKusan'; yuva: number; id: Aktif | null }
  | { tur: 'dugumAl'; id: string; adet?: number }
  // #yonetici
  | { tur: 'admin'; islem: AdminIslemi }
  // #son
  | { tur: 'bolumSec'; n: number }
  | { tur: 'kal'; acik: boolean }
  | { tur: 'destekGelistir'; destek: Destek }
  | { tur: 'duzenKaydet'; destekler: DestekSecimi }
  | { tur: 'sinifSec'; sinif: Sinif };

export type KomutSonucu =
  | { tamam: true; esya?: Esya; altin?: number; materyal?: Materyaller; adet?: number }
  | { tamam: false; hata: Anahtar };

/** Envanter penceresinin gösterdiği durum. */
export interface EnvanterGoruntusu {
  sinif: OyunDurumu['sinif'];
  seviye: number;
  /** Bütün sınıfların seviyesi. */
  sinifSeviyeleri: Record<Sinif, number>;
  /** Sahip olunan ve seçilebilen sınıflar. */
  oynanabilir: Sinif[];
  ozellikler: Ozellikler;
  /** Özelliklerin gemi, eşya, yetenek ve hayat ağacı payları. */
  kaynaklar: Oyun['kaynaklar'];
  altin: number;
  canta: Esya[];
  kusanilan: Kusanilan;
  materyal: Materyaller;
  materyalGoz: Materyaller;
  sandiklar: Record<SandikTuru, number>;
  otomatikAcma: boolean;
  destekler: DestekSecimi;
  yetenek: YetenekDurumu;
  acikYuva: number;
  hayat: OyunDurumu['hayat'];
  hayatBonusu: HayatBonusu;
  yasamOzu: number;
  cantaYeri: number;
  sandikSiniri: Record<SandikTuru, number>;
  /** Sıradaki sandığın seviyesi, sandık yoksa null. */
  sandikSeviyesi: Record<SandikTuru, number | null>;
  /** Otomatik açma aralığı, saniye. */
  otomatikAralik: number;
  /** Sıradaki otomatik açmaya kalan saniye. */
  otomatikKalan: number;
  n: number;
  enYuksek: number;
  /** 2. galaksi açıldıysa gezegen ve aşama başına geçilen bölüm, yoksa null. */
  galaksi2: Gecilenler | null;
  yenilenBosslar: number[];
  kal: boolean;
  destekSeviye: OyunDurumu['destekSeviye'];
  ozelDepo: { acik: boolean; esyalar: (Esya | null)[] };
  reset: ResetBilgisi;
  steam: SteamGoruntusu;
  /** Hurdacı hiç açılmadıysa null. */
  hurdaci: HurdaciGoruntusu | null;
  korsan: KorsanGoruntusu;
  /** Korsan DLC'si var: gemi çıkmadan uyarı gelir. */
  korsanDlc: boolean;
  // #yonetici
  admin: AdminDurumu;
  // #son
}

const ilk = (sandiklar: number[]) => (sandiklar.length > 0 ? sandiginSeviyesi(sandiklar[0]!) : null);
export function envanterGoruntusu(oyun: Oyun): EnvanterGoruntusu {
  const { durum } = oyun;
  oyun.depo.duzelt(); // Savaşta ilk kez düşen materyale de göz verilir
  return {
    sinif: durum.sinif,
    seviye: oyun.seviye,
    sinifSeviyeleri: Object.fromEntries(SINIFLAR.map((s) => [s, seviyeBul(durum.tecrube[s] ?? 0)])) as Record<Sinif, number>,
    oynanabilir: SINIFLAR.filter((s) => oyun.oynanabilir(s)),
    ozellikler: oyun.ozellikler,
    kaynaklar: oyun.kaynaklar,
    altin: durum.altin,
    canta: durum.canta,
    kusanilan: durum.kusanilan[durum.sinif] ?? {},
    materyal: durum.materyal,
    materyalGoz: durum.materyalGoz,
    sandiklar: { normal: durum.sandiklar.normal.length, boss: durum.sandiklar.boss.length },
    otomatikAcma: durum.otomatikAcma,
    destekler: durum.destekler,
    yetenek: oyun.yetenek,
    acikYuva: oyun.acikYuva,
    hayat: durum.hayat,
    hayatBonusu: oyun.hayat,
    yasamOzu: durum.yasamOzu,
    cantaYeri: oyun.depo.cantaYeri,
    sandikSeviyesi: { normal: ilk(durum.sandiklar.normal), boss: ilk(durum.sandiklar.boss) },
    sandikSiniri: { normal: oyun.depo.sinir('normal'), boss: oyun.depo.sinir('boss') },
    otomatikAralik: oyun.depo.otomatikAralik,
    otomatikKalan: oyun.depo.otomatikKalan,
    n: durum.n,
    enYuksek: durum.enYuksek,
    galaksi2: galaksi2Acik(durum) ? durum.galaksi2 : null,
    yenilenBosslar: durum.yenilenBosslar,
    kal: durum.kal,
    destekSeviye: durum.destekSeviye,
    ozelDepo: { acik: oyun.depo.ozelDepoAcik, esyalar: durum.ozelDepo },
    reset: resetBilgisi(durum, oyun.hayat),
    steam: oyun.steam?.goruntu() ?? KAPALI_STEAM,
    hurdaci: oyun.hurdaciGoruntusu(),
    korsan: oyun.korsanGoruntusu(),
    korsanDlc: oyun.korsanDlc,
    // #yonetici
    admin: oyun.admin,
    // #son
  };
}

/** İlki olduysa işlem olmuştur, sonrakiler engelde durur. */
function yinele(adet: unknown, islem: () => KomutSonucu): KomutSonucu {
  const ilk = islem();
  for (let i = 1; ilk.tamam && i < Math.min(EN_COK_YINELEME, Number(adet) || 1) && islem().tamam; i++);
  return ilk;
}
const EN_COK_YINELEME = 10; // En uzun yetenek 10 seviyedir

/** Pencereden gelen veri denetlenmeden kullanılmaz. */
export async function komutUygula(oyun: Oyun, k: Komut): Promise<KomutSonucu> {
  const { depo, durum } = oyun;
  const gecersiz: KomutSonucu = { tamam: false, hata: 'hata.islemOlmadi' };
  switch (k?.tur) {
    case 'sandikAc':
      return k.sandik === 'normal' || k.sandik === 'boss' ? depo.sandikAc(k.sandik) : gecersiz;
    case 'tasi':
      return depo.tasi(String(k.id), k.goz);
    case 'sirala':
      return SIRALAMA_OLCUTLERI.includes(k.olcut) ? depo.sirala(k.olcut) : gecersiz;
    case 'parcala':
      return depo.parcala(String(k.id));
    case 'topluParcala':
      return Array.isArray(k.idler) ? depo.parcala(...k.idler.map(String)) : gecersiz;
    case 'duzenle':
      return depo.duzenle();
    case 'kilitle':
      return depo.kilitle(String(k.id), k.acik === true);
    case 'depoyaKoy':
      return depo.depoyaKoy(String(k.id), k.yer);
    case 'depodanAl':
      return depo.depodanAl(String(k.id), k.goz);
    case 'steamCek':
      if (!Array.isArray(k.idler)) return gecersiz;
      return oyun.steam ? oyun.steam.cek(k.idler.map(String)) : { tamam: false, hata: 'hata.steamYok' };
    case 'steamIptal':
      return oyun.steam?.siradanCikar(String(k.id)) ?? gecersiz;
    case 'oyunaAl':
      return oyun.steam ? oyun.steam.oyunaAl(String(k.no)) : { tamam: false, hata: 'hata.steamYok' };
    // #gelistirici
    case 'korsanHemen':
      oyun.av?.av?.hemen(k.gemi, k.kolay);
      return { tamam: true };
    case 'sahteSteam':
      return oyun.sahteSteam?.dene(k.is) ? { tamam: true } : gecersiz;
    // #son
    case 'steamYenile':
      await oyun.steam?.esitle();
      return { tamam: true };
    case 'av':
      return k.cik === true ? oyun.avBaslat() : oyun.avdanCik();
    case 'korsanAl':
      return k.al ? oyun.korsandanAl(k.al) : gecersiz;
    case 'hurdaciAl':
      return k.al ? oyun.hurdacidanAl(k.al) : gecersiz;
    case 'hurdaciSat':
      return k.sat ? oyun.hurdaciyaSat(k.sat) : gecersiz;
    case 'reset':
      return k.onay === true ? oyun.resetle() : gecersiz;
    case 'birlestir':
      return Array.isArray(k.idler) && (k.parca == null || YUVALAR.includes(k.parca)) ? depo.birlestir(k.idler.map(String), k.parca ?? null) : gecersiz;
    case 'yenidenIsle':
      return depo.yenidenIsle(String(k.id), k.yuva);
    case 'kartBas':
    case 'islemeSec': {
      const sonuc = k.tur === 'kartBas' ? await depo.kartBas(String(k.id), k.onay === true) : depo.islemeSec(String(k.id), k.yeni === true);
      if (sonuc.tamam) oyun.gucuYenile(); // Eşya kuşanılmış olabilir
      return sonuc;
    }
    case 'kusan':
    case 'cikar': {
      if (k.tur === 'cikar' && !YUVALAR.includes(k.yuva)) return gecersiz;
      const sonuc = k.tur === 'kusan' ? depo.kusan(String(k.id)) : depo.cikar(k.yuva, k.goz);
      if (sonuc.tamam) oyun.gucuYenile();
      return sonuc;
    }
    // #yonetici
    case 'admin':
      return adminUygula(oyun, k.islem) ? { tamam: true } : gecersiz;
    // #son
    case 'dugumAl':
      return yinele(k.adet, () => oyun.dugumAl(String(k.id)));
    case 'bolumSec':
      return oyun.bolumSec(k.n);
    case 'kal':
      durum.kal = k.acik === true;
      return { tamam: true };
    case 'destekGelistir':
      return DESTEKLER.includes(k.destek) ? oyun.destekGelistir(k.destek) : gecersiz;
    case 'yetenekArtir':
      return yinele(k.adet, () => oyun.yetenekArtir(k.id));
    case 'yetenekSifirla':
      return oyun.yetenekSifirla();
    case 'yetenekKusan':
      return oyun.yetenekKusan(k.yuva, k.id);
    case 'otomatikAcma':
      durum.otomatikAcma = k.acik === true;
      return { tamam: true };
    case 'duzenKaydet': {
      const secim = destekSecimiCoz(k.destekler);
      const ayni = secim.every((d) => durum.destekler.includes(d));
      if (!ayni) oyun.destekSec(secim);
      return { tamam: true };
    }
    case 'sinifSec':
      return oyun.sinifSec(k.sinif);
    default:
      return gecersiz;
  }
}
