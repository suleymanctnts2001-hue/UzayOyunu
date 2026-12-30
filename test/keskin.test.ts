import { describe, expect, it } from 'vitest';
import { esyaUret } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import type { Ozellikler } from '../src/mantik/formuller';
import { kayitCoz, yeniDurum } from '../src/mantik/kayit';
import { komutUygula } from '../src/mantik/komut';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas, type SavasOlayi } from '../src/mantik/savas';
import { aktifDegerleri, type Aktif, type SavasYetenekleri, type SinifKurallari } from '../src/mantik/yetenek';
import { isinHali } from '../src/cizim/skillEfektleri';
import { VARSAYILAN_AYARLAR } from '../src/mantik/ayarlar';
import { sahipOlunanlar } from '../src/pencere/dlc';
import siniflar from '../src/veri/siniflar.json';

const { keskin } = siniflar;
/** Saldırı 1, kritik yok: hasar yüzdesi doğrudan okunur. */
const kur = (aktif: Aktif[] = [], ek: Partial<Ozellikler> = {}, usta: SavasYetenekleri['usta'] = null, n = 4) => {
  const s = new Savas(n, { ...keskin.temel, can: 1e6, saldiri: 1, kritikSansi: 0, ...ek }, rastgeleKur(1), [],
    { aktifler: aktif.map((id) => ({ id, seviye: 1 })), usta, kurallar: keskin.kurallar as SinifKurallari });
  esitle(s);
  return s;
};
const esitle = (s: Savas) => s.dusmanlar.forEach((d) => Object.assign(d, { can: 1e6, enCokCan: 1e6, giris: 1, atisaKalan: 1e9, kalkan: 0 }));
const yurut = (s: Savas, sn: number): SavasOlayi[] => Array.from({ length: Math.round(sn * 20) }, () => s.ilerle(0.05)).flat();
const vuruslar = (o: SavasOlayi[], id?: Aktif) =>
  o.filter((x): x is Extract<SavasOlayi, { tur: 'vurus' }> => x.tur === 'vurus' && x.hedef > 0 && x.yetenek === id);

describe('Keskin', () => {
  it('can sınırı en yüksek düşmanı hedefler, eşitlikte öndekini', () => {
    const s = kur();
    expect(s.dusmanlar.length).toBeGreaterThan(1);
    const [on, arka] = [s.dusmanlar[0]!, s.dusmanlar.at(-1)!];
    expect(new Set(vuruslar(yurut(s, 3)).map((v) => v.hedef))).toEqual(new Set([on.id]));
    arka.enCokCan = 2e6;
    yurut(s, 0.5); // Yoldaki atış
    expect(new Set(vuruslar(yurut(s, 3)).map((v) => v.hedef))).toEqual(new Set([arka.id]));
  });
  it('Keskin Atış %520, Geri Çekiliş %200 vurur ve 1,5 sn korur', () => {
    expect(vuruslar(yurut(kur(['keskin_atis']), 3), 'keskin_atis').map((v) => v.hasar)).toEqual([5.2]);
    const s = kur(['geri_cekilis']);
    s.can *= 0.4;
    s.dusmanlar[0]!.atisaKalan = 0.3;
    const olaylar = yurut(s, 1.4);
    expect(vuruslar(olaylar, 'geri_cekilis').map((v) => v.hasar)).toEqual([2]);
    expect([olaylar.some((o) => o.tur === 'kacinma'), olaylar.some((o) => o.tur === 'vurus' && o.hedef === 0)]).toEqual([true, false]);
    s.dusmanlar[0]!.atisaKalan = 0;
    expect(yurut(s, 1).some((o) => o.tur === 'vurus' && o.hedef === 0)).toBe(true);
  });
  it('işaretli hedef %25 fazla hasar alır, ölünce işaret geçer', () => {
    const s = kur(['hedef_isaretle']);
    const ilk = s.dusmanlar[0]!;
    yurut(s, 0.1);
    expect(s.isaretli).toBe(ilk.id);
    expect(vuruslar(yurut(s, 1))[0]!.hasar).toBeCloseTo(1.25);
    ilk.can = 0.1;
    ilk.yedek = 0;
    yurut(s, 2);
    expect(s.isaretli).toBe(s.dusmanlar[0]!.id);
    expect(s.isaretli).not.toBe(ilk.id);
    yurut(s, 5.2);
    expect(s.isaretli).toBeNull();
  });
  it('Delici Mermi herkese, Çoklu Nişan ayrı 3 hedefe vurur', () => {
    const s = kur(['delici_mermi']);
    const v = vuruslar(yurut(s, 3), 'delici_mermi');
    expect(v.map((x) => x.hedef)).toEqual(s.dusmanlar.map((d) => d.id));
    expect(v.every((x) => x.hasar === 2.4)).toBe(true);
    const c = kur(['coklu_nisan']);
    expect(vuruslar(yurut(c, 3), 'coklu_nisan').map((x) => x.hasar)).toEqual(Array(Math.min(3, c.dusmanlar.length)).fill(2));
  });
  it('Zayıf Nokta tam 3 atışı kritik yapar, sonra söner', () => {
    const s = kur(['zayif_nokta']);
    expect(vuruslar(yurut(s, 9)).slice(0, 5).map((v) => v.kritik)).toEqual([true, true, true, false, false]);
    expect(s.etkinSkiller).toEqual([]);
  });
  it('Zaman Odağı yavaşlatır, boss yarısını hisseder; Zırh Eriten savunmayı düşürür', () => {
    const s = kur(['zaman_odagi']);
    yurut(s, 0.2);
    expect(s.dusmanlar.map((d) => d.yavasOrani)).toEqual(s.dusmanlar.map(() => 0.4));
    s.dusmanlar[0]!.yuva = 4; // Boss yeri
    s.dusmanlar[0]!.yavas = 0;
    yurut(s, 0.1);
    expect(s.dusmanlar.find((d) => d.yuva === 4)!.yavasOrani).toBe(0.2);
    const z = kur(['zirh_eriten']);
    const ilk = z.dusmanlar[0]!;
    expect(vuruslar(yurut(z, 1), 'zirh_eriten')[0]!.hasar).toBe(3);
    expect(ilk.zayif.oran).toBe(0.3);
  });
  it('Yıldız Delen gecikmeden sonra hedefe tam, ötekilere üçte bir vurur, ikisi de seviyeyle artar', () => {
    const s = kur(['yildiz_delen']);
    expect(vuruslar(yurut(s, 0.5), 'yildiz_delen')).toEqual([]);
    const v = vuruslar(yurut(s, 0.3), 'yildiz_delen').map((x) => x.hasar);
    expect(v).toEqual([9.6, ...Array(s.dusmanlar.length - 1).fill(3.2)]);
    const { etki } = aktifDegerleri('yildiz_delen', 10);
    expect(etki['hasar']! / etki['hat']!).toBeCloseTo(3);
    expect(isinHali(0.2, 0.5)).toMatchObject({ kalinlik: 0 });
    expect(isinHali(0.8, 0.5)).toEqual({ dolum: 1, kalinlik: 1 });
    expect(isinHali(2, 0.5)).toBeNull();
  });
  it('ustalar: 4 sn sonra %80 güçlü atış, bossa %20, %15 ikinci atış', () => {
    const sabir = vuruslar(yurut(kur([], {}, 'olumcul_sabir'), 14)).map((v) => +v.hasar.toFixed(2));
    expect(new Set(sabir)).toEqual(new Set([1, 1.8]));
    const b = kur([], {}, 'boss_avcisi');
    b.dusmanlar[0]!.yuva = 4;
    b.dusmanlar[0]!.enCokCan = 2e6;
    expect(vuruslar(yurut(b, 1))[0]!.hasar).toBeCloseTo(1.2);
    const say = (usta: SavasYetenekleri['usta']) => vuruslar(yurut(kur([], {}, usta), 400)).length;
    const oran = say('cifte_delik') / say(null);
    expect(oran).toBeGreaterThan(1.08);
    expect(oran).toBeLessThan(1.23);
  });
});

