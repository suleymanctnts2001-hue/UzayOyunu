import type { Anahtar } from '../dil';
import steam from '../veri/steamEsya.json';
import type { Depo, Sonuc } from './depo';
import type { Esya, Yuva } from './esya';
import type { OyunDurumu } from './kayit';
import { cesitBul, cesittenEsya, hakBasamagi, steamNo, type SteamCesidi } from './steamTanim';

/** Steam envanterindeki tek eşya: kendi numarası ve tanım numarası. */
export interface SteamKalemi {
  no: string;
  tanim: number;
}

/**
 * Steam Inventory Service'in kullandığımız kısmı. Kesin ret `false` ya da null döner.
 * Cevap gelmediyse (kopma) hata fırlatılır: işlem olmuş da olabilir, olmamış da.
 */
export interface SteamBaglantisi {
  bagli(): boolean;
  /** Steam eski listeyi en çok bu kadar milisaniye yineleyebilir. */
  readonly onbellek: number;
  readonly sahte?: true;
  /** Bütün envanter. Eksik okunduysa null. */
  envanter(): Promise<SteamKalemi[] | null>;
  /** TriggerItemDrop */
  hakIste(uretec: number): Promise<SteamKalemi | null>;
  /** AddPromoItem */
  belgeIste(tanim: number): Promise<SteamKalemi | null>;
  /** ExchangeItems: malzemeyi tüketir, hedefi verir. */
  takas(hedef: number, malzeme: readonly string[]): Promise<SteamKalemi[] | null>;
  /** GetServerRealTime, ms. Süreler bilgisayar saatine bağlı değildir. */
  simdi(): number;
  /** ConsumeItem */
  tuket(no: string): Promise<boolean>;
}

/**
 * Defterdeki eşyanın aşaması. Defter, Steam'e gitmeden önce diske yazılır:
 * oyun nerede kapanırsa kapansın kaldığı yer bilinir, eski kayda dönülse de eşya çoğalmaz.
 */
type Asama =
  | { asama: 'cekiliyor'; esya: Esya; an: number; bilinen: string[]; /** Harcanan hak, '' ise bilinmiyor. */ hak?: string }
  /** `an`: Steam'e çekildiği an, geri alma süresi bundan sayılır. */
  | { asama: 'steamde'; esya: Esya; an: number; no: string; /** Listede ilk görülmediği an. */ gorunmez?: number; /** Olmadı sayılan geri çekmenin fişi geç görünürse diye. */ fisler?: string[] }
  /** Steam eşyayı silip yerine fiş verecek. `fisler`: istekten önce eldeki fişler, yenisi bizimkidir. */
  | { asama: 'aliniyor'; esya: Esya; an: number; no: string; fisler: string[]; cekim?: number }
  /** Fiş geldi, oyundaki eşya henüz verilmedi. */
  | { asama: 'verilecek'; esya: Esya; an: number; fis: string }
  /** Steam'den çıktı. İlan iptal edilirse aynı numarayla dönebilir, süresi `cekim`den sürer. */
  | { asama: 'gitti'; an: number; no?: string; cekim?: number }
  | { asama: 'geri'; an: number };

export interface CekmeYuvasi {
  tanim: number;
  /** Yuvanın yeniden açılacağı an (ms). */
  bitis: number;
}
export interface SteamDefteri {
  surum: 1;
  esyalar: Record<string, Asama>;
  yuvalar: (CekmeYuvasi | null)[];
  /** Steam hakkı gelince çekilecek eşyalar. */
  sira: string[];
  /** Eşyası verilmiş fişler, bir daha kullanılmaz. */
  fisler: string[];
}
export const YUVA_SAYISI = steam.cekme.yuva + steam.cekme.dlcYuva;
const GUN = 24 * 60 * 60 * 1000;
export const yeniDefter = (): SteamDefteri => ({ surum: 1, esyalar: {}, yuvalar: Array.from({ length: YUVA_SAYISI }, () => null), sira: [], fisler: [] });
export function defterCoz(ham: unknown): SteamDefteri {
  const d = ham as SteamDefteri | null;
  if (d?.surum !== 1 || typeof d.esyalar !== 'object' || !Array.isArray(d.yuvalar) || !Array.isArray(d.sira)) return yeniDefter();
  return { ...d, fisler: Array.isArray(d.fisler) ? d.fisler : [], yuvalar: yeniDefter().yuvalar.map((_, i) => d.yuvalar[i] ?? null) };
}

