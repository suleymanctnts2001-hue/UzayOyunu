"""sesler/ klasöründeki bütün sesleri sıfırdan üretir (numpy + ffmpeg). Hazır kayıt kullanılmaz, lisans derdi yoktur.
Kullanım: python3 arac/ses_uret.py [ad ...]"""
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HZ = 32000
KOK = Path(__file__).resolve().parent.parent / 'sesler'
rng = np.random.default_rng(7)


# --- Yapı taşları ---
def zaman(s): return np.arange(int(s * HZ)) / HZ
def kay(bas, son, s, hiz=5): return son + (bas - son) * np.exp(-hiz * zaman(s) / s)
def ton(f, s=None, sekil='sin'):
    f = np.full(int(s * HZ), float(f)) if np.isscalar(f) else f
    faz = np.cumsum(f) / HZ
    if sekil == 'sin': return np.sin(2 * np.pi * faz)
    # Az harmonikli kare ve testere: cızırtısız kalır
    adim = 2 if sekil == 'kare' else 1
    return sum(np.sin(2 * np.pi * faz * k) / k * (f * k < HZ * .42) for k in range(1, 12, adim)) * .8
def suz(x, alt=0, ust=HZ / 2, yumusak=.25):
    """Tek seferde bant süzgeci. Kenarları yumuşaktır."""
    n = len(x) + HZ // 4
    f = np.fft.rfftfreq(n, 1 / HZ) + 1e-9
    k = 1 / (1 + (f / ust) ** (2 / yumusak)) * (1 / (1 + (alt / f) ** (2 / yumusak)) if alt else 1)
    return np.fft.irfft(np.fft.rfft(x, n) * k, n)[:len(x)]
def gurultu(s, alt=0, ust=HZ / 2): return suz(rng.normal(0, .5, int(s * HZ)), alt, ust)
def zarf(x, giris=.004, sonum=6):
    t = np.arange(len(x)) / HZ
    son = np.minimum(1, (len(x) - np.arange(len(x))) / (.02 * HZ))
    return x * np.minimum(1, t / giris) * np.exp(-sonum * t) * son
def ust_uste(*parcalar):
    """(başlangıç saniyesi, ses) çiftlerini toplar."""
    y = np.zeros(max(int(b * HZ) + len(x) for b, x in parcalar))
    for b, x in parcalar: y[int(b * HZ):int(b * HZ) + len(x)] += x
    return y
def yanki(x, s=.35, oran=.25):
    k = gurultu(s, 200, 5000) * np.exp(-7 * zaman(s) / s)
    n = len(x) + len(k)
    islak = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(k / np.sqrt(np.sum(k ** 2)), n), n)
    return np.pad(x, (0, len(k))) + oran * islak
def can(f, s=.9, sonum=5): return zarf(ton(f, s) + .35 * ton(f * 2.01, s) + .15 * ton(f * 3.9, s) * np.exp(-9 * zaman(s)), .003, sonum)
def dizi(notalar, ara, s=.7, sonum=6): return ust_uste(*[(i * ara, can(f, s, sonum)) for i, f in enumerate(notalar)])
def patlama(s, pes, ust): return zarf(np.tanh(2.2 * suz(gurultu(s), 0, ust)) + 1.1 * ton(kay(pes * 2.4, pes, s, 9)), .003, 5.5 / s)


