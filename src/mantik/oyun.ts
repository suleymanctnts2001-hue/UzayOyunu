import ekonomi from '../veri/ekonomi.json';
import veri from '../veri/savas.json';
import siniflar from '../veri/siniflar.json';
import { BOLUM_SAYISI, bolumBul, yenilgiBolumu, ZORLUK_BOLUMU } from './bolum';
import { DESTEK_EN_YUKSEK, destekBedeli, type Destek, type DestekSecimi } from './destek';
import { ekle, gemiGucu, haftayiIsle, rekor, vurusIsle } from './istatistik';
// #gelistirici
import { yeniAdmin, type AdminDurumu } from './admin';
// #son
import { Depo, type Sonuc } from './depo';
import type { SteamCekme } from './steamCekme';
// #gelistirici
import type { SahteSteam } from './sahteSteam';
// #son
import type { BossGoruntusu } from './bossSavasi';
import { materyalEkle, oldurmeKazanci, seviyeBul, seviyeEsigi, seviyeYolu, type Kazanc } from './ekonomi';
import { ekipmanEtkisi, genelBonus, setBonuslari } from './ekipman';
import { esyaBonuslari, type Kusanilan, type SandikTuru } from './esya';
import type { EsyaKaynagi } from './esyaKaynagi';
import { bonuslariTopla, bonuslariUygula, hepsiniArtir, seviyeOzellikleri, type DusmanTipi, type Ozellikler, type Bonus } from './formuller';
import { DUGUMLER, dugumBedeli, hayatOzellikleri, kosulEngeli, seviyesi, type HayatBonusu } from './hayat';
import { kapaliKazancHesapla, type KapaliKazanc } from './kapaliKazanc';
import { beklenenBolum } from './gelisimProfili';
import { SINIFLAR, type OyunDurumu, type Sinif } from './kayit';
import type { Rastgele } from './rastgele';
import { resetAcik, yeniTur } from './reset';
import { birlestirmeSayisi } from './uretim';
import {
  agac, agacAktifleri, artirmaEngeli, bosYetenek, harcanabilirPuan, harcananPuan, pasifBonuslari, sifirlamaBedeli, savasYetenekleri, YETENEK_YUVASI,
  type Aktif, type Yetenek, type SinifKurallari, type YetenekDurumu,
} from './yetenek';
import { OYUNCU, Savas, type YetenekGoruntusu, type BossDurumu, type OyuncuDurumu, type Dusman, type Mermi, type SavasOlayi, type SavasSonucu } from './savas';

/** Çizim tarafına giden anlık görüntü. Düz veridir, süreçler arasında kopyalanabilir. */
export interface Goruntu {
  /** Her yeni savaşta artar, çizim eski savaşın kalıntılarını buna bakarak temizler. */
  savasNo: number;
  n: number;
  dalga: number;
  dalgaSayisi: number;
  sonuc: SavasSonucu;
  destekler: DestekSecimi;
  /** `destekler` sırasıyla kalan can oranı, 0 ise savaş dışı. */
  destekCanlari: number[];
  /** Canı bitenin dönmesine kalan saniye, yaşayanda 0. */
  destekDonusleri: number[];
  can: number;
  enCokCan: number;
  kalkan: number;
  dusmanlar: Pick<Dusman, 'sersem' | 'yanik' | 'zehir' | 'kalkan' | 'enCokKalkan' | 'ucus' | 'nisan' | 'atisaKalan' | 'id' | 'tip' | 'yuva' | 'can' | 'enCokCan' | 'giris'>[];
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
  /** Terfi hazırsa kazanılacak rütbenin sırası, değilse null. */
  terfi: number | null;
  bildirimler: Bildirimler;
}

/** Menü düğmelerindeki kırmızı sayılar. */
export interface Bildirimler {
  /** Envanter kapalıyken gelen eşya. */
  envanter: number;
  /** Harcanacak yetenek puanı. */
  yetenek: number;
  /** Şu an alınabilen hayat ağacı düğümü. */
  hayat: number;
  /** Yapılabilir birleştirme. */
  uretim: number;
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
  | { tur: 'zorlukAcildi'; zorluk: number };

/** Özellik = (temel + sabit) × (1 + oran) × (1 + genel). */
export interface OzellikDokumu {
  temel: number;
  sabit: number;
  oran: number;
  genel: number;
}

/** Savaşları arka arkaya yürütür, kazancı ve ilerlemeyi `durum` içinde tutar. */
export class Oyun {
  savas!: Savas;
  readonly depo: Depo;
  /** Steam'e Çek. Bağlantı kurulana kadar null. */
  steam: SteamCekme | null = null;
  // #gelistirici
  sahteSteam: SahteSteam | null = null;
  // #son
  // #gelistirici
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

