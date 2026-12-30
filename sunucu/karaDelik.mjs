// Kara Delik Geçidi'nin sunucu tarafı: günlük giriş hakkı, haftanın kuralı ve rekorlar (dokuman/TASARIM.md 22).
// Saat hep sunucunundur, oyuncunun bilgisayar saati kullanılmaz.

const SAAT = 3_600_000;
const GUN = 24 * SAAT;
const HAFTA = 7 * GUN;
/** Oyuncunun ekranda gördüğü kendi en iyi haftaları. */
const EN_IYI_ADEDI = 3;

/** `depo`: { karaDelik } alanı kaydedilen nesne. `ortam`: kendisi, reset, dlc, filoDaslari ve degisti sorguları. */
export function karaDelikKur(ayar, depo, ortam, simdi = Date.now) {
  const { zaman, odul, dalgaSayisi } = ayar;
  // 1 Ocak 1970 perşembeydi, ilk pazartesi dört gün sonraydı
  const kayma = 4 * GUN + (zaman.baslangicSaati - zaman.utcFarki) * SAAT;
  const haftaNo = (an) => Math.floor((an - kayma) / HAFTA);
  const haftaBasi = (no) => no * HAFTA + kayma;
  /** Haftanın günü, 09.00'da değişir: 0 pazartesi. */
  const gunNo = (an) => Math.floor((an - haftaBasi(haftaNo(an))) / GUN);
  const gunlukHak = (b) => zaman.gunlukHak + (ortam.dlc(b, 'girisHakki') ? zaman.dlcHak : 0);

  function d() {
    const no = haftaNo(simdi());
    depo.karaDelik ??= { hafta: no, oyuncular: {}, enler: {} };
    if (depo.karaDelik.hafta !== no) {
      // Hafta dönerken süren girişin sonucu kaybolmasın
      const { hafta, oyuncular } = depo.karaDelik;
      Object.assign(depo.karaDelik, { hafta: no, oyuncular: {}, onceki: { hafta, oyuncular } });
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
    let x = (hafta * 7 + gun + 1) * 2654435761 >>> 0;
    for (let i = liste.length - 1; i > 0; i--) {
      x = Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9 >>> 0;
      const j = x % (i + 1);
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    return liste.slice(0, ayar.gucSecenegi);
  }

  function cevap(b, giris) {
    const { id } = b;
    const an = simdi();
    const { hafta, oyuncular, enler } = d();
    const gun = gunNo(an);
    const k = oyuncular[id] ?? bos();
    const kurallar = Object.keys(ayar.kurallar);
    const enCok = gunlukHak(b);
    const { no, dalga, eski, rekorlar } = giris ?? k.giris ?? {};
    const filo = ortam.filoDaslari?.(id) ?? null;
    return {
      simdi: an, hafta, bitis: haftaBasi(hafta + 1), acik: true, // `acik`: 0.45 sürümü hafta sonunu beklemesin
      hak: Math.max(0, enCok - (k.gun === gun ? k.kullanilan : 0)), enCok,
      gucler: gucler(hafta, gun), kural: kurallar[((hafta % kurallar.length) + kurallar.length) % kurallar.length],
      baslangic: Math.max(1, enIyi(id) - ayar.baslangicGeri), dalga: k.dalga, rekorlar: k.rekorlar,
      enler: (enler[id]?.haftalar ?? []).map(([h, dalga]) => ({ once: hafta - h, dalga })),
      filo: filo && filo.map(({ id: uye, ad, sinif }) => ({ ad, sinif, dalga: oyuncular[uye]?.dalga ?? 0, ...(uye === id && { ben: true }) }))
        .filter((s) => s.dalga > 0 || s.ben).sort((a, b) => b.dalga - a.dalga),
      giris: no ? { no, dalga, eski, rekorlar } : null,
    };
  }

  return {
    durum(b) {
      const o = ortam.kendisi(b);
      return typeof o === 'number' ? o : cevap(b);
    },

    basla(b) {
      const o = ortam.kendisi(b);
      if (typeof o === 'number') return o;
      const an = simdi();
      const v = d();
      const gun = gunNo(an);
      if (!gucler(v.hafta, gun).includes(b.guc)) return 400;
      const k = (v.oyuncular[b.id] ??= bos());
      // Cevap yolda kaybolduysa oyun aynı istek numarasıyla yeniden sorar, ikinci hak düşmez
      const istek = Number.isInteger(b.istek) && b.istek > 0 ? b.istek : 0;
      if (istek && k.giris?.istek === istek && k.giris.dalga === 0) return cevap(b);
      if (k.gun !== gun) Object.assign(k, { gun, kullanilan: 0 });
      if (k.kullanilan >= gunlukHak(b)) return 429;
      k.kullanilan++;
      k.giris = { no: ++k.girisSayisi, istek, an, baslangic: Math.max(1, enIyi(b.id) - ayar.baslangicGeri), reset: ortam.reset(b.id), dalga: 0, eski: k.dalga, rekorlar: [] };
      ortam.degisti();
      return cevap(b);
    },

    /** Temizlenen son dalga. Giriş sürerken yinelenebilir, küçülmez. Geçen hafta başlamış giriş o haftaya sayılır. */
    dalga(b) {
      const o = ortam.kendisi(b);
      if (typeof o === 'number') return o;
      const v = d();
      const hafta = [v, v.onceki].find((h) => h && h.hafta === b.hafta);
      const k = hafta?.oyuncular[b.id];
      const g = k?.giris;
      if (!g || b.no !== g.no) return 409;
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
        e.haftalar = [...e.haftalar.filter(([h]) => h !== hafta.hafta), [hafta.hafta, k.dalga]].sort((x, y) => y[1] - x[1] || y[0] - x[0]).slice(0, EN_IYI_ADEDI);
        ortam.degisti();
      }
      return cevap(b, g);
    },

    /** Skorlar silinirken rekorlar da gider. Haklar ve alınmış ödüller geri gelmez. */
    sil(id) {
      const v = d();
      delete v.enler[id];
      for (const h of [v, v.onceki]) if (h?.oyuncular[id]) Object.assign(h.oyuncular[id], { dalga: 0, giris: null });
      ortam.degisti();
    },
  };
}
