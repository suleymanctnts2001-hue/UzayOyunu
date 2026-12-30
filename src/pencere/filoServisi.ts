import { filoBedeli, filoBildirimi, type FiloAramasi, type FiloCevabi, type FiloDurumu, type FiloIslemi, type FiloIstegi } from '../mantik/filo';
import type { Oyun } from '../mantik/oyun';
import type { DenemeSunucusu } from './denemeSunucusu';

const YENILEME = 60_000;
type Ret = { hata: string; bitis?: number };

/** Filonun oyundaki ucu: her şeyi sunucudan alır, yalnızca altın bedelini oyuncunun kaydından düşer. */
export class FiloServisi {
  private durum: FiloDurumu | null = null;
  /** `durum` geldiğindeki süreölçer. Bilgisayar saati kullanılmaz. */
  private alindi = -Infinity;
  /** İstekler sırayla gider: eski bir cevap yenisinin üstüne yazmasın. */
  private sira: Promise<unknown> = Promise.resolve();
  private readonly sayac: NodeJS.Timeout;

  constructor(private readonly oyun: Pick<Oyun, 'durum' | 'filoBilgisi'>, private readonly sunucu: Pick<DenemeSunucusu, 'hazir' | 'filo'>, private readonly kaydet: () => boolean) {
    this.sayac = setInterval(() => void this.siraya(() => this.yenile()), YENILEME);
    void this.siraya(() => this.yenile());
  }

  private siraya<T>(is: () => Promise<T>): Promise<T> {
    const sonuc = this.sira.then(is);
    this.sira = sonuc.catch(() => {});
    return sonuc;
  }
  private al(durum: FiloDurumu | null): void {
    this.durum = durum;
    this.alindi = performance.now();
    this.oyun.filoBilgisi.bildirim = filoBildirimi(durum);
  }
  private async yenile(): Promise<void> {
    if (!this.sunucu.hazir()) return this.al(null);
    const { kod, govde } = await this.sunucu.filo<FiloDurumu>('durum');
    this.al(kod === 200 ? govde as FiloDurumu : null);
  }

  /** Cevabı gelmeyen bedelli işlem yine de olmuş mu? */
  private olmus(islem: FiloIslemi): boolean {
    const f = this.durum?.filo;
    if (f?.rol !== 'amiral') return false;
    return ((islem.is === 'kur' || islem.is === 'ad') && f.ad === islem.ad.trim()) || (islem.is === 'etiket' && f.etiket === islem.etiket);
  }
  /** Bedel önce ayrılır, olmazsa geri verilir: cevap beklenirken aynı altın başka yere harcanamaz. */
  private async islem(islem: FiloIslemi): Promise<Ret | null> {
    const bedel = filoBedeli(islem.is);
    const { durum } = this.oyun;
    if (durum.altin < bedel) return { hata: 'altinYok' };
    durum.altin -= bedel;
    const { kod, govde } = await this.sunucu.filo<FiloDurumu & Ret>('islem', islem);
    if (kod === 200) this.al(govde);
    else await this.yenile(); // Cevap yolda kaybolmuş ya da ekrandaki bilgi eskimiş olabilir
    const oldu = kod === 200 || (kod === 0 && this.olmus(islem));
    if (!oldu) durum.altin += bedel;
    else if (bedel > 0) this.kaydet();
    if (oldu) return null;
    if (kod === 0) return { hata: 'baglantiYok' };
    return govde?.hata ? { hata: govde.hata, ...(govde.bitis && { bitis: govde.bitis }) } : { hata: 'olmadi' };
  }

  getir(istek: FiloIstegi): Promise<FiloCevabi> {
    return this.siraya(async () => {
      let ek: Partial<FiloCevabi> = {};
      if (istek.tur === 'islem') ek = (await this.islem(istek.islem)) ?? {};
      else if (performance.now() - this.alindi > 5000 || !this.durum) await this.yenile();
      if (istek.tur === 'ara' && this.durum) {
        const { kod, govde } = await this.sunucu.filo<FiloAramasi>('ara', { q: istek.q, yeriOlan: istek.yeriOlan });
        ek = kod === 200 && govde ? { arama: govde.filolar } : { hata: 'baglantiYok' };
      }
      return {
        baglanti: !this.sunucu.hazir() ? 'isimYok' : this.durum ? 'var' : 'yok',
        an: this.durum ? this.durum.simdi + performance.now() - this.alindi : Date.now(), durum: this.durum, ...ek,
      };
    });
  }

  kapat(): void {
    clearInterval(this.sayac);
  }
}
