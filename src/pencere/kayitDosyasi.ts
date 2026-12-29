import { closeSync, copyFileSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { KAYIT_SURUMU, kayitCoz, YeniSurumHatasi, type OyunDurumu } from '../mantik/kayit';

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
