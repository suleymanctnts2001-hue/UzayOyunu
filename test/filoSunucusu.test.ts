import { beforeEach, describe, expect, it } from 'vitest';
import { filoKur, type Ret } from '../sunucu/filo.mjs';
import { adTemiz, yaziTemiz } from '../sunucu/suzgec.mjs';
import { filoAltinBonusu, type Filo, type FiloDurumu, type FiloYetkisi } from '../src/mantik/filo';
import ayar from '../src/veri/filo.json';

const SAAT = 3_600_000;
const GUN = 24 * SAAT;
let an: number;
let depo: { filo?: unknown };
let oyuncular: Record<string, { ad: string; son: number; bot?: boolean; engelli?: boolean }>;
let bolum: Record<string, number>;
let dlc: boolean;
let [filoStilDlc, adStilDlc] = [false, false];
let buyutDlc = false;
const HAFTA = 7 * 86_400_000;
const HAFTA_BASI = Date.parse('2027-01-04T09:00:00+03:00');
/** Yıldız Yiyen haftası: pazartesi 09.00 - 08.00. */
const hafta = () => {
  const no = Math.floor((an - HAFTA_BASI) / HAFTA);
  const bas = HAFTA_BASI + no * HAFTA;
  return { no, bas, bitis: bas + HAFTA - 3_600_000, sonraki: bas + HAFTA, acik: an < bas + HAFTA - 3_600_000 };
};
let s: ReturnType<typeof filoKur>;
const kur = () => filoKur(ayar, depo, {
  degisti: () => {}, kendisi: (b) => oyuncular[b.id] ?? 404, oyuncu: (id) => oyuncular[id] ?? null,
  oyuncuBul: (ad) => Object.keys(oyuncular).find((id) => oyuncular[id]!.ad === ad) ?? null,
  bolum: (id) => bolum[id] ?? 50, seviye: () => 40, gorunus: () => ({ gemi: 'avci', rutbe: 0 }), haftalik: () => ({ hasar: 0, saldiri: 0 }), hafta, filoSiralari: () => new Map(), cercevesi: () => undefined, dlc: (_b, ad) => ({ filoSimge: dlc, filoStil: filoStilDlc, adStil: adStilDlc, filoBuyut: buyutDlc })[ad],
}, () => an);
const yap = (id: string, is: string, ek: object = {}) => s.islem({ id, is, ...ek }) as FiloDurumu & Ret;
const hata = (id: string, is: string, ek: object = {}) => yap(id, is, ek).hata;
const filo = (id: string) => (s.durum({ id }) as FiloDurumu).filo as Filo;
const rol = (id: string, bakan = 'amiral') => filo(bakan).uyeler.find((u) => u.id === id)?.rol;
const YENI = { ad: 'Yıldız Muhafızları', etiket: 'star', simge: 'kartal', renk: 'mavi', katilim: 'acik' };
/** Amiral, iki kaptan ve iki pilotlu filo. */
function filoAc(ek: object = {}): number {
  expect(hata('amiral', 'kur', { ...YENI, ...ek })).toBeUndefined();
  const { no } = filo('amiral');
  for (const id of ['kaptan', 'kaptan2', 'pilot', 'pilot2']) {
    an += 1000;
    if (!yap(id, 'katil', { no }).filo) yap('amiral', 'kabul', { kim: id });
  }
  yap('amiral', 'terfi', { kim: 'kaptan' });
  yap('amiral', 'terfi', { kim: 'kaptan2' });
  return no;
}

beforeEach(() => {
  an = Date.parse('2027-01-05T12:00:00+03:00');
  depo = {};
  dlc = filoStilDlc = adStilDlc = buyutDlc = false;
  bolum = {};
  oyuncular = Object.fromEntries(['amiral', 'kaptan', 'kaptan2', 'pilot', 'pilot2', ...Array.from({ length: 30 }, (_, i) => `o${i}`)].map((id) => [id, { ad: id, son: an }]));
  s = kur();
});

