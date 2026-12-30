// Arkadaş denemesinin sıralama sunucusu (dokuman/SUNUCU.md). Steam'e geçince gerekmez.
// Kendi başına çalışır, paket istemez. Caddy /api/ isteklerini buraya yollar, dışarıdan doğrudan erişilmez.
// Kimlik ve gizli anahtar oyunda üretilir. Sunucu anahtarın yalnızca özetini tutar.
import { fork } from 'node:child_process';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { copyFileSync, readFileSync, renameSync, rmSync, watchFile, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { etkinlikKur } from './etkinlik.mjs';
import { filoKur } from './filo.mjs';
import { karaDelikKur } from './karaDelik.mjs';

const DOSYA = process.env.SIRALAMA_DOSYASI ?? 'siralama.json';
const KAPI = Number(process.env.SIRALAMA_KAPISI ?? 8090);
const { siniflar, sezon: SEZON } = JSON.parse(readFileSync(new URL('../src/veri/siralama.json', import.meta.url), 'utf8'));
const ETKINLIK_AYARI = new URL('../src/veri/yildizYiyen.json', import.meta.url);
const FILO_AYARI = new URL('../src/veri/filo.json', import.meta.url);
const KAPI_AYARI = new URL('../src/veri/karaDelik.json', import.meta.url);
const LISTE = new RegExp(`^(seviye|bolum|hasar|sure|rutbe|guc|boss|dusman|altin|efsanevi|hizli_boss|sandik)(_(${siniflar.join('|')}|h\\d{8}))?$`);
const artanMi = (liste) => liste.startsWith('hizli_boss');
const AD = /^[\p{L}\p{N}](?:[\p{L}\p{N} _.-]{1,14})[\p{L}\p{N}]$/u;
const ENCOK_OYUNCU = 1000;
const GOVDE = 2048;
const DAKIKADA = 240;

let veri = { oyuncular: {}, listeler: {} };
try {
  veri = JSON.parse(readFileSync(DOSYA, 'utf8'));
} catch (hata) {
  if (hata.code !== 'ENOENT') throw hata; // Bozuk dosyanın üstüne yazılmasın
}
let degisti = false;
// Yeni sezon: eski listeler yedeklenir, herkes sıfırdan başlar. Adlar, adminler ve engeller kalır
if ((veri.sezon ?? 1) < SEZON) {
  if (Object.keys(veri.oyuncular).length) copyFileSync(DOSYA, `${DOSYA}.sezon${veri.sezon ?? 1}`);
  veri.listeler = {};
  veri.sezon = SEZON;
  degisti = true;
}
function kaydet() {
  if (!degisti) return;
  degisti = false;
  writeFileSync(`${DOSYA}.gecici`, JSON.stringify(veri), { flush: true });
  renameSync(`${DOSYA}.gecici`, DOSYA);
}

/**
 * Sıralamayı canlandıran 10 oyuncu ayrı süreçte oynar (botlar.ts). Yalnızca yönetici sayfası bot olduklarını gösterir.
 * Kapatılınca adları, skorları ve kayıtları silinir, yeniden açılınca 1. seviyeden başlarlar.
 */
const BOT_ANAHTARI = randomBytes(24).toString('hex');
const BOT_DOSYASI = `${DOSYA}.botlar`;
const BOT_ACIK = process.env.BOTLAR !== '0';
const kok = fileURLToPath(new URL('..', import.meta.url));
let botlar = null;
let kapaniyor = false;
function botlariAc() {
  if (!BOT_ACIK || botlar || kapaniyor || veri.botlarKapali) return;
  const surec = (botlar = fork('sunucu/botlar.ts', { cwd: kok, execArgv: ['--import', 'tsx'], env: { ...process.env, SIRALAMA_YONETICI: '', BOT_DOSYASI, BOT_ANAHTARI } }));
  const bitti = () => {
    if (botlar !== surec) return;
    botlar = null;
    setTimeout(botlariAc, 60_000).unref(); // Yeni sürüm kurulurken paketler bir süre yoktur
  };
  surec.once('exit', bitti);
  surec.once('error', bitti);
}
async function botlariDegistir() {
  veri.botlarKapali = !veri.botlarKapali;
  degisti = true;
  if (!veri.botlarKapali) return botlariAc();
  const surec = botlar;
  botlar = null;
  if (surec && surec.exitCode === null) {
    await new Promise((tamam) => { surec.once('exit', tamam); surec.kill('SIGTERM'); });
  }
  rmSync(BOT_DOSYASI, { force: true });
  for (const [id, o] of Object.entries(veri.oyuncular)) {
    if (!o.bot) continue;
    skorSil(id);
    filo.oyuncuSil(id);
    delete veri.oyuncular[id];
  }
}

const ozet = (x) => createHash('sha256').update(x).digest();
const metinMi = (x, en, boy) => typeof x === 'string' && x.length >= en && x.length <= boy;
const kimlikMi = (b) => metinMi(b?.id, 36, 36) && /^[0-9a-f-]+$/.test(b.id) && metinMi(b.anahtar, 32, 128);
const kendisi = (b) => {
  const o = Object.hasOwn(veri.oyuncular, b.id) ? veri.oyuncular[b.id] : null;
  return o && timingSafeEqual(Buffer.from(o.anahtar, 'hex'), ozet(b.anahtar)) ? o : null;
};
/** Oyun, hesabının admin olup olmadığını sorar. */
function ben(b) {
  if (!kimlikMi(b)) return 400;
  const o = kendisi(b);
  return o ? { yonetici: !!o.yonetici } : 404;
}
const skorSil = (id) => {
  for (const l of Object.values(veri.listeler)) delete l[id];
  etkinlik.sil(id);
  karaDelik.sil(id);
};
const puani = (ad, id) => Math.floor((veri.listeler[ad]?.[id]?.puan ?? 0) / 1000);
const ortam = {
  siniflar,
  degisti: () => { degisti = true; },
  oyuncu: (id) => (Object.hasOwn(veri.oyuncular, id) ? veri.oyuncular[id] : null),
  /** Oyuncu ya da ret kodu. Etkinlik ve filo oyuncunun kim olduğunu yalnızca buradan öğrenir, Steam kimliği gelince burası değişir. */
  kendisi: (b) => {
    if (!kimlikMi(b)) return 400;
    if (!Object.hasOwn(veri.oyuncular, b.id)) return 404;
    const o = kendisi(b);
    return o && !o.engelli ? o : 403;
  },
  seviye: (id) => (veri.listeler.seviye?.[id]?.puan ?? 1000) / 1000,
  reset: (id) => puani('rutbe', id),
  etiketi: (id) => filo.etiketi(id),
  filosu: (id) => filo.filosu(id),
  filoOzeti: (no) => filo.filoOzeti(no),
  saldirdi: (id) => filo.saldirdi(id),
  hasarVerdi: (id, kimlik, hasar) => filo.hasarVerdi(id, kimlik, hasar),
};
/** Gemi ve rütbe, seviye listesinin ek verisinden (`ekYaz`, src/mantik/siralama.ts). */
const gorunus = (id) => {
  const ek = veri.listeler.seviye?.[id]?.ek ?? [];
  return { gemi: siniflar[ek[4]] ?? 'avci', rutbe: ek[3] ?? 0 };
};
/** Arkadaş denemesinde bütün DLC'ler açıktır. Steam'e geçince sahiplik burada Steam'e sorulur, oyunun sözüne güvenilmez. */
const dlc = (_b, _ad) => true;
const etkinlik = etkinlikKur(JSON.parse(readFileSync(ETKINLIK_AYARI, 'utf8')), veri, { ...ortam, dlc });
const filo = filoKur(JSON.parse(readFileSync(FILO_AYARI, 'utf8')), veri, {
  ...ortam,
  oyuncuBul: (ad) => Object.keys(veri.oyuncular).find((id) => sade(veri.oyuncular[id].ad) === sade(ad)) ?? null,
  bolum: (id) => puani('bolum', id),
  gorunus,
  haftalik: (id, no) => etkinlik.haftalik(id, no),
  filoSiralari: () => etkinlik.filoSiralari(),
  cercevesi: (no) => etkinlik.cercevesi(no),
  hafta: () => etkinlik.hafta(),
  dlc,
});
const karaDelik = karaDelikKur(JSON.parse(readFileSync(KAPI_AYARI, 'utf8')), veri, {
  ...ortam,
  dlc,
  filoDaslari: (id) => filo.uyeleri(id)?.filter((x) => ortam.oyuncu(x) && !ortam.oyuncu(x).engelli).map((x) => ({ id: x, ad: ortam.oyuncu(x).ad, sinif: gorunus(x).gemi })) ?? null,
});
/** Admin kendi hesabını sıfırlar, adı kalır. */
function sifirla(b) {
  if (!kimlikMi(b)) return 400;
  if (!kendisi(b)?.yonetici) return 403;
  skorSil(b.id);
  degisti = true;
  return 200;
}
const sade = (ad) => ad.normalize('NFKC').toLocaleLowerCase('tr').replace(/[ _.-]/g, '');

function isim(b) {
  if (!kimlikMi(b) || typeof b.ad !== 'string') return 400;
  const ad = b.ad.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!AD.test(ad)) return 400;
  if (Object.entries(veri.oyuncular).some(([id, o]) => id !== b.id && sade(o.ad) === sade(ad))) return 409;
  const o = kendisi(b);
  if (!o && (Object.hasOwn(veri.oyuncular, b.id) || Object.keys(veri.oyuncular).length >= ENCOK_OYUNCU)) return 403;
  veri.oyuncular[b.id] = { ...o, ad, anahtar: ozet(b.anahtar).toString('hex'), son: Date.now(), ...(b.bot === BOT_ANAHTARI && { bot: true }) };
  degisti = true;
  return 200;
}

