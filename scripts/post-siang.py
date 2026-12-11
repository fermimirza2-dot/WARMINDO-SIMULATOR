# v0.30: post-proses latar siang (render Blender → lukisan hangat). Pakai: post-siang.py in.png out.jpg [lebar]
import numpy as np, sys, cv2
src, dst = sys.argv[1], sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 2560
im = cv2.imread(src, cv2.IMREAD_COLOR); h, w = im.shape[:2]
im = cv2.resize(im, (W, round(h * W / w)), interpolation=cv2.INTER_AREA)
f = im[..., ::-1].astype(np.float32) / 255
lum = (f @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
# split-tone siang: bayangan biru-hijau lembut, terang krem hangat
sh = np.array([0.20, 0.28, 0.36], np.float32); hi = np.array([1.0, 0.93, 0.78], np.float32)
w_sh = np.clip(1 - lum * 2.4, 0, 1); w_hi = np.clip((lum - 0.5) * 2.0, 0, 1)
f = f + w_sh * (sh - f) * 0.18 + w_hi * (hi * lum * 1.25 - f) * 0.10
# saturasi +16%, sedikit lebih terang
lum = (f @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
f = (lum + (f - lum) * 1.16) * 1.04
# tekstur kertas halus (noise 1/2 resolusi + serat horizontal)
H, Wd = f.shape[:2]; rng = np.random.default_rng(5)
n = cv2.resize(rng.normal(0, 1, (H // 2, Wd // 2)).astype(np.float32), (Wd, H), interpolation=cv2.INTER_CUBIC)
n = cv2.GaussianBlur(n, (0, 0), 1.1)
fib = cv2.resize(rng.normal(0, 1, (H // 8, Wd // 2)).astype(np.float32), (Wd, H), interpolation=cv2.INTER_CUBIC)
f = f * (1 + (n * 0.035 + fib * 0.025)[..., None])
out = (np.clip(f, 0, 1) * 255).astype(np.uint8)[..., ::-1]
cv2.imwrite(dst, out, [cv2.IMWRITE_JPEG_QUALITY, 82, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
print(dst, out.shape[1], out.shape[0])