describe('yetki tablosu', () => {
  // PROMPT.md'deki tablonun her satırı: işlem, isteği, amiral, kaptan, pilot
  const TABLO: [string, FiloYetkisi, string, object, boolean, boolean, boolean][] = [
    ['başvuru kabul', 'kabul', 'kabul', { kim: 'o1' }, true, true, false],
    ['başvuru reddet', 'ret', 'ret', { kim: 'o1' }, true, true, false],
    ['davet', 'davet', 'davet', { ad: 'o2' }, true, true, false],
    ['pilot at', 'pilotAt', 'at', { kim: 'pilot2' }, true, true, false],
    ['kaptan at', 'kaptanAt', 'at', { kim: 'kaptan2' }, true, false, false],
    ['terfi ettir', 'terfi', 'terfi', { kim: 'pilot2' }, true, false, false],
    ['rütbe düşür', 'dusur', 'dusur', { kim: 'kaptan2' }, true, false, false],
    ['duyuru yaz', 'duyuru', 'duyuru', { yazi: 'Hedef ilk 10' }, true, true, false],
    ['görev yenile', 'yenile', 'yenile', { tur: 'yok' }, true, true, false],
    ['filoyu büyüt', 'buyut', 'buyut', {}, true, false, false],
    ['ad', 'ad', 'ad', { ad: 'Nova Süvarileri' }, true, false, false],
    ['etiket', 'etiket', 'etiket', { etiket: 'NOVA' }, true, false, false],
    ['simge', 'simge', 'simge', { simge: 'aslan', renk: 'altin' }, true, false, false],
    ['filo adının rengi', 'filoStil', 'filoStil', { stil: '' }, true, false, false],
    ['katılım türü', 'katilim', 'katilim', { katilim: 'davet' }, true, false, false],
    ['amiralliği devret', 'devret', 'devret', { kim: 'kaptan2' }, true, false, false],
    ['filoyu dağıt', 'dagit', 'dagit', { ad: YENI.ad }, true, false, false],
  ];
  it('veri dosyasındaki her yetki sınanır', () => {
    expect(TABLO.map(([, yetki]) => yetki).sort()).toEqual(Object.keys(ayar.yetkiler).sort());
  });
  for (const [ad, yetki, is, istek, ...izin] of TABLO) {
    it(`${ad}: amiral ${izin[0] ? '✓' : '✗'} kaptan ${izin[1] ? '✓' : '✗'} pilot ${izin[2] ? '✓' : '✗'}`, () => {
      ['amiral', 'kaptan', 'pilot'].forEach((kim, i) => {
        depo = {};
        s = kur();
        const no = filoAc({ katilim: 'basvuru' });
        yap('o1', 'katil', { no });
        const once = JSON.stringify(depo);
        expect(filo(kim).yetkiler.includes(yetki)).toBe(izin[i]);
        const sonuc = hata(kim, is, istek);
        if (izin[i]) return expect(sonuc).toBe(is === 'yenile' ? 'gorevYok' : is === 'buyut' ? 'buyutDlcGerek' : undefined);
        expect(sonuc).toBe('yetkiYok');
        expect(JSON.stringify(depo)).toBe(once); // Hiçbir şey değişmedi
      });
    });
  }
  it('filoda olmayan ve başka filonun yetkilisi hiçbirini yapamaz', () => {
    filoAc();
    yap('o5', 'kur', { ...YENI, ad: 'Zırhlı', etiket: 'ZRH' });
    for (const [, , is, istek] of TABLO) expect(hata('o3', is, istek)).toBe('filondaDegil');
    for (const kim of ['pilot', 'kaptan']) for (const is of ['at', 'terfi', 'dusur', 'devret']) expect(hata('o5', is, { kim })).toBe('uyeYok');
    expect(filo('amiral').uyeler).toHaveLength(5);
  });
  it('yönetim bilgisi pilota gitmez', () => {
    filoAc();
    for (const alan of ['basvurular', 'islemler', 'degisim']) {
      expect(filo('pilot')).not.toHaveProperty(alan);
      expect(filo('kaptan')).toHaveProperty(alan);
    }
  });
});

