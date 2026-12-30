import siniflar from '../veri/siniflar.json';
import veri from '../veri/onizleme.json';
import yetenekVerisi from '../veri/yetenekler.json';
import { alinanHasar, type DusmanTipi, type Ozellikler } from './formuller';
import type { Sinif } from './kayit';
import type { Goruntu, OyunOlayi } from './oyun';
import { rastgeleKur, type Rastgele } from './rastgele';
import { BOSS_YUVASI, OYUNCU, Savas, type Dusman } from './savas';
import { savasGoruntusu } from './savasGoruntusu';
import { agac, aktifTanimi, pasifTuru, yetenekYeri, type Aktif, type Pasif, type SavasYetenekleri, type SinifKurallari, type Usta, type Yetenek } from './yetenek';

interface Gosterim {
  kat?: Partial<Ozellikler>;
  ek?: Partial<Ozellikler>;
  can?: number;
  /** Canın saniyede yenilenen payı. */
  yenileme?: number;
  kalkan?: number;
  kirilgan?: boolean;
  boss?: boolean;
  skill?: boolean;
  vurulur?: boolean;
  sure?: number;
}
export interface OnizlemeKaresi {
  goruntu: Goruntu;
  olaylar: OyunOlayi[];
  /** Pasifin etkisi bu adımda başladı, gemi parlar ve değeri yazılır. */
  basladi: boolean;
}
export interface OnizlemeSecimi {
  sinif: Sinif;
  id: Yetenek;
  seviye: number;
  /** Kullanılan geminin özellikleri. */
  ozellikler: Ozellikler;
  /** Sektörü ve zorluğu belirleyen bölüm. */
  n: number;
}

/** Savunma skilleri can azken kullanılır. Gemiyi koruyan ya da vurana karşılık verenlerde düşmanlar ateş eder. */
const aktifGosterimi = (id: Aktif): Gosterim => {
  const { savunma, hedef, etki } = aktifTanimi(id);
  return { ...(savunma && { can: veri.savunmaCani }), vurulur: savunma || (hedef === 'kendi' && !!etki['yansitma']) || !!etki['azaltma'] };
};

const ILK_KIMLIK = 100;
const ATES_YOK = 1e6;
const kendine = (d: Dusman): Dusman => ({ ...d, yanik: { ...d.yanik }, zehir: { ...d.zehir }, zayif: { ...d.zayif }, cikis: { ...d.cikis } });

/**
 * Tek yeteneğin durmadan yinelenen küçük savaşı. Oyunun `Savas` kurallarını kullanır ama ondan ayrıdır:
 * kendi gemisi, kendi düşmanları ve kendi zarı vardır; kayda, altına ve asıl savaşa dokunmaz.
 * Önce düz ateş, sonra yetenek görünür, sonra baştan başlar.
 */
export class Onizleme {
  private savas!: Savas;
  private gecen = 0;
  private etkide = false;
  /** Külden Doğuş'ta gemi bir kez gerçekten düşer. */
  private dogdu = false;
  private readonly zar: Rastgele = rastgeleKur(7);
  private readonly tur;
  private readonly gosterim: Gosterim;
  private readonly bekleme: number;
  private readonly sure: number;

  constructor(private readonly s: OnizlemeSecimi) {
    this.tur = yetenekYeri(agac(s.sinif), s.id)!.tur;
    this.gosterim = this.tur === 'pasif' ? (veri.pasif as Record<string, Gosterim>)[yetenekVerisi.pasifler[pasifTuru(s.id as Pasif).tur].bonus]!
      : this.tur === 'usta' ? (veri.usta as Record<Usta, Gosterim>)[s.id as Usta]
        : aktifGosterimi(s.id as Aktif);
    this.bekleme = this.tur === 'aktif' ? veri.bekleme : veri.pasifBekleme;
    this.sure = this.gosterim.sure ?? veri.sure;
    this.basaSar();
  }

  private yetenekler(etkili: boolean): SavasYetenekleri {
    const { sinif, id, seviye } = this.s;
    const kurallar = siniflar[sinif].kurallar as SinifKurallari;
    const ilkSkill = this.gosterim.skill ? [{ id: agac(sinif).aktif[0]![0]!, seviye: 1 }] : [];
    if (!etkili) return { kurallar, aktifler: [], usta: null };
    return { kurallar, aktifler: this.tur === 'aktif' ? [{ id: id as Aktif, seviye }] : ilkSkill, usta: this.tur === 'usta' ? (id as Usta) : null };
  }

