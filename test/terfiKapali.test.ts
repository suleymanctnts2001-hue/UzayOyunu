import { describe, expect, it } from 'vitest';
import { cevirici } from '../src/dil';
import en from '../src/dil/en.json';
import tr from '../src/dil/tr.json';
import { BOLUM_SAYISI } from '../src/mantik/bolum';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { yeniDurum } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { resetAcik, terfiVar } from '../src/mantik/reset';

describe.skipIf(terfiVar())('terfi kapalıyken', () => {
  it('oyunu bitiren kayıt terfi edemez ve hiçbir şeyi silinmez', async () => {
    const r = rastgeleKur(1);
    const durum = yeniDurum(0);
    Object.assign(durum, { yenilenBosslar: [BOLUM_SAYISI - 1], reset: 2, altin: 500 });
    const oyun = new Oyun(durum, r, new YerelKaynak(r, () => 'y'));
    expect(resetAcik(durum)).toBe(false);
    expect(oyun.goruntu().terfi).toBeNull();
    expect(await komutUygula(oyun, { tur: 'reset', onay: true })).toEqual({ tamam: false, hata: 'hata.resetKilitli' });
    expect([durum.reset, durum.altin, durum.yenilenBosslar]).toEqual([2, 500, [BOLUM_SAYISI - 1]]);
  });
  it('yazılar terfiyi vaat etmez', () => {
    for (const [dil, sozluk, soz] of [['tr', tr, /terfi/i], ['en', en, /promot/i]] as const) {
      const t = cevirici(dil);
      for (const a of ['hayat.kalici', 'ozelDepo.kilitli', 'ozelDepo.silinmez', 'kaynakNereden.altin', 'kaynakNereden.oz'] as const) expect(t(a)).not.toMatch(soz);
      expect(t('hayat.kalici')).not.toBe(sozluk['hayat.kalici']);
    }
  });
});
