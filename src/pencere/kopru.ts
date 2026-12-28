import { contextBridge, ipcRenderer } from 'electron';
import type { EnvanterGoruntusu } from '../mantik/komut';
import { KANAL, type EnvanterKoprusu, type Kare, type SeritKoprusu } from './kanallar';

const serit: SeritKoprusu = {
  surukleBasla: () => ipcRenderer.send(KANAL.surukleBasla),
  surukle: () => ipcRenderer.send(KANAL.surukle),
  surukleBitir: () => ipcRenderer.send(KANAL.surukleBitir),
  menuAc: () => ipcRenderer.send(KANAL.menu),
  tikla: () => ipcRenderer.send(KANAL.tikla),
  kareGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.kare, (_olay, kare: Kare) => dinleyici(kare));
  },
};
const envanter: EnvanterKoprusu = {
  durumGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.envanter, (_olay, durum: EnvanterGoruntusu) => dinleyici(durum));
  },
  komut: (komut) => ipcRenderer.invoke(KANAL.komut, komut),
  kapat: () => ipcRenderer.send(KANAL.kapat),
};

contextBridge.exposeInMainWorld('serit', serit);
contextBridge.exposeInMainWorld('envanter', envanter);
