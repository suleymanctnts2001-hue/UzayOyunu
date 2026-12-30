import type { Destek } from './destek';
import type { Savas } from './savas';

/** Çizimin savaştan okuduğu her şey. Asıl savaş da Yetenekler ekranındaki önizleme de bunu kullanır. */
export function savasGoruntusu(s: Savas, destekler: readonly Destek[]) {
  return {
    dalga: s.dalga,
    dalgaSayisi: s.dalgaSayisi,
    sonuc: s.sonuc,
    destekler,
    destekCanlari: destekler.map((d) => s.destekOrani(d)),
    destekDonusleri: destekler.map((d) => s.destekDonusu(d)),
    destekDonusSuresi: s.destekDonusSuresi,
    can: s.can,
    enCokCan: s.oyuncu.can,
    kalkan: s.kalkan,
    dusmanlar: s.dusmanlar.map(({ id, tip, yuva, can, enCokCan, giris, sersem, yanik, zehir, kalkan, enCokKalkan, cabuk, ucus, nisan, atisaKalan, yaratik: y, korsan, organik: o }) => ({ id, tip, yuva, can, enCokCan, giris, sersem, kalkan, enCokKalkan, cabuk, ucus, nisan, atisaKalan, yanik: { ...yanik }, zehir: { ...zehir }, ...(korsan && { korsan }), ...(o && { organik: { ad: o.ad, hal: o.hal, an: o.an, sure: o.sure, sx: o.sx, sy: o.sy, hx: o.hx, hy: o.hy, akis: o.akis, tohum: o.tohum, hedef: o.hedef, sira: o.sira } }), ...(y && { yaratik: { tur: y.tur, x: y.x, y: y.y, aci: y.aci, ters: y.ters, hal: y.hal, an: y.an, boy: y.boy, vurus: y.vurus } }) })),
    mermiler: s.mermiler.map(({ id, kaynak, hedef, yol, yetenek, dron }) => ({ id, kaynak, hedef, yol, yetenek, dron })),
    bossDurumlari: s.bossDurumlari,
    boss: s.bossGoruntusu,
    oyuncuDurumlari: s.oyuncuDurumlari,
    yetenekler: s.yetenekGoruntusu, etkinSkiller: s.etkinSkiller, isaretli: s.isaretli, dronSayisi: s.dronSayisi,
    guclu: s.guclu,
    kapi: s.kapi?.goruntu ?? null,
  };
}
