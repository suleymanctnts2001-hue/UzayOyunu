import type { Dikdortgen } from './konum';

/** Öndeki pencerenin tam ekran kararına yeten bilgisi. */
export interface OnPencere {
  sinif: string;
  alan: Dikdortgen;
  /** Başlık çubuğu ya da boyutlandırma kenarı var. */
  cerceveli: boolean;
  buyutulmus: boolean;
}

// Masaüstü de bütün ekranı kaplar ama tam ekran uygulama değildir.
const MASAUSTU = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd']);

/** Pencere ekranın tamamını (görev çubuğu dahil) kaplıyor mu? İki alan da aynı birimdedir. */
export function tamEkranMi({ sinif, alan, cerceveli, buyutulmus }: OnPencere, ekran: Dikdortgen): boolean {
  if (MASAUSTU.has(sinif)) return false;
  // Görev çubuğu kendiliğinden gizlenen ekranda normal büyütülmüş pencere de her yeri kaplar.
  if (cerceveli && buyutulmus) return false;
  return alan.x <= ekran.x && alan.y <= ekran.y &&
    alan.x + alan.width >= ekran.x + ekran.width && alan.y + alan.height >= ekran.y + ekran.height;
}

/** Şeridi ne zaman kendiliğinden gizleyip geri getireceğine karar verir. */
export class OtoGizleme {
  private gizledi = false;
  private yoksay = false;

  guncelle(tamEkran: boolean, gorunur: boolean): 'gizle' | 'goster' | null {
    if (!tamEkran) {
      this.yoksay = false;
      if (!this.gizledi) return null;
      this.gizledi = false;
      return 'goster';
    }
    if (this.yoksay || !gorunur) return null;
    this.gizledi = true;
    return 'gizle';
  }

  /** Oyuncu tepsiden gösterdi ya da gizledi: bu tam ekran uygulama bitene kadar karar onundur. */
  elle(): void {
    this.gizledi = false;
    this.yoksay = true;
  }
}
