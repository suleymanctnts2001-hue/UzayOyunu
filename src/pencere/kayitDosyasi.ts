import { closeSync, copyFileSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { kayitCoz, YeniSurumHatasi, type OyunDurumu } from '../mantik/kayit';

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
        const durum = kayitCoz(readFileSync(dosya, 'utf8'));
        if (dosya !== this.yol) {
          console.warn('Kayıt yedekten açıldı:', dosya);
          if (existsSync(this.yol)) copyFileSync(this.yol, `${this.yol}.bozuk`);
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
      writeFileSync(`${dosya}.gecici`, JSON.stringify(durum), { flush: true });
      renameSync(`${dosya}.gecici`, dosya);
      return true;
    } catch (hata) {
      console.error('Reset yedeği yazılamadı:', hata);
      return false;
    }
  }

  yaz(durum: OyunDurumu): void {
    try {
      const gecici = `${this.yol}.gecici`;
      const d = openSync(gecici, 'w');
      try {
        writeSync(d, JSON.stringify(durum));
        fsyncSync(d);
      } finally {
        closeSync(d);
      }
      if (existsSync(this.yol)) renameSync(this.yol, `${this.yol}.yedek`);
      renameSync(gecici, this.yol);
    } catch (hata) {
      console.error('Kayıt yazılamadı:', hata);
    }
  }
}
