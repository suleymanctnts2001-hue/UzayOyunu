import { contextBridge, ipcRenderer } from 'electron';
import type { EnvanterGoruntusu } from '../mantik/komut';
import { KANAL, type EnvanterKoprusu, type Kare, type Sekme, type SeritKoprusu } from './kanallar';

const serit: SeritKoprusu = {
  surukleBasla: () => ipcRenderer.send(KANAL.surukleBasla),
  surukle: () => ipcRenderer.send(KANAL.surukle),
  surukleBitir: () => ipcRenderer.send(KANAL.surukleBitir),
  menuAc: () => ipcRenderer.send(KANAL.menu),
  tikla: (sekme) => ipcRenderer.send(KANAL.tikla, sekme),
  acikSekmeGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.acikSekme, (_olay, sekme: Sekme | null) => dinleyici(sekme));
  },
  kareGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.kare, (_olay, kare: Kare) => dinleyici(kare));
  },
};
const envanter: EnvanterKoprusu = {
  durumGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.envanter, (_olay, durum: EnvanterGoruntusu) => dinleyici(durum));
  },
  sekmeGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.sekme, (_olay, sekme: Sekme) => dinleyici(sekme));
  },
  komut: (komut) => ipcRenderer.invoke(KANAL.komut, komut),
  kapat: () => ipcRenderer.send(KANAL.kapat),
};

contextBridge.exposeInMainWorld('serit', serit);
contextBridge.exposeInMainWorld('envanter', envanter);
