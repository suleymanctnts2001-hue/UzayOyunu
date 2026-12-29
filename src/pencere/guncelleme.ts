import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import type { AppUpdater } from 'electron-updater';
import { WINDOWS_ILE } from './baslatmaEki';
import { indirmeyiOlc } from './indirmeOlcer';

/** Sunucu bu sürede yanıt vermezse oyun güncellemesiz açılır. */
const SORMA = 4000;
/** İndirme bu kadar süre ilerlemezse oyun açılır, indirme arkada sürer. */
const TAKILMA = 20_000;
const ARALIK = 5 * 60_000;

/**
 * Deneme sürümünün kendi sunucusundan güncellenmesi (`dokuman/SUNUCU.md`).
 * Yalnızca kurulum dosyasıyla kurulan oyunda çalışır: adres dosyası Steam ve zip paketlerinde yoktur.
 */
export class Guncelleme {
  private g: AppUpdater | null = null;
  /** İnip kurulmayı bekleyen sürüm. */
  hazir: string | null = null;

  /** `hazirOlunca`: oyun açıkken yeni sürüm indi. */
  constructor(private readonly hazirOlunca: (surum: string) => void) {}

  /** Oyun yüklenmeden önce çağrılır. `true` dönerse yeni sürüm kuruluyor, oyun yüklenmemeli. */
  async acilista(ilerleme: (oran: number | null) => void): Promise<boolean> {
    // #gelistirici
    this.hazir = process.env['GUNCELLEME_DENEME'] ?? null; // Hazır kutusunu denemek için sürüm yazısı
    // #son
    if (!app.isPackaged || !existsSync(join(process.resourcesPath, 'app-update.yml'))) return false;
    const g = (this.g = (await import('electron-updater')).default.autoUpdater);
    g.logger = null;
    g.on('error', (hata) => console.error('Güncelleme:', hata.message));
    let acilis = true;
    g.on('update-downloaded', ({ version }) => {
      this.hazir = version;
      if (!acilis) this.hazirOlunca(version);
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
      indirmeyiOlc(g, (oran) => {
        clearTimeout(sayac);
        if (!acilis) return;
        ilerleme(oran);
        sayac = setTimeout(() => tamam(false), TAKILMA);
      });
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
    await new Promise((tamam) => setTimeout(tamam, 700)); // %100 görünsün
    this.kur();
    return true;
  }

  /** Oyunu kapatır, yeni sürümü kurar ve yeniden açar. Kurulurken Windows'un küçük kurulum penceresi görünür. */
  kur(): void {
    this.g?.quitAndInstall(false, true);
  }

  private async sor(): Promise<void> {
    if (!this.hazir) await this.g?.checkForUpdates().catch(() => null); // Hata olayı zaten yazıldı
  }
}
