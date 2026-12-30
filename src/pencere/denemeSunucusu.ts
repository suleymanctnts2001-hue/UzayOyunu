import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import type { EtkinlikListesi } from '../mantik/dunyaEtkinligi';
import type { KapiDurumu } from '../mantik/karaDelik';
import { etiketCoz, stilCoz } from '../mantik/filo';
import { SEZON } from '../mantik/kayit';
import { ekOku, type HamListe, type IsimSonucu, type Satir, type SiralamaKaynagi, type Skor, type SkorYazici } from '../mantik/siralama';
import { oku, saglamYaz } from './kucukKayit';

interface Kimlik {
  id: string;
  anahtar: string;
  ad: string;
}
const SURE = 8000;

/** Arkadaş denemesinin sunucusu. Yalnızca kurulum dosyasıyla kurulan oyunda vardır, Steam paketinde null. */
let bulunan: string | null | undefined;
export const denemeAdresi = (): string | null => (bulunan === undefined ? (bulunan = adresBul()) : bulunan);
function adresBul(): string | null {
  // #gelistirici
  if (process.env['DENEME_SUNUCUSU']) return process.env['DENEME_SUNUCUSU'];
  // #son
  if (!app.isPackaged) return null;
  try {
    return /^url:\s*['"]?(https?:\/\/[^\s'"]+)/m.exec(readFileSync(join(process.resourcesPath, 'app-update.yml'), 'utf8'))?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Steam gelene kadar sıralama: oyuncu kendi adını seçer, skorlar kendi sunucumuzda durur (`dokuman/SUNUCU.md`). */
export class DenemeSunucusu implements SiralamaKaynagi, SkorYazici {
  private kimlik: Kimlik;

  constructor(private readonly adres: string, private readonly yol: string) {
    this.kimlik = oku(yol, (ham): Kimlik => {
      const k = (ham ?? {}) as Partial<Kimlik>;
      return typeof k.id === 'string' && typeof k.anahtar === 'string' && typeof k.ad === 'string'
        ? { id: k.id, anahtar: k.anahtar, ad: k.ad } : { id: randomUUID(), anahtar: randomBytes(32).toString('hex'), ad: '' };
    });
  }

  /** Oyuncu Korsan Avcısı unvanını aldı mı, skorla birlikte gider. */
  korsanUnvani = () => false;

  get ad(): string {
    return this.kimlik.ad;
  }
  hazir(): boolean {
    return this.kimlik.ad !== '';
  }
  benimId(): string {
    return this.kimlik.id;
  }

  async isimSec(ham: unknown): Promise<IsimSonucu> {
    if (typeof ham !== 'string') return 'gecersiz';
    const ad = ham.normalize('NFC').replace(/\s+/g, ' ').trim();
    const kod = await this.gonder('isim', { ad }).catch(() => 0);
    if (kod === 409) return 'alinmis';
    if (kod === 400) return 'gecersiz';
    if (kod !== 200) return 'baglantiYok';
    this.kimlik = { ...this.kimlik, ad };
    saglamYaz(this.yol, this.kimlik);
    return 'tamam';
  }

  async yaz({ liste, puan, ek }: Skor): Promise<boolean> {
    const skor = { liste, puan, ek, sezon: SEZON, ...(this.korsanUnvani() && { korsan: true }) };
    let kod = await this.gonder('skor', skor);
    // Sunucu sıfırlanmışsa ad yeniden kaydedilir
    if (kod === 404 && (await this.gonder('isim', { ad: this.kimlik.ad })) === 200) kod = await this.gonder('skor', skor);
    return kod === 200;
  }

  /** Denemede herkes arkadaştır, süzgeç listeyi değiştirmez. */
  async listele(liste: string): Promise<HamListe> {
    const yanit = await fetch(`${this.adres}/api/liste?ad=${encodeURIComponent(liste)}&id=${this.kimlik.id}`, { signal: AbortSignal.timeout(SURE) });
    if (!yanit.ok) throw new Error(`Sunucu ${yanit.status}`);
    const { satirlar, ben } = (await yanit.json()) as { satirlar: HamSatir[]; ben: HamSatir | null };
    return { satirlar: satirlar.map(satirYap), ben: ben && satirYap(ben) };
  }

  /** Dünya Bossu istekleri. */
  etkinlik<T>(yol: 'durum' | 'basla' | 'hasar' | 'odul', icerik: object = {}): Promise<T | number> {
    return this.sor(`etkinlik/${yol}`, icerik);
  }
  /** Kara Delik istekleri. */
  istek(yol: 'durum' | 'basla' | 'dalga', icerik: object): Promise<KapiDurumu | number> {
    return this.sor(`karaDelik/${yol}`, icerik);
  }
  /** Cevap ya da ret kodu döner, sunucuya ulaşılamazsa 0. */
  private async sor<T>(yol: string, icerik: object): Promise<T | number> {
    try {
      const yanit = await this.iste(yol, icerik);
      const govde = (await yanit.json()) as T;
      return yanit.ok ? govde : yanit.status;
    } catch {
      return 0;
    }
  }
  async etkinlikListesi(): Promise<EtkinlikListesi | null> {
    try {
      const yanit = await fetch(`${this.adres}/api/etkinlik/liste?id=${this.kimlik.id}`, { signal: AbortSignal.timeout(SURE) });
      return yanit.ok ? ((await yanit.json()) as EtkinlikListesi) : null;
    } catch {
      return null;
    }
  }

  /** Filo istekleri. Sunucuya ulaşılamazsa kod 0. */
  async filo<T>(yol: 'durum' | 'islem' | 'ara', icerik: object = {}): Promise<{ kod: number; govde: T | null }> {
    try {
      const yanit = await this.iste(`filo/${yol}`, icerik);
      return { kod: yanit.status, govde: (await yanit.json().catch(() => null)) as T | null };
    } catch {
      return { kod: 0, govde: null };
    }
  }

  // #yonetici
  /** Sunucuya göre bu hesap admin mi? Ulaşılamazsa null. */
  async adminMi(): Promise<boolean | null> {
    const yanit = await this.iste('ben', {}).catch(() => null);
    return yanit?.ok ? ((await yanit.json().catch(() => null)) as { yonetici?: boolean } | null)?.yonetici === true : null;
  }
  /** Admin kendi skorlarını siler. */
  async sifirla(): Promise<boolean> {
    return (await this.gonder('sifirla', {}).catch(() => 0)) === 200;
  }
  // #son

  private async gonder(yol: string, icerik: object): Promise<number> {
    const yanit = await this.iste(yol, icerik);
    await yanit.arrayBuffer();
    return yanit.status;
  }
  private iste(yol: string, icerik: object): Promise<Response> {
    const { id, anahtar } = this.kimlik;
    return fetch(`${this.adres}/api/${yol}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, anahtar, ...icerik }), signal: AbortSignal.timeout(SURE),
    });
  }
}

type HamSatir = Pick<Satir, 'id' | 'ad' | 'sira' | 'puan' | 'yonetici' | 'unvan' | 'rozet' | 'korsan' | 'etiket' | 'stil' | 'adStil'> & { ek: number[] };
const satirYap = ({ id, ad, sira, puan, ek, yonetici, unvan, rozet, korsan, etiket, stil, adStil }: HamSatir): Satir => ({
  id, ad, sira, puan, resim: null, ek: ekOku(ek), yonetici: yonetici === true, ...([1, 2, 3].includes(unvan!) && { unvan }), ...(rozet === true && { rozet }), ...(korsan === true && { korsan }), ...(etiketCoz(etiket) && { etiket }), ...(stilCoz(stil) && { stil }), ...(stilCoz(adStil) && { adStil }),
});
