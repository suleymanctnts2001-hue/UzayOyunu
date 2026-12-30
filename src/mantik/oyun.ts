import ekonomi from '../veri/ekonomi.json';
import veri from '../veri/savas.json';
import siniflar from '../veri/siniflar.json';
import hurdaci from '../veri/hurdaci.json';
import { esyaFiyati, gunSonu, haftaSonu, HURDA_URUNLERI, hurdaciGunu, hurdaciHaftasi, kalanStok, SATILABILIR, satisHakki, satisTutari, tezgahKur, urunFiyati, yuvaAdedi, type Alim, type HurdaciGoruntusu, type Satis, type Tezgah } from './hurdaci';
import { savasGoruntusu } from './savasGoruntusu';
import gezegenVerisi from '../veri/gezegenSavasi.json';
import { gezegenSavasiMi } from './gezegenSavasi';
import { BOLUM_SAYISI, bolumAcik, bolumBul, bolumPuani, enIleriBolum, Galaksi2, galaksi2Acik, sonrakiBolum, yenilgiBolumu, ZORLUK_BOLUMU } from './bolum';
import { DESTEK_EN_YUKSEK, destekBedeli, type Destek, type DestekSecimi } from './destek';
import { ekle, gemiGucu, haftayiIsle, rekor, vurusIsle } from './istatistik';
// #yonetici
import { yeniAdmin, type AdminDurumu } from './admin';
// #son
// #gelistirici
import type { KapiGunu } from './admin';
// #son
import { Depo, type Sonuc } from './depo';
import type { SteamCekme } from './steamCekme';
// #gelistirici
import type { SahteSteam } from './sahteSteam';
// #son
import type { BossGoruntusu } from './bossSavasi';
import { kartSec, materyalEkle, oldurmeKazanci, seviyeBul, seviyeEsigi, seviyeYolu, type Kazanc } from './ekonomi';
import { ekipmanEtkisi, genelBonus, setBonuslari } from './ekipman';
import type { Anahtar } from '../dil';
import { cantadakiler, esyaBonuslari, YUVALAR, type Esya, type Kusanilan, type SandikTuru } from './esya';
import type { EsyaKaynagi } from './esyaKaynagi';
import { bonuslariTopla, bonuslariUygula, hepsiniArtir, seviyeOzellikleri, type DusmanTipi, type Ozellikler } from './formuller';
import { DUGUMLER, dugumBedeli, hayatOzellikleri, kosulEngeli, seviyesi, type HayatBonusu } from './hayat';
import { kapaliKazancHesapla, type KapaliKazanc } from './kapaliKazanc';
import { beklenenBolum, EN_YUKSEK_SEVIYE } from './gelisimProfili';
import { HAFTALIK_URUNLER, KALICI_URUNLER, korsanEsyaSeviyesi, korsanFiyati, korsanParcasi, korsanSandigi, korsanStogu, yeniStok, type AvGoruntusu, type KorsanAlimi, type KorsanGemisi, type KorsanGoruntusu } from './korsan';
import korsanVerisi from '../veri/korsan.json';
import { kapiOzellikleri, type KapiEkleri } from './karaDelik';
import { SINIFLAR, type OyunDurumu, type Sinif } from './kayit';
import type { Rastgele } from './rastgele';
import type { EtkinlikOzeti, MenuBilgisi } from './menu';
import { resetAcik, yeniTur } from './reset';
import { birlestirmeSayisi } from './uretim';
import {
  agac, agacAktifleri, artirmaEngeli, bosYetenek, harcanabilirPuan, harcananPuan, pasifBonuslari, sifirlamaBedeli, savasYetenekleri, YETENEK_YUVASI,
  type Aktif, type Yetenek, type SinifKurallari, type YetenekDurumu,
} from './yetenek';
import type { KapiGoruntusu, YaratikGoruntusu } from './karaDelikSavasi';
import type { OrganikGoruntusu } from './organik';
import { OYUNCU, Savas, type YetenekGoruntusu, type BossDurumu, type OyuncuDurumu, type Dusman, type Mermi, type SavasOlayi, type SavasSonucu } from './savas';
import type { EtkinlikGoruntusu } from './yildizYiyen';
import type { DunyaBossu } from './titanSavasi';
import yildizYiyen from '../veri/yildizYiyen.json';

/** Yıldız Yiyen'e süren saldırı. Gemi, destekler ve yetenekler başladığı andaki hâliyle kalır. */
export interface DunyaSaldirisi {
  savas: Savas;
  asama: number;
  sinif: Sinif;
  destekler: DestekSecimi;
  yuvalar: Goruntu['yuvalar'];
  /** Bittikten sonra geçen saniye. */
  ara: number;
}
/** Süren Kara Delik girişi. */
export type KapiGirisi = Omit<DunyaSaldirisi, 'asama' | 'destekler'>;
const DUNYA_ARASI = 1.8;

