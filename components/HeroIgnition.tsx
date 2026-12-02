/**
 * AutoMoto Ignition: the hero vehicle scene.
 *
 * The car is a vector illustration, so the orange contour, the headlights and the floor
 * reflections all share one coordinate system with the body (no guessing an outline over a photo).
 * Layers, all in the same viewBox:
 *   1. base scene with headlights OFF   2. headlight light (lens, bloom, beam)
 *   3. headlight floor reflection       4. orange contour   5. orange contour reflection
 *
 * Sequence (CSS, see .ign in globals.css): 0–300ms still, 300–1800ms contour traces the silhouette,
 * 1800–2300ms headlights and their reflections come on together, 2300–2900ms contour fades, then stable.
 * Runs once per browser session; reduced motion or a repeat visit shows the final state at once.
 * No JS framework code: a tiny inline script picks "play" or "done" before first paint.
 */

// Body with wheel arches (front faces left).
const BODY = "M 96 296 C 92 280 96 262 112 254 C 150 240 230 232 300 226 C 340 222 370 214 400 196 C 450 170 500 152 548 146 C 604 140 670 140 726 146 C 790 154 832 176 862 198 C 888 208 908 214 918 222 C 930 232 932 258 926 276 C 922 290 912 298 896 300 L 838 300 A 58 58 0 0 0 722 300 L 298 300 A 58 58 0 0 0 182 300 L 116 300 Q 100 300 96 296 Z";
// Outer silhouette, one continuous loop: rear wheel → rear body → roofline → windshield → hood →
// front bumper → front wheel → side skirt. Same points as BODY, run in reverse.
const CONTOUR = "M 734 300 A 46 46 0 0 0 826 300 L 896 300 C 912 298 922 290 926 276 C 932 258 930 232 918 222 C 908 214 888 208 862 198 C 832 176 790 154 726 146 C 670 140 604 140 548 146 C 500 152 450 170 400 196 C 370 214 340 222 300 226 C 230 232 150 240 112 254 C 96 262 92 280 96 296 Q 100 300 116 300 L 194 300 A 46 46 0 0 0 286 300 Z";
const GLASS = "M 424 198 C 466 176 510 159 552 153 C 608 148 670 148 722 153 C 772 159 812 177 846 198 Z";
const HEADLIGHT = "M 112 256 C 126 249 156 245 186 246 L 180 257 C 158 259 132 262 114 262 Z";
const TAIL = "M 908 226 C 920 230 928 238 929 249 L 921 248 C 918 239 914 233 904 229 Z";
const GROUND = 346;

function Wheel({ cx }: { cx: number }) {
  const spokes = [0, 72, 144, 216, 288];
  return (
    <g transform={`translate(${cx} 300)`}>
      <circle r="46" fill="#0d0e10" />
      <circle r="44" fill="none" stroke="#24272c" strokeWidth="2" />
      <circle r="33" fill="url(#ign-rim)" />
      <path d="M -24 -18 A 30 30 0 0 1 6 -29" stroke="#FF7800" strokeWidth="6" fill="none" opacity=".85" />
      {spokes.map((a) => (
        <line key={a} x1="0" y1="-8" x2="0" y2="-31" stroke="#d3d8de" strokeWidth="5" strokeLinecap="round" transform={`rotate(${a})`} />
      ))}
      <circle r="8" fill="#2b2f35" stroke="#9aa1aa" strokeWidth="1.5" />
    </g>
  );
}

/** One copy of the car with all its light layers; drawn twice (the car and its floor reflection). */
function Car({ id }: { id: string }) {
  return (
    <g>
      <path d={BODY} fill="url(#ign-paint)" />
      <path d="M 298 300 L 722 300 L 722 284 C 600 281 420 281 298 286 Z" fill="rgba(0,0,0,.38)" />
      <path d="M 120 250 C 300 236 600 228 916 228" stroke="rgba(255,255,255,.55)" strokeWidth="1.5" fill="none" />
      <path d="M 140 268 C 380 260 640 258 912 262" stroke="rgba(255,255,255,.12)" strokeWidth="10" fill="none" />
      <path d={GLASS} fill="url(#ign-glass)" />
      <rect x="646" y="148" width="10" height="52" fill="#2a2e34" />
      <path d="M 456 206 L 456 296 M 651 202 L 653 296 M 826 204 L 818 290" stroke="rgba(0,0,0,.38)" strokeWidth="1.4" fill="none" />
      <rect x="556" y="234" width="26" height="4" rx="2" fill="rgba(0,0,0,.35)" />
      <rect x="732" y="231" width="24" height="4" rx="2" fill="rgba(0,0,0,.35)" />
      <path d="M 424 208 C 430 198 446 196 452 202 L 448 212 Z" fill="#23262b" />
      <path d="M 104 284 L 152 281 L 150 292 L 106 294 Z" fill="#141619" />
      <path d={TAIL} fill="#9c1f17" />
      <path d={HEADLIGHT} fill="#2a2e34" stroke="#8d949c" strokeWidth="1" />
      <Wheel cx={240} />
      <Wheel cx={780} />
      {/* Layer 2: headlight light. Hidden while the lights are off. */}
      <g className="ign-head">
        <path d="M 114 252 L -80 222 L -80 306 L 114 263 Z" fill={`url(#${id}-beam)`} />
        <ellipse cx="150" cy="254" rx="48" ry="13" fill="#fff" opacity=".55" filter="url(#ign-bloom)" />
        <path d={HEADLIGHT} fill="#fff" />
      </g>
      {/* Layer 4: orange contour, traced once, then faded. */}
      <g className="ign-contour" filter="url(#ign-glow)">
        <path className="ign-trail" d={CONTOUR} pathLength={1} fill="none" stroke="#FF7800" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
        <path className="ign-lead" d={CONTOUR} pathLength={1} fill="none" stroke="#FFD2A6" strokeWidth="4" strokeLinecap="round" />
      </g>
    </g>
  );
}

