import type { Anahtar } from '../dil';
import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';
import { bolumBul } from './bolum';
import { materyalEkle, type Materyal, type Materyaller } from './ekonomi';
import { bedelEngeli, birlestirilir, birlestirmeSansi, ekYuvaSayisi, islemeBedeli, islemeEngeli, sektorUretilir, uretimBedeli, uretimOranlari, type Bedel, type Tarif } from './uretim';
import { agirlikliSec, ekUret, esyaYap, gozleriDuzelt, parcalamaKazanci, rastgeleMateryal, sec, takilabilir, YUVALAR, type Esya, type SandikTuru, type SinifSilahi, type Yuva } from './esya';
import type { EsyaKaynagi } from './esyaKaynagi';
import { bosHayatBonusu, type HayatBonusu } from './hayat';
import { ekle, esyaGeldi } from './istatistik';
import type { OyunDurumu } from './kayit';
import type { Rastgele } from './rastgele';
import { esyaAltini, sandikAltini } from './reset';

export type Sonuc<T = object> = ({ tamam: true } & T) | { tamam: false; hata: Anahtar };
const hata = (anahtar: Anahtar): { tamam: false; hata: Anahtar } => ({ tamam: false, hata: anahtar });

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
    private readonly olay: (o: { tur: 'sandik'; sandik: SandikTuru }) => void,
  ) {}

  /** Çantaya dışarıdan eşya konunca çağrılır. */
  duzelt(): void {
    gozleriDuzelt(this.durum.canta, this.cantaYeri);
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
    const { sektor } = bolumBul(durum.n);
    void this.yurut(async () => {
      if (!(await this.kaynak.sandikIste(tur, gecen))) return;
      durum.sayac.sonSandik[tur] = durum.sayac.oynanan;
      durum.sandiklar[tur].push(sektor);
      this.olay({ tur: 'sandik', sandik: tur });
    });
  }

  async sandikAc(tur: SandikTuru): Promise<Sonuc<{ esya: Esya; materyal: Materyaller }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const sektor = durum.sandiklar[tur][0];
      if (sektor === undefined) return hata('hata.sandikYok');
      if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaDolu');
      const esya = await this.kaynak.sandikAc(tur, sektor, this.silahlar);
      if (!esya) return hata('hata.islemOlmadi');
      durum.sandiklar[tur].shift();
      ekle(durum.istatistik, 'sandik', 1);
      esyaGeldi(durum.istatistik, esya);
      durum.canta.unshift(esya);
      this.duzelt();
      const materyal = rastgeleMateryal(veri.sandiklar[tur].materyal, sektor, 0.2, this.rastgele);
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
    if (!takilabilir(esya, siniflar[durum.sinif])) return hata('hata.baskaSinif');
    // Özel Depo'dan ya da pazardan gelen eşya, kendi sektörünü bekler.
    if (esya.sektor > bolumBul(durum.enYuksek).sektor) return hata('hata.sektoreGel');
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

  /** Eşyayı çantada `goz`e koyar. Göz doluysa ikisi yer değiştirir. */
  tasi(id: string, goz: number): Sonuc {
    const { canta } = this.durum;
    if (this.islem) return hata('hata.bekle');
    const esya = canta.find((e) => e.id === id);
    if (!esya) return hata('hata.esyaYok');
    if (!Number.isInteger(goz) || goz < 0 || goz >= this.cantaYeri) return hata('hata.islemOlmadi');
    const oradaki = canta.find((e) => e.goz === goz);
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
    const i = yer ?? durum.ozelDepo.indexOf(null);
    if (durum.ozelDepo[i] !== null) return hata('hata.ozelDepoDolu');
    const { goz: _, ...gozsuz } = esya;
    durum.ozelDepo[i] = gozsuz;
    durum.canta = durum.canta.filter((e) => e !== esya);
    return { tamam: true };
  }

  depodanAl(id: string): Sonuc {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    const i = durum.ozelDepo.findIndex((e) => e?.id === id);
    const esya = durum.ozelDepo[i];
    if (!esya) return hata('hata.esyaYok');
    if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaDolu');
    durum.ozelDepo[i] = null;
    durum.canta.push(esya);
    this.duzelt();
    return { tamam: true };
  }

  /**
   * Resetin ilk adımı: Özel Depo dışındaki bütün eşya ve sandıkları altına çevirir, sonra `bitince` çalışır.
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
      for (const esya of [...durum.canta]) {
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

  async parcala(id: string): Promise<Sonuc<{ altin: number; materyal: Materyaller }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const esya = durum.canta.find((e) => e.id === id);
      if (!esya) return hata('hata.esyaYok');
      if (!(await this.kaynak.tuket(esya))) return hata('hata.islemOlmadi'); // Önce tüketim, sonra ödül
      durum.canta = durum.canta.filter((e) => e !== esya);
      const kazanc = parcalamaKazanci(esya, this.rastgele, this.hayat);
      durum.altin += kazanc.altin;
      ekle(durum.istatistik, 'altin', kazanc.altin);
      materyalEkle(durum.materyal, kazanc.materyal);
      return { tamam: true, ...kazanc };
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
  private yeniEsya(on: string, sektor: number, nadirlik: number): Esya {
    const { durum, rastgele } = this;
    const id = `${on}${Math.floor(durum.sayac.oynanan)}-${Math.floor(rastgele() * 2 ** 40).toString(36)}`;
    const esya = esyaYap(id, sec(YUVALAR, rastgele), sektor, nadirlik, siniflar[durum.sinif], rastgele);
    durum.canta.unshift(esya);
    this.duzelt();
    return esya;
  }

  uret(tarif: Tarif, sektor: number): Sonuc<{ esya: Esya }> {
    const { durum } = this;
    if (this.islem) return hata('hata.bekle');
    if (!sektorUretilir(sektor, durum.enYuksek)) return hata('hata.sektorKilitli');
    if (durum.canta.length >= this.cantaYeri) return hata('hata.cantaDolu');
    const bedel = uretimBedeli(tarif, sektor, this.hayat);
    const engel = bedelEngeli(bedel, durum);
    if (engel) return hata(engel);
    this.ode(bedel);
    const esya = this.yeniEsya('u', sektor, agirlikliSec(uretimOranlari(tarif, this.hayat), this.rastgele));
    esyaGeldi(durum.istatistik, esya);
    return { tamam: true, esya };
  }

  /** Aynı seri ve nadirlikten 9 çanta eşyası, bir üst nadirlikten rastgele 1 eşya olur. Şans tutmazsa aynı nadirlikten 1 eşya kalır. */
  async birlestir(idler: readonly string[]): Promise<Sonuc<{ esya: Esya }>> {
    const { durum } = this;
    return this.sirayla(async () => {
      const esyalar = durum.canta.filter((e) => idler.includes(e.id));
      if (esyalar.length !== idler.length || !birlestirilir(esyalar)) return hata('hata.birlestirilemez');
      if (!(await this.kaynak.tuketHepsi(esyalar))) return hata('hata.islemOlmadi');
      durum.canta = durum.canta.filter((e) => !esyalar.includes(e));
      const { sektor, nadirlik } = esyalar[0]!;
      const oldu = this.rastgele() < birlestirmeSansi(nadirlik);
      const esya = this.yeniEsya('b', sektor, nadirlik + Number(oldu));
      if (oldu) esyaGeldi(durum.istatistik, esya); // Şans tutmazsa kalan eşya yeni sayılmaz
      return { tamam: true, esya };
    });
  }

  private async sirayla<T>(is: () => Promise<Sonuc<T>>): Promise<Sonuc<T>> {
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
