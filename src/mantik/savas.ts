import hayatVerisi from '../veri/hayatAgaci.json';
import destekVerisi from '../veri/destekler.json';
import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';
import yetenekVerisi from '../veri/yetenekler.json';
import sektorler from '../veri/sektorler.json';
import { bolumBul, type Bolum } from './bolum';
import { alinanHasar, dusmanCan, dusmanSaldiri, type DusmanTipi, type Ozellikler } from './formuller';
import { destekCarpani, ilkDestekSeviyeleri, type Destek } from './destek';
import {
  aktifDegerleri, aktifTanimi, type Aktif, type SavasYetenekleri,
} from './yetenek';
import { bosHayatBonusu, type HayatBonusu } from './hayat';
import type { Rastgele } from './rastgele';

// Mermilerde ve olaylarda bizim gemilerin kimlikleri. Düşmanlarınki 1'den başlar.
export const OYUNCU = 0;
export const TANK = -1;
export const SIFACI = -2;
export const GUCLENDIRICI = -3;
/** Destek gemilerinin savaştaki kimliği. */
export const DESTEK_KIMLIGI: Record<Destek, number> = { tank: TANK, sifaci: SIFACI, guclendirici: GUCLENDIRICI };
const BOSS_YUVASI = 4;

export type BossDurumu = 'ofke' | 'hurdaZirhi';

export interface Dusman {
  id: number;
  tip: DusmanTipi;
  /** Savaş alanındaki yer. 0-3 küçükler, 4 boss. Oyuncu en küçük yuvadan başlayarak vurur. */
  yuva: number;
  can: number;
  enCokCan: number;
  saldiri: number;
  /** Sahneye giriş, 0'dan 1'e. 1 olmadan ne vurur ne vurulur. */
  giris: number;
  atisaKalan: number;
}
export interface Mermi {
  id: number;
  kaynak: number;
  hedef: number;
  /** Yolun gidilen kısmı, 0'dan 1'e. */
  yol: number;
  hasar: number;
  kritik: boolean;
  /** Yetenekle atıldıysa hangisi, çizim buna bakar. */
  yetenek?: Aktif;
}
export interface YetenekGoruntusu {
  id: Aktif;
  /** Hazır olmasına kalan oran, 0 hazır. */
  kalan: number;
  /** Süreli etkisi şu an sürüyor. */
  etkin: boolean;
}
interface AktifDurumu {
  id: Aktif;
  seviye: number;
  kalan: number;
  toplam: number;
  /** Süreli etkinin kalan saniyesi. */
  etki: number;
}
export type SavasOlayi =
  | { tur: 'atis'; kaynak: number }
  | { tur: 'vurus'; hedef: number; hasar: number; kritik: boolean }
  | { tur: 'kacinma' }
  | { tur: 'yetenek'; id: Aktif }
  | { tur: 'dogus' }
  | { tur: 'dayanma' }
  | { tur: 'sifa'; hedef: number; miktar: number }
  | { tur: 'olum'; hedef: number; tip?: DusmanTipi }
  | { tur: 'cagirma' };

export type SavasSonucu = 'suruyor' | 'kazandi' | 'yenildi';

const { tipler, mekanikler } = dusmanVerisi;

const BOSS_TURU = { normal: 'miniboss', ortaboss: 'ortaboss', boss: 'boss' } as const;

/** Her bölümün son dalgası bosstur: normalde mini boss, 5'te orta boss, 10'da ana boss. */
export function bolumDalgalari(n: number): DusmanTipi[][] {
  const { bolum, tur } = bolumBul(n);
  const harfler = veri.harfler as Record<string, DusmanTipi>;
  return [...veri.dalgalar[bolum - 1]!.map((d) => [...d].map((h) => harfler[h]!)), [BOSS_TURU[tur]]];
}