function skor(b) {
  if (!kimlikMi(b) || !metinMi(b.liste, 1, 40) || !LISTE.test(b.liste)) return 400;
  if (!Number.isInteger(b.puan) || b.puan < 0 || b.puan > 2_147_483_647) return 400;
  if (!Array.isArray(b.ek) || b.ek.length > 16 || !b.ek.every((x) => Number.isInteger(x) && x >= 0)) return 400;
  if (!Object.hasOwn(veri.oyuncular, b.id)) return 404; // Oyun adını yeniden gönderir
  const o = kendisi(b);
  if (!o || o.engelli) return 403;
  if (b.sezon !== SEZON) return 409; // Güncellenmemiş oyun eski ilerlemesini yollayamaz
  o.son = Date.now();
  if (b.korsan === true && !o.korsan) o.korsan = degisti = true; // Korsan Avcısı unvanı, geri alınmaz
  const liste = (veri.listeler[b.liste] ??= {});
  const eski = liste[b.id];
  if (!eski || (artanMi(b.liste) ? b.puan < eski.puan : b.puan > eski.puan)) {
    liste[b.id] = { puan: b.puan, ek: b.ek };
    degisti = true;
  }
  return 200;
}

function liste(ad, id) {
  if (!LISTE.test(ad ?? '')) return null;
  const yon = artanMi(ad) ? 1 : -1;
  const hepsi = Object.entries(veri.listeler[ad] ?? {}).filter(([x]) => Object.hasOwn(veri.oyuncular, x) && !veri.oyuncular[x].engelli)
    .sort((a, b) => yon * (a[1].puan - b[1].puan))
    .map(([x, { puan, ek }], i) => ({ id: x, ad: veri.oyuncular[x].ad, sira: i + 1, puan, ek, ...(veri.oyuncular[x].yonetici && { yonetici: true }), ...(veri.oyuncular[x].korsan && { korsan: true }), ...etkinlik.suslu(x), ...filo.etiketi(x) }));
  return { satirlar: hepsi.slice(0, 100), ben: hepsi.find((s) => s.id === id) ?? null };
}

