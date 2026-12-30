import { describe, expect, it } from 'vitest';
import { MermiYolu, temasNoktasi } from '../src/cizim/mermiYolu';

const m = { id: 1, hedef: 5 };
const [bas, son] = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
const x = (y: ReturnType<MermiYolu['yurut']>) => y!.bas.x + (y!.son.x - y!.bas.x) * y!.yol;

describe('yoldaki mermi', () => {
  it('savaş bitince gemi uçsa da geri gelmez, hedefine varıp kaybolur', () => {
    const yol = new MermiYolu();
    const yerler = [x(yol.yurut(m, bas, son, 0.3, 0))];
    for (let i = 1; i < 60; i++) {
      const y = yol.yurut(m, { x: i * 20, y: 0 }, { x: 100 + i * 20, y: 0 }, null, 0.05);
      if (!y) break;
      yerler.push(x(y));
    }
    expect(yerler).toEqual([...yerler].sort((a, b) => a - b));
    expect(yerler.at(-1)).toBeGreaterThan(90);
    expect(yerler.length).toBeLessThan(20);
  });
  it('tahmin geriye sarsa da mermi geri gitmez', () => {
    const yol = new MermiYolu();
    expect([0.2, 0.4, 0.35, 0.5].map((t) => x(yol.yurut(m, bas, son, t, 0)))).toEqual([20, 40, 40, 50]);
  });
  it('hedefi ölünce olduğu yerden yenisine döner', () => {
    const yol = new MermiYolu();
    yol.yurut(m, bas, son, 0.5, 0);
    const y = yol.yurut({ id: 1, hedef: 6 }, bas, { x: 200, y: 80 }, 0.5, 0)!;
    expect(x(y)).toBe(50);
    expect(yol.yurut({ id: 1, hedef: 6 }, bas, { x: 200, y: 80 }, 1, 0)!.yol).toBe(1);
  });
  it('savaş bittikten sonra yeni mermi doğmaz, yoldan çıkan unutulur', () => {
    const yol = new MermiYolu();
    expect(yol.yurut(m, bas, son, null, 0.1)).toBeNull();
    yol.yurut(m, bas, son, 0.5, 0);
    yol.ayikla([]);
    expect(yol.yurut(m, bas, son, null, 0.1)).toBeNull();
  });
  it('gövdenin atıcıya bakan yüzünde durur', () => {
    const t = temasNoktasi({ x: 0, y: 0 }, { x: 100, y: 0 }, 50, 40);
    expect(t).toEqual({ x: 82, y: 0 });
  });
});
