import Y from '../../../gorseller/acilis/yerlesim.json';
import maskeAdresi from '../../../gorseller/acilis/bar_ici_maske.png?inline';
import { yuzdeYaz, type Anahtar, type Cevir, type Dil } from '../../dil';
import { acilisYazisi, type AcilisAkisi, type AcilisSureleri } from '../../mantik/acilis';

const adresler = import.meta.glob<string>([
  '../../../gorseller/acilis/{arka_plan,bar_cerceve,enerji,asteroit_1,asteroit_2}.png', '../../../gorseller/logo/starbelt_logo_isikli.png',
  '../../../gorseller/gemiler/{avci,bombaci,muhafiz}_yan.png',
], { query: '?url', import: 'default', eager: true });

const [EN, BOY] = Y.tuval as [number, number];
const Z = Y.zaman_sn;
const [MX, MY] = Y.yildiz_merkezi as [number, number];
/** Kurulum bundan uzun sürerse yazı değişir, saniye. */
const UZUN_KURULUM = 20;

export const SURELER: AcilisSureleri = {
  dolum: [0.95, 3], bekleme: 0.2, enErken: Z.patlama[0]!, patlama: Z.kapanma[0]! - Z.patlama[0]!, kapanma: Z.kapanma[1]! - Z.kapanma[0]!,
};
/** "Açılış animasyonu" kapalı: yalnızca logo ve bar, kısa süre. */
export const KISA_SURELER: AcilisSureleri = { dolum: [0.1, 0.8], bekleme: 0.15, enErken: 0.9, patlama: 0, kapanma: 0.25 };

/** Avcı'nın ortası, tuval pikseli. */
const GEMI = { bas: -176, hiz: 2440, y: 292 };
const IZ = 440;
/** Örnekteki yer ve hızlar. `hiz` sola px/sn, `don` derece/sn. */
const ASTEROITLER = [
  { r: 2, x: 330, y: 768, en: 215, hiz: 145, don: -9, aci: 10, soluk: 0.16, bulanik: 5 },
  { r: 1, x: 508, y: 555, en: 36, hiz: 24, don: 26, aci: 0, soluk: 0.8, bulanik: 0 },
  { r: 2, x: 990, y: 412, en: 50, hiz: 34, don: -30, aci: 40, soluk: 0.85, bulanik: 0 },
  { r: 1, x: 170, y: 712, en: 74, hiz: 50, don: -22, aci: 100, soluk: 0.9, bulanik: 0 },
  { r: 2, x: 1424, y: 480, en: 128, hiz: 88, don: 14, aci: 70, soluk: 1, bulanik: 0 },
];
/** Aynı tozlar her açılışta aynı yerde. */
const TOZ = Array.from({ length: 70 }, (_, i) => {
  const r = (k: number) => Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1;
  return { x: r(1) * EN, y: r(2) * BOY, boy: 0.7 + r(3) * 1.5, hiz: 12 + r(4) * 70, soluk: 0.15 + r(5) * 0.45 };
});

const sinirla = (x: number) => Math.max(0, Math.min(1, x));
const yumusak = (x: number) => x * x * (3 - 2 * x);
const aralik = (t: number, [a, b]: readonly number[]) => sinirla((t - a!) / (b! - a!));
/** Sola kayan şey soldan çıkınca sağdan yeniden girer. */
const dolan = (x: number, pay: number) => ((((x + pay) % (EN + 2 * pay)) + EN + 2 * pay) % (EN + 2 * pay)) - pay;

function tuvalAc(en: number, boy: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const t = document.createElement('canvas');
  [t.width, t.height] = [Math.ceil(en), Math.ceil(boy)];
  const c = t.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  return [t, c];
}
/** Ortası parlak yuvarlak ışık, çizerken büyütülür. */
function isikKur(duraklar: readonly (readonly [number, string])[]): HTMLCanvasElement {
  const [t, c] = tuvalAc(256, 256);
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [yer, renk] of duraklar) g.addColorStop(yer, renk);
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  return t;
}
async function yukle(adres: string): Promise<HTMLImageElement> {
  const r = new Image();
  r.src = adres;
  await r.decode();
  return r;
}
const gorsel = (yol: string) => {
  const adres = adresler[`../../../gorseller/${yol}`];
  if (!adres) throw new Error(`Görsel bulunamadı: ${yol}`);
  return yukle(adres);
};

