import type { AppUpdater } from 'electron-updater';

type Ilerleme = (bilgi: { percent: number }) => void;
type Indir = (adres: URL, hedef: string, secenek: { onProgress?: Ilerleme }) => Promise<string>;

/**
 * İndirme oranını (0-1) bildirir, oran geri gitmez. electron-updater önce 1 MB'lık kurulum dosyasını indirip
 * onun %100'ünü bildirir, asıl oyun paketinin (.7z) ilerlemesini hiç bildirmez. Burada yalnızca paket sayılır.
 */
export function indirmeyiOlc(g: AppUpdater, bildir: (oran: number) => void): void {
  let enYuksek = 0;
  const say: Ilerleme = ({ percent }) => bildir((enYuksek = Math.max(enYuksek, Math.min(1, percent / 100))));
  const indirici = (g as unknown as { httpExecutor: { download: Indir } }).httpExecutor;
  const asil = indirici.download.bind(indirici);
  indirici.download = (adres, hedef, secenek) =>
    asil(adres, hedef, { ...secenek, onProgress: adres.pathname.endsWith('.exe') ? () => bildir(enYuksek) : say });
  g.on('download-progress', say); // Yalnızca değişen parçalar indirilirken
}