export interface SteamHaberi {
  an: number;
  cesit: SteamCesidi;
  /** Çekilemediyse nedeni. Yoksa eşya Steam envanterinden çıkmıştır. */
  neden?: Anahtar;
}
/** Pencerenin gördüğü. */
export interface SteamGoruntusu {
  bagli: boolean;
  yuvalar: (CekmeYuvasi | null)[];
  dlc: boolean;
  sira: string[];
  /** Bir önceki denemede eşyaların neden çekilemediği. */
  hatalar: Record<string, Anahtar>;
  /** Steam'deki eşyalar. `id`: çantadaki zincirli kopya, pazardan alındıysa null. */
  esyalar: { no: string; cesit: SteamCesidi; id: string | null; /** Oyuna alınabileceği an (ms), 0 ise hemen. */ acilis: number; /** Listede artık yok: ilanda, satılmış ya da takas edilmiş olabilir. */ gorunmez?: true }[];
  haber: SteamHaberi | null;
  /** Yuva sürelerinin saati ile bilgisayar saati arasındaki fark (ms), yalnız denemede sıfırdan farklı. */
  saatFarki: number;
}
export const KAPALI_STEAM: SteamGoruntusu = { bagli: false, yuvalar: yeniDefter().yuvalar, dlc: false, sira: [], hatalar: {}, esyalar: [], haber: null, saatFarki: 0 };

/** Steam'e çekilebilir mi? Yalnızca çantadaki, kart basılmamış, zincirsiz ve kilitsiz Epik ve üstü. */
export const cekilebilir = (e: Esya) => e.satilabilir && !e.bagli && !e.zincir && !e.kilitli && !e.ekler?.length && steamNo(e) !== null;

const hata = (anahtar: Anahtar): { tamam: false; hata: Anahtar } => ({ tamam: false, hata: anahtar });
/** Kesin ret: Steam'de hiçbir şey değişmedi. */
class Ret extends Error {
  constructor(readonly anahtar: Anahtar) {
    super(anahtar);
  }
}

export class SteamCekme {
  private sonListe: SteamKalemi[] = [];
  private hatalar: Record<string, Anahtar> = {};
  private haber: SteamHaberi | null = null;
  /** Üst üste kaç tam okumada bulunamadı? */
  private readonly yok = new Map<string, number>();

  constructor(
    private readonly durum: OyunDurumu,
    private readonly depo: Depo,
    private readonly baglanti: SteamBaglantisi,
    private readonly defter: SteamDefteri,
    /** Defteri diske yazar. Yazılamazsa false, o zaman Steam'e gidilmez. */
    private readonly defterYaz: (d: SteamDefteri) => boolean,
    private readonly kaydet: () => void,
    private readonly gucuYenile: () => void = () => {},
  ) {}

  /** Zincirlenen eşyanın gözü boşalır, zinciri çözülen boş göze girer. */
  private cantayiYaz(): void {
    this.depo.duzelt();
    this.kaydet();
  }
  private readonly simdi = () => this.baglanti.simdi();

