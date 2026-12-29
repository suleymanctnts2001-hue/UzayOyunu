import type { SandikTuru } from './esya';

/**
 * Sandık açılışının hareketi (`dokuman/SANDIK.md`). Kare sayılmaz: her değer geçen saniyeden hesaplanır,
 * yavaş ekranda da aynı sürede biter. Ölçüler 1180×664'lük sahnenin pikselidir.
 */
export const SAHNE = { genislik: 1180, yukseklik: 664 };
/** Kapağın ayrıldığı an. */
export const ACILMA: Record<SandikTuru, number> = { normal: 0.85, boss: 1.45 };
const YAZI = 0.7;
const MATERYAL = 0.9;
const MATERYAL_ARALIGI = 0.14;
const NADIR = 2;
const EFSANEVI = 4;
const DARBELER = [[0.45, 5], [0.8, 8], [1.1, 11]] as const;
const KAPAK = { normal: { yol: 268, sure: 0.54 }, boss: { yol: 238, sure: 0.33 } };
/** Nadirliğe göre ışık ve kıvılcım gücü. */
const GUC = [0.5, 0.5, 0.85, 1, 1.12, 1.2, 1.28];
/** Efsanevi ve üstünde eşya yükselirken 0,3 saniye ağır çekim. */
const AGIR = { bas: 0.2, sure: 0.3, hiz: 0.35 };

/** Tuvalin çözünürlük payları. Yazılar tuvalde olmadığı için hep keskin kalır. */
const KALITELER = [1, 0.7, 0.5];
const GEC_KARE = 25; // ms, 60 karelik ekranda bir kare kaçmış demektir
/** Açılışta onda birden çok kare geciktiyse sonraki açılış daha küçük tuvalde oynar. */
export function sonrakiKalite(kalite: number, araliklar: number[]): number {
  const gecen = araliklar.filter((x) => x > GEC_KARE).length;
  if (araliklar.length < 30 || gecen <= araliklar.length * 0.1) return kalite;
  return KALITELER.find((k) => k < kalite) ?? kalite;
}

export interface AcilisSecenegi {
  tur: SandikTuru;
  nadirlik: number;
  sarsinti: boolean;
  efektAzalt: boolean;
}
export interface Halka { r: number; alfa: number; kirmizi: boolean }
export interface Simsek { x: number; y: number; aci: number; ters: boolean; boy: number; alfa: number }
export interface Kare {
  karartma: number;
  belirme: number;
  sandik: { x: number; y: number; aci: number; basik: number };
  kapak: { y: number; olcek: number; aci: number };
  /** Sandığın kendi ışıkları (kristal, gözler, çatlaklar). */
  parilti: number;
  sizinti: number;
  flas: number;
  isinlar: number;
  sutun: number;
  halkalar: Halka[];
  kivilcim: { boy: number; alfa: number } | null;
  simsekler: Simsek[];
  esya: { y: number; olcek: number; beyaz: number; alfa: number } | null;
  toz: number;
  ekran: { x: number; y: number };
}

const sinir = (x: number) => Math.max(0, Math.min(1, x));
const yumusak = (x: number) => 1 - (1 - sinir(x)) ** 3;
/** Hedefi az geçip geri oturur. */
const yayli = (x: number) => 1 + 1.9 * (sinir(x) - 1) ** 3 + 0.9 * (sinir(x) - 1) ** 2;
/** 0-1 arası, aynı sayıya hep aynı sonuç. */
export const sac = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Ağır çekimin uygulandığı sahne süresi. */
export function sahneSuresi(gecen: number, tur: SandikTuru, nadirlik: number): number {
  if (nadirlik < EFSANEVI) return gecen;
  const icinde = Math.max(0, Math.min(AGIR.sure, gecen - ACILMA[tur] - AGIR.bas));
  return gecen - icinde * (1 - AGIR.hiz);
}

/** Yazının ve materyallerin göründüğü sahne süreleri. */
export const yaziAni = (tur: SandikTuru) => ACILMA[tur] + YAZI;
export const materyalAni = (tur: SandikTuru, sira: number) => ACILMA[tur] + MATERYAL + sira * MATERYAL_ARALIGI;
/** Her şeyin yerine oturduğu an, tek tıklama buraya atlar. */
export const bitisAni = (tur: SandikTuru, materyalSayisi: number) => ACILMA[tur] + Math.max(1.1, MATERYAL + materyalSayisi * MATERYAL_ARALIGI + 0.2);

function simsekler(s: number, acik: number): Simsek[] {
  if (s < 0.3 || acik > 0.5) return [];
  const adet = acik > 0 ? 3 : s > 0.75 ? 2 : 1;
  return Array.from({ length: adet }, (_, i) => {
    const sure = 0.15 + i * 0.04;
    const n = Math.floor(s / sure) + i * 97;
    const sag = sac(n + 3) > 0.5;
    return {
      x: (sag ? 1 : -1) * (150 + 70 * sac(n)), y: 390 + 130 * sac(n + 1), aci: (sac(n + 2) - 0.5) * 1.1, ters: !sag,
      boy: 170 + 110 * sac(n + 4), alfa: (1 - (s / sure) % 1) * (acik > 0 ? 1 - acik / 0.5 : 0.55 + 0.45 * sinir(s / 1.45)),
    };
  });
}

