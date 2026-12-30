import { contextBridge, ipcRenderer } from 'electron';
import type { YuklemeDurumu } from '../mantik/acilis';
import type { EtkinlikKarti } from '../mantik/dunyaEtkinligi';
import type { CalinacakSes } from '../mantik/sesler';
import { KANAL, type AcilisKoprusu, type EnvanterKoprusu, type Kare, type PencereDurumu, type SandikAcilisi, type Sekme, type SeritAyari, type SeritKoprusu } from './kanallar';

const acilis: AcilisKoprusu = {
  hazir: () => ipcRenderer.send(KANAL.acilisHazir),
  durumGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.acilisDurumu, (_olay, durum: YuklemeDurumu) => dinleyici(durum));
  },
  bitti: () => ipcRenderer.send(KANAL.acilisBitti),
  yeniden: () => ipcRenderer.send(KANAL.acilisYeniden),
  kapat: () => ipcRenderer.send(KANAL.acilisKapat),
};
const serit: SeritKoprusu = {
  yukleme: (biten, toplam) => ipcRenderer.send(KANAL.yukleme, biten, toplam),
  yuklendi: () => ipcRenderer.send(KANAL.yuklendi),
  yuklemeHatasi: (metin) => ipcRenderer.send(KANAL.yuklemeHatasi, metin),
  surukleBasla: () => ipcRenderer.send(KANAL.surukleBasla),
  surukle: () => ipcRenderer.send(KANAL.surukle),
  surukleBitir: () => ipcRenderer.send(KANAL.surukleBitir),
  gizle: () => ipcRenderer.send(KANAL.gizle),
  cik: () => ipcRenderer.send(KANAL.cik),
  avdanCik: () => ipcRenderer.send(KANAL.avdanCik),
  guncelle: () => ipcRenderer.send(KANAL.guncelle),
  tikla: (sekme) => ipcRenderer.send(KANAL.tikla, sekme),
  terfiAc: () => ipcRenderer.send(KANAL.terfi),
  sandikHazirla: () => ipcRenderer.send(KANAL.sandikHazirla),
  sandikAc: (tur) => ipcRenderer.send(KANAL.sandikAc, tur),
  acikSekmeGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.acikSekme, (_olay, sekme: Sekme | null) => dinleyici(sekme));
  },
  kareGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.kare, (_olay, kare: Kare) => dinleyici(kare));
  },
  sesGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.sesler, (_olay, sesler: CalinacakSes[]) => dinleyici(sesler));
  },
  ayarGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.seritAyari, (_olay, ayar: SeritAyari) => dinleyici(ayar));
  },
  etkinlikKartiGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.etkinlikKarti, (_olay, kart: EtkinlikKarti | null) => dinleyici(kart));
  },
  etkinlikKartiKapat: (al) => ipcRenderer.send(KANAL.etkinlikKartiKapat, al),
};
const envanter: EnvanterKoprusu = {
  durumGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.envanter, (_olay, durum: PencereDurumu) => dinleyici(durum));
  },
  sekmeGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.sekme, (_olay, sekme: Sekme, terfi: boolean) => dinleyici(sekme, terfi));
  },
  sandikGelince: (dinleyici) => {
    ipcRenderer.on(KANAL.sandik, (_olay, acilis: SandikAcilisi) => dinleyici(acilis));
  },
  sandikHazir: () => ipcRenderer.send(KANAL.sandikHazir),
  sandikKapandi: () => ipcRenderer.send(KANAL.sandikKapandi),
  komut: (komut) => ipcRenderer.invoke(KANAL.komut, komut),
  etkinlik: (istek) => ipcRenderer.invoke(KANAL.etkinlik, istek),
  karaDelik: (istek) => ipcRenderer.invoke(KANAL.karaDelik, istek),
  filo: (istek) => ipcRenderer.invoke(KANAL.filo, istek),
  siralama: (istek) => ipcRenderer.invoke(KANAL.siralama, istek),
  isimSec: (ad) => ipcRenderer.invoke(KANAL.isimSec, ad),
  // #yonetici
  hesapSifirla: () => ipcRenderer.invoke(KANAL.hesapSifirla),
  // #son
  ayarla: (istek) => ipcRenderer.send(KANAL.ayar, istek),
  yedekAl: () => ipcRenderer.invoke(KANAL.yedekAl),
  steamSayfasi: (dlc) => ipcRenderer.invoke(KANAL.steamSayfasi, dlc),
  dugmeSesi: (ses) => ipcRenderer.send(KANAL.dugmeSesi, ses),
  sekmeAc: (sekme) => ipcRenderer.send(KANAL.tikla, sekme),
  kapat: () => ipcRenderer.send(KANAL.kapat),
};

contextBridge.exposeInMainWorld('acilis', acilis);
contextBridge.exposeInMainWorld('serit', serit);
contextBridge.exposeInMainWorld('envanter', envanter);