  goruntu(): SteamGoruntusu {
    const listede = new Set(this.sonListe.map((x) => x.no));
    const zincirli = new Map(this.durum.canta.filter((e) => e.zincir).map((e) => [e.zincir!.no, e.id]));
    return {
      bagli: this.baglanti.bagli(), yuvalar: this.defter.yuvalar, dlc: this.depo.ozelDepoAcik, sira: this.defter.sira, hatalar: this.hatalar, haber: this.haber,
      saatFarki: Math.round((this.simdi() - Date.now()) / 60_000) * 60_000,
      esyalar: [
        ...this.sonListe.flatMap(({ no, tanim }) => {
          const cesit = cesitBul(tanim);
          return cesit ? [{ no, cesit, id: zincirli.get(no) ?? null, acilis: this.geriAlmaAni(no) }] : [];
        }),
        ...Object.entries(this.defter.esyalar).flatMap(([id, k]) => ((k.asama === 'steamde' || k.asama === 'aliniyor') && !listede.has(k.no) // Çantada görünmez, bağlantı yokken de burada dursun
          ? [{ no: k.no, cesit: cesitBul(steamNo(k.esya)!)!, id, acilis: this.geriAlmaAni(k.no), ...(k.asama === 'steamde' && k.gorunmez !== undefined && { gorunmez: true as const }) }] : [])),
      ].sort((a, b) => Number(!a.id) - Number(!b.id)),
    };
  }

  /** Oyundan çekilen eşya `geriAlmaGun` gün geri alınamaz. Pazardan alınanda bekleme yoktur, 0 döner. */
  private geriAlmaAni(no: string): number {
    for (const k of Object.values(this.defter.esyalar)) {
      if (!('no' in k) || k.no !== no) continue;
      const cekim = k.asama === 'steamde' ? k.an : k.cekim;
      return cekim === undefined ? 0 : cekim + steam.cekme.geriAlmaGun * GUN;
    }
    return 0; // Pazardan alınanda bekleme yok (DENEME)
  }

  /** Boş ve açık yuvalar, önce herkese açık olanlar. */
  private bosYuvalar(): number[] {
    const acik = this.depo.ozelDepoAcik ? YUVA_SAYISI : steam.cekme.yuva;
    return this.defter.yuvalar.flatMap((y, i) => (i < acik && (!y || y.bitis <= this.simdi()) ? [i] : []));
  }

  /** Eşyaları sıraya koyar ve sırayla işler. Birinin başarısızlığı ötekileri etkilemez. */
  async cek(idler: readonly string[]): Promise<Sonuc> {
    if (!this.baglanti.bagli()) return hata('hata.steamYok');
    const yeni = [...new Set(idler)].filter((id) => !this.defter.sira.includes(id));
    if (yeni.length === 0 || yeni.some((id) => !this.durum.canta.some((e) => e.id === id && cekilebilir(e)))) return hata('hata.cekilemez');
    if (this.defter.sira.length + yeni.length > this.bosYuvalar().length) return hata('hata.steamYuva');
    this.hatalar = {};
    this.defter.sira.push(...yeni);
    this.defterYaz(this.defter);
    await this.sirayiIsle();
    return { tamam: true };
  }

  siradanCikar(id: string): Sonuc {
    if (this.depo.islem) return hata('hata.bekle');
    this.defter.sira = this.defter.sira.filter((x) => x !== id);
    delete this.hatalar[id];
    this.defterYaz(this.defter);
    return { tamam: true };
  }

  /** Bekleyen eşyaları dener. Hakkı henüz gelmeyen sırada kalır. */
  async sirayiIsle(): Promise<void> {
    if (!this.baglanti.bagli()) return;
    for (const id of [...this.defter.sira]) {
      const sonuc = await this.depo.sirayla(() => this.birTane(id));
      if (sonuc.tamam) delete this.hatalar[id];
      else {
        if (sonuc.hata === 'hata.bekle') return; // Başka işlem sürüyor, sonra yine denenir
        this.hatalar[id] = sonuc.hata;
        if (sonuc.hata === 'hata.steamHak') return; // Sonrakiler de aynı hakkı bekler
        const esya = this.durum.canta.find((e) => e.id === id);
        if (esya) this.haber = { an: this.simdi(), cesit: cesitBul(steamNo(esya)!)!, neden: sonuc.hata };
      }
      this.defter.sira = this.defter.sira.filter((x) => x !== id);
      this.defterYaz(this.defter);
    }
  }

