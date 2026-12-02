/**
 * Photographic hero vehicle (front view) for the AutoMoto headlight animation.
 *
 * public/hero/front-on.webp   the owner's reference render (text removed), headlights on
 * public/hero/front-off.webp  the same image with only the headlight strips switched off
 * Both are pixel-identical outside the headlights, so cross-fading off → on lights them up
 * without moving anything. Made with scripts/hero/hero2_bg.py and hero2_off.py.
 */
export const HERO_ASSET = {
  width: 1671,
  height: 941,
  off: "/hero/front-off.webp",
  on: "/hero/front-on.webp",
  off960: "/hero/front-off-960.webp",
  on960: "/hero/front-on-960.webp",
};
