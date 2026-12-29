import { expect, it } from 'vitest';
import { kayitCoz } from '../src/mantik/kayit';
import { skorlar, supheler } from '../src/mantik/siralama';
import { Bot } from '../sunucu/bot';

it('bot 1. seviyeden başlar, gerçek kurallarla ilerler, skoru şüpheli çıkmaz', async () => {
  const bot = new Bot(null, 7, 0);
  expect(bot.oyun.seviye).toBe(1);
  for (let sn = 0; sn < 5400; sn += 5) await bot.oyna(5);
  const { durum } = bot.oyun;
  expect(bot.oyun.seviye).toBeGreaterThan(3);
  expect(durum.n).toBeGreaterThan(2);
  expect(Object.keys(durum.kusanilan[durum.sinif] ?? {}).length).toBeGreaterThan(0);
  expect(supheler(durum.istatistik, 5_400_000)).toEqual([]);
  expect(skorlar(durum).length).toBeGreaterThan(10);
  expect(new Bot(kayitCoz(JSON.stringify(durum)), 8, 0).oyun.seviye).toBe(bot.oyun.seviye);
});
