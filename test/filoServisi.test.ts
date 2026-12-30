import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { degisimAni, etiketCoz, filoBildirimi, filoHasari, uyeIslemleri, uyeleriSirala, type Filo, type FiloDurumu, type FiloUyesi } from '../src/mantik/filo';
import { FiloServisi } from '../src/pencere/filoServisi';
import { sandikBagliMi } from '../src/mantik/dunyaEtkinligi';
import { yeniDurum, type OyunDurumu } from '../src/mantik/kayit';
import tr from '../src/dil/tr.json';
import en from '../src/dil/en.json';
import ayar from '../src/veri/filo.json';

const uye = (id: string, ek: Partial<FiloUyesi> = {}): FiloUyesi => ({ id, ad: id, seviye: 1, bolum: 1, gemi: 'avci', rutbe: 0, rol: 'pilot', katildi: 0, katki: 0, son: 0, cevrimici: false, hasar: 0, saldiri: 0, ...ek });
const filo = (ek: Partial<Filo> = {}): Filo => ({ no: 1, ad: 'Nova', etiket: 'NOVA', simge: 'kartal', renk: 'mavi', katilim: 'acik', duyuru: '', uye: 1, tecrube: 0, kuruldu: 0, rol: 'amiral', yetkiler: [], uyeler: [], olaylar: [], sinir: 20, seviye: 1, hafta: { gorevler: [], yenilendi: false, acik: true, bitis: 0 }, ...ek });
const disarida: FiloDurumu = { simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: null, bekleme: 0, kurabilir: true, davetler: [], basvurular: [] };
const KUR = { is: 'kur', ad: 'Nova', etiket: 'NOVA', simge: 'kartal', renk: 'mavi', katilim: 'acik' } as const;

