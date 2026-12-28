import type { SeritKoprusu } from '../pencere/kanallar';

const ESIK = 4; // Bu kadar pikselden az oynayan basış tıklama sayılır.

export function surukleyiciKur(alan: HTMLElement, kopru: SeritKoprusu, tikla: (olay: PointerEvent) => void): void {
  let baslangic: { x: number; y: number } | null = null;
  let surukleniyor = false;

  alan.addEventListener('pointerdown', (olay) => {
    if (olay.button !== 0) return;
    baslangic = { x: olay.screenX, y: olay.screenY };
    alan.setPointerCapture(olay.pointerId);
  });
  alan.addEventListener('pointermove', (olay) => {
    if (!baslangic) return;
    if (!surukleniyor) {
      if (Math.hypot(olay.screenX - baslangic.x, olay.screenY - baslangic.y) < ESIK) return;
      surukleniyor = true;
      alan.classList.add('suruklenen');
      kopru.surukleBasla();
    }
    kopru.surukle();
  });
  const bitir = () => {
    if (surukleniyor) kopru.surukleBitir();
    baslangic = null;
    surukleniyor = false;
    alan.classList.remove('suruklenen');
  };
  alan.addEventListener('pointerup', (olay) => {
    if (baslangic && !surukleniyor) tikla(olay);
    bitir();
  });
  alan.addEventListener('lostpointercapture', bitir);
  alan.addEventListener('contextmenu', (olay) => {
    olay.preventDefault();
    kopru.menuAc();
  });
}
