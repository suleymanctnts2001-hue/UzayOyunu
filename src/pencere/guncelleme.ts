import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import type { AppUpdater } from 'electron-updater';
import { WINDOWS_ILE } from './baslatmaEki';

/** Sunucu bu sürede yanıt vermezse oyun güncellemesiz açılır. */
const SORMA = 4000;
/** İndirme bu kadar süre ilerlemezse oyun açılır, indirme arkada sürer. */
const TAKILMA = 20_000;
const ARALIK = 30 * 60_000;

/**
 * Deneme sürümünün kendi sunucusundan güncellenmesi (`dokuman/SUNUCU.md`).
 * Yalnızca kurulum dosyasıyla kurulan oyunda çalışır: adres dosyası Steam ve zip paketlerinde yoktur.
 */
export class Guncelleme {
  private g: AppUpdater | null = null;
  private indi = false;

  /** `hazirOlunca`: oyun açıkken yeni sürüm indi. */
  constructor(private readonly hazirOlunca: (surum: string) => void) {}

  get hazir(): boolean {
    return this.indi;
  }

  /** Oyun yüklenmeden önce çağrılır. `true` dönerse yeni sürüm kuruluyor, oyun yüklenmemeli. */
  async acilista(ilerleme: (oran: number | null) => void): Promise<boolean> {
    if (!app.isPackaged || !existsSync(join(process.resourcesPath, 'app-update.yml'))) return false;
    const g = (this.g = (await import('electron-updater')).default.autoUpdater);
    g.logger = null;
    g.on('error', (hata) => console.error('Güncelleme:', hata.message));
    let acilis = true;
    g.on('update-downloaded', ({ version }) => {
      this.indi = true;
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
      g.on('download-progress', ({ percent }) => {
        clearTimeout(sayac);
        if (!acilis) return;
        ilerleme(percent / 100);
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
    this.kur();
    return true;
  }

  /** Oyunu kapatır, yeni sürümü sessizce kurar ve yeniden açar. */
  kur(): void {
    this.g?.quitAndInstall(true, true);
  }

  private async sor(): Promise<void> {
    if (!this.indi) await this.g?.checkForUpdates().catch(() => null); // Hata olayı zaten yazıldı
  }
}
