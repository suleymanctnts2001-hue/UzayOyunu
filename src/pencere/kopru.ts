import { contextBridge, ipcRenderer } from 'electron';
import { KANAL, type SeritKoprusu } from './kanallar';

const kopru: SeritKoprusu = {
  surukleBasla: () => ipcRenderer.send(KANAL.surukleBasla),
  surukle: () => ipcRenderer.send(KANAL.surukle),
  surukleBitir: () => ipcRenderer.send(KANAL.surukleBitir),
  menuAc: () => ipcRenderer.send(KANAL.menu),
};

contextBridge.exposeInMainWorld('serit', kopru);
