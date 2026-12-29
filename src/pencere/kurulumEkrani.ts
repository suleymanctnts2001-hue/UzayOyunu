import { spawn } from 'node:child_process';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { app } from 'electron';
import asilFs from 'original-fs';
import { AcilisPenceresi } from './acilisPenceresi';
import { dilSec } from '../dil';
import { ayarCoz } from '../mantik/ayarlar';
import { oku } from './kucukKayit';

/**
 * Yeni sürüm sessiz kurulurken görünen ekran. Kurulum oyunun dosyalarını değiştirdiği için oyun kapanmak zorundadır.
 * Bu yüzden oyunun geçici klasördeki kopyası açılış ekranını gösterir, yeni sürüm görününce kapanır.
 */
const EK = '--kurulum-ekrani=';
const klasor = () => join(app.getPath('temp'), 'starbelt-guncelleme');
const isaret = (ad: 'hazir' | 'acildi') => join(klasor(), ad);
/** Ekranın bunlara ihtiyacı yok. */
const GEREKSIZ = /^(LICENSE.*|dxcompiler\.dll|dxil\.dll|vulkan-1\.dll|vk_swiftshader.*|elevate\.exe|Uninstall .*)$/;
const HAZIR_BEKLE = 15_000;
/** Yeni sürüm bu sürede açılmadıysa kurulum yarıda kalmıştır, eldeki oyun açılır. */
const EN_UZUN = 3 * 60_000;
const bekle = (ms: number) => new Promise((tamam) => setTimeout(tamam, ms));

/** Kopyayı hazırlayıp açar. `true`: ekran göründü, oyun kapanabilir. */
export async function kurulumEkraniniAc(): Promise<boolean> {
  try {
    const kaynak = dirname(process.execPath);
    rmSync(klasor(), { recursive: true, force: true });
    // `original-fs`: olağan fs, app.asar dosyasını klasör sanır
    await asilFs.promises.cp(kaynak, klasor(), { recursive: true, filter: (yol) => yol === kaynak || !GEREKSIZ.test(basename(yol)) });
    const exe = join(klasor(), `Starbelt Guncelleme${extname(process.execPath)}`); // Kurulum, adı Starbelt.exe olanları kapatır
    asilFs.renameSync(join(klasor(), basename(process.execPath)), exe);
    const cocuk = spawn(exe, [...(app.isPackaged ? [] : [app.getAppPath(), '--no-sandbox']), EK + Buffer.from(JSON.stringify({ exe: process.execPath, veri: app.getPath('userData') })).toString('base64url')],
      { cwd: klasor(), detached: true, stdio: 'ignore' });
    let hata = false;
    cocuk.once('error', () => (hata = true)).once('exit', () => (hata = true));
    cocuk.unref();
    for (const son = Date.now() + HAZIR_BEKLE; Date.now() < son && !hata; await bekle(100)) if (existsSync(isaret('hazir'))) return true;
    cocuk.kill();
  } catch (hata) {
    console.error('Kurulum ekranı açılamadı:', hata);
  }
  return false;
}

/** Yeni sürümün açılış ekranı göründü: kurulum ekranı kapanır, klasörü sonra silinir. */
export function kurulumEkraniniKapat(): void {
  if (!existsSync(klasor())) return;
  try {
    writeFileSync(isaret('acildi'), '');
  } catch { /* Ekran süresi dolunca kendi kapanır */ }
  setTimeout(() => void asilFs.promises.rm(klasor(), { recursive: true, force: true, maxRetries: 3 }).catch(() => {}), 20_000).unref();
}

/** Bu süreç kopyaysa ekranı kurar ve `true` döner, oyun başlatılmaz. */
export function kurulumEkraniMi(): boolean {
  const ek = process.argv.find((a) => a.startsWith(EK));
  if (!ek) return false;
  const { exe, veri } = JSON.parse(Buffer.from(ek.slice(EK.length), 'base64url').toString()) as { exe: string; veri: string };
  app.setPath('userData', join(klasor(), 'veri')); // Oyunun kaydına ve kilidine dokunmaz
  void app.whenReady().then(async () => {
    const ayarlar = oku(join(veri, 'ayarlar.json'), ayarCoz);
    const dil = ayarlar.dil === 'sistem' ? dilSec(app.getLocale()) : ayarlar.dil;
    const ekran = new AcilisPenceresi(dil, ayarlar, () => app.exit());
    const bas = Date.now();
    // Kurulum ilerlemesini bildirmez: bar geçen süreye göre yavaşlayarak dolar
    const say = () => ekran.kuruluyor(0.96 * (1 - Math.exp(-(Date.now() - bas) / 9000)));
    say();
    await ekran.ac(true);
    writeFileSync(isaret('hazir'), '');
    setInterval(() => {
      if (existsSync(isaret('acildi'))) app.exit();
      else if (Date.now() - bas > EN_UZUN) {
        if (existsSync(exe) && readdirSync(dirname(exe)).length > 5) spawn(exe, [], { cwd: dirname(exe), detached: true, stdio: 'ignore' }).unref();
        app.exit();
      } else say();
    }, 200);
  }).catch(() => app.exit(1));
  app.on('window-all-closed', () => app.exit());
  return true;
}
