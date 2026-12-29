import { sinEki } from '../src/dil';
import { readdirSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ayarCoz, VARSAYILAN_AYARLAR } from '../src/mantik/ayarlar';
import { yeniDurum } from '../src/mantik/kayit';
import { Oyun, type Goruntu } from '../src/mantik/oyun';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { rastgeleKur } from '../src/mantik/rastgele';
import { kareSesleri, komutSesleri, muzikSec } from '../src/mantik/sesler';
import { OtoGizleme, tamEkranMi } from '../src/mantik/tamEkran';
import { BOLUM_SAYISI } from '../src/mantik/bolum';
import { rutbeBul, RUTBELER } from '../src/mantik/rutbe';
import veri from '../src/veri/sesler.json';
import type { Esya } from '../src/mantik/esya';

const oyunKur = () => new Oyun(yeniDurum(0), rastgeleKur(1), new YerelKaynak(rastgeleKur(2), () => 'x'));
const g = oyunKur().goruntu();

describe('sesler', () => {
  it('listedeki her sesin ve her sektör müziğinin dosyası var', () => {
    const eksik = [...Object.keys(veri.efektler).map((x) => `efekt/${x}`), ...[1, 2, 3, 4, 5].map((n) => `muzik/sektor${n}`), 'muzik/boss']
      .filter((x) => !existsSync(`sesler/${x}.ogg`));
    expect(eksik).toEqual([]);
  });
  it('veri dosyasındaki eşlemeler var olan seslere gider', () => {
    for (const ad of [...Object.values(veri.sinifAtisi), ...Object.values(veri.yetenekSesi)]) expect(veri.efektler).toHaveProperty(ad);
  });
  it('aynı adımdaki aynı ses bir kez çalar, yanma sessizdir', () => {
    const vurus = { tur: 'vurus', hedef: 1, hasar: 5, kritik: false } as const;
    expect(kareSesleri(g, g, [vurus, vurus, { ...vurus, yanma: true }])).toEqual(['vurus']);
    expect(kareSesleri(g, g, [{ ...vurus, yanma: true }])).toEqual([]);
    expect(kareSesleri(g, g, [{ tur: 'olum', hedef: 1, tip: 'boss' }])).toEqual(['bossOlumu']);
  });
  it('boss uyarısı bossun ilk göründüğü adımda bir kez çalar', () => {
    const boss: Goruntu = { ...g, dusmanlar: [{ ...g.dusmanlar[0]!, id: 99, tip: 'boss' }] };
    expect(kareSesleri(g, boss, [])).toEqual(['bossUyarisi']);
    expect(kareSesleri(boss, boss, [])).toEqual([]);
  });
  it('müzik sektöre göre değişir, boss odasında boss müziği çalar', () => {
    expect(muzikSec({ n: 1, dalga: 5, dalgaSayisi: 6 })).toBe('sektor1');
    expect(muzikSec({ n: BOLUM_SAYISI - 1, dalga: 0, dalgaSayisi: 6 })).toBe('sektor5');
    expect(muzikSec({ n: BOLUM_SAYISI - 1, dalga: 5, dalgaSayisi: 6 })).toBe('boss');
  });
  it('işlem sesleri: efsanevi kutlanır, birleştirme sonucu ele vermez, hata sessizdir', () => {
    const esya = (nadirlik: number) => ({ tamam: true, esya: { nadirlik } as Esya }) as const;
    const adlar = (...a: Parameters<typeof komutSesleri>) => komutSesleri(...a).map((x) => x.ad);
    expect(adlar({ tur: 'sandikAc', sandik: 'boss' }, esya(4))).toEqual(['bossSandik', 'efsanevi']);
    expect(adlar({ tur: 'sandikAc', sandik: 'normal' }, esya(1))).toEqual(['normalSandik']);
    expect(adlar({ tur: 'birlestir', idler: [] }, { tamam: true })).toEqual(['uret']);
    expect(adlar({ tur: 'birlestir', idler: [] }, esya(5))).toEqual(['uret']);
    expect(adlar({ tur: 'parcala', id: 'x' }, { tamam: false, hata: 'hata.cantaDolu' })).toEqual([]);
  });
  it('ses kısık başlar, eski ve bozuk ayar dosyası bozmaz', () => {
    expect(VARSAYILAN_AYARLAR).toMatchObject({ efektSesi: 30, muzikSesi: 30, tamEkrandaGizle: true, tamEkrandaSustur: true, acilistaBaslat: false });
    expect(ayarCoz({ dil: 'en', efektSesi: 'bozuk', muzikSesi: 'kapali' })).toMatchObject({ dil: 'en', efektSesi: 30, muzikSesi: 0 });
    expect(['kapali', 'kisik', 'orta', 'yuksek', 'constructor'].map((x) => ayarCoz({ efektSesi: x }).efektSesi)).toEqual([0, 30, 60, 100, 30]);
    expect([35, 0, -5, 140, 12.4, NaN, null].map((x) => ayarCoz({ efektSesi: x }).efektSesi)).toEqual([35, 0, 0, 100, 12, 30, 30]);
  });
});