/** Sahnenin `s` anındaki hali. `s`, `sahneSuresi` çıktısıdır. */
export function acilisKaresi(s: number, { tur, nadirlik, sarsinti, efektAzalt }: AcilisSecenegi): Kare {
  const acilma = ACILMA[tur];
  const acik = s - acilma; // Kapak ayrıldıktan sonra geçen süre, öncesinde eksi
  const boss = tur === 'boss';
  const efsane = nadirlik >= EFSANEVI;
  const guc = GUC[nadirlik] ?? 1;
  const sade = efektAzalt ? 0.5 : 1;
  const dolma = sinir((s - 0.25) / (acilma - 0.25));

  const sandik = { x: 0, y: 0, aci: 0, basik: 0 };
  if (acik < 0) {
    if (sarsinti && boss) {
      for (const [an, siddet] of DARBELER) {
        if (s < an) continue;
        const sonme = siddet * Math.exp((an - s) / 0.09);
        sandik.x += sonme * Math.sin((s - an) * 75 + 1);
        sandik.y -= Math.abs(sonme * Math.sin((s - an) * 38));
        sandik.aci += sonme * 0.0022 * Math.sin((s - an) * 60);
      }
    } else if (sarsinti) {
      sandik.x = 4.5 * dolma ** 1.5 * Math.sin(s * 71);
      sandik.aci = 0.012 * dolma ** 1.5 * Math.sin(s * 53);
    }
    sandik.basik = sinir((acik + 0.07) / 0.07) * 0.05;
  } else sandik.basik = 0.05 * Math.exp(-acik / 0.05) * Math.cos(acik * 40);

  const { yol, sure } = KAPAK[tur];
  const kalkis = yumusak(acik / sure);
  const asili = acik > 0 ? sinir(acik / 0.6) : 0;
  const kapak = {
    y: -yol * kalkis + 4 * asili * Math.sin((acik - 0.6) * 2),
    olcek: 1 - 0.22 * kalkis,
    aci: acik <= 0 ? 0 : (boss ? -0.08 : 0.06) * Math.sin(Math.min(1, acik / 0.45) * Math.PI) + 0.012 * asili * Math.sin(acik * 1.5),
  };

  const halkalar: Halka[] = [];
  const halka = (gecikme: number, kirmizi: boolean) => {
    const h = acik - gecikme;
    if (h > 0 && h < 0.6) halkalar.push({ r: 45 + 520 * yumusak(h / 0.58), alfa: sade * Math.min(1, guc) * sinir((0.54 - h) / 0.3), kirmizi });
  };
  halka(0, false);
  if (boss) halka(0.11, true);
  if (efsane) halka(0.22, false);

  const e = acik - 0.12;
  const ekran = { x: 0, y: 0 };
  if (boss && sarsinti && acik > 0 && acik < 0.35) {
    const g = 11 * (1 - acik / 0.35) ** 2;
    ekran.x = g * Math.sin(acik * 95);
    ekran.y = g * Math.cos(acik * 80);
  }

  return {
    karartma: 0.88 * sinir(s / 0.22),
    belirme: yumusak(s / 0.16),
    sandik, kapak, ekran, halkalar,
    parilti: boss ? 0.75 * dolma + 0.25 * dolma * Math.sin(s * 9) : 0.6 * dolma,
    sizinti: acik < 0 ? dolma ** 2 * guc * (efsane ? 1.35 : 1) : 0,
    flas: acik < 0 || efektAzalt ? 0 : (boss ? 0.72 : 0.42) * Math.min(1, guc) * Math.exp(-acik / 0.06),
    isinlar: nadirlik < NADIR || acik < 0 ? 0 : sade * guc * (0.5 + 0.5 * Math.exp(-Math.max(0, acik - 0.15) / 0.3)) * sinir(acik / 0.05),
    sutun: acik < 0 ? 0 : guc * (0.62 + 0.9 * Math.exp(-Math.max(0, acik - 0.3) / 0.22)) * sinir(acik / 0.08),
    kivilcim: acik <= 0 || acik > 0.85 ? null : { boy: 120 + 560 * yumusak(acik / 0.7), alfa: sade * Math.min(1.2, guc) * sinir((0.85 - acik) / 0.4) },
    simsekler: boss ? simsekler(s, Math.max(0, acik)) : [],
    esya: e <= 0 ? null : {
      y: 372 - 172 * yumusak(e / 0.6) + 5 * sinir((e - 0.6) / 0.8) * Math.sin((e - 0.6) * 2.1),
      olcek: 0.15 + 0.85 * yayli(e / 0.58),
      beyaz: 1 - sinir((e - 0.06) / 0.26),
      alfa: sinir(e / 0.05),
    },
    toz: efektAzalt ? 0 : sinir(acik / 0.8),
  };
}
