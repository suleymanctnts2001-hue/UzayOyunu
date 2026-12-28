import veri from '../veri/ekonomi.json';
import { bolumKazanci, sansliYuvarla, type Kazanc, type Materyal } from './ekonomi';
import { yagmaOrani } from './destek';
import { genelBonus } from './ekipman';
import type { OyunDurumu } from './kayit';
import type { Rastgele } from './rastgele';
import { bolumDalgalari } from './savas';

export interface KapaliKazanc extends Kazanc {
  /** Kazanç sayılan süre, saniye. */
  sure: number;
}

/**
 * Oyun kapalıyken geçen sürenin kazancı: en çok 8 saat (hayat ağacıyla 13), normalin %50'si.
 * Saat geri alınmışsa, süre çok kısaysa ya da henüz bölüm geçilmemişse null döner.
 * Sandık ve boss ilerlemesi vermez.
 */
export function kapaliKazancHesapla(durum: OyunDurumu, simdi: number, rastgele: Rastgele): KapaliKazanc | null {
  const gecen = (simdi - durum.sonZaman) / 1000;
  if (!durum.kararli || !(gecen >= veri.kapali.enAzSaniye)) return null;
  const hayat = genelBonus(durum.hayat, durum.kusanilan[durum.sinif] ?? {});
  const sure = Math.min(gecen, (veri.kapali.enCokSaat + hayat.kapaliSaat) * 3600);
  const { n, sure: bolumSuresi } = durum.kararli;
  const kat = (sure / bolumSuresi) * veri.kapali.oran;
  const tek = bolumKazanci(n, bolumDalgalari(n), durum.reset, hayat, yagmaOrani(durum.destekler, durum.destekSeviye, hayat));
  return {
    sure,
    altin: tek.altin * kat,
    tecrube: tek.tecrube * kat,
    materyal: Object.fromEntries(
      (Object.entries(tek.materyal) as [Materyal, number][]).map(([ad, m]) => [ad, sansliYuvarla(m * kat, rastgele)]),
    ),
  };
}
