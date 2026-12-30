import { randomUUID } from 'node:crypto';
import { basename, join } from 'node:path';
import { app, BrowserWindow, ipcMain, nativeImage, screen, session, shell, Tray } from 'electron';
import { cevirici, dilSec } from '../dil';
import { YerelKaynak } from '../mantik/esyaKaynagi';
import { OtoGizleme, tamEkranMi } from '../mantik/tamEkran';
import { onPencereOkuyucu } from './onPencere';
import { denemeAdresi } from './denemeSunucusu';
import { sahipOlunanlar } from './dlc';
import { steamKur } from './steamKur';
import { ayarCoz, SERIT_YERLERI, type AyarIstegi } from '../mantik/ayarlar';
import { buyut, hazirKonum, konumCoz, seritYeri, sigdir, varsayilanKonum, yapistir, yenidenBoyutla, type Nokta } from '../mantik/konum';
import { SEKTOR_BOLUMU } from '../mantik/bolum';
// #yonetici
import { yetkiVer } from '../mantik/admin';
// #son
import { yeniDurum } from '../mantik/kayit';
import { Oyun } from '../mantik/oyun';
import { rastgeleKur } from '../mantik/rastgele';
import ayar from '../veri/serit.json';
import steam from '../veri/steam.json';
import { AcilisPenceresi } from './acilisPenceresi';
import { WINDOWS_ILE } from './baslatmaEki';
import { BellekTemizligi } from './bellek';
import type { KapiIstegi } from '../mantik/karaDelik';
import { KaraDelikServisi } from './karaDelikServisi';
import { SunucuSaati } from './sunucuSaati';
// #gelistirici
import { kapiDenemesi } from './kapiDenemesi';
// #son
import type { EtkinlikIstegi } from '../mantik/dunyaEtkinligi';
import { EtkinlikServisi } from './etkinlikServisi';
import { FiloServisi } from './filoServisi';
import type { FiloIstegi } from '../mantik/filo';
import { EnvanterPenceresi } from './envanterPenceresi';
import { SandikPenceresi } from './sandikPenceresi';
import { Guncelleme } from './guncelleme';
import { KANAL, type Kare, type Sekme, type SeritAyari } from './kanallar';
import { KayitDosyasi } from './kayitDosyasi';
import { oku, yaz } from './kucukKayit';
import { kurulumEkraniMi, kurulumEkraniniKapat } from './kurulumEkrani';
import { sayfaYukle } from './sayfa';
import { SiralamaServisi } from './siralamaServisi';

const TAM_BOYUT = { width: ayar.genislik, height: ayar.yukseklik + ayar.menuBoyu };

let acilis: AcilisPenceresi | null = null;
let pencereyiGoster = () => {};
let tepsi: Tray | null = null; // Referans tutulmazsa simge bir süre sonra kaybolur.

