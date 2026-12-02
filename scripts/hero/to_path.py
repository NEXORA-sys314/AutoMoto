"""Traced silhouette -> one smooth closed SVG path, starting at the rear wheel and running
up the rear, over the roof, down the windshield and hood, front bumper, front wheel, side skirt."""
import sys
import cv2
import numpy as np

pts = np.load(sys.argv[1]).astype(np.float32)
# Smooth the pixel staircase, then reduce points.
k = 9
ext = np.concatenate([pts[-k:], pts, pts[:k]])
sm = np.stack([np.convolve(ext[:, i], np.ones(2 * k + 1) / (2 * k + 1), mode="valid") for i in (0, 1)], 1)
approx = cv2.approxPolyDP(sm.astype(np.float32).reshape(-1, 1, 2), 1.6, True)[:, 0, :].astype(np.float64)
# Direction: screen-clockwise (up the rear on the left first).
area = 0.5 * np.sum(approx[:, 0] * np.roll(approx[:, 1], -1) - np.roll(approx[:, 0], -1) * approx[:, 1])
if area < 0:
    approx = approx[::-1]
# Start at the bottom of the rear wheel: lowest point among the left-most 15% of the car.
x0, x1 = approx[:, 0].min(), approx[:, 0].max()
left = np.where(approx[:, 0] < x0 + 0.15 * (x1 - x0))[0]
start = left[np.argmax(approx[left, 1])]
p = np.roll(approx, -start, axis=0)
# Closed Catmull-Rom -> cubic Bezier
n = len(p)
d = [f"M {p[0][0]:.1f} {p[0][1]:.1f}"]
for i in range(n):
    p0, p1, p2, p3 = p[(i - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]
    c1 = p1 + (p2 - p0) / 6
    c2 = p2 - (p3 - p1) / 6
    d.append(f"C {c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}")
d.append("Z")
print(" ".join(d))
print("points:", n, "start:", p[0], file=sys.stderr)
