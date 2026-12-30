import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sezon as SEZON } from '../src/veri/siralama.json';

const klasor = mkdtempSync(join(tmpdir(), 'siralama-'));
const dosya = join(klasor, 's.json');
const KAPI = 18_090;
const SIFRE = 'deneme-sifresi-1234';
const kok = `http://127.0.0.1:${KAPI}/api`;
let surec: ChildProcess;
const ac = () => new Promise<void>((tamam, hata) => {
  surec = spawn(process.execPath, ['sunucu/siralama.mjs'], { env: { ...process.env, SIRALAMA_DOSYASI: dosya, SIRALAMA_KAPISI: String(KAPI), SIRALAMA_YONETICI: SIFRE, BOTLAR: '0' } });
  surec.stdout!.once('data', () => tamam());
  surec.once('error', hata);
});
const kapat = () => new Promise((tamam) => { surec.once('exit', tamam); surec.kill('SIGTERM'); });
const oyuncu = (n: number) => ({ id: `00000000-0000-0000-0000-00000000000${n}`, anahtar: String(n).repeat(64) });
const yolla = async (yol: string, b: object | string) => (await fetch(`${kok}/${yol}`, { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) })).status;
const liste = async (ad: string, n = 1) => (await fetch(`${kok}/liste?ad=${ad}&id=${oyuncu(n).id}`)).json() as Promise<{ satirlar: { ad: string; puan: number; sira: number }[]; ben: { sira: number } | null }>;
const skor = (n: number, ad: string, puan: unknown) => yolla('skor', { ...oyuncu(n), liste: ad, puan, ek: [1, 0, 5], sezon: SEZON });

beforeAll(ac);
afterAll(async () => { await kapat(); rmSync(klasor, { recursive: true }); });

