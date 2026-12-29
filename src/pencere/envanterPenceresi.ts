import { join } from 'node:path';
import { BrowserWindow, ipcMain, screen } from 'electron';
import type { Dil } from '../dil';
import type { Ayarlar } from '../mantik/ayarlar';
import { envanterGoruntusu, komutUygula, type Komut, type KomutSonucu } from '../mantik/komut';
import { resetAcik } from '../mantik/reset';
import { bitisikYer, buyut } from '../mantik/konum';
import type { Oyun } from '../mantik/oyun';
import { komutSesleri, type CalinacakSes } from '../mantik/sesler';
import { sayfaYukle } from './sayfa';
import { KANAL, SEKMELER, type PencereDurumu, type Sekme } from './kanallar';

/** Bütün ekranların tasarım boyutu. */
const BOYUT = { width: 944, height: 532 };
/** GEÇİCİ: Yetenek, Sıralama ve Steam ekranları yenilenene kadar 1536×1024'lük görsellerinin oranındadır. */
const BUYUK_BOYUT = { width: 944, height: 630 };

/** Şeride bitişik açılan ana pencere: envanter, yetenekler, düzen. */
export class EnvanterPenceresi {
  private p: BrowserWindow | null = null;
  private sonGonderilen = '';
  private sekme: Sekme = 'envanter';
  /** Envanter Terfi ekranıyla açılsın mı? Sayfaya bir kez bildirilir. */
  private terfi = false;
  private readonly gonderici: NodeJS.Timeout;

  constructor(
    private readonly serit: BrowserWindow,
    private readonly oyun: Oyun,
    private readonly ayarlar: () => { dil: Dil; ayarlar: Ayarlar },
    private readonly baslik: string,
    kaydet: () => void,
    resetYedegi: () => boolean,
  ) {
    ipcMain.handle(KANAL.komut, async (_olay, komut: Komut) => {
      // #gelistirici
      if (komut?.tur === 'admin') kaydet(); // Admin kullanılınca kayıt durur, önce gerçek ilerleme yazılsın
      // #son
      if (komut?.tur === 'reset' && resetAcik(oyun.durum) && !resetYedegi()) return { tamam: false, hata: 'hata.yedekYazilamadi' } satisfies KomutSonucu;
      const eskiNadirlik = komut?.tur === 'birlestir' ? oyun.durum.canta.find((e) => e.id === komut.idler?.[0])?.nadirlik : undefined;
      const sonuc = await komutUygula(oyun, komut);
      if (sonuc.tamam) kaydet();
      this.sesCal(komutSesleri(komut, sonuc, eskiNadirlik));
      this.gonder();
      return sonuc;
    });
    ipcMain.on(KANAL.dugmeSesi, () => this.sesCal([{ ad: 'dugme' }]));
    ipcMain.on(KANAL.kapat, () => this.kapat());
    this.gonderici = setInterval(() => this.gonder(), 500);
  }

  /** Açık bölüme yeniden basılınca kapanır, başka bölüme basılınca oraya geçer. */
  sec(istenen?: Sekme): void {
    const sekme = istenen && SEKMELER.includes(istenen) ? istenen : this.sekme;
    if (this.p && (!istenen || sekme === this.sekme)) return this.kapat();
    this.sekme = sekme;
    if (this.p) {
      this.yerles();
      this.sekmeyiBildir();
    } else this.ac();
  }

  /** Şeritteki "TERFİYE HAZIR" düğmesi: açık ekran ne olursa olsun Terfi'ye geçer. */
  terfiAc(): void {
    this.sekme = 'envanter';
    this.terfi = true;
    if (!this.p) return this.ac();
    this.yerles();
    this.sekmeyiBildir();
  }

  kapat(): void {
    this.p?.close();
  }

  /** Oyundan çıkarken: açık kalan alt pencere, şeridin kapanmasını kilitliyor. */
  yokEt(): void {
    clearInterval(this.gonderici);
    this.p?.destroy();
  }

  /** Şerit taşınınca pencere de onunla gider. */
  yerles(): void {
    if (!this.p) return;
    const serit = this.serit.getBounds();
    this.p.setBounds(bitisikYer(serit, screen.getDisplayMatching(serit).workArea, buyut(['yetenek', 'siralama', 'steam'].includes(this.sekme) ? BUYUK_BOYUT : BOYUT, this.ayarlar().ayarlar.pencereBoyutu)));
  }

  sekmeyiBildir(): void {
    if (this.p) {
      this.p.webContents.send(KANAL.sekme, this.sekme, this.terfi);
      this.terfi = false;
    }
    if (!this.serit.isDestroyed()) this.serit.webContents.send(KANAL.acikSekme, this.p ? this.sekme : null);
  }

  /** Sesler şeritten çıkar, bu pencere kapansa da yarıda kesilmez. */
  private sesCal(sesler: CalinacakSes[]): void {
    if (sesler.length > 0 && !this.serit.isDestroyed()) this.serit.webContents.send(KANAL.sesler, sesler);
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
    this.yukle();
  }

  /** Dil değişince sayfa yeniden yüklenir, açık bölüm korunur. */
  yukle(): void {
    if (this.p) sayfaYukle(this.p, 'envanter/index.html', { dil: this.ayarlar().dil });
  }

  private gonder(): void {
    if (!this.p || this.p.isDestroyed()) return;
    if (this.sekme === 'envanter') this.oyun.durum.yeniEsya = 0; // Açık çantada görülür
    const durum: PencereDurumu = { ...envanterGoruntusu(this.oyun), ayarlar: this.ayarlar().ayarlar };
    const metin = JSON.stringify(durum);
    if (metin === this.sonGonderilen) return;
    this.sonGonderilen = metin;
    this.p.webContents.send(KANAL.envanter, durum);
  }
}