/** Tek bir bölümün savaşı. Pencere, saat ve çizim bilmez; `ilerle` ile adım adım yürür. */
export class Savas {
  readonly bolum: Bolum;
  readonly dalgaSayisi: number;
  sonuc: SavasSonucu = 'suruyor';
  dalga = 0;
  sure = 0;
  /** Admin panelinden açılır. */
  olumsuz = false;
  destekSeviyeleri = ilkDestekSeviyeleri();
  /** Hayat ağacının savaş kuralları. */
  hayat: HayatBonusu = bosHayatBonusu();
  /** Gelen hasarı candan önce karşılar. */
  kalkan = 0;
  can: number;
  dusmanlar: Dusman[] = [];
  mermiler: Mermi[] = [];
  readonly bossMekanikleri: string[];

  private readonly dalgalar: DusmanTipi[][];
  private olaylar: SavasOlayi[] = [];
  private aktifler: AktifDurumu[] = [];
  private usta: SavasYetenekleri['usta'] = null;
  private atisSayisi = 0;
  private dogusKullanildi = false;
  /** Ölümcül vuruşta dayanma, bölümde bir kez. */
  private dayanmaKullanildi = false;
  private dayanmaKalan = 0;
  private dalgaBasi = true;
  private ilkAtis = true;
  private oyuncuAtisi = 0;
  private araSayaci = 0;
  private sonKimlik = OYUNCU;
  /** Desteklerin kalan can oranı (0-1). 0 olan bölüm sonuna kadar savaş dışıdır. */
  private destekCani: Partial<Record<Destek, number>> = {};
  private sifaSayaci = 0;
  private bossSayaci = 0; // Bossun savaşa girdiğinden beri geçen süre

  constructor(
    n: number,
    public oyuncu: Ozellikler,
    private readonly rastgele: Rastgele,
    readonly destekler: readonly Destek[] = [],
    yetenekler: SavasYetenekleri = { aktifler: [], usta: null },
    private readonly reset = 0,
  ) {
    this.bolum = bolumBul(n);
    const { sektor, zorluk, tur } = this.bolum;
    const s = sektorler[sektor - 1]!;
    this.dalgalar = bolumDalgalari(n);
    const { mekanikler: hepsi } = s[BOSS_TURU[tur]] as { mekanikler: string[] };
    // Orta boss 1. zorlukta 1, sonrakilerde 2 mekanik kullanır.
    this.bossMekanikleri = tur === 'ortaboss' ? hepsi.slice(0, zorluk) : hepsi;
    this.dalgaSayisi = this.dalgalar.length;
    this.can = oyuncu.can;
    for (const d of destekler) this.destekCani[d] = 1;
    this.yetenekleriKur(yetenekler);
    this.dalgaGetir();
  }

  /** Savaş sırasında eşya ya da seviye değişince. Can oranı korunur. */
  ozellikGuncelle(yeni: Ozellikler): void {
    this.can = (this.can / this.oyuncu.can) * yeni.can;
    this.oyuncu = yeni;
  }

  /** Savaş sırasında değişebilir. Kalan yeteneğin beklemesi korunur, yenisi baştan bekler. */
  yetenekleriKur({ aktifler, usta }: SavasYetenekleri): void {
    const basta = this.sure === 0;
    this.aktifler = aktifler.map(({ id, seviye }) => {
      const toplam = aktifDegerleri(id, seviye).bekleme * (1 - this.oyuncu.beklemeAzaltma);
      const eski = this.aktifler.find((a) => a.id === id);
      return { id, seviye, toplam, kalan: eski ? Math.min(eski.kalan, toplam) : basta ? 0 : toplam, etki: eski?.etki ?? 0 };
    });
    this.usta = usta;
  }

  get yetenekGoruntusu(): YetenekGoruntusu[] {
    return this.aktifler.map((a) => ({ id: a.id, kalan: a.kalan / a.toplam, etkin: a.etki > 0 }));
  }

  bitti(sonuc: SavasSonucu): boolean {
    return this.sonuc === sonuc;
  }

  get boss(): Dusman | undefined {
    return this.dusmanlar.find((d) => d.yuva === BOSS_YUVASI);
  }

  get bossDurumlari(): BossDurumu[] {
    const durumlar: BossDurumu[] = [];
    if (this.ofkeli()) durumlar.push('ofke');
    if (this.zirhli()) durumlar.push('hurdaZirhi');
    return durumlar;
  }

