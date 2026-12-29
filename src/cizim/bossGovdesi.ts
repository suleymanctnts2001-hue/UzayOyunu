import { DONGU, Esneme, IZGARA, PAY, type BossHareketVerisi } from '../mantik/bossHareketi';
import { siluet, tuvalAc } from './gorseller';

type C = CanvasRenderingContext2D;
type Renk = readonly [number, number, number];

/** Bir karenin görünüşü. */
export interface Poz {
  /** Döngü içindeki saniye. */
  faz: number;
  siddet: number;
  acilma: number;
  /** Parlayan yerlerin ek ışığı. */
  isik: number;
  hale: { renk: Renk; alfa: number } | null;
  /** Gövdenin üstüne binen düz renkler, sırayla. */
  boyalar: readonly { renk: Renk; alfa: number }[];
}
const EN_COK_BOYA = 3;
const css = (r: Renk) => `rgb(${r.map((x) => Math.round(x)).join()})`;

const TEPE = `
attribute vec2 uv; attribute vec2 kayma; uniform float oran; varying highp vec2 k;
varying highp float yatay;
void main() {
  k = uv - vec2(kayma.x, kayma.y / oran); yatay = k.x;
  vec2 p = (uv + vec2(${PAY}, ${PAY} / oran)) / vec2(1. + 2. * ${PAY}, 1. + 2. * ${PAY} / oran);
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
}`;
const PARCA = `
precision mediump float; varying highp vec2 k; varying highp float yatay;
uniform sampler2D ana; uniform sampler2D maske; uniform highp float oran; uniform highp float faz; uniform float ek;
uniform vec3 isikRengi; uniform vec4 hale; uniform vec4 boya[${EN_COK_BOYA}];
void main() {
  highp vec2 t = (k + vec2(${PAY}, ${PAY} / oran)) / vec2(1. + 2. * ${PAY}, 1. + 2. * ${PAY} / oran);
  vec4 r = texture2D(ana, t); vec4 m = texture2D(maske, t);
  float pu = clamp(.28 + .30 * sin(faz - yatay * 5.) + ek, 0., 2.);
  r.rgb += (1. - r.rgb) * clamp(m.r * pu, 0., 1.) * isikRengi;
  for (int i = 0; i < ${EN_COK_BOYA}; i++) r.rgb = mix(r.rgb, boya[i].rgb * r.a, boya[i].a);
  float h = m.g * hale.a * (1. - r.a);
  gl_FragColor = r + vec4(hale.rgb * h, h * .35);
}`;

/** Bütün bosslar için tek ekran kartı tuvali. Yoksa ya da yavaşsa null. */
let ortak: Izgara | null | undefined;
class Izgara {
  private readonly yer: (ad: string) => WebGLUniformLocation | null;
  private readonly kaymaTamponu: WebGLBuffer;
  private readonly uvTamponu: WebGLBuffer;
  private yuklu: object | null = null;