EFEKT = {
    'plazma': lambda: zarf(ton(kay(1500, 380, .16), sekil='kare') * .5 + ton(kay(2100, 520, .16)) * .5, .002, 20),
    'lazer': lambda: yanki(zarf(ton(kay(2600, 300, .5, 4), sekil='testere') * (.75 + .25 * ton(38, .5)) + .3 * gurultu(.5, 2500), .003, 6)),
    'fuze': lambda: zarf(suz(gurultu(.55), 250, 2600) * np.minimum(1, zaman(.55) / .12) * 1.6 + .4 * ton(kay(130, 320, .55, 2)), .01, 5),
    'agirTop': lambda: zarf(np.tanh(2 * ton(kay(240, 62, .28, 8))) + .7 * gurultu(.28, 300, 3000) * np.exp(-28 * zaman(.28)), .002, 13),
    'bomba': lambda: zarf(ton(kay(420, 130, .26, 4)) + .35 * gurultu(.26, 150, 1500), .006, 12),
    'dusmanAtisi': lambda: zarf(ton(kay(720, 190, .15), sekil='testere') * .6 + .25 * gurultu(.15, 500, 3000), .003, 20),
    'vurus': lambda: zarf(gurultu(.1, 600, 4500) + .6 * ton(kay(420, 160, .1)), .001, 38),
    'kritik': lambda: ust_uste((0, zarf(gurultu(.12, 900, 7000) * 1.2 + ton(kay(700, 180, .12)), .001, 26)), (.01, .45 * can(1760, .3, 14))),
    'kucukPatlama': lambda: patlama(.5, 58, 1700),
    'buyukPatlama': lambda: yanki(patlama(1.3, 38, 1100), .7, .4),
    'kalkan': lambda: yanki(zarf(ton(kay(260, 620, .6, 3)) + .5 * ton(kay(392, 934, .6, 3)) * (1 + .3 * ton(9, .6)), .05, 4.5)),
    'sifa': lambda: yanki(dizi([659, 880, 1109], .07, .6, 7), .5, .3),
    'guc': lambda: yanki(dizi([440, 554, 659], .05, .45, 9), .4, .25),
    'yetenek': lambda: yanki(ust_uste((0, zarf(gurultu(.35, 700, 5000) * np.minimum(1, zaman(.35) / .2) * .6, .02, 5)), (.1, zarf(ton(kay(330, 990, .4, 4), sekil='kare') * .6, .01, 8)))),
    'bossUyarisi': lambda: yanki(ust_uste(*[(i * .42, zarf(suz(ton(np.where(zaman(.34) < .17, 330, 262), sekil='testere'), 0, 1500), .015, 2)) for i in range(3)]), .5, .3),
    'bossOlumu': lambda: yanki(ust_uste((0, patlama(.6, 55, 1500)), (.28, patlama(.7, 48, 1300)), (.62, 1.3 * patlama(1.6, 32, 900))), .9, .45),
    'sandikDustu': lambda: yanki(ust_uste((0, zarf(ton(kay(300, 150, .12)) + .4 * gurultu(.12, 400, 2500), .002, 26)), (.09, .6 * can(1319, .5, 8)), (.17, .6 * can(1976, .5, 8)))),
    'normalSandik': lambda: yanki(ust_uste((0, zarf(gurultu(.2, 300, 2200), .01, 14)), (.22, zarf(gurultu(.5, 1500, 8000) * .35, .1, 5)), (.3, .6 * dizi([784, 988, 1319], .09))), .5, .3),
    'bossSandik': lambda: yanki(ust_uste((0, patlama(.4, 62, 1300) * .8), (.25, zarf(gurultu(.8, 1500, 8000) * .4, .25, 4)), (.35, .6 * dizi([523, 659, 784, 1047, 1319], .09, .9, 4.5))), .8, .4),
    'efsanevi': lambda: yanki(ust_uste((0, dizi([523, 784, 1047, 1319, 1568], .085, 1.4, 3)), (.42, .5 * sum(zarf(ton(f, 1.5), .15, 2) for f in (262, 392, 523, 659)))), 1, .5),
    'kusan': lambda: ust_uste((0, zarf(gurultu(.07, 1500, 8000), .001, 50)), (.06, zarf(gurultu(.09, 700, 5000) + .6 * ton(kay(520, 260, .09)), .001, 36)), (.07, .3 * can(1175, .3, 14))),
    'parcala': lambda: ust_uste(*[(i * .055, (1 - i * .13) * zarf(gurultu(.13, 500 + 300 * i, 6000) + .5 * can(620 + 210 * (i * 3 % 5), .13, 20), .001, 26)) for i in range(5)]),
    'uret': lambda: yanki(ust_uste(*[(i * .2, zarf(gurultu(.08, 800, 6000), .001, 45)) for i in range(3)], *[(i * .2, .7 * can(740, .5, 10)) for i in range(3)], (.62, .5 * dizi([988, 1319], .08))), .4, .3),
    'kartBas': lambda: ust_uste((0, zarf(gurultu(.12, 1200, 6000) * .6, .06, 8)), (.12, zarf(ton(1480, .09, 'kare') * .4, .002, 18)), (.22, zarf(ton(1976, .2, 'kare') * .4, .002, 14))),
    'dugme': lambda: zarf(ton(kay(1250, 820, .05)) + .25 * gurultu(.05, 2000, 8000), .001, 70),
    'seviye': lambda: yanki(dizi([523, 659, 784, 1047], .08, .9, 4), .6, .35),
    'dugum': lambda: yanki(ust_uste((0, can(587, .8, 5)), (.07, .8 * can(880, .8, 5)), (.14, .5 * can(1760, .6, 7))), .7, .4),
    'reset': lambda: yanki(ust_uste((0, zarf(ton(kay(1400, 90, 1.4, 3)) * .5 + gurultu(1.4, 200, 3000) * np.linspace(.1, 1, int(1.4 * HZ)) * .7, .1, .4)), (1.4, 1.2 * patlama(1.2, 34, 1000)), (1.55, .5 * dizi([392, 523, 784, 1047], .12, 1.4, 3))), 1.2, .5),
}


# --- Müzik: 32-48 saniyelik, ucu başına kusursuz bağlanan sakin döngüler ---
def midi(n): return 440 * 2 ** ((n - 69) / 12)
def sar_ekle(y, b, x):
    """Döngünün sonundan taşan kuyruk başa sarılır, bu yüzden ek yeri duyulmaz."""
    i = (int(b * HZ) + np.arange(len(x))) % y.shape[-1]
    np.add.at(y, i, x)
