import cv2, numpy as np, sys
im = cv2.imread(sys.argv[1]); H, W = im.shape[:2]
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
boxes = [(110, 790, 520, H), (1150, 790, 1570, H)]
m = np.zeros((H, W), np.uint8)
for x0, y0, x1, y1 in boxes:
    sub = g[y0:y1, x0:x1]
    m[y0:y1, x0:x1] = (sub > 70).astype(np.uint8) * 255
core = m.copy()
m = cv2.dilate(m, np.ones((7, 7), np.uint8))
off = cv2.inpaint(im, m, 7, cv2.INPAINT_TELEA)
# the soft glow around the strips: darken the surroundings a little where the light spilled
glow = cv2.GaussianBlur(core.astype(np.float32) / 255, (0, 0), 14)
glow = np.clip(glow * 2.2, 0, 1)[..., None]
offf = off.astype(np.float32)
offf = offf * (1 - 0.55 * glow)
# keep everything outside the headlight boxes pixel-identical to the lit photo
keep = np.zeros((H, W), np.float32)
for x0, y0, x1, y1 in boxes: keep[y0:y1, x0:x1] = 1
keep = cv2.GaussianBlur(keep, (0, 0), 6)[..., None]
out = im.astype(np.float32) * (1 - keep) + offf * keep
cv2.imwrite(sys.argv[2], np.clip(out, 0, 255).astype(np.uint8))
