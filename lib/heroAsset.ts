/**
 * Photographic hero vehicle for the AutoMoto Ignition animation.
 *
 * Required files in public/hero/ (identical size, camera, car position and perspective):
 *   car-off.webp  the full scene with the headlights OFF and no headlight light on the floor
 *   car-on.webp   the same scene with the headlights ON and their white floor reflections
 * Cross-fading off → on switches the headlights and their reflections together, because both
 * come from the same photograph.
 *
 * contour: the vehicle's outer silhouette as one SVG path in the image's pixel coordinates,
 * traced from the actual photo (rear, rear wheel, roofline, windshield, hood, front bumper,
 * front wheel, side skirt). floorY: the floor line in pixels, for the contour's reflection.
 *
 * Until the photo is supplied, `available` stays false and the hero shows no vehicle
 * (no illustrated fallback).
 */
export const HERO_ASSET = {
  available: false,
  width: 1600,
  height: 900,
  off: "/hero/car-off.webp",
  on: "/hero/car-on.webp",
  contour: "",
  floorY: 0,
  alt: "",
};