def yastik(f, s, parlak):
    giris = np.minimum(1, zaman(s) / (s * .35)) * np.minimum(1, (s - zaman(s)) / (s * .4))
    x = sum(ton(f * d, s, 'testere') for d in (.997, 1.003)) * .5 + .6 * ton(f / 2, s)
    return suz(x, 0, parlak, .5) * np.sin(giris * np.pi / 2) ** 2
def donguyanki(y, s, oran):
    k = np.zeros(len(y)); g = gurultu(s, 150, 3500) * np.exp(-6 * zaman(s) / s); k[:len(g)] = g / np.sqrt(np.sum(g ** 2))
    return y + oran * np.fft.irfft(np.fft.rfft(y) * np.fft.rfft(k), len(y))
def muzik(olcu, akorlar, parlak, dizek, bas, vurmali=0, tekrar=2, tohum=1):
    """olcu: bir akorun süresi. dizek: ölçüdeki ezgi vuruşu sayısı. bas: bas vuruşu sayısı."""
    r = np.random.default_rng(tohum)
    toplam = olcu * len(akorlar) * tekrar
    sol, sag = np.zeros(int(toplam * HZ)), np.zeros(int(toplam * HZ))
    for i, akor in enumerate(akorlar * tekrar):
        b = i * olcu
        for j, n in enumerate(akor):
            x = yastik(midi(n), olcu * 1.6, parlak) * .16
            p = .3 + .4 * j / (len(akor) - 1)
            sar_ekle(sol, b, x * (1 - p)); sar_ekle(sag, b, x * p)
        for v in range(bas):
            x = zarf(suz(ton(midi(akor[0] - 12), olcu / bas * .9, 'kare'), 0, 260), .01, 2.4 * bas / olcu) * .3
            sar_ekle(sol, b + v * olcu / bas, x); sar_ekle(sag, b + v * olcu / bas, x)
        for v in range(dizek):
            if r.random() < .3: continue
            x = can(midi(r.choice(akor) + 12 * r.integers(1, 3)), 1.6, 3.2) * r.uniform(.04, .085)
            p = r.uniform(.2, .8); a = b + v * olcu / dizek
            for e, g in ((0, 1), (olcu * .1875, .4), (olcu * .375, .18)):
                sar_ekle(sol, a + e, x * g * (1 - p)); sar_ekle(sag, a + e, x * g * p); p = 1 - p
        for v in range(vurmali):
            a = b + v * olcu / vurmali
            x = zarf(ton(kay(130, 46, .25, 9)), .002, 13) * .42 if v % 2 == 0 else zarf(gurultu(.12, 1800, 7000), .001, 32) * .12
            sar_ekle(sol, a, x); sar_ekle(sag, a, x)
    return np.stack([donguyanki(sol, 1.6, .5), donguyanki(sag, 1.6, .5)])


MUZIK = {
    'sektor1': lambda: muzik(5, [[45, 52, 57, 60], [41, 48, 57, 60], [48, 55, 60, 64], [43, 50, 59, 62]], 900, 8, 1, tohum=3),
    'sektor2': lambda: muzik(6, [[50, 57, 62, 66], [47, 54, 62, 66], [43, 50, 59, 66], [45, 52, 61, 64]], 1500, 6, 1, tohum=4),
    'sektor3': lambda: muzik(4.8, [[40, 47, 55, 59], [41, 48, 53, 57], [40, 47, 55, 62], [38, 45, 53, 57]], 700, 8, 4, 0, tohum=5),
    'sektor4': lambda: muzik(4, [[43, 50, 58, 62], [39, 46, 55, 62], [46, 53, 58, 65], [41, 48, 57, 60]], 1300, 8, 4, 4, tohum=6),
    'sektor5': lambda: muzik(6, [[37, 44, 52, 56], [33, 45, 52, 59], [42, 49, 57, 61], [44, 48, 54, 59]], 600, 5, 1, tohum=8),
    'boss': lambda: muzik(3, [[40, 47, 52, 55], [40, 48, 52, 57], [38, 45, 53, 57], [35, 47, 51, 54]], 1200, 8, 8, 8, 3, tohum=9),
}


def yaz(klasor, ad, x, tepe, kalite):
    x = np.atleast_2d(x)
    x = x / np.abs(x).max() * tepe
    yol = KOK / klasor / f'{ad}.ogg'
    yol.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(HZ), '-ac', str(len(x)), '-i', '-',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libvorbis', '-q:a', str(kalite), str(yol)],
                   input=x.T.astype('<f4').tobytes(), check=True)
    print(f'{ad:14} {x.shape[1] / HZ:5.2f} sn  tepe {tepe:.2f}  ort {np.sqrt((x ** 2).mean()):.3f}  {yol.stat().st_size // 1024} KB')


istenen = set(sys.argv[1:])
isler = [('efekt', ad, uret(), .8, 3) for ad, uret in EFEKT.items() if not istenen or ad in istenen]
isler += [('muzik', ad, uret(), .7, 2) for ad, uret in MUZIK.items() if not istenen or ad in istenen]
with ThreadPoolExecutor(4) as havuz:
    list(havuz.map(lambda i: yaz(*i), isler))
