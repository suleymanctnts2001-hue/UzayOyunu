/** Hile sınırı ölçümü: tek vuruş hasarı gemi gücünün en çok kaç katı oluyor? `npx tsx arac/hasarOlc.ts` */
import { adminUygula } from '../src/mantik/admin';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { yeniDurum, type Sinif } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { SETLER } from '../src/mantik/esya';
import { agac, agacAktifleri, agacPasifleri, agacUstalari, type AgacSinifi } from '../src/mantik/yetenek';

for (const sinif of ['avci', 'muhafiz', 'bombaci'] as Sinif[]) {
  for (const seviye of [1, 20, 50, 99]) {
    let enCok = 0;
    let ne = '';
    const a = agac(sinif as AgacSinifi);
    const aktifler = agacAktifleri(a);
    const oyun = new Oyun({ ...yeniDurum(0), sinif }, rastgeleKur(seviye), new YerelKaynak(rastgeleKur(2), () => 'x'));
    adminUygula(oyun, { is: 'seviye', seviye });
    if (seviye === 99) adminUygula(oyun, { is: 'agacDoldur' });
    adminUygula(oyun, { is: 'olumsuz', acik: true });
    const puan = seviye === 99 ? Object.fromEntries([...aktifler, ...agacPasifleri(a), ...agacUstalari(a)].map((id) => [id, 10])) : {};
    for (let i = 0; i < 6000; i++) {
      if (i % 600 === 0) adminUygula(oyun, { is: 'bolum', n: [0, 4, 9][(i / 600) % 3]! });
      if (i % 600 === 0) {
        const no = i / 600;
        if (seviye === 99) adminUygula(oyun, { is: 'set', set: SETLER[no % SETLER.length]! });
        oyun.durum.yetenek[sinif as AgacSinifi] = { puan: { ...puan }, yuvalar: seviye === 99 ? [aktifler[no % aktifler.length]!, aktifler[(no + 1) % aktifler.length]!] : [null, null] };
        oyun.gucuYenile();
      }
      oyun.zamaniIsle(i * 50); // Güç ve seviye rekorları tazelensin
      for (const o of oyun.ilerle(0.05)) {
        if (o.tur !== 'vurus' || o.hedef <= 0) continue;
        const oran = o.hasar / oyun.durum.istatistik.sinif[sinif]!.guc;
        if (oran > enCok) [enCok, ne] = [oran, String(o.yetenek ?? 'atış')];
      }
    }
    console.log(sinif, seviye, 'güç', oyun.durum.istatistik.sinif[sinif]!.guc, 'en çok', enCok.toFixed(2), ne);
  }
}
