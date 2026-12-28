import hayatVerisi from '../veri/hayatAgaci.json';
import destekVerisi from '../veri/destekler.json';
import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';
import yetenekVerisi from '../veri/yetenekler.json';
import sektorler from '../veri/sektorler.json';
import { bolumBul, type Bolum } from './bolum';
import { alinanHasar, dusmanCan, dusmanSaldiri, type DusmanTipi, type Ozellikler } from './formuller';
import { bozmaOrani, destekGucu, ilkDestekSeviyeleri, yagmaOrani, type Destek } from './destek';
import {
  aktifDegerleri, aktifTanimi, type Aktif, type SavasYetenekleri,
} from './yetenek';
import { bosHayatBonusu, type HayatBonusu } from './hayat';
import { bosEkipman, type EkipmanEtkisi } from './ekipman';
import type { Rastgele } from './rastgele';

// Mermilerde ve olaylarda bizim gemilerin kimlikleri. Düşmanlarınki 1'den başlar.
export const OYUNCU = 0;
export const TANK = -1;
export const SIFACI = -2;
export const GUCLENDIRICI = -3;
export const BOZUCU = -4;
export const YAGMACI = -5;
/** Destek gemilerinin savaştaki kimliği. */
export const DESTEK_KIMLIGI: Record<Destek, number> = { tank: TANK, sifaci: SIFACI, guclendirici: GUCLENDIRICI, bozucu: BOZUCU, yagmaci: YAGMACI };
const BOSS_YUVASI = 4;

export type BossDurumu = 'ofke' | 'hurdaZirhi' | 'buzZirhi' | 'patlama' | 'iyilesme';
export type SektorEtkisi = 'yavaslama' | 'zehir' | 'yanma' | 'zayiflama';
/** Sektörün oyuncuya verdiği etkiler, `sektorler.json` içindeki `etki`. */
export interface SektorEtkileri {
  yavaslama?: { azalma: number; enCok: number; sure: number };
  zehir?: { oran: number; sure: number };
  yanma?: { dakikadaOran: number };
  zayiflama?: { azalma: number };
}
/** Ana gemide görünen etki. `kat` yalnızca birikenlerde 1'den büyüktür. */
export interface OyuncuDurumu {
  ad: SektorEtkisi;
  kat: number;
}
type Mekanik = keyof typeof mekanikler;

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
  /** Ateşinin yavaşladığı kalan süre ve oranı. */
  yavas: number;
  yavasOrani: number;
  /** EMP: kalan saniye boyunca ateş edemez. */
  sersem: number;
  /** Vuruşlardan kalan yanma: verilecek toplam hasar ve kalan süre. */
  yanik: { hasar: number; kalan: number };
  /** Zırh Kıran: kalan saniye boyunca fazla hasar alır. */
  zayif: { oran: number; kalan: number };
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
  /** Hedefin çevresindekilere giden pay, `hasar`a oranla. */
  cevre?: number;
  /** Herkese birden atılmıştır, hedefi ölürse başkasına dönmez. */
  alan?: boolean;
}
/** Merminin saniyede aldığı yol payı. */
export const mermiHizi = (m: Pick<Mermi, 'yetenek'>) => ((m.yetenek && aktifTanimi(m.yetenek).mermiHizi) ?? 1) / veri.mermiSuresi;
export interface YetenekGoruntusu {
  id: Aktif;
  /** Hazır olmasına kalan oran, 0 hazır. */
  kalan: number;
  /** Hazır olmasına kalan saniye. */
  saniye: number;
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
  | { tur: 'vurus'; hedef: number; hasar: number; kritik: boolean; yetenek?: Aktif; yanma?: boolean }
  | { tur: 'kacinma'; hedef?: number }
  | { tur: 'yetenek'; id: Aktif }
  | { tur: 'dogus' }
  | { tur: 'dayanma' }
  /** Güçlendirici'nin gücü ana gemiye ulaştı. */
  | { tur: 'guc'; oran: number }
  | { tur: 'sifa'; hedef: number; miktar: number }
  | { tur: 'olum'; hedef: number; tip?: DusmanTipi }
  /** Canı biten destek savaşa döndü. */
  | { tur: 'donus'; hedef: number }
  | { tur: 'cagirma' }
  | { tur: 'patlama' }
  /** Düşmanın üstündeki patlama: Nova seti, ölen düşman, biten kalkan. */
  | { tur: 'setPatlamasi'; hedef: number };

export type SavasSonucu = 'suruyor' | 'kazandi' | 'yenildi';

const { tipler, mekanikler, ozelAv } = dusmanVerisi;
/** Boşluk Efendisi'nin aşamaları, can azaldıkça sırayla. */
const ASAMALAR: readonly Mekanik[] = ['droneCagir', 'hurdaZirhi', 'buyukPatlama'];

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
  /** Kuşanılan setlerin ve serilerin etkisi. */
  ekipman: EkipmanEtkisi = bosEkipman();
  /** Gelen hasarı candan önce karşılar. */
  kalkan = 0;
  can: number;
  dusmanlar: Dusman[] = [];
  mermiler: Mermi[] = [];
  readonly bossMekanikleri: string[];

