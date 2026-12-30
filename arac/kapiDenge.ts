/**
 * Kara Delik dengesi: `npx tsx arac/kapiDenge.ts gemiler.json [aralık] [tekrar] [günlük giriş]`. Gemileri `KAPI=... npm run denge` yazar.
 * Her aralık günde bir, o günkü gemiyle bir hafta (günde 2 giriş, DLC ile 3) oynanır: ilk giriş geçen haftanın en iyisinden,
 * sonrakiler en iyi dalganın 10 gerisinden başlar. Kurallar sırayla döner, güç o günün üç gücünden rastgele seçilir.
 */
import { readFileSync } from 'node:fs';
import type { EkipmanEtkisi } from '../src/mantik/ekipman';
import type { Ozellikler } from '../src/mantik/formuller';
import type { HayatBonusu } from '../src/mantik/hayat';
import { dalgaDakikasi, kapiOzellikleri, type KapiGucu, type KapiKurali } from '../src/mantik/karaDelik';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import type { SavasYetenekleri } from '../src/mantik/yetenek';
import veri from '../src/veri/karaDelik.json';

export interface KapiGemisi {
  gun: number;
  seviye: number;
  n: number;
  reset: number;
  guc: Ozellikler;
  yetenek: SavasYetenekleri;
  hayat: HayatBonusu;
  ekipman: EkipmanEtkisi;
}
const GUCLER = Object.keys(veri.gucler) as KapiGucu[];
const KURALLAR = Object.keys(veri.kurallar) as KapiKurali[];

function gir(g: KapiGemisi, dalga: number, guc: KapiGucu, kural: KapiKurali, tohum: number) {
  const s = new Savas(g.n, kapiOzellikleri(g.guc, { guc, kural }), rastgeleKur(tohum), [], g.yetenek, g.reset, null, { dalga, guc, kural });
  s.hayat = g.hayat;
  s.ekipman = g.ekipman;
  while (s.sonuc === 'suruyor') s.ilerle(0.05);
  return { dalga: s.kapi!.sonGecilen, sure: s.sure, oldu: s.can <= 0 };
}

if (process.argv[1]?.endsWith('kapiDenge.ts')) {
  const gemiler = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as KapiGemisi[];
  const aralik = Number(process.argv[3] ?? 7);
  const tekrar = Number(process.argv[4] ?? 2);
  const hak = Number(process.argv[5] ?? veri.zaman.gunlukHak);
  // Etkinliği gününde oynayan bir oyuncu: başlangıç son terfiden beri en iyisinin 10 gerisidir
  const enIyi = new Map<string, number>();
  const satirlar = [];
  for (let gun = Math.min(aralik - 1, 5); gun < gemiler.length; gun += aralik) {
    const g = gemiler[gun]!;
    const sonuclar: number[] = [];
    const kurallar: Record<string, string> = {};
    let sure = 0, oldu = 0, dakika = 0, giris = 0;
    KURALLAR.forEach((kural, k) => {
      const bunun: number[] = [];
      for (let i = 0; i < tekrar; i++) {
        const anahtar = `${g.reset}/${k}/${i}`;
        let en = enIyi.get(anahtar) ?? 0;
        let buHafta = 0;
        const zar = rastgeleKur(gun * 1000 + k * 10 + i);
        for (let j = 0; j < 7 * hak; j++) {
          const r = gir(g, Math.max(1, en - veri.baslangicGeri), GUCLER[Math.floor(zar() * GUCLER.length)]!, kural, gun * 10_000 + k * 1000 + i * 100 + j);
          en = Math.max(en, r.dalga);
          buHafta = Math.max(buHafta, r.dalga);
          sure += r.sure;
          oldu += Number(r.oldu);
          dakika += dalgaDakikasi(r.dalga);
          giris++;
        }
        enIyi.set(anahtar, en);
        bunun.push(buHafta);
      }
      sonuclar.push(...bunun);
      kurallar[kural] = bunun.join(' ');
    });
    const rekor = (d: number) => veri.odul.rekor.filter((r) => r.dalga <= d).reduce((t, r) => t + r.dakika, 0);
    const hafta = KURALLAR.length * tekrar;
    satirlar.push({
      gün: gun, terfi: g.reset, seviye: g.seviye, bölüm: g.n + 1, saldırı: Math.round(g.guc.saldiri), can: Math.round(g.guc.can),
      ortalama: +(sonuclar.reduce((a, b) => a + b, 0) / hafta).toFixed(1), aralık: `${Math.min(...sonuclar)}-${Math.max(...sonuclar)}`, ...kurallar,
      'giriş sn': Math.round(sure / giris), 'ölen %': Math.round((100 * oldu) / giris), 'günde altın sa': +((dakika / hafta + sonuclar.reduce((a, b) => a + rekor(b), 0) / hafta) / 420).toFixed(1),
    });
  }
  console.table(satirlar);
}