  private async birTane(id: string): Promise<Sonuc> {
    const { defter, durum } = this;
    const esya = durum.canta.find((e) => e.id === id);
    if (!esya || !cekilebilir(esya)) return hata('hata.cekilemez');
    const yuva = this.bosYuvalar()[0];
    if (yuva === undefined) return hata('hata.steamYuva');
    const liste = await this.oku();
    if (!liste) return hata('hata.steamYok');
    const hedef = steamNo(esya)!;
    const { goz: _, ...saklanan } = esya;
    const onceki = defter.esyalar[id];
    const geriKoy = () => (defter.esyalar[id] = onceki ?? { asama: 'geri', an: this.simdi() });
    const kayit: Asama = { asama: 'cekiliyor', esya: saklanan, an: this.simdi(), bilinen: liste.filter((x) => x.tanim === hedef).map((x) => x.no) };
    defter.esyalar[id] = kayit;
    if (!this.defterYaz(defter)) {
      geriKoy();
      return hata('hata.steamDefter');
    }
    try {
      // Sonucu belirsiz bir çekmenin hakkı ona ayrılır: başkası harcarsa o eşya satılmış sanılıp silinirdi
      const ayrilan = new Set(Object.values(defter.esyalar).flatMap((k) => (k.asama === 'cekiliyor' && k.hak ? [k.hak] : [])));
      const hak = await this.hakBul(hakBasamagi(esya.seviye), yuva >= steam.cekme.yuva, liste.filter((x) => !ayrilan.has(x.no)));
      kayit.hak = hak.no;
      esya.zincir = { no: '' }; // Cevap belirsiz kalırsa eşya kullanılamasın
      if (!this.defterYaz(defter)) throw new Ret('hata.steamDefter');
      this.cantayiYaz();
      const gelen = (await this.baglanti.takas(hedef, [hak.no]))?.find((x) => x.tanim === hedef);
      if (!gelen) throw new Ret('hata.steamRet');
      this.cekildi(id, esya, gelen.no, yuva);
      return { tamam: true };
    } catch (e) {
      if (e instanceof Ret || kayit.hak === undefined) { // Eşya değişmedi. Alınmış hak Steam'de durur, sonrakinde kullanılır
        geriKoy();
        delete esya.zincir;
        this.defterYaz(defter);
        this.cantayiYaz();
        return hata(e instanceof Ret ? e.anahtar : 'hata.steamYok');
      }
      return hata('hata.steamBelirsiz'); // `esitle` karar verir
    }
  }

  private cekildi(id: string, esya: Esya, no: string, yuva = this.bosYuvalar()[0]): void {
    const { goz: _, zincir: __, ...saklanan } = esya;
    this.defter.esyalar[id] = { asama: 'steamde', esya: saklanan, an: this.simdi(), no };
    if (yuva !== undefined) this.defter.yuvalar[yuva] = { tanim: steamNo(esya)!, bitis: this.simdi() + steam.cekme.gun * GUN };
    this.defterYaz(this.defter);
    esya.zincir = { no };
    this.sonListe = [...this.sonListe.filter((x) => x.no !== no), { no, tanim: steamNo(esya)! }];
    this.cantayiYaz();
  }

