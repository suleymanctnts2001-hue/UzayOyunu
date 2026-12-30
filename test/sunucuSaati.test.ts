import { afterEach, expect, it, vi } from 'vitest';
import { SunucuSaati } from '../src/pencere/sunucuSaati';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
it('saat sunucudan gelir, bilgisayarın saatine bakmaz, bağlantı kopunca sürer', async () => {
  vi.useFakeTimers({ now: 5_000 });
  const an = Date.UTC(2027, 0, 4, 6);
  let kopuk = true;
  vi.stubGlobal('fetch', async () => {
    if (kopuk) throw new Error('bağlantı yok');
    return new Response('{}', { headers: { date: new Date(an).toUTCString() } });
  });
  const s = new SunucuSaati('http://sunucu');
  await vi.advanceTimersByTimeAsync(0);
  expect(s.simdi()).toBeNull();
  kopuk = false;
  await vi.advanceTimersByTimeAsync(60_000);
  expect(s.simdi()).toBe(an);
  kopuk = true;
  vi.setSystemTime(9e12); // Bilgisayar saati ileri alındı
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(s.simdi()).toBe(an + 3_600_000);
  s.kapat();
});
