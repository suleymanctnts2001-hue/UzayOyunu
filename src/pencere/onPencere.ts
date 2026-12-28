import koffi from 'koffi';
import type { OnPencere } from '../mantik/tamEkran';

// Windows'un kendi işlevleri (user32.dll). koffi, bunları JavaScript'ten çağırmayı sağlar.
const GWL_STYLE = -16;
const WS_CAPTION = 0x00c00000;
const WS_THICKFRAME = 0x00040000;

/** Öndeki pencereyi okuyan işlev. Windows dışında ya da kurulamazsa null: şerit hiç gizlenmez. */
export function onPencereOkuyucu(): (() => OnPencere | null) | null {
  if (process.platform !== 'win32') return null;
  try {
    const user32 = koffi.load('user32.dll');
    koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
    const onundeki = user32.func('intptr __stdcall GetForegroundWindow()');
    const alan = user32.func('int __stdcall GetWindowRect(intptr h, _Out_ RECT *r)');
    const sinifAdi = user32.func('int __stdcall GetClassNameW(intptr h, _Out_ uint16_t *ad, int boy)');
    const bicem = user32.func('int32 __stdcall GetWindowLongW(intptr h, int n)');
    const buyutulmus = user32.func('int __stdcall IsZoomed(intptr h)');
    const surec = user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr h, _Out_ uint32 *pid)');
    return () => {
      const h = onundeki() as number;
      if (!h) return null;
      const pid = [0];
      surec(h, pid);
      if (pid[0] === process.pid) return null; // Kendi pencerelerimiz
      const r = { left: 0, top: 0, right: 0, bottom: 0 };
      if (!alan(h, r)) return null;
      const ad = new Uint16Array(128);
      const boy = sinifAdi(h, ad, ad.length) as number;
      return {
        sinif: String.fromCharCode(...ad.subarray(0, boy)),
        alan: { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top },
        cerceveli: ((bicem(h, GWL_STYLE) as number) & (WS_CAPTION | WS_THICKFRAME)) !== 0,
        buyutulmus: buyutulmus(h) !== 0,
      };
    };
  } catch (hata) {
    console.error('Tam ekran algılama kurulamadı:', hata);
    return null;
  }
}