describe('filo servisi', () => {
  let cevaplar: { kod: number; govde: unknown }[];
  let istekler: string[];
  let yol: string;
  let gelen: object[];
  let oyun: { durum: OyunDurumu; filoBilgisi: { bildirim: number; altin: number }; depo: { islem: null; sinir(): number } };
  let kayit: number;
  let servis: FiloServisi;
  const kur = async () => {
    servis = new FiloServisi(oyun as never, {
      hazir: () => true, filo: (yol: string, icerik: object) => { gelen.push(icerik); istekler.push(yol); return Promise.resolve(cevaplar.shift() ?? { kod: 0, govde: null }) as never; },
    }, () => { kayit++; return true; }, yol);
    await servis.getir({ tur: 'durum' });
  };
  beforeEach(async () => {
    cevaplar = [{ kod: 200, govde: disarida }];
    istekler = [];
    kayit = 0;
    oyun = { durum: { ...yeniDurum(0), altin: 30_000 }, filoBilgisi: { bildirim: 0, altin: 0 }, depo: { islem: null, sinir: () => 10 } };
    yol = join(mkdtempSync(join(tmpdir(), 'filo-')), 'filo.json');
    gelen = [];
    await kur();
  });
  afterEach(() => { servis.kapat(); vi.restoreAllMocks(); });

  it('kurma bedeli yalnızca sunucu kabul edince düşülür', async () => {
    cevaplar.push({ kod: 409, govde: { hata: 'adAlinmis' } }, { kod: 200, govde: disarida });
    expect((await servis.getir({ tur: 'islem', islem: KUR })).hata).toBe('adAlinmis');
    expect(oyun.durum.altin).toBe(30_000);
    cevaplar.push({ kod: 200, govde: { simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: filo() } });
    expect((await servis.getir({ tur: 'islem', islem: KUR })).hata).toBeUndefined();
    expect([oyun.durum.altin, kayit]).toEqual([30_000 - ayar.kurma.altin, 1]);
  });
  it('altın yetmezse sunucuya sorulmaz', async () => {
    oyun.durum.altin = ayar.kurma.altin - 1;
    expect((await servis.getir({ tur: 'islem', islem: KUR })).hata).toBe('altinYok');
    expect(istekler).toEqual(['durum']);
  });
  it('cevap yolda kaybolursa filo kuruldu mu diye bakılır', async () => {
    cevaplar.push({ kod: 0, govde: null }, { kod: 200, govde: { simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: filo() } });
    expect((await servis.getir({ tur: 'islem', islem: KUR })).hata).toBeUndefined();
    expect(oyun.durum.altin).toBe(30_000 - ayar.kurma.altin);
  });
  it('ret gelince ekran güncel bilgiyle yenilenir', async () => {
    cevaplar.push({ kod: 404, govde: { hata: 'basvuruYok' } }, { kod: 200, govde: { simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: filo({ basvurular: [] }) } });
    const c = await servis.getir({ tur: 'islem', islem: { is: 'kabul', kim: 'x' } });
    expect([c.hata, c.durum?.filo?.basvurular]).toEqual(['basvuruYok', []]);
  });
  it('bağlantı koparsa altın geri gelir, ekran bağlantı yok der', async () => {
    expect(await servis.getir({ tur: 'islem', islem: KUR })).toMatchObject({ baglanti: 'yok', hata: 'baglantiYok', durum: null });
    expect(oyun.durum.altin).toBe(30_000);
  });
  it('ad değişikliğinin cevabı kaybolsa da bedel doğru işler', async () => {
    oyun.durum.altin = 120_000;
    cevaplar.push({ kod: 0, govde: null }, { kod: 200, govde: { simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: filo({ ad: 'Yeni Ad' }) } });
    expect((await servis.getir({ tur: 'islem', islem: { is: 'ad', ad: 'Yeni Ad' } })).hata).toBeUndefined();
    expect(oyun.durum.altin).toBe(120_000 - ayar.ad.altin);
    cevaplar.push({ kod: 0, govde: null }, { kod: 200, govde: { simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: filo() } });
    expect((await servis.getir({ tur: 'islem', islem: { is: 'etiket', etiket: 'BSK' } })).hata).toBe('baglantiYok');
    expect(oyun.durum.altin).toBe(120_000 - ayar.ad.altin);
  });
  it('görev sayıları her istekle gider, testli kayıttan gitmez', async () => {
    Object.assign(oyun.durum.istatistik.tum, { dusman: 12, gecilen: 3 });
    cevaplar.push({ kod: 409, govde: { hata: 'ayni' } }, { kod: 200, govde: disarida });
    await servis.getir({ tur: 'islem', islem: { is: 'ayril' } });
    expect(gelen.at(-1)).toEqual({ sayac: { dusman: 12, boss: 0, bolum: 3, sandik: 0, birlestirme: 0 } });
    oyun.durum.istatistik.testli = true;
    cevaplar.push({ kod: 409, govde: { hata: 'ayni' } }, { kod: 200, govde: disarida });
    await servis.getir({ tur: 'islem', islem: { is: 'ayril' } });
    expect(gelen.at(-1)).toEqual({});
  });
  it('filo sandığı bir kez verilir, içinden çıkan satılamaz; yer yoksa bekler', async () => {
    cevaplar.push({ kod: 200, govde: { ...disarida, oduller: [7, 8] } });
    await servis.getir({ tur: 'islem', islem: { is: 'adStil', stil: '' } });
    expect(oyun.filoBilgisi.bildirim).toBe(2);
    oyun.durum.sandiklar.normal = Array.from({ length: 10 }, () => 1);
    expect((await servis.getir({ tur: 'odul' })).hata).toBe('sandikYeriYok');
    oyun.durum.sandiklar.normal = [];
    expect((await servis.getir({ tur: 'odul' })).hata).toBeUndefined();
    expect(oyun.durum.sandiklar.normal.map(sandikBagliMi)).toEqual([true]);
    expect(gelen.at(-1)).toEqual({ is: 'odul', hafta: 7 });
    // Bildirim ulaşmamış: sunucu yine 7'yi söyler, ikinci kez verilmez
    cevaplar.push({ kod: 200, govde: { ...disarida, oduller: [7, 8] } });
    expect((await servis.getir({ tur: 'islem', islem: { is: 'adStil', stil: '' } })).durum!.oduller).toEqual([8]);
  });
  it('altın bonusu seviyeden gelir, sunucu yokken 24 saat sürer', async () => {
    cevaplar.push({ kod: 200, govde: { ...disarida, filo: filo({ seviye: 6 }) } });
    await servis.getir({ tur: 'islem', islem: { is: 'buyut' } });
    expect(oyun.filoBilgisi.altin).toBe(0.02);
    const saatSonra = async (n: number) => {
      vi.spyOn(Date, 'now').mockReturnValue(simdi + n * 3_600_000);
      servis.kapat();
      cevaplar = [];
      await kur();
      return oyun.filoBilgisi.altin;
    };
    const simdi = Date.now();
    expect([await saatSonra(23), await saatSonra(25), await saatSonra(-1)]).toEqual([0.02, 0, 0]);
  });
  it('iki kez basılınca istekler sırayla gider, bedel bir kez düşer', async () => {
    cevaplar.push({ kod: 200, govde: { simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: filo() } });
    const [a, b] = await Promise.all([servis.getir({ tur: 'islem', islem: KUR }), servis.getir({ tur: 'islem', islem: KUR })]);
    expect([a.hata, b.hata, oyun.durum.altin]).toEqual([undefined, 'altinYok', 5000]);
  });
});