// Yönetici sayfası (site/yonetim.html). Şifre sunucuda üretilir, depoda ve oyunda yoktur
const YONETICI = process.env.SIRALAMA_YONETICI ?? '';
async function yonet(b) {
  if (YONETICI.length < 16 || typeof b.sifre !== 'string' || !timingSafeEqual(ozet(b.sifre), ozet(YONETICI))) return null;
  const o = typeof b.id === 'string' && Object.hasOwn(veri.oyuncular, b.id) ? veri.oyuncular[b.id] : null;
  if (b.is === 'botlar') await botlariDegistir();
  if (o && b.is === 'engelle') o.engelli = !o.engelli;
  if (o && b.is === 'skorSil') skorSil(b.id);
  if (o && b.is === 'adminYap') o.yonetici = true;
  if (o && b.is === 'adminAl' && o.yonetici) {
    o.yonetici = false;
    skorSil(b.id); // Panelle yapılmış skorlar etiketsiz kalmasın
  }
  if (b.is === 'duyuruSil') filo.duyuruSil(b.no);
  if (o) degisti = true;
  return {
    bildirilenler: filo.bildirilenler(),
    botlar: BOT_ACIK && !veri.botlarKapali,
    oyuncular: Object.entries(veri.oyuncular).map(([id, { ad, son, engelli, yonetici, bot }]) => ({
      id, ad, son: son ?? 0, engelli: !!engelli, yonetici: !!yonetici, bot: !!bot, seviye: Math.floor((veri.listeler.seviye?.[id]?.puan ?? 0) / 1000), sure: veri.listeler.sure?.[id]?.puan ?? 0,
    })).sort((x, y) => y.son - x.son),
  };
}