/** Çizim tarafına giden anlık görüntü. Düz veridir, süreçler arasında kopyalanabilir. */
export interface Goruntu {
  /** Her yeni savaşta artar, çizim eski savaşın kalıntılarını buna bakarak temizler. */
  savasNo: number;
  n: number;
  dalga: number;
  dalgaSayisi: number;
  sonuc: SavasSonucu;
  destekler: readonly Destek[];
  /** `destekler` sırasıyla kalan can oranı, 0 ise savaş dışı. */
  destekCanlari: number[];
  /** Canı bitenin dönmesine kalan saniye, yaşayanda 0. */
  destekDonusleri: number[];
  /** Dönüşün toplam süresi. */
  destekDonusSuresi: number;
  can: number;
  enCokCan: number;
  kalkan: number;
  dusmanlar: (Pick<Dusman, 'sersem' | 'yanik' | 'zehir' | 'kalkan' | 'enCokKalkan' | 'cabuk' | 'ucus' | 'nisan' | 'atisaKalan' | 'id' | 'tip' | 'yuva' | 'can' | 'enCokCan' | 'giris'> & { yaratik?: YaratikGoruntusu; korsan?: KorsanGemisi; organik?: OrganikGoruntusu })[];
  mermiler: Pick<Mermi, 'id' | 'kaynak' | 'hedef' | 'yol' | 'yetenek' | 'dron'>[];
  bossDurumlari: BossDurumu[];
  /** 3 barlı boss sahnede değilse null. */
  boss: BossGoruntusu | null;
  oyuncuDurumlari: OyuncuDurumu[];
  yetenekler: YetenekGoruntusu[];
  etkinSkiller: Aktif[];
  /** Hedef İşaretle'nin hedefi. */
  isaretli: number | null;
  /** Gemiyle gezen dronlar. */
  dronSayisi: number;
  sinif: OyunDurumu['sinif'];
  guclu: boolean;
  /** 2 yetenek yuvası, boş olan null. */
  yuvalar: ({ id: Aktif; seviye: number } | null | 'kilitli')[];
  seviye: number;
  seviyeYolu: number;
  altin: number;
  sandiklar: Record<SandikTuru, number>;
  sandikDolu: Record<SandikTuru, boolean>;
  cantaDolu: boolean;
  /** Terfi hazırsa kazanılacak rütbenin sırası, değilse null. */
  terfi: number | null;
  bildirimler: Bildirimler;
  /** Menü gruplarının satırlarındaki kısa durumlar. */
  menu: MenuBilgisi;
  /** Kara Delik Geçidi, açık değilse null. Açıkken normal savaş kaldığı yerde bekler. */
  kapi: KapiGoruntusu | null;
  /** Korsan avı, avda değilse null. Avdayken normal savaş kaldığı yerde bekler. */
  av: AvGoruntusu | null;
  /** Korsan mağazasından alınan görünümler, ayardan kapatılabilir. */
  korsanIzi: boolean;
  korsanKaplamasi: boolean;
  /** Yıldız Yiyen sahnesi. Açıkken normal savaş kaldığı yerde bekler. */
  etkinlik: EtkinlikGoruntusu | null;
  /** Geçen haftanın ilk üçünün gemi izi: 1 altın, 2 gümüş, 3 bronz, 0 yok. */
  iz: number;
}

/** Menü düğmelerindeki kırmızı sayılar. */
export interface Bildirimler {
  /** Kara Delik'te bugün kalan giriş. */
  karaDelik: number;
  /** Envanter kapalıyken gelen eşya. */
  envanter: number;
  /** Harcanacak yetenek puanı. */
  yetenek: number;
  /** Şu an alınabilen hayat ağacı düğümü. */
  hayat: number;
  /** Yapılabilir birleştirme. */
  uretim: number;
  /** Dünya Bossu'nda bugün kalan saldırı. */
  dunya: number;
  /** Tezgâh yenilendi, oyuncu daha bakmadı: sayı değil nokta. */
  hurdaci: number;
  /** Filoya gelen başvuru ya da oyuncuya gelen davet. */
  filo: number;
}

export type OyunOlayi =
  | SavasOlayi
  | { tur: 'altin'; miktar: number }
  | { tur: 'seviye'; seviye: number }
  | { tur: 'sandik'; sandik: SandikTuru; seviye: number }
  | { tur: 'kapaliKazanc'; kazanc: KapaliKazanc }
  /** Son boss bu turda ilk kez yenildi, reset açıldı. */
  | { tur: 'turBitti' }
  /** Zorluğun son bossu ilk kez yenildi. */
  | { tur: 'zorlukAcildi'; zorluk: number }
  /** Zor Boşluk Efendisi ilk kez yenildi, 2. galaksi açıldı. */
  | { tur: 'galaksiAcildi' }
  /** 2. galaksinin bir gezegeni ilk kez yok edildi. */
  | { tur: 'gezegenYokEdildi'; gezegen: string }
  /** Amiral Gemisi'nin sandığından eşya çıktı. */
  | { tur: 'korsanEsyasi'; esya: Esya };

/** Savaşları arka arkaya yürütür, kazancı ve ilerlemeyi `durum` içinde tutar. */
export class Oyun {
  savas!: Savas;
  readonly depo: Depo;
  /** Steam'e Çek. Bağlantı kurulana kadar null. */
  steam: SteamCekme | null = null;
  private etkinlik: EtkinlikGoruntusu | null = null;
  dunya: DunyaSaldirisi | null = null;
  /** Süren Kara Delik girişi. */
  kapi: KapiGirisi | null = null;
  kapiBitti: (savas: Savas) => void = () => {};
  /** Süren korsan avının savaşı. */
  av: Savas | null = null;
  /** Korsan DLC'si: gemi çıkmadan önce uyarı yazısı. Sahipliği `src/pencere/dlc.ts` bilir. */
  korsanDlc = false;
  /** Saldırı bitip normal oyuna dönülünce. */
  dunyaBitti: (savas: Savas) => void = () => {};
  /** Sunucudan gelen etkinlik bilgisi: bugün kalan saldırı ve gemi izi. */
  readonly dunyaBilgisi = { hak: 0, iz: 0 };
  readonly kapiBilgisi = { hak: 0 };
  /** Etkinlik servisleri menüdeki özetlerini buradan verir, olmayan etkinlik null'dır. */
  readonly menuKaynagi: { dunya: () => EtkinlikOzeti | null; karaDelik: () => EtkinlikOzeti | null } = { dunya: () => null, karaDelik: () => null };
  readonly filoBilgisi = { bildirim: 0, altin: 0 };
  // #gelistirici
  sahteSteam: SahteSteam | null = null;
  // #son
  // #gelistirici
  /** Örnek Kara Delik'i açar, null kapatır. */
  kapiGunuSec: (gun: KapiGunu | null) => void = () => {};
  // #son
  // #yonetici
  readonly admin: AdminDurumu = yeniAdmin();
  // #son
  /** Hayat ağacının ve ekipmanın genel etkisi, `gucuYenile` tazeler. */
  hayat!: HayatBonusu;
  private depoOlaylari: OyunOlayi[] = [];
  private savasNo = 0;
  private ara = 0;

  constructor(
    readonly durum: OyunDurumu,
    private readonly rastgele: Rastgele,
    kaynak: EsyaKaynagi,
  ) {
    this.depo = new Depo(durum, kaynak, rastgele, (o) => this.depoOlaylari.push(o));
    this.hayatiHesapla();
    this.depo.duzelt();
    this.savasBaslat(durum.n);
  }

  private hayatiHesapla(): void {
    this.hayat = this.depo.hayat = genelBonus(this.durum.hayat, this.takili);
  }

  private get takili(): Kusanilan {
    return this.durum.kusanilan[this.durum.sinif] ?? {};
  }

