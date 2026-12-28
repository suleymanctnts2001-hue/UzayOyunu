import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ekYaz, type Skor } from '../src/mantik/siralama';

const sahte = vi.hoisted(() => ({
  setSdkPath: vi.fn(), init: vi.fn(() => true), runCallbacks: vi.fn(), shutdown: vi.fn(), isSteamRunning: () => true, getStatus: () => ({ steamId: '7' }),
  user: { isLoggedOn: vi.fn(() => true) },
  friends: { getPersonaName: () => 'Ben', getFriendPersonaName: (id: string) => `Oyuncu${id}`, getSmallFriendAvatar: () => 1 },
  utils: { getImageRGBA: () => ({ width: 1, height: 1, data: Buffer.from([1, 2, 3, 4]) }) },
  leaderboards: { findOrCreateLeaderboard: vi.fn(async () => ({ handle: 5n })), uploadScore: vi.fn(async () => ({ success: true })), downloadLeaderboardEntries: vi.fn() },
}));
vi.mock('steamworks-ffi-node', () => ({ SteamworksSDK: { getInstance: () => sahte } }));
vi.mock('electron', () => ({ nativeImage: { createFromBitmap: (b: Buffer) => ({ toDataURL: () => `data:${[...b]}` }) } }));
const { SteamBaglantisi } = await import('../src/pencere/steam');

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});
const kur = async (appId = 480) => {
  const s = new SteamBaglantisi(appId, '/sdk');
  s.basla();
  await vi.advanceTimersByTimeAsync(2500);
  return s;
};
const skor: Skor = { liste: 'hizli_boss', tablo: 'hizli_boss', puan: 48_350, ek: ekYaz({ sinif: 'avci', gemi: 'avci', seviye: 9, rutbe: 1, deger: 48_350 }) };

it('AppID 0 iken Steam hiç yüklenmez', async () => {
  const s = await kur(0);
  expect([s.hazir(), sahte.init.mock.calls.length]).toEqual([false, 0]);
});
it('Steam kapalıysa hata vermez, dakikada bir yeniden dener', async () => {
  sahte.init.mockReturnValueOnce(false);
  const s = await kur();
  expect(s.hazir()).toBe(false);
  await expect(s.listele('boss', false, false)).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(61_000);
  expect(s.hazir()).toBe(true);
  sahte.user.isLoggedOn.mockReturnValue(false); // İnternet gitti
  await vi.advanceTimersByTimeAsync(1000);
  expect(s.hazir()).toBe(false);
  sahte.user.isLoggedOn.mockReturnValue(true);
  s.kapat();
});
it('KeepBest ile, küçük iyi listeye artan sırayla yazar', async () => {
  const s = await kur();
  expect(await s.yaz(skor)).toBe(true);
  expect(sahte.leaderboards.findOrCreateLeaderboard).toHaveBeenCalledWith('hizli_boss', 1, 3);
  expect(sahte.leaderboards.uploadScore).toHaveBeenCalledWith(5n, 48_350, 1, skor.ek);
  s.kapat();
});
it('ilk 100 ve listede olmayan oyuncunun sırası', async () => {
  const s = await kur();
  sahte.leaderboards.downloadLeaderboardEntries.mockImplementation(async (_l: bigint, tur: number) =>
    tur === 0 ? [{ steamId: '1', globalRank: 1, score: 9, details: skor.ek }] : tur === 1 ? [{ steamId: '7', globalRank: 512, score: 2, details: [] }]
      : [{ steamId: '7', globalRank: 512, score: 2, details: [] }, { steamId: '3', globalRank: 40, score: 5, details: [] }]);
  const { satirlar, ben } = await s.listele('boss', false, false);
  expect(satirlar).toEqual([{ id: '1', ad: 'Oyuncu1', resim: 'data:3,2,1,4', sira: 1, puan: 9, ek: expect.objectContaining({ deger: 48_350 }) }]);
  expect(ben).toMatchObject({ id: '7', ad: 'Ben', sira: 512, ek: null });
  const a = await s.listele('boss', false, true);
  expect(a.satirlar.map((x) => [x.id, x.sira])).toEqual([['3', 1], ['7', 2]]);
  expect(a.ben!.sira).toBe(2);
  s.kapat();
});