describe('deneme sıralama sunucusu', () => {
  it('ad seçilir, aynı ad ikinci kişiye verilmez, sonradan değişir', async () => {
    expect(await yolla('isim', { ...oyuncu(1), ad: 'Çılgın Pilot' })).toBe(200);
    expect(await yolla('isim', { ...oyuncu(2), ad: 'çılgın_pilot' })).toBe(409);
    expect(await yolla('isim', { ...oyuncu(2), ad: 'Ayşe' })).toBe(200);
    expect(await yolla('isim', { ...oyuncu(2), ad: 'Ayşe 2' })).toBe(200);
    for (const ad of ['ab', 'x'.repeat(17), '<b>ad</b>', '   ', 5]) expect(await yolla('isim', { ...oyuncu(3), ad })).toBe(400);
  });
  it('başkasının adına yazılamaz', async () => {
    expect(await yolla('isim', { ...oyuncu(1), anahtar: '9'.repeat(64), ad: 'Hırsız' })).toBe(403);
    expect(await yolla('skor', { ...oyuncu(1), anahtar: '9'.repeat(64), liste: 'seviye', puan: 99, ek: [] })).toBe(403);
    expect(await skor(4, 'seviye', 5)).toBe(404);
  });
  it('en iyi skor kalır, hızlı bossta az olan üsttedir', async () => {
    for (const [n, ad, puan] of [[1, 'seviye', 50], [1, 'seviye', 20], [2, 'seviye', 70], [1, 'hizli_boss_avci', 900], [1, 'hizli_boss_avci', 1200], [2, 'hizli_boss_avci', 1000]] as const) {
      expect(await skor(n, ad, puan)).toBe(200);
    }
    const s = await liste('seviye');
    expect(s.satirlar.map((x) => [x.sira, x.ad, x.puan])).toEqual([[1, 'Ayşe 2', 70], [2, 'Çılgın Pilot', 50]]);
    expect(s.ben?.sira).toBe(2);
    expect(JSON.stringify(s)).not.toContain('anahtar');
    expect((await liste('hizli_boss_avci')).satirlar.map((x) => x.puan)).toEqual([900, 1000]);
    expect((await liste('altin_h20261228')).satirlar).toEqual([]);
  });
  it('Korsan Avcısı unvanı skorla gelir, başkaları da görür, geri alınmaz', async () => {
    const yaz = (korsan: unknown) => yolla('skor', { ...oyuncu(1), liste: 'seviye', puan: 50, ek: [1, 0, 5], sezon: SEZON, korsan });
    const gor = async () => ((await liste('seviye', 2)).satirlar as { ad: string; korsan?: boolean }[]).map((x) => [x.ad, x.korsan]);
    await yaz('evet');
    expect(await gor()).toEqual([['Ayşe 2', undefined], ['Çılgın Pilot', undefined]]);
    await yaz(true);
    await yaz(undefined);
    expect(await gor()).toEqual([['Ayşe 2', undefined], ['Çılgın Pilot', true]]);
  });
  it('bozuk istekleri reddeder ve ayakta kalır', async () => {
    for (const p of [-1, 1.5, '5', null, 3e9]) expect(await skor(1, 'seviye', p)).toBe(400);
    for (const l of ['__proto__', 'seviye_yok', 'constructor', '../x']) expect(await skor(1, l, 5)).toBe(400);
    expect(await yolla('isim', '{')).toBe(413);
    expect(await yolla('isim', 'null')).toBe(413);
    expect(await yolla('isim', { ad: 'x'.repeat(5000) })).toBe(413);
    expect((await liste('seviye')).satirlar).toHaveLength(2);
  });
  it('Dünya Bossu istekleri yalnızca kimliğini kanıtlayana açıktır', async () => {
    expect(await yolla('etkinlik/durum', oyuncu(2))).toBe(200);
    expect(await yolla('etkinlik/durum', { ...oyuncu(2), anahtar: '9'.repeat(64) })).toBe(403);
    expect(await yolla('etkinlik/basla', oyuncu(7))).toBe(404);
    expect(await yolla('etkinlik/hasar', { id: 'x' })).toBe(400);
    const l = await (await fetch(`${kok}/etkinlik/liste?id=${oyuncu(2).id}`)).json();
    expect(l).toEqual({ filolar: [], filom: null, kisi: 0, satirlar: [], cevre: [] });
  });
  it('Kara Delik istekleri yalnızca kimliğini kanıtlayana açıktır', async () => {
    expect(await yolla('karaDelik/durum', oyuncu(2))).toBe(200);
    expect(await yolla('karaDelik/durum', { ...oyuncu(2), anahtar: '9'.repeat(64) })).toBe(403);
    expect(await yolla('karaDelik/basla', oyuncu(7))).toBe(404);
    expect(await yolla('karaDelik/dalga', { ...oyuncu(2), hafta: 1, no: 1, dalga: 5 })).toBe(409);
    expect(await yolla('karaDelik/sil', oyuncu(2))).toBe(404);
  });
  it('yönetici şifresiz giremez, oyuncuyu gizler ve geri açar', async () => {
    const yonet = async (b: object) => { const y = await fetch(`${kok}/yonetim`, { method: 'POST', body: JSON.stringify(b) }); return { kod: y.status, ...(await y.json()) as { oyuncular?: { ad: string; engelli: boolean }[] } }; };
    for (const b of [{}, { sifre: '' }, { sifre: 'yanlis' }]) expect(await yonet(b)).toEqual({ kod: 403 });
    expect((await yonet({ sifre: SIFRE })).oyuncular).toHaveLength(2);
    await yonet({ sifre: SIFRE, is: 'engelle', id: oyuncu(2).id });
    expect((await liste('seviye')).satirlar.map((x) => x.ad)).toEqual(['Çılgın Pilot']);
    expect(await skor(2, 'seviye', 90)).toBe(403);
    await yolla('isim', { ...oyuncu(2), ad: 'Kaçak' }); // Ad değiştirmek engeli kaldırmaz
    expect((await liste('seviye')).satirlar).toHaveLength(1);
    await yonet({ sifre: SIFRE, is: 'engelle', id: oyuncu(2).id });
    expect((await liste('seviye')).satirlar).toHaveLength(2);
  });
  it('admin yapılan hesap listede etiketli görünür, kendini sıfırlar, adminlik alınınca skorları silinir', async () => {
    const ben = async (n: number) => (await fetch(`${kok}/ben`, { method: 'POST', body: JSON.stringify(oyuncu(n)) })).json();
    const komut = (...girdi: string[]) => spawnSync(process.execPath, ['sunucu/admin.mjs', ...girdi], { encoding: 'utf8', env: { ...process.env, SIRALAMA_KAPISI: String(KAPI), SIRALAMA_YONETICI: SIFRE } });
    expect(await ben(1)).toEqual({ yonetici: false });
    expect(await yolla('sifirla', oyuncu(1))).toBe(403);
    expect(komut('Yok', 'Böyle').status).toBe(1);
    expect(komut('çılgın', 'pilot').stdout).toContain('Çılgın Pilot artık admin');
    expect(komut().stdout).toContain('Çılgın Pilot  [ADMIN]');
    expect(await ben(1)).toEqual({ yonetici: true });
    expect((await liste('seviye')).satirlar.map((x) => 'yonetici' in x)).toEqual([false, true]);
    expect(await yolla('sifirla', { ...oyuncu(1), anahtar: '9'.repeat(64) })).toBe(403);
    expect(await yolla('sifirla', oyuncu(1))).toBe(200);
    expect((await liste('seviye')).ben).toBeNull();
    await skor(1, 'seviye', 10);
    expect(komut('--kaldir', 'Çılgın Pilot').status).toBe(0);
    expect(await ben(1)).toEqual({ yonetici: false });
    expect((await liste('seviye')).ben).toBeNull();
    await skor(1, 'seviye', 50);
  });
  it('filo yalnızca kimliğini kanıtlayana açıktır, aynı anda gelen kabuller 20 kişiyi aşmaz', async () => {
    const kisi = (n: number) => ({ id: `00000000-0000-0000-0001-0000000000${String(n).padStart(2, '0')}`, anahtar: 'a'.repeat(64) });
    const filo = async (n: number, is: string, ek: object = {}) => {
      const c = await fetch(`${kok}/filo/islem`, { method: 'POST', body: JSON.stringify({ ...kisi(n), is, ...ek }) });
      return { kod: c.status, ...(await c.json().catch(() => ({}))) } as { kod: number; hata?: string; filo?: { no: number; uye: number } };
    };
    for (let n = 1; n <= 25; n++) await yolla('isim', { ...kisi(n), ad: `Filocu ${n}` });
    const yeni = { ad: 'Nova Süvarileri', etiket: 'NOVA', simge: 'yildiz', renk: 'mor', katilim: 'basvuru' };
    expect(await filo(1, 'kur', yeni)).toMatchObject({ kod: 403, hata: 'bolumGerek' });
    await yolla('skor', { ...kisi(1), liste: 'bolum', puan: 11_000, ek: [1, 0, 5], sezon: SEZON });
    const kurulan = await filo(1, 'kur', yeni);
    expect(kurulan.kod).toBe(200);
    const { no } = kurulan.filo!;
    expect(await yolla('filo/islem', { ...kisi(1), anahtar: '9'.repeat(64), is: 'dagit', ad: yeni.ad })).toBe(403);
    expect(await yolla('filo/durum', { ...kisi(40) })).toBe(404);
    expect(await yolla('filo/islem', { ...kisi(1), is: 'constructor' })).toBe(400);
    for (let n = 2; n <= 25; n++) expect((await filo(n, 'katil', { no })).kod).toBe(200);
    const sonuc = await Promise.all(Array.from({ length: 24 }, (_, i) => filo(1, 'kabul', { kim: kisi(i + 2).id })));
    expect([sonuc.filter((x) => x.kod === 200).length, sonuc.filter((x) => x.hata === 'dolu').length]).toEqual([19, 5]);
    expect((await filo(1, 'duyuru', { yazi: 'Selam' })).filo!.uye).toBe(20);
    const s = await (await fetch(`${kok}/liste?ad=bolum&id=${kisi(1).id}`)).json() as { ben: { etiket?: string } };
    expect(JSON.stringify(s)).toContain('"etiket":"NOVA"');
  });
  it('kapanıp açılınca kayıt durur, anahtar açık yazılmaz', async () => {
    await kapat();
    expect(readFileSync(dosya, 'utf8')).not.toContain(oyuncu(1).anahtar);
    await ac();
    expect((await liste('seviye')).satirlar).toHaveLength(2);
  });
  it('yeni sezonda skorlar yedeklenip silinir, adlar ve admin kalır, eski oyun skor yollayamaz', async () => {
    await kapat();
    const eski = JSON.parse(readFileSync(dosya, 'utf8'));
    eski.oyuncular[oyuncu(1).id].yonetici = true;
    writeFileSync(dosya, JSON.stringify({ ...eski, sezon: SEZON - 1, listeler: { seviye: { [oyuncu(1).id]: { puan: 13, ek: [] } } } }));
    await ac();
    expect((await liste('seviye')).satirlar).toEqual([]);
    expect(JSON.parse(readFileSync(`${dosya}.sezon${SEZON - 1}`, 'utf8')).listeler.seviye).toBeTruthy();
    expect(await yolla('skor', { ...oyuncu(1), liste: 'seviye', puan: 13, ek: [] })).toBe(409);
    expect(await skor(1, 'seviye', 1)).toBe(200);
    expect((await liste('seviye')).satirlar).toMatchObject([{ puan: 1, yonetici: true }]);
    await kapat();
    await ac(); // Aynı sezonda yeniden açılınca silinmez
    expect((await liste('seviye')).satirlar).toHaveLength(1);
  });
});