describe('tam ekran', () => {
  const ekran = { x: 0, y: 0, width: 1920, height: 1080 };
  const oyun = { sinif: 'UnityWndClass', alan: ekran, cerceveli: false, buyutulmus: false };
  it('ekranı kaplayan oyun tam ekrandır, masaüstü ve büyütülmüş pencere değildir', () => {
    expect(tamEkranMi(oyun, ekran)).toBe(true);
    expect(tamEkranMi({ ...oyun, sinif: 'WorkerW' }, ekran)).toBe(false);
    expect(tamEkranMi({ ...oyun, alan: { ...ekran, height: 1040 } }, ekran)).toBe(false);
    // Görev çubuğu gizliyken büyütülmüş pencere ekrandan 8 piksel taşar
    expect(tamEkranMi({ ...oyun, cerceveli: true, buyutulmus: true, alan: { x: -8, y: -8, width: 1936, height: 1096 } }, ekran)).toBe(false);
  });
  it('başka monitördeki tam ekran şeridi gizlemez', () => {
    expect(tamEkranMi({ ...oyun, alan: { ...ekran, x: 1920 } }, ekran)).toBe(false);
  });
  it('gizler, bitince geri getirir', () => {
    const o = new OtoGizleme();
    expect(o.guncelle(false, true)).toBeNull();
    expect(o.guncelle(true, true)).toBe('gizle');
    expect(o.guncelle(true, false)).toBeNull();
    expect(o.guncelle(false, false)).toBe('goster');
    expect(o.guncelle(false, true)).toBeNull();
  });
  it('oyuncunun gizlediğini açmaz, oyuncunun açtığını gizlemez', () => {
    const o = new OtoGizleme();
    o.elle();
    expect(o.guncelle(false, false)).toBeNull();
    expect(o.guncelle(true, true)).toBe('gizle');
    o.elle();
    expect(o.guncelle(true, true)).toBeNull();
    expect(o.guncelle(false, true)).toBeNull();
    expect(o.guncelle(true, true)).toBe('gizle');
  });
});

describe('rütbe', () => {
  it('reset sayısının adıdır, 15ten sonrası sayıyla gösterilir', () => {
    expect(rutbeBul(0)).toEqual({ sira: 0, ad: 'rutbe.er', kat: 1 });
    expect(rutbeBul(3).ad).toBe('rutbe.ustcavus');
    expect(rutbeBul(10).ad).toBe('rutbe.albay');
    expect(rutbeBul(15)).toEqual({ sira: 15, ad: 'rutbe.galaksi_maresali', kat: 1 });
    expect(rutbeBul(17)).toEqual({ sira: 15, ad: 'rutbe.galaksi_maresali', kat: 3 });
  });
  it('her rütbenin rozeti vardır', () => {
    expect(readdirSync('gorseller/rutbe').sort()).toEqual(RUTBELER.map((ad, i) => `${String(i).padStart(2, '0')}_${ad}.png`));
  });
  it('tebrik eki son ünlüye uyar', () => {
    expect(['Er', 'Onbaşı', 'Çavuş', 'Albay', 'Orgeneral', 'Galaksi Mareşali', 'Galaksi Mareşali 3', 'Galaksi Mareşali 6', 'Galaksi Mareşali 10'].map(sinEki))
      .toEqual(['sin', 'sın', 'sun', 'sın', 'sin', 'sin', 'sün', 'sın', 'sun']);
  });
  it('özelliğin dört kaynağı toplanınca kendisini verir', () => {
    const o = oyunKur();
    for (const [ad, x] of Object.entries(o.ozellikler)) expect(o.kaynaklar[ad as keyof typeof o.ozellikler].reduce((a, b) => a + b, 0), ad).toBeCloseTo(x);
  });
});
