import { join } from 'node:path';
import { app, type BrowserWindow } from 'electron';

/** Geliştirirken yerel sunucudan, pakette dosyadan yükler. */
export function sayfaYukle(p: BrowserWindow, yol: string, sorgu: Record<string, string>): void {
  const adres = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && adres) void p.loadURL(`${adres}/${yol}?${new URLSearchParams(sorgu)}`);
  else void p.loadFile(join(import.meta.dirname, '../renderer', yol), { query: sorgu });
}
