"""Yetenek ekranı parçalarının mavi temalı kopyalarını üretir: yetenek_ekrani -> yetenek_ekrani_mavi.
Biçim ve ışık aynı kalır, yalnızca renk değişir. Çalıştırma: python3 arac/maviTema.py"""
import numpy as np
from PIL import Image

KAYNAK, HEDEF = 'gorseller/yetenek_ekrani/', 'gorseller/yetenek_ekrani_mavi/'
DURAK = [0, .25, .5, .75, 1]
CELIK = [(4, 9, 22), (16, 42, 82), (42, 92, 146), (104, 168, 222), (223, 243, 255)]
NEON = [(4, 9, 22), (12, 58, 110), (30, 125, 196), (56, 182, 255), (223, 243, 255)]

def gecis(t, renkler):
    return np.stack([np.interp(t, DURAK, [r[i] for r in renkler]) for i in range(3)], -1)

for ad in ['pencere', 'plaka_celik', 'plaka_pirinc', 'dugme_celik', 'dugme_yesil', 'cerceve_mavi', 'cerceve_pirinc', 'cerceve_kilitli']:
    a = np.asarray(Image.open(f'{KAYNAK}{ad}.png').convert('RGBA')).astype(float)
    p = a[..., :3] / 255
    enBuyuk = p.max(-1)
    doygun = np.where(enBuyuk > 0, (enBuyuk - p.min(-1)) / np.maximum(enBuyuk, 1e-6), 0)
    isik = p @ np.array([.299, .587, .114])
    pay = np.clip((doygun - .15) / .45, 0, 1)[..., None]
    renk = gecis(isik, CELIK) * (1 - pay) + gecis(enBuyuk * .8 + isik * .2, NEON) * pay
    if ad == 'cerceve_kilitli':
        renk *= .8
    Image.fromarray(np.dstack([renk, a[..., 3]]).round().astype('uint8')).save(f'{HEDEF}{ad}.png', optimize=True)
