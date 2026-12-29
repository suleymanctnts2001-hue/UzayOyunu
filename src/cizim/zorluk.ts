import ilerleme from '../veri/ilerleme.json';

/** kolay, normal, zor: görsel adları. */
export const ZORLUK_KODU: readonly string[] = ilerleme.zorluklar;
export const zorlukSimgesi = (zorluk: number) => `zorluk/simge_${ZORLUK_KODU[zorluk - 1]}.png`;
