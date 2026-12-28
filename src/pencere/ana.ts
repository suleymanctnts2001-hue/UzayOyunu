import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, Menu, nativeImage, screen, Tray } from 'electron';
import { cevirici, dilSec } from '../dil';
import { kistir, varsayilanKonum, yapistir, type Nokta } from '../mantik/konum';
import ayar from '../veri/serit.json';
import { KANAL } from './kanallar';
import { konumOku, konumYaz } from './konumKaydi';

const boyut = { width: ayar.genislik, height: ayar.yukseklik };

let pencere: BrowserWindow | null = null;
let tepsi: Tray | null = null; // Referans tutulmazsa simge bir süre sonra kaybolur.

function baslat(): void {
  const t = cevirici(dilSec(app.getLocale()));
  const kayitDosyasi = join(app.getPath('userData'), 'serit-konumu.json');

  const varsayilan = () => varsayilanKonum(screen.getPrimaryDisplay().workArea, boyut, ayar.kenarBoslugu);
  const alanBul = (konum: Nokta) => screen.getDisplayMatching({ ...konum, ...boyut }).workArea;

  const kayitli = konumOku(kayitDosyasi);
  const ilk = kayitli ? kistir(kayitli, alanBul(kayitli), boyut) : varsayilan();

  const p = new BrowserWindow({
    ...ilk,
    ...boyut,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: t('oyun.ad'),
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      spellcheck: false, // Açık kalırsa arka planda sözlük indirmeye çalışır.
    },
  });
  pencere = p;
  p.setAlwaysOnTop(true, 'screen-saver');
  p.on('page-title-updated', (olay) => olay.preventDefault());
  p.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  p.webContents.on('will-navigate', (olay) => olay.preventDefault());

  // Boyut her seferinde birlikte verilir: Windows'ta %125 gibi ölçeklerde yalnızca konum
  // değiştirmek pencereyi her adımda biraz büyütür.
  const tasi = (konum: Nokta) => p.setBounds({ ...konum, ...boyut });
  const tasiVeKaydet = (konum: Nokta) => {
    tasi(konum);
    konumYaz(kayitDosyasi, konum);
  };

  const menu = () =>
    Menu.buildFromTemplate([
      p.isVisible()
        ? { label: t('tepsi.gizle'), click: () => p.hide() }
        : { label: t('tepsi.goster'), click: () => p.showInactive() },
      {
        label: t('tepsi.yeriSifirla'),
        click: () => {
          tasiVeKaydet(varsayilan());
          p.showInactive();
        },
      },
      { type: 'separator' },
      { label: t('tepsi.cikis'), click: () => app.quit() },
    ]);

  const simgeYolu = app.isPackaged
    ? join(process.resourcesPath, 'tepsi.png')
    : join(app.getAppPath(), 'gorseller/sembol/sinif_avci.png');
  const simge = nativeImage.createFromPath(simgeYolu).resize({ width: 32, height: 32, quality: 'best' });
  const ts = new Tray(simge);
  tepsi = ts;
  ts.setToolTip(t('oyun.ad'));
  const menuyuYenile = () => ts.setContextMenu(menu());
  menuyuYenile();
  p.on('show', menuyuYenile);
  p.on('hide', menuyuYenile);
  ts.on('click', () => (p.isVisible() ? p.hide() : p.showInactive()));

  let tutma: Nokta | null = null; // İmlecin pencerenin sol üst köşesine uzaklığı
  ipcMain.on(KANAL.surukleBasla, () => {
    const imlec = screen.getCursorScreenPoint();
    const { x, y } = p.getBounds();
    tutma = { x: imlec.x - x, y: imlec.y - y };
  });
  ipcMain.on(KANAL.surukle, () => {
    if (!tutma) return;
    const imlec = screen.getCursorScreenPoint();
    tasi({ x: imlec.x - tutma.x, y: imlec.y - tutma.y });
  });
  ipcMain.on(KANAL.surukleBitir, () => {
    if (!tutma) return;
    tutma = null;
    const { x, y } = p.getBounds();
    tasiVeKaydet(yapistir({ x, y }, alanBul({ x, y }), boyut, ayar.yapismaMesafesi));
  });
  ipcMain.on(KANAL.menu, () => menu().popup({ window: p }));

  // Çözünürlük, görev çubuğu ya da monitör değişince şerit ekran dışında kalmasın.
  const ekranaSigdir = () => {
    const { x, y } = p.getBounds();
    tasi(yapistir({ x, y }, alanBul({ x, y }), boyut, ayar.yapismaMesafesi));
  };
  screen.on('display-metrics-changed', ekranaSigdir);
  screen.on('display-removed', ekranaSigdir);

  p.once('ready-to-show', () => p.showInactive());
  const gelistirmeAdresi = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && gelistirmeAdresi) void p.loadURL(gelistirmeAdresi);
  else void p.loadFile(join(import.meta.dirname, '../renderer/index.html'));
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => pencere?.showInactive());
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => tepsi?.destroy());
  void app.whenReady().then(baslat);
} else {
  app.quit();
}
