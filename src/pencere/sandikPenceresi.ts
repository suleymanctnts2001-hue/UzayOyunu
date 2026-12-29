import { join } from 'node:path';
import { BrowserWindow, ipcMain, screen } from 'electron';
import type { Dil } from '../dil';
import type { Ayarlar } from '../mantik/ayarlar';
import type { SandikTuru } from '../mantik/esya';
import { bitisikYer, buyut } from '../mantik/konum';
import type { Oyun } from '../mantik/oyun';
import type { EnvanterPenceresi } from './envanterPenceresi';
import { KANAL, type SandikAcilisi } from './kanallar';
import { sayfaYukle } from './sayfa';

const BOYUT = { width: 640, height: 532 };
/** Kullanılmayan pencere bu kadar saniye sonra bellekten silinir. */
const BOS_SURE = 120;

/**
 * Şeritteki sandıktan açılış. Envanter açıksa onun içinde oynar, kapalıysa şeridin üstünde küçük pencerede.
 * Pencere imleç sandığa gelince arkada hazırlanır, basılınca görseller bellektedir.
 */
export class SandikPenceresi {
  private p: BrowserWindow | null = null;
  private hazir = false;
  private bekleyen: SandikTuru | null = null;
  private silici: NodeJS.Timeout | undefined;

  constructor(
    private readonly serit: BrowserWindow,
    private readonly oyun: Oyun,
    private readonly envanter: EnvanterPenceresi,
    private readonly ayarlar: () => { dil: Dil; ayarlar: Ayarlar },
    private readonly baslik: string,
  ) {
    ipcMain.on(KANAL.sandikHazirla, () => this.hazirla());
    ipcMain.on(KANAL.sandikAc, (_olay, tur: SandikTuru) => this.ac(tur));
    ipcMain.on(KANAL.sandikHazir, () => {
      this.hazir = true;
      if (this.bekleyen) this.ac(this.bekleyen);
    });
    ipcMain.on(KANAL.sandikKapandi, () => {
      this.p?.hide();
      this.silmeyiKur();
    });
  }

  private acilis(tur: SandikTuru): SandikAcilisi | null {
    if ((tur !== 'normal' && tur !== 'boss') || this.oyun.depo.cantaDolu) return null;
    const { efektAzalt, sarsinti } = this.ayarlar().ayarlar;
    const adet = this.oyun.durum.sandiklar[tur].length;
    return adet > 0 ? { tur, adet, efektAzalt, sarsinti } : null;
  }

  private ac(tur: SandikTuru): void {
    this.bekleyen = null;
    const acilis = this.acilis(tur);
    if (!acilis || this.envanter.sandikAc(acilis)) return;
    this.hazirla();
    if (!this.hazir) return void (this.bekleyen = tur);
    if (this.p!.isVisible()) return;
    clearTimeout(this.silici);
    this.yerles();
    this.p!.showInactive();
    this.p!.webContents.send(KANAL.sandik, acilis);
  }

  private silmeyiKur(): void {
    clearTimeout(this.silici);
    this.silici = setTimeout(() => this.kapat(), BOS_SURE * 1000);
  }

  private hazirla(): void {
    if (this.envanter.acik) return;
    if (this.p) {
      if (!this.p.isVisible()) this.silmeyiKur();
      return;
    }
    const p = (this.p = new BrowserWindow({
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
    }));
    p.setAlwaysOnTop(true, 'screen-saver');
    p.on('page-title-updated', (olay) => olay.preventDefault());
    p.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    p.webContents.on('will-navigate', (olay) => olay.preventDefault());
    p.on('closed', () => {
      if (this.p !== p) return;
      this.p = null;
      this.hazir = false;
    });
    this.yerles();
    sayfaYukle(p, 'sandik/index.html', { dil: this.ayarlar().dil });
    this.silmeyiKur();
  }

  /** Şerit taşınınca pencere de onunla gider. */
  yerles(): void {
    if (!this.p) return;
    const serit = this.serit.getBounds();
    this.p.setBounds(bitisikYer(serit, screen.getDisplayMatching(serit).workArea, buyut(BOYUT, this.ayarlar().ayarlar.pencereBoyutu)));
  }

  /** Dil değişince, şerit gizlenince ve çıkarken. Eşya sandık basılınca kaydedildiği için bir şey kaybolmaz. */
  kapat(): void {
    clearTimeout(this.silici);
    const { p } = this;
    this.p = null;
    this.hazir = false;
    p?.destroy();
  }
}
