import type { AvGoruntusu } from '../mantik/korsan';
import veri from '../veri/korsan.json';

/** Korsan avında zamana bağlı yer, boy ve ışık hesapları. Tuval bilmez. */
const { sahne: S, donus: D, sure } = veri;
const sinirla = (x: number) => Math.max(0, Math.min(1, x));
const yumusak = (x: number) => x * x * (3 - 2 * x);

/** Limandan çıkan gemi: küçük ve ışıkla kaplı başlar, yaklaştıkça büyür ve üstündeki ışık silinir. */
export function cikisHali(an: number): { x: number; y: number; olcek: number; alfa: number; isik: number } {
  const p = sinirla(an / sure.cikis);
  const yol = 1 - (1 - p) ** 2.2; // Hızlı çıkar, yavaşlayıp durur
  const [lx, ly] = S.gezegen.liman as [number, number];
  const [bas, son] = S.belirme as [number, number];
  const [kucuk, tam] = S.cikisOlcegi as [number, number];
  return {
    x: lx + (S.gemi.x - lx) * yol, y: ly + (S.gemi.y - ly) * yol, olcek: kucuk + (tam - kucuk) * yumusak(p),
    alfa: sinirla((an - bas) / (son - bas)), isik: 1 - sinirla(an / S.solma),
  };
}

/** Limandaki ışığın gücü. Gemi çıkmadan az önce başlar, tepe yapar, yavaşça söner. */
export function limanIsigi({ asama, an }: Pick<AvGoruntusu, 'asama' | 'an'>): number {
  const t = asama === 'uyari' ? an - sure.uyari : asama === 'cikis' ? an : null;
  const { bas, tepe, son } = S.isik;
  if (t === null || t < bas || t > son) return 0;
  return t < tepe ? yumusak((t - bas) / (tepe - bas)) : (1 - (t - tepe) / (son - tepe)) ** 1.6;
}

/** Kurukafanın gözleri uyarıda yanar, gemi çıkınca söner. */
export const gozParlakligi = ({ asama, an }: Pick<AvGoruntusu, 'asama' | 'an'>) =>
  asama === 'uyari' ? yumusak(sinirla(an / 0.7)) : asama === 'cikis' ? 1 - sinirla(an / 1.4) : 0;

/** Yerini almış geminin karesi: 0 yandan duruş, 2-9 sırtını dönüş ve ısınma. `kacis` 0-1, `toplam` kaçış süresi. */
export function donusKaresi(kacis: number, toplam: number): number {
  const [ilk, son] = D.kareler as [number, number];
  if (kacis < D.bas) return 0;
  const kare = Math.min(son, ilk + Math.floor(((kacis - D.bas) * toplam) / D.kareSn));
  if (kacis < D.isinma) return kare;
  const [, isinmaSonu] = D.isinmaKareleri as [number, number];
  return Math.max(kare, Math.min(isinmaSonu, son + Math.floor(((kacis - D.isinma) / (1 - D.isinma)) * (isinmaSonu - son + 1))));
}

/** Derinliğe atlayış: 10, 11 ve 12. kareler, gemi küçülerek kaybolur. Bitince null. */
export function atlayisHali(an: number): { kare: number; olcek: number; alfa: number } | null {
  let t = an;
  for (const [i, s] of D.atlama.entries()) {
    if (t < s) {
      const [bas, son] = [D.derinlik[Math.max(0, i - 1)]!, D.derinlik[i]!];
      const p = t / s;
      return { kare: 10 + i, olcek: i === 0 ? 1 : bas + (son - bas) * yumusak(p), alfa: i === 2 ? 1 - p ** 2 : 1 };
    }
    t -= s;
  }
  return null;
}

/** Saçılan para: önce patlamadan savrulur, sonra sayaca uçar. Yollar geminin ortasına göredir. */
export interface Sikke { aci: number; uzak: number; gecikme: number; faz: number; pay: number }
export const SIKKE_SURESI = { sacil: 0.75, uc: 0.65 };
export function sikkeleriKur(para: number, rastgele: () => number): Sikke[] {
  const adet = Math.min(14, Math.max(5, Math.round(3 + Math.sqrt(para) * 1.2)));
  return Array.from({ length: adet }, (_, i) => ({
    aci: ((i + rastgele() * 0.7) / adet) * 2 * Math.PI, uzak: 34 + rastgele() * 46, gecikme: i * 0.055, faz: rastgele(),
    pay: Math.floor(((i + 1) * para) / adet) - Math.floor((i * para) / adet),
  }));
}
export function sikkeYeri(s: Sikke, an: number): { x: number; y: number; vardi: boolean } {
  const { sacil, uc } = SIKKE_SURESI;
  const p = sinirla(an / sacil);
  const d = s.uzak * (1 - (1 - p) ** 3);
  const [x, y] = [S.gemi.x + Math.cos(s.aci) * d, S.gemi.y + Math.sin(s.aci) * d * 0.75 + 10 * p * p];
  const u = sinirla((an - sacil - s.gecikme) / uc);
  const [sx, sy] = S.sayac as [number, number];
  const e = u * u * (3 - 2 * u);
  return { x: x + (sx - 26 - x) * e, y: y + (sy - y) * e - Math.sin(u * Math.PI) * 18, vardi: u >= 1 };
}

const IZ = { adet: 6, sure: 1.5, uzak: 62 };
/** Ganimet izinin sikkeleri: geminin arkasında geriye savrulur, düşerken söner. Şerit birimi. */
export function izSikkeleri(saniye: number): { geri: number; y: number; boy: number; alfa: number; kare: number }[] {
  return Array.from({ length: IZ.adet }, (_, i) => {
    const tur = saniye / IZ.sure + i / IZ.adet;
    const p = tur % 1;
    const sapma = Math.sin((Math.floor(tur) * IZ.adet + i) * 12.9898); // Her sikkenin yolu başka
    return { geri: 6 + IZ.uzak * p, y: sapma * (3 + 11 * p) + 9 * p * p, boy: 8.5 - 2.5 * p, alfa: Math.min(1, p * 8) * (1 - p) ** 0.7, kare: Math.floor((p + i / IZ.adet) * 16) % 8 };
  });
}
