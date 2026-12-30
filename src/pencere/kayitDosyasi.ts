import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { KAYIT_SURUMU, kayitCoz, kayitMetni, SEZON, yeniDurum, YeniSurumHatasi, type OyunDurumu } from '../mantik/kayit';

/**
 * Kayıt önce geçici dosyaya yazılır, sonra yerine taşınır: elektrik kesilse de yarım kayıt kalmaz.
 * Bir önceki kayıt `.yedek`, oyun açılırken sağlam olan kayıt `.acilis` olarak saklanır.
 */
export class KayitDosyasi {
  constructor(private readonly yol: string) {}

  oku(): OyunDurumu | null {
    for (const dosya of [this.yol, `${this.yol}.yedek`, `${this.yol}.acilis`]) {
      if (!existsSync(dosya)) continue;
      try {
        const metin = readFileSync(dosya, 'utf8');
        const durum = kayitCoz(metin);
        // Eski biçimdeki kayıt yenisine çevrilmeden önce olduğu gibi saklanır.
        const { surum } = JSON.parse(metin) as { surum: number };
        if (surum < KAYIT_SURUMU && !existsSync(`${this.yol}.surum${surum}`)) copyFileSync(dosya, `${this.yol}.surum${surum}`);
        if (dosya !== this.yol) {
          console.warn('Kayıt yedekten açıldı:', dosya);
          if (existsSync(this.yol)) copyFileSync(this.yol, `${this.yol}.bozuk`);
        }
        // Büyük arayüz güncellemesinden önceki kayıt bir kez saklanır, silinmez.
        if (!existsSync(`${this.yol}.arayuz-oncesi`)) copyFileSync(dosya, `${this.yol}.arayuz-oncesi`);
        if (durum.sezon < SEZON) { // Yeni sezon: eski ilerleme yanında saklanır, oyun baştan başlar
          copyFileSync(dosya, `${this.yol}.sezon${durum.sezon}`);
          const yeni = yeniDurum(Date.now());
          this.yaz(yeni);
          return yeni;
        }
        copyFileSync(dosya, `${this.yol}.acilis.gecici`);
        renameSync(`${this.yol}.acilis.gecici`, `${this.yol}.acilis`);
        return durum;
      } catch (hata) {
        console.error('Kayıt açılamadı:', dosya, hata);
        // Daha yeni oyunun kaydı bozuk değildir, üstüne yazılmasın diye ayrıca saklanır.
        if (hata instanceof YeniSurumHatasi) copyFileSync(dosya, `${this.yol}.yeni-surum`);
      }
    }
    return null;
  }

  /** Resetten hemen önce. Yazılamazsa false döner, o zaman reset yapılmaz. */
  resetYedegi(durum: OyunDurumu): boolean {
    try {
      const dosya = `${this.yol}.reset-${durum.reset + 1}`;
      writeFileSync(`${dosya}.gecici`, kayitMetni(durum), { flush: true });
      renameSync(`${dosya}.gecici`, dosya);
      return true;
    } catch (hata) {
      console.error('Reset yedeği yazılamadı:', hata);
      return false;
    }
  }

  /** Oyuncunun istediği yedek: diskteki kaydın tarihli kopyası. Eski yedekler silinmez. Olmazsa null. */
  yedekAl(simdi: Date): string | null {
    try {
      kayitCoz(readFileSync(this.yol, 'utf8')); // Bozuk dosya yedek sayılmaz
      const klasor = join(dirname(this.yol), 'yedekler');
      mkdirSync(klasor, { recursive: true });
      const iki = (n: number) => String(n).padStart(2, '0');
      const tarih = [simdi.getFullYear(), simdi.getMonth() + 1, simdi.getDate(), simdi.getHours(), simdi.getMinutes(), simdi.getSeconds()].map(iki);
      const dosya = join(klasor, `${basename(this.yol, '.json')}-${tarih.slice(0, 3).join('-')}_${tarih.slice(3).join('-')}.json`);
      copyFileSync(this.yol, dosya);
      return dosya;
    } catch (hata) {
      console.error('Yedek alınamadı:', hata);
      return null;
    }
  }

  yaz(durum: OyunDurumu): boolean {
    try {
      const gecici = `${this.yol}.gecici`;
      const d = openSync(gecici, 'w');
      try {
        writeSync(d, kayitMetni(durum));
        fsyncSync(d);
      } finally {
        closeSync(d);
      }
      if (existsSync(this.yol)) renameSync(this.yol, `${this.yol}.yedek`);
      renameSync(gecici, this.yol);
      return true;
    } catch (hata) {
      console.error('Kayıt yazılamadı:', hata);
      return false;
    }
  }
}
