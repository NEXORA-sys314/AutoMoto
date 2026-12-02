"""Trace the vehicle's outer silhouette in the hero photo (GrabCut) and print it as an SVG path."""
import sys
import cv2
import numpy as np

src, out_png = sys.argv[1], sys.argv[2]
im = cv2.imread(src)
H, W = im.shape[:2]
# Start: everything is background except a box around the car (probably car),
# with the open floor between and beside the tyres marked as definite background.
mask = np.full((H, W), cv2.GC_BGD, np.uint8)
mask[238:742, 158:1180] = cv2.GC_PR_FGD
for x0, y0, x1, y1 in [(300, 652, 462, 742), (640, 668, 965, 742), (1152, 600, 1180, 742), (158, 700, 175, 742)]:
    mask[y0:y1, x0:x1] = cv2.GC_BGD
bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
cv2.grabCut(im, mask, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
n, lab, stats, _ = cv2.connectedComponentsWithStats(fg)
biggest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
fg = np.where(lab == biggest, 255, 0).astype(np.uint8)
cv2.imwrite("fg.png", fg)
cnts, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
c = max(cnts, key=cv2.contourArea)
x, y, w, h = cv2.boundingRect(c)
print("bbox", x, y, w, h, "area", int(cv2.contourArea(c)))
vis = im.copy()
cv2.drawContours(vis, [c], -1, (0, 120, 255), 3)
cv2.imwrite(out_png, vis)
np.save("contour.npy", c[:, 0, :])
