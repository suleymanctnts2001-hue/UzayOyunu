import profil from '../veri/gelisimProfili.json';
import { SEKTOR_BOLUMU } from './bolum';
import { seviyeOzellikleri, type Ozellikler } from './formuller';

/** GEÇİCİ: seviye ve eşya sistemi gelene kadar, `n`. bölüme ulaşan oyuncunun beklenen gücü. */
export function beklenenSeviye(n: number): number {
  const sektor = Math.floor(n / SEKTOR_BOLUMU);
  const bas = sektor === 0 ? profil.ilkSeviye : profil.sektorSonuSeviye[sektor - 1]!;
  const son = profil.sektorSonuSeviye[sektor]!;
  return Math.round(bas + ((son - bas) * (n % SEKTOR_BOLUMU)) / (SEKTOR_BOLUMU - 1));
}

export function beklenenOzellikler(temel: Ozellikler, n: number): Ozellikler {
  const o = seviyeOzellikleri(temel, beklenenSeviye(n));
  const carpan = (profil.sektorSonuModulCarpani * n) / (SEKTOR_BOLUMU - 1);
  return {
    ...o,
    saldiri: o.saldiri + profil.modul.saldiri * carpan,
    can: o.can + profil.modul.can * carpan,
    savunma: o.savunma + profil.modul.savunma * carpan,
    canYenileme: o.canYenileme + profil.modul.canYenileme * carpan,
  };
}