describe('filo mantığı', () => {
  it('ad, etiket ve simgenin yeniden açılma anı', () => {
    const f = filo({ degisim: { ad: 1000, simge: 5 } });
    expect([degisimAni(f, 'ad'), degisimAni(f, 'etiket'), degisimAni(f, 'simge')]).toEqual([1000 + 30 * 86_400_000, 0, 5 + 7 * 86_400_000]);
  });
  it('menü sayısı: yetkiliye başvuru, filosuza davet', () => {
    expect(filoBildirimi(null)).toBe(0);
    expect(filoBildirimi({ simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: filo({ rol: 'pilot' }) })).toBe(0);
    expect(filoBildirimi({ simdi: 0, ad: 'x', dlc: false, filoStilDlc: false, adStilDlc: false, buyutDlc: false, oduller: [], filo: filo({ basvurular: [{ ...uye('a'), an: 0 }] }) })).toBe(1);
    expect(filoBildirimi({ ...disarida, davetler: [filo()] } as FiloDurumu)).toBe(1);
  });
  it('filo hasarı en iyi 10 üyenin toplamıdır, sıralama doğrudur', () => {
    const uyeler = Array.from({ length: 12 }, (_, i) => uye(`u${i}`, { hasar: i, son: 12 - i, cevrimici: i === 5 }));
    expect(filoHasari(filo({ uyeler }))).toBe(65);
    expect(uyeleriSirala(uyeler, 'hasar')[0]!.id).toBe('u11');
    expect(uyeleriSirala(uyeler, 'son').slice(0, 2).map((u) => u.id)).toEqual(['u5', 'u0']);
  });
  it('üye kartı yalnızca yetkili olunan düğmeleri gösterir', () => {
    const amiral = filo({ yetkiler: Object.keys(ayar.yetkiler) as Filo['yetkiler'] });
    const kaptan = filo({ rol: 'kaptan', yetkiler: ['kabul', 'pilotAt'] });
    expect(uyeIslemleri(amiral, uye('p'))).toEqual(['terfi', 'devret', 'at']);
    expect(uyeIslemleri(amiral, uye('k', { rol: 'kaptan' }))).toEqual(['dusur', 'devret', 'at']);
    expect(uyeIslemleri(amiral, uye('b', { rol: 'amiral', ben: true }))).toEqual([]);
    expect(uyeIslemleri(kaptan, uye('p'))).toEqual(['at']);
    expect([uyeIslemleri(kaptan, uye('k', { rol: 'kaptan' })), uyeIslemleri(kaptan, uye('a', { rol: 'amiral' })), uyeIslemleri(filo({ rol: 'pilot' }), uye('p'))]).toEqual([[], [], []]);
  });
  it('sunucudan gelen etiket denetlenir', () => {
    expect(['STAR', 'YLDZ', 'ÇİĞ'].map(etiketCoz)).toEqual(['STAR', 'YLDZ', 'ÇİĞ']);
    for (const x of ['ab', 'STARS', '<b>', 5, null]) expect(etiketCoz(x)).toBeUndefined();
  });
  it('sunucunun her ret nedeninin, olayının ve simgesinin yazısı vardır', () => {
    const kaynak = readFileSync('sunucu/filo.mjs', 'utf8');
    const nedenler = [...kaynak.matchAll(/ret\('(\w+)'/g), ...kaynak.matchAll(/ret\([^()]*(?:\([^()]*\))?[^()]*\? '(\w+)' : '(\w+)'\)/g)].flatMap((m) => m.slice(1));
    expect(nedenler.length).toBeGreaterThan(40);
    const olaylar = [...kaynak.matchAll(/yaz\(f, '(\w+)'/g)].map((m) => m[1]!).filter((x) => !['ret', 'davet'].includes(x));
    const yonetim = [...kaynak.matchAll(/yaz\(f, '(\w+)'.*yonetim: true/g)].map((m) => m[1]!);
    expect(yonetim).toHaveLength(15);
    for (const dil of [tr, en] as Record<string, string>[]) {
      for (const n of nedenler) expect(dil[`filo.hata.${n}`], n).toBeTruthy();
      for (const o of olaylar) expect(dil[`filo.olay.${o}`], o).toBeTruthy();
      for (const y of yonetim) for (const ek of y === 'amiralGecti' ? [''] : ['', '.ben']) expect(dil[`filo.islem.${y}${ek}`], y).toBeTruthy();
      for (const g of Object.keys(ayar.gorev.havuz)) expect(dil[`filo.gorev.${g}`], g).toBeTruthy();
      for (const s of Object.keys(ayar.stiller)) expect(dil[`filo.stil.${s}`], s).toBeTruthy();
      for (const s of [...ayar.simgeler, ...ayar.dlcSimgeler]) expect(dil[`filo.simge.${s}`], s).toBeTruthy();
    }
  });
});
