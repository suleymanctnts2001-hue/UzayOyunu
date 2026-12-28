import { cevirici, dilSec } from '../dil';
import { ADMIN_ACIK } from '../mantik/admin';
import { VARSAYILAN_AYARLAR } from '../mantik/ayarlar';
import { SEKMELER, type SeritKoprusu } from '../pencere/kanallar';
import { el, resim } from './envanter/el';
import { SEKME_IKONU } from './sekmeler';
import sektorler from '../veri/sektorler.json';
import ayar from '../veri/serit.json';
import { Filo } from './filo';
import { gorselYukle } from './gorseller';
import { kayanHarita, sabitHarita } from './harita';
import { SavasCizimi } from './savasCizimi';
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

const sorgu = new URLSearchParams(location.search);
const dil = dilSec(sorgu.get('dil') ?? 'en');
const kareHizi = Number(sorgu.get('kare')) || VARSAYILAN_AYARLAR.kareHizi;
const t = cevirici(dil);

/** Savaş alanının altındaki çubuk, ana pencerenin bölümlerini açar. */
function menuKur(): void {
  const dugmeler = SEKMELER.filter((s) => s !== 'admin' || ADMIN_ACIK).map((s) => {
    const dugme = el('button', { onclick: () => window.serit.tikla(s) }, resim(SEKME_IKONU[s]), t(`sekme.${s}`));
    return [s, dugme] as const;
  });
  document.querySelector('#menu')!.append(...dugmeler.map(([, d]) => d));
  window.serit.acikSekmeGelince((acik) => dugmeler.forEach(([s, d]) => d.classList.toggle('acik', s === acik)));
}

async function sahneKur(olcek: number) {
  const sektor = sektorler[0]!;
  const boy = ayar.yukseklik * olcek;
  const [harita, bossHaritasi, filo] = await Promise.all([
    gorselYukle(sektor.harita).then((r) => kayanHarita(r, sektor.bant, boy, ayar.haritaHizi * olcek)),
    gorselYukle(sektor.bossHaritasi).then((r) => sabitHarita(r, sektor.bossBandi, boy)),
    Filo.yukle(olcek),
  ]);
  return { harita, bossHaritasi, savas: await SavasCizimi.yukle(filo, olcek, t, dil) };
}

async function basla(): Promise<void> {
  const tuval = document.querySelector<HTMLCanvasElement>('#tuval')!;
  const c = tuval.getContext('2d')!;
  menuKur();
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
  window.serit.kareGelince((kare) => sahne?.savas.al(kare, performance.now() / 1000));

  let onceki = performance.now() / 1000;
  let oncekiOda = false;
  let odaDegisimi = -1;
  const ciz = () => {
    if (document.hidden || !sahne) return;
    const saniye = performance.now() / 1000;
    const dt = Math.min(saniye - onceki, 0.1);
    onceki = saniye;
    c.clearRect(0, 0, tuval.width, tuval.height);
    c.save();
    c.clip(dis);
    const oda = sahne.savas.bossOdasi;
    if (oda !== oncekiOda) {
      oncekiOda = oda;
      odaDegisimi = saniye;
    }
    (oda ? sahne.bossHaritasi : sahne.harita).ciz(c, saniye);
    const karartma = 1 - (saniye - odaDegisimi) / 0.6; // Harita değişimi sert görünmesin
    if (karartma > 0) {
      c.fillStyle = `rgba(3, 8, 20, ${karartma})`;
      c.fillRect(0, 0, tuval.width, tuval.height);
    }
    sahne.savas.ciz(c, saniye, dt);
    c.restore();
    c.lineWidth = 5 * olcek;
    c.strokeStyle = '#2aa8ff30';
    c.stroke(cizgi);
    c.lineWidth = 1.5 * olcek;
    c.strokeStyle = '#4cc3ffc0';
    c.stroke(cizgi);
  };
  ciz();
  setInterval(ciz, 1000 / kareHizi);
}

void basla();