describe('kurma ve katılma', () => {
  it('Kolay Hurda geçilmeden kurulmaz', () => {
    bolum['o1'] = 10;
    expect(hata('o1', 'kur', YENI)).toBe('bolumGerek');
    bolum['o1'] = 11;
    expect(hata('o1', 'kur', YENI)).toBeUndefined();
    expect(filo('o1')).toMatchObject({ no: 1001, etiket: 'STAR', rol: 'amiral', uye: 1 });
  });
  it('ad ve etiket kurala uyar ve benzersizdir', () => {
    filoAc();
    const dene = (ek: object) => hata('o1', 'kur', { ...YENI, ad: 'Başka Ad', etiket: 'BSK', ...ek });
    for (const ad of ['ab', 'x'.repeat(21), '<b>x</b>', '', 5, null]) expect(dene({ ad })).toBe('adKurali');
    for (const etiket of ['AB', 'ABCDE', 'A1B', 'A B', 7]) expect(dene({ etiket })).toBe('etiketKurali');
    for (const ad of ['yıldız muhafızları', 'Yildiz_Muhafizlari']) expect(dene({ ad })).toBe('adAlinmis');
    expect(dene({ etiket: 'Star' })).toBe('etiketAlinmis');
    for (const ek of [{ simge: 'yok' }, { renk: 'pembe' }, { katilim: 'x' }, { simge: '__proto__' }]) expect(dene(ek)).toBe('gecersiz');
    expect(dene({})).toBeUndefined();
  });
  it('DLC simgesi yalnızca sahibine açıktır', () => {
    expect(hata('o1', 'kur', { ...YENI, simge: 'ejderha' })).toBe('dlcGerek');
    filoAc();
    expect(hata('amiral', 'simge', { simge: 'kurt', renk: 'mavi' })).toBe('dlcGerek');
    dlc = true;
    expect(hata('amiral', 'simge', { simge: 'kurt', renk: 'mavi' })).toBeUndefined();
    expect(ayar.dlcSimgeler).toHaveLength(20);
  });
  it('filo adının rengini yalnızca amiral seçer, Filo Simgeleri DLC\'si onu da açar', () => {
    const no = filoAc();
    hata('o1', 'katil', { no });
    expect(hata('amiral', 'filoStil', { stil: 'buz' })).toBe('filoStilDlcGerek');
    adStilDlc = true; // Oyuncu adı DLC'si filoyu açmaz
    expect(hata('amiral', 'filoStil', { stil: 'buz' })).toBe('filoStilDlcGerek');
    dlc = true;
    expect(hata('o1', 'filoStil', { stil: 'lav' })).toBe('yetkiYok');
    expect(hata('amiral', 'filoStil', { stil: 'buz' })).toBeUndefined();
    [dlc, filoStilDlc] = [false, true];
    expect(hata('amiral', 'filoStil', { stil: 'lav' })).toBeUndefined();
    expect(hata('amiral', 'simge', { simge: 'kurt', renk: 'mavi' })).toBe('dlcGerek'); // Ucuz olan ötekini açmaz
    expect(s.etiketi('o1')).toEqual({ etiket: 'STAR', stil: 'lav' }); // Bütün üyelerin etiketi
    for (const stil of ['yok', '__proto__', 5]) expect(hata('amiral', 'filoStil', { stil })).toBe('gecersiz');
  });
  it('kendi adının rengini her oyuncu kendisi seçer, filosu olmasa da', () => {
    [dlc, filoStilDlc] = [true, true];
    expect(hata('o1', 'adStil', { stil: 'lav' })).toBe('adStilDlcGerek');
    adStilDlc = true;
    expect(hata('o1', 'adStil', { stil: 'lav' })).toBeUndefined();
    expect([s.etiketi('o1'), s.etiketi('o2')]).toEqual([{ adStil: 'lav' }, {}]);
    expect(s.durum({ id: 'o1' })).toMatchObject({ adStil: 'lav' });
    adStilDlc = false;
    expect(hata('o1', 'adStil', { stil: '' })).toBeUndefined();
    expect(s.etiketi('o1')).toEqual({});
  });
  it('aynı anda tek filo; açık, başvuru ve davet türleri', () => {
    const no = filoAc();
    expect(hata('pilot', 'katil', { no })).toBe('zatenFiloda');
    expect(hata('pilot', 'kur', { ...YENI, ad: 'İkinci', etiket: 'IKI' })).toBe('zatenFiloda');
    yap('amiral', 'katilim', { katilim: 'basvuru' });
    expect(filo('amiral').basvurular).toEqual([]);
    expect(yap('o1', 'katil', { no })).toMatchObject({ filo: null, basvurular: [no] });
    expect(hata('o1', 'katil', { no })).toBe('basvurdun');
    yap('amiral', 'katilim', { katilim: 'davet' });
    expect(hata('o2', 'katil', { no })).toBe('davetGerek');
    yap('kaptan', 'davet', { ad: 'o2' });
    expect(s.durum({ id: 'o2' })).toMatchObject({ davetler: [{ no }] });
    expect(hata('o2', 'katil', { no })).toBeUndefined();
    expect(rol('o2')).toBe('pilot');
    yap('kaptan', 'davet', { ad: 'o3' });
    an += ayar.davet.gun * GUN; // Davet eskir
    expect(hata('o3', 'katil', { no })).toBe('davetGerek');
  });
  it('20 kişiyi aşmaz: son yere iki kabul gelirse ikincisi reddedilir', () => {
    const no = filoAc();
    for (let i = 0; i < 14; i++) yap(`o${i}`, 'katil', { no });
    yap('amiral', 'katilim', { katilim: 'basvuru' });
    for (const id of ['o20', 'o21']) yap(id, 'katil', { no });
    expect(hata('amiral', 'kabul', { kim: 'o20' })).toBeUndefined();
    expect(hata('kaptan', 'kabul', { kim: 'o21' })).toBe('dolu');
    expect(filo('amiral').uyeler).toHaveLength(20);
    yap('amiral', 'katilim', { katilim: 'acik' });
    expect(hata('o22', 'katil', { no })).toBe('dolu');
  });
  it('iki filoya başvuran yalnızca birine girer', () => {
    const no = filoAc({ katilim: 'basvuru' });
    yap('o5', 'kur', { ...YENI, ad: 'Zırhlı', etiket: 'ZRH', katilim: 'basvuru' });
    const oteki = filo('o5').no;
    yap('o1', 'katil', { no });
    yap('o1', 'katil', { no: oteki });
    yap('amiral', 'kabul', { kim: 'o1' });
    expect(hata('o5', 'kabul', { kim: 'o1' })).toBe('basvuruYok');
    expect(filo('o1').no).toBe(no);
  });
  it('arama ad, etiket ve numarayla bulur', () => {
    const no = filoAc();
    const ara = (q: string, yeriOlan = false) => (s.ara({ id: 'o1', q, yeriOlan }) as { filolar: { no: number }[] }).filolar.map((f) => f.no);
    for (const q of ['', 'muhafiz', 'STAR', String(no), `#${no}`]) expect(ara(q)).toEqual([no]);
    for (const q of ['yok', '99', '???']) expect(ara(q)).toEqual([]);
    for (let i = 0; i < 15; i++) yap(`o${i + 2}`, 'katil', { no });
    expect([ara(''), ara('', true)]).toEqual([[no], []]);
  });
});

