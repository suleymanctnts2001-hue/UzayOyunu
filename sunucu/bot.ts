import { bolumSeviyesi } from '../src/mantik/esyaSeviyesi';
import { destekBedeli, DESTEKLER } from '../src/mantik/destek';
import { esyaOzellikleri, YUVALAR } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { DAL_DUGUMLERI } from '../src/mantik/hayat';
import { SINIFLAR, yeniDurum, type OyunDurumu, type Sinif } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { resetAcik } from '../src/mantik/reset';
import { birlestirmeAdaylari, seviyeGrubu } from '../src/mantik/uretim';
import { agac, agacAktifleri, agacPasifleri, bosPuan } from '../src/mantik/yetenek';
import siniflar from '../src/veri/siniflar.json';

const TIK = 0.05;
const deger = (e: Parameters<typeof esyaOzellikleri>[0]) => Object.values(esyaOzellikleri(e))[0]!;

/** Arkadaş denemesinde sunucuda oynayan oyuncu. Oyunun gerçek kurallarıyla, gerçek zamanda, rastgele kararlarla oynar. */
export class Bot {
  readonly oyun: Oyun;
  private karar = 0;

  constructor(durum: OyunDurumu | null, tohum: number, simdi: number) {
    const r = (this.r = rastgeleKur(tohum));
    this.oyun = new Oyun(durum ?? yeniDurum(simdi), rastgeleKur(tohum + 1), new YerelKaynak(rastgeleKur(tohum + 2), () => `${simdi}-${Math.floor(r() * 1e12)}`));
    this.oyun.dlcAyarla(SINIFLAR.filter((s) => siniflar[s].dlc)); // Denemede herkese açık
    if (!durum) this.oyun.sinifSec(this.sec(SINIFLAR));
  }
  private readonly r: () => number;
  private sec<T>(liste: readonly T[]): T {
    return liste[Math.floor(this.r() * liste.length)]!;
  }
  private karisik<T>(liste: readonly T[]): T[] {
    return liste.map((x) => [this.r(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  }

  /** Oyun açıkken geçen süre, saniye. */
  async oyna(saniye: number): Promise<void> {
    for (let t = 0; t < saniye; t += TIK) this.oyun.ilerle(TIK);
    this.karar -= saniye;
    if (this.karar > 0) return;
    this.karar = 20 + this.r() * 220; // Oyuncu ana pencereyi arada bir açar
    await this.kararVer();
  }

  async kararVer(): Promise<void> {
    const { oyun, r } = this;
    const { durum, depo } = oyun;
    if (r() < 0.01) oyun.sinifSec(this.sec(SINIFLAR));
    for (const tur of ['boss', 'normal'] as const) while (durum.sandiklar[tur].length > 0 && (await depo.sandikAc(tur)).tamam);
    const sinif: Sinif = durum.sinif;
    for (const yuva of YUVALAR) {
      const takili = durum.kusanilan[sinif]?.[yuva];
      const [iyi] = durum.canta.filter((e) => e.yuva === yuva && e.seviye <= oyun.seviye).sort((a, b) => deger(b) - deger(a));
      if (iyi && (!takili || deger(iyi) > deger(takili))) depo.kusan(iyi.id);
    }
    const son = seviyeGrubu(bolumSeviyesi(durum.enYuksek));
    for (let nadirlik = 0; nadirlik < 5; nadirlik++) {
      const idler = birlestirmeAdaylari(durum.canta, son, nadirlik).slice(0, 9).map((e) => e.id);
      if (idler.length === 9) await depo.birlestir(idler);
    }
    if (depo.cantaDolu || r() < 0.2) {
      for (const e of [...durum.canta]) if (depo.cantaDolu || seviyeGrubu(e.seviye) < son - 1) await depo.parcala(e.id);
    }

    const y = oyun.yetenek;
    const aktifler = agacAktifleri(agac(sinif));
    while (bosPuan(y, oyun.seviye) > 0 && this.karisik([...aktifler, ...agacPasifleri(agac(sinif))]).some((id) => oyun.yetenekArtir(id).tamam));
    for (let i = 0; i < oyun.acikYuva; i++) {
      const bos = aktifler.filter((id) => y.puan[id] && !y.yuvalar.includes(id));
      if (!y.yuvalar[i] && bos.length) oyun.yetenekKusan(i, this.sec(bos));
    }
    oyun.dugumAl('kok');
    for (const d of this.karisik(DAL_DUGUMLERI)) oyun.dugumAl(d.id);
    const destek = this.sec(DESTEKLER);
    if (durum.altin > 1.5 * destekBedeli(durum.destekSeviye[destek]).altin) oyun.destekGelistir(destek);
    if (resetAcik(durum) && r() < 0.05) await oyun.resetle();
  }
}
