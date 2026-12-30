// Dünya Bossu etkinliğinin sunucu tarafı: haklar, haftalık hasar, sıralama ve ödüller (dokuman/TASARIM.md 20).
// Saat hep sunucunundur, oyuncunun bilgisayar saati kullanılmaz.

const SAAT = 3_600_000;
const GUN = 24 * SAAT;
const HAFTA = 7 * GUN;

/** `depo`: { etkinlik } alanı kaydedilen nesne. `ortam`: kendisi, oyuncu, seviye, reset ve degisti sorguları. */
export function etkinlikKur(ayar, depo, ortam, simdi = Date.now) {
  const { zaman, savas, sunucu, oduller } = ayar;
  // Hafta pazartesi 09.00'da başlar. 1 Ocak 1970 perşembeydi, haftası üç gün önce başlamıştı
  const kayma = (zaman.baslangicSaati - zaman.utcFarki) * SAAT - 3 * GUN;
  const haftaNo = (an) => Math.floor((an - kayma) / HAFTA);
  const haftaBasi = (no) => no * HAFTA + kayma;
  const haftaSonu = (no) => haftaBasi(no + 1) - (zaman.baslangicSaati - zaman.bitisSaati) * SAAT;
  const gunNo = (an) => Math.floor((an - kayma) / GUN);

  const yeniHafta = (no) => ({ hafta: no, can: savas.can, kapandi: false, oyuncular: {} });
  const e = () => depo.etkinlik;
  const yarisir = (id) => {
    const o = ortam.oyuncu(id);
    return o && !o.bot && !o.yonetici && !o.engelli;
  };
  const kesim = (k) => Math.floor(k.toplam / e().can);
  const sirali = () => Object.entries(e().oyuncular).filter(([id, k]) => k.toplam > 0 && yarisir(id))
    .sort((a, b) => b[1].toplam - a[1].toplam || a[1].an - b[1].an); // Eşitlikte önce ulaşan üsttedir

  function odulBul(sira, k) {
    const basamak = oduller.basamaklar.findIndex((b) => sira <= b.son);
    const asil = oduller.basamaklar[basamak] ?? (k.saldiri >= oduller.katilim.enAz ? oduller.katilim : null);
    const kesen = kesim(k) >= 1 && k.saldiri >= oduller.kesen.enAz;
    if (!asil && !kesen) return null;
    return {
      hafta: e().hafta, sira, normal: asil?.normal ?? 0, boss: (asil?.boss ?? 0) + (kesen ? oduller.kesen.boss : 0), kart: asil?.kart ?? 0,
      ...(kesen && { kesen: true }),
    };
  }
  function dagit() {
    const d = e();
    d.kapandi = true;
    d.unvanlar = {};
    sirali().forEach(([id, k], i) => {
      if (i < 3) d.unvanlar[id] = i + 1;
      const odul = odulBul(i + 1, k);
      if (!odul) return;
      if (odul.kesen && !(d.rozetler ??= {})[id]) {
        d.rozetler[id] = true;
        odul.rozet = true;
      }
      const liste = ((d.oduller ??= {})[id] ??= []);
      if (!liste.some((o) => o.hafta === odul.hafta)) liste.push(odul);
    });
  }
  /** Haftayı kapatır, ödülleri dağıtır ve yenisini açar. Her sorudan önce çalışır. */
  function guncelle() {
    const an = simdi();
    const no = haftaNo(an);
    if (!e()) {
      depo.etkinlik = yeniHafta(no);
      ortam.degisti();
    }
    if (!e().kapandi && an >= haftaSonu(e().hafta) + sunucu.hesapSuresi * 1000) {
      dagit();
      ortam.degisti();
    }
    if (no > e().hafta) {
      const { unvanlar, rozetler, oduller: bekleyen } = e();
      depo.etkinlik = { ...yeniHafta(no), unvanlar: no === e().hafta + 1 ? unvanlar : {}, rozetler, oduller: bekleyen };
      ortam.degisti();
    }
    return an;
  }

  /** Bir saldırıda verilebilecek en yüksek hasar. */
  function tavan(id) {
    const seviye = ortam.seviye(id);
    const t = sunucu.tavan;
    const i = Math.max(1, t.findIndex(([s]) => s >= seviye) < 0 ? t.length - 1 : t.findIndex(([s]) => s >= seviye));
    const [[s0, h0], [s1, h1]] = [t[i - 1], t[i]];
    const yol = Math.min(1, Math.max(0, (seviye - s0) / (s1 - s0)));
    return (h0 + (h1 - h0) * yol) * (1 + sunucu.resetKati * ortam.reset(id));
  }

  const kayit = (id) => (e().oyuncular[id] ??= { toplam: 0, enIyi: 0, saldiri: 0, gun: 0, adet: 0, an: 0 });
  const hak = (k, an) => zaman.gunlukHak - (k?.gun === gunNo(an) ? k.adet : 0);
  const kisi = (b) => ortam.kendisi(b);

  function durum(b) {
    const o = kisi(b);
    if (typeof o === 'number') return o;
    const an = guncelle();
    const d = e();
    const k = Object.hasOwn(d.oyuncular, b.id) ? d.oyuncular[b.id] : null;
    const acik = an < haftaSonu(d.hafta);
    const s = sirali();
    const i = s.findIndex(([id]) => id === b.id);
    const ust = i < 0 ? null : oduller.basamaklar.findLast((x) => x.son < i + 1);
    return {
      simdi: an, hafta: d.hafta, acik, bitis: haftaSonu(d.hafta), acilis: haftaBasi(d.hafta + 1),
      hak: acik ? hak(k, an) : 0, yenilenme: (gunNo(an) + 1) * GUN + kayma,
      toplam: k?.toplam ?? 0, enIyi: k?.enIyi ?? 0, saldiri: k?.saldiri ?? 0, can: d.can, kesim: k ? kesim(k) : 0,
      sira: i < 0 ? null : i + 1, sonraki: ust ? { son: ust.son, kalan: s[ust.son - 1][1].toplam - k.toplam + 1 } : null,
      unvan: d.unvanlar?.[b.id] ?? 0, rozet: !!d.rozetler?.[b.id], oduller: d.oduller?.[b.id] ?? [],
    };
  }

  function basla(b) {
    const o = kisi(b);
    if (typeof o === 'number') return o;
    const an = guncelle();
    if (an >= haftaSonu(e().hafta)) return 423;
    if (!ortam.siniflar.includes(b.sinif)) return 400;
    const k = kayit(b.id);
    if (hak(k, an) <= 0) return 429;
    const gun = gunNo(an);
    k.adet = k.gun === gun ? k.adet + 1 : 1;
    k.gun = gun;
    k.saldiri++;
    k.sinif = b.sinif;
    k.son = { no: k.saldiri, an, hasar: 0 };
    ortam.degisti();
    ortam.saldirdi?.(b.id);
    return { no: k.saldiri, ...durum(b) };
  }

  /** Süren saldırının o ana kadarki toplam hasarı. Yinelenen ve geç gelen istek iki kez sayılmaz. */
  function hasar(b) {
    const o = kisi(b);
    if (typeof o === 'number') return o;
    const an = guncelle();
    if (!Number.isInteger(b.hasar) || b.hasar < 0) return 400;
    const k = e().oyuncular[b.id];
    if (e().kapandi || !k?.son || b.hafta !== e().hafta || k.son.no !== b.no) return 409;
    const gecen = (an - k.son.an) / 1000;
    if (b.hasar > tavan(b.id) * Math.min(1, (gecen + sunucu.pay) / savas.sure)) return 422;
    const fark = b.hasar - k.son.hasar;
    if (fark > 0) {
      k.son.hasar = b.hasar;
      k.toplam += fark;
      k.enIyi = Math.max(k.enIyi, b.hasar);
      k.an = an;
      ortam.degisti();
      ortam.hasarVerdi?.(b.id, `${b.hafta}-${b.no}`, b.hasar);
    }
    return durum(b);
  }

  /** Oyun ödülü kendi kaydına yazdıktan sonra çağırır. */
  function odul(b) {
    const o = kisi(b);
    if (typeof o === 'number') return o;
    guncelle();
    const liste = e().oduller?.[b.id] ?? [];
    if (!liste.some((x) => x.hafta === b.hafta)) return 200; // Daha önce alınmış
    e().oduller[b.id] = liste.filter((x) => x.hafta !== b.hafta);
    if (e().oduller[b.id].length === 0) delete e().oduller[b.id];
    ortam.degisti();
    return 200;
  }

  /** İlk 100 ile soranın kendisi ve komşuları. */
  function liste(id) {
    guncelle();
    const hepsi = sirali();
    const satir = ([x, k], sira) => ({
      ad: ortam.oyuncu(x).ad, sira: sira + 1, toplam: k.toplam, enIyi: k.enIyi, saldiri: k.saldiri, kesim: kesim(k), sinif: k.sinif, ...suslu(x), ...ortam.etiketi?.(x), ...(x === id && { ben: true }),
    });
    const i = hepsi.findIndex(([x]) => x === id);
    const bas = Math.max(0, Math.min(i - 1, hepsi.length - 3));
    return { kisi: hepsi.length, satirlar: hepsi.slice(0, 100).map(satir), cevre: i < 0 ? [] : hepsi.slice(bas, bas + 3).map((x, j) => satir(x, bas + j)) };
  }
  /** Adın yanında görünenler: 1-3 unvan ve kalıcı titan rozeti. */
  const suslu = (id) => ({ ...(e()?.unvanlar?.[id] && { unvan: e().unvanlar[id] }), ...(e()?.rozetler?.[id] && { rozet: true }) });
  /** Süren hafta. Filo görevleri de aynı haftayı kullanır. */
  function hafta() {
    const an = guncelle();
    const no = e().hafta;
    return { no, bas: haftaBasi(no), bitis: haftaSonu(no), sonraki: haftaBasi(no + 1), acik: an < haftaSonu(no) };
  }
  /** Filo ekranı için bu haftanın hasarı ve saldırı sayısı. */
  const haftalik = (id) => ({ hasar: e()?.oyuncular[id]?.toplam ?? 0, saldiri: e()?.oyuncular[id]?.saldiri ?? 0 });
  function sil(id) {
    if (e()) delete e().oyuncular[id];
  }
  return { durum, basla, hasar, odul, liste, suslu, haftalik, hafta, sil, guncelle };
}
