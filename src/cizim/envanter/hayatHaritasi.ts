import {
  BAGLANTILAR, DAL_DUGUMLERI, DALLAR, DIS_CEMBER, doluMu, DUGUMLER, HALKA_SAYISI, kosulEngeli, seviyesi, TAC, type Dugum, type HayatDurumu,
} from '../../mantik/hayat';
import { gorselYukle, tuvalAc } from '../gorseller';

/** Ekran birimleri, pencerenin tasarım pikselidir. Merkez, yan panellerin arasında kalan boşluğun ortasıdır. */
const EN = 1177;
const BOY = 661;
const MERKEZ = { x: 556, y: 324 };
const YAKINLIK = { enAz: 0.105, enCok: 1.3, ilk: 0.62, dal: 0.62 };
const KUCUK_HARITA = 150;
const YARICAP = { kok: 105, kucuk: 27, buyuk: 44, tac: 95 };
const KILITLI = '#4a6388';
const YAZI = "'Segoe UI', system-ui, sans-serif";

const renkBul = (d: Dugum) => (d.dal < 0 ? (d.tur === 'kok' ? '#4cc3ff' : '#ffd34d') : DALLAR[d.dal]!.renk);
const sinirla = (x: number, enAz: number, enCok: number) => Math.max(enAz, Math.min(enCok, x));

function altigen(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 6; i++) c.lineTo(x + r * Math.cos((Math.PI / 3) * i - Math.PI / 2), y + r * Math.sin((Math.PI / 3) * i - Math.PI / 2));
  c.closePath();
}

/** Yumuşak ışık lekesi. Gölge efekti her karede pahalıdır, bu bir kez hazırlanır. */
function isik(renk: string): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(128, 128);
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `${renk}b0`);
  g.addColorStop(0.45, `${renk}48`);
  g.addColorStop(1, `${renk}00`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return tuval;
}

