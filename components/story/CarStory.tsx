"use client";
import { useEffect, useRef, useState } from "react";

/**
 * AutoMoto story: one persistent WebGL canvas, one GLB (Audi A7 55 TFSI) loaded once, one GSAP
 * master timeline driven by scroll (ScrollTrigger pin + scrub). Each scene is a target composition;
 * the car and camera are interpolated continuously between them while the HTML overlays animate
 * in and out independently. Scroll position is the single source of truth.
 */

type K = { cx: number; cz: number; yaw: number; camX: number; camY: number; camZ: number; tY: number; up: number; sx: number; sy: number; fov: number };
const SCENES = 8;
const SEG = 1.6;      // timeline units per scene
const MOVE = 1.0;     // part of a segment where the car/camera move

// Target compositions. sx/sy: where the car sits on screen (fraction of width/height from the centre; +x = right, +y = down).
// yaw: 0 = front faces the camera, +90 = front points right, ±180 = rear faces the camera.
function keyframes(mobile: boolean): K[] {
  const d = (n: number) => (mobile ? n * 1.55 : n);
  const k = (yaw: number, dist: number, camY: number, sx: number, sy: number, extra: Partial<K> = {}): K => ({
    cx: 0, cz: 0, yaw, camX: 0, camY, camZ: d(dist), tY: 0.55, up: 0, sx: mobile ? 0 : sx, sy: mobile ? -0.17 : sy, fov: 30, ...extra,
  });
  return [
    k(-38, 24, 4.2, 0, 0.02, mobile ? { sy: 0.0 } : {}),             // 1 deal hunt: small, inside the selected listing
    k(-36, 10.5, 2.3, -0.2, 0.07),                                     // 2 entering the deal: emerges large, front 3/4
    k(-142, 10.5, 2.5, -0.19, 0.08),                                   // 3 valuation: rear 3/4
    k(-14, 8.4, 0.42, 0.13, 0.17, mobile ? { tY: 0.62, sy: -0.05 } : { tY: 0.62 }),                       // 4 calculator: low frontal, wheel height
    k(34, 10.8, 2.1, -0.02, 0.1),                                      // 5 purchase: centred, front 3/4 right
    k(90, mobile ? 14.5 : 11.2, 0.95, 0.17, 0.07, { tY: 0.5 }),                        // 6 preparation: full side profile
    k(30, 9.8, 1.9, 0.04, 0.1),                                        // 7 publishing: front 3/4 right, cards behind
    { cx: 0, cz: 0, yaw: 0, camX: 0, camY: mobile ? 17 : 11.8, camZ: 0.0001, tY: 0, up: 1, sx: mobile ? 0 : -0.21, sy: mobile ? -0.14 : -0.02, fov: 30 }, // 8 overhead, front down
  ];
}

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

