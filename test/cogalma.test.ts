import { describe, expect, it } from 'vitest';
import { bolumSeviyesi, sandikSeviyesi } from '../src/mantik/esyaSeviyesi';
import { KARTLAR } from '../src/mantik/ekonomi';
import type { Esya, SandikTuru, Yuva } from '../src/mantik/esya';
import { YUVALAR } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { kayitCoz, SINIFLAR, yeniDurum, type OyunDurumu } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur, type Rastgele } from '../src/mantik/rastgele';
import { SahteSteam, sahteDurumCoz } from '../src/mantik/sahteSteam';
import { cekilebilir, defterCoz, SteamCekme, yeniDefter } from '../src/mantik/steamCekme';
import { cesitBul } from '../src/mantik/steamTanim';
import { birlestirmeAdaylari, seviyeGrubu } from '../src/mantik/uretim';

/** Rastgele binlerce işlem: hiçbir eşya kaybolmaz ya da çoğalmaz. Tohumlar sabittir, hata her seferinde aynı yerde çıkar. */
const hepsi = (d: OyunDurumu): Esya[] => [...d.canta, ...d.ozelDepo.flatMap((e) => e ?? []), ...Object.values(d.kusanilan).flatMap((k) => Object.values(k))];
const bir = <T>(liste: readonly T[], r: Rastgele): T | undefined => liste[Math.floor(r() * liste.length)];

/** Her an doğru olması gerekenler. */
function saglam({ durum, depo }: Oyun): void {
  const idler = hepsi(durum).map((e) => e.id);
  expect(new Set(idler).size).toBe(idler.length);
  const gozler = durum.canta.filter((e) => !e.zincir).map((e) => e.goz);
  expect(gozler.every((g) => Number.isInteger(g) && g! >= 0)).toBe(true);
  expect(new Set(gozler).size).toBe(gozler.length);
  expect(gozler.length).toBeLessThanOrEqual(depo.cantaYeri);
  expect(durum.ozelDepo.length).toBe(4);
  expect(durum.altin).toBeGreaterThanOrEqual(0);
  for (const n of Object.values(durum.materyal)) expect(n).toBeGreaterThanOrEqual(0);
}

