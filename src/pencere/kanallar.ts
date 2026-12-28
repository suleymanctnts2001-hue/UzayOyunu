export const KANAL = {
  surukleBasla: 'serit:surukle-basla',
  surukle: 'serit:surukle',
  surukleBitir: 'serit:surukle-bitir',
  menu: 'serit:menu',
} as const;

export interface SeritKoprusu {
  surukleBasla(): void;
  surukle(): void;
  surukleBitir(): void;
  menuAc(): void;
}
