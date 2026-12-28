import { nativeImage } from 'electron';
import type { LeaderboardEntry, SteamworksSDK } from 'steamworks-ffi-node';
import veri from '../veri/siralama.json';
import { artanMi, ekOku, type HamListe, type Satir, type SiralamaKaynagi, type Skor, type SkorYazici } from '../mantik/siralama';

// Kütüphanenin sayıları, kütüphane yüklenmeden de bilinsin diye burada.
const [ARTAN, AZALAN] = [1, 2];
const [SAYI, MILISANIYE] = [1, 3];
const [HERKES, CEVREM, ARKADASLAR] = [0, 1, 2];
const EN_IYI_KALIR = 1; // KeepBest
const YENIDEN_DENE = 60_000;

/** Steam istemcisine bağlantı. Steam yoksa oyun aynen sürer, yalnızca `hazir` false kalır. */
export class SteamBaglantisi implements SiralamaKaynagi, SkorYazici {
  private steam: SteamworksSDK | null = null;
  private sayac: NodeJS.Timeout | null = null;
  private sonDeneme = -Infinity;
  private bagli = false;
  private readonly listeler = new Map<string, Promise<bigint | null>>();
  private readonly resimler = new Map<string, string>();
  /** Steam'e aynı anda tek istek gider. */
  private sira: Promise<unknown> = Promise.resolve();

  /** `sdk`: Valve'ın `redistributable_bin` klasörünü içeren `steamworks_sdk`. */
  constructor(private readonly appId: number, private readonly sdk: string) {}

  basla(): void {
    if (this.appId <= 0 || this.sayac) return;
    void this.baglan();
    this.sayac = setInterval(() => void this.yokla(), 1000);
  }
  kapat(): void {
    if (this.sayac) clearInterval(this.sayac);
    this.sayac = null;
    this.bagli = false;
    try {
      this.steam?.shutdown();
    } catch (hata) {
      console.error('Steam kapatılamadı:', hata);
    }
    this.steam = null;
  }

  private async baglan(): Promise<void> {
    if (this.steam || Date.now() - this.sonDeneme < YENIDEN_DENE) return;
    this.sonDeneme = Date.now();
    try {
      const modul = await import('steamworks-ffi-node');
      const Sdk = modul.SteamworksSDK ?? (modul.default as unknown as { SteamworksSDK: typeof SteamworksSDK }).SteamworksSDK;
      const steam = Sdk.getInstance();
      steam.setSdkPath(this.sdk);
      if (steam.init({ appId: this.appId })) this.steam = steam;
    } catch (hata) {
      console.error('Steam açılamadı:', hata);
    }
  }
  private async yokla(): Promise<void> {
    if (!this.steam) return this.baglan();
    try {
      this.steam.runCallbacks();
      this.bagli = this.steam.isSteamRunning() && this.steam.user.isLoggedOn();
    } catch {
      this.bagli = false;
    }
  }

  hazir(): boolean {
    return this.bagli;
  }
  benimId(): string {
    return this.steam?.getStatus().steamId ?? '';
  }

  private sirayla<T>(is: (steam: SteamworksSDK) => Promise<T>): Promise<T> {
    const p = this.sira.then(() => {
      if (!this.steam) throw new Error('Steam bağlantısı yok');
      return is(this.steam);
    });
    this.sira = p.catch(() => {});
    return p;
  }
  private listeBul(steam: SteamworksSDK, ad: string, artan: boolean): Promise<bigint | null> {
    let liste = this.listeler.get(ad);
    if (!liste) {
      liste = steam.leaderboards.findOrCreateLeaderboard(ad, artan ? ARTAN! : AZALAN!, artan ? MILISANIYE! : SAYI!).then((l) => {
        if (!l) this.listeler.delete(ad);
        return l?.handle ?? null;
      });
      this.listeler.set(ad, liste);
    }
    return liste;
  }

  yaz(skor: Skor): Promise<boolean> {
    return this.sirayla(async (steam) => {
      const liste = await this.listeBul(steam, skor.liste, artanMi(skor.tablo));
      return liste !== null && (await steam.leaderboards.uploadScore(liste, skor.puan, EN_IYI_KALIR, skor.ek))?.success === true;
    });
  }

  listele(ad: string, artan: boolean, arkadaslar: boolean): Promise<HamListe> {
    return this.sirayla(async (steam) => {
      const liste = await this.listeBul(steam, ad, artan);
      if (liste === null) throw new Error(`Liste bulunamadı: ${ad}`);
      const ben = this.benimId();
      if (arkadaslar) {
        const hepsi = await steam.leaderboards.downloadLeaderboardEntries(liste, ARKADASLAR!, 0, 0);
        const satirlar = hepsi.sort((a, b) => a.globalRank - b.globalRank).map((e, i) => this.satir(steam, e, i + 1));
        return { satirlar, ben: satirlar.find((s) => s.id === ben) ?? null };
      }
      const satirlar = (await steam.leaderboards.downloadLeaderboardEntries(liste, HERKES!, 1, veri.gorunen)).map((e) => this.satir(steam, e, e.globalRank));
      const icinde = satirlar.find((s) => s.id === ben);
      if (icinde) return { satirlar, ben: icinde };
      const cevrem = (await steam.leaderboards.downloadLeaderboardEntries(liste, CEVREM!, 0, 0)).find((e) => e.steamId === ben);
      return { satirlar, ben: cevrem ? this.satir(steam, cevrem, cevrem.globalRank) : null };
    });
  }

  private satir(steam: SteamworksSDK, e: LeaderboardEntry, sira: number): Satir {
    const id = e.steamId;
    const ad = id === this.benimId() ? steam.friends.getPersonaName() : steam.friends.getFriendPersonaName(id);
    return { id, ad, resim: this.resim(steam, id), sira, puan: e.score, ek: ekOku(e.details) };
  }
  /** Steam resmi sonradan indirebilir, o zaman sonraki açılışta görünür. */
  private resim(steam: SteamworksSDK, id: string): string | null {
    const eski = this.resimler.get(id);
    if (eski) return eski;
    const r = steam.utils.getImageRGBA(steam.friends.getSmallFriendAvatar(id));
    if (!r) return null;
    const veriler = Buffer.from(r.data);
    for (let i = 0; i < veriler.length; i += 4) [veriler[i], veriler[i + 2]] = [veriler[i + 2]!, veriler[i]!]; // Electron BGRA ister
    const adres = nativeImage.createFromBitmap(veriler, { width: r.width, height: r.height }).toDataURL();
    this.resimler.set(id, adres);
    return adres;
  }
}