describe('rastgele işlemler', () => {
  for (const tohum of [1, 2, 3, 4]) {
    it(`oyun içi, 3000 işlem (tohum ${tohum})`, async () => {
      const r = rastgeleKur(tohum);
      let no = 0;
      const ac = (d: OyunDurumu) => {
        const o = new Oyun(d, rastgeleKur(tohum + 50 + no), new YerelKaynak(rastgeleKur(tohum + 90 + no), () => `s${no++}`));
        o.depo.ozelDepoAcik = true;
        return o;
      };
      let oyun = ac({ ...yeniDurum(0), altin: 1e9, enYuksek: 149, tecrube: { avci: 3e6, bombaci: 2e4 }, otomatikAcma: false });
      const yapilan: Record<string, number> = {};
      for (let i = 0; i < 3000; i++) {
        const { depo, durum } = oyun;
        const once = hepsi(durum).map((e) => e.id);
        const sandik = () => durum.sandiklar.normal.length + durum.sandiklar.boss.length;
        const onceSandik = sandik();
        const id = bir(once, r) ?? 'yok';
        const ad = bir(['sandikAc', 'sandikAc', 'sandikAc', 'kusan', 'cikar', 'tasi', 'depoyaKoy', 'depodanAl', 'kilitle', 'parcala', 'birlestir', 'birlestir', 'kartBas', 'sirala', 'sinif', 'kapat'] as const, r)!;
        /** Beklenen değişim: giden kimlikler ve gelen eşya sayısı. */
        let giden: string[] = [];
        let gelen = 0;
        let acilan = 0;
        let tamam = true;
        // İşlem sürerken ikinci bir istek gelir, hiçbiri kabul edilmemelidir
        const arada = () => expect([depo.cikar('zirh').tamam, depo.depoyaKoy(id).tamam, depo.depodanAl(id).tamam, depo.kusan(id).tamam]).toEqual([false, false, false, false]);
        if (ad === 'sandikAc') {
          const tur: SandikTuru = r() < 0.5 ? 'normal' : 'boss';
          durum.sandiklar[tur].push(sandikSeviyesi(tur, Math.floor(r() * 3), r));
          const islem = Promise.all([depo.sandikAc(tur), depo.sandikAc(tur)]);
          arada();
          const [a, b] = await islem;
          expect(b.tamam).toBe(false);
          tamam = a.tamam;
          gelen = acilan = Number(a.tamam);
          acilan -= 1; // Yukarıda konan
        } else if (ad === 'parcala') {
          const s = depo.parcala(id, id);
          arada();
          const a = await s;
          tamam = a.tamam;
          if (a.tamam) giden = [id];
        } else if (ad === 'birlestir') {
          const nadirlik = Math.floor(r() * 5);
          const idler = birlestirmeAdaylari(durum.canta, seviyeGrubu(r() < 0.5 ? 1 : 5), nadirlik).slice(0, 9).map((e) => e.id);
          const [a, b] = await Promise.all([depo.birlestir(idler, r() < 0.3 ? 'motor' : null), depo.birlestir(idler)]);
          expect(b.tamam).toBe(false);
          tamam = a.tamam;
          if (a.tamam) [giden, gelen] = [idler, Number(!!a.esya)];
        } else if (ad === 'kartBas') {
          for (const ad of KARTLAR) durum.materyal[ad] = 1;
          tamam = (await depo.kartBas(id, true)).tamam;
        } else if (ad === 'sinif') tamam = oyun.sinifSec(bir(SINIFLAR, r)!).tamam;
        else if (ad === 'kapat') oyun = ac(kayitCoz(JSON.stringify(durum)));
        else {
          const goz = Math.floor(r() * (depo.cantaYeri + 2)) - 1;
          tamam = {
            kusan: () => depo.kusan(id), cikar: () => depo.cikar(bir(YUVALAR, r) as Yuva, r() < 0.5 ? goz : undefined), tasi: () => depo.tasi(id, goz),
            depoyaKoy: () => depo.depoyaKoy(id, r() < 0.5 ? Math.floor(r() * 5) : undefined), depodanAl: () => depo.depodanAl(id, r() < 0.5 ? goz : undefined),
            kilitle: () => depo.kilitle(id, r() < 0.2), sirala: () => depo.sirala(bir(['guc', 'seviye', 'nadirlik'] as const, r)!),
          }[ad]().tamam;
        }
        if (tamam) yapilan[ad] = (yapilan[ad] ?? 0) + 1;
        const son = hepsi(oyun.durum).map((e) => e.id);
        const kalan = once.filter((x) => !giden.includes(x));
        expect(kalan.filter((x) => !son.includes(x)), `${i}. ${ad}: kaybolan`).toEqual([]);
        expect(son.length, `${i}. ${ad}: adet`).toBe(kalan.length + gelen);
        expect(oyun.durum.sandiklar.normal.length + oyun.durum.sandiklar.boss.length).toBe(onceSandik - acilan);
        saglam(oyun);
      }
      expect(Object.keys(yapilan).length, JSON.stringify(yapilan)).toBe(13); // Her işlem en az bir kez başarılı oldu
    });

    it(`Steam'e çekme, geri alma, kopma ve kapanma, 1500 işlem (tohum ${tohum})`, async () => {
      const r = rastgeleKur(tohum + 700);
      const ADET = 24;
      let an = 1e12;
      let dakika = 1e5;
      const steam = new SahteSteam(sahteDurumCoz(null), () => dakika, () => true, () => {}, () => an);
      let kayit = '';
      let defter = JSON.stringify(yeniDefter());
      let oyun!: Oyun;
      let cek!: SteamCekme;
      const kaydet = () => { kayit = JSON.stringify(oyun.durum); };
      const ac = () => {
        oyun = new Oyun(kayitCoz(kayit), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
        oyun.depo.ozelDepoAcik = true;
        cek = oyun.steam = new SteamCekme(oyun.durum, oyun.depo, steam, defterCoz(JSON.parse(defter)), (d) => { defter = JSON.stringify(d); return true; }, kaydet);
      };
      kayit = JSON.stringify({ ...yeniDurum(0), otomatikAcma: false, tecrube: { avci: 3e6 } });
      ac();
      for (let i = 0; i < ADET; i++) oyun.durum.canta.push({ id: `e${i}`, goz: i, yuva: 'motor', model: 'motor', seviye: 10, nadirlik: 3 + (i % 4), set: 'nova', satilabilir: true });
      kaydet();
      const steamde = () => steam.d.kalemler.filter((x) => cesitBul(x.tanim));
      const sayac = { cek: 0, al: 0, kopma: 0 };
      for (let i = 0; i < 1500; i++) {
        an += r() * 24 * 3600_000;
        dakika += r() * 60;
        steam.kesik = r() < 0.05;
        if (r() < 0.12) { steam.aksilik = r() < 0.5 ? 'once' : 'sonra'; sayac.kopma++; }
        const id = bir(hepsi(oyun.durum), r)?.id ?? 'yok';
        const zar = r();
        if (zar < 0.3) {
          const e = bir(oyun.durum.canta.filter(cekilebilir), r);
          if (e && (await cek.cek([e.id])).tamam) sayac.cek++;
        } else if (zar < 0.55) {
          const k = bir(cek.goruntu().esyalar.filter((x) => r() < 0.1 || x.acilis <= an), r); // Arada erken de istenir
          if (k && (await cek.oyunaAl(k.no)).tamam) sayac.al++;
        } else if (zar < 0.65) await cek.sirayiIsle();
        else if (zar < 0.8) await cek.esitle();
        else if (zar < 0.86) oyun.depo.kusan(id);
        else if (zar < 0.9) oyun.depo.cikar('motor');
        else if (zar < 0.94) oyun.depo.depoyaKoy(id);
        else if (zar < 0.97) oyun.depo.depodanAl(id);
        else ac(); // Son kayıttan bu yana olan kaybolur, elektrik kesilmiş gibi
        saglam(oyun);
        if (i % 25 === 24) {
          // Bağlantı gelince defter kapanır, hesap tutar
          steam.kesik = false;
          steam.aksilik = null;
          for (let k = 0; k < 3; k++) await cek.esitle();
          const oyunda = hepsi(oyun.durum).filter((e) => !e.zincir).length;
          expect(oyunda + steamde().length, `${i}. işlemden sonra`).toBe(ADET);
          expect(hepsi(oyun.durum).filter((e) => e.zincir).length).toBe(steamde().length);
        }
      }
      expect(Math.min(sayac.cek, sayac.al, sayac.kopma), JSON.stringify(sayac)).toBeGreaterThan(50);
    });
  }
});

it('sandık hiçbir zaman düştüğü bölümden yüksek seviyede olmaz: Normal Güneş açılmadan Sv 50 çıkmaz', () => {
  const r = rastgeleKur(9);
  for (let n = 0; n < 150; n++) {
    for (const tur of ['normal', 'boss'] as const) for (let i = 0; i < 40; i++) expect(sandikSeviyesi(tur, n, r)).toBeLessThanOrEqual(bolumSeviyesi(n));
  }
  expect([79, 80].map(bolumSeviyesi)).toEqual([45, 50]);
});