async function baslat(): Promise<void> {
  const ayarDosyasi = join(app.getPath('userData'), 'ayarlar.json');
  let ayarlar = oku(ayarDosyasi, ayarCoz);
  const dilBul = () => (ayarlar.dil === 'sistem' ? dilSec(app.getLocale()) : ayarlar.dil);
  let t = cevirici(dilBul());
  // Pencere açılmadan önce kapatılmazsa sözlük indirmeye başlar.
  session.defaultSession.setSpellCheckerLanguages([]);
  session.defaultSession.setSpellCheckerEnabled(false);
  let oyunuGoster = () => {};
  const acilisEkrani = (acilis = new AcilisPenceresi(dilBul(), ayarlar, () => oyunuGoster()));
  if (!process.argv.includes(WINDOWS_ILE)) await acilisEkrani.ac();
  kurulumEkraniniKapat();
  let guncellemeDegisti = () => {};
  const guncelleme = new Guncelleme(() => guncellemeDegisti());
  if (await guncelleme.acilista((oran) => acilisEkrani.indiriliyor(oran))) return;
  await acilisEkrani.adim('ayar');
  const kayit = new KayitDosyasi(join(app.getPath('userData'), 'kayit.json'));
  const okunan = kayit.oku() ?? yeniDurum(Date.now());
  await acilisEkrani.adim('kayit');
  const oyun = new Oyun(okunan, rastgeleKur(Date.now()), new YerelKaynak(Math.random, randomUUID));
  // Steam'de sunucumuz yok, saatin oradan alınması Steam'e geçerken bağlanacak
  const sunucuSaati = denemeAdresi() === null ? null : new SunucuSaati(denemeAdresi()!);
  oyun.hurdaciSaati = () => (sunucuSaati ? sunucuSaati.simdi() : Date.now());
  const dlcDenetle = () => {
    const sahip = sahipOlunanlar(ayarlar, denemeAdresi() !== null);
    oyun.depo.ozelDepoAcik = sahip.ozelDepo;
    oyun.dlcAyarla(sahip.siniflar);
    oyun.pazarAcik = sahip.pazar;
    oyun.korsanDlc = sahip.korsan;
    // #gelistirici
    if (ayarlar.ozelDepoDeneme || ayarlar.dlcSinifDeneme || ayarlar.pazarDeneme || ayarlar.korsanDeneme) oyun.durum.istatistik.testli = true;
    // #son
  };
  dlcDenetle();
  let kayitDurdu = () => false;
  let hiz = () => 1;
  // #yonetici
  let sifirlandi = false;
  if (denemeAdresi() !== null) yetkiVer(oyun.admin, 'yok'); // Yetkiyi sunucu verir
  // Geliştirici sürümünde admin paneli gerçek kaydı bozmasın
  kayitDurdu = () => sifirlandi || oyun.admin.kullanildi;
  hiz = () => oyun.admin.hiz;
  // #son
  const kaydet = () => !kayitDurdu() && kayit.yaz(oyun.durum);
  steamKur(oyun, () => void kaydet(), kayitDurdu, () => sahipOlunanlar(ayarlar, denemeAdresi() !== null).ozelDepo);
  const siralama = new SiralamaServisi(oyun, join(app.getPath('userData'), 'siralama.json'),
    join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'steamworks_sdk'));
  if (siralama.deneme) siralama.deneme.korsanUnvani = () => oyun.durum.korsan.kalici.includes('unvan');
  const etkinlik = siralama.deneme && new EtkinlikServisi(oyun, siralama.deneme, join(app.getPath('userData'), 'etkinlik.json'), kaydet);
  const filo = siralama.deneme && new FiloServisi(oyun, siralama.deneme, kaydet, join(app.getPath('userData'), 'filo.json'));
  const karaDelik = new KaraDelikServisi(oyun, siralama.deneme, join(app.getPath('userData'), 'karaDelik.json'), kaydet);
  // #gelistirici
  oyun.kapiGunuSec = (gun) => karaDelik.kaynakDegistir(gun && kapiDenemesi(gun, () => oyun.durum.reset));
  // #son
  await acilisEkrani.adim('oyun');
  ipcMain.handle(KANAL.siralama, (_olay, istek: unknown) => siralama.getir(istek));
  ipcMain.handle(KANAL.isimSec, (_olay, ad: unknown) => siralama.isimSec(ad));
  ipcMain.handle(KANAL.etkinlik, async (_olay, istek: EtkinlikIstegi) => {
    const cevap = await etkinlik?.getir(istek);
    if (istek === 'saldir' && cevap && !cevap.hata) envanter.kapat(); // Savaş şeritte
    return cevap ?? null;
  });
  ipcMain.handle(KANAL.karaDelik, async (_olay, istek: KapiIstegi) => {
    const cevap = await karaDelik.getir(istek);
    if (istek?.is === 'basla' && !cevap.hata) envanter.kapat(); // Savaş şeritte
    return cevap;
  });
  ipcMain.handle(KANAL.filo, (_olay, istek: FiloIstegi) => filo?.getir(istek) ?? null);
  const tamBoyut = () => buyut(TAM_BOYUT, ayarlar.seritBoyutu);
  const kayitDosyasi = join(app.getPath('userData'), 'serit-konumu.json');

  const alanBul = (konum: Nokta) => screen.getDisplayMatching({ ...konum, ...tamBoyut() }).workArea;
  const varsayilan = () => {
    const alan = screen.getPrimaryDisplay().workArea;
    return varsayilanKonum(alan, sigdir(tamBoyut(), alan), ayar.kenarBoslugu);
  };
  const yapisik = (konum: Nokta) => {
    const alan = alanBul(konum);
    return yapistir(konum, alan, sigdir(tamBoyut(), alan), ayar.yapismaMesafesi);
  };

  const kayitli = oku(kayitDosyasi, konumCoz);
  const ilk = kayitli ? yapisik(kayitli) : varsayilan();

  const p = new BrowserWindow({
    ...ilk,
    ...sigdir(tamBoyut(), alanBul(ilk)),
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
      autoplayPolicy: 'no-user-gesture-required', // Müzik tıklama beklemeden başlar
    },
  });
  p.setAlwaysOnTop(true, 'screen-saver');
  p.on('page-title-updated', (olay) => olay.preventDefault());
  p.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  p.webContents.on('will-navigate', (olay) => olay.preventDefault());

  // Boyut her seferinde birlikte verilir: Windows'ta %125 gibi ölçeklerde yalnızca konum
  // değiştirmek pencereyi her adımda biraz büyütür.
  const tasi = (konum: Nokta) => {
    p.setBounds({ ...konum, ...sigdir(tamBoyut(), alanBul(konum)) });
    envanter.yerles();
    sandik.yerles();
  };
  const tasiVeKaydet = (konum: Nokta) => {
    tasi(konum);
    yaz(kayitDosyasi, konum);
  };

  const envanter = new EnvanterPenceresi(p, oyun, () => {
    const b = p.getBounds();
    return { dil: dilBul(), ayarlar, seritYeri: seritYeri(b, screen.getDisplayMatching(b).workArea, b, ayar.kenarBoslugu) };
  }, t('oyun.ad'), () => void kaydet(),
    () => kayitDurdu() || kayit.resetYedegi(oyun.durum)); // Admin denemesinin yedeği alınmaz
  const sandik = new SandikPenceresi(p, oyun, envanter, () => ({ dil: dilBul(), ayarlar }), t('oyun.ad'));
  ipcMain.handle(KANAL.yedekAl, () => {
    kaydet();
    const dosya = kayit.yedekAl(new Date());
    if (dosya) shell.showItemInFolder(dosya);
    return dosya && basename(dosya);
  });
  ipcMain.handle(KANAL.steamSayfasi, (_olay, dlc?: 'pazar') => {
    const appId = dlc === 'pazar' ? steam.pazarDlcAppId : steam.gemiDlcAppId;
    if (!appId) return false;
    void shell.openExternal(`steam://openurl/https://store.steampowered.com/app/${appId}`);
    return true;
  });
  ipcMain.on(KANAL.tikla, (_olay, sekme?: Sekme) => envanter.sec(sekme));
  ipcMain.on(KANAL.terfi, () => envanter.terfiAc());
  p.on('hide', () => {
    envanter.kapat();
    sandik.kapat();
  });

  let hazir = false;
  let tamEkranda = false;
  // Gizli şerit çizmez ve ses çıkarmaz.
  const ayariBildir = () => {
    if (p.isDestroyed()) return;
    const sessiz = tamEkranda && ayarlar.tamEkrandaSustur;
    const { efektAzalt, sarsinti, menuBildirimleri, oyunFaresi, korsanAlarmi, korsanGorunumu } = ayarlar;
    p.webContents.send(KANAL.seritAyari, {
      // #yonetici
      admin: oyun.admin.yetki !== 'yok',
      // #son
      efektSesi: sessiz ? 0 : ayarlar.efektSesi, muzikSesi: sessiz ? 0 : ayarlar.muzikSesi, efektAzalt, sarsinti, menuBildirimleri, oyunFaresi, korsanAlarmi, korsanGorunumu, gorunur: p.isVisible(), etkinlik: etkinlik !== null, karaDelik: karaDelik.acik, guncelleme: guncelleme.yeni,
    } satisfies SeritAyari);
  };
  karaDelik.acilinca = ayariBildir;
  /** Şerit gizliyken biten girişin sonucu, şerit görününce çıkar. */
  const kapiSonucunuGoster = () => {
    if (hazir && !p.isDestroyed() && p.isVisible() && karaDelik.bekleyenSonuc) envanter.goster('karaDelik');
  };
  karaDelik.sonucGelince = kapiSonucunuGoster;
  p.on('show', kapiSonucunuGoster);
  p.on('show', ayariBildir);
  p.on('hide', ayariBildir);

  // #yonetici
  siralama.yetkiDegisince = ayariBildir;
  ipcMain.handle(KANAL.hesapSifirla, async () => {
    if (oyun.admin.yetki !== 'kalici' || !(await siralama.sifirla())) return false;
    kayit.yaz(oyun.durum);
    if (!kayit.yedekAl(new Date())) return false; // Eski hesap yedekler klasöründe kalır
    kayit.yaz(yeniDurum(Date.now()));
    sifirlandi = true;
    app.relaunch();
    app.quit();
    return true;
  });
  // #son

  const otoGizleme = new OtoGizleme();
  const elleGoster = () => {
    if (!acilisEkrani.bitti) return; // Açılış ekranı sürerken şerit görünmez
    otoGizleme.elle();
    p.showInactive();
  };
  pencereyiGoster = elleGoster;
  const elleGizle = () => {
    otoGizleme.elle();
    p.hide();
  };
  const onPencere = onPencereOkuyucu();
  if (onPencere) setInterval(() => {
    if (!acilisEkrani.bitti) return;
    const on = ayarlar.tamEkrandaGizle || ayarlar.tamEkrandaSustur ? onPencere() : null;
    const ekran = screen.getDisplayMatching(p.getBounds()).bounds;
    // Windows gerçek piksel verir, Electron ölçeklenmiş piksel kullanır.
    const simdi = on !== null && tamEkranMi(on, screen.dipToScreenRect(null, ekran));
    if (simdi !== tamEkranda) {
      tamEkranda = simdi;
      ayariBildir();
    }
    const karar = otoGizleme.guncelle(simdi && ayarlar.tamEkrandaGizle, p.isVisible());
    if (karar === 'gizle') p.hide();
    else if (karar === 'goster') p.showInactive();
  }, 1000);

  // Yalnızca kurulu oyunda: geliştirme sürecinde yol Electron'un kendisidir.
  const acilisiAyarla = () => {
    if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: ayarlar.acilistaBaslat, args: [WINDOWS_ILE] });
  };
  // Oyun klasörü taşındıysa eski yol geçersizdir. Kayıt duruyorsa Görev Yöneticisi'nden yapılan kapatma ezilmez.
  if (app.isPackaged && ayarlar.acilistaBaslat && !app.getLoginItemSettings({ args: [WINDOWS_ILE] }).openAtLogin) {
    const eski = app.getLoginItemSettings(); // 0.29.1 ve öncesinin kaydında ek yoktu
    app.setLoginItemSettings({ openAtLogin: true, args: [WINDOWS_ILE], enabled: !eski.openAtLogin || eski.executableWillLaunchAtLogin });
  }

  let deneme = '';
  // #gelistirici
  deneme = process.env['ACILIS_DENEME'] ?? ''; // `yavas8` 8 saniye bekler, `hata` ilk yüklemeyi bozar
  // #son
  const seridiYukle = () => {
    sayfaYukle(p, 'index.html', { dil: dilBul(), kare: String(ayarlar.kareHizi), ...(deneme && { deneme }) });
    deneme = '';
  };
  ipcMain.on(KANAL.ayar, (_olay, istek: AyarIstegi) => {
    if (istek?.konum && SERIT_YERLERI.includes(istek.konum)) {
      const alan = alanBul(p.getBounds());
      tasiVeKaydet(hazirKonum(istek.konum, alan, sigdir(tamBoyut(), alan), ayar.kenarBoslugu));
    }
    const yeni = ayarCoz(istek, ayarlar);
    const dilDegisti = yeni.dil !== ayarlar.dil;
    const eskiBoyut = ayarlar.seritBoyutu;
    const kareDegisti = yeni.kareHizi !== ayarlar.kareHizi;
    const acilisDegisti = yeni.acilistaBaslat !== ayarlar.acilistaBaslat;
    ayarlar = yeni;
    if (acilisDegisti) acilisiAyarla();
    yaz(ayarDosyasi, ayarlar);
    dlcDenetle();
    ayariBildir();
    if (yeni.seritBoyutu !== eskiBoyut) {
      const eski = p.getBounds();
      const alan = screen.getDisplayMatching(eski).workArea;
      tasiVeKaydet(yapisik(yenidenBoyutla(eski, alan, sigdir(tamBoyut(), alan))));
    } else envanter.yerles();
    if (!dilDegisti && !kareDegisti) return;
    seridiYukle();
    if (!dilDegisti) return;
    t = cevirici(dilBul());
    envanter.yukle();
    sandik.kapat();
  });

  const simgeYolu = app.isPackaged
    ? join(process.resourcesPath, 'simge.png')
    : join(app.getAppPath(), 'gorseller/logo/simge_32.png');
  const simge = nativeImage.createFromPath(simgeYolu);
  const ts = new Tray(simge);
  tepsi = ts;
  ts.setToolTip(t('oyun.ad'));
  ipcMain.on(KANAL.guncelle, () => void guncelleme.kur());
  guncellemeDegisti = () => {
    ayariBildir();
    if (!guncelleme.hazir) return;
    const { surum } = guncelleme.yeni!;
    ts.displayBalloon({ icon: simge, title: t('oyun.ad'), content: t('guncelleme.hazir', { surum }) }); // Yalnızca Windows'ta görünür
  };
  // Sağ tık menüsü yoktur: şeridin köşesindeki düğmeler gizler ve kapatır, simge geri getirir
  ts.on('click', () => (p.isVisible() ? elleGizle() : elleGoster()));
  ts.on('right-click', elleGoster);
  ts.on('balloon-click', elleGoster);
  let gizlemeAnlatildi = false;
  ipcMain.on(KANAL.gizle, () => {
    elleGizle();
    if (!gizlemeAnlatildi) ts.displayBalloon({ icon: simge, title: t('oyun.ad'), content: t('serit.gizlendi') });
    gizlemeAnlatildi = true;
  });
  ipcMain.on(KANAL.cik, () => app.quit());
  ipcMain.on(KANAL.avdanCik, () => {
    oyun.avdanCik();
  });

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
    tasiVeKaydet(yapisik({ x, y }));
  });

  // Çözünürlük, görev çubuğu ya da monitör değişince şerit ekran dışında kalmasın.
  const ekranaSigdir = () => {
    const { x, y } = p.getBounds();
    tasi(yapisik({ x, y }));
  };
  screen.on('display-metrics-changed', ekranaSigdir);
  screen.on('display-removed', ekranaSigdir);

  // Oyun burada yürür, pencere yalnızca çizer: şerit gizliyken de savaş sürer.
  const tik = ayar.tikSuresi / 1000;
  const bellek = new BellekTemizligi(p.webContents);
  let son = performance.now();
  let birikmis = 0;
  // Kapalıyken kazanç, pencere hazır olunca gösterilsin diye bekletilir.
  let bekleyen: Kare['olaylar'] = oyun.zamaniIsle(Date.now());
  await acilisEkrani.adim('kapali');
  p.webContents.on('did-finish-load', () => {
    envanter.sekmeyiBildir();
    ayariBildir();
  });
  // Kart ödül verebilir: şerit hazır olmadan gönderilmez, sayfa yenilenince yeniden gönderilir
  const kartiBildir = () => {
    if (!p.isDestroyed() && hazir) p.webContents.send(KANAL.etkinlikKarti, etkinlik?.kart ?? null);
  };
  if (etkinlik) etkinlik.kartDegisince = kartiBildir;
  p.webContents.on('did-finish-load', () => setTimeout(kartiBildir, 1000));
  ipcMain.on(KANAL.etkinlikKartiKapat, (_olay, al: unknown) => void etkinlik?.kartiKapat(al === true));
  setInterval(kaydet, ayar.kayitAraligi * 1000);
  app.on('before-quit', () => {
    kaydet();
    etkinlik?.kapat();
    filo?.kapat();
    karaDelik.kapat();
    sunucuSaati?.kapat();
    siralama.kapat();
    envanter.yokEt();
    sandik.kapat();
  });
  setInterval(() => {
    const simdi = performance.now();
    // Bilgisayar uykudan dönünce aradaki süre hızlıca oynatılmaz.
    birikmis = Math.min(birikmis + (simdi - son) / 1000, 1);
    son = simdi;
    // Uzun boşluk uyku demektir, süre kapalıyken kazanç gibi işlenir.
    bekleyen.push(...oyun.zamaniIsle(Date.now()));
    const olaylar: Kare['olaylar'] = [];
    for (; birikmis >= tik; birikmis -= tik) {
      for (let i = 0; i < (oyun.dunya || oyun.kapi ? 1 : hiz()); i++) olaylar.push(...oyun.ilerle(tik));
    }
    if (!p.isDestroyed() && p.isVisible()) {
      if (hazir) {
        olaylar.push(...bekleyen);
        bekleyen = [];
      }
      p.webContents.send(KANAL.kare, { goruntu: oyun.goruntu(), olaylar } satisfies Kare);
      bellek.sektorBildir(Math.floor(oyun.durum.n / SEKTOR_BOLUMU));
    }
  }, ayar.tikSuresi);

  oyunuGoster = () => {
    if (p.isDestroyed()) return;
    p.showInactive();
    setTimeout(() => {
      hazir = true;
      kartiBildir();
      kapiSonucunuGoster();
    }, 1500);
    // Arkadaş denemesinde ilk giriş: sıralamada görünecek ad sorulur
    if (siralama.isimGerekli() && !process.argv.includes(WINDOWS_ILE)) envanter.sec('siralama');
  };
  const yuklenemedi = (metin: string) => acilisEkrani.hataGoster(metin, seridiYukle);
  p.webContents.on('did-finish-load', () => void acilisEkrani.adim('sayfa'));
  p.webContents.on('did-fail-load', (_olay, _kod, aciklama, _adres, anaSayfa) => { if (anaSayfa) yuklenemedi(aciklama); });
  p.webContents.on('render-process-gone', (_olay, { reason }) => yuklenemedi(reason));
  ipcMain.on(KANAL.yukleme, (_olay, biten: number, toplam: number) => { if (!acilisEkrani.bitti && toplam > 0) void acilisEkrani.adim('gorsel', biten / toplam); });
  ipcMain.on(KANAL.yuklemeHatasi, (_olay, metin: unknown) => yuklenemedi(String(metin)));
  ipcMain.on(KANAL.yuklendi, () => {
    // Bölümün haritası ve düşmanları açılış ekranı kapanmadan yüklenmeye başlasın
    if (!acilisEkrani.bitti) p.webContents.send(KANAL.kare, { goruntu: oyun.goruntu(), olaylar: [] } satisfies Kare);
    acilisEkrani.tamamla();
  });
  seridiYukle();
}

app.commandLine.appendSwitch('disable-component-update'); // Oyun kendi başına internete çıkmaz

// Kayıt klasörünün adı oyunun ilk adıdır ve değişmez (`dokuman/STARBELT.md` 1), yoksa eski kayıtlar bulunmaz.
if (app.isPackaged) app.setPath('userData', join(app.getPath('appData'), 'Yildiz Seridi'));

if (kurulumEkraniMi()) {
  // Oyunun geçici kopyası: yalnızca yükleme ekranını gösterir
} else if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => pencereyiGoster());
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => tepsi?.destroy());
  void app.whenReady().then(baslat).catch((hata: unknown) => {
    console.error('Oyun kurulamadı:', hata);
    // Yarım kalan kurulum temizlensin diye baştan başlatılır. `exit` kayda dokunmaz
    acilis?.hataGoster(hata instanceof Error ? hata.message : String(hata), () => { app.relaunch(); app.exit(); });
  });
} else {
  app.quit();
}
