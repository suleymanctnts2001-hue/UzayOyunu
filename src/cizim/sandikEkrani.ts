import type { Cevir, Anahtar } from '../dil';
import type { Materyal, Materyaller } from '../mantik/ekonomi';
import type { Esya, SandikTuru } from '../mantik/esya';
import { ACILMA, bitisAni, sahneSuresi, sonrakiKalite, yaziAni } from '../mantik/sandikAcilisi';
import type { PencereSesi } from '../pencere/kanallar';
import veri from '../veri/esyalar.json';
import { el, materyalGorseli } from './envanter/el';
import { esyaGorseli, sadeAd } from './esyaAdi';
import { gorselYollari } from './gorseller';
import { SandikSahnesi, type Hazir, type SahneAyari } from './sandikSahnesi';

/** Sesin güçlü yeri kapağın ayrıldığı ana denk gelsin diye bu kadar önce başlar (saniye). */
const SES = { normal: { ad: 'normalSandik', once: 0.3 }, boss: { ad: 'bossSandik', once: 0.35 } } as const;
const EFSANEVI = 4;
/** Işığın rengi nadirliğin rengidir. Turuncu, üst üste binince sarardığı için altına yakın alınır. */
const ISIKLAR = veri.nadirlikler.map((n) => (n.ad === 'efsanevi' ? '#ffa640' : n.renk));

export interface SandikSonucu { esya: Esya; materyal: Materyaller }
export interface SandikIstegi {
  tur: SandikTuru;
  ayar: SahneAyari;
  /** Eşyayı belirleyip kaydeden istek. Canlandırma bunu beklemeden başlar. */
  ac(): Promise<SandikSonucu | null>;
  /** Aynı türden sandık kaldı mı? */
  kaldi(): boolean;
  kapaninca(): void;
}

/** Sandık açılış perdesi: sahne tuvali, eşya adı, "Tekrar aç". Envanterde ve şeritten açılan küçük pencerede aynıdır. */
export class SandikEkrani {
  private readonly tuval = el('canvas');
  private readonly ad = el('b');
  private readonly alt = el('span');
  private readonly yazi = el('div', { className: 'yazi' }, this.ad, this.alt);
  private readonly tekrar: HTMLButtonElement;
  private readonly perde: HTMLElement;
  private sahne: Promise<SandikSahnesi> | null = null;
  private istek: SandikIstegi | null = null;
  private no = 0;
  /** Yavaş bilgisayarda küçülür, sonraki oyunda hatırlanır. */
  private kalite = Number(localStorage.getItem('sandikKalitesi')) || 1;
  private atla: (() => boolean) | null = null;

  constructor(private readonly kok: HTMLElement, private readonly t: Cevir, private readonly ses: (ad: PencereSesi) => void, private readonly karart = true) {
    this.tekrar = el('button', { className: 'dugme kutu', onclick: (olay) => {
      olay.stopPropagation();
      if (this.istek) void this.oynat(this.istek, 2); // Art arda açılış yarı sürede oynar
    } }, t('sandik.tekrarAc'));
    this.perde = el('div', { className: 'sperde', onclick: () => { if (!this.atla?.()) this.kapat(); } }, this.tuval, this.yazi, this.tekrar, el('small', {}, t('sandik.kapat')));
  }

  get acik(): boolean {
    return this.istek !== null;
  }

  /** Görselleri belleğe alır. Pencere açılınca çağrılır, sandığa basılınca okunacak dosya kalmaz. */
  hazirla(): Promise<SandikSahnesi> {
    return (this.sahne ??= SandikSahnesi.yukle(this.tuval, [...gorselYollari('esyalar/'), ...(['disli', 'kristalMavi', 'kristalMor', 'veriKarti'] as Materyal[]).map(materyalGorseli)], this.karart)
      .then((sahne) => {
        this.boyutla(sahne);
        return sahne;
      }));
  }

  private boyutla(sahne: SandikSahnesi): void {
    sahne.boyutla(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, ISIKLAR, this.kalite);
  }

  kapat(): void {
    const { istek } = this;
    if (!istek) return;
    this.no++;
    this.istek = this.atla = null;
    this.perde.remove();
    istek.kapaninca();
  }

  async oynat(istek: SandikIstegi, hiz = 1): Promise<void> {
    const no = ++this.no;
    this.istek = istek;
    this.atla = () => true; // Hazırlanırken gelen tıklama perdeyi kapatmasın
    const { tur, ayar } = istek;
    this.yazi.classList.remove('gor');
    this.perde.classList.remove('bitti');
    this.tekrar.hidden = true;
    const sahne = await this.hazirla();
    if (no !== this.no) return;
    this.boyutla(sahne);
    sahne.temizle();
    this.kok.append(this.perde);

    let hazir: Hazir | null = null;
    let nadirlik = 0;
    let bas = -1;
    let sesVerildi = false;
    let kutlandi = false;
    let bitti = false;
    const sesCal = () => {
      if (sesVerildi) return;
      sesVerildi = true;
      this.ses(SES[tur].ad);
    };
    void istek.ac().then((sonuc) => {
      if (no !== this.no) return;
      if (!sonuc) return this.kapat();
      const { esya, materyal } = sonuc;
      nadirlik = esya.nadirlik;
      const { renk, ad } = veri.nadirlikler[nadirlik]!;
      hazir = sahne.hazirla({ nadirlik, renk: ISIKLAR[nadirlik]!, gorsel: esyaGorseli(esya), materyaller: (Object.keys(materyal) as Materyal[]).map(materyalGorseli) });
      this.ad.textContent = sadeAd(this.t, esya);
      this.ad.style.color = renk;
      this.alt.textContent = `${this.t(`nadirlik.${ad}` as Anahtar)} · ${this.t('esya.seviye', { seviye: esya.seviye })}`;
    });
    this.atla = () => {
      if (bitti) return false;
      if (hazir) {
        bas = performance.now() - 60_000; // Sona atlar
        sesCal();
      }
      return true;
    };

    const araliklar: number[] = [];
    let onceki = 0;
    const kare = () => {
      if (no !== this.no) return;
      const simdi = performance.now();
      if (onceki && !bitti) araliklar.push(simdi - onceki);
      onceki = simdi;
      if (bas < 0) bas = simdi;
      let gecen = ((simdi - bas) / 1000) * hiz;
      const bekleme = ACILMA[tur] - 0.08;
      if (!hazir && gecen > bekleme) {
        bas = simdi - (bekleme / hiz) * 1000; // Sonuç gecikirse sandık sallanmayı sürdürür
        gecen = bekleme;
      }
      if (gecen >= ACILMA[tur] - SES[tur].once * hiz) sesCal();
      const s = sahneSuresi(gecen, tur, nadirlik);
      sahne.ciz(tur, s, hazir, ayar);
      if (hazir && nadirlik >= EFSANEVI && !kutlandi && s >= ACILMA[tur] + 0.3) {
        kutlandi = true;
        this.ses('efsanevi');
      }
      if (s >= yaziAni(tur)) this.yazi.classList.add('gor');
      if (!bitti && hazir && s >= bitisAni(tur, hazir.materyaller.length)) {
        bitti = true;
        this.kalite = sonrakiKalite(this.kalite, araliklar);
        localStorage.setItem('sandikKalitesi', String(this.kalite));
        this.perde.classList.add('bitti');
        this.tekrar.hidden = !istek.kaldi();
      }
      requestAnimationFrame(kare);
    };
    requestAnimationFrame(kare);
  }
}