  get seviye(): number {
    return seviyeBul(this.durum.tecrube[this.durum.sinif] ?? 0);
  }

  /** Özellikler, kaynaklar tek tek eklenerek: gemi, +eşya, +yetenek, +hayat ağacı. */
  private get basamaklar(): Ozellikler[] {
    const { hayat, takili } = this;
    const temel = seviyeOzellikleri(siniflar[this.durum.sinif], this.seviye);
    const esya = bonuslariTopla(esyaBonuslari(takili), setBonuslari(takili));
    const yetenek = bonuslariTopla(esya, pasifBonuslari(this.yetenek));
    const hepsi = bonuslariUygula(temel, bonuslariTopla(yetenek, hayatOzellikleri(hayat)));
    return [temel, bonuslariUygula(temel, esya), bonuslariUygula(temel, yetenek), hepsiniArtir(hepsi, hayat.tumOzellikler, hayat.guc)];
  }

  /** Her özelliğin dört kaynaktan aldığı pay, toplamları özelliğin kendisidir. */
  get kaynaklar(): Record<keyof Ozellikler, number[]> {
    const b = this.basamaklar;
    return Object.fromEntries((Object.keys(b[0]!) as (keyof Ozellikler)[]).map((ad) => [ad, b.map((o, i) => o[ad] - (i ? b[i - 1]![ad] : 0))])) as Record<keyof Ozellikler, number[]>;
  }

  get ozellikler(): Ozellikler {
    return this.basamaklar[3]!;
  }

  get yetenek(): YetenekDurumu {
    return (this.durum.yetenek[this.durum.sinif] ??= bosYetenek());
  }

  get yetenekFazla(): boolean {
    return harcananPuan(this.yetenek) > this.seviye;
  }

  /** 2. yuvayı hayat ağacının kökü açar. */
  get acikYuva(): number {
    return seviyesi(this.durum.hayat, 'kok') > 0 ? YETENEK_YUVASI : 1;
  }

  /** Eşya ya da yetenek değişince süren savaşa hemen yansır. */
  gucuYenile(): void {
    this.hayatiHesapla();
    this.savas.ozellikGuncelle(this.ozellikler);
    this.savas.yetenekleriKur(this.savasYetenekleri());
    this.av?.ozellikGuncelle(this.ozellikler);
    this.av?.yetenekleriKur(this.savasYetenekleri());
    this.savasiAyarla();
  }

  private savasYetenekleri() {
    const { puan, yuvalar } = this.yetenek;
    return { ...savasYetenekleri(agac(this.durum.sinif), { puan, yuvalar: yuvalar.slice(0, this.acikYuva) }), kurallar: siniflar[this.durum.sinif].kurallar as SinifKurallari };
  }

  yetenekArtir(id: Yetenek): Sonuc {
    const y = this.yetenek;
    const engel = artirmaEngeli(agac(this.durum.sinif), y, id, this.seviye);
    if (engel) return { tamam: false, hata: engel };
    y.puan[id] = (y.puan[id] ?? 0) + 1;
    // İlk açılan aktif boş yuvaya kendiliğinden girer, yeni oyuncu yeteneksiz kalmaz.
    if (agacAktifleri(agac(this.durum.sinif)).includes(id as Aktif) && !y.yuvalar.includes(id as Aktif)) {
      const bos = y.yuvalar.findIndex((a, i) => a === null && i < this.acikYuva);
      if (bos >= 0) y.yuvalar[bos] = id as Aktif;
    }
    this.gucuYenile();
    return { tamam: true };
  }

  /** Bütün puanlar altın karşılığında geri alınır. */
  yetenekSifirla(): Sonuc {
    const { durum } = this;
    const y = this.yetenek;
    if (harcananPuan(y) === 0) return { tamam: false, hata: 'hata.puanVerilmedi' };
    const bedel = sifirlamaBedeli(y, this.seviye, this.hayat.iadeUcreti);
    if (durum.altin < bedel) return { tamam: false, hata: 'hata.altinYetmez' };
    durum.altin -= bedel;
    Object.assign(y, bosYetenek());
    this.gucuYenile();
    return { tamam: true };
  }

  /** `id` null ise yuva boşalır. Başka yuvadaki yetenek seçilirse yer değiştirirler. */
  yetenekKusan(yuva: number, id: Aktif | null): Sonuc {
    const y = this.yetenek;
    if (!Number.isInteger(yuva) || yuva < 0 || yuva >= this.acikYuva) return { tamam: false, hata: 'hata.yuvaKilitli' };
    if (id !== null && !(agacAktifleri(agac(this.durum.sinif)).includes(id) && y.puan[id])) {
      return { tamam: false, hata: 'hata.yetenekAcilmadi' };
    }
    const eski = id === null ? -1 : y.yuvalar.indexOf(id);
    if (eski >= 0) y.yuvalar[eski] = y.yuvalar[yuva]!;
    y.yuvalar[yuva] = id;
    this.gucuYenile();
    return { tamam: true };
  }

  /** Hayat ağacında bir seviye alır. Geri alınamaz. */
  dugumAl(id: string): Sonuc {
    const { durum } = this;
    const engel = kosulEngeli(durum.hayat, id);
    if (engel) return { tamam: false, hata: engel };
    const { oz, altin } = dugumBedeli(id);
    if (durum.yasamOzu < oz) return { tamam: false, hata: 'hata.ozYetmez' };
    if (durum.altin < altin) return { tamam: false, hata: 'hata.altinYetmez' };
    durum.yasamOzu -= oz;
    durum.altin -= altin;
    durum.hayat[id] = seviyesi(durum.hayat, id) + 1;
    if (id === 'kok') {
      // Yeni açılan yuvaya, puan verilmiş ama takılmamış ilk aktif girer.
      const y = this.yetenek;
      const bekleyen = agacAktifleri(agac(durum.sinif)).find((x) => y.puan[x] && !y.yuvalar.includes(x));
      if (bekleyen) y.yuvalar[1] ??= bekleyen;
    }
    this.gucuYenile();
    return { tamam: true };
  }

