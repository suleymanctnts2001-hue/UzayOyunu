import type { SeritKoprusu } from '../pencere/kanallar';
import destekler from '../veri/destekler.json';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import siniflar from '../veri/siniflar.json';
import { Gemi } from './gemi';
import { gorselYukle } from './gorseller';
import { Harita } from './harita';
import { surukleyiciKur } from './surukleme';

declare global {
  interface Window {
    serit: SeritKoprusu;
  }
}

/** Şeridin köşeleri kesik dış hattı. */
function cerceveYolu(w: number, h: number, kose: number, ic: number): Path2D {
  const yol = new Path2D();
  yol.moveTo(kose, ic);
  yol.lineTo(w - ic, ic);
  yol.lineTo(w - ic, h - kose);
  yol.lineTo(w - kose, h - ic);
  yol.lineTo(ic, h - ic);
  yol.lineTo(ic, kose);
  yol.closePath();
  return yol;
}

async function sahneKur(olcek: number) {
  const sektor = sektorler[0]!;
  const { oyuncu, destekler: yerler } = ayar.yerlesim;
  const [harita, ...gemiler] = await Promise.all([
    gorselYukle(sektor.harita).then((r) => new Harita(r, sektor.bant, ayar.yukseklik * olcek)),
    Gemi.yukle(destekler.sifaci, yerler[0]!, olcek, 0),
    Gemi.yukle(destekler.tank, yerler[1]!, olcek, 2.4),
    Gemi.yukle(siniflar.avci, oyuncu, olcek, 4.1),
  ]);
  return { harita, gemiler };
}

async function basla(): Promise<void> {
  const tuval = document.querySelector<HTMLCanvasElement>('#tuval')!;
  const c = tuval.getContext('2d')!;
  surukleyiciKur(tuval, window.serit);

  let olcek = 0;
  let sahne: Awaited<ReturnType<typeof sahneKur>> | null = null;
  let dis = new Path2D();
  let cizgi = new Path2D();

  // Ekran ölçeği (%100, %150...) değişirse görseller yeni piksel boyutuna göre yeniden hazırlanır.
  const boyutla = async () => {
    const yeni = window.devicePixelRatio;
    if (yeni === olcek) return;
    olcek = yeni;
    const yeniSahne = await sahneKur(yeni);
    if (yeni !== olcek) return;
    tuval.width = Math.round(ayar.genislik * yeni);
    tuval.height = Math.round(ayar.yukseklik * yeni);
    dis = cerceveYolu(tuval.width, tuval.height, ayar.kesikKose * yeni, 0);
    cizgi = cerceveYolu(tuval.width, tuval.height, ayar.kesikKose * yeni, yeni);
    sahne = yeniSahne;
  };
  window.addEventListener('resize', () => void boyutla());
  await boyutla();

  const ciz = () => {
    if (document.hidden || !sahne) return;
    const saniye = performance.now() / 1000;
    c.clearRect(0, 0, tuval.width, tuval.height);
    c.save();
    c.clip(dis);
    sahne.harita.ciz(c, saniye, ayar.haritaHizi * olcek);
    for (const gemi of sahne.gemiler) gemi.ciz(c, saniye);
    c.restore();
    c.lineWidth = 5 * olcek;
    c.strokeStyle = '#2aa8ff30';
    c.stroke(cizgi);
    c.lineWidth = 1.5 * olcek;
    c.strokeStyle = '#4cc3ffc0';
    c.stroke(cizgi);
  };
  ciz();
  setInterval(ciz, 1000 / ayar.kareHizi);
}

void basla();
