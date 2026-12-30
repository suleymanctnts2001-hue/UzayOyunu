const DAKIKA = 60_000;
const TAZELIK = 10 * DAKIKA;

/** Sunucunun saati, cevabın `Date` başlığından. Bilgisayarın saati kullanılmaz, arada geçen süre süreölçerle eklenir. */
export class SunucuSaati {
  private bilinen: { an: number; alindi: number } | null = null;
  private readonly sayac: NodeJS.Timeout;

  constructor(private readonly adres: string) {
    this.sayac = setInterval(() => {
      if (!this.bilinen || performance.now() - this.bilinen.alindi > TAZELIK) void this.sor();
    }, DAKIKA);
    void this.sor();
  }

  /** Sunucuya hiç ulaşılamadıysa null. */
  simdi(): number | null {
    return this.bilinen && Math.floor(this.bilinen.an + performance.now() - this.bilinen.alindi);
  }

  async sor(): Promise<void> {
    try {
      const yanit = await fetch(`${this.adres}/api/liste?ad=seviye`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      const an = Date.parse(yanit.headers.get('date') ?? '');
      void yanit.body?.cancel();
      if (Number.isFinite(an)) this.bilinen = { an, alindi: performance.now() };
    } catch {
      // Son bilinen saat sürer
    }
  }

  kapat(): void {
    clearInterval(this.sayac);
  }
}