  /** Yeni tur: eşyalar altına çevrilir, ilerleme sıfırlanır. Geri alınamaz. */
  async resetle(): Promise<Sonuc<{ altin: number }>> {
    const { durum } = this;
    if (!resetAcik(durum)) return { tamam: false, hata: 'hata.resetKilitli' };
    const sonuc = await this.depo.hepsiniBozdur(() => {
      yeniTur(durum, this.hayat);
      this.av = null;
      this.hayatiHesapla();
      this.savasBaslat(0);
    });
    if (!sonuc.tamam) this.gucuYenile(); // Yarıda kaldıysa giden eşyaların gücü de gider
    return sonuc;
  }

  bolumeGit(n: number): void {
    this.savasBaslat(Galaksi2.var(n) && galaksi2Acik(this.durum) ? n : Math.max(0, Math.min(n, BOLUM_SAYISI - 1)));
  }

  /** Haritadan seçim: yalnızca ulaşılmış bölümlere gidilir. */
  bolumSec(n: number): Sonuc {
    if (!bolumAcik(this.durum, n)) return { tamam: false, hata: 'hata.bolumKilitli' };
    this.bolumeGit(n);
    return { tamam: true };
  }

  destekGelistir(d: Destek): Sonuc {
    const { durum } = this;
    const seviye = durum.destekSeviye[d];
    if (seviye >= DESTEK_EN_YUKSEK) return { tamam: false, hata: 'hata.enYuksek' };
    const { altin, disli } = destekBedeli(seviye, this.hayat.destekMaliyeti);
    if (durum.altin < altin) return { tamam: false, hata: 'hata.altinYetmez' };
    if ((durum.materyal.disli ?? 0) < disli) return { tamam: false, hata: 'hata.disliYetmez' };
    durum.altin -= altin;
    durum.materyal.disli! -= disli;
    durum.destekSeviye[d]++;
    this.gucuYenile();
    return { tamam: true };
  }

  /** Hurdacının saati (ms), bilinmiyorsa null: o zaman tezgâh yenilenmez. */
  hurdaciSaati: () => number | null = () => null;
  /** Pazar DLC'si: günde daha çok satış, daha az vergi. Alışı etkilemez. */
  pazarAcik = false;
  /** En yüksek seviyeli gemi: fiyatlar ve tezgâhtaki silah onundur. */
  private get enIyiGemi(): { sinif: Sinif; seviye: number } {
    return SINIFLAR.filter((s) => this.oynanabilir(s)).map((sinif) => ({ sinif, seviye: seviyeBul(this.durum.tecrube[sinif] ?? 0) })).reduce((a, b) => (b.seviye > a.seviye ? b : a));
  }
  private get hurdaciYeni(): boolean {
    const { tezgah, goruldu } = this.durum.hurdaci;
    const an = this.hurdaciSaati();
    return !goruldu || (tezgah !== null && an !== null && hurdaciHaftasi(an) > tezgah.hafta);
  }
  /** Ekran açıkken çağrılır: ilk açılışta ve yeni haftada tezgâhı kurar. */
  hurdaciyaBak(): void {
    const { hurdaci } = this.durum;
    const enYuksek = enIleriBolum(this.durum);
    const an = this.hurdaciSaati();
    if (an === null) return;
    const hafta = hurdaciHaftasi(an);
    if (!hurdaci.tezgah || hafta > hurdaci.tezgah.hafta) {
      const { sinif, seviye } = this.enIyiGemi;
      hurdaci.tezgah = tezgahKur(hafta, { enYuksek, sv: seviye, silahlar: siniflar[sinif] }, this.rastgele, hurdaci.tezgah?.firsat);
    }
    if (hurdaciGunu(an) > hurdaci.gun) Object.assign(hurdaci, { gun: hurdaciGunu(an), satilan: [] });
    hurdaci.goruldu = true;
  }
  /** Altın ve ürün birlikte değişir, ardından kayıt tek dosyaya yazılır. */
  hurdacidanAl(a: Alim): Sonuc {
    const { durum, depo } = this;
    this.hurdaciyaBak(); // Hafta tam bu sırada dönmüş olabilir
    const { tezgah } = durum.hurdaci;
    if (depo.islem) return { tamam: false, hata: 'hata.bekle' };
    if (!tezgah || a.hafta !== tezgah.hafta) return { tamam: false, hata: 'hata.tezgahYenilendi' };
    if ('esya' in a) {
      const yer = tezgah.esyalar[a.esya];
      if (!yer || yer.alindi) return { tamam: false, hata: 'hata.islemOlmadi' };
      const altin = esyaFiyati(tezgah, a.esya);
      if (durum.altin < altin) return { tamam: false, hata: 'hata.altinYetmez' };
      if (depo.cantaDolu) return { tamam: false, hata: 'hata.cantadaYerAc' };
      durum.altin -= altin;
      yer.alindi = true;
      durum.canta.push({ ...yer.esya });
    } else {
      if (!HURDA_URUNLERI.includes(a.urun)) return { tamam: false, hata: 'hata.islemOlmadi' };
      const kalan = kalanStok(tezgah, a.urun);
      if (kalan < 1 || a.kalan !== kalan) return { tamam: false, hata: 'hata.bekle' };
      const altin = urunFiyati(tezgah, a.urun);
      if (durum.altin < altin) return { tamam: false, hata: 'hata.altinYetmez' };
      const { adet } = hurdaci.materyal[a.urun];
      durum.altin -= altin;
      tezgah.alinan[a.urun]++;
      if (a.urun === 'yasamOzu') durum.yasamOzu += adet;
      else materyalEkle(durum.materyal, { [a.urun === 'kart' ? tezgah.kart : a.urun]: adet });
    }
    depo.duzelt();
    return { tamam: true };
  }
  /** Haftanın seviyesi ile şimdikinden düşük olanı: terfiden sonra eski yüksek fiyattan satılamaz. */
  private satisSv(tezgah: Tezgah): number {
    return Math.min(tezgah.sv, this.enIyiGemi.seviye);
  }
  /** Gelen altına hiçbir altın bonusu eklenmez, kazanılan altın istatistiğine de sayılmaz. */
  hurdaciyaSat({ hafta, sira, ad, adet }: Satis): Sonuc<{ altin: number }> {
    const { durum, depo } = this;
    this.hurdaciyaBak(); // Hafta ya da gün tam bu sırada dönmüş olabilir
    const { tezgah, satilan } = durum.hurdaci;
    if (depo.islem) return { tamam: false, hata: 'hata.bekle' };
    if (!tezgah || hafta !== tezgah.hafta) return { tamam: false, hata: 'hata.tezgahYenilendi' };
    if (!SATILABILIR.includes(ad) || !Number.isInteger(adet) || adet < 1 || adet > yuvaAdedi(ad)) return { tamam: false, hata: 'hata.islemOlmadi' };
    if (satilan.length >= satisHakki(this.pazarAcik)) return { tamam: false, hata: 'hurdaci.hakBitti' };
    if (sira !== satilan.length) return { tamam: false, hata: 'hata.bekle' };
    const elde = durum.materyal[ad] ?? 0;
    if (elde < adet) return { tamam: false, hata: 'hata.materyalYetmez' };
    const altin = satisTutari(ad, adet, this.satisSv(tezgah), this.pazarAcik).alacak;
    durum.materyal[ad] = elde - adet;
    satilan.push({ ad, adet });
    durum.altin += altin;
    return { tamam: true, altin };
  }
  hurdaciGoruntusu(): HurdaciGoruntusu | null {
    const { tezgah, satilan, gun } = this.durum.hurdaci;
    if (!tezgah) return null;
    const an = this.hurdaciSaati();
    const kalan = (son: number) => (an === null ? null : Math.max(0, Math.ceil((son - an) / 60_000)));
    return {
      tezgah, satilan, pazar: this.pazarAcik, satisSv: this.satisSv(tezgah), kalanDk: kalan(haftaSonu(tezgah.hafta)), satisDk: kalan(gunSonu(gun)),
    };
  }