describe('DLC sahipliği', () => {
  const oyunKur = () => new Oyun({ ...yeniDurum(0), n: 20, enYuksek: 20 }, rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
  it('sahip olunmayan sınıf seçilemez, sahip olunca seçilir', async () => {
    const o = oyunKur();
    expect((await komutUygula(o, { tur: 'sinifSec', sinif: 'keskin' })).tamam).toBe(false);
    o.dlcAyarla(['keskin']);
    expect((await komutUygula(o, { tur: 'sinifSec', sinif: 'keskin' })).tamam).toBe(true);
    o.bolumeGit(3);
    // Sahiplik biterse Avcı kaldığı yerden sürer, Keskin'in ilerlemesi saklanır.
    const kayitli = new Oyun(kayitCoz(JSON.stringify(o.durum)), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
    kayitli.dlcAyarla([]);
    expect([kayitli.durum.sinif, kayitli.durum.n, kayitli.durum.sinifBolumu.keskin]).toEqual(['avci', 20, 3]);
  });
  it('silahı yalnızca sahip olana düşer', async () => {
    const modeller = async (o: Oyun) => {
      const m = new Set<string>();
      for (let i = 0; i < 600; i++) {
        o.durum.sandiklar.normal.push(1);
        o.durum.canta.length = 0;
        const r = await o.depo.sandikAc('normal');
        if (r.tamam) m.add(r.esya.model);
      }
      return m;
    };
    const o = oyunKur();
    o.dlcAyarla([]);
    expect(await modeller(o)).not.toContain(keskin.anaSilah);
    o.dlcAyarla(['keskin']);
    const m = await modeller(o);
    for (const x of [keskin.anaSilah, keskin.yanSilah, siniflar.avci.anaSilah]) expect(m).toContain(x);
    const r = rastgeleKur(4);
    for (let i = 0; i < 500; i++) expect(esyaUret('x', 'normal', 1, r).model).not.toBe(keskin.anaSilah);
  });
  it('tek denetim ayara bakar', () => {
    expect(sahipOlunanlar(VARSAYILAN_AYARLAR)).toEqual({ ozelDepo: false, siniflar: [], pazar: false, korsan: false });
    expect(sahipOlunanlar({ ...VARSAYILAN_AYARLAR, dlcSinifDeneme: true }).siniflar).toEqual(['keskin', 'hayalet', 'firtina', 'tasiyici']);
  });
});
