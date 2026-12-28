/**
 * Haritanın sağ ve sol kenarı yan yana gelince görülen ton farkını giderir.
 * Fark satır satır ölçülür, dikeyde yumuşatılır ve iki kenardan içeri doğru azalarak dağıtılır.
 * `piksel` RGBA dizisidir ve yerinde değiştirilir.
 */
export function dikisiYumusat(
  piksel: Uint8ClampedArray,
  genislik: number,
  yukseklik: number,
  bant: number,
  dikeyYaricap: number,
): void {
  for (let kanal = 0; kanal < 3; kanal++) {
    const fark = new Float32Array(yukseklik);
    for (let y = 0; y < yukseklik; y++) {
      const satir = y * genislik * 4 + kanal;
      fark[y] = piksel[satir]! - piksel[satir + (genislik - 1) * 4]!;
    }
    for (let y = 0; y < yukseklik; y++) {
      const bas = Math.max(0, y - dikeyYaricap);
      const son = Math.min(yukseklik - 1, y + dikeyYaricap);
      let toplam = 0;
      for (let k = bas; k <= son; k++) toplam += fark[k]!;
      const yarim = toplam / (son - bas + 1) / 2;
      const satir = y * genislik * 4 + kanal;
      for (let x = 0; x < bant; x++) {
        const duzeltme = yarim * (1 - x / bant);
        piksel[satir + x * 4]! -= duzeltme;
        piksel[satir + (genislik - 1 - x) * 4]! += duzeltme;
      }
    }
  }
}
