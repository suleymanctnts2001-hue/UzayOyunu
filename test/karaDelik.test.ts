import { describe, expect, it } from 'vitest';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { acikYerler, anaSayisi, baslangicDalgasi, dalgaDusmanlari, dalgaKarisimi, dalgaSayisi, soyu, yaratikGucu } from '../src/mantik/karaDelikSavasi';
import { yeniDurum } from '../src/mantik/kayit';
import { Oyun, type OyunOlayi } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import veri from '../src/veri/karaDelik.json';

const DT = 0.05;
const guclu = (kat: number) => {
  const o = { ...new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x')).savas.oyuncu };
  return { ...o, saldiri: o.saldiri * kat, can: o.can * 1e9, kacinma: 0, canYenileme: 0 };
};
const kur = (dalga: number, kat = 1, tohum = 5) => new Savas(0, guclu(kat), rastgeleKur(tohum), [], undefined, 0, null, { dalga });
/** Her adımda `bak` çağrılır. */
function oynat(s: Savas, sure: number, bak: (olaylar: ReturnType<Savas['ilerle']>, an: number) => void = () => {}): void {
  for (let an = 0; an < sure && s.sonuc === 'suruyor'; an += DT) bak(s.ilerle(DT), an);
}

describe('Kara Delik: dalgalar', () => {
  it('sayılar dalgayla artar, her 10. dalga baskındır, Ana Kurtçuk 30 ve 60\'tadır', () => {
    expect(dalgaSayisi(9)).toBeLessThan(dalgaSayisi(10));
    expect(dalgaSayisi(11)).toBeLessThan(dalgaSayisi(10));
    expect(dalgaSayisi(10) / ((dalgaSayisi(9) + dalgaSayisi(11)) / 2)).toBeCloseTo(1.5, 0);
    expect([29, 30, 45, 60].map(anaSayisi)).toEqual([0, 1, 0, 2]);
    expect([1, 10, 11, 45, 46, 60].map((d) => dalgaKarisimi(d).dusman)).toEqual([8, 8, 10, 19, 13, 11]);
    expect(yaratikGucu('kurtcuk', 20).can).toBeGreaterThan(yaratikGucu('kurtcuk', 19).can);
    expect(yaratikGucu('anaKurtcuk', 30).can / yaratikGucu('kurtcuk', 30).can).toBeCloseTo(15);
  });
  it('başlangıç dalgası en iyinin 10 gerisidir, en az 1', () => {
    expect([0, 5, 11, 12, 34].map(baslangicDalgasi)).toEqual([1, 1, 1, 2, 24]);
  });
  it('arı ve binici gelince kurtçuğun yerleri azalır', () => {
    expect([1, 15, 16, 46].map((d) => acikYerler(d).length)).toEqual([8, 8, 5, 3]);
  });
});

describe('Kara Delik: savaş', () => {
  it('her delikten tek düşman çıkar, delik ve düşman sayısı sınırı aşmaz, delikler birbirinden uzaktır', () => {
    for (const dalga of [1, 13, 24, 45]) {
      const s = kur(dalga, 0);
      const cikan = new Map<number, Set<number>>();
      let enCok = 0;
      oynat(s, 60, () => {
        const { delikler } = s.kapi!.goruntu;
        const acik = delikler.filter((d) => d.kapanma === null);
        expect(acik.length).toBeLessThanOrEqual(dalgaKarisimi(dalga).delik);
        expect(s.dusmanlar.length).toBeLessThanOrEqual(dalgaKarisimi(dalga).dusman);
        enCok = Math.max(enCok, s.dusmanlar.length);
        delikler.forEach((a, i) => delikler.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(veri.delik.enAzAra)));
        for (const d of delikler) if (d.cikan !== null) cikan.set(d.id, (cikan.get(d.id) ?? new Set()).add(d.cikan));
      });
      expect(enCok).toBe(Math.min(dalgaKarisimi(dalga).dusman, dalgaSayisi(dalga)));
      for (const c of cikan.values()) expect(c.size).toBe(1);
    }
  });
  it('kurtçuk delikten tamamen çıkmadan vurulmaz, sonra yapışıp ölene kadar ısırır', () => {
    const s = kur(1, 0);
    const isiriklar: number[] = [];
    let onceki = s.can;
    oynat(s, 25, (olaylar, an) => {
      for (const d of s.dusmanlar) if (d.yaratik!.hal === 'cikiyor') expect(d.giris).toBeLessThan(1);
      const vuran = olaylar.filter((o) => o.tur === 'yaratikVurdu').length;
      // Hasar yalnızca efekt gemiye değince işler
      if (vuran === 0) expect(s.can).toBe(onceki);
      else { expect(s.can).toBeLessThan(onceki); isiriklar.push(an); }
      onceki = s.can;
    });
    expect(isiriklar.length).toBeGreaterThan(20);
    const yerler = s.dusmanlar.map((d) => d.yaratik!.yer);
    expect(new Set(yerler).size).toBe(8);
    expect(s.dusmanlar.every((d) => d.yaratik!.hal === 'saldiriyor')).toBe(true);
  });
  it('yer dolunca ötekiler dağınık bekleyip zayıf tükürür, yer açılınca en yakını gider', () => {
    const s = kur(13, 0);
    let tukuruk = 0;
    oynat(s, 30, (o) => { tukuruk += o.filter((x) => x.tur === 'yaratikVurdu' && x.efekt === 'tukuruk').length; });
    const bekleyen = s.dusmanlar.filter((d) => d.yaratik!.yer === null);
    expect(bekleyen.length).toBe(2);
    expect(tukuruk).toBeGreaterThan(5);
    const [a, b] = bekleyen.map((d) => d.yaratik!);
    expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThan(40);
    const yapisan = s.dusmanlar.find((d) => d.yaratik!.yer === 0)!;
    yapisan.yanik = { hasar: 1e12, kalan: 0.5 };
    for (let i = 0; i < 40 && s.dusmanlar.includes(yapisan); i++) s.ilerle(DT);
    s.ilerle(DT);
    expect(s.dusmanlar.some((d) => d.yaratik!.yer === 0)).toBe(true);
    expect(s.dusmanlar.find((d) => d.yaratik!.yer === 0)!.yaratik!.hal).toBe('gidiyor');
  });
  it('ilk 15 dalga yalnız kurtçuktur, sonra arı, zırhlı arı ve binici gelir', () => {
    for (let d = 1; d <= 60; d++) {
      const k = dalgaDusmanlari(d);
      expect(k.kurtcuk + k.ari + k.zirhliAri + k.binici).toBe(dalgaSayisi(d));
      expect(Math.min(...Object.values(k))).toBeGreaterThanOrEqual(0);
      if (d <= 15) expect(k.kurtcuk).toBe(dalgaSayisi(d));
      if (d < 26) expect(k.zirhliAri).toBe(0);
      expect(k.binici > 0).toBe(d >= 46);
    }
  });
  it.each([['ari', 42, 'igne', ['sokma', 'sokma']], ['binici', 55, 'mizrak', ['biniciVurusu', 'biniciVurusu']]] as const)('%s önce 2 kez atar, yaklaşıp 2 kez vurur, çekilip yeniden başlar', (soy, dalga, mermi, vuruslar) => {
    const s = kur(dalga, 0);
    const yol = new Map<number, string[]>();
    let mermiVurdu = 0;
    oynat(s, 90, (olaylar) => {
      mermiVurdu += olaylar.filter((o) => o.tur === 'yaratikVurdu' && o.efekt === mermi).length;
      for (const d of s.dusmanlar) {
        const y = d.yaratik!;
        if (soyu(y.tur) !== soy) continue;
        const adimlar = yol.get(d.id) ?? [];
        yol.set(d.id, adimlar);
        const ad = y.hal === 'saldiriyor' ? `saldiriyor${y.vurus}` : y.hal;
        if (ad !== 'bekliyor' && adimlar.at(-1) !== ad) adimlar.push(ad);
        else if (ad === 'bekliyor' && adimlar.at(-1) === 'atiyor') adimlar.push('ara');
      }
      // Yerler paylaşılmaz
      const yerler = s.dusmanlar.filter((d) => soyu(d.yaratik!.tur) === soy && d.yaratik!.yer !== null).map((d) => d.yaratik!.yer);
      expect(new Set(yerler).size).toBe(yerler.length);
    });
    expect(mermiVurdu).toBeGreaterThan(5);
    expect(vuruslar.length).toBe(2);
    const turlar = [...yol.values()].map((a) => a.join(' ')).filter((a) => a.includes('cekiliyor'));
    expect(turlar.length).toBeGreaterThan(2);
    for (const t of turlar) {
      expect(t).toMatch(/^cikiyor atiyor ara atiyor /);
      expect(t).toMatch(/gidiyor saldiriyor0 saldiriyor1 cekiliyor/);
      expect(t).not.toMatch(/cekiliyor (atiyor ara )?gidiyor/);
    }
  });
  it('binici şeridin üstünden taşmayacak yerde durur', () => {
    const s = kur(55, 0);
    oynat(s, 40, () => {
      for (const d of s.dusmanlar) if (d.yaratik!.tur === 'binici' && d.yaratik!.durak) expect(d.yaratik!.durak.y).toBeGreaterThanOrEqual(veri.govde.binici.enUst);
    });
  });
  it('dalga temizlenince hemen sonraki başlar, 8 dakikada ya da 60. dalgada biter', () => {
    const s = kur(1, 1e6);
    const dalgalar: number[] = [];
    oynat(s, 60, (o) => o.forEach((x) => x.tur === 'kapiDalgasi' && dalgalar.push(x.dalga)));
    expect(dalgalar.slice(0, 3)).toEqual([2, 3, 4]);
    expect(s.kapi!.gecilen).toBe(dalgalar.length);
    const son = kur(60, 1e12);
    oynat(son, 200);
    expect(son.sonuc).toBe('kazandi');
    expect(son.kapi!.gecilen).toBe(1);
    const uzun = kur(1, 0);
    oynat(uzun, 500);
    expect(uzun.kapi!.sure).toBe(0);
    expect(uzun.sonuc).toBe('kazandi');
    expect(uzun.kapi!.gecilen).toBe(0);
  });
  it('Ana Kurtçuk ölünce 6 kurtçuğa bölünür', () => {
    const s = kur(30, 1e12);
    let once = 0;
    let bolundu = false;
    oynat(s, 60, (o) => {
      const ana = o.some((x) => x.tur === 'olum');
      if (ana && s.dusmanlar.filter((d) => d.yaratik!.hal !== 'cikiyor').length >= once + 5) bolundu = true;
      once = s.dusmanlar.filter((d) => d.yaratik!.hal !== 'cikiyor').length;
      if (s.kapi!.dalga === 31) s.sonuc = 'kazandi';
    });
    expect(bolundu).toBe(true);
    expect(s.kapi!.dalga).toBe(31);
  });
});

