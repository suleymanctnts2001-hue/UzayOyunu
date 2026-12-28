import { contextBridge, ipcRenderer } from 'electron';
import { KANAL, type Kare, type SeritKoprusu } from './kanallar';

const kopru: SeritKoprusu = {
  surukleBasla: () => ipcRenderer.send(KANAL.surukleBasla),
  surukle: () => ipcRenderer.send(KANAL.surukle),
  surukleBitir: () => ipcRenderer.send(KANAL.surukleBitir),
  menuAc: () => ipcRenderer.send(KANAL.menu),
  kareGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.kare, (_olay, kare: Kare) => dinleyici(kare));
  },
};

contextBridge.exposeInMainWorld('serit', kopru);