  /** Eldeki hakkı kullanır, yoksa yenisini ister. Yüksek seviye için hakkı belgeyle yükseltir. */
  private async hakBul(basamak: number, dlc: boolean, liste: SteamKalemi[]): Promise<SteamKalemi> {
    const { ozel } = steam;
    const bul = (tanim: number) => liste.find((x) => x.tanim === tanim);
    for (const tanim of ozel.haklar.slice(basamak)) if (bul(tanim)) return bul(tanim)!;
    // Belgesi olmayan hak harcamasın
    const belge = basamak > 0 ? (bul(ozel.sureBelgeleri[basamak - 1]!) ?? (await this.baglanti.belgeIste(ozel.sureBelgeleri[basamak - 1]!))) : null;
    if (basamak > 0 && !belge) throw new Ret('hata.steamSure');
    const cevir = async (paket: number, malzeme: SteamKalemi[], verilen: number) => {
      const gelen = (await this.baglanti.takas(paket, malzeme.map((x) => x.no)))?.find((x) => x.tanim === verilen);
      if (!gelen) throw new Ret('hata.steamRet');
      return gelen;
    };
    let hak = bul(ozel.haklar[0]!);
    if (!hak && dlc) {
      const dlcBelgesi = bul(ozel.dlcBelgesi) ?? (await this.baglanti.belgeIste(ozel.dlcBelgesi));
      if (!dlcBelgesi) throw new Ret('hata.steamDlc');
      const dlcHakki = bul(ozel.dlcHakki) ?? (await this.baglanti.hakIste(ozel.dlcUreteci));
      if (!dlcHakki) throw new Ret('hata.steamHak');
      hak = await cevir(ozel.dlcPaketi, [dlcHakki, dlcBelgesi], ozel.haklar[0]!);
    }
    hak ??= (await this.baglanti.hakIste(ozel.hakUreteci)) ?? undefined;
    if (!hak) throw new Ret('hata.steamHak');
    return belge ? cevir(ozel.surePaketleri[basamak - 1]!, [hak, belge], ozel.haklar[basamak]!) : hak;
  }

  /**
   * Steam eşyayı silip yerine satılamayan bir fiş verir (tek takas: ya ikisi olur ya hiçbiri). Eşya ancak fiş görülünce oyunda açılır,
   * sonra fiş tüketilir. Yalnızca "eşya Steam'de yok" bilgisi yetmez: oyuncu o arada satmış olabilir.
   */
  oyunaAl(no: string): Promise<Sonuc<{ esya: Esya }>> {
    return this.depo.sirayla(async () => {
      const { defter, durum } = this;
      const liste = await this.oku();
      if (liste && this.belirsizGeri) this.uydur(liste); // Aynı anda tek geri çekme yürür
      if (this.belirsizGeri) return hata('hata.steamBelirsiz');
      const kalem = liste?.find((x) => x.no === no);
      for (const k of Object.values(defter.esyalar)) if (k.asama === 'steamde') delete k.fisler;
      if (!kalem) return hata(this.baglanti.bagli() ? 'hata.steamEsyaYok' : 'hata.steamYok');
      const cesit = cesitBul(kalem.tanim);
      if (!cesit) return hata('hata.steamEsyaYok');
      const acilis = this.geriAlmaAni(no);
      if (acilis > this.simdi()) return hata('hata.steamErken');
      const zincirli = durum.canta.find((e) => e.zincir?.no === no);
      if (this.depo.cantaDolu) return hata('hata.cantaDolu');
      const id = zincirli?.id ?? `s${no}`; // Aynı Steam eşyası iki kez verilemez
      const onceki = defter.esyalar[id];
      const esya = onceki && 'esya' in onceki ? onceki.esya : cesittenEsya(id, cesit);
      defter.esyalar[id] = { asama: 'aliniyor', esya, an: this.simdi(), no, fisler: this.fisNolari(liste!), ...(acilis > 0 && { cekim: acilis - steam.cekme.geriAlmaGun * GUN }) };
      const geriKoy = () => {
        if (onceki) defter.esyalar[id] = onceki;
        else delete defter.esyalar[id];
        this.defterYaz(defter);
      };
      if (!this.defterYaz(defter)) {
        geriKoy();
        return hata('hata.steamDefter');
      }
      let fis: SteamKalemi | undefined;
      try {
        fis = (await this.baglanti.takas(steam.ozel.geriFisi, [no]))?.find((x) => x.tanim === steam.ozel.geriFisi);
      } catch {
        return hata('hata.steamBelirsiz');
      }
      if (!fis) {
        geriKoy();
        return hata('hata.steamRet');
      }
      this.sonListe = this.sonListe.filter((x) => x.no !== no);
      const verilen = this.ver(id, esya, fis.no);
      await this.fisleriTuket([fis]);
      return { tamam: true, esya: verilen };
    });
  }