/** Açılış ekranını parçalardan çizer (`dokuman/ACILIS.md`). Bütün ölçüler 1416×796 tuvale göredir. */
export async function sahneKur({ dil, t: yaz, animasyon, sade }: { dil: Dil; t: Cevir; animasyon: boolean; sade: boolean }) {
  const [arka, logo, cerceve, maske, enerji, a1, a2, ...gemiler] = await Promise.all([
    gorsel('acilis/arka_plan.png'), gorsel('logo/starbelt_logo_isikli.png'), gorsel('acilis/bar_cerceve.png'), yukle(maskeAdresi), gorsel('acilis/enerji.png'),
    gorsel('acilis/asteroit_1.png'), gorsel('acilis/asteroit_2.png'), ...Y.gemiler.map(([ad]) => gorsel(`gemiler/${ad}.png`)),
  ]);
  const L = { x: Y.logo.x, y: Y.logo.y, en: Y.logo.genislik, boy: (Y.logo.genislik * logo.height) / logo.width };
  const beyazIsik = isikKur([[0, '#ffffff'], [0.18, '#f0fbff'], [0.42, 'rgba(120, 205, 255, .55)'], [0.7, 'rgba(60, 150, 235, .16)'], [1, 'rgba(40, 120, 220, 0)']]);
  const maviIsik = isikKur([[0, 'rgba(150, 215, 255, .9)'], [0.35, 'rgba(90, 180, 250, .4)'], [1, 'rgba(40, 120, 220, 0)']]);
  const halka = isikKur([[0, 'rgba(120, 210, 255, 0)'], [0.72, 'rgba(120, 210, 255, 0)'], [0.86, 'rgba(135, 215, 255, .95)'], [1, 'rgba(120, 210, 255, 0)']]);
  const bulanik = (() => {
    const [t, c] = tuvalAc(120, 110);
    c.filter = 'blur(5px)';
    c.drawImage(a2!, 18, 18, 84, 74);
    return t;
  })();

  // Bar içi: siyah beyaz maskenin parlaklığı saydamlığa çevrilir
  const bo = Y.bar.genislik / cerceve.width;
  const B = { x: Y.bar.x, y: Y.bar.y, en: Y.bar.genislik, boy: cerceve.height * bo };
  const [ix0, iy0, ix1, iy1] = Y.bar.ic_alan_cerceve_pikselinde.map((v) => v * bo) as [number, number, number, number];
  const icMaske = (() => {
    const [t, c] = tuvalAc(maske.width, maske.height);
    c.drawImage(maske, 0, 0);
    const d = c.getImageData(0, 0, t.width, t.height);
    for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i]!;
    c.putImageData(d, 0, 0);
    return t;
  })();
  let olcek = 0;
  let katman!: [HTMLCanvasElement, CanvasRenderingContext2D];
  let barKatmani!: [HTMLCanvasElement, CanvasRenderingContext2D];
  const boyutla = (yeni: number) => {
    if (yeni === olcek) return;
    olcek = yeni;
    katman = tuvalAc(L.en * olcek, L.boy * olcek);
    barKatmani = tuvalAc(B.en * olcek, B.boy * olcek);
  };
  /** Kendi tuvalinde çizer, sonra yerine koyar. */
  const ayri = (c: CanvasRenderingContext2D, [t, k]: typeof katman, x: number, y: number, ciz: (k: CanvasRenderingContext2D) => void) => {
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.globalCompositeOperation = 'source-over';
    k.globalAlpha = 1;
    k.clearRect(0, 0, t.width, t.height);
    k.scale(olcek, olcek);
    ciz(k);
    c.drawImage(t, x, y, t.width / olcek, t.height / olcek);
  };
  const isik = (c: CanvasRenderingContext2D, r: HTMLCanvasElement, x: number, y: number, en: number, boy = en, soluk = 1) => {
    if (soluk <= 0 || en <= 0) return;
    c.globalAlpha = Math.min(1, soluk);
    c.drawImage(r, x - en / 2, y - boy / 2, en, boy);
    c.globalAlpha = 1;
  };
  /** Dört kollu yıldız ışığı. */
  const yildizCiz = (c: CanvasRenderingContext2D, guc: number, soluk: number) => {
    c.save();
    c.globalCompositeOperation = 'lighter';
    isik(c, maviIsik, MX, MY, 190 * guc, 190 * guc, soluk * 0.6);
    isik(c, beyazIsik, MX, MY, 62 * guc, 62 * guc, soluk);
    isik(c, beyazIsik, MX, MY, 230 * guc, 9 * guc, soluk);
    isik(c, beyazIsik, MX, MY, 10 * guc, 300 * guc, soluk);
    c.restore();
  };

  const zeminCiz = (c: CanvasRenderingContext2D, t: number) => {
    const { olcek_baslangic: a, olcek_bitis: b } = Y.arka_plan;
    const son = Z.kapanma[1]!;
    // Yükleme uzarsa aynı hızla başlayıp yavaşlayarak büyümeyi sürdürür
    const kat = t < son ? a + ((b - a) * t) / son : b + 0.12 * (1 - Math.exp((-(t - son) * (b - a)) / son / 0.12));
    const en = EN * kat;
    const boy = (en * arka.height) / arka.width;
    c.drawImage(arka, (EN - en) / 2, (BOY - boy) / 2, en, boy);
    c.fillStyle = '#cfe6ff';
    for (const z of TOZ) {
      c.globalAlpha = z.soluk;
      c.fillRect(dolan(z.x - z.hiz * t, 4), z.y, z.boy * (1 + z.hiz / 45), z.boy);
    }
    for (const s of ASTEROITLER) {
      const r = s.bulanik ? bulanik : s.r === 1 ? a1! : a2!;
      c.save();
      c.globalAlpha = s.soluk;
      c.translate(dolan(s.x - s.hiz * t, s.en), s.y);
      c.rotate(((s.aci + s.don * t) * Math.PI) / 180);
      const boy = (s.en * r.height) / r.width;
      c.drawImage(r, -s.en / 2, -boy / 2, s.en, boy);
      c.restore();
    }
    c.globalAlpha = 1;
  };

  const gemiX = (t: number) => GEMI.bas + GEMI.hiz * (t - Z.gemiler[0]!);
  const gemileriCiz = (c: CanvasRenderingContext2D, t: number) => {
    if (t < Z.gemiler[0]! || gemiX(t) > EN + 1000) return;
    Y.gemiler.forEach(([, en, dx, dy], i) => {
      const [g, w, x, y] = [gemiler[i]!, Number(en), gemiX(t) + Number(dx), GEMI.y + Number(dy)];
      const kuyruk = x - w * 0.46;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (const [kalin, renk, soluk] of [[13, '40, 120, 255', 0.38], [6, '70, 170, 255', 0.8], [2.2, '225, 245, 255', 0.95]] as const) {
        const d = c.createLinearGradient(kuyruk - IZ, 0, kuyruk, 0);
        d.addColorStop(0, `rgba(${renk}, 0)`);
        d.addColorStop(1, `rgba(${renk}, ${soluk})`);
        c.fillStyle = d;
        c.fillRect(kuyruk - IZ, y - kalin / 2, IZ, kalin);
      }
      isik(c, beyazIsik, kuyruk, y, 46, 26);
      c.restore();
      const h = (w * g.height) / g.width;
      c.drawImage(g, x - w / 2, y - h / 2, w, h);
    });
  };

  /** Logonun üstünde `merkez` çevresinde açık renk bant. `duz`: bütün logo açılır. */
  const logoParlat = (c: CanvasRenderingContext2D, merkez: number, genislik: number, guc: number, duz = false) => ayri(c, katman, L.x, L.y, (k) => {
    k.drawImage(logo, 0, 0, L.en, L.boy);
    k.globalCompositeOperation = 'source-in';
    if (duz) k.fillStyle = `rgba(235, 248, 255, ${guc})`;
    else {
      const g = k.createLinearGradient(merkez - genislik, 0, merkez + genislik, genislik * 0.5);
      g.addColorStop(0, 'rgba(235, 248, 255, 0)');
      g.addColorStop(0.5, `rgba(240, 250, 255, ${guc})`);
      g.addColorStop(1, 'rgba(235, 248, 255, 0)');
      k.fillStyle = g;
    }
    k.fillRect(0, 0, L.en, L.boy);
  });
  const logoCiz = (c: CanvasRenderingContext2D, t: number) => {
    const kenar = animasyon ? gemiX(t) - 128 - L.x : Infinity; // Avcı'nın kuyruğu
    if (kenar <= 0) return;
    if (kenar > L.en + 40) c.drawImage(logo, L.x, L.y, L.en, L.boy);
    else ayri(c, katman, L.x, L.y, (k) => {
      k.drawImage(logo, 0, 0, L.en, L.boy);
      k.globalCompositeOperation = 'source-atop';
      const p = k.createLinearGradient(kenar - 70, 0, kenar, 0);
      p.addColorStop(0, 'rgba(235, 248, 255, 0)');
      p.addColorStop(1, 'rgba(235, 248, 255, .85)');
      k.fillStyle = p;
      k.fillRect(0, 0, L.en, L.boy);
      k.globalCompositeOperation = 'destination-in';
      const g = k.createLinearGradient(kenar - 34, 0, kenar, 0);
      g.addColorStop(0, '#000');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      k.fillStyle = g;
      k.fillRect(0, 0, L.en, L.boy);
    });
    if (!animasyon) return;
    const gecen = t - Z.yildiz_parlar;
    if (gecen > 0) logoParlat(c, 0, 0, 0.62 * sinirla(gecen / 0.06) * Math.exp(-Math.max(0, gecen - 0.06) * 6), true);
    const supurme = (t - 2.05) / 0.5;
    if (supurme > 0 && supurme < 1) logoParlat(c, -60 + (L.en + 120) * supurme, 75, 0.5);
  };
  /** Yıldızın gücü: önce birden parlar, sonra nabız gibi atar. */
  const yildizGucu = (t: number) => {
    const g = t - Z.yildiz_parlar;
    if (g < 0) return 0;
    return sinirla(g / 0.07) * (0.8 + 0.12 * Math.sin(g * 4.2) + 0.95 * Math.exp(-Math.max(0, g - 0.07) * 5));
  };

  const barCiz = (c: CanvasRenderingContext2D, t: number, dolum: number, gorunen: number, yazi: Anahtar, gecen: number | null) => {
    const giris = animasyon ? yumusak(aralik(t, Z.bar_gelir)) : 1;
    const soluk = giris * gorunen;
    if (soluk <= 0) return;
    const y = B.y + (1 - giris) * 26;
    c.save();
    c.globalAlpha = soluk;
    const uc = ix0 + (ix1 - ix0) * dolum;
    ayri(c, barKatmani, B.x, y, (k) => {
      k.fillStyle = '#03071a';
      k.fillRect(0, 0, B.en, B.boy);
      if (dolum > 0) {
        k.save();
        k.beginPath();
        k.rect(0, 0, uc, B.boy);
        k.clip();
        const boy = iy1 - iy0;
        const en = (boy * enerji.width) / enerji.height;
        for (let x = ((t * Y.bar.enerji_kayma_px_sn) % en) - en; x < B.en; x += en) k.drawImage(enerji, x, iy0, en + 0.5, boy);
        k.restore();
        k.globalCompositeOperation = 'lighter';
        const orta = (iy0 + iy1) / 2;
        isik(k, maviIsik, uc, orta, 64, 60, 0.85);
        isik(k, beyazIsik, uc, orta, 14, 44);
        isik(k, beyazIsik, uc, orta, 76, 5, 0.9);
      }
      k.globalCompositeOperation = 'destination-in';
      k.drawImage(icMaske, 0, 0, B.en, B.boy);
    });
    c.globalAlpha = soluk;
    c.drawImage(cerceve, B.x, y, B.en, B.boy);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = "700 22px 'Segoe UI', system-ui, sans-serif";
    c.lineJoin = 'round';
    c.lineWidth = 5;
    c.strokeStyle = '#04122ad0';
    c.fillStyle = '#fff';
    // Kurulum ne kadar ilerlediğini bildirmez: yüzde yerine geçen süre yazar
    const oran = gecen !== null ? `${Math.floor(gecen / 60)}:${String(Math.floor(gecen % 60)).padStart(2, '0')}` : yuzdeYaz(Math.floor(dolum * 100 + 1e-6) / 100, dil);
    const ortaY = y + (iy0 + iy1) / 2 + 1;
    c.strokeText(oran, B.x + B.en / 2, ortaY);
    c.fillText(oran, B.x + B.en / 2, ortaY);
    c.font = "500 21px 'Segoe UI', system-ui, sans-serif";
    c.fillStyle = '#aebfe0';
    c.fillText(yaz(yazi), EN / 2, Y.yazi_merkez_y + (y - B.y));
    c.restore();
  };

  const patlamaCiz = (c: CanvasRenderingContext2D, g: number) => {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const r = Math.max(0, g - 0.05) * 2450;
    isik(c, halka, MX, MY, r * 2.3, r * 2.3, 0.85 * sinirla(1.15 - r / 1150));
    const buyu = yumusak(sinirla(g / 0.6));
    isik(c, maviIsik, MX, MY, 260 + 1500 * buyu, 260 + 1500 * buyu, 0.25 + 0.75 * sinirla(g / 0.12));
    isik(c, beyazIsik, MX, MY, 130 + 1080 * buyu, 130 + 1080 * buyu, sinirla(g / 0.1));
    isik(c, beyazIsik, MX, MY, 300 + 3400 * buyu, 16 + 90 * buyu, sinirla(g / 0.1));
    isik(c, beyazIsik, MX, MY, 16 + 80 * buyu, 380 + 1500 * buyu, sinirla(g / 0.1));
    c.restore();
    c.fillStyle = `rgba(200, 228, 245, ${0.62 * yumusak(sinirla((g - 0.25) / 0.35))})`;
    c.fillRect(0, 0, EN, BOY);
  };

  let kurulumAni: number | null = null;
  return (c: CanvasRenderingContext2D, t: number, akis: AcilisAkisi, indirme: number | null = null, kurulum = false): void => {
    boyutla(c.canvas.width / EN);
    c.setTransform(olcek, 0, 0, olcek, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.fillStyle = '#02050f';
    c.fillRect(0, 0, EN, BOY);
    if (animasyon) zeminCiz(c, t);
    const patlama = animasyon && akis.patlamaAni !== null ? t - akis.patlamaAni : -1;
    logoCiz(c, t);
    if (animasyon) {
      const guc = yildizGucu(t);
      if (guc > 0) yildizCiz(c, 0.75 + guc * 0.55, sinirla(guc));
      gemileriCiz(c, t);
    }
    const patlar = patlama >= 0 && !sade;
    const dolum = indirme ?? akis.dolum;
    if (kurulum) kurulumAni ??= t;
    const gecen = kurulumAni === null ? null : t - kurulumAni;
    const kurulumYazisi = gecen !== null && gecen > UZUN_KURULUM ? 'acilis.kurulumSuruyor' : 'acilis.kuruluyor';
    barCiz(c, t, dolum, patlar ? 1 - sinirla((patlama - 0.18) / 0.12) : 1, indirme === null ? acilisYazisi(dolum) : indirme < 1 && !kurulum ? 'acilis.guncelleme' : kurulumYazisi, gecen);
    if (patlar) patlamaCiz(c, patlama);
    // Patlama istenmiyorsa bütün o süre yumuşakça kararır
    const yumusakKararma = patlama >= 0 && sade ? yumusak(sinirla(patlama / SURELER.patlama)) : 0;
    const siyah = Math.max(1 - aralik(t, animasyon ? Z.acilma : [0, 0.12]), akis.kararma(t), yumusakKararma);
    if (siyah > 0) {
      c.fillStyle = `rgba(0, 0, 0, ${siyah})`;
      c.fillRect(0, 0, EN, BOY);
    }
  };
}
