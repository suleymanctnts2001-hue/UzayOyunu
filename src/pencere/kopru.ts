import { contextBridge, ipcRenderer } from 'electron';
import { KANAL, type EnvanterKoprusu, type Kare, type PencereDurumu, type Sekme, type SeritKoprusu } from './kanallar';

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
    ipcRenderer.on(KANAL.envanter, (_olay, durum: PencereDurumu) => dinleyici(durum));
  },
  sekmeGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.sekme, (_olay, sekme: Sekme) => dinleyici(sekme));
  },
  komut: (komut) => ipcRenderer.invoke(KANAL.komut, komut),
  ayarla: (istek) => ipcRenderer.send(KANAL.ayar, istek),
  sekmeAc: (sekme) => ipcRenderer.send(KANAL.tikla, sekme),
  kapat: () => ipcRenderer.send(KANAL.kapat),
};

contextBridge.exposeInMainWorld('serit', serit);
contextBridge.exposeInMainWorld('envanter', envanter);
