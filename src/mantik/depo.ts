import type { Anahtar } from '../dil';
import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';
import { materyalEkle, seviyeBul, type Materyal, type Materyaller } from './ekonomi';
import { bedelEngeli, birlestirilir, birlestirmeSansi, ekYuvaSayisi, islemeBedeli, islemeEngeli, seviyeUretilir, uretimBedeli, uretimOranlari, type Bedel, type Tarif } from './uretim';
import { agirlikliSec, ekUret, esyaGucu, esyaYap, gozleriDuzelt, parcalamaKazanci, rastgeleMateryal, sec, takilabilir, YUVALAR, type Esya, type SandikTuru, type SinifSilahi, type Yuva } from './esya';
import { sandikSeviyesi, seviyeSerisi } from './esyaSeviyesi';
import type { EsyaKaynagi } from './esyaKaynagi';
import { bosHayatBonusu, type HayatBonusu } from './hayat';
import { ekle, esyaGeldi } from './istatistik';
import type { OyunDurumu } from './kayit';
import type { Rastgele } from './rastgele';
import { esyaAltini, sandikAltini } from './reset';

export type Sonuc<T = object> = ({ tamam: true } & T) | { tamam: false; hata: Anahtar };
const hata = (anahtar: Anahtar): { tamam: false; hata: Anahtar } => ({ tamam: false, hata: anahtar });

const SIRALAMA = { guc: esyaGucu, seviye: (e: Esya) => e.seviye, nadirlik: (e: Esya) => e.nadirlik };
export type SiralamaOlcutu = keyof typeof SIRALAMA;
export const SIRALAMA_OLCUTLERI = Object.keys(SIRALAMA) as SiralamaOlcutu[];

/** Çanta, kuşanılan eşyalar ve sandıklar. */
export class Depo {
  /** Kaynaktan cevap beklenen işlem. Aynı anda tek işlem yürür, böylece hiçbir şey iki kez harcanmaz. */
  islem: Promise<unknown> | null = null;

  /** Özel Depo DLC'si var mı? Yoksa içindekiler geri alınabilir ama yenisi konamaz. */
  ozelDepoAcik = false;
  /** Silahı düşebilen sınıflar, `Oyun.dlcAyarla` günceller. */
  silahlar?: readonly SinifSilahi[];

  /** Hayat ağacından gelen ekler, `Oyun` günceller. */
  hayat: HayatBonusu = bosHayatBonusu();

  constructor(
    private readonly durum: OyunDurumu,
    private readonly kaynak: EsyaKaynagi,
    private readonly rastgele: Rastgele,
    private readonly olay: (o: { tur: 'sandik'; sandik: SandikTuru; seviye: number }) => void,
  ) {}

  /** Çantaya dışarıdan eşya konunca çağrılır. */
  duzelt(): void {
    gozleriDuzelt(this.durum.canta, this.cantaYeri);
  }

  /** Oynanan sınıfın seviyesi: eşyanın seviyesi bunu geçemez. */
  get gemiSeviyesi(): number {
    return seviyeBul(this.durum.tecrube[this.durum.sinif] ?? 0);
  }
  get cantaYeri(): number {
    return veri.cantaYeri + this.hayat.cantaYeri;
  }
  /** Bu sandıktan en fazla kaç tane birikir? */
  sinir(tur: SandikTuru): number {
    return veri.sandiklar[tur].sinir + (tur === 'normal' ? this.hayat.normalStok : this.hayat.bossStok);
  }
  /** Otomatik açma aralığı, saniye. */
  get otomatikAralik(): number {
    return veri.otomatikAcma - this.hayat.otomatikKisalma;
  }

  /** Sıradaki otomatik açmaya kalan tam saniye. */
  get otomatikKalan(): number {
    const { oynanan, sonOtomatik } = this.durum.sayac;
    return Math.max(0, Math.ceil(this.otomatikAralik - (oynanan - sonOtomatik)));
  }

