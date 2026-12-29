import { expect, it } from 'vitest';
import { yetkiVer } from '../src/mantik/admin';
import { komutUygula } from '../src/mantik/komut';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';

it('admin paneli yetkisiz hesapta çalışmaz, admin hesabında kalıcıdır', async () => {
  const o = new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
  const altin = () => komutUygula(o, { tur: 'admin', islem: { is: 'altin' } });
  yetkiVer(o.admin, 'yok');
  expect((await altin()).tamam).toBe(false);
  expect([o.durum.altin, o.durum.istatistik.testli]).toEqual([yeniDurum(0).altin, false]);
  yetkiVer(o.admin, 'kalici');
  expect((await altin()).tamam).toBe(true);
  expect([o.admin.kullanildi, o.durum.istatistik.testli]).toEqual([false, true]);
  await komutUygula(o, { tur: 'admin', islem: { is: 'hiz', kat: 10 } });
  yetkiVer(o.admin, 'yok');
  expect(o.admin.hiz).toBe(1);
});