  private readonly fisNolari = (liste: readonly SteamKalemi[]) => liste.filter((x) => x.tanim === steam.ozel.geriFisi).map((x) => x.no);
  /** Sonucu bilinmeyen geri çekme var mı? */
  private get belirsizGeri(): boolean {
    return Object.values(this.defter.esyalar).some((k) => k.asama === 'aliniyor' || k.asama === 'verilecek');
  }

  /** Eşyası verilmiş fişleri siler. Olmazsa fiş Steam'de zararsız durur, sonraki okumada yine denenir. */
  private async fisleriTuket(liste: readonly SteamKalemi[]): Promise<void> {
    for (const no of this.fisNolari(liste)) if (this.defter.fisler.includes(no)) await this.baglanti.tuket(no).catch(() => false);
  }

  /** Fişi gelmiş eşyayı oyunda açar. Yarıda kalırsa yinelenebilir. */
  private ver(id: string, esya: Esya, fis: string): Esya {
    const { defter, durum } = this;
    defter.esyalar[id] = { asama: 'verilecek', esya, an: this.simdi(), fis };
    this.defterYaz(defter);
    let verilen = durum.canta.find((e) => e.id === id);
    if (verilen) delete verilen.zincir;
    else {
      this.sil(id);
      verilen = { ...esya };
      durum.canta.push(verilen);
    }
    this.cantayiYaz();
    defter.esyalar[id] = { asama: 'geri', an: this.simdi() };
    defter.fisler = [...defter.fisler.filter((x) => x !== fis), fis].slice(-200);
    this.defterYaz(defter);
    return verilen;
  }

  /** Eşyayı çantadan, gemilerden ve Özel Depo'dan kaldırır. */
  private sil(id: string): void {
    const { durum } = this;
    durum.canta = durum.canta.filter((e) => e.id !== id);
    durum.ozelDepo = durum.ozelDepo.map((e) => (e?.id === id ? null : e));
    for (const takili of Object.values(durum.kusanilan)) {
      for (const [yuva, e] of Object.entries(takili) as [Yuva, Esya][]) if (e.id === id) delete takili[yuva];
    }
    this.gucuYenile();
  }

  private zincirle(id: string, esya: Esya, no: string): void {
    const var_ = this.durum.canta.find((e) => e.id === id);
    if (var_) {
      var_.zincir = { no };
      return;
    }
    // Eski kayda dönülmüş: eşya gemide, depoda ya da hiç yok
    this.sil(id);
    this.durum.canta.push({ ...esya, zincir: { no } });
  }

  private async oku(): Promise<SteamKalemi[] | null> {
    if (!this.baglanti.bagli()) return null;
    const liste = await this.baglanti.envanter().catch(() => null);
    if (liste) this.sonListe = liste;
    return liste && [...liste];
  }

  /** Cevabı belirsiz kalmış işlem var mı? */
  get belirsiz(): boolean {
    return Object.values(this.defter.esyalar).some((k) => k.asama === 'cekiliyor' || k.asama === 'aliniyor' || k.asama === 'verilecek');
  }

  /** Oyunu Steam envanterine uydurur. Liste eksikse hiçbir şeye dokunmaz. */
  async esitle(): Promise<void> {
    await this.depo.sirayla(async () => {
      const liste = await this.oku();
      if (liste) {
        this.uydur(liste);
        await this.fisleriTuket(liste);
      }
      return { tamam: true };
    });
  }