  /** Oynanan süreyi sayar, zamanı gelen otomatik açmayı başlatır. */
  ilerle(dt: number): void {
    const { durum } = this;
    durum.sayac.oynanan += dt;
    ekle(durum.istatistik, 'sure', dt);
    if (!durum.otomatikAcma || this.islem) return;
    if (durum.sayac.oynanan - durum.sayac.sonOtomatik < this.otomatikAralik) return;
    const tur = durum.sandiklar.boss.length > 0 ? 'boss' : 'normal'; // Boss sandığı önceliklidir
    if (durum.sandiklar[tur].length === 0 || durum.canta.length >= this.cantaYeri) return;
    durum.sayac.sonOtomatik = durum.sayac.oynanan;
    void this.sandikAc(tur);
  }

  /** Düşman ölünce normal, orta ya da ana boss ölünce boss sandığı için sorulur. */
  sandikDene(tur: SandikTuru): void {
    const { durum } = this;
    const { aralik } = veri.sandiklar[tur];
    const gecen = durum.sayac.oynanan - durum.sayac.sonSandik[tur];
    if (this.islem || durum.sandiklar[tur].length >= this.sinir(tur) || gecen < aralik) return;
    const seviye = sandikSeviyesi(tur, durum.n, this.rastgele); // Düştüğü bölümden gelir, sonradan değişmez
    void this.yurut(async () => {
      if (!(await this.kaynak.sandikIste(tur, gecen))) return;
      durum.sayac.sonSandik[tur] = durum.sayac.oynanan;
      durum.sandiklar[tur].push(seviye);
      this.olay({ tur: 'sandik', sandik: tur, seviye });
    });
  }

