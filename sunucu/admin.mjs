// Oyundaki bir hesabı admin yapar. VPS'te root olarak çalışır (dokuman/SUNUCU.md):
//   node admin.mjs              oyuncuları listeler
//   node admin.mjs Ad           admin yapar
//   node admin.mjs --kaldir Ad  adminliği alır, skorlarını siler
//   Ad yerine listedeki numara: --no 3
import { readFileSync } from 'node:fs';

const bitir = (yazi) => { console.error(yazi); process.exit(1); };
let sifre = process.env.SIRALAMA_YONETICI;
try {
  sifre ??= /^SIRALAMA_YONETICI=(\S+)/m.exec(readFileSync('/etc/starbelt-yonetici.conf', 'utf8'))?.[1];
} catch {
  bitir('Yönetici şifresi okunamadı. Bu komut VPS üzerinde root olarak çalışır.');
}
async function iste(icerik) {
  const yanit = await fetch(`http://127.0.0.1:${process.env.SIRALAMA_KAPISI ?? 8090}/api/yonetim`, { method: 'POST', body: JSON.stringify({ sifre, ...icerik }) })
    .catch(() => bitir('Sıralama sunucusu çalışmıyor: journalctl -u starbelt-siralama -n 30'));
  if (!yanit.ok) bitir(`Sunucu kabul etmedi (${yanit.status}).`);
  return (await yanit.json()).oyuncular.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}
const sade = (ad) => ad.normalize('NFKC').toLocaleLowerCase('tr').replace(/[ _.-]/g, '');

const girdi = process.argv.slice(2);
const kaldir = girdi[0] === '--kaldir' && !!girdi.shift();
const oyuncular = await iste({});
if (girdi.length === 0) {
  if (kaldir) bitir('Kimin adminliği alınacak? Örnek: --kaldir Ad');
  oyuncular.forEach((o, i) => console.log(`${i + 1}. ${o.ad}${o.yonetici ? '  [ADMIN]' : ''}${o.bot ? '  [BOT]' : ''}`));
  if (oyuncular.length === 0) console.log('Henüz adını seçen oyuncu yok.');
} else {
  const ad = girdi.join(' ');
  const o = girdi[0] === '--no' ? oyuncular[Number(girdi[1]) - 1] : oyuncular.find((x) => sade(x.ad) === sade(ad));
  if (!o) bitir(`Bulunamadı: ${ad}. Önce oyunda adını seçmiş olmalı. Oyuncular: ${oyuncular.map((x, i) => `${i + 1}. ${x.ad}`).join(', ')}`);
  const yeni = (await iste({ is: kaldir ? 'adminAl' : 'adminYap', id: o.id })).find((x) => x.id === o.id);
  if (yeni?.yonetici === kaldir) bitir('Değişmedi. Sıralama sunucusu eski sürüm olabilir, birkaç dakika sonra yeniden dene.');
  console.log(kaldir ? `${o.ad} artık admin değil, skorları silindi.` : `${o.ad} artık admin. Oyun açıksa 30 saniye içinde panel açılır.`);
}