  /** Sahip olunan DLC sınıfları. Neye sahip olunduğunu yalnızca `src/pencere/dlc.ts` bilir. */
  private dlcSiniflari: readonly Sinif[] = [];
  oynanabilir(sinif: Sinif): boolean {
    return siniflar[sinif].acik && (!siniflar[sinif].dlc || this.dlcSiniflari.includes(sinif));
  }
  /** Sahiplik değişince çağrılır. Sahipliği biten sınıf Avcı'ya döner, ilerlemesi saklanır. */
  dlcAyarla(sahip: readonly Sinif[]): void {
    this.dlcSiniflari = sahip;
    this.depo.silahlar = SINIFLAR.filter((s) => this.oynanabilir(s)).map((s) => siniflar[s]);
    if (!this.oynanabilir(this.durum.sinif)) this.sinifSec('avci');
  }

  /**
   * Başka sınıfa geçer. Sınıf kaldığı bölümden, ilk kez oynanıyorsa seviyesine uygun bölümden başlar.
   * Kapalıyken kazanç, yeni gemi bir bölüm geçene kadar durur: zayıf gemi güçlünün kazancını almasın.
   */
  sinifSec(sinif: Sinif): Sonuc {
    const { durum } = this;
    if (!Object.hasOwn(siniflar, sinif) || !this.oynanabilir(sinif)) return { tamam: false, hata: 'hata.islemOlmadi' };
    if (sinif === durum.sinif) return { tamam: true };
    durum.sinifBolumu[durum.sinif] = durum.n;
    durum.sinif = sinif;
    durum.kararli = null;
    this.hayatiHesapla();
    this.savasBaslat(durum.sinifBolumu[sinif] ?? Math.min(durum.n, BOLUM_SAYISI - 1, Math.floor(beklenenBolum(this.seviye))));
    if (this.av) this.avKur();
    return { tamam: true };
  }

  /** Yeni seçim, bölümün baştan başlamasıyla geçerli olur. */
  destekSec(secim: DestekSecimi): void {
    this.durum.destekler = secim;
    this.savasBaslat(this.durum.n);
    if (this.av) this.avKur();
  }

  /** Oyun kapalıyken ya da bilgisayar uykudayken geçen süreyi işler. */
  zamaniIsle(simdi: number): OyunOlayi[] {
    haftayiIsle(this.durum.istatistik, simdi);
    const kazanc = kapaliKazancHesapla(this.durum, simdi, this.rastgele);
    this.durum.sonZaman = Math.max(this.durum.sonZaman, simdi);
    if (kazanc) kazanc.altin *= 1 + this.filoBilgisi.altin;
    return kazanc ? [...this.kazan(kazanc), { tur: 'kapaliKazanc', kazanc }] : [];
  }

  ilerle(dt: number): OyunOlayi[] {
    const { savas, durum, depo } = this;
    depo.ilerle(dt);
    const depodan = this.depoOlaylari;
    this.depoOlaylari = [];
    if (this.kapi) return [...depodan, ...this.kapiIlerle(this.kapi, dt)];
    if (this.dunya) return [...depodan, ...this.dunyaIlerle(this.dunya, dt)];
    if (this.av) return [...depodan, ...this.avIlerle(this.av, dt)];
    if (this.etkinlik) return depodan;
    if (savas.sonuc !== 'suruyor') {
      this.ara += dt;
      if (this.ara >= this.bolumArasi) {
        if (durum.kal) this.bolumeGit(durum.n);
        else this.bolumeGit(savas.sonuc === 'kazandi' ? sonrakiBolum(durum, durum.n) : yenilgiBolumu(durum.n, veri.yenilgideGeri - this.hayat.yenilgiGeri));
      }
      return depodan;
    }
    const savastan = savas.ilerle(dt);
    const yagma = durum.korsan.yagma > 0 ? 1 + korsanVerisi.magaza.yagma.kat : 1; // Yağma Kartı yalnızca burada işler ve azalır
    durum.korsan.yagma = Math.max(0, durum.korsan.yagma - dt);
    const olaylar: OyunOlayi[] = [...depodan, ...savastan, ...this.korsanSandigiAc()];
    for (const olay of savastan) {
      if (olay.tur === 'vurus' && olay.hedef > OYUNCU && !olay.yanma) vurusIsle(durum.istatistik, durum.sinif, olay.hasar);
      if (olay.tur !== 'olum' || !olay.tip || olay.odulsuz) continue;
      this.oldurmeSay(olay.tip);
      const kazanc = oldurmeKazanci(durum.n, olay.odulTipi ?? olay.tip, this.rastgele, durum.reset, this.hayat, savas.yagma, olay.pay);
      kazanc.altin *= (1 + this.filoBilgisi.altin) * yagma;
      kazanc.tecrube *= yagma;
      olaylar.push(...this.kazan(kazanc), { tur: 'altin', miktar: kazanc.altin });
      if (olay.tip === 'ortaboss' || olay.tip === 'boss') {
        if (this.bossOdulu(olay.tip) && (durum.n + 1) % ZORLUK_BOLUMU === 0) {
          if (durum.n === BOLUM_SAYISI - 1) {
            if (galaksi2Acik(durum)) {
              Galaksi2.ac(durum.galaksi2);
              olaylar.push({ tur: 'galaksiAcildi' });
            } else if (resetAcik(durum)) olaylar.push({ tur: 'turBitti' });
          } else {
            durum.enYuksek = Math.max(durum.enYuksek, durum.n + 1); // "Bu bölümde kal" açıkken de zorluk açılır
            olaylar.push({ tur: 'zorlukAcildi', zorluk: bolumBul(durum.n + 1).zorluk });
          }
        }
        const { yer } = bolumBul(durum.n);
        if (!yer || Galaksi2.gezegenHali(durum.galaksi2, yer.gezegen) === 'enkaz') depo.sandikDene('boss');
      }
      if (olay.sonuncu && (olay.odulTipi === 'ortaboss' || olay.odulTipi === 'boss')) {
        this.bossOdulu(olay.odulTipi); // 2. galakside orta ve ana bossun yerini kalabalık son dalga tutar
        depo.sandikDene('boss');
      }
      if (!olay.odulTipi || olay.sonuncu) depo.sandikDene('normal'); // Kalabalık dalga tek boss sayılır
    }
    if (this.savas.bitti('kazandi')) {
      durum.kararli = { n: durum.n, sure: savas.sure + this.bolumArasi };
      const { yer } = bolumBul(durum.n);
      if (yer && gezegenSavasiMi({ yer }) && Galaksi2.gezegenHali(durum.galaksi2, yer.gezegen) !== 'enkaz') {
        depo.sandikKoy('boss'); // İlk zaferde kesin gelir
        olaylar.push({ tur: 'gezegenYokEdildi', gezegen: yer.gezegen });
      }
      if (Galaksi2.var(durum.n)) Galaksi2.gec(durum.galaksi2, durum.n);
      ekle(durum.istatistik, 'gecilen', 1);
    }
    return olaylar;
  }