  private uydur(liste: SteamKalemi[]): void {
    const { defter, durum } = this;
    const steamde = new Set(liste.map((x) => x.no));
    const yeniFis = (eskiler: readonly string[]) => this.fisNolari(liste).find((no) => !eskiler.includes(no) && !defter.fisler.includes(no));
    const eskiMi = (an: number) => this.simdi() - an >= this.baglanti.onbellek; // Steam eski listeyi göstermiş olabilir
    // Defter kaybolduysa zincirler kayıttan okunur
    for (const e of durum.canta) {
      if (!e.zincir || defter.esyalar[e.id]) continue;
      if (e.zincir.no.startsWith('sahte-') && !this.baglanti.sahte) { // Geliştirici denemesinden kalmış
        delete e.zincir;
        continue;
      }
      const { goz: _, zincir, ...esya } = e;
      defter.esyalar[e.id] = zincir.no
        ? { asama: 'steamde', esya, an: this.simdi(), no: zincir.no }
        : { asama: 'cekiliyor', esya, an: this.simdi(), bilinen: [], hak: '' };
    }
    const sahipli = new Set(Object.values(defter.esyalar).flatMap((k) => ('no' in k ? [k.no] : [])));
    for (const [id, k] of Object.entries(defter.esyalar)) {
      switch (k.asama) {
        case 'cekiliyor': {
          // Hak yazılmadıysa ya da duruyorsa takas olmamıştır, gelen aynı çeşit eşya başka bir çekmenindir
          const olabilir = k.hak !== undefined && !steamde.has(k.hak);
          const gelen = olabilir && liste.find((x) => x.tanim === steamNo(k.esya) && !k.bilinen.includes(x.no) && !sahipli.has(x.no));
          if (gelen) {
            sahipli.add(gelen.no);
            this.zincirle(id, k.esya, gelen.no);
            this.cekildi(id, durum.canta.find((e) => e.id === id)!, gelen.no);
          } else if (eskiMi(k.an) && (!k.hak || steamde.has(k.hak))) { // Hak duruyor: takas hiç olmamış
            defter.esyalar[id] = { asama: 'geri', an: this.simdi() };
            const e = durum.canta.find((x) => x.id === id);
            if (e) delete e.zincir;
          } else if (this.simdi() - k.an > GUN) { // Takas olmuş, eşya görülmeden satılmış
            this.sil(id);
            defter.esyalar[id] = { asama: 'gitti', an: this.simdi() };
          }
          break;
        }
        case 'aliniyor': {
          const fis = yeniFis(k.fisler);
          if (fis) this.ver(id, k.esya, fis);
          else if (eskiMi(k.an)) { // Fiş yok: takas olmamış. Eşya da yoksa satılmıştır, bir sonraki okuma ona göre davranır
            if (!steamde.has(k.no) || durum.canta.some((e) => e.id === id && e.zincir)) defter.esyalar[id] = { asama: 'steamde', esya: k.esya, no: k.no, an: k.cekim ?? k.an, fisler: k.fisler };
            else delete defter.esyalar[id];
          }
          break;
        }
        case 'verilecek':
          this.ver(id, k.esya, k.fis);
          break;
        case 'steamde': {
          const gec = !steamde.has(k.no) && k.fisler && yeniFis(k.fisler);
          if (gec) this.ver(id, k.esya, gec);
          else if (steamde.has(k.no)) {
            this.yok.delete(id);
            delete k.gorunmez;
            this.zincirle(id, k.esya, k.no);
          } else if (eskiMi(k.an)) {
            // Tek okumaya güvenilmez. Steam satılanla ilandakini ayırmadığı için bir süre "Steam'de görünmüyor" diye bekler
            const kez = (this.yok.get(id) ?? 0) + 1;
            this.yok.set(id, kez);
            if (kez < 2) break;
            k.gorunmez ??= this.simdi();
            if (this.simdi() - k.gorunmez < steam.cekme.gorunmezBeklemeGun * GUN) break;
            this.sil(id);
            defter.esyalar[id] = { asama: 'gitti', an: this.simdi(), no: k.no, cekim: k.an };
            this.haber = { an: this.simdi(), cesit: cesitBul(steamNo(k.esya)!)! };
          }
          break;
        }
        case 'gitti':
          this.sil(id);
          break;
        case 'geri': {
          const e = durum.canta.find((x) => x.id === id);
          if (e) delete e.zincir;
        }
      }
    }
    this.defterYaz(defter);
    this.cantayiYaz();
  }
}