describe('ayrılma ve amirallik', () => {
  it('ayrılan ve atılan 24 saat başka filoya giremez ve kuramaz', () => {
    const no = filoAc();
    yap('pilot', 'ayril');
    yap('kaptan', 'at', { kim: 'pilot2' });
    for (const id of ['pilot', 'pilot2']) {
      expect(yap(id, 'katil', { no })).toMatchObject({ hata: 'bekleme', bitis: an + 24 * SAAT });
      expect(hata(id, 'kur', { ...YENI, ad: 'Yeni', etiket: 'YNI' })).toBe('bekleme');
    }
    an += 24 * SAAT;
    expect(hata('pilot', 'katil', { no })).toBeUndefined();
  });
  it('amiral devretmeden ayrılamaz, tek kişi kalınca filo dağılır', () => {
    const no = filoAc();
    expect(hata('amiral', 'ayril')).toBe('onceDevret');
    yap('amiral', 'devret', { kim: 'pilot' });
    expect([rol('pilot'), rol('amiral')]).toEqual(['amiral', 'kaptan']);
    expect(hata('amiral', 'ayril')).toBeUndefined();
    for (const kim of ['kaptan', 'kaptan2', 'pilot2']) yap('pilot', 'at', { kim });
    yap('pilot', 'ayril');
    expect(hata('o1', 'katil', { no })).toBe('filoYok');
  });
  it('kaptan yeri doluysa devreden amiral pilot olur, 4. kaptan olmaz', () => {
    filoAc();
    yap('amiral', 'terfi', { kim: 'pilot' });
    expect(hata('amiral', 'terfi', { kim: 'pilot2' })).toBe('kaptanDolu');
    yap('amiral', 'devret', { kim: 'pilot2' });
    expect(rol('amiral')).toBe('pilot');
  });
  it('dağıtma filonun adını ister, üyeler hemen başka filoya girebilir', () => {
    filoAc();
    expect(hata('amiral', 'dagit', { ad: 'yanlış' })).toBe('adOnayi');
    expect(yap('amiral', 'dagit', { ad: YENI.ad }).filo).toBeNull();
    expect(hata('pilot', 'kur', YENI)).toBeUndefined();
  });
  it('amiral 14 gün girmezse en eski aktif kaptana, yoksa en çok katkı yapana geçer', () => {
    filoAc();
    const gir = (...idler: string[]) => { for (const id of idler) oyuncular[id]!.son = an; };
    an += 14 * GUN - 1;
    gir('kaptan', 'kaptan2', 'pilot');
    expect(rol('amiral', 'kaptan2')).toBe('amiral');
    an += 10_000;
    expect([rol('kaptan', 'kaptan2'), rol('amiral', 'kaptan2')]).toEqual(['amiral', 'kaptan']);
    expect(filo('kaptan2').islemler![0]).toMatchObject({ tur: 'amiralGecti', hedef: 'kaptan' });
    // Kaptanların hiçbiri girmiyor
    an += 14 * GUN;
    gir('pilot', 'pilot2');
    (depo.filo as { filolar: Record<number, { uyeler: Record<string, { katki: number }> }> }).filolar[1001]!.uyeler['pilot2']!.katki = 7;
    expect(rol('pilot2', 'pilot')).toBe('amiral');
  });
  it('kimse girmiyorsa filo olduğu gibi kalır', () => {
    filoAc();
    an += 60 * GUN;
    s.guncelle();
    oyuncular['amiral']!.son = an;
    expect(rol('amiral')).toBe('amiral');
  });
});