function yildizlar(): HTMLCanvasElement {
  const [tuval, c] = tuvalAc(600, 600);
  let tohum = 7;
  const zar = () => (tohum = (tohum * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 170; i++) {
    c.fillStyle = `rgba(${zar() < 0.3 ? '150,200,255' : '220,235,255'},${0.15 + zar() * 0.5})`;
    const b = zar() < 0.9 ? 1 : 2;
    c.fillRect(Math.floor(zar() * 600), Math.floor(zar() * 600), b, b);
  }
  return tuval;
}

/**
 * Hayat ağacının sürüklenen, yakınlaştırılan haritası. Tek tuvale çizilir ve yalnızca bir şey değişince yeniden çizilir.
 * Tuval pencere yenilenirken de aynı kalır, böylece sürükleme yarıda kesilmez.
 */
export class HayatHaritasi {
  readonly tuval = document.createElement('canvas');
  readonly kucuk = document.createElement('canvas');
  private readonly c = this.tuval.getContext('2d')!;
  private readonly kc = this.kucuk.getContext('2d')!;
  private readonly resimler = new Map<string, HTMLImageElement>();
  private readonly isiklar = new Map<string, HTMLCanvasElement>();
  private readonly yildiz = yildizlar();
  private bakis = { x: 0, y: 0, z: YAKINLIK.ilk };
  private hedef: { x: number; y: number; z: number } | null = null;
  private durum: HayatDurumu = {};
  private secili = '';
  private ustundeki: Dugum | null = null;
  private parlayan: { id: string; bas: number } | null = null;
  private bekleyenKare = 0;
  private sonKare = 0;

  constructor(private readonly sec: (id: string) => void, private readonly adi: (d: Dugum) => string, private readonly dalAdi: (dal: number) => string) {
    this.tuval.className = 'hharita';
    this.kucuk.className = 'hkucuk';
    void this.yukle();
    this.tuval.addEventListener('pointerdown', (o) => o.button === 0 && this.surukle(o));
    this.tuval.addEventListener('pointermove', (o) => {
      const d = this.bul(this.yer(o));
      if (d === this.ustundeki) return;
      this.ustundeki = d;
      this.tuval.style.cursor = d ? 'pointer' : '';
      this.iste();
    });
    this.tuval.addEventListener('pointerleave', () => {
      this.ustundeki = null;
      this.iste();
    });
    this.tuval.addEventListener('wheel', (o) => {
      o.preventDefault();
      this.yakinlastir(this.yer(o), Math.exp(-sinirla(o.deltaY, -240, 240) * 0.0016));
    }, { passive: false });
    this.kucuk.addEventListener('pointerdown', (o) => this.kucuktenGit(o));
  }

  private async yukle(): Promise<void> {
    const yollar = ['menu/kilit.png', 'hayat_agaci/kok.png', 'hayat_agaci/tac.png',
      ...DALLAR.flatMap((d) => [`hayat_agaci/${d.ad}.png`, ...d.kucuk.map((k) => k.ikon)])];
    await Promise.all([...new Set(yollar)].map(async (y) => this.resimler.set(y, await gorselYukle(y))));
    this.iste();
  }

  /** Panel her çizildiğinde çağrılır. */
  guncelle(durum: HayatDurumu, secili: string): void {
    this.durum = durum;
    this.secili = secili;
    this.iste();
  }
  parlat(id: string): void {
    this.parlayan = { id: id === 'sonsuz' ? 'tac' : id, bas: performance.now() };
    this.iste();
  }

  tumunuGoster(): void {
    this.git(0, 0, YAKINLIK.enAz);
  }
  /** Dalda sıradaki halkaya gider. */
  dalaGit(dal: number): void {
    const siradaki = DAL_DUGUMLERI.find((d) => d.dal === dal && d.tur === 'buyuk' && !doluMu(this.durum, d));
    const halka = siradaki?.halka ?? HALKA_SAYISI - 1;
    const halkadakiler = DAL_DUGUMLERI.filter((d) => d.dal === dal && d.halka === halka);
    const ort = (al: (d: Dugum) => number) => halkadakiler.reduce((t, d) => t + al(d), 0) / halkadakiler.length;
    this.git(ort((d) => d.x), ort((d) => d.y), Math.max(YAKINLIK.dal, this.bakis.z));
  }
  private git(x: number, y: number, z: number): void {
    this.hedef = { x, y, z };
    this.iste();
  }

  private bak(x: number, y: number, z: number): void {
    const yeni = sinirla(z, YAKINLIK.enAz, YAKINLIK.enCok);
    this.bakis = { x: sinirla(x, -DIS_CEMBER, DIS_CEMBER), y: sinirla(y, -DIS_CEMBER, DIS_CEMBER), z: yeni };
    this.iste();
  }
  private yakinlastir(p: { x: number; y: number }, kat: number): void {
    const { x, y, z } = this.bakis;
    const yeni = sinirla(z * kat, YAKINLIK.enAz, YAKINLIK.enCok);
    this.hedef = null;
    // İmlecin altındaki nokta yerinde kalır.
    this.bak(x + (p.x - MERKEZ.x) * (1 / z - 1 / yeni), y + (p.y - MERKEZ.y) * (1 / z - 1 / yeni), yeni);
  }

  /** Fare yerini, pencere küçültülmüş olsa da tasarım pikseline çevirir. */
  private yer(o: MouseEvent, tuval = this.tuval, en = EN): { x: number; y: number } {
    const k = tuval.getBoundingClientRect();
    return { x: ((o.clientX - k.left) * en) / k.width, y: ((o.clientY - k.top) * en) / k.width };
  }
  private bul(p: { x: number; y: number }): Dugum | null {
    const { x, y, z } = this.bakis;
    const wx = x + (p.x - MERKEZ.x) / z;
    const wy = y + (p.y - MERKEZ.y) / z;
    let enIyi: Dugum | null = null;
    let enYakin = Infinity;
    for (const d of DUGUMLER) {
      const uzak = Math.hypot(d.x - wx, d.y - wy);
      if (uzak < YARICAP[d.tur] + 5 / z && uzak < enYakin) [enIyi, enYakin] = [d, uzak];
    }
    return enIyi;
  }

  /** Dinleyiciler pencereye bağlanır: panel yeniden çizilse de sürükleme sürer. */
  private izle(tasi: (o: PointerEvent) => void, bitir: (o: PointerEvent) => void = () => {}): void {
    const son = (o: PointerEvent) => {
      window.removeEventListener('pointermove', tasi);
      window.removeEventListener('pointerup', son);
      window.removeEventListener('pointercancel', son);
      if (o.type === 'pointerup') bitir(o);
    };
    window.addEventListener('pointermove', tasi);
    window.addEventListener('pointerup', son);
    window.addEventListener('pointercancel', son);
  }
  private surukle(bas: PointerEvent): void {
    const ilk = this.yer(bas);
    const { x, y, z } = this.bakis;
    let tasindi = false;
    this.hedef = null;
    this.izle((o) => {
      const p = this.yer(o);
      if (!tasindi && Math.hypot(p.x - ilk.x, p.y - ilk.y) < 4) return;
      tasindi = true;
      this.bak(x - (p.x - ilk.x) / z, y - (p.y - ilk.y) / z, z);
    }, () => {
      const d = tasindi ? null : this.bul(ilk);
      if (d) this.sec(d.id);
    });
  }
  private kucuktenGit(bas: PointerEvent): void {
    const git = (o: MouseEvent) => {
      const p = this.yer(o, this.kucuk, KUCUK_HARITA);
      const olcek = KUCUK_HARITA / (2 * DIS_CEMBER * 1.06);
      this.hedef = null;
      this.bak((p.x - KUCUK_HARITA / 2) / olcek, (p.y - KUCUK_HARITA / 2) / olcek, this.bakis.z);
    };
    git(bas);
    this.izle(git);
  }

  private iste(): void {
    if (!this.bekleyenKare) this.bekleyenKare = requestAnimationFrame((an) => this.kare(an));
  }
  private kare(an: number): void {
    this.bekleyenKare = 0;
    if (!this.tuval.isConnected) return;
    const dt = Math.min(0.05, (an - this.sonKare) / 1000);
    this.sonKare = an;
    if (this.hedef) {
      const { bakis: b, hedef: h } = this;
      const k = 1 - Math.exp(-dt * 9);
      this.bakis = { x: b.x + (h.x - b.x) * k, y: b.y + (h.y - b.y) * k, z: b.z * (h.z / b.z) ** k };
      if (Math.hypot(h.x - b.x, h.y - b.y) * b.z < 0.5 && Math.abs(h.z / b.z - 1) < 0.004) [this.bakis, this.hedef] = [h, null];
    }
    if (this.parlayan && performance.now() - this.parlayan.bas > 700) this.parlayan = null;
    this.ciz();
    this.kucukCiz();
    if (this.hedef || this.parlayan) this.iste();
  }

  private isikCiz(renk: string, x: number, y: number, r: number, opaklik = 1): void {
    let leke = this.isiklar.get(renk);
    if (!leke) this.isiklar.set(renk, (leke = isik(renk)));
    this.c.globalAlpha = opaklik;
    this.c.drawImage(leke, x - r, y - r, 2 * r, 2 * r);
    this.c.globalAlpha = 1;
  }

  private ciz(): void {
    const { c, tuval, bakis: b, durum } = this;
    const olcek = (tuval.getBoundingClientRect().width / EN) * devicePixelRatio;
    const en = Math.round(EN * olcek);
    if (tuval.width !== en) {
      tuval.width = en;
      tuval.height = Math.round(BOY * olcek);
    }
    c.setTransform(olcek, 0, 0, olcek, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.fillStyle = '#040916';
    c.fillRect(0, 0, EN, BOY);
    const kayma = (x: number) => ((-x * b.z * 0.3) % 600) - 600;
    for (let x = kayma(b.x); x < EN; x += 600) for (let y = kayma(b.y); y < BOY; y += 600) c.drawImage(this.yildiz, x, y);

    const X = (x: number) => MERKEZ.x + (x - b.x) * b.z;
    const Y = (y: number) => MERKEZ.y + (y - b.y) * b.z;
    this.isikCiz('#1c5fb0', X(0), Y(0), 900 * b.z, 0.55);
    DALLAR.forEach((d, dal) => {
      const orta = DAL_DUGUMLERI[dal * 30 + 14]!; // 3. halkanın büyük düğümü
      this.isikCiz(d.renk, X(orta.x), Y(orta.y), 950 * b.z, 0.16);
    });

    c.lineWidth = Math.max(0.6, 1.5 * b.z);
    c.strokeStyle = '#2a5a8c70';
    for (let h = 0; h <= HALKA_SAYISI; h++) {
      c.beginPath();
      c.arc(X(0), Y(0), (h === HALKA_SAYISI ? DIS_CEMBER : 465 + h * 330) * b.z, 0, 2 * Math.PI);
      c.stroke();
    }

    for (const [bas, son] of BAGLANTILAR) {
      const alindi = seviyesi(durum, son.id) > 0;
      const acik = kosulEngeli(durum, son.id) === null;
      c.strokeStyle = alindi ? renkBul(son) : acik ? `${renkBul(son)}90` : '#2f486e';
      c.lineWidth = Math.max(0.8, (alindi ? 6 : 3) * b.z);
      c.beginPath();
      c.moveTo(X(bas.x), Y(bas.y));
      c.lineTo(X(son.x), Y(son.y));
      c.stroke();
    }

    for (const d of DUGUMLER) {
      const [x, y, r] = [X(d.x), Y(d.y), YARICAP[d.tur] * b.z];
      if (x + 2 * r > 0 && x - 2 * r < EN && y + 2 * r > 0 && y - 2 * r < BOY) this.dugumCiz(d, x, y, r);
    }

    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (b.z < 0.3) {
      c.font = `700 13px ${YAZI}`;
      DALLAR.forEach((d, dal) => {
        const son = DAL_DUGUMLERI[dal * 30 + 29]!;
        const uzak = Math.hypot(son.x, son.y);
        const k = 1 + 30 / b.z / uzak;
        this.yazi(this.dalAdi(dal), X(son.x * k), Y(son.y * k), d.renk);
      });
      this.yazi(this.adi(TAC), X(TAC.x), Y(TAC.y) + YARICAP.tac * b.z + 14, renkBul(TAC));
    }
    if (this.ustundeki) {
      const u = this.ustundeki;
      c.font = `600 13px ${YAZI}`;
      const metin = this.adi(u);
      const g = c.measureText(metin).width + 20;
      const [x, y] = [X(u.x), Y(u.y) - YARICAP[u.tur] * b.z - 20];
      c.fillStyle = '#071025ee';
      c.strokeStyle = renkBul(u);
      c.lineWidth = 1.2;
      c.beginPath();
      c.rect(x - g / 2, y - 13, g, 26);
      c.fill();
      c.stroke();
      c.fillStyle = '#dff3ff';
      c.fillText(metin, x, y + 0.5);
    }
  }

  private yazi(metin: string, x: number, y: number, renk: string): void {
    this.c.lineWidth = 4;
    this.c.strokeStyle = '#040916';
    this.c.strokeText(metin, x, y);
    this.c.fillStyle = renk;
    this.c.fillText(metin, x, y);
  }

  private dugumCiz(d: Dugum, x: number, y: number, r: number): void {
    const { c, durum } = this;
    const seviye = seviyesi(durum, d.id);
    const dolu = doluMu(durum, d);
    const acik = seviye > 0 || kosulEngeli(durum, d.id) === null;
    const renk = renkBul(d);
    if (seviye > 0) this.isikCiz(renk, x, y, r * 2.1, dolu ? 1 : 0.6);
    if (this.parlayan?.id === d.id) {
      const k = (performance.now() - this.parlayan.bas) / 700;
      this.isikCiz('#ffffff', x, y, r * (1.5 + 2.5 * k), Math.max(0, 1 - k));
    }
    if (r < 5) { // Uzaktan bakınca nokta yeter
      c.fillStyle = seviye > 0 ? renk : acik ? `${renk}a0` : '#3a5278';
      c.beginPath();
      c.arc(x, y, Math.max(1.8, r * (dolu ? 1 : 0.8)), 0, 2 * Math.PI);
      c.fill();
    } else {
      const agac = d.tur === 'kok';
      if (!agac) {
        altigen(c, x, y, r);
        c.fillStyle = acik ? '#0b1a38' : '#0a1428';
        c.fill();
        c.lineWidth = Math.max(1, r * 0.09);
        c.strokeStyle = acik ? (seviye > 0 ? renk : `${renk}b0`) : KILITLI;
        c.stroke();
      }
      const yol = d.tur === 'kucuk' ? DALLAR[d.dal]!.kucuk[Number(d.id.at(-1))]!.ikon
        : `hayat_agaci/${d.dal < 0 ? d.id : DALLAR[d.dal]!.ad}.png`;
      const resim = this.resimler.get(yol);
      if (resim) {
        const boy = r * (agac ? 2.1 : 1.2);
        const oran = resim.width / resim.height;
        const [en, yuk] = oran > 1 ? [boy, boy / oran] : [boy * oran, boy];
        c.globalAlpha = seviye > 0 ? 1 : acik ? 0.75 : 0.28;
        c.drawImage(resim, x - en / 2, y - yuk / 2, en, yuk);
        c.globalAlpha = 1;
      }
      const kilit = this.resimler.get('menu/kilit.png');
      if (!acik && kilit && r > 9) c.drawImage(kilit, x + r * 0.25, y + r * 0.25, r * 0.7, r * 0.7);
      if (d.tur === 'kucuk' && acik && r > 11) {
        // 5 seviyenin kaçı alındı?
        const g = r * 0.3;
        for (let i = 0; i < d.enCok; i++) {
          c.fillStyle = i < seviye ? renk : '#2f486e';
          c.fillRect(x + (i - d.enCok / 2) * g + g * 0.12, y + r * 1.12, g * 0.76, r * 0.16);
        }
      }
    }
    if (d.id === this.secili) {
      c.lineWidth = 2;
      c.strokeStyle = '#ffffff';
      if (d.tur === 'kok') {
        c.beginPath();
        c.arc(x, y, r * 1.12, 0, 2 * Math.PI);
      } else altigen(c, x, y, Math.max(r * 1.22, 6));
      c.stroke();
    }
  }

  private kucukCiz(): void {
    const { kc: c, kucuk, bakis: b, durum } = this;
    const olcek = (kucuk.getBoundingClientRect().width / KUCUK_HARITA) * devicePixelRatio;
    if (!olcek) return;
    const en = Math.round(KUCUK_HARITA * olcek);
    if (kucuk.width !== en) kucuk.width = kucuk.height = en;
    const k = KUCUK_HARITA / (2 * DIS_CEMBER * 1.06);
    c.setTransform(olcek, 0, 0, olcek, (KUCUK_HARITA / 2) * olcek, (KUCUK_HARITA / 2) * olcek);
    c.clearRect(-KUCUK_HARITA, -KUCUK_HARITA, 2 * KUCUK_HARITA, 2 * KUCUK_HARITA);
    for (const d of DUGUMLER) {
      c.fillStyle = seviyesi(durum, d.id) > 0 ? renkBul(d) : '#35507a';
      const r = d.tur === 'kok' ? 4 : d.tur === 'tac' ? 3 : d.tur === 'buyuk' ? 1.8 : 1.1;
      c.beginPath();
      c.arc(d.x * k, d.y * k, r, 0, 2 * Math.PI);
      c.fill();
    }
    c.strokeStyle = '#dff3ff';
    c.lineWidth = 1.2;
    // Yan panellerin arasında görünen alan
    const [w, h] = [(660 / b.z) * k, (520 / b.z) * k];
    c.strokeRect(b.x * k - w / 2, b.y * k - h / 2, w, h);
  }
}
