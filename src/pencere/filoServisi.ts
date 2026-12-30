import { filoSandiginiAl } from '../mantik/dunyaEtkinligi';
import { FILO, filoAltinBonusu, filoBedeli, filoBildirimi, type FiloAramasi, type FiloCevabi, type FiloDurumu, type FiloIslemi, type FiloIstegi } from '../mantik/filo';
import type { Oyun } from '../mantik/oyun';
import type { DenemeSunucusu } from './denemeSunucusu';
import { oku, saglamYaz } from './kucukKayit';

const YENILEME = 60_000;
/** Son bilinen altın bonusu, sunucuya ulaşılamazsa bir süre daha geçer. */
interface Bonus {
  oran: number;
  /** Bilgisayar saatiyle son görüldüğü an. */
  an: number;
}
const EN_COK = Math.max(...Object.values(FILO.seviye.altin));
const bonusCoz = (ham: unknown): Bonus => {
  const { oran, an } = (ham ?? {}) as Partial<Bonus>;
  return typeof oran === 'number' && oran >= 0 && oran <= EN_COK && typeof an === 'number' ? { oran, an } : { oran: 0, an: 0 };
};
type Ret = { hata: string; bitis?: number };

/** Filonun oyundaki ucu: her şeyi sunucudan alır, yalnızca altın bedelini oyuncunun kaydından düşer. */
export class FiloServisi {
  private durum: FiloDurumu | null = null;
  /** `durum` geldiğindeki süreölçer. Bilgisayar saati kullanılmaz. */
  private alindi = -Infinity;
  /** İstekler sırayla gider: eski bir cevap yenisinin üstüne yazmasın. */
  private sira: Promise<unknown> = Promise.resolve();
  private readonly sayac: NodeJS.Timeout;

  private bonus: Bonus;

  constructor(private readonly oyun: Pick<Oyun, 'durum' | 'filoBilgisi' | 'depo'>, private readonly sunucu: Pick<DenemeSunucusu, 'hazir' | 'filo'>, private readonly kaydet: () => boolean, private readonly yol: string) {
    this.bonus = oku(yol, bonusCoz);
    this.bonusuIsle();
    this.sayac = setInterval(() => void this.siraya(() => this.yenile()), YENILEME);
    void this.siraya(() => this.yenile());
  }

  private siraya<T>(is: () => Promise<T>): Promise<T> {
    const sonuc = this.sira.then(is);
    this.sira = sonuc.catch(() => {});
    return sonuc;
  }
  private bonusuIsle(): void {
    const gecen = Date.now() - this.bonus.an;
    this.oyun.filoBilgisi.altin = gecen >= 0 && gecen < FILO.seviye.bonusSaat * 3_600_000 ? this.bonus.oran : 0;
  }
  /** Görevlere sayılan toplamlar. Test düğmesi kullanılmış kayıttan gitmez. */
  private sayilar(): object {
    const { tum, testli } = this.oyun.durum.istatistik;
    return testli ? {} : { sayac: { dusman: tum.dusman, boss: tum.boss, bolum: tum.gecilen, sandik: tum.sandik, birlestirme: tum.birlestirme } };
  }
  private sor<T>(yol: 'durum' | 'islem' | 'ara', icerik: object = {}): Promise<{ kod: number; govde: T | null }> {
    return this.sunucu.filo<T>(yol, { ...icerik, ...this.sayilar() }) as Promise<{ kod: number; govde: T | null }>;
  }
  private al(durum: FiloDurumu | null): void {
    this.durum = durum;
    if (durum) {
      this.bonus = { oran: durum.filo ? filoAltinBonusu(durum.filo.seviye) : 0, an: Date.now() };
      saglamYaz(this.yol, this.bonus);
      const alinan = durum.oduller.filter((h) => this.oyun.durum.etkinlik.filoAlinan.includes(h));
      durum.oduller = durum.oduller.filter((h) => !alinan.includes(h));
      if (alinan.length > 0 && this.kaydet()) for (const hafta of alinan) void this.sunucu.filo('islem', { is: 'odul', hafta }); // Kayda geçmiş ama bildirilememiş
    }
    this.bonusuIsle();
    this.alindi = performance.now();
    this.oyun.filoBilgisi.bildirim = filoBildirimi(durum);
  }
  private async yenile(): Promise<void> {
    if (!this.sunucu.hazir()) return this.al(null);
    const { kod, govde } = await this.sor<FiloDurumu>('durum');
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
    const { kod, govde } = await this.sor<FiloDurumu & Ret>('islem', islem);
    if (kod === 200 && govde) this.al(govde);
    else await this.yenile(); // Cevap yolda kaybolmuş ya da ekrandaki bilgi eskimiş olabilir
    const oldu = kod === 200 || (kod === 0 && this.olmus(islem));
    if (!oldu) durum.altin += bedel;
    else if (bedel > 0) this.kaydet();
    if (oldu) return null;
    if (kod === 0) return { hata: 'baglantiYok' };
    return govde?.hata ? { hata: govde.hata, ...(govde.bitis && { bitis: govde.bitis }) } : { hata: 'olmadi' };
  }

  /** Önce kayda yazılır, sonra sunucuya söylenir: arada oyun kapanırsa sandık ne kaybolur ne de iki kez verilir. */
  private odulAl(): Ret | null {
    const { durum, depo } = this.oyun;
    if (depo.islem) return { hata: 'mesgul' };
    const hafta = this.durum?.oduller[0];
    if (hafta === undefined) return { hata: 'odulYok' };
    if (filoSandiginiAl(durum, hafta, depo.sinir('normal')) === 'yerYok') return { hata: 'sandikYeriYok' };
    this.durum!.oduller = this.durum!.oduller.slice(1);
    this.oyun.filoBilgisi.bildirim = filoBildirimi(this.durum);
    if (this.kaydet()) void this.sunucu.filo('islem', { is: 'odul', hafta });
    return null;
  }

  getir(istek: FiloIstegi): Promise<FiloCevabi> {
    return this.siraya(async () => {
      let ek: Partial<FiloCevabi> = {};
      if (istek.tur === 'islem') ek = (await this.islem(istek.islem)) ?? {};
      else if (istek.tur === 'odul') ek = this.odulAl() ?? {};
      else if (performance.now() - this.alindi > 5000 || !this.durum) await this.yenile();
      if (istek.tur === 'ara' && this.durum) {
        const { kod, govde } = await this.sor<FiloAramasi>('ara', { q: istek.q, yeriOlan: istek.yeriOlan });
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
