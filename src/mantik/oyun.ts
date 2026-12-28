import ekonomi from '../veri/ekonomi.json';
import veri from '../veri/savas.json';
import siniflar from '../veri/siniflar.json';
import { BOLUM_SAYISI, bolumBul, yenilgiBolumu } from './bolum';
import { DESTEK_EN_YUKSEK, destekBedeli, type Destek, type DestekSecimi } from './destek';
import { yeniAdmin, type AdminDurumu } from './admin';
import { Depo, type Sonuc } from './depo';
import { materyalEkle, oldurmeKazanci, seviyeBul, seviyeEsigi, seviyeYolu, type Kazanc } from './ekonomi';
import { ekipmanEtkisi, genelBonus, setBonuslari } from './ekipman';
import { esyaBonuslari, type Kusanilan, type SandikTuru } from './esya';
import type { EsyaKaynagi } from './esyaKaynagi';
import { bonuslariTopla, bonuslariUygula, hepsiniArtir, seviyeOzellikleri, type Ozellikler, type Bonus } from './formuller';
import { dugumBedeli, hayatOzellikleri, kosulEngeli, seviyesi, type HayatBonusu } from './hayat';
import { kapaliKazancHesapla, type KapaliKazanc } from './kapaliKazanc';
import { beklenenBolum } from './gelisimProfili';
import type { OyunDurumu, Sinif } from './kayit';
import type { Rastgele } from './rastgele';
import { resetAcik, yeniTur } from './reset';
import {
  agac, artirmaEngeli, bosYetenek, geriAlmaBedeli, geriAlmaKilitli, harcananPuan, pasifBonuslari, savasYetenekleri, YETENEK_YUVASI,
  type Aktif, type Yetenek, type YetenekDurumu,
} from './yetenek';
import { Savas, type YetenekGoruntusu, type BossDurumu, type OyuncuDurumu, type Dusman, type Mermi, type SavasOlayi, type SavasSonucu } from './savas';

/** Çizim tarafına giden anlık görüntü. Düz veridir, süreçler arasında kopyalanabilir. */
export interface Goruntu {
  /** Her yeni savaşta artar, çizim eski savaşın kalıntılarını buna bakarak temizler. */
  savasNo: number;
  n: number;
  dalga: number;
  dalgaSayisi: number;
  sonuc: SavasSonucu;
  /** Yapılan reset sayısı, rütbe bundan bulunur. */
  reset: number;
  destekler: DestekSecimi;
  /** `destekler` sırasıyla kalan can oranı, 0 ise savaş dışı. */
  destekCanlari: number[];
  /** Canı bitenin dönmesine kalan saniye, yaşayanda 0. */
  destekDonusleri: number[];
  can: number;
  enCokCan: number;
  kalkan: number;
  dusmanlar: Pick<Dusman, 'id' | 'tip' | 'yuva' | 'can' | 'enCokCan' | 'giris'>[];
  mermiler: Pick<Mermi, 'id' | 'kaynak' | 'hedef' | 'yol' | 'yetenek'>[];
  bossDurumlari: BossDurumu[];
  oyuncuDurumlari: OyuncuDurumu[];
  yetenekler: YetenekGoruntusu[];
  sinif: OyunDurumu['sinif'];
  yaniyor: boolean;
  mayinli: boolean;
  guclu: boolean;
  /** 2 yetenek yuvası, boş olan null. */
  yuvalar: ({ id: Aktif; seviye: number } | null | 'kilitli')[];
  seviye: number;
  seviyeYolu: number;
  altin: number;
  sandiklar: Record<SandikTuru, number>;
}

