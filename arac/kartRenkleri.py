"""Veri Kartı'nın nadirlik renklerindeki kopyalarını üretir: materyal/veri_karti.png -> veri_karti_<nadirlik>.png.
Biçim ve ışık aynı kalır, yalnızca renk değişir. Nadir, zaten mavi olan görselin aynısıdır. Çalıştırma: python3 arac/kartRenkleri.py"""
import numpy as np
from PIL import Image

KAYNAK = 'gorseller/materyal/veri_karti'
DURAK = [0, .3, .62, .85, 1]
# Koyudan açığa: kenar, gövde, parlak yüz, çizgi, ışık
RENKLER = {
    'siradisi': [(4, 20, 14), (10, 84, 44), (48, 190, 98), (128, 240, 160), (228, 255, 236)],
    'epik': [(20, 8, 40), (82, 30, 140), (168, 82, 250), (214, 156, 255), (246, 230, 255)],
    'efsanevi': [(36, 14, 4), (146, 64, 8), (255, 136, 32), (255, 204, 96), (255, 246, 214)],
    'kadim': [(36, 4, 10), (138, 16, 34), (250, 62, 78), (255, 146, 146), (255, 230, 226)],
    'kozmik': [(4, 28, 34), (8, 104, 112), (52, 226, 218), (164, 255, 244), (240, 255, 254)],
}
a = np.asarray(Image.open(f'{KAYNAK}.png').convert('RGBA')).astype(float)
isik = a[..., :3].max(-1) / 255 * .6 + a[..., :3] @ np.array([.299, .587, .114]) / 255 * .4
isik = np.clip(isik / np.percentile(isik[a[..., 3] > 200], 99), 0, 1)
for ad, renkler in RENKLER.items():
    renk = np.stack([np.interp(isik, DURAK, [r[i] for r in renkler]) for i in range(3)], -1)
    Image.fromarray(np.dstack([renk, a[..., 3]]).round().astype('uint8')).save(f'{KAYNAK}_{ad}.png', optimize=True)
