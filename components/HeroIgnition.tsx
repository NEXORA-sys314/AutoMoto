import { HERO_ASSET as A } from "@/lib/heroAsset";

/**
 * Hero vehicle: a photographic front view, cropped by the bottom of the screen.
 * The headlights start off and come on after a short delay (off → on cross-fade of two identical
 * photos), then stay on. Runs once per browser session; reduced motion or a repeat visit shows the
 * lit car at once.
 */
const PLAY_SCRIPT = `(function(){try{var s=document.currentScript.parentElement;var k='automoto:ignition';var r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(r||sessionStorage.getItem(k)){s.setAttribute('data-ign','done')}else{sessionStorage.setItem(k,'1');s.setAttribute('data-ign','play')}}catch(e){}})();`;

export function IgnitionScript() {
  return <script dangerouslySetInnerHTML={{ __html: PLAY_SCRIPT }} />;
}

const SIZES = "(max-width: 600px) 122vw, 112vw";

export default function HeroIgnition() {
  return (
    <div className="hero2__car" aria-hidden>
      <img className="hero2__photo" src={A.off} srcSet={`${A.off960} 960w, ${A.off} ${A.width}w`} sizes={SIZES} alt="" width={A.width} height={A.height} fetchPriority="high" decoding="async" />
      <img className="hero2__photo hero2__lit" src={A.on} srcSet={`${A.on960} 960w, ${A.on} ${A.width}w`} sizes={SIZES} alt="" width={A.width} height={A.height} decoding="async" />
    </div>
  );
}