describe('yönetim sınırları', () => {
  it('ad ve etiket 30 günde, simge 7 günde bir değişir', () => {
    filoAc();
    for (const [is, bir, iki, gun] of [['ad', { ad: 'Bir Filo' }, { ad: 'İki Filo' }, 30], ['etiket', { etiket: 'BIR' }, { etiket: 'IKI' }, 30], ['simge', { simge: 'aslan', renk: 'altin' }, { simge: 'cark', renk: 'mor' }, 7]] as const) {
      const once = an;
      expect(hata('amiral', is, bir)).toBeUndefined();
      an += gun * GUN - 1;
      expect(yap('amiral', is, iki)).toMatchObject({ hata: 'erken', bitis: once + gun * GUN });
      an++;
      expect(hata('amiral', is, iki)).toBeUndefined();
    }
  });
  it('duyuru 80 karakter, süzgeçten geçer, bildirilir ve silinebilir', () => {
    const no = filoAc();
    expect(hata('kaptan', 'duyuru', { yazi: 'x'.repeat(81) })).toBe('duyuruKurali');
    expect(hata('kaptan', 'duyuru', { yazi: 's i k t i r' })).toBe('yasakli');
    expect(hata('kaptan', 'duyuru', { yazi: 'Kurallara uyarak sık sık saldırın!' })).toBeUndefined();
    yap('o1', 'bildir', { no });
    yap('o1', 'bildir', { no });
    expect(s.bildirilenler()).toMatchObject([{ no, sayi: 1 }]);
    s.duyuruSil(no);
    expect([filo('amiral').duyuru, s.bildirilenler()]).toEqual(['', []]);
  });
  it('bütün yönetim işlemleri Son işlemler\'e yazılır', () => {
    const no = filoAc({ katilim: 'basvuru' });
    for (const id of ['o1', 'o2']) yap(id, 'katil', { no });
    const isler: [string, object][] = [['kabul', { kim: 'o1' }], ['ret', { kim: 'o2' }], ['davet', { ad: 'o3' }], ['at', { kim: 'o1' }], ['dusur', { kim: 'kaptan2' }], ['terfi', { kim: 'pilot' }],
      ['duyuru', { yazi: 'Selam' }], ['ad', { ad: 'Nova' }], ['etiket', { etiket: 'NOVA' }], ['simge', { simge: 'aslan', renk: 'mor' }], ['katilim', { katilim: 'acik' }], ['devret', { kim: 'kaptan' }]];
    for (const [is, ek] of isler) {
      expect(hata('amiral', is, ek)).toBeUndefined();
      expect(filo('amiral').islemler?.[0] ?? filo('kaptan').islemler![0]).toMatchObject({ tur: is, kim: 'amiral' });
    }
  });
  it('sunucu yeniden açılınca filo ve bekleme süresi durur', () => {
    const no = filoAc();
    yap('pilot', 'ayril');
    depo = JSON.parse(JSON.stringify(depo));
    s = kur();
    expect(filo('amiral').uyeler).toHaveLength(4);
    expect(hata('kaptan', 'katil', { no })).toBe('zatenFiloda');
    expect(hata('pilot', 'katil', { no })).toBe('bekleme');
  });
  it('bot ve engelli oyuncu davet edilemez, silinen oyuncu filodan düşer', () => {
    filoAc();
    oyuncular['o1']!.bot = true;
    oyuncular['o2']!.engelli = true;
    for (const ad of ['o1', 'o2']) expect(hata('amiral', 'davet', { ad })).toBe('davetAlmiyor');
    s.oyuncuSil('amiral');
    s.guncelle();
    expect(rol('kaptan', 'pilot')).toBe('amiral');
  });
});

