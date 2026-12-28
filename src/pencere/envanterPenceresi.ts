import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, screen } from 'electron';
import type { Dil } from '../dil';
import { envanterGoruntusu, komutUygula, type Komut } from '../mantik/komut';
import { bitisikYer } from '../mantik/konum';
import type { Oyun } from '../mantik/oyun';
import { KANAL, SEKMELER, type Sekme } from './kanallar';

const BOYUT = { width: 1180, height: 664 };

/** Şeride bitişik açılan ana pencere: envanter, yetenekler, düzen. */
export class EnvanterPenceresi {
  private p: BrowserWindow | null = null;
  private sonGonderilen = '';
  private sekme: Sekme = 'envanter';

  constructor(
    private readonly serit: BrowserWindow,
    private readonly oyun: Oyun,
    private readonly dil: Dil,
    private readonly baslik: string,
    kaydet: () => void,
  ) {
    ipcMain.handle(KANAL.komut, async (_olay, komut: Komut) => {
      if (komut?.tur === 'admin') kaydet(); // Admin kullanılınca kayıt durur, önce gerçek ilerleme yazılsın
      const sonuc = await komutUygula(oyun, komut);
      if (sonuc.tamam) kaydet();
      this.gonder();
      return sonuc;
    });
    ipcMain.on(KANAL.kapat, () => this.kapat());
    setInterval(() => this.gonder(), 500);
  }

  /** Açık bölüme yeniden basılınca kapanır, başka bölüme basılınca oraya geçer. */
  sec(istenen?: Sekme): void {
    const sekme = istenen && SEKMELER.includes(istenen) ? istenen : this.sekme;
    if (this.p && (!istenen || sekme === this.sekme)) return this.kapat();
    this.sekme = sekme;
    if (this.p) this.sekmeyiBildir();
    else this.ac();
  }

  kapat(): void {
    this.p?.close();
  }

  /** Şerit taşınınca pencere de onunla gider. */
  yerles(): void {
    if (!this.p) return;
    const serit = this.serit.getBounds();
    this.p.setBounds(bitisikYer(serit, screen.getDisplayMatching(serit).workArea, BOYUT));
  }

  private sekmeyiBildir(): void {
    this.p?.webContents.send(KANAL.sekme, this.sekme);
    if (!this.serit.isDestroyed()) this.serit.webContents.send(KANAL.acikSekme, this.p ? this.sekme : null);
  }

  private ac(): void {
    const p = new BrowserWindow({
      ...BOYUT,
      parent: this.serit, // Şeridin arkasına düşmesin
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      title: this.baslik,
      webPreferences: { preload: join(import.meta.dirname, '../preload/index.cjs'), spellcheck: false },
    });
    this.p = p;
    p.setAlwaysOnTop(true, 'screen-saver'); // Şeritle aynı katman
    this.yerles();
    p.on('page-title-updated', (olay) => olay.preventDefault());
    p.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    p.webContents.on('will-navigate', (olay) => olay.preventDefault());
    p.webContents.on('did-finish-load', () => {
      this.sonGonderilen = '';
      this.sekmeyiBildir();
      this.gonder();
      p.show();
    });
    p.on('closed', () => {
      this.p = null;
      this.sekmeyiBildir();
    });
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
