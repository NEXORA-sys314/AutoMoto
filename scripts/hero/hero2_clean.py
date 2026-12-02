import cv2, numpy as np, sys
src, out = sys.argv[1], sys.argv[2]
im = cv2.imread(src).astype(np.float32)
H, W = im.shape[:2]
Y1 = 470  # everything above is background + text
hsv = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2HSV)
g = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
# Smooth background estimate: heavy median over rows (text is sparse per row only partially) -> use column-wise robust estimate
mask = np.zeros((H, W), np.uint8)
xs = np.arange(W)
clean = im.copy()
for y in range(0, Y1):
    row = g[y]
    # first pass: robust poly on all pixels with iterative rejection
    keep = np.ones(W, bool)
    for _ in range(4):
        c = np.polyfit(xs[keep], row[keep], 4)
        fit = np.polyval(c, xs)
        keep = np.abs(row - fit) < 4 + 0.04 * fit
        keep &= hsv[y, :, 1] < 70
    m = ~keep
    mask[y] = m.astype(np.uint8) * 255
mask = cv2.dilate(mask, np.ones((7, 7), np.uint8))
for y in range(0, Y1):
    keep = mask[y] == 0
    if keep.sum() < 50: continue
    for ch in range(3):
        c = np.polyfit(xs[keep], im[y, keep, ch], 4)
        clean[y, ~keep, ch] = np.polyval(c, xs[~keep])
# vertical smoothing of filled pixels only, to remove row-to-row banding
blur = cv2.GaussianBlur(clean, (0, 0), 3)
mf = cv2.GaussianBlur((mask > 0).astype(np.float32), (0, 0), 2)[..., None]
clean = clean * (1 - mf) + blur * mf
# light grain so filled areas match the photo
noise = np.random.default_rng(1).normal(0, 0.8, clean.shape).astype(np.float32)
clean[:Y1] += noise[:Y1] * (mask[:Y1, :, None] > 0)
cv2.imwrite(out, np.clip(clean, 0, 255).astype(np.uint8))
cv2.imwrite(out.replace('.png', '_mask.png'), mask)