export type OyunOlayi =
  | SavasOlayi
  | { tur: 'altin'; miktar: number }
  | { tur: 'seviye'; seviye: number }
  | { tur: 'sandik'; sandik: SandikTuru }
  | { tur: 'kapaliKazanc'; kazanc: KapaliKazanc }
  /** Son boss bu turda ilk kez yenildi, reset açıldı. */
  | { tur: 'turBitti' };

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
  readonly admin: AdminDurumu = yeniAdmin();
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
    return savasYetenekleri(agac(this.durum.sinif), { puan, yuvalar: yuvalar.slice(0, this.acikYuva) });
  }

  yetenekArtir(id: Yetenek): Sonuc {
    const y = this.yetenek;
    const engel = artirmaEngeli(agac(this.durum.sinif), y, id, this.seviye);
    if (engel) return { tamam: false, hata: engel };
    y.puan[id] = (y.puan[id] ?? 0) + 1;
    // İlk açılan aktif boş yuvaya kendiliğinden girer, yeni oyuncu yeteneksiz kalmaz.
    if (agac(this.durum.sinif).kademeler.some((k) => k.aktif.includes(id as Aktif)) && !y.yuvalar.includes(id as Aktif)) {
      const bos = y.yuvalar.findIndex((a, i) => a === null && i < this.acikYuva);
      if (bos >= 0) y.yuvalar[bos] = id as Aktif;
    }
    this.gucuYenile();
    return { tamam: true };
  }

  /** `id` verilirse o yetenekten 1 puan, verilmezse bütün puanlar altınla geri alınır. */
  yetenekGeriAl(id?: Yetenek): Sonuc {
    const { durum } = this;
    const y = this.yetenek;
    const adet = id ? Math.min(1, y.puan[id] ?? 0) : harcananPuan(y);
    if (adet === 0) return { tamam: false, hata: 'hata.puanYok' };
    if (id && geriAlmaKilitli(agac(durum.sinif), y, id)) return { tamam: false, hata: 'hata.ustuAcik' };
    const bedel = adet * geriAlmaBedeli(this.seviye, this.hayat.iadeUcreti);
    if (durum.altin < bedel) return { tamam: false, hata: 'hata.altinYetmez' };
    durum.altin -= bedel;
    if (id && y.puan[id]! > 1) y.puan[id]!--;
    else if (id) delete y.puan[id];
    else y.puan = {};
    y.yuvalar = y.yuvalar.map((a) => (a && y.puan[a] ? a : null));
    this.gucuYenile();
    return { tamam: true };
  }

  /** `id` null ise yuva boşalır. Başka yuvadaki yetenek seçilirse yer değiştirirler. */
  yetenekKusan(yuva: number, id: Aktif | null): Sonuc {
    const y = this.yetenek;
    if (!Number.isInteger(yuva) || yuva < 0 || yuva >= this.acikYuva) return { tamam: false, hata: 'hata.yuvaKilitli' };
    if (id !== null && !(agac(this.durum.sinif).kademeler.some((k) => k.aktif.includes(id)) && y.puan[id])) {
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
      const bekleyen = agac(durum.sinif).kademeler.flatMap((k) => k.aktif).find((x) => y.puan[x] && !y.yuvalar.includes(x));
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

  /**
   * Başka sınıfa geçer. Sınıf kaldığı bölümden, ilk kez oynanıyorsa seviyesine uygun bölümden başlar.
   * Kapalıyken kazanç, yeni gemi bir bölüm geçene kadar durur: zayıf gemi güçlünün kazancını almasın.
   */
  sinifSec(sinif: Sinif): Sonuc {
    const { durum } = this;
    if (!Object.hasOwn(siniflar, sinif)) return { tamam: false, hata: 'hata.islemOlmadi' };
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
      if (olay.tur !== 'olum' || !olay.tip) continue;
      const kazanc = oldurmeKazanci(durum.n, olay.tip, this.rastgele, durum.reset, this.hayat, savas.yagma);
      olaylar.push(...this.kazan(kazanc), { tur: 'altin', miktar: kazanc.altin });
      if (olay.tip === 'ortaboss' || olay.tip === 'boss') {
        const acikti = resetAcik(durum);
        this.bossOdulu(olay.tip);
        if (!acikti && resetAcik(durum)) olaylar.push({ tur: 'turBitti' });
        depo.sandikDene('boss');
      }
      depo.sandikDene('normal');
    }
    if (this.savas.bitti('kazandi')) durum.kararli = { n: durum.n, sure: savas.sure + veri.bolumArasi };
    return olaylar;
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
      reset: durum.reset,
      destekler: durum.destekler,
      destekCanlari: durum.destekler.map((d) => s.destekOrani(d)),
      destekDonusleri: durum.destekler.map((d) => s.destekDonusu(d)),
      can: s.can,
      enCokCan: s.oyuncu.can,
      kalkan: s.kalkan,
      dusmanlar: s.dusmanlar.map(({ id, tip, yuva, can, enCokCan, giris }) => ({ id, tip, yuva, can, enCokCan, giris })),
      mermiler: s.mermiler.map(({ id, kaynak, hedef, yol, yetenek }) => ({ id, kaynak, hedef, yol, yetenek })),
      bossDurumlari: s.bossDurumlari,
      oyuncuDurumlari: s.oyuncuDurumlari,
      yetenekler: s.yetenekGoruntusu,
      sinif: durum.sinif,
      yaniyor: s.yaniyor,
      mayinli: s.mayinli,
      guclu: s.guclu,
      yuvalar: Array.from({ length: YETENEK_YUVASI }, (_, i) => {
        const id = this.yetenek.yuvalar[i];
        return i >= this.acikYuva ? 'kilitli' : id ? { id, seviye: this.yetenek.puan[id] ?? 0 } : null;
      }),
      seviye: this.seviye,
      seviyeYolu: seviyeYolu(durum.tecrube[durum.sinif] ?? 0),
      altin: durum.altin,
      sandiklar: { normal: durum.sandiklar.normal.length, boss: durum.sandiklar.boss.length },
    };
  }

  private kazan(k: Kazanc): OyunOlayi[] {
    const { durum } = this;
    const once = this.seviye;
    durum.altin += k.altin;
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

  /** Orta ve ana boss: turdaki ilk yenilişte kesin ödül, sonrakilerde şansla Veri Kartı. */
  private bossOdulu(tip: 'ortaboss' | 'boss'): void {
    const { durum } = this;
    const odul = ekonomi.boss[tip];
    const ilk = bolumBul(durum.n).tur === tip && !durum.yenilenBosslar.includes(durum.n);
    if (ilk) {
      durum.yenilenBosslar.push(durum.n);
      durum.yasamOzu += odul.ilkOz;
    }
    const kart = ilk && odul.ilkKart > 0 ? odul.ilkKart : this.rastgele() < odul.kartSansi ? 1 : 0;
    materyalEkle(durum.materyal, { veriKarti: kart });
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

  private savasiAyarla(): void {
    this.savas.olumsuz = this.admin.olumsuz;
    this.savas.destekSeviyeleri = this.durum.destekSeviye;
    this.savas.hayat = this.hayat;
    this.savas.ekipman = ekipmanEtkisi(this.takili);
  }
}