  private gucKaynaklari(): { temel: Ozellikler; bonus: Bonus } {
    return {
      temel: seviyeOzellikleri(siniflar[this.durum.sinif], this.seviye),
      bonus: bonuslariTopla(esyaBonuslari(this.takili), setBonuslari(this.takili), pasifBonuslari(this.yetenek), hayatOzellikleri(this.hayat)),
    };
  }

  /** Ana özelliklerin nereden geldiği, ayrıntı ekranı için. */
  get dokum(): Record<'saldiri' | 'can' | 'savunma', OzellikDokumu> {
    const { temel, bonus } = this.gucKaynaklari();
    const genel = (1 + this.hayat.tumOzellikler) * (1 + this.hayat.guc) - 1;
    const bul = (ad: 'saldiri' | 'can' | 'savunma') => ({ temel: temel[ad], sabit: bonus[ad] ?? 0, oran: bonus[`${ad}Orani`] ?? 0, genel });
    return { saldiri: bul('saldiri'), can: bul('can'), savunma: bul('savunma') };
  }

  get ozellikler(): Ozellikler {
    const { hayat } = this;
    const { temel, bonus } = this.gucKaynaklari();
    const o = bonuslariUygula(temel, bonus);
    return hepsiniArtir(o, hayat.tumOzellikler, hayat.guc);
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
      this.hayatiHesapla();
      this.savasBaslat(0);
    });
    if (!sonuc.tamam) this.gucuYenile(); // Yarıda kaldıysa giden eşyaların gücü de gider
    return sonuc;
  }

  bolumeGit(n: number): void {
    this.savasBaslat(Math.max(0, Math.min(n, BOLUM_SAYISI - 1)));
  }

  /** Haritadan seçim: yalnızca ulaşılmış bölümlere gidilir. */
  bolumSec(n: number): Sonuc {
    if (!Number.isInteger(n) || n < 0 || n > this.durum.enYuksek) return { tamam: false, hata: 'hata.bolumKilitli' };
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
    this.savasBaslat(durum.sinifBolumu[sinif] ?? Math.min(durum.n, Math.floor(beklenenBolum(this.seviye))));
    return { tamam: true };
  }

  /** Yeni seçim, bölümün baştan başlamasıyla geçerli olur. */
  destekSec(secim: DestekSecimi): void {
    this.durum.destekler = secim;
    this.savasBaslat(this.durum.n);
  }

  /** Oyun kapalıyken ya da bilgisayar uykudayken geçen süreyi işler. */
  zamaniIsle(simdi: number): OyunOlayi[] {
    haftayiIsle(this.durum.istatistik, simdi);
    const kazanc = kapaliKazancHesapla(this.durum, simdi, this.rastgele);
    this.durum.sonZaman = Math.max(this.durum.sonZaman, simdi);
    return kazanc ? [...this.kazan(kazanc), { tur: 'kapaliKazanc', kazanc }] : [];
  }

  ilerle(dt: number): OyunOlayi[] {
    const { savas, durum, depo } = this;
    depo.ilerle(dt);
    const depodan = this.depoOlaylari;
    this.depoOlaylari = [];
    if (savas.sonuc !== 'suruyor') {
      this.ara += dt;
      if (this.ara >= veri.bolumArasi) {
        if (durum.kal) this.bolumeGit(durum.n);
        else this.bolumeGit(savas.sonuc === 'kazandi' ? durum.n + 1 : yenilgiBolumu(durum.n, veri.yenilgideGeri - this.hayat.yenilgiGeri));
      }
      return depodan;
    }
    const savastan = savas.ilerle(dt);
    const olaylar: OyunOlayi[] = [...depodan, ...savastan];
    for (const olay of savastan) {
      if (olay.tur === 'vurus' && olay.hedef > OYUNCU && !olay.yanma) vurusIsle(durum.istatistik, durum.sinif, olay.hasar);
      if (olay.tur !== 'olum' || !olay.tip || olay.odulsuz) continue;
      this.oldurmeSay(olay.tip);
      const kazanc = oldurmeKazanci(durum.n, olay.tip, this.rastgele, durum.reset, this.hayat, savas.yagma);
      olaylar.push(...this.kazan(kazanc), { tur: 'altin', miktar: kazanc.altin });
      if (olay.tip === 'ortaboss' || olay.tip === 'boss') {
        if (this.bossOdulu(olay.tip) && (durum.n + 1) % ZORLUK_BOLUMU === 0) {
          if (resetAcik(durum)) olaylar.push({ tur: 'turBitti' });
          else {
            durum.enYuksek = Math.max(durum.enYuksek, durum.n + 1); // "Bu bölümde kal" açıkken de zorluk açılır
            olaylar.push({ tur: 'zorlukAcildi', zorluk: bolumBul(durum.n + 1).zorluk });
          }
        }
        depo.sandikDene('boss');
      }
      depo.sandikDene('normal');
    }
    if (this.savas.bitti('kazandi')) durum.kararli = { n: durum.n, sure: savas.sure + veri.bolumArasi };
    return olaylar;
  }

  private bildirimler: Bildirimler = { envanter: 0, yetenek: 0, hayat: 0, uretim: 0 };
  private bildirimAni = -Infinity;
  /** Saniyede iki kez sayılır, her adımda bütün çanta taranmaz. */
  private bildirimSay(): Bildirimler {
    const { durum } = this;
    const { oynanan } = durum.sayac;
    if (oynanan - this.bildirimAni < 0.5) return this.bildirimler;
    this.bildirimAni = oynanan;
    return (this.bildirimler = {
      envanter: Math.min(durum.yeniEsya, durum.canta.length),
      yetenek: harcanabilirPuan(agac(durum.sinif), this.yetenek, this.seviye),
      hayat: DUGUMLER.filter(({ id }) => {
        const { oz, altin } = dugumBedeli(id);
        return durum.yasamOzu >= oz && durum.altin >= altin && !kosulEngeli(durum.hayat, id);
      }).length,
      uretim: birlestirmeSayisi(durum.canta),
    });
  }

  goruntu(): Goruntu {
    const s = this.savas;
    const { durum } = this;
    return {
      savasNo: this.savasNo,
      n: durum.n,
      dalga: s.dalga,
      dalgaSayisi: s.dalgaSayisi,
      sonuc: s.sonuc,
      destekler: durum.destekler,
      destekCanlari: durum.destekler.map((d) => s.destekOrani(d)),
      destekDonusleri: durum.destekler.map((d) => s.destekDonusu(d)),
      can: s.can,
      enCokCan: s.oyuncu.can,
      kalkan: s.kalkan,
      dusmanlar: s.dusmanlar.map(({ id, tip, yuva, can, enCokCan, giris, sersem, yanik, zehir, kalkan, enCokKalkan, ucus, nisan, atisaKalan }) => ({ id, tip, yuva, can, enCokCan, giris, sersem, kalkan, enCokKalkan, ucus, nisan, atisaKalan, yanik: { ...yanik }, zehir: { ...zehir } })),
      mermiler: s.mermiler.map(({ id, kaynak, hedef, yol, yetenek, dron }) => ({ id, kaynak, hedef, yol, yetenek, dron })),
      bossDurumlari: s.bossDurumlari,
      boss: s.bossGoruntusu,
      oyuncuDurumlari: s.oyuncuDurumlari,
      yetenekler: s.yetenekGoruntusu, etkinSkiller: s.etkinSkiller, isaretli: s.isaretli, dronSayisi: s.dronSayisi,
      sinif: durum.sinif,
      guclu: s.guclu,
      yuvalar: Array.from({ length: YETENEK_YUVASI }, (_, i) => {
        const id = this.yetenek.yuvalar[i];
        return i >= this.acikYuva ? 'kilitli' : id ? { id, seviye: this.yetenek.puan[id] ?? 0 } : null;
      }),
      seviye: this.seviye,
      seviyeYolu: seviyeYolu(durum.tecrube[durum.sinif] ?? 0),
      altin: durum.altin,
      sandiklar: { normal: durum.sandiklar.normal.length, boss: durum.sandiklar.boss.length },
      sandikDolu: { normal: durum.sandiklar.normal.length >= this.depo.sinir('normal'), boss: durum.sandiklar.boss.length >= this.depo.sinir('boss') },
      terfi: resetAcik(durum) ? durum.reset + 1 : null,
      bildirimler: this.bildirimSay(),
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
      seviyeEsigi(ekonomi.enYuksekSeviye),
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

  /** Orta ve ana boss: turdaki ilk yenilişte kesin ödül, sonrakilerde şansla Veri Kartı. İlk yenilişse true döner. */
  private bossOdulu(tip: 'ortaboss' | 'boss'): boolean {
    const { durum } = this;
    const odul = ekonomi.boss[tip];
    const ilk = bolumBul(durum.n).tur === tip && !durum.yenilenBosslar.includes(durum.n);
    if (ilk) {
      durum.yenilenBosslar.push(durum.n);
      durum.yasamOzu += odul.ilkOz;
    }
    const kart = ilk && odul.ilkKart > 0 ? odul.ilkKart : this.rastgele() < odul.kartSansi ? 1 : 0;
    materyalEkle(durum.materyal, { veriKarti: kart });
    return ilk;
  }

  private savasBaslat(n: number): void {
    const { durum } = this;
    durum.n = n;
    durum.enYuksek = Math.max(durum.enYuksek, n);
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
    r.bolum = Math.max(r.bolum, durum.n + 1);
    r.guc = Math.max(r.guc, gemiGucu(this.ozellikler));
  }

  private savasiAyarla(): void {
    this.rekoruYenile();
    // #gelistirici
    this.savas.olumsuz = this.admin.olumsuz;
    // #son
    this.savas.destekSeviyeleri = this.durum.destekSeviye;
    this.savas.hayat = this.hayat;
    this.savas.ekipman = ekipmanEtkisi(this.takili);
  }
}