  private constructor(private readonly tuval: HTMLCanvasElement, private readonly gl: WebGLRenderingContext) {
    const program = gl.createProgram()!;
    for (const [tur, kaynak] of [[gl.VERTEX_SHADER, TEPE], [gl.FRAGMENT_SHADER, PARCA]] as const) {
      const s = gl.createShader(tur)!;
      gl.shaderSource(s, kaynak);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Boss gölgelendiricisi: ${gl.getProgramInfoLog(program)}`);
    gl.useProgram(program);
    this.yer = (ad) => gl.getUniformLocation(program, ad);
    const { en, boy } = IZGARA;
    const sira: number[] = [];
    for (let y = 0; y < boy; y++) {
      for (let x = 0; x < en; x++) {
        const i = y * (en + 1) + x;
        sira.push(i, i + 1, i + en + 1, i + 1, i + en + 2, i + en + 1);
      }
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(sira), gl.STATIC_DRAW);
    const tampon = (ad: string) => {
      const b = gl.createBuffer()!;
      const a = gl.getAttribLocation(program, ad);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      return b;
    };
    this.uvTamponu = tampon('uv');
    this.kaymaTamponu = tampon('kayma');
    [0, 1].forEach((i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [ad, deger] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, ad, deger);
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.uniform1i(this.yer('ana'), 0);
    gl.uniform1i(this.yer('maske'), 1);
  }

  static al(): Izgara | null {
    if (ortak !== undefined) return ortak;
    const tuval = document.createElement('canvas');
    const gl = tuval.getContext('webgl', { failIfMajorPerformanceCaveat: true, antialias: false, depth: false });
    try {
      ortak = gl && new Izgara(tuval, gl);
    } catch (e) {
      console.warn(e);
      ortak = null;
    }
    tuval.addEventListener('webglcontextlost', () => (ortak = null)); // Kalan savaş bellekteki döngüyle çizilir
    return ortak;
  }

  ciz(g: BossGovdesi, uv: Float32Array, kayma: Float32Array, poz: Poz): HTMLCanvasElement {
    const { gl, tuval } = this;
    if (this.yuklu !== g) { // Bellekte yalnızca o anki boss durur
      this.yuklu = g;
      tuval.width = g.ana.width;
      tuval.height = g.ana.height;
      gl.viewport(0, 0, tuval.width, tuval.height);
      [g.ana, g.maske].forEach((resim, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, resim);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, this.uvTamponu);
      gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
      gl.uniform1f(this.yer('oran'), g.oran);
      gl.uniform3fv(this.yer('isikRengi'), g.isikRengi.map((x) => x / 255));
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.kaymaTamponu);
    gl.bufferData(gl.ARRAY_BUFFER, kayma, gl.DYNAMIC_DRAW);
    gl.uniform1f(this.yer('faz'), ((2 * Math.PI) / DONGU) * 3 * poz.faz);
    gl.uniform1f(this.yer('ek'), poz.isik);
    const { hale } = poz;
    gl.uniform4fv(this.yer('hale'), hale ? [...hale.renk.map((x) => x / 255), hale.alfa] : [0, 0, 0, 0]);
    gl.uniform4fv(this.yer('boya'), Array.from({ length: EN_COK_BOYA }, (_, i) => poz.boyalar[i]).flatMap((b) => (b ? [...b.renk.map((x) => x / 255), b.alfa] : [0, 0, 0, 0])));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, IZGARA.en * IZGARA.boy * 6, gl.UNSIGNED_SHORT, 0);
    return tuval;
  }
}

const KARE_HIZI = 30;
/** Ekran kartı yolu yokken: 6 saniyelik döngü bir kez belleğe çizilir, savaş bitince silinir. */
class Dongu {
  private kareler: ImageBitmap[] = [];
  private calisiyor = false;
  private surum = 0;

  constructor(private readonly ana: HTMLCanvasElement, private readonly maske: HTMLCanvasElement, private readonly esneme: Esneme, private readonly isikRengi: Renk) {}

  get hazir(): boolean {
    return this.kareler.length === DONGU * KARE_HIZI;
  }
  kare(faz: number): ImageBitmap | null {
    return this.hazir ? this.kareler[Math.floor(((faz % DONGU) + DONGU) * KARE_HIZI) % this.kareler.length]! : null;
  }
  sil(): void {
    this.surum++;
    this.calisiyor = false;
    this.kareler.forEach((k) => k.close());
    this.kareler = [];
  }

  /** Her ekran karesinde bir döngü karesi hazırlar, savaş takılmaz. */
  async baslat(): Promise<void> {
    if (this.calisiyor) return;
    this.calisiyor = true;
    const surum = ++this.surum;
    const { width: en, height: boy } = this.ana;
    const oku = (t: HTMLCanvasElement) => t.getContext('2d')!.getImageData(0, 0, en, boy).data;
    const [kaynak, maske] = [oku(this.ana), oku(this.maske)];
    const [tuval, c] = tuvalAc(en, boy);
    for (let i = 0; i < DONGU * KARE_HIZI; i++) {
      await new Promise((r) => setTimeout(r, 12));
      if (surum !== this.surum) return;
      c.putImageData(this.esnet(kaynak, maske, en, boy, i / KARE_HIZI), 0, 0);
      const kare = await createImageBitmap(tuval);
      if (surum !== this.surum) return kare.close();
      this.kareler.push(kare);
    }
  }

  private esnet(kaynak: Uint8ClampedArray, maske: Uint8ClampedArray, en: number, boy: number, faz: number): ImageData {
    const sonuc = new ImageData(en, boy);
    const d = sonuc.data;
    const kayma = this.esneme.hesapla(faz);
    const w = en / (1 + 2 * PAY);
    const [gx, gy] = [IZGARA.en / en, IZGARA.boy / boy];
    const satir = IZGARA.en + 1;
    const [kr, kg, kb] = this.isikRengi.map((x) => x / 255) as [number, number, number];
    const dalga = ((2 * Math.PI) / DONGU) * 3 * faz;
    for (let y = 0; y < boy; y++) {
      const sy = Math.min(IZGARA.boy - 1, Math.floor(y * gy));
      const fy = y * gy - sy;
      for (let x = 0; x < en; x++) {
        const sx = Math.min(IZGARA.en - 1, Math.floor(x * gx));
        const fx = x * gx - sx;
        const i = (sy * satir + sx) * 2;
        const j = i + satir * 2;
        const [a, b, e, f] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
        const kx = x - (kayma[i]! * a + kayma[i + 2]! * b + kayma[j]! * e + kayma[j + 2]! * f) * w;
        const ky = y - (kayma[i + 1]! * a + kayma[i + 3]! * b + kayma[j + 1]! * e + kayma[j + 3]! * f) * w;
        const x0 = Math.floor(kx);
        const y0 = Math.floor(ky);
        if (x0 < 0 || y0 < 0 || x0 >= en - 1 || y0 >= boy - 1) continue;
        const [px, py] = [kx - x0, ky - y0];
        const p = (y0 * en + x0) * 4;
        // Saydamlıkla ağırlıklı dört komşu, kenarlar kararmasın
        let [r, g, bl, al, isik] = [0, 0, 0, 0, 0];
        for (let n = 0; n < 4; n++) {
          const q = p + (n & 1 ? 4 : 0) + (n & 2 ? en * 4 : 0);
          const ag = (n & 1 ? px : 1 - px) * (n & 2 ? py : 1 - py);
          const sa = kaynak[q + 3]! * ag;
          r += kaynak[q]! * sa;
          g += kaynak[q + 1]! * sa;
          bl += kaynak[q + 2]! * sa;
          al += sa;
          isik += maske[q]! * ag;
        }
        if (al < 1) continue;
        const u = kx / w - PAY;
        const pu = Math.min(1, (isik / 255) * Math.max(0, 0.28 + 0.3 * Math.sin(dalga - u * 5)));
        const o = (y * en + x) * 4;
        r /= al;
        g /= al;
        bl /= al;
        d[o] = r + (255 - r) * pu * kr;
        d[o + 1] = g + (255 - g) * pu * kg;
        d[o + 2] = bl + (255 - bl) * pu * kb;
        d[o + 3] = al;
      }
    }
    return sonuc;
  }
}

/** Boss gövdesinin esneyen resmi. Dönen tuvalin her yanında `PAY` kadar boşluk vardır. */
export class BossGovdesi {
  readonly pay: number;
  readonly ana: HTMLCanvasElement;
  readonly maske: HTMLCanvasElement;
  private readonly hale: HTMLCanvasElement;
  readonly oran: number;
  readonly isikRengi: Renk;
  private readonly esneme: Esneme;
  private readonly dongu: Dongu;
  private readonly karalama: [HTMLCanvasElement, C];

  constructor(resim: HTMLCanvasElement, isik: HTMLImageElement, readonly hareket: BossHareketVerisi) {
    const { width: en, height: boy } = resim;
    this.pay = Math.round(en * PAY);
    this.oran = boy / en;
    this.isikRengi = hareket.isik_rengi as unknown as Renk;
    const [en2, boy2] = [en + 2 * this.pay, boy + 2 * this.pay];
    const [ana, ac] = tuvalAc(en2, boy2);
    ac.drawImage(resim, this.pay, this.pay);
    this.ana = ana;
    // Kırmızı kanal: parlayan yerler. Yeşil kanal: gövdenin yumuşak gölgesi, hale bundan çıkar.
    const [golge, gc] = tuvalAc(en2, boy2);
    gc.filter = `blur(${en * 0.022}px)`;
    gc.drawImage(siluet(this.ana, '#00ff00'), 0, 0);
    const [maske, mc] = tuvalAc(en2, boy2);
    mc.fillRect(0, 0, en2, boy2);
    mc.drawImage(isik, this.pay, this.pay, en, boy);
    mc.globalCompositeOperation = 'multiply';
    mc.fillStyle = '#ff0000';
    mc.fillRect(0, 0, en2, boy2);
    mc.globalCompositeOperation = 'lighter';
    mc.drawImage(golge, 0, 0);
    this.maske = maske;
    this.hale = golge;
    this.esneme = new Esneme(hareket, this.oran);
    this.dongu = new Dongu(this.ana, maske, this.esneme, this.isikRengi);
    this.karalama = tuvalAc(en2, boy2);
  }

  /** Savaş başlayınca. Ekran kartı varsa hazırlık gerekmez. */
  hazirla(azalt: boolean): void {
    if (!azalt && !Izgara.al()) void this.dongu.baslat();
  }
  sil(): void {
    this.dongu.sil();
  }

  kare(poz: Poz): HTMLCanvasElement {
    const izgara = Izgara.al();
    if (izgara) return izgara.ciz(this, this.esneme.uv, this.esneme.hesapla(poz.faz, poz.siddet, poz.acilma), poz);
    const [t, c] = this.karalama;
    c.globalCompositeOperation = 'copy';
    const hazir = this.dongu.kare(poz.faz);
    c.drawImage(hazir ?? this.ana, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    if (!hazir) { // Döngü hazırlanırken ve hareketi azaltta yalnızca ışık parlar
      c.globalAlpha = Math.max(0, Math.min(1, 0.28 + 0.3 * Math.sin(((2 * Math.PI) / DONGU) * 3 * poz.faz) + poz.isik));
      c.drawImage((this.isik ??= this.isikResmi()), 0, 0);
    }
    for (const { renk, alfa } of poz.boyalar) {
      c.globalAlpha = alfa;
      c.fillStyle = css(renk);
      c.fillRect(0, 0, t.width, t.height);
    }
    if (poz.hale) {
      c.globalCompositeOperation = 'destination-over';
      c.globalAlpha = poz.hale.alfa * 0.6;
      c.drawImage(this.boyaliHale(poz.hale.renk), 0, 0);
    }
    c.globalAlpha = 1;
    return t;
  }

  /** Testerelerin üstünde dönen parıltı, kolla birlikte gider. Merkez gövdenin ortasıdır. */
  testereCiz(c: C, poz: Poz, saniye: number, olcek: number): void {
    const { testere } = this.hareket;
    if (!testere) return;
    if (!Izgara.al()) this.esneme.hesapla(poz.faz);
    const en = this.ana.width - 2 * this.pay;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    for (const [u, v, r] of testere as [number, number, number][]) {
      const k = this.esneme.noktada(u, v);
      const x = (u - 0.5 + k.x) * en;
      const y = ((v - 0.5) * this.oran + k.y) * en;
      const aci = (u < 0.5 ? 1 : -1) * saniye * 10.5;
      c.beginPath();
      for (let i = 0; i < 3; i++) {
        const bas = aci + (i * Math.PI * 2) / 3;
        c.moveTo(x + Math.cos(bas) * r * 0.86 * en, y + Math.sin(bas) * r * 0.86 * en);
        c.arc(x, y, r * 0.86 * en, bas, bas + 0.73);
      }
      for (const [kalin, renk] of [[4, 'rgba(255,190,110,.22)'], [1.6, 'rgba(255,219,153,.7)']] as const) {
        c.lineWidth = kalin * olcek;
        c.strokeStyle = renk;
        c.stroke();
      }
    }
    c.restore();
  }

  private isik?: HTMLCanvasElement;
  /** Parlayan yerler, saydam zemin üstünde kendi renginde. */
  private isikResmi(): HTMLCanvasElement {
    const { width, height } = this.maske;
    const veri = this.maske.getContext('2d')!.getImageData(0, 0, width, height);
    for (let i = 0; i < veri.data.length; i += 4) veri.data.set([...this.isikRengi, veri.data[i]!], i);
    const [t, c] = tuvalAc(width, height);
    c.putImageData(veri, 0, 0);
    return t;
  }

  private haleler = new Map<string, HTMLCanvasElement>();
  private boyaliHale(renk: Renk): HTMLCanvasElement {
    const ad = css(renk);
    let h = this.haleler.get(ad);
    if (!h) this.haleler.set(ad, (h = siluet(this.hale, ad)));
    return h;
  }
}
