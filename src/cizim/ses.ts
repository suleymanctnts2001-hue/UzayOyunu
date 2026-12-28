import type { CalinacakSes, Efekt, Muzik, SesDuzeyi } from '../mantik/sesler';
import veri from '../veri/sesler.json';

// Dosyası olmayan ses sessizce atlanır. Yeni ses eklemek için dosyayı aynı adla klasöre koymak yeter.
const adresler: Partial<Record<string, string>> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../../sesler/*/*.{ogg,mp3,wav}', { query: '?url', import: 'default', eager: true }))
    .map(([yol, adres]) => [yol.replace(/^.*\/sesler\/|\.\w+$/g, ''), adres]),
);

export interface SesAyari {
  efektSesi: SesDuzeyi;
  muzikSesi: SesDuzeyi;
}
const DINLENME = 5; // Bu kadar saniye ses çıkmazsa ses aygıtı uyutulur

/** Bütün sesler şerit penceresinden çıkar. Ses aygıtı yalnızca gerektiğinde açılır. */
export class SesCalar {
  private c: AudioContext | null = null;
  private readonly efektler = new Map<Efekt, Promise<AudioBuffer | null>>();
  private readonly sonCalis = new Map<Efekt, number>();
  private calan = 0;
  private efektKati = 0;
  private muzikKati = 0;
  private gorunur = true;
  private istenen: Muzik | null = null;
  private muzik: { ad: Muzik; kaynak: AudioBufferSourceNode | null; ses: GainNode } | null = null;
  private uyku: ReturnType<typeof setTimeout> | undefined;

  ayarla({ efektSesi, muzikSesi }: SesAyari): void {
    this.efektKati = veri.duzeyler[efektSesi];
    this.muzikKati = veri.duzeyler[muzikSesi] * veri.muzikSesi;
    this.muzigiGuncelle();
  }

  /** Şerit gizlenince bütün sesler susar. */
  gorunurluk(gorunur: boolean): void {
    this.gorunur = gorunur;
    if (gorunur) this.muzigiGuncelle();
    else void this.c?.suspend();
  }

  muzikCal(ad: Muzik): void {
    if (ad === this.istenen) return;
    this.istenen = ad;
    this.muzigiGuncelle();
  }

  cal({ ad, gecikme = 0 }: CalinacakSes): void {
    const simdi = performance.now() / 1000;
    if (!this.gorunur || this.efektKati === 0 || this.calan >= veri.enCokBirlikte) return;
    if (simdi - (this.sonCalis.get(ad) ?? -Infinity) < veri.efektler[ad].aralik) return;
    this.sonCalis.set(ad, simdi);
    const c = this.uyandir();
    let kayit = this.efektler.get(ad);
    if (!kayit) this.efektler.set(ad, (kayit = this.yukle(`efekt/${ad}`)));
    void kayit.then((ornek) => {
      if (!ornek || !this.gorunur) return;
      const kaynak = new AudioBufferSourceNode(c, { buffer: ornek, playbackRate: 0.95 + Math.random() * 0.1 }); // Tekrar eden ses yormasın
      const ses = new GainNode(c, { gain: veri.efektler[ad].ses * this.efektKati });
      kaynak.connect(ses).connect(c.destination);
      this.calan++;
      kaynak.onended = () => {
        this.calan--;
        ses.disconnect();
      };
      kaynak.start(c.currentTime + gecikme);
    });
  }

  private muzigiGuncelle(): void {
    const ad = this.muzikKati > 0 && this.gorunur ? this.istenen : null;
    if (this.muzik && this.muzik.ad === ad) {
      this.uyandir();
      this.muzik.ses.gain.setTargetAtTime(this.muzikKati, this.c!.currentTime, 0.1);
      return;
    }
    if (!this.gorunur) return;
    const gecis = veri.muzikGecisi;
    if (this.muzik && this.c) {
      const { kaynak, ses } = this.muzik;
      ses.gain.setTargetAtTime(0, this.c.currentTime, gecis / 4);
      kaynak?.stop(this.c.currentTime + gecis * 1.5);
      this.muzik = null;
    }
    if (!ad) return this.uyutmayiKur();
    const c = this.uyandir();
    const yeni = { ad, kaynak: null as AudioBufferSourceNode | null, ses: new GainNode(c, { gain: 0 }) };
    this.muzik = yeni;
    void this.yukle(`muzik/${ad}`).then((ornek) => {
      if (!ornek || this.muzik !== yeni) return;
      yeni.kaynak = new AudioBufferSourceNode(c, { buffer: ornek, loop: true });
      yeni.kaynak.onended = () => yeni.ses.disconnect();
      yeni.kaynak.connect(yeni.ses).connect(c.destination);
      yeni.ses.gain.setTargetAtTime(this.muzikKati, c.currentTime, gecis / 3);
      yeni.kaynak.start();
    });
  }

  private uyandir(): AudioContext {
    this.c ??= new AudioContext({ latencyHint: 'playback', sampleRate: 32000 });
    if (this.c.state === 'suspended') void this.c.resume();
    this.uyutmayiKur();
    return this.c;
  }

  private uyutmayiKur(): void {
    clearTimeout(this.uyku);
    this.uyku = setTimeout(() => {
      if (!this.muzik) void this.c?.suspend();
    }, DINLENME * 1000);
  }

  private async yukle(yol: string): Promise<AudioBuffer | null> {
    const adres = adresler[yol];
    if (!adres) return null;
    try {
      return await this.c!.decodeAudioData(await (await fetch(adres)).arrayBuffer());
    } catch (hata) {
      console.warn(`Ses açılamadı: ${yol}`, hata);
      return null;
    }
  }
}
