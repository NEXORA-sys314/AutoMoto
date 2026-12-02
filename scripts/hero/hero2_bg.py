import cv2, numpy as np, sys
im = cv2.imread(sys.argv[1]).astype(np.float32); H, W = im.shape[:2]
hsv = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2HSV)
g = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
Y1 = 470
# strong text pixels: bright vs local background or saturated (orange)
bg = cv2.blur(g, (151, 31))
strong = ((g - bg > 25) | (hsv[..., 1] > 90) & (hsv[..., 2] > 60))
strong[Y1:] = False
ys, xs = np.where(strong)
print("text bbox", xs.min(), xs.max(), ys.min(), ys.max())
txt = cv2.dilate(strong.astype(np.uint8), np.ones((41, 41), np.uint8)) > 0  # generous text zone
# sample free pixels (subsample) and fit a smooth 2D surface per channel
yy, xx = np.mgrid[0:Y1, 0:W]
free = ~txt[:Y1]
sel = free & ((yy % 3) == 0) & ((xx % 5) == 0)
X = (xx[sel] / W) * 2 - 1; Yn = (yy[sel] / Y1) * 2 - 1
def basis(X, Yn):
    cols = []
    for i in range(7):
        for j in range(8):
            cols.append(np.cos(i * np.arccos(np.clip(X, -1, 1))) * np.cos(j * np.arccos(np.clip(Yn, -1, 1))))
    return np.stack(cols, 1)
A = basis(X, Yn)
Xa = (xx / W) * 2 - 1; Ya = (yy / Y1) * 2 - 1
Aall = basis(Xa.ravel(), Ya.ravel())
model = np.zeros((Y1, W, 3), np.float32)
for ch in range(3):
    coef, *_ = np.linalg.lstsq(A, im[:Y1][..., ch][sel], rcond=None)
    model[..., ch] = (Aall @ coef).reshape(Y1, W)
res = np.abs(model - im[:Y1]).mean(2)[free]
print("fit residual mean", res.mean(), "p95", np.percentile(res, 95))
out = im.copy()
# use the model inside the text zone (feathered), keep the photo elsewhere
zone = cv2.GaussianBlur(txt[:Y1].astype(np.float32), (0, 0), 12)[..., None]
zone = np.clip(zone * 1.6, 0, 1)
noise = np.random.default_rng(2).normal(0, 0.7, model.shape).astype(np.float32)
out[:Y1] = im[:Y1] * (1 - zone) + (model + noise) * zone
cv2.imwrite(sys.argv[2], np.clip(out, 0, 255).astype(np.uint8))
cv2.imwrite('zone.png', (zone[..., 0] * 255).astype(np.uint8))
