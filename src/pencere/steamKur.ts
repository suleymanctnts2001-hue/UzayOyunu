import { join } from 'node:path';
import { app } from 'electron';
import type { Oyun } from '../mantik/oyun';
import { defterCoz, SteamCekme, type SteamBaglantisi } from '../mantik/steamCekme';
import { oku, saglamYaz } from './kucukKayit';
// #gelistirici
import { SahteSteam, sahteDurumCoz } from '../mantik/sahteSteam';
// #son

/** Steam envanterini baştan sona okuma aralığı, ms. */
const ESITLEME = 5 * 60_000;
const SIRA = 60_000;

/** Steam'e Çek'in bağlandığı tek yer. AppID gelince gerçek `SteamBaglantisi` burada kurulur, o zamana kadar satış sürümünde kapalıdır. */
export function steamKur(oyun: Oyun, kaydet: () => void, kayitDurdu: () => boolean, dlcVar: () => boolean): void {
  let baglanti: SteamBaglantisi | null = null;
  let simdi: () => number = Date.now;
  let ad = 'steam_defteri.json';
  // #gelistirici
  const sahteDosya = join(app.getPath('userData'), 'sahte_steam.json');
  const sahte = new SahteSteam(oku(sahteDosya, sahteDurumCoz), () => oyun.durum.sayac.oynanan / 60, dlcVar, () => kayitDurdu() || saglamYaz(sahteDosya, sahte.d));
  oyun.sahteSteam = sahte;
  baglanti = sahte;
  simdi = sahte.simdi;
  ad = 'sahte_steam_defteri.json'; // Gerçek deftere karışmasın
  // #son
  if (!baglanti) return;
  const dosya = join(app.getPath('userData'), ad);
  const steam = (oyun.steam = new SteamCekme(oyun.durum, oyun.depo, baglanti, oku(dosya, defterCoz),
    (d) => kayitDurdu() || saglamYaz(dosya, d), kaydet, simdi, () => oyun.gucuYenile()));
  const esitle = () => void steam.esitle();
  setTimeout(esitle, 3000);
  setInterval(esitle, ESITLEME);
  setInterval(() => void steam.sirayiIsle().then(() => (steam.belirsiz ? steam.esitle() : undefined)), SIRA);
}