it('giriş süresince normal savaş bekler, sonra kaldığı yerden sürer, ödül gelmez', () => {
  const oyun = new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
  for (let i = 0; i < 40; i++) oyun.ilerle(DT);
  const { savas } = oyun;
  const [sure, altin, tecrube] = [savas.sure, oyun.durum.altin, JSON.stringify(oyun.durum.tecrube)];
  let gecilen = -1;
  oyun.kapiBitti = (s) => (gecilen = s.kapi!.gecilen);
  oyun.kapiBaslat(1);
  const olaylar: OyunOlayi[] = [];
  expect(oyun.goruntu().kapi?.dalga).toBe(1);
  expect(oyun.goruntu().destekler).toEqual([]);
  for (let i = 0; i < 12000 && oyun.kapi; i++) olaylar.push(...oyun.ilerle(DT));
  expect(oyun.kapi).toBeNull();
  expect(gecilen).toBeGreaterThanOrEqual(0);
  expect(olaylar.some((o) => o.tur === 'altin' || o.tur === 'sandik' || o.tur === 'seviye')).toBe(false);
  expect([savas.sure, oyun.durum.altin, JSON.stringify(oyun.durum.tecrube)]).toEqual([sure, altin, tecrube]);
  expect(oyun.savas).toBe(savas);
  oyun.ilerle(DT);
  expect(oyun.savas.sure).toBeGreaterThan(sure);
});
