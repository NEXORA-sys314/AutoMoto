"""Headlights-OFF state from the headlights-ON photo. Only the headlight light changes:
lenses go dark, the right headlight's flare is removed, and the white headlight light on the wet floor is
taken back down to the floor's own level. Texture and the building's orange reflections are kept."""
import sys
import cv2
import numpy as np

src, out, maskout = sys.argv[1], sys.argv[2], sys.argv[3]
im = cv2.imread(src)
H, W = im.shape[:2]
f = im.astype(np.float32)
mn = f.min(-1); mx = f.max(-1)
sat = (mx - mn) / np.maximum(mx, 1)
neutral_w = np.clip(1 - sat / 0.35, 0, 1)           # white light = 1, warm orange reflections ≈ 0

def ellipse(cx, cy, rx, ry, blur):
    m = np.zeros((H, W), np.float32)
    cv2.ellipse(m, (cx, cy), (rx, ry), 0, 0, 360, 1, -1)
    return cv2.GaussianBlur(m, (0, 0), blur)

def region(x0, y0, x1, y1):
    m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 1; return m

def dim(img, mask, strength, sigma, thresh, color_safe=True):
    """Remove only the light added on top of the surroundings: estimate the scene without the
    headlight light from nearby unlit pixels (normalized blur), then take away the excess."""
    lum = img.max(-1)
    cw = neutral_w if color_safe else np.ones_like(neutral_w)
    lit = ((lum > thresh) & (cw > 0.4)).astype(np.uint8)
    lit = cv2.dilate(lit, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))) | (mask > 0.5).astype(np.uint8)
    w = (1 - lit).astype(np.float32)
    est = cv2.GaussianBlur(img * w[..., None], (0, 0), sigma) / np.maximum(cv2.GaussianBlur(w, (0, 0), sigma), 1e-3)[..., None]
    k = np.clip(strength * mask * cw, 0, 1)[..., None]
    excess = np.maximum(img - est, 0)
    return img - excess * k

# 1. Lenses: lit lens pixels, grown to the lens shape, become a dark smoked lens with its structure kept.
lens = ((mn > 120) & (sat < 0.3)).astype(np.uint8) * region(585, 418, 800, 498)
lens = cv2.dilate(lens, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
lens = cv2.morphologyEx(lens, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
# Right headlight: the lens outline traced by hand, so no sky is included.
right = np.zeros((H, W), np.uint8)
cv2.fillPoly(right, [np.array([[1089, 453], [1106, 446], [1125, 439], [1135, 446], [1141, 466], [1141, 482], [1118, 486], [1097, 468]], np.int32)], 1)
lens = lens | right
soft = cv2.GaussianBlur(lens.astype(np.float32), (0, 0), 4)[..., None]
res = f * (1 - soft) + (f * 0.2 + 7) * soft

# 2. Right headlight bloom and starburst (sky, fender edge).
flare = ellipse(1132, 456, 78, 52, 14)
res = dim(res, flare, 0.97, 22, 110)


# 3. White headlight light on the wet floor, under each headlight.
floor = np.maximum(ellipse(708, 838, 92, 118, 22), ellipse(1150, 820, 82, 122, 22))
res = dim(res, floor, 0.9, 40, 80)

res8 = np.clip(res, 0, 255).astype(np.uint8)
cv2.imwrite(out, res8)
cv2.imwrite(maskout, (np.maximum(np.maximum(soft[..., 0], flare), floor) * 255).astype(np.uint8))
diff = np.abs(res8.astype(np.int16) - im.astype(np.int16)).max(-1) > 2
print("changed pixels:", int(diff.sum()), f"({diff.mean() * 100:.1f}% of the image)")