const istekler = new Map();
setInterval(() => istekler.clear(), 60_000).unref();
function cokMu(istek) {
  const ip = String(istek.headers['x-forwarded-for'] ?? istek.socket.remoteAddress);
  const n = (istekler.get(ip) ?? 0) + 1;
  istekler.set(ip, n);
  return n > DAKIKADA;
}

const govde = async (istek) => {
  let metin = '';
  for await (const parca of istek) {
    metin += parca;
    if (metin.length > GOVDE) return null;
  }
  try {
    return JSON.parse(metin);
  } catch {
    return null;
  }
};
const sunucu = createServer(async (istek, yanit) => {
  const cevapla = (kod, icerik = {}) => {
    yanit.writeHead(kod, { 'content-type': 'application/json', 'cache-control': 'no-store', ...(kod === 413 && { connection: 'close' }) });
    yanit.end(JSON.stringify(icerik));
  };
  try {
    if (cokMu(istek)) return cevapla(429);
    const { pathname, searchParams } = new URL(istek.url, 'http://x');
    if (istek.method === 'GET' && pathname === '/api/liste') {
      const l = liste(searchParams.get('ad'), searchParams.get('id'));
      return cevapla(l ? 200 : 400, l ?? {});
    }
    if (istek.method === 'GET' && pathname === '/api/etkinlik/liste') return cevapla(200, etkinlik.liste(searchParams.get('id')));
    if (istek.method === 'POST' && pathname === '/api/yonetim') {
      const sonuc = await yonet((await govde(istek)) ?? {});
      return cevapla(sonuc ? 200 : 403, sonuc ?? {});
    }
    const is = istek.method === 'POST' && { '/api/isim': isim, '/api/skor': skor, '/api/ben': ben, '/api/sifirla': sifirla,
      '/api/etkinlik/durum': etkinlik.durum, '/api/etkinlik/basla': etkinlik.basla, '/api/etkinlik/hasar': etkinlik.hasar, '/api/etkinlik/odul': etkinlik.odul,
      '/api/karaDelik/durum': karaDelik.durum, '/api/karaDelik/basla': karaDelik.basla, '/api/karaDelik/dalga': karaDelik.dalga,
      '/api/filo/durum': filo.durum, '/api/filo/islem': filo.islem, '/api/filo/ara': filo.ara }[pathname];
    if (!is) return cevapla(404);
    const b = await govde(istek);
    const sonuc = b ? is(b) : 413;
    if (typeof sonuc === 'number') return cevapla(sonuc);
    return sonuc.hata ? cevapla(sonuc.kod, { hata: sonuc.hata, ...(sonuc.bitis && { bitis: sonuc.bitis }) }) : cevapla(200, sonuc);
  } catch (hata) {
    console.error(hata);
    if (!yanit.headersSent) cevapla(500);
  }
});
sunucu.listen(KAPI, '127.0.0.1', () => console.log(`Sıralama açık: ${KAPI}, ${Object.keys(veri.oyuncular).length} oyuncu`));
sunucu.on('listening', botlariAc);

setInterval(() => {
  etkinlik.guncelle(); // Pazartesi ödülleri kimse girmese de dağıtılır
  filo.guncelle();
  kaydet();
}, 5000);
const kapan = () => {
  kapaniyor = true;
  botlar?.kill('SIGTERM');
  kaydet();
  process.exit(0);
};
process.on('SIGTERM', kapan);
process.on('SIGINT', kapan);
// Yeni sürüm yayınlanınca bu dosya değişirse kapanır, systemd yenisini açar
for (const dosya of [import.meta.url, new URL('./etkinlik.mjs', import.meta.url), new URL('./filo.mjs', import.meta.url), new URL('./karaDelik.mjs', import.meta.url), new URL('./suzgec.mjs', import.meta.url), ETKINLIK_AYARI, FILO_AYARI, KAPI_AYARI]) watchFile(fileURLToPath(dosya), { interval: 10_000 }, kapan);
// Oyunun yeni sürümünde botlar da yeni kurallarla oynasın
watchFile(`${kok}package.json`, { interval: 10_000 }, () => botlar?.kill('SIGTERM'));