  ilerle(dt: number): SavasOlayi[] {
    this.olaylar = [];
    if (this.sonuc !== 'suruyor') return this.olaylar;
    this.sure += dt;
    this.can = Math.min(this.oyuncu.can, this.can + this.oyuncu.canYenileme * dt);

    this.dayanmaKalan = Math.max(0, this.dayanmaKalan - dt);
    if (this.dalgaBasi) {
      this.dalgaBasi = false;
      this.kalkan = Math.max(this.kalkan, this.oyuncu.can * this.hayat.dalgaKalkani);
    }

    const girisSuresi = veri.girisSuresi / (1 + this.hayat.dalgaHizi);
    for (const d of this.dusmanlar) d.giris = Math.min(1, d.giris + dt / girisSuresi);
    this.bossIlerle(dt);
    this.sifaIlerle(dt);
    this.yetenekIlerle(dt);
    this.atislar(dt);
    this.mermileriIlerlet(dt);

    if (this.olumsuz) this.can = Math.max(1, this.can);
    if (this.can <= 0 && this.hayat.dayanma > 0 && !this.dayanmaKullanildi) {
      this.dayanmaKullanildi = true;
      this.dayanmaKalan = this.hayat.dayanma;
      this.can = 1;
      this.olaylar.push({ tur: 'dayanma' });
    }
    if (this.can <= 0 && this.usta === 'kulden_dogus' && !this.dogusKullanildi) {
      this.dogusKullanildi = true;
      this.can = this.oyuncu.can * yetenekVerisi.ustalar.kulden_dogus.can;
      this.olaylar.push({ tur: 'dogus' });
    }
    if (this.can <= 0) {
      this.can = 0;
      this.sonuc = 'yenildi';
      this.olaylar.push({ tur: 'olum', hedef: OYUNCU });
    } else if (this.dusmanlar.length === 0) {
      if (this.araSayaci === 0 && this.hayat.dalgaSifasi > 0 && this.can < this.oyuncu.can) this.gemiyiIyilestir(this.oyuncu.can * this.hayat.dalgaSifasi);
      this.araSayaci += dt * (1 + this.hayat.dalgaHizi);
      if (this.dalga + 1 >= this.dalgaSayisi) this.sonuc = 'kazandi';
      else if (this.araSayaci >= veri.dalgaArasi) {
        this.dalga++;
        this.dalgaGetir();
      }
    }
    return this.olaylar;
  }

  private dalgaGetir(): void {
    this.araSayaci = 0;
    this.dalgaBasi = true;
    this.ilkAtis = true;
    this.dalgalar[this.dalga]!.forEach((tip, i) =>
      this.dusmanEkle(tip, tipler[tip].boss ? BOSS_YUVASI : i),
    );
  }

  private dusmanEkle(tip: DusmanTipi, yuva: number): void {
    const can = dusmanCan(this.bolum.n, tip, this.reset);
    this.dusmanlar.push({
      id: ++this.sonKimlik,
      tip,
      yuva,
      can,
      enCokCan: can,
      saldiri: dusmanSaldiri(this.bolum.n, tip, this.reset),
      giris: 0,
      atisaKalan: (0.3 + 0.7 * this.rastgele()) / tipler[tip].hiz, // Hepsi aynı anda ateş etmesin
    });
    this.dusmanlar.sort((a, b) => a.yuva - b.yuva);
  }

  private ofkeli(): boolean {
    const b = this.boss;
    return !!b && this.bossMekanikleri.includes('ofke') && b.can < b.enCokCan * mekanikler.ofke.canEsigi;
  }

  private zirhli(): boolean {
    const { aralik, sure } = mekanikler.hurdaZirhi;
    return (
      !!this.boss &&
      this.bossMekanikleri.includes('hurdaZirhi') &&
      this.bossSayaci >= aralik &&
      this.bossSayaci % aralik < sure
    );
  }

