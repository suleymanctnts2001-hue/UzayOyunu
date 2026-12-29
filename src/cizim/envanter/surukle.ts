const ESIK = 5; // Bundan az oynayan basış tıklama sayılır

export interface SurukleAyari {
  basla(id: string): void;
  /** Sürüklerken imlecin altındaki öğe. */
  uzerinde(hedef: Element | null, y: number): void;
  /** `hedef` imlecin altındaki öğedir. Sürükleme iptal olursa null. */
  birak(id: string, hedef: Element | null): void;
}

/**
 * `data-esya` taşıyan öğeleri sürüklenebilir yapar. Dinleyiciler belgededir: pencere sürükleme
 * sırasında yeniden çizilse de sürükleme kopmaz.
 */
export function surukleKur({ basla, uzerinde, birak }: SurukleAyari): void {
  let tutulan: { id: string; x: number; y: number; kaynak: HTMLElement } | null = null;
  let golge: HTMLElement | null = null;

  const bitir = (hedef: Element | null) => {
    const { id } = tutulan ?? {};
    const suruklendi = golge !== null;
    golge?.remove();
    golge = null;
    tutulan = null;
    if (id && suruklendi) birak(id, hedef);
  };
  document.addEventListener('pointerdown', (olay) => {
    const kaynak = (olay.target as Element).closest<HTMLElement>('[data-esya]');
    if (olay.button === 0 && kaynak) tutulan = { id: kaynak.dataset['esya']!, x: olay.clientX, y: olay.clientY, kaynak };
  });
  document.addEventListener('pointermove', (olay) => {
    if (!tutulan) return;
    if (!golge) {
      if (Math.hypot(olay.clientX - tutulan.x, olay.clientY - tutulan.y) < ESIK) return;
      golge = tutulan.kaynak.querySelector('img')!.cloneNode() as HTMLElement;
      golge.className = 'golge';
      document.body.append(golge);
      basla(tutulan.id);
    }
    golge.style.translate = `${olay.clientX}px ${olay.clientY}px`;
    uzerinde(document.elementFromPoint(olay.clientX, olay.clientY), olay.clientY);
  });
  document.addEventListener('pointerup', (olay) => bitir(document.elementFromPoint(olay.clientX, olay.clientY)));
  document.addEventListener('pointercancel', () => bitir(null));
  window.addEventListener('blur', () => bitir(null));
}