  private bildirimler: Bildirimler = { envanter: 0, yetenek: 0, hayat: 0, uretim: 0, dunya: 0, karaDelik: 0, filo: 0, hurdaci: 0 };
  private menuBilgisi: MenuBilgisi = { dunya: null, karaDelik: null };
  private bildirimAni = -Infinity;
  /** Saniyede iki kez sayılır, her adımda bütün çanta taranmaz. */
  private bildirimSay(): Bildirimler {
    const { durum } = this;
    const { oynanan } = durum.sayac;
    if (oynanan - this.bildirimAni < 0.5) return this.bildirimler;
    this.bildirimAni = oynanan;
    this.menuBilgisi = { dunya: this.menuKaynagi.dunya(), karaDelik: this.menuKaynagi.karaDelik() };
    return (this.bildirimler = {
      envanter: Math.min(durum.yeniEsya, cantadakiler(durum.canta).length),
      yetenek: harcanabilirPuan(agac(durum.sinif), this.yetenek, this.seviye),
      hayat: DUGUMLER.filter(({ id }) => {
        const { oz, altin } = dugumBedeli(id);
        return durum.yasamOzu >= oz && durum.altin >= altin && !kosulEngeli(durum.hayat, id);
      }).length,
      uretim: birlestirmeSayisi(durum.canta),
      hurdaci: Number(this.hurdaciYeni),
      dunya: this.dunyaBilgisi.hak,
      karaDelik: this.kapiBilgisi.hak,
      filo: this.filoBilgisi.bildirim,
    });
  }

  goruntu(): Goruntu {
    const { durum, dunya, kapi, av } = this;
    const s = kapi?.savas ?? dunya?.savas ?? av ?? this.savas;
    return {
      savasNo: this.savasNo,
      n: durum.n,
      ...savasGoruntusu(s, kapi ? [] : dunya?.destekler ?? durum.destekler),
      ...(this.etkinlik && !dunya && !kapi && { dusmanlar: [], mermiler: [], boss: null, bossDurumlari: [], etkinSkiller: [], isaretli: null }),
      etkinlik: kapi ? null : dunya ? this.dunyaGoruntusu(dunya) : this.etkinlik,
      sinif: (kapi ?? dunya)?.sinif ?? durum.sinif,
      yuvalar: (kapi ?? dunya)?.yuvalar ?? this.yuvaGoruntusu,
      iz: this.dunyaBilgisi.iz,
      av: av?.av?.goruntu(durum.korsan.para, this.korsanDlc) ?? null,
      korsanIzi: durum.korsan.kalici.includes('iz'), korsanKaplamasi: durum.korsan.kalici.includes('kaplama'),
      seviye: this.seviye,
      seviyeYolu: seviyeYolu(durum.tecrube[durum.sinif] ?? 0),
      altin: durum.altin,
      sandiklar: { normal: durum.sandiklar.normal.length, boss: durum.sandiklar.boss.length },
      sandikDolu: { normal: durum.sandiklar.normal.length >= this.depo.sinir('normal'), boss: durum.sandiklar.boss.length >= this.depo.sinir('boss') },
      cantaDolu: this.depo.cantaDolu,
      terfi: resetAcik(durum) ? durum.reset + 1 : null,
      bildirimler: this.bildirimSay(),
      menu: this.menuBilgisi,
    };
  }

  private kazan(k: Kazanc): OyunOlayi[] {
    const { durum } = this;
    const once = this.seviye;
    durum.altin += k.altin;
    ekle(durum.istatistik, 'altin', k.altin);
    materyalEkle(durum.materyal, k.materyal);
    durum.tecrube[durum.sinif] = Math.min(
      (durum.tecrube[durum.sinif] ?? 0) + k.tecrube,
      seviyeEsigi(EN_YUKSEK_SEVIYE),
    );
    const sonra = this.seviye;
    if (sonra === once) return [];
    durum.yasamOzu += (sonra - once) * ekonomi.seviyeOzu;
    this.gucuYenile();
    return [{ tur: 'seviye', seviye: sonra }];
  }

