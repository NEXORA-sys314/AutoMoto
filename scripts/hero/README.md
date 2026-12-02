# Hero photo tools

Used to prepare the AutoMoto Ignition hero from one photo with the headlights ON.

1. `make_off.py on.png car-off.png mask.png` — headlights-OFF version of the same photo: darkens only the
   headlight lenses, removes the right headlight's flare and the white headlight light on the wet floor.
   Every other pixel stays identical, so the on/off cross-fade switches lights and reflections together.
2. `trace.py car-off.png trace_vis.png` — segments the car (OpenCV GrabCut) and saves its outline (`contour.npy`).
3. `to_path.py contour.npy` — smooths the outline into one SVG path starting at the rear wheel.
   Paste it into `lib/heroAsset.ts` (`contour`).

The coordinates inside the scripts (lens areas, floor pools, the box around the car) are specific to
the current photo; a new photo needs them adjusted. Requires `pip install opencv-python-headless numpy`.
