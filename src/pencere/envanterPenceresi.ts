import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, screen } from 'electron';
import type { Dil } from '../dil';
import type { Ayarlar, SeritYeri } from '../mantik/ayarlar';
import { envanterGoruntusu, komutUygula, type Komut, type KomutSonucu } from '../mantik/komut';
import { resetAcik } from '../mantik/reset';
import { bitisikYer, buyut } from '../mantik/konum';
import type { Oyun } from '../mantik/oyun';
import { komutSesleri, type CalinacakSes } from '../mantik/sesler';
import { sayfaYukle } from './sayfa';
import { KANAL, PENCERE_SESLERI, SEKMELER, type PencereDurumu, type SandikAcilisi, type PencereSesi, type Sekme } from './kanallar';

/** Bütün ekranların tasarım boyutu. */
const BOYUT = { width: 944, height: 532 };

/** Şeride bitişik açılan ana pencere: envanter, yetenekler, düzen. */
export class EnvanterPenceresi {
  private p: BrowserWindow | null = null;
  private sonGonderilen = '';
  private sekme: Sekme = 'envanter';
  /** Envanter Terfi ekranıyla açılsın mı? Sayfaya bir kez bildirilir. */
  private terfi = false;
  private sessiz = false;
  private readonly gonderici: NodeJS.Timeout;

  constructor(
    private readonly serit: BrowserWindow,
    private readonly oyun: Oyun,
    private readonly ayarlar: () => { dil: Dil; ayarlar: Ayarlar; seritYeri: SeritYeri | null },
    private readonly baslik: string,
    kaydet: () => void,
    resetYedegi: () => boolean,
  ) {
    ipcMain.handle(KANAL.komut, async (_olay, komut: Komut) => {
      // #yonetici
      if (komut?.tur === 'admin') kaydet(); // Admin kullanılınca kayıt durur, önce gerçek ilerleme yazılsın
      // #son
      if (komut?.tur === 'reset' && resetAcik(oyun.durum) && !resetYedegi()) return { tamam: false, hata: 'hata.yedekYazilamadi' } satisfies KomutSonucu;
      const sonuc = await komutUygula(oyun, komut);
      if (sonuc.tamam) kaydet();
      this.sesCal(komutSesleri(komut, sonuc));
      this.gonder();
      return sonuc;
    });
    ipcMain.on(KANAL.dugmeSesi, (_olay, ses?: PencereSesi) => this.sesCal([{ ad: ses && PENCERE_SESLERI.includes(ses) ? ses : 'dugme' }]));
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

  /** Oyunun kendi açtığı bölüm: imleç ve klavye başka programdaysa orada kalır. */
  goster(sekme: Sekme): void {
    this.sekme = sekme;
    if (this.p) return this.sekmeyiBildir();
    this.sessiz = true;
    this.ac();
  }

  /** Şeritteki "TERFİYE HAZIR" düğmesi: açık ekran ne olursa olsun Terfi'ye geçer. */
  terfiAc(): void {
    this.sekme = 'envanter';
    this.terfi = true;
    if (!this.p) return this.ac();
    this.yerles();
    this.sekmeyiBildir();
  }

  get acik(): boolean {
    return this.p !== null;
  }

  /** Pencere açıksa sandığı onun içinde açtırır. */
  sandikAc(acilis: SandikAcilisi): boolean {
    this.p?.webContents.send(KANAL.sandik, acilis);
    return this.acik;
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
    this.p.setBounds(bitisikYer(serit, screen.getDisplayMatching(serit).workArea, buyut(BOYUT, this.ayarlar().ayarlar.pencereBoyutu)));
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
      if (this.sessiz) p.showInactive();
      else p.show();
      this.sessiz = false;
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
    if (this.sekme === 'hurdaci') this.oyun.hurdaciyaBak();
    const { ayarlar, seritYeri } = this.ayarlar();
    const durum: PencereDurumu = { ...envanterGoruntusu(this.oyun), ayarlar, seritYeri, surum: app.getVersion() };
    const metin = JSON.stringify(durum);
    if (metin === this.sonGonderilen) return;
    this.sonGonderilen = metin;
    this.p.webContents.send(KANAL.envanter, durum);
  }
}