  private oldurmeSay(tip: DusmanTipi): void {
    const { istatistik, n, sinif } = this.durum;
    if (tip !== 'miniboss' && tip !== 'ortaboss' && tip !== 'boss') return ekle(istatistik, 'dusman', 1);
    ekle(istatistik, 'boss', 1);
    if (tip !== 'boss' || n !== BOLUM_SAYISI - 1) return;
    const r = rekor(istatistik, sinif);
    r.hizliBoss = Math.min(r.hizliBoss ?? Infinity, Math.round(this.savas.bossSuresi * 1000));
  }

  /** Savaş bitince sonrakine kadar geçen süre. Patlayan gezegenin parçaları izlenir. */
  private get bolumArasi(): number {
    return this.savas.sonuc === 'kazandi' && gezegenSavasiMi(bolumBul(this.durum.n)) ? gezegenVerisi.sonra : veri.bolumArasi;
  }

  /** Orta ve ana boss: turdaki ilk yenilişte kesin ödül, sonrakilerde şansla Veri Kartı. İlk yenilişse true döner. */
  private bossOdulu(tip: 'ortaboss' | 'boss'): boolean {
    const { durum } = this;
    const odul = ekonomi.boss[tip];
    const ilk = bolumBul(durum.n).tur === tip && !durum.yenilenBosslar.includes(durum.n);
    if (ilk) {
      durum.yenilenBosslar.push(durum.n);
      durum.yasamOzu += odul.ilkOz;
    }
    const kart = ilk && odul.ilkKart > 0 ? odul.ilkKart : this.rastgele() < odul.kartSansi * (1 + this.depo.hayat.veriKarti) ? 1 : 0;
    for (let i = 0; i < kart; i++) materyalEkle(durum.materyal, { [kartSec(bolumBul(durum.n).zorluk, this.rastgele)]: 1 });
    return ilk;
  }

  /** Yıldız Yiyen'i açar, `null` normal savaşa döner. */
  etkinligiAc(etkinlik: EtkinlikGoruntusu | null): void {
    this.etkinlik = etkinlik;
    if (etkinlik) this.av = null;
    this.savasNo++;
  }

  private get yuvaGoruntusu(): Goruntu['yuvalar'] {
    return Array.from({ length: YETENEK_YUVASI }, (_, i) => {
      const id = this.yetenek.yuvalar[i];
      return i >= this.acikYuva ? 'kilitli' : id ? { id, seviye: this.yetenek.puan[id] ?? 0 } : null;
    });
  }

