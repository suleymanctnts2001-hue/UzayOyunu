import type { WebContents } from 'electron';

const BEKLEME = 5000;

/**
 * Chromium, eski sektörün çözülmüş haritalarını ve boş tuval belleğini bilgisayar sıkışana kadar geri vermez:
 * birkaç sektör sonra şerit 500 MB fazladan tutar. Sektör değişip yeni görseller yerleşince bıraktırılır.
 */
export class BellekTemizligi {
  private sektor = -1;
  private sayac: NodeJS.Timeout | undefined;

  constructor(private readonly sayfa: WebContents) {}

  /** `sektor`: zorlukla birlikte sektörün numarası. Her adımda çağrılabilir. */
  sektorBildir(sektor: number): void {
    if (sektor === this.sektor) return;
    this.sektor = sektor;
    clearTimeout(this.sayac);
    this.sayac = setTimeout(() => void this.bosalt(), BEKLEME);
  }

  private async bosalt(): Promise<void> {
    if (this.sayfa.isDestroyed()) return;
    const { debugger: arac } = this.sayfa;
    if (arac.isAttached()) return;
    try {
      arac.attach('1.3');
      await arac.sendCommand('Memory.simulatePressureNotification', { level: 'critical' });
    } catch (hata) {
      console.warn('Bellek boşaltılamadı:', hata); // Oyun bununla durmaz
    } finally {
      if (!this.sayfa.isDestroyed() && arac.isAttached()) arac.detach();
    }
  }
}
