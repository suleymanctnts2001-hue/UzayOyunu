import type { Anahtar } from '../dil';
import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';
import { kartAdi, MATERYALLER, materyalEkle, materyalKimligi, seviyeBul, type Materyal, type Materyaller } from './ekonomi';
import { bedelEngeli, birlestirmeEngeli, birlestirmeSansi, ekYuvaSayisi, islemeBedeli, islemeEngeli, kristalBedeli, parcaUcreti, type Bedel } from './uretim';
import { cantadakiler, ekUret, esyaGucu, esyaYap, gozleriDuzelt, parcalamaKazanci, rastgeleMateryal, sec, takilabilir, YUVALAR, type Esya, type SandikTuru, type SinifSilahi, type Yuva } from './esya';
import { sandikSeviyesi } from './esyaSeviyesi';
import { bagliSandik } from './dunyaEtkinligi';
import type { EsyaKaynagi } from './esyaKaynagi';
import { sandiginSeviyesi, sandikBagliMi } from './dunyaEtkinligi';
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
    const { canta, materyalGoz } = this.durum;
    const eldeki = this.eldekiMateryaller;
    const yer = this.gozSayisi;
    const dolu = new Set<number>();
    for (const ad of MATERYALLER) {
      const goz = materyalGoz[ad];
      if (goz === undefined) continue;
      if (!eldeki.includes(ad) || !Number.isInteger(goz) || goz < 0 || goz >= yer || dolu.has(goz)) delete materyalGoz[ad];
      else dolu.add(goz);
    }
    gozleriDuzelt(canta, yer, dolu);
    for (const e of canta) if (e.goz !== undefined) dolu.add(e.goz);
    let bos = 0;
    for (const ad of eldeki) {
      if (materyalGoz[ad] !== undefined) continue;
      while (dolu.has(bos)) bos++;
      dolu.add((materyalGoz[ad] = bos));
    }
  }
  private get eldekiMateryaller(): Materyal[] {
    return MATERYALLER.filter((ad) => (this.durum.materyal[ad] ?? 0) > 0);
  }
  /** Materyaller çantanın yerinden yemez: eldeki her çeşit için bir göz eklenir. */
  private get gozSayisi(): number {
    return this.cantaYeri + this.eldekiMateryaller.length;
  }

  /** Oynanan sınıfın seviyesi: eşyanın seviyesi bunu geçemez. */
  get gemiSeviyesi(): number {
    return seviyeBul(this.durum.tecrube[this.durum.sinif] ?? 0);
  }
  get cantaYeri(): number {
    return veri.cantaYeri + this.hayat.cantaYeri;
  }
  get cantaDolu(): boolean {
    return cantadakiler(this.durum.canta).length >= this.cantaYeri;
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
    if (durum.sandiklar[tur].length === 0 || this.cantaDolu) return;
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

  /** Kesin gelen sandık, sınıra ve bekleme süresine bakmaz. Steam'den istenmediği için etkinlik ödülleri gibi içinden çıkan satılamaz. */
  sandikKoy(tur: SandikTuru): void {
    const { durum } = this;
    const seviye = sandikSeviyesi(tur, durum.n, this.rastgele);
    durum.sandiklar[tur].push(bagliSandik(seviye));
    this.olay({ tur: 'sandik', sandik: tur, seviye });
  }

  async sandikAc(tur: SandikTuru): Promise<Sonuc<{ esya: Esya; materyal: Materyaller }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const sandik = durum.sandiklar[tur][0];
      if (sandik === undefined) return hata('hata.sandikYok');
      if (this.cantaDolu) return hata('hata.cantaDolu');
      const esya = await this.kaynak.sandikAc(tur, sandiginSeviyesi(sandik), this.silahlar);
      if (!esya) return hata('hata.islemOlmadi');
      if (sandikBagliMi(sandik)) Object.assign(esya, { satilabilir: false, bagli: true });
      durum.sandiklar[tur].shift();
      ekle(durum.istatistik, 'sandik', 1);
      esyaGeldi(durum.istatistik, esya);
      durum.canta.unshift(esya);
      durum.yeniEsya++;
      this.duzelt();
      const materyal = rastgeleMateryal(veri.sandiklar[tur].materyal, 0.2, this.rastgele);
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
    const { canta, materyalGoz } = this.durum;
    this.duzelt();
    canta.sort((a, b) => (a.goz ?? 0) - (b.goz ?? 0));
    const sira = [...cantadakiler(canta).map((e) => e.goz!), ...Object.values(materyalGoz)].sort((a, b) => a - b);
    for (const e of cantadakiler(canta)) e.goz = sira.indexOf(e.goz!);
    for (const ad of this.eldekiMateryaller) materyalGoz[ad] = sira.indexOf(materyalGoz[ad]!);
    return { tamam: true };
  }

  /** Eşyaları listedeki sırayla gözlere koyar, materyaller arkalarına gelir. */
  private diz(): void {
    this.durum.materyalGoz = {};
    cantadakiler(this.durum.canta).forEach((e, i) => (e.goz = i));
    this.duzelt();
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

  /** Eşyayı ya da materyali (`m:disli`) çantada `goz`e koyar. Göz doluysa ikisi yer değiştirir. */
  tasi(id: string, goz: number): Sonuc {
    const { canta, materyalGoz } = this.durum;
    if (this.islem) return hata('hata.bekle');
    this.duzelt();
    const materyal = this.eldekiMateryaller.find((ad) => materyalKimligi(ad) === id);
    const esya = canta.find((e) => e.id === id);
    if (!esya && !materyal) return hata('hata.esyaYok');
    if (!Number.isInteger(goz) || goz < 0 || goz >= this.gozSayisi) return hata('hata.islemOlmadi');
    if (esya?.zincir) return hata('hata.zincirli');
    const eski = materyal ? materyalGoz[materyal]! : esya!.goz!;
    const oradakiEsya = canta.find((e) => e.goz === goz);
    const oradakiMateryal = this.eldekiMateryaller.find((ad) => materyalGoz[ad] === goz);
    if (oradakiEsya) oradakiEsya.goz = eski;
    if (oradakiMateryal) materyalGoz[oradakiMateryal] = eski;
    if (materyal) materyalGoz[materyal] = goz;
    else esya!.goz = goz;
    return { tamam: true };
  }

  /** `goz` boşsa eşya oraya, doluysa ya da verilmediyse ilk boş göze gider. */
  cikar(yuva: Yuva, goz?: number): Sonuc {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    const takili = durum.kusanilan[durum.sinif] ?? {};
    const esya = takili[yuva];
    if (!esya) return hata('hata.esyaYok');
    if (this.cantaDolu) return hata('hata.cantaDolu');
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
    if (this.cantaDolu) return hata('hata.cantaYerYok');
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
          ver(sandikAltini(tur, sandiginSeviyesi(durum.sandiklar[tur].shift()!)));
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
   * Boş yuvaya eşyanın kendi rengindeki 1 Veri Kartı ile rastgele ek özellik basar. Eşya artık satılamaz.
   * `onay`, satılabilir eşyada oyuncunun uyarıyı gördüğünü belirtir.
   */
  async kartBas(id: string, onay: boolean): Promise<Sonuc<{ esya: Esya }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const esya = this.bul(id);
      if (!esya) return hata('hata.esyaYok');
      if (esya.zincir) return hata('hata.zincirli');
      if ((esya.ekler?.length ?? 0) >= ekYuvaSayisi(esya)) return hata('hata.ekYuvaYok');
      if ((durum.materyal[kartAdi(esya.nadirlik)] ?? 0) < 1) return hata('hata.kartYok');
      if (esya.satilabilir) {
        if (!onay) return hata('hata.onayGerek');
        if (!(await this.kaynak.tuket(esya))) return hata('hata.islemOlmadi'); // Steam eşyası oyun içi eşyaya dönüşür
        esya.satilabilir = false;
      }
      this.ode({ altin: 0, materyal: { [kartAdi(esya.nadirlik)]: 1 } });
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
    const engel = islemeEngeli(esya, yuva) ?? ((durum.materyal[kartAdi(esya.nadirlik)] ?? 0) < 1 ? 'hata.kartYok' : bedelEngeli(bedel, durum));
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

  /**
   * 5-9 eşya, eksik yerler kristalle, bir üst nadirlikten 1 eşya olur. `parca` altınla seçilir, null rastgeledir.
   * Sonuç burada belirlenir ve hemen kaydedilir, canlandırma yalnızca gösterir. Şans tutmazsa `esya` gelmez, seçim altını alınmaz.
   */
  async birlestir(idler: readonly string[], parca: Yuva | null = null): Promise<Sonuc<{ esya?: Esya }>> {
    const { durum, rastgele } = this;
    return this.sirayla(async () => {
      const esyalar = [...new Set(idler)].flatMap((id) => durum.canta.find((e) => e.id === id) ?? []);
      if (esyalar.length !== idler.length) return hata('hata.birlestirilemez');
      const engel = birlestirmeEngeli(esyalar, parca, durum, this.hayat);
      if (engel) return hata(engel);
      const { nadirlik } = esyalar[0]!;
      const oldu = rastgele() < birlestirmeSansi(nadirlik);
      const iade = oldu ? 0 : veri.basarisizlikta_iade;
      const giden = [...esyalar].sort((a, b) => esyaGucu(b) - esyaGucu(a)).slice(iade);
      if (!(await this.kaynak.tuketHepsi(giden))) return hata('hata.islemOlmadi');
      this.ode({ altin: oldu && parca ? parcaUcreti(esyalar, this.hayat) : 0, materyal: kristalBedeli(nadirlik, esyalar.length) ?? {} });
      durum.canta = durum.canta.filter((e) => !giden.includes(e));
      ekle(durum.istatistik, 'birlestirme', 1);
      if (!oldu) return { tamam: true };
      const yuva = parca ?? sec(YUVALAR, rastgele);
      // Rastgele silah sahip olunan bütün sınıflardan, altınla seçilen silah oynanan gemiden gelir.
      const silahlar = parca || !this.silahlar ? siniflar[durum.sinif] : sec(this.silahlar, rastgele);
      const id = `b${Math.floor(durum.sayac.oynanan)}-${Math.floor(rastgele() * 2 ** 40).toString(36)}`;
      const esya = esyaYap(id, yuva, sec(esyalar, rastgele).seviye, nadirlik + 1, silahlar, rastgele);
      if (esyalar.some((e) => e.bagli)) esya.bagli = true;
      esya.satilabilir = !esya.bagli && esya.nadirlik >= veri.satisEnAzNadirlik; // Kadim ve Kozmik yalnızca buradan çıkar
      durum.canta.unshift(esya);
      this.duzelt();
      esyaGeldi(durum.istatistik, esya);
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
