import { describe, expect, it, vi } from 'vitest';
import type { Esya } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { ayarCoz } from '../src/mantik/ayarlar';
import { BOLUM_SAYISI } from '../src/mantik/bolum';
import { seviyeEsigi } from '../src/mantik/ekonomi';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { birlestirmeSayisi } from '../src/mantik/uretim';
import veri from '../src/veri/esyalar.json';

// Terfi oyunda kapalı, kuralları açıldığı güne kadar burada denenir.
vi.mock('../src/veri/ekonomi.json', async (asil) => { const e = await asil<{ default: object }>(); return { ...e, terfiAcik: true, default: { ...e.default, terfiAcik: true } }; });

const esyalar = (adet: number, ek: Partial<Esya> = {}): Esya[] => Array.from({ length: adet }, (_, i) => ({
  id: `${ek.nadirlik}-${ek.seviye}-${i}`, yuva: 'zirh', model: veri.parcalar.zirh.model, seviye: 1, nadirlik: 1, set: null, satilabilir: false, ...ek,
}));
const kur = (hazirla: (d: ReturnType<typeof yeniDurum>) => void = () => {}) => {
  const d = yeniDurum(0);
  hazirla(d);
  let no = 0;
  return new Oyun(d, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => `y${no++}`));
};

describe('Menü bildirimleri', () => {
  it('yapılabilir birleştirmeyi sayar; zincirli, seçimi bekleyen ve en üst nadirlik sayılmaz', () => {
    expect(birlestirmeSayisi(esyalar(8))).toBe(0);
    expect(birlestirmeSayisi([...esyalar(19), ...esyalar(9, { nadirlik: 3 })])).toBe(3);
    expect(birlestirmeSayisi(esyalar(9).map((e, i) => (i ? e : { ...e, zincir: { no: '1' } })))).toBe(0);
    expect(birlestirmeSayisi(esyalar(9, { nadirlik: 6 }))).toBe(0);
  });
  it('harcanacak puan ve alınabilen düğüm görünür, alınca düşer', () => {
    const oyun = kur((d) => {
      d.tecrube.avci = seviyeEsigi(5);
      Object.assign(d, { yasamOzu: 1000, altin: 1e7 });
    });
    expect(oyun.goruntu().bildirimler).toMatchObject({ yetenek: 5, hayat: 1 });
    oyun.dugumAl('kok');
    oyun.durum.sayac.oynanan += 1;
    expect(oyun.goruntu().bildirimler.hayat).toBe(12); // 6 dalın ilk ikişer düğümü
  });
  it('açılan sandığın eşyası yeni sayılır, kayıtta saklanır ve eski kayıtta 0 olur', async () => {
    const oyun = kur((d) => d.sandiklar.normal.push(1));
    await oyun.depo.sandikAc('normal');
    expect(oyun.goruntu().bildirimler.envanter).toBe(1);
    const { yeniEsya, ...eski } = oyun.durum;
    expect(yeniEsya).toBe(1);
    expect(kayitCoz(JSON.stringify(oyun.durum)).yeniEsya).toBe(1);
    expect(kayitCoz(JSON.stringify(eski)).yeniEsya).toBe(0);
  });
  it('ayar eski dosyada açık gelir, kapatılabilir', () => {
    expect(ayarCoz({}).menuBildirimleri).toBe(true);
    expect(ayarCoz({ menuBildirimleri: false }).menuBildirimleri).toBe(false);
  });
});

describe('Şerit ve alt çubuk', () => {
  it('terfi yalnızca hazırken bir sonraki rütbeyi verir', () => {
    expect(kur().goruntu().terfi).toBeNull();
    expect(kur((d) => { d.yenilenBosslar.push(BOLUM_SAYISI - 1); d.reset = 2; }).goruntu().terfi).toBe(3);
  });
  it('dolu sandık stoğu belli olur', () => {
    const { sandikDolu } = kur((d) => d.sandiklar.normal.push(...Array.from({ length: veri.sandiklar.normal.sinir }, () => 1))).goruntu();
    expect(sandikDolu).toEqual({ normal: true, boss: false });
  });
  it('sıradaki otomatik açmaya kalan süre sıfırın altına inmez', () => {
    const { depo, durum } = kur();
    Object.assign(durum.sayac, { oynanan: 140, sonOtomatik: 0 });
    expect(depo.otomatikKalan).toBe(depo.otomatikAralik - 140);
    durum.sayac.oynanan = 1e6;
    expect(depo.otomatikKalan).toBe(0);
  });
});