  private bossIlerle(dt: number): void {
    const boss = this.boss;
    if (!boss || boss.giris < 1) return;
    const { aralik, adet, enFazla, tip } = mekanikler.droneCagir;
    const onceki = Math.floor(this.bossSayaci / aralik);
    this.bossSayaci += dt;
    if (!this.bossMekanikleri.includes('droneCagir') || Math.floor(this.bossSayaci / aralik) === onceki) return;
    const dolu = new Set(this.dusmanlar.map((d) => d.yuva));
    const bos = Array.from({ length: enFazla }, (_, i) => i).filter((i) => !dolu.has(i));
    for (const yuva of bos.slice(0, adet)) this.dusmanEkle(tip as DusmanTipi, yuva);
    if (bos.length > 0) this.olaylar.push({ tur: 'cagirma' });
  }

  private destekGucu(d: Destek): number {
    return destekCarpani(d, this.destekSeviyeleri[d]) * (1 + this.hayat[d]);
  }
  destekOrani(d: Destek): number {
    return this.destekCani[d] ?? 0;
  }
  private yasiyor(d: Destek): boolean {
    return this.destekOrani(d) > 0;
  }

  /** Atış, yaşayan desteklere paylarına göre gider, kalanı ana gemiyedir. */
  private atisHedefi(): number {
    let zar = this.rastgele();
    for (const d of this.destekler) {
      if (!this.yasiyor(d)) continue;
      zar -= destekVerisi[d].hedefPayi * (d === 'tank' ? this.destekGucu(d) : 1);
      if (zar < 0) return DESTEK_KIMLIGI[d];
    }
    return OYUNCU;
  }

  private destegiVur(d: Destek, m: Mermi): void {
    if (!this.yasiyor(d)) return;
    const { can, savunma } = destekVerisi[d];
    const hedef = DESTEK_KIMLIGI[d];
    const hasar = alinanHasar(m.hasar, this.oyuncu.savunma * savunma, this.bolum.n);
    const kalan = this.destekOrani(d) - hasar / (this.oyuncu.can * can);
    this.destekCani[d] = Math.max(this.olumsuz ? 0.01 : 0, kalan);
    this.olaylar.push({ tur: 'vurus', hedef, hasar, kritik: false });
    if (!this.yasiyor(d)) this.olaylar.push({ tur: 'olum', hedef });
  }

  /** Şifa ana gemiye ve yaşayan bütün desteklere ulaşır. */
  private sifaVer(miktar: number): void {
    this.gemiyiIyilestir(miktar);
    for (const d of this.destekler) {
      const oran = this.destekOrani(d);
      if (oran <= 0 || oran >= 1) continue;
      this.destekCani[d] = Math.min(1, oran + miktar / this.oyuncu.can);
      this.olaylar.push({ tur: 'sifa', hedef: DESTEK_KIMLIGI[d], miktar: miktar * destekVerisi[d].can });
    }
  }

  private gemiyiIyilestir(miktar: number): void {
    this.can = Math.min(this.oyuncu.can, this.can + miktar);
    this.olaylar.push({ tur: 'sifa', hedef: OYUNCU, miktar });
  }

  private sifaIlerle(dt: number): void {
    if (!this.yasiyor('sifaci')) return;
    const { sifaOrani, aralik } = destekVerisi.sifaci.etki;
    this.sifaSayaci += dt;
    // Can doluyken şifa boşa gitmez, hazır bekler.
    if (this.sifaSayaci < aralik) return;
    const yarali = this.can < this.oyuncu.can || this.destekler.some((d) => this.yasiyor(d) && this.destekOrani(d) < 1);
    if (!yarali) return;
    this.sifaSayaci = 0;
    this.atesEt(SIFACI, OYUNCU, this.oyuncu.can * sifaOrani * this.destekGucu('sifaci'), false);
  }

  /** Süreli bir etkinin değeri, etkin değilse `yoksa`. */
  private etki(id: Aktif, ad: string, yoksa: number): number {
    const a = this.aktifler.find((x) => x.id === id);
    return a && a.etki > 0 ? aktifDegerleri(id, a.seviye).etki[ad]! : yoksa;
  }

