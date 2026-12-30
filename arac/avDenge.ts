/**
 * Korsan Avı dengesi: `npx tsx arac/avDenge.ts gemiler1.json gemiler2.json …`. Gemileri `AVGEMI=... npm run denge` yazar.
 * 1) Her seviyede ortalama oyuncunun saniyelik hasarı ölçülür (`korsan.json` içindeki `hasar`).
 * 2) Gerçek av oynanır, patlama oranları hedefle karşılaştırılır. GUC=0.85 zayıf, GUC=1.15 güçlü oyuncudur.
 */
import { readFileSync } from 'node:fs';
import type { Destek, DestekSeviyeleri } from '../src/mantik/destek';
import type { EkipmanEtkisi } from '../src/mantik/ekipman';
import type { Ozellikler } from '../src/mantik/formuller';
import type { HayatBonusu } from '../src/mantik/hayat';
import { KORSAN_GEMILERI, type KorsanGemisi } from '../src/mantik/korsan';
import type { Sinif } from '../src/mantik/kayit';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import type { SavasYetenekleri } from '../src/mantik/yetenek';
import veri from '../src/veri/korsan.json';

export interface AvGemisi {
  sinif: Sinif;
  seviye: number;
  n: number;
  reset: number;
  guc: Ozellikler;
  yetenek: SavasYetenekleri;
  hayat: HayatBonusu;
  ekipman: EkipmanEtkisi;
  destekler: readonly Destek[];
  destekSeviye: DestekSeviyeleri;
}
const ADIM = 0.05;
const HEDEF: Record<KorsanGemisi, [number, number, number]> = { mekik: [0.46, 0.65, 0.84], avci: [0.3, 0.45, 0.6], yuk: [0.15, 0.28, 0.42], amiral: [0.03, 0.12, 0.24] };

function avKur(g: AvGemisi, guc: number, tohum: number): Savas {
  const s = new Savas(g.n, { ...g.guc, saldiri: g.guc.saldiri * guc }, rastgeleKur(tohum), g.destekler, g.yetenek, g.reset, null, null, () => g);
  Object.assign(s, { destekSeviyeleri: g.destekSeviye, hayat: g.hayat, ekipman: g.ekipman });
  for (let t = 0; t < 45; t += ADIM) s.ilerle(ADIM); // Beklerken yetenekler dolar
  return s;
}
/** Geminin kaçış süresince verilen toplam hasar. Can hedefin birkaç katıdır, gemi ölmez. */
export function hasarOlc(g: AvGemisi, gemi: KorsanGemisi, guc: number, tohum: number): number {
  const s = avKur(g, guc, tohum);
  s.av!.hemen(gemi);
  while (s.av!.asama !== 'savas') s.ilerle(ADIM);
  const d = s.dusmanlar.find((x) => x.korsan)!;
  d.can = d.enCokCan = 1e12;
  while (s.av!.asama === 'savas') {
    s.ilerle(ADIM);
    if (s.av!.asama === 'savas') sonCan = d.can;
  }
  return 1e12 - sonCan;
}
let sonCan = 0;
/** Gerçek av: gemi patladı mı. */
function vur(g: AvGemisi, gemi: KorsanGemisi, guc: number, tohum: number): boolean {
  const s = avKur(g, guc, tohum);
  s.av!.hemen(gemi);
  for (;;) for (const o of s.ilerle(ADIM)) if (o.tur === 'korsanPatladi' || o.tur === 'korsanKacti') return o.tur === 'korsanPatladi';
}

if (process.argv[1]?.endsWith('avDenge.ts')) {
  const gemiler = process.argv.slice(2).flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as AvGemisi[]);
  const seviyeler = [...new Set(gemiler.map((g) => g.seviye))].sort((a, b) => a - b);
  const ort = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
  if (process.env.OLC !== '0') {
    console.table(seviyeler.map((seviye) => {
      const bu = gemiler.filter((g) => g.seviye === seviye);
      const olc = (gemi: KorsanGemisi) => ort(bu.map((g) => ort([1, 2, 3, 4, 5, 6].map((t) => hasarOlc(g, gemi, 1, t))) / veri.gemiler[gemi].kacis));
      const tek = bu.map((g) => `${g.sinif[0]}${ort([1, 2, 3, 4].map((t) => hasarOlc(g, 'avci', 1, t) / 13)).toFixed(0)}`).join(' ');
      return { seviye, gemi: bu.length, ...Object.fromEntries(KORSAN_GEMILERI.map((k) => [k, +olc(k).toFixed(1)])), tek };
    }));
  }
  if (process.env.VUR !== '0') {
    const TEKRAR = Number(process.env.TEKRAR ?? 40);
    const satirlar = [];
    for (const [i, guc] of [0.85, 1, 1.15].entries()) for (const seviye of [...seviyeler, 0]) {
      const bu = seviye ? gemiler.filter((g) => g.seviye === seviye) : [];
      if (!seviye) { satirlar.push({ guc, seviye: 'HEDEF', ...Object.fromEntries(KORSAN_GEMILERI.map((k) => [k, HEDEF[k][i]])) }); continue; }
      const oran = Object.fromEntries(KORSAN_GEMILERI.map((k) => [k, ort(bu.flatMap((g, j) => Array.from({ length: Math.ceil((TEKRAR * 6) / bu.length) }, (_, t) => Number(vur(g, k, guc, j * 1000 + t)))))])) as Record<KorsanGemisi, number>;
      // Geliş aralığı ortalama 6,33 dakika, sahne ve savaş yaklaşık 20 saniye
      const { enAz, enCok, enOlasi } = veri.gelis;
      const saatte = (60 / ((enAz + enCok + enOlasi) / 3 + 0.33)) * KORSAN_GEMILERI.reduce((t, k) => t + veri.gemiler[k].sans * veri.gemiler[k].para * oran[k], 0);
      satirlar.push({ guc, seviye, ...Object.fromEntries(KORSAN_GEMILERI.map((k) => [k, +oran[k].toFixed(2)])), 'para/saat': +saatte.toFixed(0) });
    }
    console.table(satirlar);
  }
}
