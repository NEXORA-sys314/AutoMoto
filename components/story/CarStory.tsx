"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAccount } from "@/components/useAccount";
import StoryMarket from "./StoryMarket";
import type { FinaleData } from "@/lib/storyFinale";

/**
 * AutoMoto story: one persistent WebGL canvas, one GLB (Audi A7 55 TFSI) loaded once, one GSAP
 * master timeline driven by scroll (ScrollTrigger pin + scrub). Each scene is a target composition;
 * the car and camera are interpolated continuously between them while the HTML overlays animate
 * in and out independently. Scroll position is the single source of truth.
 */

/** Camera pose of a scene. yaw: 0 = front faces the camera, +90 = front points right, ±180 = rear faces the camera. */
type Pose = { yaw: number; elev: number; tY: number; up: number };
const SCENES = 8;
const SEG = 1.6;      // timeline units per scene
const MOVE = 1.0;     // part of a segment where the car/camera move
const RAILD = 1.7;    // the opening listings carousel: fast, then slowing down onto the Audi
const START = RAILD + 0.45; // scene 1 at rest (carousel done + focus)
// Time at which scene i is at rest (scene 0 rests from the end of the carousel until the first move).
const T = (i: number) => (i === 0 ? 0 : START + MOVE + 0.3 + (i - 1) * SEG);

// The car's size and position on screen are not set here: every frame the camera distance and lens
// shift are solved so the whole car fits inside the scene's free zone (.st-zone), which the CSS layout
// keeps clear of all text. So the car can never leave the screen or sit under copy, at any screen size.
const POSES: Pose[] = [
  { yaw: -38, elev: 10, tY: 0.55, up: 0 },   // 1 deal hunt, inside the selected listing
  { yaw: -36, elev: 12, tY: 0.55, up: 0 },   // 2 entering the deal: front 3/4
  { yaw: -142, elev: 13, tY: 0.55, up: 0 },  // 3 valuation: rear 3/4
  { yaw: -14, elev: 2, tY: 0.6, up: 0 },     // 4 calculator: low frontal
  { yaw: 34, elev: 11, tY: 0.55, up: 0 },    // 5 purchase: front 3/4 right
  { yaw: 90, elev: 4, tY: 0.5, up: 0 },      // 6 preparation: side profile
  { yaw: 30, elev: 11, tY: 0.55, up: 0 },    // 7 publishing: front 3/4
  { yaw: 0, elev: 89.9, tY: 0, up: 1 },      // 8 overhead, front down
];

const STEPS = ["ציד עסקאות", "הערכת שווי", "מחשבון עסקה", "רכישה למלאי", "הכנה והשבחה", "פרסום ולידים", "מכירה והרווח"];
const STEP_OF_SCENE = [0, 1, 1, 2, 3, 4, 5, 6];

const ils = (n: number) => `₪${n.toLocaleString("he-IL")}`;
// Story numbers, consistent with the platform's own formulas:
// gap = market − ask; max purchase price = expected sale − preparation − target profit (lib/flip).
const ASK = 322000, MARKET = 359000, SALE = 352000, PREP = 6000, PROFIT = 20000;
const MAXBUY = SALE - PREP - PROFIT;

function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" className="st-ic" aria-hidden><path d={d} /></svg>;
}
const IC = {
  list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8z",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4",
  clock: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 7v5l3 2",
  tag: "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01",
  bars: "M4 20v-6M10 20V10M16 20V4M22 20h-20",
  trend: "M23 6l-9.5 9.5-5-5L1 18M17 6h6v6",
  gauge: "M12 14l4-4M3.3 17a9 9 0 1 1 17.4 0",
  layers: "M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  doc: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5",
  search: "M11 19a8 8 0 1 0 0-16a8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  wrench: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z",
  sparkle: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z",
  megaphone: "M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z",
  coins: "M12 8c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6",
  check: "M20 6 9 17l-5-5",
  bolt: "M13 2 3 14h9l-1 8 10-12h-9z",
};

function AudiRings({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 34" className={`st-rings ${className}`} aria-label="Audi">
      {[17, 37, 57, 77].map((x) => <circle key={x} cx={x} cy="17" r="13.5" fill="none" stroke="currentColor" strokeWidth="3.2" />)}
    </svg>
  );
}