  private yetenekIlerle(dt: number): void {
    for (const a of this.aktifler) {
      a.kalan = Math.max(0, a.kalan - dt);
      a.etki = Math.max(0, a.etki - dt);
    }
    const hedefVar = this.hedefBul() !== undefined;
    const canAz = this.can < this.oyuncu.can * yetenekVerisi.savunmaCanEsigi;
    // Saldırı yeteneği hazır olunca, savunma yeteneği can azalınca. İkisi de hazırsa önce 1. yuva.
    const a = this.aktifler.find((x) => x.kalan === 0 && hedefVar && (!aktifTanimi(x.id).savunma || canAz));
    if (!a) return;
    a.kalan = a.toplam;
    this.olaylar.push({ tur: 'yetenek', id: a.id });
    const { etki } = aktifDegerleri(a.id, a.seviye);
    if (aktifTanimi(a.id).sureli) a.etki = etki['sure']!;
    else this.yetenekAtesi(a.id, etki);
  }

  /** Hasar yetenekleri. Birden çok mermi canlı düşmanlara sırayla dağılır. */
  private yetenekAtesi(id: Aktif, etki: Record<string, number>): void {
    const hedefler = this.dusmanlar.filter((d) => d.giris >= 1);
    const hasar = etki['hasar']! * (1 + this.oyuncu.yetenekHasari);
    for (let i = 0; i < (etki['adet'] ?? 1); i++) {
      const k = this.kritikMi();
      this.atesEt(OYUNCU, hedefler[i % hedefler.length]!.id, this.vurusGucu(k) * hasar, k);
      Object.assign(this.mermiler.at(-1)!, { yetenek: id, yol: -0.25 * i }); // Füzeler peş peşe çıkar
    }
  }

  /** Admin paneli: bölümü hemen kazandırır. */
  adminBitir(): void {
    if (this.sonuc !== 'suruyor') return;
    this.dusmanlar = [];
    this.mermiler = [];
    this.dalga = this.dalgaSayisi - 1;
    this.sonuc = 'kazandi';
  }
  /** Admin paneli: istenen dalgayı getirir, son dalgadan sonrası bölümü bitirir. */
  adminDalga(dalga: number): void {
    if (this.sonuc !== 'suruyor') return;
    if (dalga >= this.dalgaSayisi) return this.adminBitir();
    this.dusmanlar = [];
    this.mermiler = [];
    this.bossSayaci = 0;
    this.dalga = dalga;
    this.dalgaGetir();
  }
  adminBeklemeSifirla(): void {
    for (const a of this.aktifler) a.kalan = 0;
  }

  private kritikMi(): boolean {
    const kritik = this.rastgele() < this.oyuncu.kritikSansi + this.etki('asiri_yuk', 'kritik', 0);
    if (kritik && this.usta === 'zaman_kirici') {
      for (const a of this.aktifler) a.kalan = Math.max(0, a.kalan - yetenekVerisi.ustalar.zaman_kirici.sure);
    }
    return kritik;
  }

  private vurusGucu(kritik: boolean): number {
    const guc = this.yasiyor('guclendirici') ? 1 + destekVerisi.guclendirici.etki.saldiri * this.destekGucu('guclendirici') : 1;
    return this.oyuncu.saldiri * guc * (kritik ? this.oyuncu.kritikHasari : 1);
  }

  private hedefBul(): Dusman | undefined {
    return this.dusmanlar.find((d) => d.giris >= 1);
  }

  private atislar(dt: number): void {
    const o = this.oyuncu;
    this.oyuncuAtisi -= dt * this.etki('seri_atis', 'hizCarpani', 1);
    const hedef = this.hedefBul();
    if (this.oyuncuAtisi <= 0 && hedef) {
      const kritik = this.kritikMi() || (this.ilkAtis && this.hayat.ilkAtisKritik > 0);
      this.ilkAtis = false;
      const { aralik, kat } = yetenekVerisi.ustalar.cift_atis;
      const cift = this.usta === 'cift_atis' && ++this.atisSayisi % aralik === 0;
      this.atesEt(OYUNCU, hedef.id, this.vurusGucu(kritik) * (cift ? kat : 1), kritik);
      this.oyuncuAtisi += 1 / o.saldiriHizi;
    }
    this.oyuncuAtisi = Math.max(this.oyuncuAtisi, 0); // Hedefsiz beklerken atış birikmez

    const ofke = this.ofkeli() ? mekanikler.ofke.hizCarpani : 1;
    for (const d of this.dusmanlar) {
      if (d.giris < 1) continue;
      const hiz = tipler[d.tip].hiz * (d.yuva === BOSS_YUVASI ? ofke : 1);
      d.atisaKalan -= dt * (hiz / tipler[d.tip].hiz);
      if (d.atisaKalan > 0) continue;
      d.atisaKalan += 1 / tipler[d.tip].hiz;
      const destek = this.dusmanlar.reduce((t, e) => (e === d ? t : Math.max(t, tipler[e.tip].hasarDestegi)), 0);
      const azalma = tipler[d.tip].boss ? 1 - this.hayat.bossAlinan : 1;
      this.atesEt(d.id, this.atisHedefi(), d.saldiri * (1 + destek) * azalma, false);
    }
  }

