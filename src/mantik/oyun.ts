import ekonomi from '../veri/ekonomi.json';
import veri from '../veri/savas.json';
import siniflar from '../veri/siniflar.json';
import { BOLUM_SAYISI, bolumBul, yenilgiBolumu } from './bolum';
import type { DestekSecimi } from './destek';
import { materyalEkle, oldurmeKazanci, seviyeBul, seviyeEsigi, seviyeYolu, type Kazanc } from './ekonomi';
import { beklenenSeviye, oyuncuOzellikleri } from './gelisimProfili';
import { kapaliKazancHesapla, type KapaliKazanc } from './kapaliKazanc';
import type { OyunDurumu } from './kayit';
import type { Rastgele } from './rastgele';
import { Savas, type BossDurumu, type Dusman, type Mermi, type SavasOlayi, type SavasSonucu } from './savas';

/** Çizim tarafına giden anlık görüntü. Düz veridir, süreçler arasında kopyalanabilir. */
export interface Goruntu {
  /** Her yeni savaşta artar, çizim eski savaşın kalıntılarını buna bakarak temizler. */
  savasNo: number;
  n: number;
  dalga: number;
  dalgaSayisi: number;
  sonuc: SavasSonucu;
  destekler: DestekSecimi;
  can: number;
  enCokCan: number;
  dusmanlar: Pick<Dusman, 'id' | 'tip' | 'yuva' | 'can' | 'enCokCan' | 'giris'>[];
  mermiler: Pick<Mermi, 'id' | 'kaynak' | 'hedef' | 'yol'>[];
  bossDurumlari: BossDurumu[];
  seviye: number;
  seviyeYolu: number;
  altin: number;
}

export type OyunOlayi =
  | SavasOlayi
  | { tur: 'altin'; miktar: number }
  | { tur: 'seviye'; seviye: number }
  | { tur: 'kapaliKazanc'; kazanc: KapaliKazanc };

/** Savaşları arka arkaya yürütür, kazancı ve ilerlemeyi `durum` içinde tutar. */
export class Oyun {
  savas!: Savas;
  private savasNo = 0;
  private ara = 0;

  constructor(
    readonly durum: OyunDurumu,
    private readonly rastgele: Rastgele,
  ) {
    this.savasBaslat(durum.n);
  }

  get seviye(): number {
    return seviyeBul(this.durum.tecrube[this.durum.sinif] ?? 0);
  }

  bolumeGit(n: number): void {
    this.savasBaslat(Math.max(0, Math.min(n, BOLUM_SAYISI - 1)));
  }

  /** GEÇİCİ deneme aracı: bölüme, orada beklenen seviyeyle gider. */
  denemeBolumu(n: number): void {
    const { tecrube, sinif } = this.durum;
    tecrube[sinif] = Math.max(tecrube[sinif] ?? 0, seviyeEsigi(beklenenSeviye(n)));
    this.bolumeGit(n);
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
    const { savas, durum } = this;
    if (savas.sonuc !== 'suruyor') {
      this.ara += dt;
      if (this.ara >= veri.bolumArasi) {
        this.bolumeGit(savas.sonuc === 'kazandi' ? durum.n + 1 : yenilgiBolumu(durum.n, veri.yenilgideGeri));
      }
      return [];
    }
    const olaylar: OyunOlayi[] = savas.ilerle(dt);
    for (const olay of [...olaylar]) {
      if (olay.tur !== 'olum' || !olay.tip) continue;
      const kazanc = oldurmeKazanci(durum.n, olay.tip, this.rastgele);
      olaylar.push(...this.kazan(kazanc), { tur: 'altin', miktar: kazanc.altin });
      if (olay.tip === 'ortaboss' || olay.tip === 'boss') this.bossOdulu(olay.tip);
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
      destekler: durum.destekler,
      can: s.can,
      enCokCan: s.oyuncu.can,
      dusmanlar: s.dusmanlar.map(({ id, tip, yuva, can, enCokCan, giris }) => ({ id, tip, yuva, can, enCokCan, giris })),
      mermiler: s.mermiler.map(({ id, kaynak, hedef, yol }) => ({ id, kaynak, hedef, yol })),
      bossDurumlari: s.bossDurumlari,
      seviye: this.seviye,
      seviyeYolu: seviyeYolu(durum.tecrube[durum.sinif] ?? 0),
      altin: durum.altin,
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
    const temel = siniflar[durum.sinif].temel;
    this.savas = new Savas(n, oyuncuOzellikleri(temel, this.seviye), this.rastgele, durum.destekler);
  }
}
