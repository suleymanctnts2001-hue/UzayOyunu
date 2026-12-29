import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SINIFLAR } from '../src/mantik/kayit';
import { adminUygula } from '../src/mantik/admin';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { agac, agacAktifleri, aktifTanimi, type Aktif } from '../src/mantik/yetenek';
import { vurusDagilimi, karaDelikKaresi, kavisliYol, sarsintiKaymasi, skillEfekti } from '../src/cizim/skillEfektleri';
import veri from '../src/veri/skillEfektleri.json';
import yetenekler from '../src/veri/yetenekler.json';

const HEPSI = SINIFLAR.flatMap((s) => agacAktifleri(agac(s)));

describe('efekt verisi', () => {
  it('her skillin efekti, her efektin dosyası var', () => {
    expect(Object.keys(veri.skiller).sort()).toEqual(Object.keys(yetenekler.aktifler).sort());
    for (const { yol } of Object.values(veri.resimler)) expect(existsSync(`gorseller/${yol}`), yol).toBe(true);
    for (const id of HEPSI) {
      const { ozel: _, sarsinti: __, karart: ___, resim, cizgi, ...parcalar } = skillEfekti(id);
      for (const ad of [resim, ...Object.values(parcalar).flat().map((p) => p.resim)]) if (ad) expect(veri.resimler).toHaveProperty(ad);
      // Süren güçlendirme yalnızca çizgidir, gemide duran tek görsel dronlardır.
      if (cizgi) expect(cizgi).toMatch(/^#[0-9a-f]{6}$/);
      for (const g of [parcalar.gemide ?? []].flat()) expect(g.resim).toMatch(/dron/);
    }
  });
});

describe('zamanlama', () => {
  it('Kara Delik 3 kare açılır, 4-6. kareler döner, 7. kare kapanır, 8. kare parlar', () => {
    expect([0, 0.2, 0.44].map((t) => karaDelikKaresi(10, null, 10 + t, false))).toEqual([0, 1, 2]);
    const donus = Array.from({ length: 60 }, (_, i) => karaDelikKaresi(10, null, 10.5 + i / 20, false));
    expect(new Set(donus)).toEqual(new Set([3, 4, 5]));
    expect([0.05, 0.3, 0.5].map((t) => karaDelikKaresi(10, 14, 14 + t, false))).toEqual([6, 7, null]);
  });
  it('EMP hasar anı efektin en parlak karesine denk gelir', () => {
    const { basla } = skillEfekti('emp_darbesi');
    expect(Math.floor((aktifTanimi('emp_darbesi').gecikme! / basla!.sure) * 8)).toBe(4);
  });
  it('sarsıntı sönerek biter, kavisli füze hedefe varır', () => {
    expect(sarsintiKaymasi(0.3, { guc: 5, sure: 0.3 })).toEqual({ x: 0, y: 0 });
    expect(Math.abs(sarsintiKaymasi(0.1, { guc: 5, sure: 0.3 }).x)).toBeLessThanOrEqual(5);
    expect(kavisliYol({ x: 0, y: 0 }, { x: 100, y: 20 }, 1, 40)).toMatchObject({ x: 100, y: expect.closeTo(20) });
  });
});

describe('skill deneme düğmesi', () => {
  const dene = (id: Aktif) => {
    const o = new Oyun(yeniDurum(0), rastgeleKur(3), new YerelKaynak(rastgeleKur(2), () => 'x'));
    adminUygula(o, { is: 'olumsuz', acik: true });
    expect(adminUygula(o, { is: 'skill', id })).toBe(true);
    let [kullanim, etkin] = [0, 0];
    for (let i = 0; i < 400; i++) {
      kullanim += o.savas.ilerle(0.05).filter((e) => e.tur === 'yetenek' && e.id === id).length;
      if (o.savas.etkinSkiller.includes(id)) etkin++;
    }
    return { kullanim, etkin: etkin * 0.05, yuva: o.savas.yetenekGoruntusu.length };
  };
  it.each(HEPSI)('%s kuşanmadan bir kez çalışır, süresi bitince silinir', (id) => {
    const { sureli, etki, gecikme = 0 } = aktifTanimi(id) as { sureli: boolean; etki: Record<string, number>; gecikme?: number };
    const { kullanim, etkin, yuva } = dene(id);
    expect([kullanim, yuva]).toEqual([1, 0]);
    if (sureli && !etki['kesinKritik']) expect(etkin).toBeGreaterThan(etki['sure']! - 0.2);
    expect(etkin).toBeLessThan((etki['sure'] ?? 0) + gecikme + 0.2);
  });
});

describe('derinlik', () => {
  it('aynı düşmanda art arda patlayanlar ayrı yerde durur, yer kalmayınca çizilmez', () => {
    for (const [hedef, adet] of [['dusman', 3], ['boss', 5]] as const) {
      const yerler = Array.from({ length: adet }, (_, i) => vurusDagilimi(i, hedef)!);
      expect(new Set(yerler.map((y) => `${y.x},${y.y}`)).size).toBe(adet);
      expect(yerler.slice(1).every((y) => y.oran < yerler[0]!.oran)).toBe(true);
      expect(vurusDagilimi(adet, hedef)).toBeNull();
    }
  });
});