const SIDE_CARS = [
  { name: "BMW X5 xDrive40i", meta: "2022 · 62,000", ask: 418000, market: 430000, img: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=600&q=70" },
  { name: "Mercedes GLE 350d", meta: "2021 · 71,000", ask: 380000, market: 395000, img: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=600&q=70" },
  { name: "Volvo XC90 B5", meta: "2021 · 58,000", ask: 289000, market: 301000, img: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=600&q=70" },
];

export default function CarStory() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvasBox = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
      const { gsap } = await import("gsap");
      const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      if (disposed || !canvasBox.current || !section.current || !stage.current) return;
      gsap.registerPlugin(ScrollTrigger);

      const box = canvasBox.current;
      const mobile = () => window.innerWidth < 760;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile() ? 1.5 : 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.setClearColor(0xffffff, 0);
      box.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      // Photo-studio lighting: a dark room with softboxes, so the black paint gets deep tones and crisp
      // highlights (the look of the reference renders) instead of a flat, washed-out grey.
      const studio = new THREE.Scene();
      const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: 0x2a2a2c, side: THREE.BackSide }));
      room.position.y = 6;
      studio.add(room);
      const softbox = (w: number, h: number, x: number, y: number, z: number, rx: number, ry: number, k: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
        m.position.set(x, y, z); m.rotation.set(rx, ry, 0); studio.add(m);
      };
      softbox(16, 4, 0, 14, 0, Math.PI / 2, 0, 6);        // long overhead softbox
      softbox(3, 10, -14, 5, 2, 0, Math.PI / 2, 3.5);     // left strip
      softbox(3, 10, 14, 5, -2, 0, -Math.PI / 2, 3.5);    // right strip
      softbox(18, 3, 0, 3, 16, 0, Math.PI, 2.2);          // front fill
      softbox(18, 3, 0, 3, -16, 0, 0, 1.6);               // back fill
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }));
      floor.rotation.x = -Math.PI / 2;
      studio.add(floor);
      scene.environment = pmrem.fromScene(studio, 0.02).texture;

      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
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
      // Full geometry everywhere; 2K textures on desktop, 1K on phones (faster download).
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
      setLoaded(true);

      // Anchors on the car for the preparation labels (car-local coordinates).
      const anchors = { inspect: new THREE.Vector3(0, 0.95, 1.55), service: new THREE.Vector3(0, 1.38, -0.15), cosmetic: new THREE.Vector3(0, 0.42, 0.2) };
      const labelEls = Array.from(stage.current.querySelectorAll<HTMLElement>("[data-anchor]"));
      const lineEls = Array.from(stage.current.querySelectorAll<SVGLineElement>("[data-line]"));

      let K = keyframes(mobile());
      const RAIL = mobile() ? 0 : 0.27; // where the Audi card starts (fraction of width, right of centre)
      const st: K = { ...K[0], sx: K[0].sx + RAIL };
      const up0 = new THREE.Vector3(0, 1, 0), up1 = new THREE.Vector3(0, 0, -1), up = new THREE.Vector3();
      const target = new THREE.Vector3();
      const v = new THREE.Vector3();
      let W = 1, H = 1;
      const resize = () => {
        W = box.clientWidth; H = box.clientHeight;
        renderer.setSize(W, H, false);
        camera.aspect = W / H;
        camera.updateProjectionMatrix();
      };
      resize();

      const render = () => {
        car.position.set(st.cx, 0, st.cz);
        car.rotation.y = THREE.MathUtils.degToRad(st.yaw);
        camera.fov = st.fov;
        camera.position.set(st.camX, st.camY, st.camZ);
        up.copy(up0).lerp(up1, st.up).normalize();
        camera.up.copy(up);
        target.set(st.cx, st.tY, st.cz);
        camera.lookAt(target);
        camera.setViewOffset(W, H, -st.sx * W, -st.sy * H, W, H);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        // Preparation labels follow their points on the car.
        car.updateMatrixWorld();
        if (labelEls.length && labelEls[0].offsetParent !== null) {
          const base = box.getBoundingClientRect();
          labelEls.forEach((el, i) => {
            const a = anchors[el.dataset.anchor as keyof typeof anchors];
            v.copy(a).applyMatrix4(car.matrixWorld).project(camera);
            const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
            const r = el.getBoundingClientRect();
            const lx = r.left - base.left + r.width / 2, ly = (r.top - base.top) + (y > r.top - base.top ? r.height : 0);
            const line = lineEls[i];
            if (line) { line.setAttribute("x1", String(lx)); line.setAttribute("y1", String(ly)); line.setAttribute("x2", String(x)); line.setAttribute("y2", String(y)); line.style.opacity = getComputedStyle(el).opacity; }
          });
        }
      };

      // Master timeline: car/camera between keyframes; text out as the move starts, next text in before it ends.
      const tl = gsap.timeline({ defaults: { ease: "power2.inOut" } });
      const T = (i: number) => i * SEG;
      for (let i = 1; i < SCENES; i++) {
        tl.to(st, { ...K[i], duration: MOVE }, T(i) - MOVE);
      }
      const root = stage.current;
      const sceneEls = Array.from(root.querySelectorAll<HTMLElement>(".st-scene"));
      sceneEls.forEach((el, i) => {
        const items = el.querySelectorAll<HTMLElement>(".st-in");
        const dir = el.dataset.dir === "left" ? -1 : 1;
        if (i > 0) {
          tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, T(i) - MOVE * 0.55);
          tl.fromTo(items, { autoAlpha: 0, x: 40 * dir, y: 14 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.5, stagger: 0.07, ease: "power3.out" }, T(i) - MOVE * 0.55);
        }
        if (i < SCENES - 1) tl.to(items, { autoAlpha: 0, x: -30 * dir, duration: 0.35, stagger: 0.03, ease: "power2.in" }, T(i + 1) - MOVE);
        if (i < SCENES - 1) tl.to(el, { autoAlpha: 0, duration: 0.01 }, T(i + 1) - MOVE + 0.4);
      });
      // Scene 1 → 2: the listings carousel slides the Audi card to the centre, then the others leave.
      const rail = root.querySelector<HTMLElement>(".st-rail");
      const picked = root.querySelector<HTMLElement>(".st-card--pick");
      if (rail) tl.fromTo(rail, { x: () => RAIL * window.innerWidth }, { x: 0, duration: 0.5, ease: "power2.inOut" }, 0);
      tl.fromTo(st, { sx: K[0].sx + RAIL }, { sx: K[0].sx, duration: 0.5, ease: "power2.inOut", immediateRender: false }, 0);
      if (picked) tl.to(picked, { scale: 1.04, duration: 0.25, ease: "power1.out" }, 0.25).to(picked, { scale: 1, duration: 0.15 }, 0.5);
      tl.to(root.querySelectorAll(".st-card--side"), { autoAlpha: 0, x: (j) => (j % 2 ? -120 : 120), duration: 0.5, ease: "power2.in" }, T(1) - MOVE);
      tl.to(root.querySelectorAll(".st-card--pick .st-card__info"), { autoAlpha: 0, duration: 0.35 }, T(1) - MOVE + 0.1);
      tl.to(picked, { autoAlpha: 0, scale: 1.12, duration: 0.45 }, T(1) - MOVE + 0.25);
      tl.to({}, { duration: 0.6 }, T(SCENES - 1)); // hold on the last scene before the pin releases

      const trigger = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: () => `+=${window.innerHeight * (SCENES + 0.5) * 1.1}`,
        pin: stage.current,
        scrub: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? true : 1,
        animation: tl,
        invalidateOnRefresh: true,
        onToggle: (self) => document.documentElement.classList.toggle("st-active", self.isActive),
        onUpdate: () => {
          const i = Math.min(SCENES - 1, Math.max(0, Math.round((tl.time() + 0.2) / SEG)));
          setStep(STEP_OF_SCENE[i]);
        },
      });

      // Render only while the section is on screen.
      let visible = false;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "100px" });
      io.observe(section.current);
      const tick = () => { if (visible) render(); };
      gsap.ticker.add(tick);
      render();

      const onResize = () => {
        const nk = keyframes(mobile());
        const changed = nk[0].sy !== K[0].sy;
        resize();
        if (changed) { K = nk; ScrollTrigger.refresh(); }
        render();
      };
      window.addEventListener("resize", onResize);

      cleanup = () => {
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
    return () => { disposed = true; cleanup(); };
  }, []);

  return (
    <section ref={section} className="st" aria-label="מהעסקה ועד הרווח: המסלול ב־AutoMoto">
      <div ref={stage} className="st-stage">
        <div className="st-brand">Auto<b>Moto</b></div>

        {/* Scene 1: listings carousel (behind the canvas, so the 3D car sits in the Audi card) */}
        <div className="st-scene st-scene--hunt" data-i="0">
          <div className="st-head st-in"><h2>ציד עסקאות</h2><p>מאות מודעות מכל השוק, עם הזדמנויות אמיתיות לרווח.</p></div>
          <div className="st-rail">
            <article className="st-card st-card--side">
              <img src={SIDE_CARS[0].img} alt="" /><div className="st-card__info"><strong>{SIDE_CARS[0].name}</strong><span>{SIDE_CARS[0].meta}</span>
                <div className="st-card__nums"><div><span>מחיר מבוקש</span><b>{ils(SIDE_CARS[0].ask)}</b></div><div><span>שווי שוק</span><b>{ils(SIDE_CARS[0].market)}</b></div></div></div>
            </article>
            <article className="st-card st-card--pick">
              <div className="st-card__top"><span className="st-pill"><Icon d={IC.bolt} />הזדמנות רווח</span><AudiRings /></div>
              <div className="st-card__info st-card__title"><strong>Audi A7 55 TFSI</strong><span>2022 · 7,300 ק״מ</span></div>
              <div className="st-card__slot" aria-hidden />
              <div className="st-card__info">
                <div className="st-card__nums st-card__nums--3"><div><span>מחיר מבוקש</span><b>{ils(ASK)}</b></div><div><span>שווי שוק</span><b>{ils(MARKET)}</b></div><div><span>פער מהשוק</span><b className="st-acc">{ils(MARKET - ASK)}</b></div></div>
                <span className="st-btn">לפרטים נוספים</span>
              </div>
            </article>
            <article className="st-card st-card--side">
              <img src={SIDE_CARS[1].img} alt="" /><div className="st-card__info"><strong>{SIDE_CARS[1].name}</strong><span>{SIDE_CARS[1].meta}</span>
                <div className="st-card__nums"><div><span>מחיר מבוקש</span><b>{ils(SIDE_CARS[1].ask)}</b></div><div><span>שווי שוק</span><b>{ils(SIDE_CARS[1].market)}</b></div></div></div>
            </article>
          </div>
        </div>

        <div ref={canvasBox} className={`st-canvas ${loaded ? "is-ready" : ""}`} aria-hidden />
        {!loaded && <div className="st-loading" aria-hidden><span /></div>}

        {/* Scene 2: entering the deal */}
        <div className="st-scene st-scene--text-r" data-i="1">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 2</b> מתוך 7</span>
            <h2 className="st-in">נכנסים לעסקה</h2>
            <p className="st-in">פותחים את המודעה ובודקים את כל הפרטים כדי לוודא שמדובר בהזדמנות אמיתית.</p>
            <ul className="st-list">
              <li className="st-in"><Icon d={IC.list} />פרטי הרכב המלאים</li>
              <li className="st-in"><Icon d={IC.user} />מספר ידיים ובעלות קודמת</li>
              <li className="st-in"><Icon d={IC.shield} />מספר רישוי ותוקף טסט ממשרד התחבורה</li>
              <li className="st-in"><Icon d={IC.clock} />מקור המודעה ועדכניות</li>
            </ul>
          </div>
        </div>

        {/* Scene 3: valuation */}
        <div className="st-scene st-scene--text-r" data-i="2">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 3</b> מתוך 7</span>
            <h2 className="st-in">הערכת שווי</h2>
            <p className="st-in">בודקים את ערך הרכב בשוק, משווים למודעות דומות ומקבלים תמונה אמיתית של טווח המחיר.</p>
            <ul className="st-rows">
              <li className="st-in"><Icon d={IC.tag} /><span>מחיר מבוקש</span><b>{ils(ASK)}</b></li>
              <li className="st-in"><Icon d={IC.bars} /><span>שווי שוק</span><b>{ils(MARKET)}</b></li>
              <li className="st-in st-rows__hi"><Icon d={IC.trend} /><span>פער מהשוק</span><b>{ils(MARKET - ASK)}</b></li>
            </ul>
          </div>
          <div className="st-float st-float--value st-in"><span><Icon d={IC.bars} />שווי שוק מוערך</span><b>{ils(MARKET)}</b></div>
          <div className="st-float st-float--days st-in"><Icon d={IC.gauge} /><span>זמן מכירה ממוצע</span><b>28 ימים</b></div>
        </div>

        {/* Scene 4: deal calculator */}
        <div className="st-scene st-scene--calc" data-i="3" data-dir="left">
          <div className="st-copy st-copy--top">
            <span className="st-chip st-in"><b>שלב 4</b> מתוך 7</span>
            <h2 className="st-in">מחשבון עסקה</h2>
            <p className="st-in">הרווח נקבע כבר בקנייה. יודעים מראש כמה מקסימום לשלם.</p>
          </div>
          <div className="st-calc">
            <div className="st-in"><span>מחיר מכירה צפוי</span><b>{ils(SALE)}</b></div>
            <div className="st-in"><span>− עלויות הכנה</span><b>{ils(PREP)}</b></div>
            <div className="st-in"><span>− רווח רצוי</span><b>{ils(PROFIT)}</b></div>
            <div className="st-in st-calc__total"><span>מחיר רכישה מקסימלי</span><b>{ils(MAXBUY)}</b></div>
            <div className="st-in st-calc__note">המבוקש {ils(ASK)}, כלומר {ils(MAXBUY - ASK)} מתחת למקסימום. העסקה עומדת ביעד.</div>
          </div>
        </div>

        {/* Scene 5: purchase */}
        <div className="st-scene st-scene--text-r" data-i="4">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 5</b> מתוך 7</span>
            <h2 className="st-in">רכישה למלאי</h2>
            <p className="st-in">קונים בביטחון ומכניסים את הרכב למלאי שלכם, עם כל עלויות ההכנה, מוכן להשבחה ומכירה.</p>
            <ul className="st-list">
              <li className="st-in"><Icon d={IC.shield} />מספר רישוי נבדק מול משרד התחבורה</li>
              <li className="st-in"><Icon d={IC.doc} />מחיר קנייה ועלויות במקום אחד</li>
              <li className="st-in"><Icon d={IC.layers} />נכנס למלאי בלחיצה</li>
            </ul>
          </div>
          <div className="st-inv st-in">
            <div className="st-inv__head"><strong>המלאי שלי</strong></div>
            <div className="st-inv__row st-inv__row--on"><div><strong>Audi A7 55 TFSI</strong><span>2022 · 7,300 ק״מ</span></div><i><Icon d={IC.check} /></i></div>
            <div className="st-inv__row st-inv__row--ghost"><span /><span /></div>
            <div className="st-inv__row st-inv__row--ghost"><span /><span /></div>
          </div>
        </div>

        {/* Scene 6: preparation (labels follow points on the car) */}
        <div className="st-scene st-scene--text-l" data-i="5" data-dir="left">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 6</b> מתוך 7</span>
            <h2 className="st-in">הכנה והשבחה</h2>
            <p className="st-in">כל מה שהרכב צריך לפני מכירה: משימות, עלויות ותוכנית עבודה, כדי שיגיע במצב הטוב ביותר.</p>
          </div>
          <svg className="st-lines" aria-hidden><line data-line="0" /><line data-line="1" /><line data-line="2" /></svg>
          <span className="st-tag st-in" data-anchor="inspect" style={{ ["--tx" as string]: "76%", ["--ty" as string]: "34%" }}><Icon d={IC.search} />בדיקה מקיפה</span>
          <span className="st-tag st-in" data-anchor="service" style={{ ["--tx" as string]: "54%", ["--ty" as string]: "30%" }}><Icon d={IC.wrench} />טיפול ותחזוקה</span>
          <span className="st-tag st-in" data-anchor="cosmetic" style={{ ["--tx" as string]: "62%", ["--ty" as string]: "78%" }}><Icon d={IC.sparkle} />השבחה קוסמטית</span>
        </div>

        {/* Scene 7: publishing and leads */}
        <div className="st-scene st-scene--text-r" data-i="6" data-dir="left">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 7</b> מתוך 7</span>
            <h2 className="st-in">פרסום ולידים</h2>
            <p className="st-in">מפרסמים את הרכב באתר עם תג סוחר מאומת, וכל פנייה נכנסת ישר לניהול הלידים.</p>
          </div>
          <ul className="st-list st-list--left">
            <li className="st-in"><Icon d={IC.megaphone} />פרסום בלחיצה</li>
            <li className="st-in"><Icon d={IC.chat} />פניות נכנסות ללידים</li>
            <li className="st-in"><Icon d={IC.clock} />תזכורות מעקב ווואטסאפ</li>
          </ul>
          <div className="st-ads">
            <div className="st-ad st-ad--a st-in"><i /><span /><span /></div>
            <div className="st-ad st-ad--b st-in"><b>ליד חדש</b><span>אבי כ. · ״הרכב עדיין זמין?״</span></div>
          </div>
        </div>

        {/* Scene 8: sale and profit (overhead) */}
        <div className="st-scene st-scene--text-r" data-i="7">
          <div className="st-copy">
            <span className="st-chip st-in"><b>שלב 7</b> מתוך 7</span>
            <h2 className="st-in">מכירה והרווח</h2>
            <p className="st-in">מוכרים במחיר הנכון ורואים את הרווח האמיתי מול מה שתכננתם.</p>
            <ul className="st-list">
              <li className="st-in"><Icon d={IC.coins} />רווח בפועל מול מתוכנן</li>
              <li className="st-in"><Icon d={IC.megaphone} />המודעה יורדת אוטומטית</li>
              <li className="st-in"><Icon d={IC.layers} />היסטוריית מכירות</li>
            </ul>
          </div>
          <div className="st-vbrand st-in"><AudiRings /><span>Audi A7 55 TFSI</span><em>2022 · 7,300 ק״מ</em></div>
        </div>

        <ol className="st-steps" aria-label="שלבי המסלול">
          {STEPS.map((s, i) => <li key={s} className={i < step ? "done" : i === step ? "on" : ""}><i />{s}</li>)}
        </ol>
      </div>
    </section>
  );
}