describe('küfür süzgeci', () => {
  it('küfrü ve kaçamak yazımını yakalar, masum sözcüğe dokunmaz', () => {
    for (const x of ['Siktir', 'S1KT1R', 'siiiktir', 'a.m.k', 'AMK', 'Orospu', 'amcık', 'fuuuck', 'N1gger', 'göt']) expect(yaziTemiz(x), x).toBe(false);
    for (const x of ['Klasik İsimler', 'Uyarak', 'sıkı takım', 'sık sık', 'Gotik', 'Nazilli', 'Amiral', 'Yıldız Muhafızları', 'Kara Güneş', 'Scorpion', 'Ankara', 'Picasso', 'Müsait']) expect(yaziTemiz(x), x).toBe(true);
    for (const x of ['Starbelt Ekibi', '4dmin', 'Steam Support']) expect(adTemiz(x), x).toBe(false);
  });
});

describe('haftalık görevler, seviye ve büyütme', () => {
  type Depo = { filo: { filolar: Record<string, { hafta: { gorevler: { tur: string; hedef: number; ilerleme: number; bitti?: true }[]; aktif: number }; tecrube: number }>; oduller: Record<string, number[]> } };
  const ham = (no: number) => (depo as Depo).filo.filolar[no]!;
  const SIFIR = { dusman: 0, boss: 0, bolum: 0, sandik: 0, birlestirme: 0 };
  /** Oyunun yolladığı toplamlar. */
  const say = (id: string, sayac: object) => s.durum({ id, sayac: { ...SIFIR, ...sayac } }) as FiloDurumu;
  /** Görevleri belli olan filo. */
  function gorevliFilo(...turler: string[]): number {
    const no = filoAc();
    ham(no).hafta.gorevler = [...turler, 'saldiri'].map((tur) => ({ tur, hedef: 100, ilerleme: 0 }));
    return no;
  }
  const saat = (n: number) => { an += n * 3_600_000; };

  it('her hafta 3 farklı görev, biri hep Yıldız Yiyen; hedef aktif üyeye göredir', () => {
    const no = filoAc();
    const aktifler = new Set<number>();
    for (let i = 0; i < 20; i++) {
      an += HAFTA;
      for (const id of ['amiral', 'pilot']) oyuncular[id]!.son = an; // Ötekiler haftalardır yok
      const { gorevler } = filo('amiral').hafta;
      expect(new Set(gorevler.map((g) => g.tur)).size).toBe(3);
      expect(gorevler.at(-1)).toMatchObject({ tur: 'saldiri', ilerleme: 0 });
      aktifler.add(gorevler.at(-1)!.hedef);
    }
    expect([...aktifler]).toEqual([18]);
    expect(ham(no).hafta.aktif).toBe(2);
  });
  it('hafta sonunda kurulan filonun hedefi kalan güne göre küçülür', () => {
    an = HAFTA_BASI + 6 * 86_400_000;
    filoAc();
    expect(filo('amiral').hafta.gorevler.at(-1)!.hedef).toBe(1);
  });
  it('sayılan yalnızca aradaki farktır: ilk istek, yinelenen istek ve sıfırlanan kayıt katkı vermez', () => {
    gorevliFilo('dusman', 'boss');
    const ilerleme = (sayac: object) => say('pilot', sayac).filo!.hafta.gorevler.map((g) => g.ilerleme);
    expect(ilerleme({ dusman: 90 })).toEqual([0, 0, 0]);
    expect(ilerleme({ dusman: 120, boss: 2 })).toEqual([30, 2, 0]);
    expect(ilerleme({ dusman: 120, boss: 2 })).toEqual([30, 2, 0]);
    expect(ilerleme({ dusman: 5 })).toEqual([30, 2, 0]);
    expect(ilerleme({ dusman: 15 })).toEqual([40, 2, 0]);
    expect(filo('pilot').uyeler.find((u) => u.ben)!.katki).toBeGreaterThan(0);
    for (const kotu of [{ dusman: -1 }, { dusman: 1.5 }, { dusman: '99' }, { dusman: null }]) expect(ilerleme(kotu)).toEqual([40, 2, 0]);
  });
  it('geçen süreye sığmayan sayı reddedilir, sık istekle de aşılamaz', () => {
    const no = gorevliFilo('dusman', 'sandik');
    ham(no).hafta.gorevler[0]!.hedef = 1e9;
    say('pilot', {});
    say('pilot', { dusman: 1_000_000 });
    expect(ham(no).hafta.gorevler[0]!.ilerleme).toBe(0);
    let toplam = 1_000_000;
    for (let i = 0; i < 50; i++) say('pilot', { dusman: (toplam += 200) }); // Aynı anda 50 istek
    expect(ham(no).hafta.gorevler[0]!.ilerleme).toBeLessThanOrEqual(ayar.gorev.havuz.dusman.pay);
    saat(10);
    const once = ham(no).hafta.gorevler[0]!.ilerleme;
    say('pilot', { dusman: (toplam += 11_000) }); // Bağlantısız geçen 10 saat
    expect(ham(no).hafta.gorevler[0]!.ilerleme).toBe(once + 11_000);
  });
  it('üçü bitince katkı yapan her üye bir sandık alır, bir haftada ikinci kez almaz', () => {
    const no = gorevliFilo('dusman', 'boss');
    for (const id of ['pilot', 'kaptan']) say(id, {});
    saat(1);
    say('pilot', { dusman: 100, boss: 100 });
    expect(ham(no).tecrube).toBe(2 * ayar.gorev.tecrube);
    for (let i = 0; i < 100; i++) s.saldirdi('amiral');
    const oduller = (id: string) => (s.durum({ id }) as FiloDurumu).oduller;
    const { no: h } = hafta();
    expect(['pilot', 'amiral', 'kaptan', 'pilot2'].map(oduller)).toEqual([[h], [h], [], []]);
    say('kaptan', { dusman: 5 }); // Hafta bitmeden katkı yapan da alır
    expect(oduller('kaptan')).toEqual([h]);
    expect(hata('pilot', 'odul', { hafta: h })).toBeUndefined();
    say('pilot', { dusman: 200, boss: 100 });
    expect(oduller('pilot')).toEqual([]);
    expect(filo('amiral').seviye).toBe(2);
    expect(filo('amiral').olaylar.filter((o) => ['gorevBitti', 'seviye'].includes(o.tur))).toHaveLength(4);
    an += HAFTA;
    expect(filo('amiral').hafta.gorevler.every((g) => g.ilerleme === 0)).toBe(true);
    expect(oduller('amiral')).toEqual([h]); // Alınmayan bekler
  });
  it('en yüksek seviye 10', () => {
    const no = filoAc();
    const seviye = (tecrube: number) => { ham(no).tecrube = tecrube; return filo('amiral').seviye; };
    expect([0, 3999, 4000, 12_000, 1e9].map(seviye)).toEqual([1, 1, 2, 3, 10]);
    expect([1, 2, 3, 5, 6, 9, 10].map(filoAltinBonusu)).toEqual([0, 0, 0.01, 0.01, 0.02, 0.02, 0.03]);
  });
  it('görev haftada bir yenilenir, sıfırdan başlar; biten ve sabit olan yenilenmez', () => {
    const no = gorevliFilo('dusman', 'boss');
    say('pilot', {});
    saat(1);
    say('pilot', { dusman: 50, boss: 100 });
    expect(hata('kaptan', 'yenile', { tur: 'saldiri' })).toBe('gorevSabit');
    expect(hata('kaptan', 'yenile', { tur: 'boss' })).toBe('gorevBitti');
    expect(hata('kaptan', 'yenile', { tur: 'dusman' })).toBeUndefined();
    const yeni = ham(no).hafta.gorevler[0]!;
    expect(yeni.ilerleme).toBe(0);
    expect(['dusman', 'boss', 'saldiri']).not.toContain(yeni.tur);
    expect(hata('amiral', 'yenile', { tur: yeni.tur })).toBe('yenilemeYok');
  });
  it('pazartesi 08.00-09.00 arasında sayılmaz', () => {
    const no = gorevliFilo('dusman', 'boss');
    an = HAFTA_BASI + HAFTA - 1_800_000;
    say('pilot', {});
    an += 600_000;
    say('pilot', { dusman: 50 });
    expect(ham(no).hafta.gorevler[0]!.ilerleme).toBe(0);
    expect(hata('amiral', 'yenile', { tur: 'dusman' })).toBe('gorevMola');
  });
  it('saldırının hasarı tek olay satırında büyür, saldırılar yönetim kayıtlarını silmez', () => {
    filoAc();
    for (let i = 0; i < 80; i++) for (const h of [10, 20]) s.hasarVerdi('pilot', `1-${i}`, h);
    const f = filo('amiral');
    expect(f.olaylar[0]).toMatchObject({ tur: 'saldiri', kim: 'pilot', yazi: '20' });
    expect(f.olaylar[1]!.yazi).toBe('20');
    expect(f.islemler!.length).toBeGreaterThan(0);
  });
  it('Filo Büyütme DLC\'si 20 kişiyi 40 yapar', () => {
    const no = filoAc();
    for (let i = 0; i < 15; i++) hata(`o${i}`, 'katil', { no });
    expect(hata('o15', 'katil', { no })).toBe('dolu');
    buyutDlc = true;
    expect(hata('amiral', 'buyut')).toBeUndefined();
    buyutDlc = false; // Filoya kalıcı
    for (let i = 15; i < 30; i++) expect(hata(`o${i}`, 'katil', { no })).toBeUndefined();
    expect(filo('amiral')).toMatchObject({ uye: 35, sinir: 40 });
  });
});
