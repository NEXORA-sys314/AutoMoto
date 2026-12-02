import { HERO_ASSET as A } from "@/lib/heroAsset";

/**
 * AutoMoto Ignition: photographic hero vehicle with a traced orange contour.
 *
 * Layers, all in the photo's own pixel coordinates:
 *   1. car-off photo (headlights off, no headlight light on the floor)
 *   2+3. car-on photo (headlights on + their floor reflections), cross-faded in at ignition
 *   4. orange contour (SVG path traced from the photo)   5. its reflection on the glossy floor
 *
 * Sequence (CSS, see .ign in globals.css): 0–300ms still, 300–1800ms contour traces the silhouette,
 * 1800–2300ms headlights and their reflections come on together, 2300–2900ms contour fades, then stable.
 * Runs once per browser session; reduced motion or a repeat visit shows the final state at once.
 */

const PLAY_SCRIPT = `(function(){try{var s=document.currentScript.parentElement;var k='automoto:ignition';var r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(r||sessionStorage.getItem(k)){s.setAttribute('data-ign','done')}else{sessionStorage.setItem(k,'1');s.setAttribute('data-ign','play')}}catch(e){}})();`;

export function IgnitionScript() {
  return <script dangerouslySetInnerHTML={{ __html: PLAY_SCRIPT }} />;
}

const SIZES = "(max-width: 960px) 100vw, 80vw";

function Contour() {
  return (
    <>
      <path className="ign-trail" d={A.contour} pathLength={1} fill="none" stroke="#FF7800" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path className="ign-lead" d={A.contour} pathLength={1} fill="none" stroke="#FFD2A6" strokeWidth="4.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </>
  );
}

export default function HeroIgnition() {
  // No photographic asset yet: show no vehicle rather than an illustration.
  if (!A.available) return null;
  return (
    <div className="ign ign--photo" style={{ aspectRatio: `${A.width} / ${A.height}` }}>
      <img className="ign-photo" src={A.off} srcSet={`${A.off960} 960w, ${A.off} ${A.width}w`} sizes={SIZES} alt={A.alt} width={A.width} height={A.height} fetchPriority="high" decoding="async" />
      <img className="ign-photo ign-head" src={A.on} srcSet={`${A.on960} 960w, ${A.on} ${A.width}w`} sizes={SIZES} alt="" aria-hidden width={A.width} height={A.height} decoding="async" />
      {A.contour && (
        <svg className="ign-overlay" viewBox={`0 0 ${A.width} ${A.height}`} preserveAspectRatio="xMidYMid meet" aria-hidden>
          <defs>
            <filter id="ign-refl-blur" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="5" /></filter>
            <filter id="ign-glow" x="-10%" y="-20%" width="120%" height="140%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            {A.floorY > 0 && (
              <>
                <linearGradient id="ign-fade" x1="0" y1={A.floorY} x2="0" y2={A.height} gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="#fff" stopOpacity=".55" />
                  <stop offset=".6" stopColor="#fff" stopOpacity="0" />
                </linearGradient>
                <mask id="ign-refl" maskUnits="userSpaceOnUse" x="0" y={A.floorY} width={A.width} height={A.height - A.floorY}>
                  <rect x="0" y={A.floorY} width={A.width} height={A.height - A.floorY} fill="url(#ign-fade)" />
                </mask>
              </>
            )}
          </defs>
          {A.floorY > 0 && (
            <g mask="url(#ign-refl)" filter="url(#ign-refl-blur)" opacity=".7">
              <g className="ign-contour" transform={`translate(0 ${A.floorY * 2}) scale(1 -1)`}><Contour /></g>
            </g>
          )}
          <g className="ign-contour" filter="url(#ign-glow)"><Contour /></g>
        </svg>
      )}
    </div>
  );
}
