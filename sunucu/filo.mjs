// Filo sisteminin sunucu tarafı: üyelik, roller, yetkiler ve yönetim (dokuman/TASARIM.md 21).
// Her işlem baştan sona tek adımda biter, araya başka istek giremez: aynı anda gelen iki kabul 20 kişiyi aşıramaz.
import { adTemiz, sadeAd, yaziTemiz } from './suzgec.mjs';

const DAKIKA = 60_000;
const SAAT = 60 * DAKIKA;
const GUN = 24 * SAAT;
const AD = /^[\p{L}\p{N}](?:[\p{L}\p{N} _.-]*[\p{L}\p{N}])?$/u;
const HARFLER = /^\p{Lu}+$/u;

/** Ret: HTTP kodu ve oyunun dil dosyasındaki nedeni (`filo.hata.*`). */
const ret = (hata, kod = 409) => ({ kod, hata });

/**
 * `depo`: { filo } alanı kaydedilen nesne.
 * `ortam`: kendisi, oyuncu, oyuncuBul, bolum, seviye, gorunus, haftalik, filoSiralari, cercevesi, hafta, dlc ve degisti. Oyuncunun kim olduğu yalnızca `kendisi` ile sorulur, Steam gelince orası değişir.
 */
export function filoKur(ayar, depo, ortam, simdi = Date.now) {
  const v = (depo.filo ??= { sonNo: 1000, filolar: {}, cezalar: {} });
  v.sayaclar ??= {}; // Oyuncunun son bilinen sayıları
  v.oduller ??= {}; // Alınmayı bekleyen sandıkların haftaları
  v.odulAlan ??= {}; // Oyuncunun sandık kazandığı son hafta
  /** Oyuncunun filosu. Kaydedilmez, üyelikten çıkarılır: iki yerde tutulan bilgi ayrışmasın. */
  const yeri = new Map(Object.values(v.filolar).flatMap((f) => Object.keys(f.uyeler).map((id) => [id, f.no])));

  const filoBul = (no) => (Object.hasOwn(v.filolar, String(no)) ? v.filolar[no] : null);
  const filosu = (id) => (yeri.has(id) ? filoBul(yeri.get(id)) : null);
  const uyeSayisi = (f) => Object.keys(f.uyeler).length;
  const amirali = (f) => Object.keys(f.uyeler).find((id) => f.uyeler[id].rol === 'amiral');
  const adi = (id) => ortam.oyuncu(id)?.ad ?? '?';
  const yetkili = (f, id, is) => ayar.yetkiler[is].includes(f.uyeler[id]?.rol);

  /** `tur` dil dosyasındaki cümleyi seçer. `yonetim` olanlar "Son işlemler"de, ötekiler yalnızca "Son olaylar"da görünür. */
  function yaz(f, tur, { kim, hedef, yazi, saldiri, yonetim = false } = {}) {
    f.islemler.unshift({ an: simdi(), tur, ...(saldiri && { saldiri }), ...(kim && { kim: adi(kim), kimId: kim }), ...(hedef && { hedef: adi(hedef) }), ...(yazi && { yazi }), ...(yonetim && { yonetim: true }) });
    // Sık gelen saldırılar yönetim kayıtlarını silmesin
    const kalan = { true: ayar.islemKaydi, false: ayar.islemKaydi };
    f.islemler = f.islemler.filter((x) => kalan[!!x.yonetim]-- > 0);
    ortam.degisti();
  }
  function basvurulariSil(id) {
    for (const f of Object.values(v.filolar)) {
      delete f.basvurular[id];
      delete f.davetler[id];
    }
  }
  function ekle(f, id, rol = 'pilot') {
    f.uyeler[id] = { rol, katildi: simdi(), katki: 0 };
    yeri.set(id, f.no);
    basvurulariSil(id);
  }
  function cikar(f, id) {
    delete f.uyeler[id];
    yeri.delete(id);
    v.cezalar[id] = simdi() + ayar.cezaSaat * SAAT;
  }
  function dagitFilo(f) {
    for (const id of Object.keys(f.uyeler)) yeri.delete(id);
    delete v.filolar[f.no];
    ortam.degisti();
  }

  /** Giremiyorsa nedeni. */
  function giremez(id) {
    if (yeri.has(id)) return ret('zatenFiloda');
    if ((v.cezalar[id] ?? 0) > simdi()) return { ...ret('bekleme'), bitis: v.cezalar[id] };
    return null;
  }
  const siniri = (f) => (f.buyuk ? ayar.buyukUye : ayar.uye);
  const dolu = (f) => (uyeSayisi(f) >= siniri(f) ? ret('dolu') : null);

  // Haftalık görevler
  const { havuz } = ayar.gorev;
  const SAYILAN = Object.keys(havuz).filter((tur) => tur !== 'saldiri'); // Saldırıyı sunucu kendi sayar
  const seviyesi = (f) => {
    let kalan = f.tecrube;
    const i = ayar.seviye.gereken.findIndex((x) => (kalan -= x) < 0);
    return i < 0 ? ayar.seviye.gereken.length + 1 : i + 1;
  };
  /** Göze düzgün görünen hedef. */
  const yuvarla = (x) => {
    const adim = x >= 1000 ? 100 : x >= 100 ? 10 : 1;
    return Math.max(1, Math.round(x / adim) * adim);
  };
  const gorevYap = (tur, aktif, oran = 1) => ({ tur, hedef: yuvarla(havuz[tur].kisi * aktif * oran), ilerleme: 0 });
  const secGorev = (olmasin) => {
    const adaylar = Object.keys(havuz).filter((x) => !olmasin.includes(x));
    return adaylar[Math.floor(Math.random() * adaylar.length)];
  };
  /** Hafta değiştiyse yeni görevler. Hedef, o an aktif olan üye sayısına göredir. */
  function gorevleriKur(f, h) {
    if (f.hafta?.no === h.no) return;
    const an = simdi();
    const aktif = Math.max(1, Object.keys(f.uyeler).filter((id) => (ortam.oyuncu(id)?.son ?? 0) + ayar.gorev.aktifGun * GUN > an).length);
    const oran = f.hafta ? 1 : Math.min(1, Math.max(1 / 7, (h.bitis - an) / (h.bitis - h.bas))); // Hafta ortasında kurulan filo da bitirebilsin
    const turler = ['saldiri'];
    while (turler.length < 3) turler.unshift(secGorev(turler));
    f.hafta = { no: h.no, aktif, gorevler: turler.map((tur) => gorevYap(tur, aktif, oran)), katki: {}, yenilendi: false };
    ortam.degisti();
  }
  /** Üç görev bitince o hafta katkısı olan her üyeye bir sandık. Filo değiştiren aynı hafta ikincisini alamaz. */
  function sandiklariVer(f) {
    const h = f.hafta;
    if (!h.gorevler.every((g) => g.bitti)) return;
    for (const id of Object.keys(f.uyeler)) {
      if (!(h.katki[id] > 0) || v.odulAlan[id] === h.no) continue;
      v.odulAlan[id] = h.no;
      v.oduller[id] = [...(v.oduller[id] ?? []), h.no].slice(-8);
    }
  }
  function katkiYaz(id, tur, miktar) {
    const f = filosu(id);
    const g = f?.hafta?.gorevler.find((x) => x.tur === tur);
    if (!g || f.hafta.no !== ortam.hafta().no) return;
    const puan = (miktar / havuz[tur].kisi / 3) * 100; // 100: üç görevde de kendi payını yapmış
    f.hafta.katki[id] = (f.hafta.katki[id] ?? 0) + puan;
    f.uyeler[id].katki += puan;
    if (!g.bitti) {
      g.ilerleme = Math.min(g.hedef, g.ilerleme + miktar);
      if (g.ilerleme === g.hedef) {
        g.bitti = true;
        const once = seviyesi(f);
        f.tecrube += ayar.gorev.tecrube;
        yaz(f, 'gorevBitti', { yazi: tur });
        if (seviyesi(f) > once) yaz(f, 'seviye', { yazi: String(seviyesi(f)) });
      }
    }
    sandiklariVer(f);
    ortam.degisti();
  }
  /** Oyunun yolladığı toplam sayılar. Aradaki fark katkıdır: aynı istek iki kez gelse de iki kez sayılmaz. Geçen süreye sığmayan fark sayılmaz. */
  function say(b) {
    const x = b.sayac;
    if (!x || typeof x !== 'object' || !SAYILAN.every((tur) => Number.isSafeInteger(x[tur]) && x[tur] >= 0)) return;
    const an = simdi();
    const h = ortam.hafta();
    const eski = v.sayaclar[b.id];
    const yeni = (v.sayaclar[b.id] = { an, deger: Object.fromEntries(SAYILAN.map((tur) => [tur, x[tur]])), pay: {} });
    ortam.degisti();
    for (const tur of SAYILAN) {
      const { dakika, pay } = havuz[tur];
      const fark = eski ? x[tur] - eski.deger[tur] : 0;
      const izin = eski ? Math.min(eski.pay[tur] ?? pay, pay) + (Math.max(0, an - Math.max(eski.an, h.bas)) / DAKIKA) * dakika : pay;
      const sayilir = fark > 0 && fark <= izin && h.acik;
      yeni.pay[tur] = Math.min(pay, izin - (sayilir ? fark : 0));
      if (sayilir) katkiYaz(b.id, tur, fark);
    }
  }
  const saldirdi = (id) => katkiYaz(id, 'saldiri', 1);
  /** Süren saldırının hasarı arttıkça aynı satır güncellenir. */
  function hasarVerdi(id, kimlik, hasar) {
    const f = filosu(id);
    if (!f) return;
    const satir = f.islemler.find((x) => x.saldiri === kimlik && x.kimId === id);
    if (satir) satir.yazi = String(hasar);
    else yaz(f, 'saldiri', { kim: id, yazi: String(hasar), saldiri: kimlik });
  }

  function adEngeli(ad, f = null) {
    const { enAz, enCok } = ayar.ad;
    if (typeof ad !== 'string' || [...ad].length < enAz || [...ad].length > enCok || !AD.test(ad)) return ret('adKurali', 400);
    if (!adTemiz(ad)) return ret('yasakli', 400);
    return Object.values(v.filolar).some((x) => x !== f && sadeAd(x.ad) === sadeAd(ad)) ? ret('adAlinmis') : null;
  }
  function etiketEngeli(etiket, f = null) {
    const { enAz, enCok } = ayar.etiket;
    if (typeof etiket !== 'string' || [...etiket].length < enAz || [...etiket].length > enCok || !HARFLER.test(etiket)) return ret('etiketKurali', 400);
    if (!adTemiz(etiket)) return ret('yasakli', 400);
    return Object.values(v.filolar).some((x) => x !== f && sadeAd(x.etiket) === sadeAd(etiket)) ? ret('etiketAlinmis') : null;
  }
  function simgeEngeli(b, simge, renk) {
    if (!Object.hasOwn(ayar.renkler, String(renk))) return ret('gecersiz', 400);
    if (ayar.simgeler.includes(simge)) return null;
    if (!ayar.dlcSimgeler.includes(simge)) return ret('gecersiz', 400);
    return ortam.dlc(b, 'filoSimge') ? null : ret('dlcGerek', 403);
  }
  /** DLC adları. Filo Simgeleri DLC'si filo adı renklerini de içerir. */
  const dlcleri = (b) => ({ dlc: ortam.dlc(b, 'filoSimge'), filoStilDlc: ortam.dlc(b, 'filoStil') || ortam.dlc(b, 'filoSimge'), adStilDlc: ortam.dlc(b, 'adStil'), buyutDlc: ortam.dlc(b, 'filoBuyut') });
  const gecerliStil = (x) => typeof x === 'string' && Object.hasOwn(ayar.stiller, x);
  /** Oyuncunun kendi adı için seçtiği stil. Oyuncuya bağlıdır, filosu olmasa da kalır. */
  const adStili = (id) => {
    const adStil = ortam.oyuncu(id)?.adStil;
    return gecerliStil(adStil) ? { adStil } : {};
  };
  /** Boş stil düz görünüşe döner, bunun için DLC gerekmez. */
  function stilSec(yer, alan, stil, dlcVar, hata) {
    if (stil === '') delete yer[alan];
    else if (!gecerliStil(stil)) return ret('gecersiz', 400);
    else if (!dlcVar) return ret(hata, 403);
    else yer[alan] = stil;
  }
  const duzelt = (x) => (typeof x === 'string' ? x.normalize('NFC').replace(/\s+/g, ' ').trim() : x);
  const buyuk = (x) => (typeof x === 'string' ? duzelt(x).toUpperCase() : x);
  const erken = (son, gun) => (son && son + gun * GUN > simdi() ? { ...ret('erken'), bitis: son + gun * GUN } : null);
  /** Hedef aynı filonun üyesi mi? */
  const uyesi = (f, kim) => (typeof kim === 'string' && Object.hasOwn(f.uyeler, kim) ? f.uyeler[kim] : null);

  // Filosu olmayanın işleri. (b: istek, id: oyuncu) → ret ya da boş
  const disarida = {
    kur(b, id) {
      if (ortam.bolum(id) <= ayar.kurma.bolum) return ret('bolumGerek', 403);
      if (Object.keys(v.filolar).length >= ayar.enCokFilo) return ret('filoSiniri');
      const [ad, etiket] = [duzelt(b.ad), buyuk(b.etiket)];
      const engel = adEngeli(ad) ?? etiketEngeli(etiket) ?? simgeEngeli(b, b.simge, b.renk) ?? (ayar.katilim.includes(b.katilim) ? null : ret('gecersiz', 400));
      if (engel) return engel;
      const no = ++v.sonNo;
      const f = (v.filolar[no] = {
        no, ad, etiket, simge: b.simge, renk: b.renk, katilim: b.katilim, duyuru: '', kuruldu: simdi(), tecrube: 0,
        uyeler: {}, basvurular: {}, davetler: {}, islemler: [], degisim: {}, bildirenler: [],
      });
      ekle(f, id, 'amiral');
      yaz(f, 'kuruldu', { kim: id });
    },
    /** Açık filoya girer, başvuru isteyene başvurur. Davet edilmişse tür ne olursa olsun girer. */
    katil(b, id) {
      const f = filoBul(b.no);
      if (!f) return ret('filoYok', 404);
      const davetli = Object.hasOwn(f.davetler, id);
      if (davetli || f.katilim === 'acik') {
        const engel = dolu(f);
        if (engel) return engel;
        ekle(f, id);
        yaz(f, 'katildi', { kim: id });
        return;
      }
      if (f.katilim === 'davet') return ret('davetGerek', 403);
      if (Object.hasOwn(f.basvurular, id)) return ret('basvurdun');
      if (Object.values(v.filolar).filter((x) => Object.hasOwn(x.basvurular, id)).length >= ayar.basvuru.oyuncuda) return ret('cokBasvuru');
      if (Object.keys(f.basvurular).length >= ayar.basvuru.filoda) return ret('basvuruDolu');
      f.basvurular[id] = simdi();
    },
  };
  // Bekleme süresinde de yapılabilenler
  const serbest = {
    basvuruGeri(b, id) {
      const f = filoBul(b.no);
      if (!f) return ret('filoYok', 404);
      delete f.basvurular[id];
    },
    davetRet(b, id) {
      const f = filoBul(b.no);
      if (!f) return ret('filoYok', 404);
      delete f.davetler[id];
    },
    bildir(b, id) {
      const f = filoBul(b.no);
      if (!f) return ret('filoYok', 404);
      if (f.duyuru && !f.bildirenler.includes(id)) f.bildirenler.push(id);
    },
    /** Oyun sandığı kendi kaydına yazdıktan sonra bildirir. */
    odul(b, id) {
      v.oduller[id] = (v.oduller[id] ?? []).filter((x) => x !== b.hafta);
      if (!v.oduller[id].length) delete v.oduller[id];
    },
    adStil: (b, id) => stilSec(ortam.oyuncu(id), 'adStil', b.stil, dlcleri(b).adStilDlc, 'adStilDlcGerek'),
  };

  // Üyenin işleri. Yetki istekten önce `iceride` içinde denetlenir. (f, b, id) → ret ya da boş
  const YETKI = {
    kabul: 'kabul', ret: 'ret', davet: 'davet', terfi: 'terfi', dusur: 'dusur', duyuru: 'duyuru', yenile: 'yenile',
    ad: 'ad', etiket: 'etiket', simge: 'simge', filoStil: 'filoStil', buyut: 'buyut', katilim: 'katilim', devret: 'devret', dagit: 'dagit',
    at: (f, b) => (uyesi(f, b.kim)?.rol === 'pilot' ? 'pilotAt' : 'kaptanAt'),
  };
  const isler = {
    filoStil: (f, b) => stilSec(f, 'stil', b.stil, dlcleri(b).filoStilDlc, 'filoStilDlcGerek'),
    kabul(f, b, id) {
      if (typeof b.kim !== 'string' || !Object.hasOwn(f.basvurular, b.kim)) return ret('basvuruYok', 404);
      const aday = ortam.oyuncu(b.kim);
      const engel = dolu(f);
      if (engel) return engel;
      delete f.basvurular[b.kim];
      if (!aday || aday.engelli || giremez(b.kim)) {
        ortam.degisti();
        return ret('adayGiremez');
      }
      ekle(f, b.kim);
      yaz(f, 'kabul', { kim: id, hedef: b.kim, yonetim: true });
    },
    ret(f, b, id) {
      if (typeof b.kim !== 'string' || !Object.hasOwn(f.basvurular, b.kim)) return ret('basvuruYok', 404);
      delete f.basvurular[b.kim];
      yaz(f, 'ret', { kim: id, hedef: b.kim, yonetim: true });
    },
    davet(f, b, id) {
      const kim = typeof b.ad === 'string' ? ortam.oyuncuBul(b.ad) : null;
      if (!kim) return ret('oyuncuYok', 404);
      const o = ortam.oyuncu(kim);
      if (o.bot || o.engelli) return ret('davetAlmiyor');
      if (yeri.has(kim)) return ret(yeri.get(kim) === f.no ? 'zatenUye' : 'baskaFiloda');
      if (Object.hasOwn(f.davetler, kim)) return ret('davetli');
      if (Object.keys(f.davetler).length >= ayar.davet.filoda) return ret('davetDolu');
      f.davetler[kim] = simdi();
      yaz(f, 'davet', { kim: id, hedef: kim, yonetim: true });
    },
    at(f, b, id) {
      if (!uyesi(f, b.kim)) return ret('uyeYok', 404);
      if (b.kim === id) return ret('kendin', 400);
      yaz(f, 'at', { kim: id, hedef: b.kim, yonetim: true });
      cikar(f, b.kim);
    },
    terfi(f, b, id) {
      const u = uyesi(f, b.kim);
      if (!u) return ret('uyeYok', 404);
      if (u.rol !== 'pilot') return ret('gecersiz', 400);
      if (Object.values(f.uyeler).filter((x) => x.rol === 'kaptan').length >= ayar.kaptan) return ret('kaptanDolu');
      u.rol = 'kaptan';
      yaz(f, 'terfi', { kim: id, hedef: b.kim, yonetim: true });
    },
    dusur(f, b, id) {
      const u = uyesi(f, b.kim);
      if (!u) return ret('uyeYok', 404);
      if (u.rol !== 'kaptan') return ret('gecersiz', 400);
      u.rol = 'pilot';
      yaz(f, 'dusur', { kim: id, hedef: b.kim, yonetim: true });
    },
    /** Eski amiral boşalan yere göre kaptan ya da pilot olur. */
    devret(f, b, id) {
      const u = uyesi(f, b.kim);
      if (!u) return ret('uyeYok', 404);
      if (b.kim === id) return ret('kendin', 400);
      amiralYap(f, b.kim);
      yaz(f, 'devret', { kim: id, hedef: b.kim, yonetim: true });
    },
    dagit(f, b) {
      if (typeof b.ad !== 'string' || duzelt(b.ad) !== f.ad) return ret('adOnayi', 400);
      dagitFilo(f);
    },
    duyuru(f, b, id) {
      const yazi = duzelt(typeof b.yazi === 'string' ? b.yazi.replace(/\p{C}/gu, ' ') : b.yazi);
      if (typeof yazi !== 'string' || [...yazi].length > ayar.duyuru) return ret('duyuruKurali', 400);
      if (!yaziTemiz(yazi)) return ret('yasakli', 400);
      f.duyuru = yazi;
      f.bildirenler = [];
      yaz(f, 'duyuru', { kim: id, yonetim: true });
    },
    ad(f, b, id) {
      const ad = duzelt(b.ad);
      const engel = erken(f.degisim.ad, ayar.ad.gun) ?? adEngeli(ad, f);
      if (engel) return engel;
      if (ad === f.ad) return ret('ayni', 400);
      f.ad = ad;
      f.degisim.ad = simdi();
      yaz(f, 'ad', { kim: id, yazi: ad, yonetim: true });
    },
    etiket(f, b, id) {
      const etiket = buyuk(b.etiket);
      const engel = erken(f.degisim.etiket, ayar.etiket.gun) ?? etiketEngeli(etiket, f);
      if (engel) return engel;
      if (etiket === f.etiket) return ret('ayni', 400);
      f.etiket = etiket;
      f.degisim.etiket = simdi();
      yaz(f, 'etiket', { kim: id, yazi: etiket, yonetim: true });
    },
    simge(f, b, id) {
      const engel = erken(f.degisim.simge, ayar.simge.gun) ?? simgeEngeli(b, b.simge, b.renk);
      if (engel) return engel;
      if (b.simge === f.simge && b.renk === f.renk) return ret('ayni', 400);
      Object.assign(f, { simge: b.simge, renk: b.renk });
      f.degisim.simge = simdi();
      yaz(f, 'simge', { kim: id, yonetim: true });
    },
    katilim(f, b, id) {
      if (!ayar.katilim.includes(b.katilim)) return ret('gecersiz', 400);
      if (b.katilim === f.katilim) return ret('ayni', 400);
      f.katilim = b.katilim;
      yaz(f, 'katilim', { kim: id, yazi: b.katilim, yonetim: true });
    },
    /** Bitmemiş görevin yerine başkası sıfırdan gelir. */
    yenile(f, b, id) {
      const h = f.hafta;
      const i = h.gorevler.findIndex((g) => g.tur === b.tur);
      if (i < 0) return ret('gorevYok', 404);
      if (!ortam.hafta().acik) return ret('gorevMola');
      if (b.tur === 'saldiri') return ret('gorevSabit');
      if (h.gorevler[i].bitti) return ret('gorevBitti');
      if (h.yenilendi) return ret('yenilemeYok');
      h.yenilendi = true;
      h.gorevler[i] = gorevYap(secGorev(h.gorevler.map((g) => g.tur)), h.aktif);
      yaz(f, 'yenile', { kim: id, yazi: b.tur, yonetim: true });
    },
    buyut(f, b, id) {
      if (f.buyuk) return ret('ayni', 400);
      if (!dlcleri(b).buyutDlc) return ret('buyutDlcGerek', 403);
      f.buyuk = true;
      yaz(f, 'buyut', { kim: id, yazi: String(ayar.buyukUye), yonetim: true });
    },
    ayril(f, _b, id) {
      if (f.uyeler[id].rol === 'amiral') {
        if (uyeSayisi(f) > 1) return ret('onceDevret');
        cikar(f, id);
        dagitFilo(f);
        return;
      }
      yaz(f, 'ayrildi', { kim: id });
      cikar(f, id);
    },
  };
  function amiralYap(f, yeni) {
    const eski = amirali(f);
    f.uyeler[yeni].rol = 'amiral';
    const kaptan = Object.values(f.uyeler).filter((x) => x.rol === 'kaptan').length;
    if (eski) f.uyeler[eski].rol = kaptan < ayar.kaptan ? 'kaptan' : 'pilot';
  }

  /** Süresi dolanları siler, uzun süre girmeyen amiralin yetkisini geçirir. */
  function guncelle() {
    const an = simdi();
    for (const [id, bitis] of Object.entries(v.cezalar)) if (bitis <= an) delete v.cezalar[id];
    const h = ortam.hafta();
    for (const f of Object.values(v.filolar)) {
      gorevleriKur(f, h);
      for (const [id, t] of Object.entries(f.davetler)) if (t + ayar.davet.gun * GUN <= an) delete f.davetler[id];
      const aktif = (id) => (ortam.oyuncu(id)?.son ?? 0) + ayar.amiralGun * GUN > an;
      const amiral = amirali(f);
      if (amiral && aktif(amiral)) continue;
      const adaylar = Object.entries(f.uyeler).filter(([id]) => id !== amiral && aktif(id) && !ortam.oyuncu(id).engelli);
      const kaptanlar = adaylar.filter(([, u]) => u.rol === 'kaptan').sort((a, b) => a[1].katildi - b[1].katildi);
      const [yeni] = kaptanlar[0] ?? adaylar.sort((a, b) => b[1].katki - a[1].katki || a[1].katildi - b[1].katildi)[0] ?? [];
      if (!yeni) continue; // Kimse girmiyorsa olduğu gibi kalır
      amiralYap(f, yeni);
      yaz(f, 'amiralGecti', { hedef: yeni, yonetim: true });
    }
  }

  const ozet = (f) => ({ no: f.no, ad: f.ad, etiket: f.etiket, simge: f.simge, renk: f.renk, katilim: f.katilim, duyuru: f.duyuru, uye: uyeSayisi(f), sinir: siniri(f), seviye: seviyesi(f), ...(gecerliStil(f.stil) && { stil: f.stil }), ...(ortam.cercevesi(f.no) && { cerceve: ortam.cercevesi(f.no) }) });
  const kisi = (id) => ({ id, ad: adi(id), seviye: ortam.seviye(id), bolum: ortam.bolum(id), ...ortam.gorunus(id), ...adStili(id) });
  /** Oyuncunun gördüğü her şey. Yönetim bilgisi yalnızca yetkilisine gider. */
  function durumu(b) {
    const { id } = b;
    const ust = { simdi: simdi(), ad: adi(id), ...dlcleri(b), ...adStili(id), oduller: v.oduller[id] ?? [] };
    const an = ust.simdi;
    const f = filosu(id);
    if (!f) {
      return {
        ...ust, filo: null, bekleme: v.cezalar[id] ?? 0, kurabilir: ortam.bolum(id) > ayar.kurma.bolum,
        davetler: Object.values(v.filolar).filter((x) => Object.hasOwn(x.davetler, id)).map(ozet),
        basvurular: Object.values(v.filolar).filter((x) => Object.hasOwn(x.basvurular, id)).map((x) => x.no),
      };
    }
    const yetkiler = Object.keys(ayar.yetkiler).filter((is) => yetkili(f, id, is));
    const { rol } = f.uyeler[id];
    const h = ortam.hafta();
    const satir = ({ kimId, saldiri, ...x }) => ({ ...x, ...(kimId === id && { ben: true }) });
    return {
      ...ust,
      filo: {
        ...ozet(f), tecrube: f.tecrube, kuruldu: f.kuruldu, rol, yetkiler,
        siralama: ortam.filoSiralari().get(f.no) ?? null,
        hafta: { gorevler: f.hafta.gorevler, yenilendi: f.hafta.yenilendi, acik: h.acik, bitis: h.acik ? h.bitis : h.sonraki },
        uyeler: Object.entries(f.uyeler).map(([x, u]) => {
          const son = ortam.oyuncu(x)?.son ?? 0;
          return { ...kisi(x), rol: u.rol, katildi: u.katildi, katki: Math.ceil(f.hafta.katki[x] ?? 0), son, cevrimici: an - son < ayar.cevrimiciDakika * DAKIKA, ...ortam.haftalik(x, f.no), ...(x === id && { ben: true }) };
        }),
        olaylar: f.islemler.filter((x) => !['ret', 'davet'].includes(x.tur)).slice(0, 10).map(satir),
        ...(rol !== 'pilot' && {
          basvurular: Object.entries(f.basvurular).sort((a, b) => a[1] - b[1]).map(([x, t]) => ({ ...kisi(x), an: t })),
          islemler: f.islemler.filter((x) => x.yonetim).map(satir),
          degisim: f.degisim,
        }),
      },
    };
  }

  const giris = (b) => {
    const o = ortam.kendisi(b);
    if (typeof o === 'number') return o;
    o.son = simdi(); // Son görülme
    guncelle();
    say(b);
    return o;
  };
  function durum(b) {
    const o = giris(b);
    return typeof o === 'number' ? o : durumu(b);
  }
  function islem(b) {
    const o = giris(b);
    if (typeof o === 'number') return o;
    const { id, is } = b;
    if (typeof is !== 'string') return 400;
    let sonuc;
    if (Object.hasOwn(serbest, is)) {
      sonuc = serbest[is](b, id);
    } else if (Object.hasOwn(disarida, is)) {
      sonuc = giremez(id) ?? disarida[is](b, id);
    } else if (Object.hasOwn(isler, is)) {
      const f = filosu(id);
      if (!f) return ret('filondaDegil', 403);
      const yetki = typeof YETKI[is] === 'function' ? YETKI[is](f, b) : YETKI[is];
      if (yetki && !yetkili(f, id, yetki)) return ret('yetkiYok', 403);
      sonuc = isler[is](f, b, id);
    } else return 400;
    if (sonuc) return sonuc;
    guncelle(); // Yeni kurulan filonun görevleri
    ortam.degisti();
    return durumu(b);
  }
  /** Ad, etiket ya da numarayla arama. Boş aramada üyesi çok olan üsttedir. */
  function ara(b) {
    const o = giris(b);
    if (typeof o === 'number') return o;
    const q = typeof b.q === 'string' ? b.q.slice(0, 40).trim() : '';
    const no = /^#?(\d+)$/.exec(q)?.[1];
    const sade = sadeAd(q);
    const liste = Object.values(v.filolar)
      .filter((f) => (!b.yeriOlan || uyeSayisi(f) < siniri(f)) && (!q || String(f.no) === no || (sade !== '' && (sadeAd(f.ad).includes(sade) || sadeAd(f.etiket).startsWith(sade)))))
      .sort((x, y) => uyeSayisi(y) - uyeSayisi(x) || x.no - y.no);
    const siralar = ortam.filoSiralari();
    return { filolar: liste.slice(0, 50).map((f) => ({ ...ozet(f), ...(siralar.has(f.no) && { sira: siralar.get(f.no).sira }), ...(Object.hasOwn(f.basvurular, b.id) && { basvurdun: true }), ...(Object.hasOwn(f.davetler, b.id) && { davetli: true }) })) };
  }

  /** Sıralamalarda oyuncunun etiketi ve ad stilleri. */
  const etiketi = (id) => {
    const f = filosu(id);
    return { ...(f && { etiket: f.etiket, ...(gecerliStil(f.stil) && { stil: f.stil }) }), ...adStili(id) };
  };
  /** Filodakilerin kimlikleri, filosu yoksa null. */
  const uyeleri = (id) => {
    const f = filosu(id);
    return f && Object.keys(f.uyeler);
  };
  /** Oyuncu hesabı silinince çağrılır. */
  function oyuncuSil(id) {
    basvurulariSil(id);
    for (const x of [v.cezalar, v.sayaclar, v.oduller, v.odulAlan]) delete x[id];
    const f = filosu(id);
    if (!f) return;
    if (uyeSayisi(f) === 1) return dagitFilo(f);
    delete f.uyeler[id];
    yeri.delete(id);
    ortam.degisti();
  }
  /** Yönetici sayfası için bildirilen duyurular. */
  const bildirilenler = () => Object.values(v.filolar).filter((f) => f.bildirenler.length).map((f) => ({ no: f.no, ad: f.ad, etiket: f.etiket, duyuru: f.duyuru, sayi: f.bildirenler.length }));
  function duyuruSil(no) {
    const f = filoBul(no);
    if (!f) return;
    Object.assign(f, { duyuru: '', bildirenler: [] });
    ortam.degisti();
  }
  return { filosu: (id) => yeri.get(id) ?? null, filoOzeti: (no) => { const f = filoBul(no); return f && ozet(f); }, saldirdi, hasarVerdi, durum, islem, ara, etiketi, uyeleri, oyuncuSil, bildirilenler, duyuruSil, guncelle };
}