  /** Yıldız Yiyen'e 90 saniyelik saldırı. Normal savaş bekler, altın, tecrübe ve sandık gelmez. */
  dunyaBaslat(boss: DunyaBossu, asama: number): void {
    const { durum } = this;
    // Bossun saldırısı oyuncunun ulaştığı en yüksek bölüme göredir: herkes savaşın çoğunda ayakta kalabilsin
    const savas = new Savas(enIleriBolum(durum), this.ozellikler, this.rastgele, durum.destekler, this.savasYetenekleri(), durum.reset, boss);
    savas.destekSeviyeleri = { ...durum.destekSeviye };
    savas.hayat = this.hayat;
    savas.ekipman = ekipmanEtkisi(this.takili);
    this.av = null;
    this.dunya = { savas, asama, sinif: durum.sinif, destekler: durum.destekler, yuvalar: this.yuvaGoruntusu, ara: 0 };
    this.savasNo++;
  }
  /** Kara Delik Geçidi'ne giriş: yalnızca ana gemi savaşır, destekler gelmez. Altını giriş bitince sunucuyla birlikte verilir. */
  kapiBaslat(dalga: number, ekler: KapiEkleri = { guc: null, kural: null }): void {
    const { durum } = this;
    const savas = new Savas(durum.n, kapiOzellikleri(this.ozellikler, ekler), this.rastgele, [], this.savasYetenekleri(), durum.reset, null, { dalga, ...ekler });
    savas.hayat = this.hayat;
    savas.ekipman = ekipmanEtkisi(this.takili);
    // #yonetici
    savas.olumsuz = this.admin.olumsuz;
    // #son
    this.av = null;
    this.kapi = { savas, sinif: durum.sinif, yuvalar: this.yuvaGoruntusu, ara: 0 };
    this.savasNo++;
  }
  /** Korsan avına çıkar. Sıradaki geminin süresi her çıkışta baştan çekilir. */
  avBaslat(): Sonuc {
    if (this.kapi || this.dunya || this.etkinlik) return { tamam: false, hata: 'hata.islemOlmadi' };
    this.avKur();
    return { tamam: true };
  }
  private avKur(): void {
    const { durum } = this;
    this.av = new Savas(durum.n, this.ozellikler, this.rastgele, durum.destekler, this.savasYetenekleri(), durum.reset, null, null, () => ({ sinif: durum.sinif, seviye: this.seviye }));
    this.savasiAyarla();
    this.savasNo++;
  }
  /** Avdan çıkar, normal savaş kaldığı yerden sürer. Sahnedeki gemi kaçmış sayılır. */
  avdanCik(): Sonuc {
    if (this.av) {
      this.av = null;
      this.savasNo++;
    }
    return { tamam: true };
  }
  private avKazanci: { an: number; para: number }[] = [];
  private avIlerle(savas: Savas, dt: number): OyunOlayi[] {
    const olaylar: OyunOlayi[] = savas.ilerle(dt);
    const { korsan } = this.durum;
    korsan.sure += dt;
    for (const o of olaylar) {
      if (o.tur === 'korsanKacti') korsan.kacan++;
      if (o.tur !== 'korsanPatladi') continue;
      // Bir saatte olamayacak kadar para sayılmaz
      const an = this.durum.sayac.oynanan;
      this.avKazanci = this.avKazanci.filter((k) => an - k.an < 3600);
      if (this.avKazanci.reduce((t, k) => t + k.para, o.para) > korsanVerisi.saatlikSinir) continue;
      this.avKazanci.push({ an, para: o.para });
      korsan.para += o.para;
      korsan.toplam += o.para;
      korsan.avlar[o.gemi]++;
      if (o.gemi === 'amiral') korsan.sandik++;
    }
    return [...olaylar, ...this.korsanSandigiAc()];
  }
  /** Amiral Gemisi'nin sandığı hemen açılır, çantada yer yoksa yer açılana kadar bekler. */
  private korsanSandigiAc(): OyunOlayi[] {
    const { durum, depo } = this;
    if (durum.korsan.sandik < 1 || depo.islem || depo.cantaDolu) return [];
    durum.korsan.sandik--;
    const esya = korsanSandigi('korsanSandigi', this.korsanSeviyesi, depo.silahlar ?? [siniflar[durum.sinif]], this.rastgele);
    durum.canta.push(esya);
    durum.yeniEsya++;
    depo.duzelt();
    return [{ tur: 'korsanEsyasi', esya }];
  }
  private get korsanSeviyesi(): number {
    return korsanEsyaSeviyesi(enIleriBolum(this.durum), this.enIyiGemi.seviye);
  }
  /** Yeni haftada stok dolar. Saat Hurdacı'nınkidir, bilinmiyorsa null döner. */
  private korsanHaftasi(): number | null {
    const an = this.hurdaciSaati();
    if (an === null) return null;
    const { korsan } = this.durum;
    if (hurdaciHaftasi(an) > korsan.hafta) Object.assign(korsan, { hafta: hurdaciHaftasi(an), alinan: yeniStok() });
    return an;
  }
  korsanGoruntusu(): KorsanGoruntusu {
    const an = this.korsanHaftasi();
    const { korsan } = this.durum;
    // Saniyeler pencereyi her adımda yeniden çizdirmesin
    return { ...korsan, sure: Math.floor(korsan.sure / 60) * 60, yagma: Math.ceil(korsan.yagma / 60) * 60, avda: this.av !== null, kalanDk: an === null ? null : Math.max(0, Math.ceil((haftaSonu(korsan.hafta) - an) / 60_000)), esyaSeviyesi: this.korsanSeviyesi };
  }
  /** Para ve ürün birlikte değişir. Sandık alınınca hemen açılır, sandık sınırına sayılmaz. */
  korsandanAl(a: KorsanAlimi): Sonuc<{ esya?: Esya }> {
    const { durum, depo } = this;
    const { korsan } = durum;
    const hata = (h: Anahtar) => ({ tamam: false, hata: h }) as const;
    if (depo.islem) return hata('hata.bekle');
    const kalici = KALICI_URUNLER.find((u) => u === a.urun);
    if (kalici) {
      if (korsan.kalici.includes(kalici)) return hata('hata.bekle');
      if (korsan.para < korsanFiyati(kalici)) return hata('hata.korsanParasi');
      korsan.para -= korsanFiyati(kalici);
      korsan.kalici.push(kalici);
      return { tamam: true };
    }
    const urun = HAFTALIK_URUNLER.find((u) => u === a.urun);
    if (!urun || !('kalan' in a)) return hata('hata.islemOlmadi');
    if (this.korsanHaftasi() === null) return hata('hurdaci.baglantiYok');
    const kalan = korsanStogu(korsan, urun);
    if (kalan < 1 || a.kalan !== kalan) return hata('hata.bekle');
    if (korsan.para < korsanFiyati(urun)) return hata('hata.korsanParasi');
    let esya: Esya | undefined;
    if (urun === 'korsanSandigi' || urun === 'amiralSandigi' || urun === 'setParcasi') {
      if (depo.cantaDolu) return hata('hata.cantadaYerAc');
      if (urun !== 'setParcasi') esya = korsanSandigi(urun, this.korsanSeviyesi, depo.silahlar ?? [siniflar[durum.sinif]], this.rastgele);
      else if (a.yuva && YUVALAR.includes(a.yuva)) esya = korsanParcasi(a.yuva, this.korsanSeviyesi, siniflar[durum.sinif], this.rastgele);
      else return hata('hata.islemOlmadi');
      durum.canta.push(esya);
    } else if (urun === 'yasamOzu') durum.yasamOzu++;
    else if (urun === 'veriKarti') materyalEkle(durum.materyal, { [kartSec(bolumBul(enIleriBolum(durum)).zorluk, this.rastgele)]: 1 });
    else korsan.yagma += korsanVerisi.magaza.yagma.saat * 3600;
    korsan.para -= korsanFiyati(urun);
    korsan.alinan[urun]++;
    depo.duzelt();
    return { tamam: true, ...(esya && { esya }) };
  }
  private kapiIlerle(k: KapiGirisi, dt: number): OyunOlayi[] {
    if (k.savas.sonuc === 'suruyor') return k.savas.ilerle(dt);
    if ((k.ara += dt) < DUNYA_ARASI) return [];
    this.kapi = null;
    this.savasNo++;
    this.kapiBitti(k.savas);
    return [];
  }
  private dunyaIlerle(d: DunyaSaldirisi, dt: number): OyunOlayi[] {
    if (d.savas.sonuc === 'suruyor') return d.savas.ilerle(dt);
    if ((d.ara += dt) < DUNYA_ARASI) return [];
    this.dunya = null;
    this.savasNo++;
    this.dunyaBitti(d.savas);
    return [];
  }
  private dunyaGoruntusu({ savas, asama }: DunyaSaldirisi): EtkinlikGoruntusu {
    const [boss] = savas.dusmanlar;
    return { asama, can: boss ? boss.can / boss.enCokCan : 0, sure: savas.kalanSure / yildizYiyen.savas.sure, saldiri: { hasar: savas.titan?.hasar ?? 0, kalan: savas.kalanSure } };
  }

  private savasBaslat(n: number): void {
    const { durum } = this;
    durum.n = n;
    if (!Galaksi2.var(n)) durum.enYuksek = Math.max(durum.enYuksek, n);
    this.ara = 0;
    this.savasNo++;
    this.savas = new Savas(n, this.ozellikler, this.rastgele, durum.destekler, this.savasYetenekleri(), durum.reset);
    this.savasiAyarla();
  }

  /** Sıralama rekorları: seviye, bölüm ve güç. */
  private rekoruYenile(): void {
    const { durum } = this;
    const r = rekor(durum.istatistik, durum.sinif);
    r.seviye = Math.max(r.seviye, this.seviye);
    r.bolum = Math.max(r.bolum, bolumPuani(durum.n));
    r.guc = Math.max(r.guc, gemiGucu(this.ozellikler));
  }

  private savasiAyarla(): void {
    this.rekoruYenile();
    // #yonetici
    this.savas.olumsuz = this.admin.olumsuz;
    // #son
    for (const s of this.av ? [this.savas, this.av] : [this.savas]) {
      s.destekSeviyeleri = this.durum.destekSeviye;
      s.hayat = this.hayat;
      s.ekipman = ekipmanEtkisi(this.takili);
    }
  }
}
