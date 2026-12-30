import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Esya } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { SahteSteam, sahteDurumCoz } from '../src/mantik/sahteSteam';
import { cekilebilir, defterCoz, SteamCekme, yeniDefter } from '../src/mantik/steamCekme';
import { cesitBul, cesittenEsya, steamCesitleri, steamNo } from '../src/mantik/steamTanim';
// Terfi oyunda kapalı, kuralları açıldığı güne kadar burada denenir.
vi.mock('../src/veri/ekonomi.json', async (asil) => { const e = await asil<{ default: object }>(); return { ...e, terfiAcik: true, default: { ...e.default, terfiAcik: true } }; });


const SAAT = 3600_000;
const esya = (id: string, ek: Partial<Esya> = {}): Esya => ({ id, yuva: 'motor', model: 'motor', seviye: 10, nadirlik: 3, set: 'nova', satilabilir: true, ...ek });
/** Kapanıp yeniden açılan bilgisayar: kayıt ve defter metin olarak saklanır. */
class Dunya {
  an = 1_000_000_000;
  dakika = 60;
  dlc = false;
  steam = new SahteSteam(sahteDurumCoz(null), () => this.dakika, () => this.dlc, () => {}, () => this.an);
  kayit = JSON.stringify(yeniDurum(0));
  defter = JSON.stringify(yeniDefter());
  defterBozuk = false;
  oyun!: Oyun;
  cek!: SteamCekme;
  ac(kayit = this.kayit) {
    this.oyun = new Oyun(kayitCoz(kayit), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    this.oyun.depo.ozelDepoAcik = this.dlc;
    this.cek = this.oyun.steam = new SteamCekme(this.oyun.durum, this.oyun.depo, this.steam, defterCoz(JSON.parse(this.defter)),
      (d) => { if (this.defterBozuk) return false; this.defter = JSON.stringify(d); return true; }, () => this.kaydet());
  }
  /** Geri alma süresi dolar. */
  haftaGecsin() { this.an += 7 * 24 * SAAT; }
  /** Steam'de görünmeyen eşyanın bekleme süresi dolar. */
  async gitsin() { for (let i = 0; i < 3; i++) { await this.cek.esitle(); if (i === 1) this.an += 3 * 24 * SAAT; } }
  kaydet() { this.kayit = JSON.stringify(this.oyun.durum); }
  koy(...e: Esya[]) { this.oyun.durum.canta.push(...e); this.oyun.depo.duzelt(); this.kaydet(); }
  get canta() { return this.oyun.durum.canta; }
  bul(id: string) { return this.canta.find((e) => e.id === id); }
  /** Steam'de duran, hak olmayan eşyalar. */
  get steamde() { return this.steam.d.kalemler.filter((x) => cesitBul(x.tanim)); }
  /** Oyunda kullanılabilen + Steam'de duran: hep aynı kalmalı. */
  get toplam() { return this.canta.filter((e) => !e.zincir).length + this.steamde.length; }
  async hepsi(...idler: string[]) {
    const s = await this.cek.cek(idler);
    for (let i = 0; i < idler.length; i++) { this.dakika++; await this.cek.sirayiIsle(); }
    return s;
  }
}
let w: Dunya;
beforeEach(() => { w = new Dunya(); w.ac(); });

describe('neler çekilir', () => {
  it('yalnız kart basılmamış, zincirsiz, üretilmemiş Epik ve üstü', () => {
    expect([2, 3, 4, 5, 6].map((nadirlik) => cekilebilir(esya('a', { nadirlik })))).toEqual([false, true, true, true, true]);
    expect(cekilebilir(esya('a', { satilabilir: false }))).toBe(false);
    expect(cekilebilir(esya('a', { ekler: [{ ad: 'altin', deger: 0.03 }] }))).toBe(false);
    expect(cekilebilir(esya('a', { zincir: { no: '1' } }))).toBe(false);
  });
  it('her çeşit numarasından geri bulunur ve eşyası aynıdır', () => {
    for (const c of steamCesitleri()) {
      expect(cesitBul(steamNo(c)!)).toEqual(c);
      expect(steamNo(cesittenEsya('a', c))).toBe(steamNo(c));
    }
  });
});

describe('çekme', () => {
  it('4 Kozmik bir haftada çekilir, 5. yuva yoktur, 7 gün sonra açılır', async () => {
    w.koy(...['a', 'b', 'c', 'd', 'e'].map((id) => esya(id, { nadirlik: 6 })));
    expect(await w.cek.cek(['a', 'b', 'c', 'd', 'e'])).toMatchObject({ hata: 'hata.steamYuva' });
    expect(await w.hepsi('a', 'b', 'c', 'd')).toEqual({ tamam: true });
    expect([w.steamde.length, w.toplam]).toEqual([4, 5]);
    expect(await w.cek.cek(['e'])).toMatchObject({ hata: 'hata.steamYuva' });
    w.an += 7 * 24 * SAAT + 1;
    await w.hepsi('e');
    expect(w.steamde.length).toBe(5);
  });
  it('yuva, eşya satılsa da 7 gün kilitli kalır', async () => {
    w.koy(...['a', 'b', 'c', 'd', 'e'].map((id) => esya(id)));
    await w.hepsi('a', 'b', 'c', 'd');
    w.steam.dene('sat');
    await w.gitsin();
    expect(w.canta.length).toBe(4);
    expect(await w.cek.cek(['e'])).toMatchObject({ hata: 'hata.steamYuva' });
  });
  it('çekilen eşya 7 gün geri alınamaz; önce Steam siler, sonra oyuna gelir', async () => {
    w.koy(esya('a'));
    await w.hepsi('a');
    const { no } = w.bul('a')!.zincir!;
    const acilis = w.an + 7 * 24 * SAAT;
    expect(w.cek.goruntu().esyalar).toMatchObject([{ no, acilis }]);
    w.an = acilis - 1;
    w.ac(); // Yeniden açmak süreyi değiştirmez
    await w.cek.esitle();
    expect(await w.cek.oyunaAl(no)).toEqual({ tamam: false, hata: 'hata.steamErken' });
    expect([w.steamde.length, w.bul('a')!.zincir?.no]).toEqual([1, no]);
    w.an = acilis;
    const { takas } = w.steam;
    w.steam.takas = async () => null; // Steam silmezse oyuna gelmez
    expect(await w.cek.oyunaAl(no)).toMatchObject({ hata: 'hata.steamRet' });
    expect([w.steamde.length, w.bul('a')!.zincir?.no]).toEqual([1, no]);
    w.steam.takas = takas;
    w.steam.aksilik = 'once'; // Kopma süreyi baştan başlatmaz
    await w.cek.oyunaAl(no);
    await w.cek.esitle();
    expect(await w.cek.oyunaAl(no)).toMatchObject({ tamam: true, esya: { id: 'a' } });
    expect([w.steamde.length, w.bul('a')!.zincir, w.toplam]).toEqual([0, undefined, 1]);
  });
  it('oyun kurcalanıp yuvalar boşaltılsa da Steam haftada 4 verir', async () => {
    w.koy(...['a', 'b', 'c', 'd', 'e'].map((id) => esya(id)));
    await w.hepsi('a', 'b', 'c', 'd');
    w.defter = JSON.stringify({ ...JSON.parse(w.defter), yuvalar: [] });
    w.ac();
    await w.hepsi('e');
    expect([w.steamde.length, w.cek.goruntu().hatalar['e'], w.cek.goruntu().sira]).toEqual([4, 'hata.steamHak', ['e']]);
    w.an += 7 * 24 * SAAT; // Hak gelince sıradaki kendiliğinden gider
    await w.cek.sirayiIsle();
    expect([w.steamde.length, w.cek.goruntu().sira]).toEqual([5, []]);
  });
  it('Özel Depo 2 yuva daha açar, sahipliği Steam denetler', async () => {
    const idler = ['a', 'b', 'c', 'd', 'e', 'f'];
    w.koy(...idler.map((id) => esya(id)));
    w.oyun.depo.ozelDepoAcik = true; // Oyunda açık gösterilse de DLC yok
    await w.hepsi(...idler);
    expect([w.steamde.length, w.cek.goruntu().hatalar['e']]).toEqual([4, 'hata.steamDlc']);
    w.dlc = true;
    await w.hepsi('e', 'f');
    expect(w.steamde.length).toBe(6);
  });
  it('yüksek seviye oyun süresi belgesi ister, belge harcanmaz', async () => {
    w.koy(esya('a', { seviye: 35 }), esya('b', { seviye: 50 }), esya('c', { seviye: 95 }));
    await w.hepsi('a');
    expect([w.steamde.length, w.cek.goruntu().hatalar['a']]).toEqual([0, 'hata.steamSure']);
    w.dakika = 30 * 60;
    await w.hepsi('a', 'b', 'c');
    expect([w.steamde.length, w.cek.goruntu().hatalar['c']]).toEqual([2, 'hata.steamSure']);
    w.dakika = 120 * 60;
    await w.hepsi('c');
    expect(w.steamde.length).toBe(3);
  });
});

describe('zincir', () => {
  it('Steam\'deki eşya çantada yer tutmaz, geri çekmek için boş yer gerekir', async () => {
    const { depo } = w.oyun;
    w.koy(...Array.from({ length: depo.cantaYeri }, (_, i) => esya(`x${i}`)));
    expect(depo.cantaDolu).toBe(true);
    await w.hepsi('x5');
    expect([depo.cantaDolu, w.bul('x5')!.goz]).toEqual([false, undefined]);
    w.haftaGecsin();
    const { no } = w.bul('x5')!.zincir!;
    w.koy(esya('y'));
    expect(w.bul('y')!.goz).toBe(5);
    expect(await w.cek.oyunaAl(no)).toMatchObject({ hata: 'hata.cantaDolu' });
    await depo.parcala('y');
    expect(await w.cek.oyunaAl(no)).toMatchObject({ tamam: true });
    expect([w.bul('x5')!.goz, w.canta.length]).toEqual([5, depo.cantaYeri]);
    await w.hepsi('x6');
    w.steam.kesik = true; // Bağlantı yokken de Steam'e Çek ekranında durur
    w.ac();
    expect(w.cek.goruntu().esyalar.map((x) => x.id)).toEqual(['x6']);
  });
  it('hiçbir işlem zincirli eşyaya dokunamaz', async () => {
    w.koy(esya('a'), ...Array.from({ length: 9 }, (_, i) => esya(`x${i}`, { seviye: 1 })));
    await w.hepsi('a');
    const { depo, durum } = w.oyun;
    depo.ozelDepoAcik = true;
    durum.tecrube.avci = 1e9;
    durum.materyal.kartEfsanevi = 5;
    const z = { tamam: false, hata: 'hata.zincirli' };
    expect([depo.kusan('a'), depo.tasi('a', 50), depo.depoyaKoy('a')]).toEqual([z, z, z]);
    expect([await depo.parcala('a'), await depo.kartBas('a', true)]).toEqual([z, z]);
    depo.sirala('guc');
    expect(w.bul('a')!.goz).toBeUndefined();
    expect(durum.canta.flatMap((e) => e.goz ?? []).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const altin = durum.altin;
    durum.yenilenBosslar = [149];
    expect(await w.oyun.resetle()).toMatchObject({ tamam: true });
    expect(durum.canta.map((e) => e.id)).toEqual(['a']);
    expect(durum.altin).toBeGreaterThan(altin);
  });
  it('kayıtta kalır', async () => {
    w.koy(esya('a'));
    await w.hepsi('a');
    w.ac();
    expect(w.bul('a')).toMatchObject({ zincir: { no: w.steamde[0]!.no } });
  });
});

describe('aksilikler: eşya ne kaybolur ne çoğalır', () => {
  it('Steam reddederse eşya olduğu gibi kalır, alınmış hak sonra kullanılır', async () => {
    w.koy(esya('a'));
    const takas = w.steam.takas;
    w.steam.takas = async () => null;
    await w.cek.cek(['a']);
    expect([w.bul('a')!.zincir, w.cek.goruntu().hatalar['a'], w.toplam]).toEqual([undefined, 'hata.steamRet', 1]);
    w.steam.takas = takas;
    await w.cek.cek(['a']); // Yeni hak düşmez, eldeki kullanılır
    expect([w.steamde.length, w.toplam, Object.values(w.steam.d.dusen).flat().length]).toEqual([1, 1, 1]);
  });
  for (const ne of ['once', 'sonra'] as const) {
    it(`takas sırasında kopma (${ne}): eşya kilitli bekler, sonra doğrusu bulunur`, async () => {
      w.koy(esya('a'), esya('b'));
      const { takas } = w.steam;
      w.steam.takas = (...x) => { w.steam.aksilik = ne; return takas(...x); };
      await w.cek.cek(['a']);
      expect(w.bul('a')!.zincir).toEqual({ no: '' });
      expect(await w.oyun.depo.parcala('a')).toMatchObject({ hata: 'hata.zincirli' });
      w.steam.takas = takas;
      w.ac(); // Bu sırada oyun da kapandı
      w.steam.kesik = true;
      await w.cek.esitle();
      expect(w.bul('a')!.zincir).toEqual({ no: '' }); // Bağlantı yokken karar verilmez
      w.steam.kesik = false;
      await w.cek.esitle();
      expect([!!w.bul('a')!.zincir?.no, w.steamde.length, w.toplam, w.cek.belirsiz]).toEqual([ne === 'sonra', ne === 'sonra' ? 1 : 0, 2, false]);
      expect(w.cek.goruntu().yuvalar.filter(Boolean).length).toBe(ne === 'sonra' ? 1 : 0);
    });
    it(`geri alırken kopma (${ne})`, async () => {
      w.koy(esya('a'));
      await w.hepsi('a');
      const { no } = w.bul('a')!.zincir!;
      w.haftaGecsin();
      w.steam.aksilik = ne;
      expect(await w.cek.oyunaAl(no)).toMatchObject({ hata: 'hata.steamBelirsiz' });
      w.ac();
      await w.cek.esitle();
      expect([!!w.bul('a')!.zincir, w.canta.length, w.toplam]).toEqual([ne === 'once', 1, 1]);
    });
    it(`pazardan alınanı oyuna alırken kopma (${ne})`, async () => {
      w.steam.dene('pazardan');
      await w.cek.esitle();
      const { no, acilis } = w.cek.goruntu().esyalar[0]!;
      expect(acilis).toBe(0); // Pazardan alınanda bekleme yok
      w.steam.aksilik = ne;
      await w.cek.oyunaAl(no);
      w.ac();
      await w.cek.esitle();
      expect(w.toplam).toBe(1);
      if (ne === 'once') await w.cek.oyunaAl(no);
      await w.cek.esitle();
      expect([w.canta.length, w.steamde.length]).toEqual([1, 0]);
    });
  }
  it('her adımda kapansa da sonuç doğrudur', async () => {
    // Defterin her yazılışında o anki disk hâli saklanır, oyun oradan yeniden açılır
    const anlar: { kayit: string; defter: string; steam: string }[] = [];
    w.koy(esya('a'));
    const al = () => anlar.push({ kayit: w.kayit, defter: w.defter, steam: JSON.stringify(w.steam.d) });
    const { takas, tuket, hakIste } = w.steam;
    w.steam.hakIste = async (...x) => { al(); const s = await hakIste(...x); al(); return s; };
    w.steam.takas = async (...x) => { al(); const s = await takas(...x); al(); return s; };
    w.steam.tuket = async (...x) => { al(); const s = await tuket(...x); al(); return s; };
    await w.hepsi('a');
    al();
    w.haftaGecsin();
    await w.cek.oyunaAl(w.bul('a')!.zincir!.no);
    al();
    expect(anlar.length).toBe(10);
    for (const an of anlar) {
      const v = new Dunya();
      Object.assign(v, { kayit: an.kayit, defter: an.defter, an: w.an, dakika: w.dakika });
      v.steam = new SahteSteam(JSON.parse(an.steam), () => v.dakika, () => false, () => {}, () => v.an);
      v.ac();
      await v.cek.esitle();
      expect([v.toplam, v.canta.length, v.cek.belirsiz]).toEqual([1, 1, false]);
    }
  });
  it('geri çekme yarıda kalmışken eşya satılırsa oyunda ikincisi çıkmaz', async () => {
    w.koy(esya('a'));
    await w.hepsi('a');
    w.haftaGecsin();
    w.steam.aksilik = 'once';
    await w.cek.oyunaAl(w.bul('a')!.zincir!.no);
    w.steam.dene('sat'); // Oyun kapalıyken sattı: eşya Steam'de yok, ama fiş de yok
    w.ac();
    await w.gitsin();
    await w.gitsin();
    expect([w.canta.length, w.steam.d.kalemler.length]).toEqual([0, 0]);
  });
  it('fiş bir kez kullanılır ve tüketilir; tüketilemezse zararsızdır', async () => {
    w.koy(esya('a'), esya('b'));
    await w.hepsi('a', 'b');
    w.haftaGecsin();
    const { tuket } = w.steam;
    w.steam.tuket = async () => { throw new Error('koptu'); };
    await w.cek.oyunaAl(w.bul('a')!.zincir!.no);
    expect([w.bul('a')!.zincir, w.steam.d.kalemler.filter((x) => x.tanim === 24).length]).toEqual([undefined, 1]);
    w.steam.aksilik = 'once';
    await w.cek.oyunaAl(w.bul('b')!.zincir!.no); // Eski fiş bunun sayılmaz
    w.ac();
    await w.cek.esitle();
    expect([!!w.bul('b')!.zincir, w.toplam]).toEqual([true, 2]);
    w.steam.tuket = tuket;
    await w.cek.esitle();
    expect(w.steam.d.kalemler.filter((x) => x.tanim === 24)).toEqual([]);
  });
  it('eski kayda dönülünce çekilmiş eşya geri kazanılmaz, geri alınmış eşya silinmez', async () => {
    w.koy(esya('a'), esya('b'), esya('c'));
    const once = w.kayit;
    await w.hepsi('a', 'b');
    const zincirli = w.kayit;
    w.ac(once);
    await w.cek.esitle();
    expect([!!w.bul('a')!.zincir, !!w.bul('b')!.zincir, w.toplam]).toEqual([true, true, 3]);
    w.haftaGecsin();
    await w.cek.oyunaAl(w.bul('a')!.zincir!.no);
    w.ac(zincirli);
    await w.cek.esitle();
    await w.cek.esitle();
    expect([w.bul('a')!.zincir, w.toplam]).toEqual([undefined, 3]);
    w.steam.dene('sat');
    await w.gitsin();
    w.ac(once); // Satılmış eşya eski kayıttan dönmez
    await w.cek.esitle();
    expect([w.bul('b'), w.canta.length]).toEqual([undefined, 2]);
  });
  it('defter yazılamıyorsa Steam’e gidilmez', async () => {
    w.koy(esya('a'));
    w.defterBozuk = true;
    await w.cek.cek(['a']);
    expect([w.bul('a')!.zincir, w.steamde.length, w.cek.goruntu().hatalar['a']]).toEqual([undefined, 0, 'hata.steamDefter']);
  });
});

describe('satış ve pazar', () => {
  it('satılan ancak iki tam okumada yoksa silinir, eksik listede asla', async () => {
    w.koy(esya('a'));
    await w.hepsi('a');
    w.steam.dene('sat');
    w.steam.eksik = true;
    for (let i = 0; i < 5; i++) await w.cek.esitle();
    w.steam.eksik = false;
    w.steam.kesik = true;
    for (let i = 0; i < 5; i++) await w.cek.esitle();
    w.steam.kesik = false;
    await w.cek.esitle();
    expect(w.canta.length).toBe(1);
    await w.cek.esitle();
    expect(w.cek.goruntu().esyalar).toMatchObject([{ id: 'a', gorunmez: true }]); // İlanda olabilir, bekler
    w.an += 3 * 24 * SAAT - 1;
    await w.cek.esitle();
    expect(w.canta.length).toBe(1);
    w.an++;
    await w.cek.esitle();
    expect([w.canta.length, w.cek.goruntu().haber?.cesit.model, w.cek.goruntu().esyalar.length]).toEqual([0, 'motor', 0]);
  });
  it('ilandan dönen eşya aynı değerlerle geri alınır', async () => {
    w.koy(esya('a', { set: 'titan', nadirlik: 5 }));
    await w.hepsi('a');
    const [ilan] = w.steamde;
    w.steam.dene('sat');
    await w.gitsin();
    w.steam.d.kalemler.push(ilan!);
    await w.cek.esitle();
    expect(w.cek.goruntu().esyalar).toMatchObject([{ no: ilan!.no, id: null }]);
    expect(await w.cek.oyunaAl(ilan!.no)).toMatchObject({ hata: 'hata.steamErken' }); // İlan verip iptal etmek süreyi atlatmaz
    w.haftaGecsin();
    await w.cek.oyunaAl(ilan!.no);
    expect(w.canta).toMatchObject([{ model: 'motor', seviye: 10, nadirlik: 5, set: 'titan', satilabilir: true }]);
    await w.cek.esitle();
    expect(w.canta.length).toBe(1);
  });
  it('pazardan alınan için boş göz gerekir', async () => {
    w.koy(...Array.from({ length: w.oyun.depo.cantaYeri }, (_, i) => esya(`x${i}`)));
    w.steam.dene('pazardan');
    await w.cek.esitle();
    expect(await w.cek.oyunaAl(w.steamde[0]!.no)).toMatchObject({ hata: 'hata.cantaDolu' });
    expect(w.steamde.length).toBe(1);
  });
});

describe('üretim ve birleştirme', () => {
  it('eski kayıtta üretilen ve birleştirilen Epik ve üstü çekilebilir olur', () => {
    const d = { ...yeniDurum(0), surum: 11, canta: [esya('u12-a', { satilabilir: false }), esya('b12-a', { satilabilir: false, nadirlik: 6 }), esya('b13-a', { satilabilir: false, nadirlik: 2 }), esya('u14-a', { satilabilir: false, ekler: [{ ad: 'altin', deger: 0.02 }] })] };
    const { canta } = kayitCoz(JSON.stringify(d));
    expect(canta.map((e) => cekilebilir(e))).toEqual([true, true, false, false]);
    const isaretli = { ...d, surum: 12, canta: [{ ...esya('u15-a', { satilabilir: false }), uretildi: true }, { ...esya('u16-a', { satilabilir: false }), kilitli: true }] };
    expect(kayitCoz(JSON.stringify(isaretli)).canta.map((e) => [e.satilabilir, !!e.kilitli])).toEqual([[true, false], [false, true]]);
  });
});