const u = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=520&q=65`;
type Side = { name: string; meta: string; ask: number; market: number; img: string };
const sc = (name: string, meta: string, ask: number, market: number, id: string): Side => ({ name, meta, ask, market, img: u(id) });
// Listings around the Audi: two on its right, many on its left (the carousel runs right to left onto it).
const SIDE_RIGHT: Side[] = [
  sc("Mercedes GLE 350d", "2021 · 71,000 ק״מ", 380000, 395000, "photo-1533473359331-0135ef1b58bf"),
  sc("BMW X5 xDrive40i", "2022 · 62,000 ק״מ", 418000, 430000, "photo-1519641471654-76ce0107ad1b"),
];
const SIDE_LEFT: Side[] = [
  sc("Volvo XC90 B5", "2021 · 58,000 ק״מ", 289000, 301000, "photo-1549317661-bd32c8ce0db2"),
  sc("BMW 530i", "2021 · 49,000 ק״מ", 259000, 266000, "photo-1555215695-3004980ad54e"),
  sc("Porsche Macan", "2020 · 66,000 ק״מ", 395000, 402000, "photo-1503376780353-7e6692767b70"),
  sc("Mercedes C300", "2022 · 38,000 ק״מ", 268000, 272000, "photo-1580273916550-e323be2ae537"),
  sc("Tesla Model 3", "2022 · 41,000 ק״מ", 159000, 163000, "photo-1560958089-b8a1929cea89"),
  sc("Mazda CX-5", "2021 · 52,000 ק״מ", 139000, 141000, "photo-1542362567-b07e54358753"),
  sc("Kia Sportage", "2022 · 33,000 ק״מ", 149000, 152000, "photo-1541899481282-d53bffe3c35d"),
  sc("Hyundai Ioniq 5", "2022 · 29,000 ק״מ", 189000, 193000, "photo-1593941707882-a5bba14938c7"),
  sc("Skoda Superb", "2021 · 61,000 ק״מ", 142000, 144000, "photo-1590362891991-f776e747a588"),
  sc("Toyota RAV4", "2022 · 44,000 ק״מ", 168000, 171000, "photo-1552519507-da3b142c6e3d"),
  sc("Lexus NX 350h", "2022 · 36,000 ק״מ", 239000, 244000, "photo-1519641471654-76ce0107ad1b"),
  sc("BMW X3 30e", "2021 · 57,000 ק״מ", 229000, 233000, "photo-1549317661-bd32c8ce0db2"),
];
const RAIL_CARDS = 7; // the carousel starts this many cards away from the Audi

function SideCard({ c }: { c: Side }) {
  return (
    <article className="st-card st-card--side">
      <img src={c.img} alt="" decoding="async" />
      <div className="st-card__info"><strong>{c.name}</strong><span>{c.meta}</span>
        <div className="st-card__nums"><div><span>מחיר מבוקש</span><b>{ils(c.ask)}</b></div><div><span>שווי שוק</span><b>{ils(c.market)}</b></div></div></div>
    </article>
  );
}

type Rect = { x: number; y: number; w: number; h: number };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function CarStory({ finale = { chart: [], deals: [] } }: { finale?: FinaleData }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvasBox = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const { account } = useAccount();
  // Closing CTA: dealers go straight to deal hunting (where a new deal starts); everyone else signs up first.
  const ctaHref = account ? "/dealer" : "/login?mode=register&role=dealer&next=/dealer";

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    // The 3D scene (three.js and a 9–15MB car model) is not fetched with the page, so the hero and the
    // first screen open without competing with it for bandwidth.
    // Starts as the story comes near, or (on a desktop) a few seconds after the page has loaded, whichever is first.
    let started = false;
    const start = () => { if (started) return; started = true; near.disconnect(); clearTimeout(idle); init(); };
    let idle: ReturnType<typeof setTimeout> | undefined;
    // The early download on idle is for desktops only: on a phone, or with data saving on, the model
    // (several MB) is fetched only when the visitor actually scrolls toward the story.
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const frugal = window.innerWidth < 760 || !!conn?.saveData || /(^|-)2g|3g/.test(conn?.effectiveType ?? "");
    const afterLoad = () => { if (!frugal) idle = setTimeout(start, 4000); };
    // Begins a little before the story is reached, so the car is usually ready when it is.
    const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) start(); }, { rootMargin: frugal ? "0px 0px -15% 0px" : "600px 0px", threshold: [0] });
    if (section.current) near.observe(section.current);
    if (document.readyState === "complete") afterLoad(); else window.addEventListener("load", afterLoad, { once: true });
    const init = () => (async () => {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
      const { gsap } = await import("gsap");
      const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      if (disposed || !canvasBox.current || !section.current || !stage.current) return;
      gsap.registerPlugin(ScrollTrigger);

      const box = canvasBox.current;
      const root = stage.current;
      const mobile = () => window.innerWidth < 760;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      const PR = Math.min(window.devicePixelRatio, mobile() ? 1.5 : 2);
      renderer.setPixelRatio(PR);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.setClearColor(0xffffff, 0);
      box.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      // Photo-studio lighting: a dark room with softboxes, so the black paint gets deep tones and crisp highlights.
      const studio = new THREE.Scene();
      const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: 0x2a2a2c, side: THREE.BackSide }));
      room.position.y = 6;
      studio.add(room);
      const softbox = (w: number, h: number, x: number, y: number, z: number, rx: number, ry: number, k: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
        m.position.set(x, y, z); m.rotation.set(rx, ry, 0); studio.add(m);
      };
      softbox(16, 4, 0, 14, 0, Math.PI / 2, 0, 6);
      softbox(3, 10, -14, 5, 2, 0, Math.PI / 2, 3.5);
      softbox(3, 10, 14, 5, -2, 0, -Math.PI / 2, 3.5);
      softbox(18, 3, 0, 3, 16, 0, Math.PI, 2.2);
      softbox(18, 3, 0, 3, -16, 0, 0, 1.6);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }));
      floor.rotation.x = -Math.PI / 2;
      studio.add(floor);
      scene.environment = pmrem.fromScene(studio, 0.02).texture;

      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
      const car = new THREE.Group();
      scene.add(car);

      // Soft contact shadow, part of the car group so it follows every move.
      const shadowTex = (() => {
        const c = document.createElement("canvas"); c.width = c.height = 256;
        const g = c.getContext("2d")!;
        const grd = g.createRadialGradient(128, 128, 8, 128, 128, 128);
        grd.addColorStop(0, "rgba(0,0,0,0.55)"); grd.addColorStop(0.55, "rgba(0,0,0,0.22)"); grd.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(c);
      })();
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.005;
      car.add(shadow);

      // Load the model once and normalise it: centred, wheels on y = 0, 4.6 units long.
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(mobile() ? "/models/audi-a7-m.glb" : "/models/audi-a7.glb");
      if (disposed) return;
      const model = gltf.scene;
      const bb = new THREE.Box3().setFromObject(model);
      const size = bb.getSize(new THREE.Vector3());
      const s = 4.6 / size.z;
      model.scale.setScalar(s);
      const bb2 = new THREE.Box3().setFromObject(model);
      const c2 = bb2.getCenter(new THREE.Vector3());
      model.position.sub(new THREE.Vector3(c2.x, bb2.min.y, c2.z));
      model.traverse((o) => { const m = (o as unknown as { material?: { envMapIntensity?: number } }).material; if (m && "envMapIntensity" in m) m.envMapIntensity = 1; });
      car.add(model);
      const w = size.x * s;
      shadow.scale.set(w * 1.55, 4.6 * 1.22, 1);

      // Wheels (rims + tyres) for the closing drive-off: each spins about the axle through its own centre.
      car.updateMatrixWorld(true);
      const wheels: { o: { quaternion: InstanceType<typeof THREE.Quaternion> }; q0: InstanceType<typeof THREE.Quaternion> }[] = [];
      let wheelR = 0.34;
      model.traverse((o) => {
        if (!/wheel/i.test(o.name)) return;
        wheels.push({ o, q0: o.quaternion.clone() });
        if (/tyre/i.test(o.name)) wheelR = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y / 2;
      });
      const axle = new THREE.Vector3(1, 0, 0), spin = new THREE.Quaternion();

      // Silhouette support points: for many directions, the model vertex furthest along it. Projecting
      // these gives the car's exact on-screen bounds, used to fit it inside the free zone every frame.
      const v = new THREE.Vector3();
      car.updateMatrixWorld(true);
      const samples: number[] = [];
      model.traverse((o) => {
        const m = o as unknown as { isMesh?: boolean; geometry?: { getAttribute: (n: string) => { count: number } }; matrixWorld: InstanceType<typeof THREE.Matrix4> };
        if (!m.isMesh || !m.geometry) return;
        const pos = m.geometry.getAttribute("position") as unknown as Parameters<typeof v.fromBufferAttribute>[0];
        const step = Math.max(1, Math.floor(pos.count / 3000));
        for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); samples.push(v.x, v.y, v.z); }
      });
      const support: InstanceType<typeof THREE.Vector3>[] = [];
      const N = 120;
      for (let k = 0; k < N; k++) {
        const y = 1 - (2 * (k + 0.5)) / N, r = Math.sqrt(1 - y * y), th = k * 2.399963;
        const dx = Math.cos(th) * r, dz = Math.sin(th) * r;
        let best = -Infinity, bi = 0;
        for (let i = 0; i < samples.length; i += 3) { const d = samples[i] * dx + samples[i + 1] * y + samples[i + 2] * dz; if (d > best) { best = d; bi = i; } }
        support.push(new THREE.Vector3(samples[bi], samples[bi + 1], samples[bi + 2]));
      }

      // Anchors on the car for the preparation labels (car-local coordinates).
      const anchors = { inspect: new THREE.Vector3(0, 0.95, 1.55), service: new THREE.Vector3(0, 1.38, -0.15), cosmetic: new THREE.Vector3(0, 0.42, 0.2) };
      const labelEls = Array.from(root.querySelectorAll<HTMLElement>("[data-anchor]"));
      const lineEls = Array.from(root.querySelectorAll<SVGLineElement>("[data-line]"));
      const zoneEls = Array.from(root.querySelectorAll<HTMLElement>(".st-scene")).map((sc) => sc.querySelector<HTMLElement>(".st-zone"));
      const rail = root.querySelector<HTMLElement>(".st-rail")!;
      const picked = root.querySelector<HTMLElement>(".st-card--pick")!;
      const shot = root.querySelector<HTMLCanvasElement>(".st-shot")!;

      // Scroll-driven state: p = scene position (0..7), rail = carousel progress (0..1).
      const st = { p: 0, rail: 0, exit: 0 };
      const up0 = new THREE.Vector3(0, 1, 0), up1 = new THREE.Vector3(0, 0, -1);
      const target = new THREE.Vector3(), dir = new THREE.Vector3();
      let W = 1, H = 1, dist = 12;
      let railFrom = 0, railTo = 0, lastRailX = NaN, blur = -1;
      const resize = () => {
        W = box.clientWidth; H = box.clientHeight;
        renderer.setSize(W, H, false);
        camera.aspect = W / H;
        camera.updateProjectionMatrix();
        // Carousel: end with the Audi card centred, start RAIL_CARDS cards to the right of that.
        const pitch = (rail.firstElementChild as HTMLElement).offsetWidth + parseFloat(getComputedStyle(rail).columnGap || "28");
        railTo = W / 2 - (rail.offsetLeft + picked.offsetLeft + picked.offsetWidth / 2);
        railFrom = railTo + RAIL_CARDS * pitch;
      };

      const rectOf = (el: HTMLElement | null, base: DOMRect): Rect => {
        if (!el) return { x: W * 0.1, y: H * 0.15, w: W * 0.8, h: H * 0.6 };
        const r = el.getBoundingClientRect();
        return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
      };

      // Project the support points with the current camera (no lens shift): pixel bounds of the car.
      const bounds = () => {
        camera.updateMatrixWorld();
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const p of support) {
          v.copy(p).applyMatrix4(car.matrixWorld).project(camera);
          const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
        return { x0, x1, y0, y1 };
      };

      let carBox = { x0: 0, x1: 0, y0: 0, y1: 0 };
      // Pose + zone → camera distance and lens shift so the whole car fills the zone without leaving it.
      const place = (pose: Pose, zone: Rect) => {
        car.rotation.y = THREE.MathUtils.degToRad(pose.yaw);
        car.updateMatrixWorld();
        const e = THREE.MathUtils.degToRad(pose.elev);
        dir.set(0, Math.sin(e), Math.cos(e));
        target.set(0, pose.tY, 0);
        camera.up.copy(up0).lerp(up1, pose.up).normalize();
        const m = Math.min(zone.w, zone.h) * 0.03; // breathing room inside the zone
        const zw = Math.max(40, zone.w - 2 * m), zh = Math.max(40, zone.h - 2 * m);
        camera.clearViewOffset();
        camera.updateProjectionMatrix();
        for (let it = 0; it < 8; it++) {
          camera.position.copy(target).addScaledVector(dir, dist);
          camera.lookAt(target);
          const b = bounds();
          const r = Math.max((b.x1 - b.x0) / zw, (b.y1 - b.y0) / zh);
          if (Math.abs(r - 1) < 0.002) break;
          dist = THREE.MathUtils.clamp(dist * r, 4, 300);
        }
        camera.position.copy(target).addScaledVector(dir, dist);
        camera.lookAt(target);
        const b = bounds();
        const ox = zone.x + zone.w / 2 - (b.x0 + b.x1) / 2, oy = zone.y + zone.h / 2 - (b.y0 + b.y1) / 2;
        camera.setViewOffset(W, H, -ox, -oy, W, H);
        camera.updateProjectionMatrix();
        carBox = { x0: b.x0 + ox, x1: b.x1 + ox, y0: b.y0 + oy, y1: b.y1 + oy };
      };

      // The car as a still inside the Audi card while the carousel runs (the 3D car takes over, in the
      // exact same framing, the moment the story moves on). Keeps the live car from ever being half off screen.
      const makeShot = () => {
        const sw = shot.clientWidth, sh = shot.clientHeight;
        if (!sw || !sh) return;
        car.visible = true;
        place(POSES[0], { x: (W - sw) / 2, y: (H - sh) / 2, w: sw, h: sh });
        renderer.render(scene, camera);
        shot.width = Math.round(sw * PR); shot.height = Math.round(sh * PR);
        const g = shot.getContext("2d");
        g?.clearRect(0, 0, shot.width, shot.height);
        g?.drawImage(renderer.domElement, Math.round(((W - sw) / 2) * PR), Math.round(((H - sh) / 2) * PR), shot.width, shot.height, 0, 0, shot.width, shot.height);
      };

      const pose = (a: Pose, b: Pose, t: number): Pose => ({ yaw: lerp(a.yaw, b.yaw, t), elev: lerp(a.elev, b.elev, t), tY: lerp(a.tY, b.tY, t), up: lerp(a.up, b.up, t) });

      const render = () => {
        // Carousel position, with a motion blur that follows its speed.
        const rx = lerp(railFrom, railTo, st.rail);
        rail.style.transform = `translate3d(${rx.toFixed(1)}px,0,0)`;
        const speed = isNaN(lastRailX) ? 0 : Math.abs(rx - lastRailX);
        lastRailX = rx;
        const bl = Math.round(Math.min(6, Math.max(0, speed - 3) * 0.12) * 2) / 2;
        if (bl !== blur) { blur = bl; rail.style.filter = bl ? `blur(${bl}px)` : ""; }

        const i0 = Math.min(SCENES - 2, Math.floor(st.p)), f = st.p - i0;
        const base = box.getBoundingClientRect();
        const za = rectOf(zoneEls[i0], base), zb = rectOf(zoneEls[i0 + 1], base);
        const zone = { x: lerp(za.x, zb.x, f), y: lerp(za.y, zb.y, f), w: lerp(za.w, zb.w, f), h: lerp(za.h, zb.h, f) };
        const live = st.p > 0.001;
        car.visible = live;
        shot.style.visibility = live ? "hidden" : "visible";
        if (!live) { renderer.clear(); return; }
        car.position.set(0, 0, 0);
        place(pose(POSES[i0], POSES[i0 + 1], f), zone);
        // Closing: the camera stays put and the car drives forward (front down) until it has left the screen.
        let drive = 0;
        if (st.exit > 0) {
          const pxPerUnit = (carBox.y1 - carBox.y0) / 4.6;
          drive = st.exit * ((H - carBox.y0) / Math.max(1, pxPerUnit) * 1.15 + 0.8);
          const yaw = car.rotation.y;
          car.position.set(Math.sin(yaw) * drive, 0, Math.cos(yaw) * drive);
        }
        spin.setFromAxisAngle(axle, drive / wheelR);
        for (const wh of wheels) wh.o.quaternion.multiplyQuaternions(spin, wh.q0);
        renderer.render(scene, camera);
        (window as unknown as { __st?: object }).__st = { car: carBox, zone, p: st.p, exit: st.exit, dur: tl.duration() };

        // Preparation labels: above / below the car (never over it), pointing at their spot.
        if (st.p > 4.3 && st.p < 5.7) {
          const placed: { x0: number; x1: number; top: boolean }[] = [];
          labelEls.forEach((el, i) => {
            const a = anchors[el.dataset.anchor as keyof typeof anchors];
            v.copy(a).applyMatrix4(car.matrixWorld).project(camera);
            const ax = (v.x * 0.5 + 0.5) * W, ay = (-v.y * 0.5 + 0.5) * H;
            const top = el.dataset.pos !== "bottom";
            const lw = el.offsetWidth, lh = el.offsetHeight;
            let x = THREE.MathUtils.clamp(ax - lw / 2, zone.x, zone.x + zone.w - lw);
            for (const q of placed) if (q.top === top && x < q.x1 + 12 && x + lw > q.x0 - 12) x = ax < (q.x0 + q.x1) / 2 ? q.x0 - 12 - lw : q.x1 + 12;
            placed.push({ x0: x, x1: x + lw, top });
            const y = top ? carBox.y0 - 18 - lh : carBox.y1 + 18;
            el.style.left = `${x}px`; el.style.top = `${y}px`;
            const line = lineEls[i];
            if (line) {
              line.setAttribute("x1", String(x + lw / 2)); line.setAttribute("y1", String(top ? y + lh : y));
              line.setAttribute("x2", String(ax)); line.setAttribute("y2", String(ay));
              line.style.opacity = getComputedStyle(el).opacity;
            }
          });
        }
      };

      resize();
      makeShot();
      setLoaded(true);

      // Master timeline. The carousel decelerates onto the Audi, the other listings step back, then each
      // move interpolates pose and zone; text leaves before the car moves and arrives once it is nearly there.
      const tl = gsap.timeline({ defaults: { ease: "power2.inOut" } });
      tl.fromTo(st, { rail: 0 }, { rail: 1, duration: RAILD, ease: "power4.out" }, 0);
      const sides = root.querySelectorAll(".st-card--side");
      tl.to(sides, { autoAlpha: 0.32, scale: 0.94, duration: 0.4, ease: "power1.out" }, RAILD - 0.25);
      tl.fromTo(picked, { scale: 1 }, { scale: 1.035, duration: 0.4, ease: "power1.out" }, RAILD - 0.25);
      for (let i = 1; i < SCENES; i++) tl.to(st, { p: i, duration: MOVE }, T(i) - MOVE);
      const sceneEls = Array.from(root.querySelectorAll<HTMLElement>(".st-scene"));
      sceneEls.forEach((el, i) => {
        const items = el.querySelectorAll<HTMLElement>(".st-in");
        const d = el.dataset.dir === "left" ? -1 : 1;
        if (i > 0) {
          tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, T(i) - MOVE * 0.45);
          tl.fromTo(items, { autoAlpha: 0, x: 40 * d, y: 14 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.38, stagger: 0.04, ease: "power3.out" }, T(i) - MOVE * 0.45);
        }
        if (i < SCENES - 1) {
          tl.to(items, { autoAlpha: 0, x: -30 * d, duration: 0.25, stagger: 0.02, ease: "power2.in" }, T(i + 1) - MOVE - 0.15);
          tl.to(el, { autoAlpha: 0, duration: 0.01 }, T(i + 1) - MOVE + 0.2);
        }
      });
      tl.to(sides, { autoAlpha: 0, duration: 0.35, ease: "power2.in" }, T(1) - MOVE - 0.1);
      tl.to(picked, { autoAlpha: 0, duration: 0.35 }, T(1) - MOVE + 0.15);

      // Closing: the last copy leaves, the Audi drives off the bottom of the screen, a soft grey ombré rises
      // on the right and the CTA builds up line by line in the space the car leaves behind.
      const C = T(SCENES - 1) + 0.6;
      const last = sceneEls[SCENES - 1];
      tl.to(last.querySelectorAll(".st-in"), { autoAlpha: 0, x: -30, duration: 0.3, stagger: 0.03, ease: "power2.in" }, C);
      tl.to(last, { autoAlpha: 0, duration: 0.01 }, C + 0.45);
      tl.to(root.querySelector(".st-steps"), { autoAlpha: 0, y: 16, duration: 0.35, ease: "power2.in" }, C);
      tl.to(st, { exit: 1, duration: 1.5, ease: "power2.in" }, C + 0.1);
      tl.fromTo(root.querySelector(".st-ombre"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.1, ease: "power1.inOut" }, C + 0.2);
      // Each line arrives just after the rear of the car has passed below it.
      tl.fromTo(root.querySelector(".st-final"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, C + 1.0);
      tl.fromTo(root.querySelectorAll(".st-fin"), { autoAlpha: 0, x: 40, y: 14 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.36, stagger: 0.14, ease: "power3.out" }, C + 1.05);
      // Right half: the chart fades in and its bars grow to their values, then the deals rise row by row,
      // the cut-off last row and its fog last. All on the same scrubbed timeline, so it rewinds on scroll up.
      const mkt = root.querySelector(".st-mkt");
      if (mkt) {
        tl.fromTo(mkt, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, C + 0.35);
        const chart = mkt.querySelector(".st-mkt__chart");
        if (chart) {
          tl.fromTo(chart, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "power2.out" }, C + 0.4);
          tl.fromTo(chart.querySelectorAll(".st-mkt__bar"), { scaleX: 0 }, { scaleX: 1, duration: 0.55, stagger: 0.04, ease: "power2.out" }, C + 0.55);
        }
        const cards = [...mkt.querySelectorAll<HTMLElement>(".st-mkt__card")];
        const full = cards.slice(0, 4), fog = cards.slice(4);
        if (full.length) tl.fromTo(full, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.1, ease: "power3.out" }, C + 0.85);
        if (fog.length) {
          tl.fromTo(fog, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.1, ease: "power3.out" }, C + 1.3);
          tl.fromTo(fog, { "--fog": "100%" }, { "--fog": "0%", duration: 0.5, ease: "power1.inOut" }, C + 1.45);
        }
      }
      tl.to({}, { duration: 0.5 }, C + 1.9); // hold the finished CTA before the pin releases

      const trigger = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: () => `+=${window.innerHeight * tl.duration() * 0.8}`,
        pin: root,
        scrub: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? true : 1,
        animation: tl,
        invalidateOnRefresh: true,
        onToggle: (self) => document.documentElement.classList.toggle("st-active", self.isActive),
        onUpdate: () => setStep(STEP_OF_SCENE[Math.min(SCENES - 1, Math.max(0, Math.round(st.p)))]),
      });

      // Render only while the section is on screen.
      let visible = false;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "100px" });
      io.observe(section.current);
      const tick = () => { if (visible) render(); };
      gsap.ticker.add(tick);
      render();

      let rt = 0;
      const onResize = () => {
        resize();
        clearTimeout(rt);
        rt = window.setTimeout(() => { makeShot(); render(); }, 150);
        render();
      };
      window.addEventListener("resize", onResize);
      document.fonts?.ready.then(() => { if (!disposed) { resize(); makeShot(); render(); } });

      cleanup = () => {
        clearTimeout(rt);
        window.removeEventListener("resize", onResize);
        gsap.ticker.remove(tick);
        io.disconnect();
        trigger.kill();
        document.documentElement.classList.remove("st-active");
        tl.kill();
        renderer.dispose();
        pmrem.dispose();
        renderer.domElement.remove();
      };
    })().catch((e) => console.error("story init failed", e));
    return () => { disposed = true; near.disconnect(); clearTimeout(idle); window.removeEventListener("load", afterLoad); cleanup(); };
  }, []);

  return (
    <section ref={section} className="st" aria-label="מהעסקה ועד הרווח: המסלול ב־AutoMoto">
      <div ref={stage} className="st-stage">
        <div className="st-ombre" aria-hidden />
        <div className="st-brand">Auto<b>Moto</b></div>

        {/* Scene 1: listings carousel (behind the canvas) */}
        <div className="st-scene st-scene--hunt" data-i="0">
          <div className="st-head st-in"><h2>ציד עסקאות</h2><p>מאות מודעות מכל השוק, עם הזדמנויות אמיתיות לרווח.</p></div>
          <div className="st-rail">
            {SIDE_RIGHT.map((c) => <SideCard key={c.name} c={c} />)}
            <article className="st-card st-card--pick">
              <div className="st-card__top"><span className="st-pill"><Icon d={IC.bolt} />הזדמנות רווח</span><AudiRings /></div>
              <div className="st-card__info st-card__title"><strong>Audi A7 55 TFSI</strong><span>2022 · 7,300 ק״מ</span></div>
              <div className="st-card__slot st-zone"><canvas className="st-shot" aria-hidden /></div>
              <div className="st-card__info">
                <div className="st-card__nums st-card__nums--3"><div><span>מחיר מבוקש</span><b>{ils(ASK)}</b></div><div><span>שווי שוק</span><b>{ils(MARKET)}</b></div><div><span>פער מהשוק</span><b className="st-acc">{ils(MARKET - ASK)}</b></div></div>
                <span className="st-btn">לפרטים נוספים</span>
              </div>
            </article>
            {SIDE_LEFT.map((c) => <SideCard key={c.name} c={c} />)}
          </div>
        </div>

        <div ref={canvasBox} className={`st-canvas ${loaded ? "is-ready" : ""}`} aria-hidden />
        {!loaded && <div className="st-loading" aria-hidden><span /></div>}

        {/* Scene 2: entering the deal */}
        <div className="st-scene st-grid st-grid--r" data-i="1">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 2</b> מתוך 7</span>
            <h2 className="st-in">נכנסים לעסקה</h2>
            <p className="st-in">פותחים את המודעה ובודקים את כל הפרטים כדי לוודא שמדובר בהזדמנות אמיתית.</p>
            <ul className="st-list">
              <li className="st-in"><Icon d={IC.list} />פרטי הרכב המלאים</li>
              <li className="st-in"><Icon d={IC.user} />מספר ידיים ובעלות קודמת</li>
              <li className="st-in"><Icon d={IC.shield} />רישוי ותוקף טסט ממשרד התחבורה</li>
              <li className="st-in"><Icon d={IC.clock} />מקור המודעה ועדכניות</li>
            </ul>
          </div>
          <div className="st-zone" />
        </div>

        {/* Scene 3: valuation */}
        <div className="st-scene st-grid st-grid--r" data-i="2">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 2</b> מתוך 7</span>
            <h2 className="st-in">הערכת שווי</h2>
            <p className="st-in">בודקים את ערך הרכב בשוק, משווים למודעות דומות ומקבלים תמונה אמיתית של טווח המחיר.</p>
            <ul className="st-rows">
              <li className="st-in"><Icon d={IC.tag} /><span>מחיר מבוקש</span><b>{ils(ASK)}</b></li>
              <li className="st-in"><Icon d={IC.bars} /><span>שווי שוק</span><b>{ils(MARKET)}</b></li>
              <li className="st-in st-rows__hi"><Icon d={IC.trend} /><span>פער מהשוק</span><b>{ils(MARKET - ASK)}</b></li>
              <li className="st-in"><Icon d={IC.gauge} /><span>זמן מכירה ממוצע</span><b>28 ימים</b></li>
            </ul>
          </div>
          <div className="st-zone" />
        </div>

        {/* Scene 4: deal calculator */}
        <div className="st-scene st-grid st-grid--r" data-i="3" data-dir="left">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 3</b> מתוך 7</span>
            <h2 className="st-in">מחשבון עסקה</h2>
            <p className="st-in">הרווח נקבע כבר בקנייה. יודעים מראש כמה מקסימום לשלם.</p>
            <div className="st-calc st-in">
              <div><span>מחיר מכירה צפוי</span><b>{ils(SALE)}</b></div>
              <div><span>− עלויות הכנה</span><b>{ils(PREP)}</b></div>
              <div><span>− רווח רצוי</span><b>{ils(PROFIT)}</b></div>
              <div className="st-calc__total"><span>מחיר רכישה מקסימלי</span><b>{ils(MAXBUY)}</b></div>
              <div className="st-calc__note">המבוקש {ils(ASK)}, כלומר {ils(MAXBUY - ASK)} מתחת למקסימום. העסקה עומדת ביעד.</div>
            </div>
          </div>
          <div className="st-zone" />
        </div>

        {/* Scene 5: purchase */}
        <div className="st-scene st-grid st-grid--r" data-i="4">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 4</b> מתוך 7</span>
            <h2 className="st-in">רכישה למלאי</h2>
            <p className="st-in">קונים בביטחון ומכניסים את הרכב למלאי שלכם, עם כל עלויות ההכנה, מוכן להשבחה ומכירה.</p>
            <div className="st-inv st-in">
              <div className="st-inv__head"><strong>המלאי שלי</strong></div>
              <div className="st-inv__row st-inv__row--on"><div><strong>Audi A7 55 TFSI</strong><span>2022 · 7,300 ק״מ</span></div><i><Icon d={IC.check} /></i></div>
              <div className="st-inv__row"><span>מחיר קנייה</span><b>{ils(ASK)}</b></div>
              <div className="st-inv__row"><span>עלויות הכנה צפויות</span><b>{ils(PREP)}</b></div>
            </div>
          </div>
          <div className="st-zone" />
        </div>

        {/* Scene 6: preparation (labels sit above/below the car and point at their spot) */}
        <div className="st-scene st-grid st-grid--l" data-i="5" data-dir="left">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 5</b> מתוך 7</span>
            <h2 className="st-in">הכנה והשבחה</h2>
            <p className="st-in">כל מה שהרכב צריך לפני מכירה: משימות, עלויות ותוכנית עבודה, כדי שיגיע במצב הטוב ביותר.</p>
          </div>
          <div className="st-zone st-zone--tags" />
          <svg className="st-lines" aria-hidden><line data-line="0" /><line data-line="1" /><line data-line="2" /></svg>
          <span className="st-tag st-in" data-anchor="inspect"><Icon d={IC.search} />בדיקה מקיפה</span>
          <span className="st-tag st-in" data-anchor="service"><Icon d={IC.wrench} />טיפול ותחזוקה</span>
          <span className="st-tag st-in" data-anchor="cosmetic" data-pos="bottom"><Icon d={IC.sparkle} />השבחה קוסמטית</span>
        </div>

        {/* Scene 7: publishing and leads */}
        <div className="st-scene st-grid st-grid--l" data-i="6" data-dir="left">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 6</b> מתוך 7</span>
            <h2 className="st-in">פרסום ולידים</h2>
            <p className="st-in">מפרסמים את הרכב באתר עם תג סוחר מאומת, וכל פנייה נכנסת ישר לניהול הלידים.</p>
            <ul className="st-list">
              <li className="st-in"><Icon d={IC.megaphone} />פרסום בלחיצה</li>
              <li className="st-in"><Icon d={IC.chat} />פניות נכנסות ללידים</li>
              <li className="st-in"><Icon d={IC.clock} />תזכורות מעקב ווואטסאפ</li>
            </ul>
            <div className="st-lead st-in"><b>ליד חדש</b><span>אבי כ. · ״הרכב עדיין זמין?״</span></div>
          </div>
          <div className="st-zone" />
        </div>

        {/* Scene 8: sale and profit (overhead) */}
        <div className="st-scene st-grid st-grid--r" data-i="7">
          <div className="st-copy">
            <div className="st-vbrand st-in"><AudiRings /><span>Audi A7 55 TFSI</span><em>2022 · 7,300 ק״מ</em></div>
            <span className="st-chip st-in"><b>שלב 7</b> מתוך 7</span>
            <h2 className="st-in">מכירה והרווח</h2>
            <p className="st-in">מוכרים במחיר הנכון ורואים את הרווח האמיתי מול מה שתכננתם.</p>
            <ul className="st-list">
              <li className="st-in"><Icon d={IC.coins} />רווח בפועל מול מתוכנן</li>
              <li className="st-in"><Icon d={IC.megaphone} />המודעה יורדת אוטומטית</li>
              <li className="st-in"><Icon d={IC.layers} />היסטוריית מכירות</li>
            </ul>
          </div>
          <div className="st-zone" />
        </div>

        {/* Scene 9, right half: live market chart and the best deals, rising as the car leaves */}
        <StoryMarket data={finale} />

        {/* Scene 9: closing CTA, in the left half where the car drove off */}
        <div className="st-final">
          <div className="st-final__in">
            <span className="st-final__kicker st-fin">עכשיו תורך.</span>
            <h2><span className="st-fin">קח את ההגה</span><span className="st-fin">לידיים.</span></h2>
            <Link href={ctaHref} className="st-final__cta st-fin">לעסקה הראשונה שלי<svg viewBox="0 0 24 24" aria-hidden><path d="M19 12H5M11 18l-6-6 6-6" /></svg></Link>
          </div>
        </div>

        <ol className="st-steps" aria-label="שלבי המסלול">
          {STEPS.map((s, i) => <li key={s} className={i < step ? "done" : i === step ? "on" : ""}><i />{s}</li>)}
        </ol>
      </div>
    </section>
  );
}