  private atesEt(kaynak: number, hedef: number, hasar: number, kritik: boolean): void {
    this.mermiler.push({ id: ++this.sonKimlik, kaynak, hedef, yol: 0, hasar, kritik });
    this.olaylar.push({ tur: 'atis', kaynak });
  }

  private mermileriIlerlet(dt: number): void {
    for (const m of this.mermiler) m.yol += dt / veri.mermiSuresi;
    const varanlar = this.mermiler.filter((m) => m.yol >= 1);
    this.mermiler = this.mermiler.filter((m) => m.yol < 1);
    for (const m of varanlar) {
      const destek = this.destekler.find((d) => DESTEK_KIMLIGI[d] === m.hedef);
      if (destek) this.destegiVur(destek, m);
      else if (m.kaynak === SIFACI) this.sifaVer(m.hasar);
      else if (m.hedef === OYUNCU) this.oyuncuyuVur(m);
      else this.dusmaniVur(m);
    }
  }

  private oyuncuyuVur(m: Mermi): void {
    const kacar = this.dayanmaKalan > 0 || this.etki('kacis', 'sure', 0) > 0; // Kaçış Manevrası süresince hiç hasar alınmaz
    if (kacar || this.rastgele() < this.oyuncu.kacinma) {
      this.olaylar.push({ tur: 'kacinma' });
      return;
    }
    const hasar = alinanHasar(m.hasar, this.oyuncu.savunma, this.bolum.n);
    const emilen = Math.min(this.kalkan, hasar);
    this.kalkan -= emilen;
    this.can -= hasar - emilen;
    this.olaylar.push({ tur: 'vurus', hedef: OYUNCU, hasar, kritik: false });
  }

  private dusmaniVur(m: Mermi): void {
    const d = this.dusmanlar.find((e) => e.id === m.hedef);
    if (!d) return;
    const bossMu = d.yuva === BOSS_YUVASI;
    let hasar = m.hasar * (bossMu ? 1 + this.oyuncu.bossHasari : 1);
    if (bossMu && this.zirhli()) hasar *= 1 - mekanikler.hurdaZirhi.hasarAzaltma;
    if (d.can < d.enCokCan * hayatVerisi.zayifEsigi) hasar *= 1 + this.hayat.zayifHasar;
    if (bossMu && this.bossSayaci < hayatVerisi.bossBaslangicSuresi) hasar *= 1 + this.hayat.bossBaslangic;
    d.can -= hasar;
    this.olaylar.push({ tur: 'vurus', hedef: d.id, hasar, kritik: m.kritik });
    if (d.can > 0) return;
    this.olaylar.push({ tur: 'olum', hedef: d.id, tip: d.tip });
    // Boss ölünce çağırdığı dronelar da dağılır.
    const olenler = bossMu ? this.dusmanlar : [d];
    for (const e of olenler) if (e !== d) this.olaylar.push({ tur: 'olum', hedef: e.id, tip: e.tip });
    this.dusmanlar = this.dusmanlar.filter((e) => !olenler.includes(e));
    // Ölene giden mermiler sıradaki hedefe döner, hedef yoksa kaybolur.
    const siradaki = this.hedefBul();
    this.mermiler = this.mermiler.filter((e) => e.hedef !== d.id || siradaki);
    for (const e of this.mermiler) if (e.hedef === d.id) e.hedef = siradaki!.id;
  }
}