  private ozellikler(etkili: boolean): Ozellikler {
    const { kat = {}, ek = {}, yenileme = 0 } = etkili ? this.gosterim : {};
    // Yalnızca gösterilen yetenek seçilsin: geminin kaçınması ve kendi yenilemesi sahneyi karıştırmaz.
    const taban = { ...this.s.ozellikler, kacinma: 0, canYenileme: 0 };
    const o = Object.fromEntries(Object.entries(taban).map(([ad, x]) => [ad, x * (kat[ad as keyof Ozellikler] ?? 1) + (ek[ad as keyof Ozellikler] ?? 0)])) as unknown as Ozellikler;
    return { ...o, canYenileme: o.can * yenileme };
  }

  private basaSar(): void {
    this.gecen = 0;
    this.etkide = false;
    this.savas = new Savas(this.s.n, this.ozellikler(false), this.zar, [], this.yetenekler(false));
    const { oyuncu, bolum } = this.savas;
    const { boss, kirilgan, vurulur, can: canOrani = 1 } = this.gosterim;
    const [kalip] = this.savas.dusmanlar;
    const saldiri = (oyuncu.can * veri.dusmanVurusu) / alinanHasar(1, oyuncu.savunma, bolum.n);
    this.savas.dusmanlar = (boss ? veri.bossDalgasi : veri.dalga).map((tip, i) => {
      const can = oyuncu.saldiri * (kirilgan && i < 2 ? veri.kirilganCani : veri.dusmanCani) * (1 + oyuncu.yetenekHasari);
      return {
        ...kendine(kalip!), id: ILK_KIMLIK + i, tip: tip as DusmanTipi, yuva: boss ? BOSS_YUVASI : i, can, enCokCan: can, saldiri,
        giris: 1, atisaKalan: vurulur ? 0.5 + 0.35 * i : ATES_YOK, kalkan: 0, enCokKalkan: 0, cabuk: false,
      };
    });
    this.savas.can = oyuncu.can * canOrani;
  }

  /** Aynı düşmanlarla etkinin sürdüğü savaşa geçilir, yoldaki mermiler korunur. */
  private etkiyiBaslat(): void {
    const onceki = this.savas;
    const oran = onceki.can / onceki.oyuncu.can;
    this.etkide = true;
    this.savas = new Savas(this.s.n, this.ozellikler(true), this.zar, [], this.yetenekler(true));
    this.savas.dusmanlar = onceki.dusmanlar;
    this.savas.mermiler = onceki.mermiler;
    this.savas.can = this.savas.oyuncu.can * oran;
    if (this.gosterim.kalkan) this.savas.kalkan = this.savas.oyuncu.can * this.gosterim.kalkan;
    if (this.tur === 'aktif' && aktifTanimi(this.s.id as Aktif).kosul === 'zehir') for (const d of this.savas.dusmanlar) d.zehir = { kat: 3, kalan: 6, hasar: 0 };
  }

  ilerle(dt: number): OnizlemeKaresi {
    this.gecen += dt;
    if (this.gecen >= this.bekleme + this.sure) this.basaSar();
    const basladi = !this.etkide && this.gecen >= this.bekleme;
    if (basladi) this.etkiyiBaslat();
    const { savas } = this;
    // Düşmanlar bitince sahne boş bekler, yeni dalga gelmez.
    const olaylar = savas.dusmanlar.length > 0 ? savas.ilerle(dt) : [];
    if (basladi) this.dogdu = false;
    this.dogdu ||= olaylar.some((o) => o.tur === 'dogus');
    if (this.s.id !== 'kulden_dogus' || !this.etkide || this.dogdu) savas.can = Math.max(savas.can, savas.oyuncu.can * veri.enAzCan);
    if (savas.dusmanlar.length === 0) savas.mermiler = savas.mermiler.filter((m) => m.kaynak !== OYUNCU);
    return { goruntu: this.goruntu(), olaylar, basladi: basladi && this.tur !== 'aktif' };
  }

  private goruntu(): Goruntu {
    const { n, sinif } = this.s;
    return {
      ...savasGoruntusu(this.savas, []), savasNo: 1, n, sinif, dalga: 0, sonuc: 'suruyor',
      yuvalar: [], seviye: 1, seviyeYolu: 0, altin: 0, sandiklar: { normal: 0, boss: 0 }, sandikDolu: { normal: false, boss: false }, cantaDolu: false,
      terfi: null, bildirimler: { envanter: 0, yetenek: 0, hayat: 0, uretim: 0, dunya: 0, karaDelik: 0, filo: 0, hurdaci: 0 }, menu: { dunya: null, karaDelik: null },
      iz: 0, av: null, korsanIzi: false, korsanKaplamasi: false,
      etkinlik: null,
    };
  }
}
