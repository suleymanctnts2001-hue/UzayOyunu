import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, screen } from 'electron';
import type { Dil } from '../dil';
import { envanterGoruntusu, komutUygula, type Komut } from '../mantik/komut';
import type { Oyun } from '../mantik/oyun';
import { KANAL } from './kanallar';

const EN = 1180;
const BOY = 664;

/** Şeride tıklayınca açılan ana pencere. */
export class EnvanterPenceresi {
  private p: BrowserWindow | null = null;
  private sonGonderilen = '';

  constructor(
    private readonly oyun: Oyun,
    private readonly dil: Dil,
    baslik: string,
    kaydet: () => void,
  ) {
    this.baslik = baslik;
    ipcMain.handle(KANAL.komut, async (_olay, komut: Komut) => {
      const sonuc = await komutUygula(oyun, komut);
      if (sonuc.tamam) kaydet();
      this.gonder();
      return sonuc;
    });
    ipcMain.on(KANAL.kapat, () => this.p?.close());
    setInterval(() => this.gonder(), 500);
  }
  private readonly baslik: string;

  acKapat(): void {
    if (this.p) this.p.close();
    else this.ac();
  }

  private ac(): void {
    const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    // Küçük ekranda pencere sığacak kadar küçülür, içerik de aynı oranda ölçeklenir.
    const oran = Math.min(1, (workArea.width - 20) / EN, (workArea.height - 20) / BOY);
    const p = new BrowserWindow({
      width: Math.round(EN * oran),
      height: Math.round(BOY * oran),
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      title: this.baslik,
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/index.cjs'),
        spellcheck: false,
        zoomFactor: oran,
      },
    });
    this.p = p;
    this.sonGonderilen = '';
    p.on('page-title-updated', (olay) => olay.preventDefault());
    p.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    p.webContents.on('will-navigate', (olay) => olay.preventDefault());
    p.webContents.on('did-finish-load', () => {
      this.sonGonderilen = '';
      this.gonder();
      p.show();
    });
    p.on('closed', () => (this.p = null));
    const adres = process.env['ELECTRON_RENDERER_URL'];
    if (!app.isPackaged && adres) void p.loadURL(`${adres}/envanter/index.html?dil=${this.dil}`);
    else void p.loadFile(join(import.meta.dirname, '../renderer/envanter/index.html'), { query: { dil: this.dil } });
  }

  private gonder(): void {
    if (!this.p || this.p.isDestroyed()) return;
    const durum = envanterGoruntusu(this.oyun);
    const metin = JSON.stringify(durum);
    if (metin === this.sonGonderilen) return;
    this.sonGonderilen = metin;
    this.p.webContents.send(KANAL.envanter, durum);
  }
}