  private readonly dalgalar: DusmanTipi[][];
  private olaylar: SavasOlayi[] = [];
  private aktifler: AktifDurumu[] = [];
  /** Admin panelinden denenen skiller. Kuşanılmış gibi işler, etkisi bitince silinir. */
  private denenen: (AktifDurumu & { bekliyor: boolean })[] = [];
  /** Kullanılmış ama vuruş anı gelmemiş skiller. */
  private bekleyenler: { kalan: number; is: () => void }[] = [];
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
  /** Desteklerin kalan can oranı (0-1). 0 olan, `donus` süresi dolunca geri gelir. */
  private destekCani: Partial<Record<Destek, number>> = {};
  /** Canı biten desteklerin dönmesine kalan saniye. */
  private donus: Partial<Record<Destek, number>> = {};
  private sifaSayaci = 0;
  private gucSayaci: number = destekVerisi.guclendirici.etki.aralik; // İlk güç hemen gelir
  private gucKalan = 0;
  private gucOrani = 0;
  private yagmaciAtisi = 0;
  private bossSayaci = 0; // Bossun savaşa girdiğinden beri geçen süre
  private cagirmaKalan = 0;
  private patlamaKalan = 0;
  private buzKritigi = 0; // Buz zırhına gelen kritik vuruşlar
  private buzZirhiKalan = 0; // Kırılan zırhın yenilenmesine kalan süre
  private readonly etkiler: SektorEtkileri;
  /** Bossun can çarpanı: zırhı ya da iyileşmesi olan boss daha az canla başlar. */
  private readonly bossCani: number;
  private yavaslama = { kat: 0, kalan: 0 };
  private zehirKalan = 0;
  /** Enerji Kalkanı'ndan kalan, `kalkan`ın içindedir ve süresi bitince silinir. */
  private gecici = { miktar: 0, kalan: 0 };
  private onarim = { hiz: 0, kalan: 0 };
  private napalm = { guc: 0, kalan: 0, sayac: 0 };
  /** Çift Lazer, Kara Delik gibi süre boyunca aralıklarla vuran yetenekler. */
  private surekli: { id: Aktif; guc: number; kalan: number; sayac: number }[] = [];
  private yanikSayaci = 0;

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
    this.etkiler = s.etki;
    this.dalgalar = bolumDalgalari(n);
    if (sektor === ozelAv.sektor) {
      // Nadir av, dalganın ilk küçük düşmanının yerine gelir.
      for (const d of this.dalgalar) if (!tipler[d[0]!].boss && rastgele() < ozelAv.sans) d[0] = ozelAv.tip as DusmanTipi;
    }
    const { mekanikler: hepsi, can: bossCani } = s[BOSS_TURU[tur]] as { mekanikler: string[]; can: number };
    this.bossCani = bossCani;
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

  /** Süreli etkisi o an süren skiller, denenenler dahil. */
  get etkinSkiller(): Aktif[] {
    return [...new Set([...this.aktifler, ...this.denenen].filter((a) => a.etki > 0).map((a) => a.id))];
  }
  get yetenekGoruntusu(): YetenekGoruntusu[] {
    return this.aktifler.map((a) => ({ id: a.id, kalan: a.kalan / a.toplam, saniye: a.kalan, etkin: a.etki > 0 }));
  }

  bitti(sonuc: SavasSonucu): boolean {
    return this.sonuc === sonuc;
  }

  get boss(): Dusman | undefined {
    return this.dusmanlar.find((d) => d.yuva === BOSS_YUVASI);
  }

  /** Savaş alanı yanıyor, bütün düşmanlar hasar alır. */
  get yaniyor(): boolean {
    return this.napalm.kalan > 0;
  }

  get bossDurumlari(): BossDurumu[] {
    const durumlar: BossDurumu[] = [];
    if (this.ofkeli()) durumlar.push('ofke');
    if (this.zirhli()) durumlar.push('hurdaZirhi');
    if (this.buzZirhli()) durumlar.push('buzZirhi');
    if (this.yavruSayisi() > 0) durumlar.push('iyilesme');
    if (this.patlamaYakin()) durumlar.push('patlama');
    return durumlar;
  }

  get oyuncuDurumlari(): OyuncuDurumu[] {
    const d: OyuncuDurumu[] = [];
    if (this.yavaslama.kat > 0) d.push({ ad: 'yavaslama', kat: this.yavaslama.kat });
    if (this.zehirKalan > 0) d.push({ ad: 'zehir', kat: 1 });
    if (this.etkiler.yanma) d.push({ ad: 'yanma', kat: 1 });
    if (this.etkiler.zayiflama) d.push({ ad: 'zayiflama', kat: 1 });
    return d;
  }

  /** Boşluk sektöründe kalkan ve iyileştirme zayıflar. */
  private get iyilestirme(): number {
    return 1 - (this.etkiler.zayiflama?.azalma ?? 0) * (1 - this.ekipman.direnc.zayiflama);
  }

  private get kalkanCarpani(): number {
    return this.iyilestirme * (1 + this.oyuncu.kalkanGucu);
  }

