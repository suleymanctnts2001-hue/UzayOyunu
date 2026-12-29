import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, screen } from 'electron';
import { cevirici, type Dil } from '../dil';
import { Yukleme, type YuklemeAdimi } from '../mantik/acilis';
import type { Ayarlar } from '../mantik/ayarlar';
import { sigdir } from '../mantik/konum';
import { KANAL } from './kanallar';
import { sayfaYukle } from './sayfa';

const BOYUT = { width: 944, height: 531 };
/** Ekran bu kadar sürede hazır olmazsa oyun beklemeden yüklenir. */
const HAZIR_BEKLE = 3000;
/** Yükleme bu kadar süre hiç ilerlemezse hata sayılır. */
const TAKILMA = 60_000;

/**
 * Açılış ekranı (`dokuman/ACILIS.md`). Kendi penceresinde, kendi sürecinde çizilir: oyun yüklenirken takılmaz.
 * Yükleme bitip ekran kapanınca `bitince` bir kez çağrılır. Windows'la başlarken pencere yalnızca hata olursa açılır.
 */
export class AcilisPenceresi {
  private p: BrowserWindow | null = null;
  private readonly yukleme = new Yukleme();
  private yuklendi = false;
  private indirme: number | null = null;
  private kurulum = false;
  private hata: string | null = null;
  private kapaniyor = false;
  private yenidenDene = () => {};
  private sayac: NodeJS.Timeout | undefined;
  /** Oyun açıldı mı? O zamana kadar şerit görünmez. */
  bitti = false;

  constructor(private readonly dil: Dil, private readonly ayarlar: Ayarlar, private readonly bitince: () => void) {
    app.once('before-quit', () => (this.kapaniyor = true));
    const benden = (is: () => void) => (olay: Electron.IpcMainEvent) => { if (olay.sender === this.p?.webContents) is(); };
    ipcMain.on(KANAL.acilisBitti, benden(() => this.p?.close()));
    ipcMain.on(KANAL.acilisYeniden, benden(() => {
      this.hata = null;
      this.bildir();
      this.takilmayiIzle();
      this.yenidenDene();
    }));
    ipcMain.on(KANAL.acilisKapat, benden(() => app.quit()));
  }

  /** Pencere görünüp canlandırma başlayınca döner. `suren`: giriş canlandırması bitmiş olarak açılır. */
  ac(suren = false): Promise<void> {
    const alan = screen.getPrimaryDisplay().workArea;
    const boyut = sigdir(BOYUT, alan);
    const p = (this.p = new BrowserWindow({
      ...boyut,
      x: Math.round(alan.x + (alan.width - boyut.width) / 2),
      y: Math.round(alan.y + (alan.height - boyut.height) / 2),
      show: false, frame: false, backgroundColor: '#000000', resizable: false, maximizable: false, fullscreenable: false,
      title: cevirici(this.dil)('oyun.ad'),
      webPreferences: { preload: join(import.meta.dirname, '../preload/index.cjs'), spellcheck: false },
    }));
    p.on('page-title-updated', (olay) => olay.preventDefault());
    p.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    p.webContents.on('will-navigate', (olay) => olay.preventDefault());
    p.webContents.on('render-process-gone', () => p.destroy());
    p.on('closed', () => {
      this.p = null;
      if (this.kapaniyor) return;
      if (this.hata !== null) app.quit();
      else this.dene();
    });
    const { efektAzalt, sarsinti, acilisAnimasyonu, oyunFaresi } = this.ayarlar;
    return new Promise((tamam) => {
      const goster = () => {
        ipcMain.off(KANAL.acilisHazir, hazir);
        clearTimeout(sure);
        if (!p.isDestroyed()) {
          this.bildir();
          p.show(); // Her zaman üstte değildir. Oyuncu bu arada başka pencereye geçtiyse Windows öne almaz
        }
        tamam();
      };
      const hazir = (olay: Electron.IpcMainEvent) => { if (olay.sender === p.webContents) goster(); };
      const sure = setTimeout(goster, HAZIR_BEKLE);
      p.once('closed', goster);
      ipcMain.on(KANAL.acilisHazir, hazir);
      sayfaYukle(p, 'acilis/index.html', { dil: this.dil, animasyon: acilisAnimasyonu ? '1' : '0', sade: efektAzalt || !sarsinti ? '1' : '0', fare: oyunFaresi ? '1' : '0', suren: suren ? '1' : '0' });
    });
  }

  /** Adım bitti. Döndürdüğü söz, ekranın yeni yüzdeyi alabilmesi için beklenir. */
  adim(ad: YuklemeAdimi, oran = 1): Promise<void> {
    this.yukleme.bitir(ad, oran);
    this.bildir();
    this.takilmayiIzle();
    return new Promise((tamam) => setImmediate(tamam));
  }

  indiriliyor(oran: number | null): void {
    this.indirme = oran;
    this.bildir();
  }

  kuruluyor(oran: number): void {
    this.kurulum = true;
    this.indiriliyor(oran);
  }

  tamamla(): void {
    if (this.bitti) return;
    this.yuklendi = true;
    this.hata = null;
    clearTimeout(this.sayac);
    this.bildir();
    this.dene();
  }

  hataGoster(metin: string, yenidenDene: () => void): void {
    if (this.bitti || this.yuklendi) return;
    this.hata = metin;
    this.yenidenDene = yenidenDene;
    clearTimeout(this.sayac);
    if (this.p) this.bildir();
    else void this.ac();
  }

  private takilmayiIzle(): void {
    clearTimeout(this.sayac);
    if (!this.yuklendi) this.sayac = setTimeout(() => this.hataGoster(cevirici(this.dil)('acilis.takildi'), this.yenidenDene), TAKILMA);
  }

  private bildir(): void {
    if (this.p && !this.p.isDestroyed()) this.p.webContents.send(KANAL.acilisDurumu, { oran: this.yukleme.oran, bitti: this.yuklendi, indirme: this.indirme, kurulum: this.kurulum, hata: this.hata });
  }

  private dene(): void {
    if (this.bitti || !this.yuklendi || this.p) return;
    this.bitti = true;
    this.bitince();
  }
}
