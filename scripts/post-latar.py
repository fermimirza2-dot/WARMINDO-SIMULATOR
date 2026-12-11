import numpy as np, sys
from PIL import Image, ImageFilter
src, dst = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
lum = (im @ np.array([0.299, 0.587, 0.114]))[..., None]
# split-toning: bayangan biru-ungu, terang hangat
sh = np.array([0.10, 0.12, 0.22]); hi = np.array([1.0, 0.82, 0.55])
w_sh = np.clip(1 - lum * 2.2, 0, 1); w_hi = np.clip((lum - 0.45) * 1.8, 0, 1)
im = im + w_sh * (sh - im) * 0.22 + w_hi * (hi * lum * 1.6 - im) * 0.12
# saturasi +12%
lum = (im @ np.array([0.299, 0.587, 0.114]))[..., None]
im = lum + (im - lum) * 1.12
# tekstur kertas: noise halus + serat
rng = np.random.default_rng(3)
H, W = im.shape[:2]
n = rng.normal(0, 1, (H // 2, W // 2)).astype(np.float32)
n = np.asarray(Image.fromarray(((n * 0.25 + 0.5).clip(0, 1) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255 - 0.5
fib = rng.normal(0, 1, (H // 8, W // 2)).astype(np.float32)
fib = np.asarray(Image.fromarray(((fib * 0.25 + 0.5).clip(0, 1) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255 - 0.5
paper = (n * 0.7 + fib * 0.5)[..., None]
im = im * (1 + paper * 0.10)
# v2 road: gelapkan bagian bawah (jalan) agar tidak terlalu terang/datar
yy = np.linspace(0, 1, H)[:, None, None]
im = im * (1 - 0.34 * np.clip((yy - 0.5) / 0.5, 0, 1))
im = np.clip(im, 0, 1)
Image.fromarray((im * 255).astype(np.uint8)).save(dst, quality=86, optimize=True, progressive=True)
