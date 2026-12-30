// Kara Delik Geçidi'nin sunucu tarafı: açılış saatleri, giriş hakkı ve rekorlar (dokuman/TASARIM.md 22).
// Saat hep sunucunundur, oyuncunun bilgisayar saati kullanılmaz.

const SAAT = 3_600_000;
const GUN = 24 * SAAT;
const HAFTA = 7 * GUN;
/** Oyuncunun ekranda gördüğü kendi en iyi hafta sonları. */
const EN_IYI_ADEDI = 3;

/** `depo`: { karaDelik } alanı kaydedilen nesne. `ortam`: kendisi, reset, filoDaslari ve degisti sorguları. */
export function karaDelikKur(ayar, depo, ortam, simdi = Date.now) {
  const { zaman, odul, dalgaSayisi } = ayar;
  // 1 Ocak 1970 perşembeydi, ilk cumartesi iki gün sonraydı
  const kayma = 2 * GUN + (zaman.baslangicSaati - zaman.utcFarki) * SAAT;
  const haftaNo = (an) => Math.floor((an - kayma) / HAFTA);
  const haftaBasi = (no) => no * HAFTA + kayma;
  const bitis = (no) => haftaBasi(no) + 2 * GUN - (zaman.baslangicSaati - zaman.bitisSaati) * SAAT;
  /** Pazartesi 08.00'e kadar pazar sayılır. */
  const gunNo = (an) => Math.min(1, Math.floor((an - haftaBasi(haftaNo(an))) / GUN));

  function d() {
    const no = haftaNo(simdi());
    depo.karaDelik ??= { hafta: no, oyuncular: {}, enler: {} };
    if (depo.karaDelik.hafta !== no) {
      Object.assign(depo.karaDelik, { hafta: no, oyuncular: {} });
      ortam.degisti();
    }
    return depo.karaDelik;
  }
  const bos = () => ({ gun: 0, kullanilan: 0, girisSayisi: 0, dalga: 0, rekorlar: [], giris: null });
  /** Terfi edince başlangıç dalgası baştan hesaplanır. */
  const enIyi = (id) => {
    const e = d().enler[id];
    return e && e.reset === ortam.reset(id) ? e.dalga : 0;
  };
  /** Günün üç gücü herkese aynıdır, sayı üreteci günden kurulur. */
  function gucler(hafta, gun) {
    const liste = Object.keys(ayar.gucler);
    let x = (hafta * 2 + gun + 1) * 2654435761 >>> 0;
    for (let i = liste.length - 1; i > 0; i--) {
      x = Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9 >>> 0;
      const j = x % (i + 1);
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    return liste.slice(0, ayar.gucSecenegi);
  }

  function cevap(id) {
    const an = simdi();
    const { hafta, oyuncular, enler } = d();
    const gun = gunNo(an);
    const acik = an < bitis(hafta);
    const k = oyuncular[id] ?? bos();
    const kurallar = Object.keys(ayar.kurallar);
    const filo = ortam.filoDaslari?.(id) ?? null;
    return {
      simdi: an, hafta, acik, bitis: bitis(hafta), acilis: haftaBasi(hafta + 1), pazar: gun === 1,
      hak: acik ? zaman.gunlukHak - (k.gun === gun ? k.kullanilan : 0) : 0,
      gucler: gucler(hafta, gun), kural: kurallar[((hafta % kurallar.length) + kurallar.length) % kurallar.length],
      baslangic: Math.max(1, enIyi(id) - ayar.baslangicGeri), dalga: k.dalga, rekorlar: k.rekorlar,
      enler: (enler[id]?.haftalar ?? []).map(([h, dalga]) => ({ once: hafta - h, dalga })),
      filo: filo && filo.map(({ id: uye, ad, sinif }) => ({ ad, sinif, dalga: oyuncular[uye]?.dalga ?? 0, ...(uye === id && { ben: true }) }))
        .filter((s) => s.dalga > 0 || s.ben).sort((a, b) => b.dalga - a.dalga),
      giris: k.giris && { no: k.giris.no, dalga: k.giris.dalga, eski: k.giris.eski, rekorlar: k.giris.rekorlar },
    };
  }

  return {
    durum(b) {
      const o = ortam.kendisi(b);
      return typeof o === 'number' ? o : cevap(b.id);
    },

    basla(b) {
      const o = ortam.kendisi(b);
      if (typeof o === 'number') return o;
      const an = simdi();
      const v = d();
      if (an >= bitis(v.hafta)) return 423;
      const gun = gunNo(an);
      if (!gucler(v.hafta, gun).includes(b.guc)) return 400;
      const k = (v.oyuncular[b.id] ??= bos());
      // Cevap yolda kaybolduysa oyun aynı istek numarasıyla yeniden sorar, ikinci hak düşmez
      const istek = Number.isInteger(b.istek) && b.istek > 0 ? b.istek : 0;
      if (istek && k.giris?.istek === istek && k.giris.dalga === 0) return cevap(b.id);
      if (k.gun !== gun) Object.assign(k, { gun, kullanilan: 0 });
      if (k.kullanilan >= zaman.gunlukHak) return 429;
      k.kullanilan++;
      k.giris = { no: ++k.girisSayisi, istek, an, baslangic: Math.max(1, enIyi(b.id) - ayar.baslangicGeri), reset: ortam.reset(b.id), dalga: 0, eski: k.dalga, rekorlar: [] };
      ortam.degisti();
      return cevap(b.id);
    },

    /** Temizlenen son dalga. Giriş sürerken yinelenebilir, küçülmez. */
    dalga(b) {
      const o = ortam.kendisi(b);
      if (typeof o === 'number') return o;
      const v = d();
      const k = v.oyuncular[b.id];
      const g = k?.giris;
      if (!g || b.hafta !== v.hafta || b.no !== g.no) return 409;
      const { dalga } = b;
      if (!Number.isInteger(dalga) || dalga < 0 || dalga > dalgaSayisi) return 400;
      if (dalga > 0) {
        const gecilen = dalga - g.baslangic + 1;
        const sure = Math.min(ayar.sure, (simdi() - g.an) / 1000 + ayar.sunucu.pay);
        if (gecilen < 1 || gecilen * ayar.sunucu.enAzDalgaSuresi > sure) return 400;
      }
      if (dalga > g.dalga) {
        g.dalga = dalga;
        k.dalga = Math.max(k.dalga, dalga);
        const yeni = odul.rekor.map((r) => r.dalga).filter((r) => r <= dalga && !k.rekorlar.includes(r));
        k.rekorlar.push(...yeni);
        g.rekorlar.push(...yeni);
        const e = (v.enler[b.id] ??= { reset: g.reset, dalga: 0, haftalar: [] });
        if (e.reset !== g.reset) Object.assign(e, { reset: g.reset, dalga: 0 });
        e.dalga = Math.max(e.dalga, dalga);
        e.haftalar = [...e.haftalar.filter(([h]) => h !== v.hafta), [v.hafta, k.dalga]].sort((x, y) => y[1] - x[1] || y[0] - x[0]).slice(0, EN_IYI_ADEDI);
        ortam.degisti();
      }
      return cevap(b.id);
    },

    /** Skorlar silinirken rekorlar da gider. Haklar ve alınmış ödüller geri gelmez. */
    sil(id) {
      const v = d();
      delete v.enler[id];
      if (v.oyuncular[id]) Object.assign(v.oyuncular[id], { dalga: 0, giris: null });
      ortam.degisti();
    },
  };
}
