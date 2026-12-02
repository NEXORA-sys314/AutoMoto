import { HERO_ASSET as A } from "@/lib/heroAsset";

/**
 * AutoMoto Ignition: photographic hero vehicle with a traced orange contour.
 *
 * Layers, all in the photo's own pixel coordinates:
 *   1. car-off photo (headlights off, no headlight light on the floor)
 *   2+3. car-on photo (headlights on + their floor reflections), cross-faded in at ignition
 *   4. orange contour (SVG path traced from the photo)   5. its reflection on the glossy floor
 *
 * Sequence (CSS, see .ign in globals.css): 0–400ms still, 400–4600ms one short neon highlight travels once
 * around the silhouette at an even pace, 4500–5500ms headlights and their floor reflections come on together, then stable.
 * Runs once per browser session; reduced motion or a repeat visit shows the final state at once.
 */

const PLAY_SCRIPT = `(function(){try{var s=document.currentScript.parentElement;var k='automoto:ignition';var r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(r||sessionStorage.getItem(k)){s.setAttribute('data-ign','done')}else{sessionStorage.setItem(k,'1');s.setAttribute('data-ign','play')}}catch(e){}})();`;

export function IgnitionScript() {
  return <script dangerouslySetInnerHTML={{ __html: PLAY_SCRIPT }} />;
}

const SIZES = "(max-width: 960px) 100vw, 80vw";

// One short neon highlight travels once around the silhouette (no full outline is left behind):
// a faint long tail, a bright orange body and a hot white-orange head, all ending at the same point.
const COMET = [
  // widths in photo pixels (the photo is drawn at ~0.6–0.8 scale on desktop)
  { cls: "ign-c3", L: 0.17, color: "#FF6A00", width: 15, opacity: 0.42 },
  { cls: "ign-c2", L: 0.09, color: "#FF8A1A", width: 7.5, opacity: 1 },
  { cls: "ign-c1", L: 0.04, color: "#FFF4E6", width: 3.8, opacity: 1 },
];

function Contour() {
  return (
    <>
      {COMET.map((c) => (
        <path key={c.cls} className={`ign-comet ${c.cls}`} d={A.contour} pathLength={1} fill="none"
          stroke={c.color} strokeWidth={c.width} strokeOpacity={c.opacity} strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray={`${c.L} 3`} style={{ ["--from" as string]: c.L, ["--to" as string]: +(c.L - 1.17).toFixed(3) }} />
      ))}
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
            <filter id="ign-glow" x="-15%" y="-25%" width="130%" height="150%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="b1" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="b2" />
              <feMerge><feMergeNode in="b2" /><feMergeNode in="b2" /><feMergeNode in="b1" /><feMergeNode in="SourceGraphic" /></feMerge>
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
