import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import type { AppUpdater } from 'electron-updater';
import { WINDOWS_ILE } from './baslatmaEki';
import { indirmeyiOlc } from './indirmeOlcer';
import { kurulumEkraniniAc } from './kurulumEkrani';
import type { YeniSurum } from './kanallar';

/** Sunucu bu sürede yanıt vermezse oyun güncellemesiz açılır. */
const SORMA = 4000;
/** İndirme bu kadar süre ilerlemezse oyun açılır, indirme arkada sürer. */
const TAKILMA = 20_000;
const ARALIK = 2 * 60_000;

const yuzde = (y: YeniSurum | null) => (y?.oran == null ? y?.oran : Math.floor(y.oran * 100));

/**
 * Deneme sürümünün kendi sunucusundan güncellenmesi (`dokuman/SUNUCU.md`).
 * Yalnızca kurulum dosyasıyla kurulan oyunda çalışır: adres dosyası Steam ve zip paketlerinde yoktur.
 */
export class Guncelleme {
  private g: AppUpdater | null = null;
  private kuruluyor = false;
  /** Bulunan yeni sürüm. */
  yeni: YeniSurum | null = null;

  /** `degisince`: oyun açıkken yeni sürüm bulundu, indirme ilerledi, bitti ya da yarıda kaldı. */
  constructor(private readonly degisince: () => void) {}

  /** İndi, kurulmayı bekliyor. */
  get hazir(): boolean {
    return this.yeni?.oran === null;
  }

  /** Oyun yüklenmeden önce çağrılır. `true` dönerse yeni sürüm kuruluyor, oyun yüklenmemeli. */
  async acilista(ilerleme: (oran: number | null) => void): Promise<boolean> {
    // #gelistirici
    // Güncelleme kutusunu denemek için sürüm yazısı: sayaç %100'e gider, sonra düğme çıkar
    const deneme = process.env['GUNCELLEME_DENEME'];
    if (deneme) {
      let yuzde = -10;
      const say = setInterval(() => {
        yuzde += 10;
        this.yeni = { surum: deneme, oran: yuzde > 100 ? null : yuzde / 100 };
        if (this.hazir) clearInterval(say);
        this.degisince();
      }, 1000);
    }
    // #son
    if (!app.isPackaged || !existsSync(join(process.resourcesPath, 'app-update.yml'))) return false;
    const g = (this.g = (await import('electron-updater')).default.autoUpdater);
    g.logger = null;
    let acilis = true;
    let olc: ((oran: number) => void) | null = null;
    const yaz = (yeni: YeniSurum | null) => {
      const ayni = yeni?.surum === this.yeni?.surum && yuzde(yeni) === yuzde(this.yeni);
      this.yeni = yeni;
      if (!acilis && !ayni) this.degisince();
    };
    g.on('error', (hata) => {
      console.error('Güncelleme:', hata.message);
      if (!this.hazir) yaz(null); // Kutu kapanır, sonraki soruşta yeniden denenir
    });
    g.on('update-available', ({ version }) => yaz({ surum: version, oran: 0 }));
    g.on('update-downloaded', ({ version }) => yaz({ surum: version, oran: null }));
    indirmeyiOlc(g, (oran) => {
      if (this.yeni && !this.hazir) yaz({ ...this.yeni, oran });
      olc?.(oran);
    });
    setInterval(() => void this.sor(), ARALIK).unref();
    // Windows'la sessiz açılışta beklenmez, yeni sürüm arkada iner
    if (process.argv.includes(WINDOWS_ILE)) {
      acilis = false;
      void this.sor();
      return false;
    }
    const indi = await new Promise<boolean>((tamam) => {
      let sayac = setTimeout(() => tamam(false), SORMA);
      olc = (oran) => {
        clearTimeout(sayac);
        if (!acilis) return;
        ilerleme(oran);
        sayac = setTimeout(() => tamam(false), TAKILMA);
      };
      g.once('update-available', () => {
        clearTimeout(sayac);
        if (!acilis) return;
        ilerleme(0);
        sayac = setTimeout(() => tamam(false), TAKILMA);
      });
      g.once('update-not-available', () => tamam(false));
      g.once('error', () => tamam(false));
      g.once('update-downloaded', () => tamam(true));
      void this.sor();
    });
    acilis = false;
    if (!indi) {
      ilerleme(null);
      return false;
    }
    ilerleme(1);
    await new Promise((tamam) => setTimeout(tamam, 500)); // %100 görünsün
    await this.kur();
    return true;
  }

  /** Oyunu kapatır, yeni sürümü sessizce kurar ve yeniden açar. Kurulurken bizim yükleme ekranımız görünür. */
  async kur(): Promise<void> {
    if (this.kuruluyor) return;
    this.kuruluyor = true;
    const ekranVar = await kurulumEkraniniAc();
    // #gelistirici
    if (!this.g) { // Kurulum yerine 8 saniye beklenir
      app.releaseSingleInstanceLock();
      setTimeout(() => { app.relaunch(); app.quit(); }, 8000);
      return;
    }
    // #son
    this.g?.quitAndInstall(ekranVar, true); // Ekran açılamadıysa hiç değilse Windows'un kurulum penceresi görünür
  }

  private async sor(): Promise<void> {
    if (!this.hazir) await this.g?.checkForUpdates().then((c) => c?.downloadPromise).catch(() => null); // Hata olayı zaten yazıldı
  }
}
