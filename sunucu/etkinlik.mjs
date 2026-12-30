// Dünya Bossu etkinliğinin sunucu tarafı: haklar, haftalık hasar, sıralama ve ödüller (dokuman/TASARIM.md 20).
// Saat hep sunucunundur, oyuncunun bilgisayar saati kullanılmaz.

const SAAT = 3_600_000;
const GUN = 24 * SAAT;
const HAFTA = 7 * GUN;

/** `depo`: { etkinlik } alanı kaydedilen nesne. `ortam`: kendisi, oyuncu, seviye, reset, dlc ve degisti sorguları. */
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

  /** Hasarın yazıldığı filo: haftanın ilk saldırısı yapılırken girili olan. Sonradan değişmez, yoksa 0. */
  const filosuna = (id, k) => (k.filo ??= ortam.filosu?.(id) ?? 0);
  /** Filolar, en çok hasar veren üyelerinin toplamına göre. Dağılan filo girmez, ayrılanın hasarı kalır. */
  function filoSirali() {
    const filolar = new Map();
    for (const [id, k] of sirali()) {
      const no = filosuna(id, k);
      if (!no || !ortam.filoOzeti(no)) continue;
      const f = filolar.get(no) ?? { no, toplam: 0, an: 0, kisiler: [] };
      if (f.kisiler.length < ayar.filo.uye) {
        f.toplam += k.toplam;
        f.an = Math.max(f.an, k.an);
      }
      f.kisiler.push(id);
      filolar.set(no, f);
    }
    return [...filolar.values()].sort((a, b) => b.toplam - a.toplam || a.an - b.an);
  }
  /** Bu gün başındaki sıraya göre yükseliş, düştüyse 0. */
  const yukselis = (no, sira) => Math.max(0, (e().filoGunu?.siralar[no] ?? sira) - sira);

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
    d.filoCerceve = {};
    const filoSirasi = new Map();
    filoSirali().forEach((f, i) => {
      if (i < 3) d.filoCerceve[f.no] = i + 1;
      if (i < ayar.filo.basamaklar.at(-1).son) for (const id of f.kisiler) filoSirasi.set(id, i + 1);
    });
    sirali().forEach(([id, k], i) => {
      if (i < 3) d.unvanlar[id] = i + 1;
      const filo = k.saldiri >= ayar.filo.enAz && filoSirasi.get(id);
      const odul = odulBul(i + 1, k) ?? (filo ? { hafta: d.hafta, sira: i + 1, normal: 0, boss: 0, kart: 0 } : null);
      if (!odul) return;
      if (filo) odul.filoSira = filo;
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
      const { unvanlar, filoCerceve, rozetler, oduller: bekleyen } = e();
      const ardisik = no === e().hafta + 1;
      depo.etkinlik = { ...yeniHafta(no), unvanlar: ardisik ? unvanlar : {}, filoCerceve: ardisik ? filoCerceve : {}, rozetler, oduller: bekleyen };
      ortam.degisti();
    }
    if (e().filoGunu?.gun !== gunNo(an)) {
      e().filoGunu = { gun: gunNo(an), siralar: Object.fromEntries(filoSirali().map((f, i) => [f.no, i + 1])) };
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
  /** Giriş Hakkı DLC'sinin saldırısı da sıralamaya sayılır (kullanıcı kararı). */
  const gunlukHak = (b) => zaman.gunlukHak + (ortam.dlc?.(b, 'girisHakki') ? zaman.dlcHak : 0);
  const hak = (b, k, an) => gunlukHak(b) - (k?.gun === gunNo(an) ? k.adet : 0);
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
      hak: acik ? Math.max(0, hak(b, k, an)) : 0, enCok: gunlukHak(b), yenilenme: (gunNo(an) + 1) * GUN + kayma,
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
    if (hak(b, k, an) <= 0) return 429;
    const gun = gunNo(an);
    k.adet = k.gun === gun ? k.adet + 1 : 1;
    k.gun = gun;
    k.saldiri++;
    filosuna(b.id, k);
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
    return { ...filoListesi(id), kisi: hepsi.length, satirlar: hepsi.slice(0, 100).map(satir), cevre: i < 0 ? [] : hepsi.slice(bas, bas + 3).map((x, j) => satir(x, bas + j)) };
  }
  /** İlk 100 filo ve oyuncunun kendi filosu. */
  function filoListesi(id) {
    const hepsi = filoSirali();
    const satir = (f, i) => {
      const { duyuru, katilim, seviye, ...x } = ortam.filoOzeti(f.no);
      return { ...x, sira: i + 1, toplam: f.toplam, saldiran: f.kisiler.length };
    };
    const no = ortam.filosu?.(id) ?? 0;
    if (!no) return { filolar: hepsi.slice(0, 100).map(satir), filom: null };
    const i = hepsi.findIndex((f) => f.no === no);
    const k = Object.hasOwn(e().oyuncular, id) ? e().oyuncular[id] : null;
    const yer = i < 0 ? 0 : hepsi[i].kisiler.indexOf(id) + 1;
    return {
      filolar: hepsi.slice(0, 100).map((f, j) => ({ ...satir(f, j), ...(j === i && { ben: true }) })),
      filom: {
        ...(i < 0 ? { ...satir({ no, toplam: 0, kisiler: [] }, 0), sira: null } : satir(hepsi[i], i)), yukselis: i < 0 ? 0 : yukselis(no, i + 1),
        katki: yer ? k.toplam : 0, yer, ...(k && filosuna(id, k) !== no && { baskaFilo: true }),
      },
    };
  }
  /** Filo ekranı için: filo numarası → sıra, hasar ve yükseliş. */
  function filoSiralari() {
    guncelle();
    return new Map(filoSirali().map((f, i) => [f.no, { sira: i + 1, hasar: f.toplam, yukselis: yukselis(f.no, i + 1) }]));
  }
  /** Geçen haftanın ilk üçüyse 1-3: simgesi bir hafta çerçevelidir. */
  const cercevesi = (no) => e()?.filoCerceve?.[no];
  /** Adın yanında görünenler: 1-3 unvan ve kalıcı titan rozeti. */
  const suslu = (id) => ({ ...(e()?.unvanlar?.[id] && { unvan: e().unvanlar[id] }), ...(e()?.rozetler?.[id] && { rozet: true }) });
  /** Süren hafta. Filo görevleri de aynı haftayı kullanır. */
  function hafta() {
    const an = guncelle();
    const no = e().hafta;
    return { no, bas: haftaBasi(no), bitis: haftaSonu(no), sonraki: haftaBasi(no + 1), acik: an < haftaSonu(no) };
  }
  /** Filo ekranı için üyenin bu haftaki saldırısı ve bu filoya yazılan hasarı. */
  function haftalik(id, no) {
    const k = e()?.oyuncular[id];
    return { hasar: k && filosuna(id, k) === no ? k.toplam : 0, saldiri: k?.saldiri ?? 0 };
  }
  function sil(id) {
    if (e()) delete e().oyuncular[id];
  }
  return { durum, basla, hasar, odul, liste, suslu, haftalik, filoSiralari, cercevesi, hafta, sil, guncelle };
}
