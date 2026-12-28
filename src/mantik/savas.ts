import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';
import sektorler from '../veri/sektorler.json';
import { bolumBul, type Bolum } from './bolum';
import { alinanHasar, dusmanCan, dusmanSaldiri, type DusmanTipi, type Ozellikler } from './formuller';
import type { Rastgele } from './rastgele';

export const OYUNCU = 0; // Mermilerde ve olaylarda oyuncunun kimliği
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
}
export type SavasOlayi =
  | { tur: 'atis'; kaynak: number }
  | { tur: 'vurus'; hedef: number; hasar: number; kritik: boolean }
  | { tur: 'kacinma' }
  | { tur: 'olum'; hedef: number }
  | { tur: 'cagirma' };

export type SavasSonucu = 'suruyor' | 'kazandi' | 'yenildi';

const { tipler, mekanikler } = dusmanVerisi;

/** Tek bir bölümün savaşı. Pencere, saat ve çizim bilmez; `ilerle` ile adım adım yürür. */
export class Savas {
  readonly bolum: Bolum;
  readonly dalgaSayisi: number;
  sonuc: SavasSonucu = 'suruyor';
  dalga = 0;
  sure = 0;
  can: number;
  dusmanlar: Dusman[] = [];
  mermiler: Mermi[] = [];
  /** Yalnızca boss odasında dolu. */
  readonly bossMekanikleri: string[];

  private readonly dalgalar: DusmanTipi[][];
  private olaylar: SavasOlayi[] = [];
  private oyuncuAtisi = 0;
  private araSayaci = 0;
  private sonKimlik = OYUNCU;
  private bossSayaci = 0; // Bossun savaşa girdiğinden beri geçen süre

  constructor(
    n: number,
    readonly oyuncu: Ozellikler,
    private readonly rastgele: Rastgele,
    private readonly reset = 0,
  ) {
    this.bolum = bolumBul(n);
    const { sektor, zorluk, bolum, tur } = this.bolum;
    const s = sektorler[sektor - 1]!;
    if (tur === 'normal') {
      this.dalgalar = veri.dalgalar[bolum - 1] as DusmanTipi[][];
      this.bossMekanikleri = [];
    } else {
      this.dalgalar = [[tur]];
      // Mini boss 1. zorlukta 1, 2. zorlukta 2 mekanik kullanır.
      this.bossMekanikleri = tur === 'boss' ? s.boss.mekanikler : s.miniboss.mekanikler.slice(0, zorluk);
    }
    this.dalgaSayisi = this.dalgalar.length;
    this.can = oyuncu.can;
    this.dalgaGetir();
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

    for (const d of this.dusmanlar) d.giris = Math.min(1, d.giris + dt / veri.girisSuresi);
    this.bossIlerle(dt);
    this.atislar(dt);
    this.mermileriIlerlet(dt);

    if (this.can <= 0) {
      this.can = 0;
      this.sonuc = 'yenildi';
      this.olaylar.push({ tur: 'olum', hedef: OYUNCU });
    } else if (this.dusmanlar.length === 0) {
      this.araSayaci += dt;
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
    this.dalgalar[this.dalga]!.forEach((tip, i) =>
      this.dusmanEkle(tip, tip === 'boss' || tip === 'miniboss' ? BOSS_YUVASI : i),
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

  private hedefBul(): Dusman | undefined {
    return this.dusmanlar.find((d) => d.giris >= 1);
  }

  private atislar(dt: number): void {
    const o = this.oyuncu;
    this.oyuncuAtisi -= dt;
    const hedef = this.hedefBul();
    if (this.oyuncuAtisi <= 0 && hedef) {
      const kritik = this.rastgele() < o.kritikSansi;
      this.atesEt(OYUNCU, hedef.id, o.saldiri * (kritik ? o.kritikHasari : 1), kritik);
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
      this.atesEt(d.id, OYUNCU, d.saldiri * (1 + destek), false);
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
      if (m.hedef === OYUNCU) this.oyuncuyuVur(m);
      else this.dusmaniVur(m);
    }
  }

  private oyuncuyuVur(m: Mermi): void {
    if (this.rastgele() < this.oyuncu.kacinma) {
      this.olaylar.push({ tur: 'kacinma' });
      return;
    }
    const hasar = alinanHasar(m.hasar, this.oyuncu.savunma, this.bolum.n);
    this.can -= hasar;
    this.olaylar.push({ tur: 'vurus', hedef: OYUNCU, hasar, kritik: false });
  }

  private dusmaniVur(m: Mermi): void {
    const d = this.dusmanlar.find((e) => e.id === m.hedef);
    if (!d) return;
    const bossMu = d.yuva === BOSS_YUVASI;
    let hasar = m.hasar * (bossMu ? 1 + this.oyuncu.bossHasari : 1);
    if (bossMu && this.zirhli()) hasar *= 1 - mekanikler.hurdaZirhi.hasarAzaltma;
    d.can -= hasar;
    this.olaylar.push({ tur: 'vurus', hedef: d.id, hasar, kritik: m.kritik });
    if (d.can > 0) return;
    this.olaylar.push({ tur: 'olum', hedef: d.id });
    // Boss ölünce çağırdığı dronelar da dağılır.
    const olenler = bossMu ? this.dusmanlar : [d];
    for (const e of olenler) if (e !== d) this.olaylar.push({ tur: 'olum', hedef: e.id });
    this.dusmanlar = this.dusmanlar.filter((e) => !olenler.includes(e));
    // Ölene giden mermiler sıradaki hedefe döner, hedef yoksa kaybolur.
    const siradaki = this.hedefBul();
    this.mermiler = this.mermiler.filter((e) => e.hedef !== d.id || siradaki);
    for (const e of this.mermiler) if (e.hedef === d.id) e.hedef = siradaki!.id;
  }
}