  async sandikAc(tur: SandikTuru): Promise<Sonuc<{ esya: Esya; materyal: Materyaller }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const seviye = durum.sandiklar[tur][0];
      if (seviye === undefined) return hata('hata.sandikYok');
      if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaDolu');
      const esya = await this.kaynak.sandikAc(tur, seviye, this.silahlar);
      if (!esya) return hata('hata.islemOlmadi');
      durum.sandiklar[tur].shift();
      ekle(durum.istatistik, 'sandik', 1);
      esyaGeldi(durum.istatistik, esya);
      durum.canta.unshift(esya);
      durum.yeniEsya++;
      this.duzelt();
      const materyal = rastgeleMateryal(veri.sandiklar[tur].materyal, seviyeSerisi(seviye), 0.2, this.rastgele);
      materyalEkle(durum.materyal, materyal);
      return { tamam: true, esya, materyal };
    });
  }

  kusan(id: string): Sonuc {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    const i = durum.canta.findIndex((e) => e.id === id);
    const esya = durum.canta[i];
    if (!esya) return hata('hata.esyaYok');
    if (esya.zincir) return hata('hata.zincirli');
    if (!takilabilir(esya, siniflar[durum.sinif])) return hata('hata.baskaSinif');
    if (esya.seviye > this.gemiSeviyesi) return hata('hata.esyaSeviyesi');
    const takili = (durum.kusanilan[durum.sinif] ??= {});
    const eski = takili[esya.yuva];
    // Çıkan eşya, takılanın boşalttığı göze girer.
    if (eski) durum.canta[i] = { ...eski, goz: esya.goz! };
    else durum.canta.splice(i, 1);
    const { goz: _, ...gozsuz } = esya;
    takili[esya.yuva] = gozsuz;
    this.duzelt();
    return { tamam: true };
  }

  /** Çantayı baştan dizer, en iyisi başa gelir. Eşitlikte ötekilere bakılır. */
  sirala(olcut: SiralamaOlcutu): Sonuc {
    if (this.islem) return hata('hata.bekle');
    const olcutler = [olcut, ...SIRALAMA_OLCUTLERI.filter((x) => x !== olcut)].map((x) => SIRALAMA[x]);
    const { canta } = this.durum;
    canta.sort((a, b) => olcutler.reduce((f, deger) => f || deger(b) - deger(a), 0));
    this.diz();
    return { tamam: true };
  }

  /** Sırayı bozmadan aradaki boş gözleri kapatır. */
  duzenle(): Sonuc {
    if (this.islem) return hata('hata.bekle');
    this.durum.canta.sort((a, b) => a.goz! - b.goz!);
    this.diz();
    return { tamam: true };
  }

  /** Eşyaları listedeki sırayla gözlere koyar. Zincirli eşya yerinde kalır, ötekiler çevresine dizilir. */
  private diz(): void {
    const { canta } = this.durum;
    const dolu = new Set(canta.filter((e) => e.zincir).map((e) => e.goz));
    let goz = 0;
    for (const e of canta) {
      if (e.zincir) continue;
      while (dolu.has(goz)) goz++;
      e.goz = goz++;
    }
  }

  /** Çantadaki ya da takılı eşyayı kilitler, kilidini açar. */
  kilitle(id: string, acik: boolean): Sonuc {
    if (this.islem) return hata('hata.bekle');
    const esya = this.bul(id);
    if (!esya) return hata('hata.esyaYok');
    if (esya.zincir) return hata('hata.zincirli');
    if (acik) esya.kilitli = true;
    else delete esya.kilitli;
    return { tamam: true };
  }

  /** Eşyayı çantada `goz`e koyar. Göz doluysa ikisi yer değiştirir. */
  tasi(id: string, goz: number): Sonuc {
    const { canta } = this.durum;
    if (this.islem) return hata('hata.bekle');
    const esya = canta.find((e) => e.id === id);
    if (!esya) return hata('hata.esyaYok');
    if (!Number.isInteger(goz) || goz < 0 || goz >= this.cantaYeri) return hata('hata.islemOlmadi');
    const oradaki = canta.find((e) => e.goz === goz);
    if (esya.zincir || oradaki?.zincir) return hata('hata.zincirli');
    if (oradaki) oradaki.goz = esya.goz!;
    esya.goz = goz;
    return { tamam: true };
  }

  /** `goz` boşsa eşya oraya, doluysa ya da verilmediyse ilk boş göze gider. */
  cikar(yuva: Yuva, goz?: number): Sonuc {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    const takili = durum.kusanilan[durum.sinif] ?? {};
    const esya = takili[yuva];
    if (!esya) return hata('hata.esyaYok');
    if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaDolu');
    delete takili[yuva];
    // Yeni gelen sona eklenir ki göz doluysa yerinden olan o olsun.
    durum.canta.push(goz === undefined ? esya : { ...esya, goz });
    this.duzelt();
    return { tamam: true };
  }

  /** Çantadaki eşyayı Özel Depo'ya koyar. `yer` verilmezse ilk boş göze. */
  depoyaKoy(id: string, yer?: number): Sonuc {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    if (!this.ozelDepoAcik) return hata('hata.ozelDepoKilitli');
    const esya = durum.canta.find((e) => e.id === id);
    if (!esya) return hata('hata.esyaYok');
    if (esya.zincir) return hata('hata.zincirli');
    const i = yer ?? durum.ozelDepo.indexOf(null);
    if (durum.ozelDepo[i] !== null) return hata('hata.ozelDepoDolu');
    const { goz: _, ...gozsuz } = esya;
    durum.ozelDepo[i] = gozsuz;
    durum.canta = durum.canta.filter((e) => e !== esya);
    return { tamam: true };
  }

  /** Çantaya geri alır. `goz` boşsa oraya, yoksa ilk boş göze. */
  depodanAl(id: string, goz?: number): Sonuc {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    const i = durum.ozelDepo.findIndex((e) => e?.id === id);
    const esya = durum.ozelDepo[i];
    if (!esya) return hata('hata.esyaYok');
    if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaYerYok');
    durum.ozelDepo[i] = null;
    durum.canta.push(goz === undefined ? esya : { ...esya, goz });
    this.duzelt();
    return { tamam: true };
  }

  /**
   * Resetin ilk adımı: Özel Depo ve zincirliler dışındaki bütün eşya ve sandıkları altına çevirir, sonra `bitince` çalışır.
   * Her parça ancak tüketimi onaylanınca silinir ve altını verilir. Biri olmazsa durulur, kalanlar yerinde kalır.
   */
  async hepsiniBozdur(bitince: () => void): Promise<Sonuc<{ altin: number }>> {
    const { durum, kaynak } = this;
    return this.sirayla(async () => {
      let altin = 0;
      const ver = (miktar: number) => {
        altin += miktar;
        durum.altin += miktar;
        ekle(durum.istatistik, 'altin', miktar);
      };
      for (const esya of durum.canta.filter((e) => !e.zincir)) {
        if (!(await kaynak.tuket(esya))) return hata('hata.resetYarim');
        durum.canta = durum.canta.filter((e) => e !== esya);
        ver(esyaAltini(esya));
      }
      for (const takili of Object.values(durum.kusanilan)) {
        for (const [yuva, esya] of Object.entries(takili) as [Yuva, Esya][]) {
          if (!(await kaynak.tuket(esya))) return hata('hata.resetYarim');
          delete takili[yuva];
          ver(esyaAltini(esya));
        }
      }
      for (const tur of ['normal', 'boss'] as const) {
        while (durum.sandiklar[tur].length > 0) {
          if (!(await kaynak.sandikTuket(tur))) return hata('hata.resetYarim');
          ver(sandikAltini(tur, durum.sandiklar[tur].shift()!));
        }
      }
      bitince();
      return { tamam: true, altin };
    });
  }

  /** Bir ya da daha çok çanta eşyasını parçalar. Biri olmazsa durulur, kalanlar yerinde kalır. */
  async parcala(...idler: string[]): Promise<Sonuc<{ altin: number; materyal: Materyaller; adet: number }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const esyalar = [...new Set(idler)].map((id) => durum.canta.find((e) => e.id === id));
      const hepsi = esyalar.filter((e) => e !== undefined);
      if (hepsi.length === 0 || hepsi.length < esyalar.length) return hata('hata.esyaYok');
      if (hepsi.some((e) => e.zincir)) return hata('hata.zincirli');
      if (hepsi.some((e) => e.kilitli)) return hata('hata.kilitli');
      const toplam = { altin: 0, materyal: {} as Materyaller, adet: 0 };
      for (const esya of hepsi) {
        if (!(await this.kaynak.tuket(esya))) break; // Önce tüketim, sonra ödül
        durum.canta = durum.canta.filter((e) => e !== esya);
        const { altin, materyal } = parcalamaKazanci(esya, this.rastgele, this.hayat);
        durum.altin += altin;
        ekle(durum.istatistik, 'altin', altin);
        materyalEkle(durum.materyal, materyal);
        toplam.altin += altin;
        materyalEkle(toplam.materyal, materyal);
        toplam.adet++;
      }
      return toplam.adet > 0 ? { tamam: true, ...toplam } : hata('hata.islemOlmadi');
    });
  }

  /** Çantadaki ya da kuşanılmış eşya. */
  private bul(id: string): Esya | undefined {
    const { durum } = this;
    return [...durum.canta, ...Object.values(durum.kusanilan).flatMap((k) => Object.values(k))].find((e) => e.id === id);
  }
  private ode({ altin, materyal }: Bedel): void {
    const { durum } = this;
    durum.altin -= altin;
    for (const [ad, n] of Object.entries(materyal) as [Materyal, number][]) durum.materyal[ad] = (durum.materyal[ad] ?? 0) - n;
  }

  /**
   * Boş yuvaya 1 Veri Kartı ile rastgele ek özellik basar. Eşya artık satılamaz.
   * `onay`, satılabilir eşyada oyuncunun uyarıyı gördüğünü belirtir.
   */
  async kartBas(id: string, onay: boolean): Promise<Sonuc<{ esya: Esya }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const esya = this.bul(id);
      if (!esya) return hata('hata.esyaYok');
      if (esya.zincir) return hata('hata.zincirli');
      if ((esya.ekler?.length ?? 0) >= ekYuvaSayisi(esya)) return hata('hata.ekYuvaYok');
      if ((durum.materyal.veriKarti ?? 0) < 1) return hata('hata.kartYok');
      if (esya.satilabilir) {
        if (!onay) return hata('hata.onayGerek');
        if (!(await this.kaynak.tuket(esya))) return hata('hata.islemOlmadi'); // Steam eşyası oyun içi eşyaya dönüşür
        esya.satilabilir = false;
      }
      this.ode({ altin: 0, materyal: { veriKarti: 1 } });
      esya.ekler = [...(esya.ekler ?? []), ekUret(esya, esya.ekler?.length ?? 0, this.rastgele)];
      return { tamam: true, esya };
    });
  }

  /** Dolu yuva için yeni sonuç çeker. Oyuncu `islemeSec` ile eskisini ya da yenisini seçer. */
  yenidenIsle(id: string, yuva: number): Sonuc<{ esya: Esya }> {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    const esya = this.bul(id);
    if (!esya) return hata('hata.esyaYok');
    if (esya.bekleyenEk) return hata('hata.onceSec');
    const bedel = islemeBedeli(esya, this.hayat);
    const engel = islemeEngeli(esya, yuva) ?? ((durum.materyal.veriKarti ?? 0) < 1 ? 'hata.kartYok' : bedelEngeli(bedel, durum));
    if (engel) return hata(engel);
    this.ode(bedel);
    esya.islemeYuvalari = [...new Set([...(esya.islemeYuvalari ?? []), yuva])];
    esya.bekleyenEk = { yuva, ek: ekUret(esya, yuva, this.rastgele) };
    return { tamam: true, esya };
  }

  islemeSec(id: string, yeni: boolean): Sonuc<{ esya: Esya }> {
    const esya = this.bul(id);
    if (!esya?.bekleyenEk) return hata('hata.islemOlmadi');
    const { yuva, ek } = esya.bekleyenEk;
    if (yeni) esya.ekler = esya.ekler!.map((e, i) => (i === yuva ? ek : e));
    delete esya.bekleyenEk;
    return { tamam: true, esya };
  }

  /** Parçası rastgele, silahsa oynanan sınıfın silahı olan yeni eşyayı çantaya koyar. */
  private yeniEsya(on: string, seviye: number, nadirlik: number): Esya {
    const { durum, rastgele } = this;
    const id = `${on}${Math.floor(durum.sayac.oynanan)}-${Math.floor(rastgele() * 2 ** 40).toString(36)}`;
    const esya = esyaYap(id, sec(YUVALAR, rastgele), seviye, nadirlik, siniflar[durum.sinif], rastgele);
    durum.canta.unshift(esya);
    this.duzelt();
    return esya;
  }

  uret(tarif: Tarif, seviye: number): Sonuc<{ esya: Esya }> {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    if (!seviyeUretilir(seviye, durum.enYuksek)) return hata('hata.seviyeKilitli');
    if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaDolu');
    const bedel = uretimBedeli(tarif, seviye, this.hayat);
    const engel = bedelEngeli(bedel, durum);
    if (engel) return hata(engel);
    this.ode(bedel);
    const esya = this.yeniEsya('u', seviye, agirlikliSec(uretimOranlari(tarif, this.hayat), this.rastgele));
    esya.satilabilir = esya.nadirlik >= veri.satisEnAzNadirlik;
    esyaGeldi(durum.istatistik, esya);
    return { tamam: true, esya };
  }

  /** Aynı seviye ve nadirlikten 9 çanta eşyası, bir üst nadirlikten rastgele 1 eşya olur. Şans tutmazsa aynı nadirlikten 1 eşya kalır. */
  async birlestir(idler: readonly string[]): Promise<Sonuc<{ esya: Esya }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const esyalar = durum.canta.filter((e) => idler.includes(e.id));
      if (esyalar.length !== idler.length || !birlestirilir(esyalar)) return hata('hata.birlestirilemez');
      if (!(await this.kaynak.tuketHepsi(esyalar))) return hata('hata.islemOlmadi');
      durum.canta = durum.canta.filter((e) => !esyalar.includes(e));
      const { seviye, nadirlik } = esyalar[0]!;
      const oldu = this.rastgele() < birlestirmeSansi(nadirlik);
      const esya = this.yeniEsya('b', seviye, nadirlik + Number(oldu));
      esya.satilabilir = esya.nadirlik >= veri.satisEnAzNadirlik; // Kadim ve Kozmik yalnızca buradan çıkar
      if (oldu) esyaGeldi(durum.istatistik, esya); // Şans tutmazsa kalan eşya yeni sayılmaz
      return { tamam: true, esya };
    });
  }

  /** Steam işlemleri de aynı sıradan geçer. */
  async sirayla<T>(is: () => Promise<Sonuc<T>>): Promise<Sonuc<T>> {
    if (this.islem) return hata('hata.bekle');
    return this.yurut(is).catch((e: unknown) => {
      console.error('Eşya işlemi başarısız:', e);
      return hata('hata.islemOlmadi');
    });
  }

  private yurut<T>(is: () => Promise<T>): Promise<T> {
    const p = is();
    const bitince = p.catch(() => {}).then(() => {
      this.islem = null;
    });
    this.islem = bitince;
    return p.finally(() => bitince);
  }
}