const PLAY_SCRIPT = `(function(){try{var s=document.currentScript.parentElement;var k='automoto:ignition';var r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(r||sessionStorage.getItem(k)){s.setAttribute('data-ign','done')}else{sessionStorage.setItem(k,'1');s.setAttribute('data-ign','play')}}catch(e){}})();`;

export function IgnitionScript() {
  return <script dangerouslySetInnerHTML={{ __html: PLAY_SCRIPT }} />;
}

export default function HeroIgnition() {
  return (
    <div className="ign" aria-hidden>
      <svg viewBox="-40 110 1020 330" preserveAspectRatio="xMidYMid meet" role="presentation">
        <defs>
          <linearGradient id="ign-paint" x1="0" y1="130" x2="0" y2="300" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#e9ecef" />
            <stop offset=".38" stopColor="#b7bdc4" />
            <stop offset=".62" stopColor="#7d848d" />
            <stop offset="1" stopColor="#363a40" />
          </linearGradient>
          <linearGradient id="ign-glass" x1="0" y1="140" x2="0" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#3a4048" />
            <stop offset=".5" stopColor="#15181c" />
            <stop offset="1" stopColor="#0c0e11" />
          </linearGradient>
          <radialGradient id="ign-rim">
            <stop offset=".55" stopColor="#3a3f46" />
            <stop offset="1" stopColor="#15171a" />
          </radialGradient>
          <linearGradient id="car-beam" x1="114" y1="0" x2="-80" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity=".32" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="refl-beam" x1="114" y1="0" x2="-80" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity=".18" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ign-floor" x1="0" y1={GROUND} x2="0" y2="440" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#1b1e23" />
            <stop offset="1" stopColor="#0B0D10" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ign-fade" x1="0" y1={GROUND} x2="0" y2="430" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity=".9" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="ign-refl-mask" maskUnits="userSpaceOnUse" x="-100" y={GROUND} width="1200" height="120">
            <rect x="-100" y={GROUND} width="1200" height="120" fill="url(#ign-fade)" />
          </mask>
          <linearGradient id="ign-edge" x1="-40" y1="0" x2="980" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".12" stopColor="#fff" />
            <stop offset=".88" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="ign-edge-mask" maskUnits="userSpaceOnUse" x="-40" y="110" width="1020" height="330">
            <rect x="-40" y="110" width="1020" height="330" fill="url(#ign-edge)" />
          </mask>
          <filter id="ign-glow" x="-10%" y="-20%" width="120%" height="140%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="ign-bloom" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="7" /></filter>
          <filter id="ign-soft" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5" /></filter>
        </defs>

        <g mask="url(#ign-edge-mask)">
          {/* Glossy floor */}
          <rect x="-40" y={GROUND} width="1020" height="94" fill="url(#ign-floor)" />
          <line x1="-40" y1={GROUND} x2="980" y2={GROUND} stroke="rgba(255,255,255,.06)" />
          {/* Ambient warm light from the architecture, always on (not the headlights) */}
          <ellipse cx="640" cy={GROUND + 18} rx="300" ry="10" fill="#FF7800" opacity=".07" filter="url(#ign-soft)" />
          {/* Floor reflection of the car: layers 3 and 5 live here, mirrored, so they switch with the car */}
          <g mask="url(#ign-refl-mask)">
            <g transform={`translate(0 ${GROUND * 2}) scale(1 -1)`} opacity=".3">
              <Car id="refl" />
            </g>
          </g>
          {/* Layer 3: light pool the headlights throw on the floor ahead of the car */}
          <g className="ign-head">
            <ellipse cx="96" cy={GROUND + 22} rx="130" ry="9" fill="#fff" opacity=".28" filter="url(#ign-soft)" />
            <ellipse cx="146" cy={GROUND + 16} rx="40" ry="4" fill="#fff" opacity=".45" filter="url(#ign-soft)" />
          </g>
        </g>
        {/* Contact shadow */}
        <ellipse cx="511" cy={GROUND + 2} rx="430" ry="9" fill="#000" opacity=".7" filter="url(#ign-soft)" />
        <Car id="car" />
      </svg>
    </div>
  );
}
