// Filo adı, etiketi ve duyurusu için küfür ve yasaklı ad süzgeci. Liste yalnızca sunucudadır, oyuna girmez.
const RAKAM = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
/** Harfleri sadeleştirir: büyük-küçük ve aksan farkı kalmaz. Türkçe ı durur, yoksa "sık" ve "sıkış" yasaklanırdı. */
const cevir = (x) => x.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[013457@$!]/g, (h) => RAKAM[h]);
const katla = (x) => cevir(x).replace(/ı/g, 'i');
/** Benzersizlik için: ayraçlar da yok sayılır, rakamlar durur. */
export const sadeAd = (x) => x.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]/gu, '');

/** Nerede geçerse geçsin yasak. Başka sözcüğün içinde doğal olarak geçmeyenler. */
const ICINDE = ['siktir', 'sikeyim', 'sikerim', 'orospu', 'amcik', 'amcık', 'aminako', 'amınako', 'gotveren', 'pezevenk', 'kahpe', 'ibne', 'gavat', 'serefsiz',
  'fuck', 'nigger', 'nigga', 'faggot', 'cunt', 'bitch', 'whore', 'asshole', 'pussy', 'dildo', 'porno', 'hitler', 'heilh'];
/** Yalnızca tek başına sözcükse yasak: "klasik", "uyarak" ve "Nazilli" geçebilsin. */
const SOZCUK = ['sik', 'sikik', 'sikis', 'yarak', 'nazi', 'am', 'amk', 'aq', 'amq', 'got', 'oc', 'mk', 'mq', 'pic', 'pich', 'kaltak', 'surtuk', 'yavsak', 'dick', 'cock', 'sex', 'seks', 'porn', 'rape', 'slut', 'anal', 'penis', 'vajina', 'fck', 'isis', 'kkk'];
/** Yetkili sanılmasın diye adlarda yasak. */
const RESMI = ['admin', 'moderator', 'starbelt', 'steam', 'valve', 'yetkili', 'yonetici', 'resmi', 'official', 'gamemaster'];

const tekle = (x) => x.replace(/(.)\1+/g, '$1');
function kotu(metin) {
  const k = cevir(metin);
  const sozcukler = k.split(/[^\p{L}]+/u).filter(Boolean);
  const bitisik = sozcukler.join('');
  // "a m k" gibi harf harf yazılanlar tek sözcük sayılır
  const harfler = [...k.matchAll(/(?:(?<!\p{L})\p{L}[^\p{L}]+)+\p{L}(?!\p{L})/gu)].map(([x]) => x.replace(/[^\p{L}]/gu, ''));
  return ICINDE.some((y) => bitisik.includes(y) || tekle(bitisik).includes(tekle(y)))
    || [...sozcukler, ...harfler].some((s) => SOZCUK.includes(s) || SOZCUK.includes(tekle(s)));
}
export const yaziTemiz = (metin) => !kotu(metin);
export const adTemiz = (ad) => !kotu(ad) && !RESMI.some((y) => katla(ad).replace(/[^\p{L}]/gu, '').includes(y));