  ilerle(dt: number): SavasOlayi[] {
    this.olaylar = [];
    if (this.sonuc !== 'suruyor') return this.olaylar;
    this.sure += dt;
    this.can = Math.min(this.oyuncu.can, this.can + (this.oyuncu.canYenileme + (this.onarim.hiz * Math.min(dt, this.onarim.kalan)) / dt) * this.iyilestirme * dt);
    this.onarim.kalan = Math.max(0, this.onarim.kalan - dt);

    this.dayanmaKalan = Math.max(0, this.dayanmaKalan - dt);
    if (this.dalgaBasi) {
      this.dalgaBasi = false;
      this.kalkan = Math.max(this.kalkan, this.oyuncu.can * (this.hayat.dalgaKalkani + this.oyuncu.kalkanGucu * yetenekVerisi.kalkanGucuDalgaPayi) * this.kalkanCarpani);
    }

    const girisSuresi = veri.girisSuresi / (1 + this.hayat.dalgaHizi);
    for (const d of this.dusmanlar) d.giris = Math.min(1, d.giris + dt / girisSuresi);
    this.etkileriIlerlet(dt);
    this.kalkanIlerle(dt);
    this.alanIlerle(dt);
    this.bossIlerle(dt);
    this.donusIlerle(dt);
    this.sifaIlerle(dt);
    this.gucIlerle(dt);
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

  /** Zehir ve yanma candan yüzdeyle alır, kalkan ve savunma karşılamaz. */
  private etkileriIlerlet(dt: number): void {
    const { zehir, yanma } = this.etkiler;
    this.yavaslama.kalan = Math.max(0, this.yavaslama.kalan - dt);
    if (this.yavaslama.kalan === 0) this.yavaslama.kat = 0;
    let oran = 0;
    if (this.zehirKalan > 0) oran += zehir!.oran * (1 - this.ekipman.direnc.zehir);
    this.zehirKalan = Math.max(0, this.zehirKalan - dt);
    if (yanma) oran += ((yanma.dakikadaOran * this.sure) / 60) * (1 - this.ekipman.direnc.yanma);
    if (!this.dokunulmaz()) this.can -= this.oyuncu.can * oran * dt;
  }

  /** Kaçış Manevrası ve ölümcül vuruşta dayanma sırasında hiç hasar alınmaz. */
  private dokunulmaz(): boolean {
    return this.dayanmaKalan > 0 || this.etki('kacis', 'sure', 0) > 0;
  }

  private dalgaGetir(): void {
    this.araSayaci = 0;
    this.dalgaBasi = true;
    this.ilkAtis = true;
    this.bossSayaci = this.patlamaKalan = this.buzKritigi = this.buzZirhiKalan = 0;
    this.cagirmaKalan = this.ilkCagirma();
    this.dalgalar[this.dalga]!.forEach((tip, i) =>
      this.dusmanEkle(tip, tipler[tip].boss ? BOSS_YUVASI : i),
    );
  }

  private dusmanEkle(tip: DusmanTipi, yuva: number): void {
    const can = dusmanCan(this.bolum.n, tip, this.reset) * (tipler[tip].boss ? this.bossCani : 1);
    this.dusmanlar.push({
      id: ++this.sonKimlik,
      tip,
      yuva,
      can,
      enCokCan: can,
      saldiri: dusmanSaldiri(this.bolum.n, tip, this.reset),
      giris: 0,
      atisaKalan: (0.3 + 0.7 * this.rastgele()) / tipler[tip].hiz, // Hepsi aynı anda ateş etmesin
      yavas: 0,
      yavasOrani: 0,
      sersem: 0,
      yanik: { hasar: 0, kalan: 0 },
      zayif: { oran: 0, kalan: 0 },
    });
    this.dusmanlar.sort((a, b) => a.yuva - b.yuva);
  }

  private ofkeli(): boolean {
    const b = this.boss;
    return !!b && this.etkin('ofke') && b.can < b.enCokCan * mekanikler.ofke.canEsigi;
  }

  private zirhli(): boolean {
    const { aralik, sure } = mekanikler.hurdaZirhi;
    if (!this.boss || !this.etkin('hurdaZirhi')) return false;
    // Üç aşamalı bossun zırhı aşama boyunca kalkmaz.
    return this.ucAsamali || (this.bossSayaci >= aralik && this.bossSayaci % aralik < sure);
  }

  private get ucAsamali(): boolean {
    return this.bossMekanikleri.includes('ucAsama');
  }

  /** Mekanik bu bossta var mı, aşamalı bossta şu anki aşamanınki mi? */
  private etkin(m: Mekanik): boolean {
    if (!this.ucAsamali) return this.bossMekanikleri.includes(m);
    const b = this.boss;
    return !!b && ASAMALAR[mekanikler.ucAsama.esikler.filter((e) => b.can <= b.enCokCan * e).length] === m;
  }

  private buzZirhli(): boolean {
    return !!this.boss && this.etkin('buzZirhi') && this.buzZirhiKalan === 0;
  }

  private yavruSayisi(): number {
    return this.boss && this.etkin('yavruCagir') ? this.dusmanlar.length - 1 : 0;
  }

  private get patlamaAraligi(): number {
    return this.ucAsamali ? mekanikler.ucAsama.patlamaAraligi : mekanikler.buyukPatlama.aralik;
  }

  private patlamaYakin(): boolean {
    return !!this.boss && this.etkin('buyukPatlama') && this.patlamaKalan > 0 && this.patlamaKalan <= mekanikler.buyukPatlama.uyari;
  }

  private ilkCagirma(): number {
    if (this.ucAsamali) return mekanikler.ucAsama.droneIlk;
    return this.bossMekanikleri.includes('yavruCagir') ? mekanikler.yavruCagir.ilk : mekanikler.droneCagir.aralik;
  }

  private bossIlerle(dt: number): void {
    const boss = this.boss;
    if (!boss || boss.giris < 1) return;
    this.bossSayaci += dt;
    this.buzZirhiKalan = Math.max(0, this.buzZirhiKalan - dt);
    boss.can = Math.min(boss.enCokCan, boss.can + boss.enCokCan * mekanikler.yavruCagir.sifaOrani * this.yavruSayisi() * dt);
    this.patlamaIlerle(boss, dt);
    this.cagirmaIlerle(dt);
  }

  private patlamaIlerle(boss: Dusman, dt: number): void {
    if (!this.etkin('buyukPatlama')) return;
    if (this.patlamaKalan <= 0) this.patlamaKalan = this.patlamaAraligi;
    this.patlamaKalan -= dt;
    if (this.patlamaKalan > 0) return;
    this.olaylar.push({ tur: 'patlama' });
    const hasar = boss.saldiri * mekanikler.buyukPatlama.hasar * (1 - this.bozma) * (1 - this.hayat.bossAlinan);
    for (const d of this.destekler) this.destegiVur(d, hasar);
    this.oyuncuyuVur(hasar, boss.id);
  }

  private cagirmaIlerle(dt: number): void {
    const yavru = this.etkin('yavruCagir');
    if (!yavru && !this.etkin('droneCagir')) return;
    const { aralik, adet, enFazla, tip } = yavru ? mekanikler.yavruCagir : mekanikler.droneCagir;
    this.cagirmaKalan -= dt;
    if (this.cagirmaKalan > 0) return;
    this.cagirmaKalan += aralik;
    const dolu = new Set(this.dusmanlar.map((d) => d.yuva));
    const bos = Array.from({ length: enFazla }, (_, i) => i).filter((i) => !dolu.has(i));
    for (const yuva of bos.slice(0, adet)) this.dusmanEkle(tip as DusmanTipi, yuva);
    if (bos.length > 0) this.olaylar.push({ tur: 'cagirma' });
  }

  /** Desteğin etkisinin çarpanı, canı bitince 0. */
  private destekGucu(d: Destek): number {
    return this.yasiyor(d) ? destekGucu(d, this.destekSeviyeleri, this.hayat) : 0;
  }
  /** Bozucu'nun düşman saldırısını ve savunmasını düşürme oranı. */
  get bozma(): number {
    return bozmaOrani(this.destekGucu('bozucu'));
  }
  /** Yağmacı'nın düşmandan gelen altın ve materyale eki. */
  get yagma(): number {
    return this.yasiyor('yagmaci') ? yagmaOrani(this.destekler, this.destekSeviyeleri, this.hayat) : 0;
  }
  destekOrani(d: Destek): number {
    return this.destekCani[d] ?? 0;
  }
  private yasiyor(d: Destek): boolean {
    return this.destekOrani(d) > 0;
  }

  /** Atış, yaşayan desteklere paylarına göre gider, kalanı ana gemiyedir. */
  private atisHedefi(): number {
    if (this.etki('kiskirtma', 'sure', 0) > 0) return OYUNCU;
    let zar = this.rastgele();
    for (const d of this.destekler) {
      if (!this.yasiyor(d)) continue;
      zar -= destekVerisi[d].hedefPayi * (d === 'tank' ? this.destekGucu(d) : 1);
      if (zar < 0) return DESTEK_KIMLIGI[d];
    }
    return OYUNCU;
  }

  private destegiVur(d: Destek, gelen: number): void {
    if (!this.yasiyor(d)) return;
    const { can, savunma } = destekVerisi[d];
    const hedef = DESTEK_KIMLIGI[d];
    const hasar = alinanHasar(gelen, this.oyuncu.savunma * savunma, this.bolum.n);
    const kalan = this.destekOrani(d) - hasar / (this.oyuncu.can * can * (1 + this.hayat.destekCani));
    this.destekCani[d] = Math.max(this.olumsuz ? 0.01 : 0, kalan);
    this.olaylar.push({ tur: 'vurus', hedef, hasar, kritik: false });
    if (this.yasiyor(d)) return;
    this.olaylar.push({ tur: 'olum', hedef });
    this.donus[d] = veri.destekDonusu * (1 - this.hayat.destekCezasi);
    if (d === 'guclendirici') this.gucKalan = 0;
  }
  /** Dönmesine kalan saniye, yaşıyorsa 0. */
  destekDonusu(d: Destek): number {
    return this.yasiyor(d) ? 0 : (this.donus[d] ?? 0);
  }
  /** Canı biten destek süresi dolunca dolu canla döner. */
  private donusIlerle(dt: number): void {
    for (const d of this.destekler) {
      if (this.yasiyor(d)) continue;
      this.donus[d] = (this.donus[d] ?? 0) - dt;
      if (this.donus[d] > 0) continue;
      this.destekCani[d] = 1;
      this.olaylar.push({ tur: 'donus', hedef: DESTEK_KIMLIGI[d] });
    }
  }

  /** Şifa ana gemiye ve yaşayan bütün desteklere ulaşır. */
  private sifaVer(tam: number): void {
    this.gemiyiIyilestir(tam);
    const miktar = tam * this.iyilestirme;
    for (const d of this.destekler) {
      const oran = this.destekOrani(d);
      if (oran <= 0 || oran >= 1) continue;
      this.destekCani[d] = Math.min(1, oran + miktar / this.oyuncu.can);
      this.olaylar.push({ tur: 'sifa', hedef: DESTEK_KIMLIGI[d], miktar: miktar * destekVerisi[d].can * (1 + this.hayat.destekCani) });
    }
  }

  private gemiyiIyilestir(tam: number): void {
    const miktar = tam * this.iyilestirme;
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

  /** Güçlendirici ana gemiye aralıklarla saldırı gücü yollar, ölünce güç hemen biter. */
  private gucIlerle(dt: number): void {
    this.gucKalan = Math.max(0, this.gucKalan - dt);
    if (!this.yasiyor('guclendirici')) return;
    this.gucSayaci += dt;
    if (this.gucSayaci < destekVerisi.guclendirici.etki.aralik) return;
    this.gucSayaci = 0;
    this.atesEt(GUCLENDIRICI, OYUNCU, 0, false);
  }
  private gucVer(): void {
    if (!this.yasiyor('guclendirici')) return; // Gücü yoldayken öldü
    const { saldiri, sure } = destekVerisi.guclendirici.etki;
    this.gucKalan = sure;
    this.gucOrani = saldiri * this.destekGucu('guclendirici');
    this.olaylar.push({ tur: 'guc', oran: this.gucOrani });
  }
  /** Güçlendirici'nin etkisi ana gemide sürüyor. */
  get guclu(): boolean {
    return this.gucKalan > 0;
  }

  /** Süreli bir etkinin değeri, etkin değilse `yoksa`. */
  private etki(id: Aktif, ad: string, yoksa: number): number {
    const a = [...this.aktifler, ...this.denenen].find((x) => x.id === id && x.etki > 0);
    return a ? aktifDegerleri(id, a.seviye).etki[ad]! : yoksa;
  }

  /** Süresi biten kalkan silinir. Patlayan Kalkan, kalkan bitince herkese vurur. */
  private kalkanIlerle(dt: number): void {
    if (this.gecici.kalan <= 0) return;
    this.gecici.kalan -= dt;
    if (this.gecici.kalan > 0) return;
    this.kalkan = Math.max(0, this.kalkan - this.gecici.miktar);
    if (this.gecici.miktar > 0) this.kalkanBitti();
    this.gecici = { miktar: 0, kalan: 0 };
  }
  private kalkanBitti(): void {
    if (this.usta === 'patlayan_kalkan') this.herkesiPatlat(this.vurusGucu(false) * yetenekVerisi.ustalar.patlayan_kalkan.hasar);
  }

  /** Sahnedeki bütün düşmanlara aynı anda vurur. */
  private herkesiPatlat(hasar: number): void {
    for (const { id } of this.sahnedekiler) {
      this.olaylar.push({ tur: 'setPatlamasi', hedef: id });
      this.dusmaniVur({ hedef: id, hasar, kritik: false });
    }
  }

  /** Vuruşlardan kalan yanma, sürekli vuran yetenekler ve napalm. */
  private alanIlerle(dt: number): void {
    this.yanikSayaci += dt;
    if (this.yanikSayaci >= veri.yanmaAraligi - 1e-9) {
      this.yanikSayaci -= veri.yanmaAraligi;
      for (const { id, yanik } of this.sahnedekiler) {
        if (yanik.kalan <= 0) continue;
        const pay = yanik.hasar * Math.min(1, veri.yanmaAraligi / yanik.kalan);
        yanik.hasar -= pay;
        yanik.kalan -= veri.yanmaAraligi;
        this.dusmaniVur({ hedef: id, hasar: pay, kritik: false }, true);
      }
    }
    for (const s of this.surekli) {
      s.kalan -= dt;
      s.sayac += dt;
      if (s.sayac < veri.yanmaAraligi - 1e-9) continue;
      s.sayac -= veri.yanmaAraligi;
      const hedefler = aktifTanimi(s.id).hedef === 'tek' ? [this.hedefBul()] : this.sahnedekiler;
      const { yavaslatma } = aktifTanimi(s.id).etki;
      for (const d of hedefler) {
        if (!d) continue;
        if (yavaslatma) this.yavaslat(d, yavaslatma + this.oyuncu.yavaslatma, veri.yanmaAraligi * 1.5);
        this.dusmaniVur({ hedef: d.id, hasar: s.guc * veri.yanmaAraligi, kritik: false, yetenek: s.id });
      }
    }
    this.surekli = this.surekli.filter((s) => s.kalan > 1e-9);
    if (!this.yaniyor) return;
    this.napalm.kalan = Math.max(0, this.napalm.kalan - dt);
    this.napalm.sayac += dt;
    if (this.napalm.sayac < veri.yanmaAraligi - 1e-9) return;
    this.napalm.sayac -= veri.yanmaAraligi;
    for (const { id } of this.sahnedekiler) this.dusmaniVur({ hedef: id, hasar: this.napalm.guc * veri.yanmaAraligi, kritik: false }, true);
  }

  private get sahnedekiler(): Dusman[] {
    return this.dusmanlar.filter((d) => d.giris >= 1);
  }

  private yetenekIlerle(dt: number): void {
    for (const a of [...this.aktifler, ...this.denenen]) {
      a.kalan = Math.max(0, a.kalan - dt);
      a.etki = Math.max(0, a.etki - dt);
    }
    for (const b of this.bekleyenler) if ((b.kalan -= dt) <= 1e-9) b.is();
    this.bekleyenler = this.bekleyenler.filter((b) => b.kalan > 1e-9);
    const hedefVar = this.hedefBul() !== undefined;
    for (const a of this.denenen) {
      if (!a.bekliyor || !hedefVar) continue;
      a.bekliyor = false;
      this.kullan(a);
    }
    this.denenen = this.denenen.filter((a) => a.bekliyor || a.etki > 0);
    const canAz = this.can < this.oyuncu.can * yetenekVerisi.savunmaCanEsigi;
    // Saldırı yeteneği hazır olunca, savunma yeteneği can azalınca. İkisi de hazırsa önce 1. yuva.
    const a = this.aktifler.find((x) => x.kalan === 0 && hedefVar && (canAz || !aktifTanimi(x.id).savunma));
    if (!a) return;
    a.kalan = a.toplam;
    this.kullan(a);
  }

  private kullan(a: AktifDurumu): void {
    this.olaylar.push({ tur: 'yetenek', id: a.id });
    const { etki } = aktifDegerleri(a.id, a.seviye);
    // Kuantum: hasar yeteneği iki kez atılır, süreli olan iki kat sürer.
    const kat = this.ekipman.ciftYetenek > 0 && this.rastgele() < this.ekipman.ciftYetenek ? 2 : 1;
    if (aktifTanimi(a.id).sureli) {
      a.etki = etki['sure']! * kat;
      if (a.id === 'emp_darbesi') {
        this.gecikmeli(a.id, () => {
          for (const d of this.sahnedekiler) d.sersem = etki[d.yuva === BOSS_YUVASI ? 'bossSure' : 'sure']! * kat;
        });
      }
    } else for (let i = 0; i < kat; i++) this.anlikYetenek(a, etki);
  }

  private gecikmeli(id: Aktif, is: () => void): void {
    this.bekleyenler.push({ kalan: aktifTanimi(id).gecikme ?? 0, is });
  }

  private anlikYetenek(a: AktifDurumu, etki: Record<string, number>): void {
    const { oyuncu: o } = this;
    const sure = etki['sure'] ?? 0;
    const guc = () => this.vurusGucu(false) * etki['hasar']! * (1 + o.yetenekHasari) * (1 + o.alanHasari);
    switch (a.id) {
      case 'enerji_kalkani': {
        const miktar = o.can * etki['kalkan']! * this.kalkanCarpani;
        this.kalkan += miktar;
        this.gecici = { miktar: this.gecici.miktar + miktar, kalan: sure };
        a.etki = sure;
        return;
      }
      case 'acil_onarim':
      case 'onarim_dronu':
        this.onarim = { hiz: (this.onarim.kalan > 0 ? this.onarim.hiz : 0) + (o.can * etki['sifa']!) / sure, kalan: sure };
        a.etki = sure;
        return;
      case 'napalm':
        this.napalm = { guc: (this.yaniyor ? this.napalm.guc : 0) + guc() * (1 + o.yanmaHasari), kalan: sure, sayac: 0 };
        a.etki = sure;
        return;
      case 'cift_lazer':
      case 'kara_delik':
      case 'yercekimi_alani':
      case 'isi_dalgasi':
      case 'hali_bombardimani': {
        const alan = aktifTanimi(a.id).hedef === 'tek' ? 1 : 1 + o.alanHasari;
        const hasar = this.vurusGucu(false) * etki['hasar']! * (1 + o.yetenekHasari) * alan;
        this.gecikmeli(a.id, () => {
          const suren = this.surekli.find((s) => s.id === a.id);
          if (suren) suren.kalan += sure;
          else this.surekli.push({ id: a.id, guc: hasar, kalan: sure, sayac: 0 });
        });
        a.etki += sure + (a.etki > 0 ? 0 : (aktifTanimi(a.id).gecikme ?? 0));
        return;
      }
      case 'kiyamet_bombasi': {
        const hasar = guc();
        this.gecikmeli(a.id, () => {
          for (const { id } of this.sahnedekiler) this.dusmaniVur({ hedef: id, hasar, kritik: false, yetenek: a.id });
        });
        return;
      }
      case 'sok_dalgasi':
        for (const d of this.sahnedekiler) this.yavaslat(d, etki['yavaslatma']! + o.yavaslatma, sure);
        return this.herkeseAtes(a.id, etki);
      case 'fuze_yagmuru':
        return this.herkeseAtes(a.id, etki);
      default:
        return this.yetenekAtesi(a.id, etki);
    }
  }

  /** Güçlü yavaşlatma sürerken zayıfı onun yerine geçmez. */
  private yavaslat(d: Dusman, oran: number, sure: number): void {
    if (d.yavas > 0 && d.yavasOrani > oran) return;
    d.yavas = sure;
    d.yavasOrani = oran;
  }

  /** Her düşmana ayrı mermi, `adet` kez. */
  private herkeseAtes(id: Aktif, etki: Record<string, number>): void {
    const hasar = etki['hasar']! * (1 + this.oyuncu.yetenekHasari) * (1 + this.oyuncu.alanHasari);
    const hedefler = this.sahnedekiler;
    for (let i = 0; i < (etki['adet'] ?? 1); i++) {
      for (const d of hedefler) {
        const k = this.kritikMi();
        this.atesEt(OYUNCU, d.id, this.vurusGucu(k) * hasar, k, { yetenek: id, alan: true, yol: -0.25 * i });
      }
    }
  }

  /** Hasar yetenekleri. Birden çok mermi canlı düşmanlara sırayla dağılır. */
  private yetenekAtesi(id: Aktif, etki: Record<string, number>): void {
    const hedefler = this.sahnedekiler;
    const cevre = etki['cevre'] ? { cevre: this.yayilma(etki['cevre'] / etki['hasar']!) } : {};
    const hasar = etki['hasar']! * (1 + this.oyuncu.yetenekHasari) * ((etki['adet'] ?? 1) > 1 ? 1 + this.oyuncu.alanHasari : 1);
    for (let i = 0; i < (etki['adet'] ?? 1); i++) {
      const k = this.kritikMi();
      this.atesEt(OYUNCU, hedefler[i % hedefler.length]!.id, this.vurusGucu(k) * hasar, k, { yetenek: id, yol: -0.25 * i, ...cevre }); // Füzeler peş peşe çıkar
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
    this.dalga = dalga;
    this.dalgaGetir();
  }
  /** Admin paneli: skilli kuşanmadan, hedef görünür görünmez bir kez kullanır. */
  adminSkill(id: Aktif): void {
    this.denenen = this.denenen.filter((a) => a.id !== id);
    this.denenen.push({ id, seviye: 1, kalan: 0, toplam: 1, etki: 0, bekliyor: true });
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
    const guc = this.guclu ? 1 + this.gucOrani : 1;
    const zirh = this.usta === 'savas_zirhi' ? this.oyuncu.savunma * yetenekVerisi.ustalar.savas_zirhi.oran : 0;
    return (this.oyuncu.saldiri + zirh) * guc * (kritik ? this.oyuncu.kritikHasari : 1);
  }

  /** Vuruşun çevreye giden payı. Patlama Genişliği paya eklenir, çevreye vurmayan gemiye de pay kazandırır. */
  private yayilma(pay: number): number {
    return (pay + this.oyuncu.patlamaGenisligi) * (1 + this.oyuncu.alanHasari);
  }

  private hedefBul(): Dusman | undefined {
    return this.dusmanlar.find((d) => d.giris >= 1);
  }

  private atislar(dt: number): void {
    const o = this.oyuncu;
    this.oyuncuAtisi -= dt * this.etki('seri_atis', 'hizCarpani', 1) * (1 - (this.etkiler.yavaslama?.azalma ?? 0) * (1 - this.ekipman.direnc.yavaslama) * this.yavaslama.kat);
    const hedef = this.hedefBul();
    if (this.oyuncuAtisi <= 0 && hedef) {
      const kritik = this.kritikMi() || (this.ilkAtis && this.hayat.ilkAtisKritik > 0);
      this.ilkAtis = false;
      const { aralik, kat } = yetenekVerisi.ustalar.cift_atis;
      const cift = this.usta === 'cift_atis' && ++this.atisSayisi % aralik === 0;
      const cevre = this.yayilma(o.cevreHasari);
      this.atesEt(OYUNCU, hedef.id, this.vurusGucu(kritik) * (cift ? kat : 1), kritik, cevre > 0 ? { cevre } : {});
      const kopya = this.etki('hayalet_kopya', 'hasar', 0);
      if (kopya > 0) this.atesEt(OYUNCU, hedef.id, this.vurusGucu(false) * kopya * (1 + o.yetenekHasari), false, { yetenek: 'hayalet_kopya' });
      this.oyuncuAtisi += 1 / o.saldiriHizi;
    }
    this.oyuncuAtisi = Math.max(this.oyuncuAtisi, 0); // Hedefsiz beklerken atış birikmez
    this.yagmaciAtisi = Math.max(0, this.yagmaciAtisi - dt);
    if (this.yagmaciAtisi === 0 && hedef && this.yasiyor('yagmaci')) {
      this.yagmaciAtisi = 1 / o.saldiriHizi;
      this.atesEt(YAGMACI, hedef.id, o.saldiri * destekVerisi.yagmaci.etki.saldiri, false);
    }

    const ofke = this.ofkeli() ? mekanikler.ofke.hizCarpani : 1;
    for (const d of this.dusmanlar) {
      if (d.giris < 1) continue;
      d.zayif.kalan = Math.max(0, d.zayif.kalan - dt);
      if (d.sersem > 0) {
        d.sersem = Math.max(0, d.sersem - dt);
        continue;
      }
      const hiz = tipler[d.tip].hiz * (d.yuva === BOSS_YUVASI ? ofke : 1);
      d.atisaKalan -= dt * (hiz / tipler[d.tip].hiz) * (d.yavas > 0 ? 1 - d.yavasOrani : 1);
      d.yavas = Math.max(0, d.yavas - dt);
      if (d.atisaKalan > 0) continue;
      d.atisaKalan += 1 / tipler[d.tip].hiz;
      const destek = this.dusmanlar.reduce((t, e) => (e === d ? t : Math.max(t, tipler[e.tip].hasarDestegi)), 0);
      const azalma = tipler[d.tip].boss ? 1 - this.hayat.bossAlinan : 1;
      this.atesEt(d.id, this.atisHedefi(), d.saldiri * (1 + destek) * (1 - this.bozma) * azalma, false);
    }
  }

  private atesEt(kaynak: number, hedef: number, hasar: number, kritik: boolean, ek: Partial<Mermi> = {}): void {
    this.mermiler.push({ id: ++this.sonKimlik, kaynak, hedef, yol: 0, hasar, kritik, ...ek });
    this.olaylar.push({ tur: 'atis', kaynak });
  }

  private mermileriIlerlet(dt: number): void {
    for (const m of this.mermiler) m.yol += dt * mermiHizi(m);
    const varanlar = this.mermiler.filter((m) => m.yol >= 1);
    this.mermiler = this.mermiler.filter((m) => m.yol < 1);
    for (const m of varanlar) {
      const destek = this.destekler.find((d) => DESTEK_KIMLIGI[d] === m.hedef);
      if (destek) {
        if (this.isabetsiz()) this.olaylar.push({ tur: 'kacinma', hedef: m.hedef });
        else this.destegiVur(destek, m.hasar);
      }
      else if (m.kaynak === SIFACI) {
        if (this.yasiyor('sifaci')) this.sifaVer(m.hasar);
      }
      else if (m.kaynak === GUCLENDIRICI) this.gucVer();
      else if (m.hedef === OYUNCU) this.oyuncuyuVur(m.hasar, m.kaynak);
      else {
        const { kritikPatlama } = this.ekipman;
        const patlar = m.kritik && kritikPatlama > 0 && this.dusmanlar.some((d) => d.id === m.hedef);
        // Hedef vurulmadan önce bakılır: ölse de çevresi hasar alır.
        const vardi = this.dusmanlar.some((d) => d.id === m.hedef);
        const sahne = this.sahnedekiler.map((d) => d.id);
        const cevre = patlar ? sahne : [];
        if (patlar) this.olaylar.push({ tur: 'setPatlamasi', hedef: m.hedef });
        if (m.kaynak === OYUNCU && !m.yetenek) this.vurusEtkisi(m);
        this.dusmaniVur(m);
        if (m.yetenek) this.skillVurdu(m.hedef, m.yetenek);
        if (m.cevre && vardi) for (const hedef of sahne) if (hedef !== m.hedef) this.dusmaniVur({ ...m, hedef, hasar: m.hasar * m.cevre, kritik: false });
        for (const hedef of cevre) this.dusmaniVur({ ...m, hedef, hasar: m.hasar * kritikPatlama, kritik: false });
      }
    }
  }

  /** Yanma ve Yavaşlatma pasifleri: normal atış hedefi tutuşturur ve ateşini yavaşlatır. */
  private vurusEtkisi(m: Mermi): void {
    const d = this.dusmanlar.find((e) => e.id === m.hedef);
    if (!d) return;
    const { yanmaHasari, yavaslatma } = this.oyuncu;
    if (yanmaHasari > 0) d.yanik = { hasar: d.yanik.hasar + m.hasar * yanmaHasari, kalan: yetenekVerisi.vurusYanmaSuresi };
    if (yavaslatma > 0) this.yavaslat(d, yavaslatma, yetenekVerisi.vurusYavaslatmaSuresi);
  }

  /** Kalkan Vuruşu durdurur, Zırh Kıran hedefi zayıflatır. */
  private skillVurdu(hedef: number, id: Aktif): void {
    const d = this.dusmanlar.find((e) => e.id === hedef);
    const { sersem, zayiflik, sure } = aktifTanimi(id).etki;
    if (!d) return;
    if (sersem) d.sersem = Math.max(d.sersem, sersem * (d.yuva === BOSS_YUVASI ? yetenekVerisi.bossSersemPayi : 1));
    if (zayiflik) d.zayif = { oran: zayiflik, kalan: sure! };
  }

  /** Duman Perdesi düşmanı ıskalatır. */
  private isabetsiz(): boolean {
    const duman = this.etki('duman_perdesi', 'isabet', 0);
    return duman > 0 && this.rastgele() < duman;
  }

  /** Usta pasiflerin gelen hasara çarpanı. */
  private get azaltma(): number {
    const { son_direnis: s, kusatma } = yetenekVerisi.ustalar;
    const kiskirtma = 1 - this.etki('kiskirtma', 'azaltma', 0);
    if (this.usta === 'son_direnis' && this.can < this.oyuncu.can * s.esik) return (1 - s.azaltma) * kiskirtma;
    return (this.usta === 'kusatma' ? 1 - kusatma.azaltma * this.dusmanlar.length : 1) * kiskirtma;
  }

  private oyuncuyuVur(gelen: number, vuran: number): void {
    if (this.dokunulmaz() || this.isabetsiz() || this.rastgele() < this.oyuncu.kacinma) {
      this.olaylar.push({ tur: 'kacinma' });
      return;
    }
    const hasar = alinanHasar(gelen, this.oyuncu.savunma * this.etki('kale_modu', 'savunmaCarpani', 1), this.bolum.n) * this.azaltma;
    const emilen = Math.min(this.kalkan, hasar);
    this.kalkan -= emilen;
    this.gecici.miktar = Math.max(0, this.gecici.miktar - emilen);
    this.can -= hasar - emilen;
    this.olaylar.push({ tur: 'vurus', hedef: OYUNCU, hasar, kritik: false });
    const { yavaslama, zehir } = this.etkiler;
    if (yavaslama) this.yavaslama = { kat: Math.min(yavaslama.enCok, this.yavaslama.kat + 1), kalan: yavaslama.sure };
    if (zehir) this.zehirKalan = zehir.sure;
    if (emilen > 0 && this.kalkan <= 0) this.kalkanBitti();
    const yansiyan = this.oyuncu.yansitma + this.etki('ayna_zirh', 'yansitma', 0);
    if (yansiyan > 0) this.dusmaniVur({ hedef: vuran, hasar: gelen * yansiyan, kritik: false });
  }

  private dusmaniVur(m: Pick<Mermi, 'hedef' | 'hasar' | 'kritik' | 'yetenek'>, yanma = false): void {
    const d = this.dusmanlar.find((e) => e.id === m.hedef);
    if (!d) return;
    const bossMu = d.yuva === BOSS_YUVASI;
    // Düşmanın ayrı bir savunma sayısı yoktur, savunması düşünce aldığı hasar o kadar artar.
    let hasar = m.hasar * (1 + this.bozma) * (d.zayif.kalan > 0 ? 1 + d.zayif.oran : 1) * (bossMu ? 1 + this.oyuncu.bossHasari : 1);
    if ((this.yaniyor || d.yanik.kalan > 0) && this.usta === 'yanan_hedef') hasar *= 1 + yetenekVerisi.ustalar.yanan_hedef.hasar;
    if (bossMu && this.zirhli()) hasar *= 1 - mekanikler.hurdaZirhi.hasarAzaltma;
    if (bossMu && this.buzZirhli()) {
      hasar *= 1 - mekanikler.buzZirhi.hasarAzaltma;
      if (m.kritik && ++this.buzKritigi >= mekanikler.buzZirhi.kritik) {
        this.buzKritigi = 0;
        this.buzZirhiKalan = mekanikler.buzZirhi.yenilenme;
      }
    }
    if (d.can < d.enCokCan * hayatVerisi.zayifEsigi) hasar *= 1 + this.hayat.zayifHasar;
    if (bossMu && this.bossSayaci < hayatVerisi.bossBaslangicSuresi) hasar *= 1 + this.hayat.bossBaslangic;
    d.can -= hasar;
    this.olaylar.push({ tur: 'vurus', hedef: d.id, hasar, kritik: m.kritik, ...(m.yetenek && { yetenek: m.yetenek }), ...(yanma && { yanma }) });
    if (d.can > 0) return;
    this.olaylar.push({ tur: 'olum', hedef: d.id, tip: d.tip });
    // Boss ölünce çağırdığı dronelar da dağılır.
    const olenler = bossMu ? this.dusmanlar : [d];
    for (const e of olenler) if (e !== d) this.olaylar.push({ tur: 'olum', hedef: e.id, tip: e.tip });
    this.dusmanlar = this.dusmanlar.filter((e) => !olenler.includes(e));
    // Ölene giden mermiler sıradaki hedefe döner, hedef yoksa kaybolur.
    const siradaki = this.hedefBul();
    this.mermiler = this.mermiler.filter((e) => e.hedef !== d.id || (siradaki && !e.alan));
    for (const e of this.mermiler) if (e.hedef === d.id) e.hedef = siradaki!.id;
    if (this.usta === 'zincir_patlama') this.herkesiPatlat(this.vurusGucu(false) * yetenekVerisi.ustalar.zincir_patlama.hasar * (1 + this.oyuncu.alanHasari));
  }
}
