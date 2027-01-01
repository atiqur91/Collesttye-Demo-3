(function () {
const { ARTIST, RELEASES_COLLECTIONS, WORKS } = window.COLLESTTYE_DATA;

/**
 * Colle$ttye — Official Single-Page Artist Showcase
 * Uses Matter.js 0.19.0 + poly-decomp, GSAP + ScrollTrigger, and Lenis smooth scroll.
 */

const state = {
  route: 'home',
  menuOpen: false,
  slideout: '',
  slideIdx: 0,
  slideAnimating: false,
  slideTimer: null,
  lenis: null,
  nextLock: false,
  idleTimer: null,
};

const SLIDES = WORKS.filter((w) => w.homeSlide);
const qs = (s, r = document) => r.querySelector(s);
const qsa = (s, r = document) => [...r.querySelectorAll(s)];

let updateBottomWall = null;

function getDisclaimerOffset() {
  if (!document.body.classList.contains('is--home')) return 0;
  const el = qs('#site-disclaimer');
  return el ? Math.round(el.getBoundingClientRect().height) : 0;
}

function syncDisclaimerOffset() {
  const el = qs('#site-disclaimer');
  if (!el) return;
  const h = Math.round(el.getBoundingClientRect().height);
  if (h > 0) {
    document.documentElement.style.setProperty('--disclaimer-h', `${h}px`);
  }
  if (typeof updateBottomWall === 'function') updateBottomWall();
}

function escapeHtml(v = '') {
  return String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/* ==================== 1. CUSTOM VECTOR SVG GLYPH PATHS ==================== */
// Shared metrics — Cap height: 51.4 | Overshoot (C, O, S): 52.92 | Vertical stroke: 9.9 | Horizontal bar: 8.8 | Dot: 12.8
const EXACT_PATHS = {
  // Outer + inner loop (closed ring for clean evenodd fill, zero slit crack)
  O_PHYSICS:
    'M 23.2 7.3 C 31.1 7.5 36.8 14 36.8 22 S 31 36.8 22.9 36.8 S 8.8 30.1 8.8 22 S 15.3 7.5 23.2 7.3 V 0 C 10.1 0.2 0.5 9.9 0.5 22 S 9.6 44.1 22.8 44.1 S 45.1 34.2 45.1 22 S 36.2 0 23.1 0 V 7.3 z',
  O_RENDER:
    'M 23.15 0 C 10.1 0.2 0.5 9.9 0.5 22 S 9.6 44.1 22.8 44.1 S 45.1 34.2 45.1 22 S 36.2 0 23.15 0 Z M 23.15 7.3 C 31.1 7.5 36.8 14 36.8 22 S 31 36.8 22.9 36.8 S 8.8 30.1 8.8 22 S 15.3 7.5 23.15 7.3 Z',
  // O-matched C (same 52.92 overshoot, 9.96 side stroke, 8.76 top/bottom stroke, +-40 deg opening)
  C: 'M 47.26 43.47 A 26.76 26.46 0 1 1 47.26 9.45 L 39.63 15.08 A 16.80 17.70 0 1 0 39.63 37.84 Z',
  // L glyph
  L: 'M 0 0 H 9.9 V 42.6 H 31.6 V 51.4 H 0 Z',
  // E glyph (normalized to origin)
  E: 'M 0 0 H 30.9 V 8.8 H 9.9 V 19.5 H 25.7 V 28.3 H 9.9 V 42.6 H 31.6 V 51.4 H 0 Z',
  // S glyph (normalized to origin) + crisp full-through vertical dollar bar (nonzero union)
  S: 'M 6.48 38.45 C 9.42 41.69 13.9 44.11 18.61 44.11 C 23.02 44.11 26.11 41.39 26.11 37.64 C 26.11 31.02 16.55 30.22 9.64 26.17 C 5.6 23.82 2.36 20.29 2.36 14.48 C 2.36 5.29 10.81 0 19.34 0 C 24.56 0 29.41 1.25 34.26 4.85 L 29.11 12.2 C 27.05 10.29 23.6 8.82 20.21 8.82 C 16.46 8.82 12.27 10.44 12.27 14.41 C 12.27 22.72 36.02 20.14 36.02 37.49 C 36.02 46.61 27.86 52.93 18.6 52.93 C 11.69 52.93 5.29 50.06 0 45.21 L 6.47 38.45 Z',
  DOLLAR_BAR: 'M 15.6 -5.5 H 22.2 V 58.4 H 15.6 Z',
  // T glyph (cap 51.4, bar 8.8, stem 9.9)
  T: 'M 0 0 H 36 V 8.8 H 22.95 V 51.4 H 13.05 V 8.8 H 0 Z',
  // Y glyph (cap 51.4, stem 9.9)
  Y: 'M 0 0 H 10.7 L 20.2 22.2 L 29.7 0 H 40.4 L 25.15 31.2 V 51.4 H 15.25 V 31.2 Z',
  // Period dot (diameter 12.8, r 6.4)
  DOT: 'M 6.4 0 C 10.03 0 12.8 2.78 12.8 6.4 C 12.8 10.03 10.02 12.8 6.4 12.8 C 2.78 12.8 0 10.02 0 6.4 C 0 2.98 2.78 0 6.4 0 Z',
};

const GLYPH_DEFS = {
  C: { type: 'path', physicsD: EXACT_PATHS.C, extraScale: 1, sampleLen: 1, lineWidth: 2 },
  O: { type: 'o', physicsD: EXACT_PATHS.O_PHYSICS, extraScale: 1.2, sampleLen: 1, lineWidth: 2 },
  // Exact non-overlapping rectangle parts for L, E, T so poly-decomp can NEVER distort bars on mobile!
  L: {
    type: 'rects',
    extraScale: 1,
    lineWidth: 0.5,
    rects: [
      [0, 0, 9.9, 51.4],
      [9.9, 42.6, 21.7, 8.8],
    ],
  },
  E: {
    type: 'rects',
    extraScale: 1,
    lineWidth: 0.5,
    rects: [
      [0, 0, 9.9, 51.4],
      [9.9, 0, 21.0, 8.8],
      [9.9, 19.5, 15.8, 8.8],
      [9.9, 42.6, 21.7, 8.8],
    ],
  },
  $: { type: 'dollar', physicsD: EXACT_PATHS.S, extraScale: 1, sampleLen: 1, lineWidth: 0.5 },
  T: {
    type: 'rects',
    extraScale: 1,
    lineWidth: 0.5,
    rects: [
      [0, 0, 36.0, 8.8],
      [13.05, 8.8, 9.9, 42.6],
    ],
  },
  // Exact non-overlapping convex polygon parts for Y so diagonal arms & corners stay razor-sharp
  Y: {
    type: 'polys',
    extraScale: 1,
    lineWidth: 0.5,
    polys: [
      [{ x: 0, y: 0 }, { x: 10.7, y: 0 }, { x: 20.2, y: 22.2 }, { x: 15.25, y: 31.2 }],
      [{ x: 29.7, y: 0 }, { x: 40.4, y: 0 }, { x: 25.15, y: 31.2 }, { x: 20.2, y: 22.2 }],
      [{ x: 20.2, y: 22.2 }, { x: 25.15, y: 31.2 }, { x: 15.25, y: 31.2 }],
      [{ x: 15.25, y: 31.2 }, { x: 25.15, y: 31.2 }, { x: 25.15, y: 51.4 }, { x: 15.25, y: 51.4 }],
    ],
  },
  '.': { type: 'dot', extraScale: 1, lineWidth: 0.5 },
};

/** Sample SVG path string into {x, y} vertices at exact sampleLength without needing SVGPathSegList. */
function samplePathVertices(d, sampleLen = 1) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d);
  svg.appendChild(path);
  const len = path.getTotalLength();
  const count = Math.max(16, Math.ceil(len / sampleLen));
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const pt = path.getPointAtLength((i / count) * len);
    pts.push({ x: pt.x, y: pt.y });
  }
  return pts;
}

/** Measure exact raw SVG coordinate minX/minY of sampled vertices for subpixel Path2D alignment. */
function getMinXY(pts) {
  let minX = Infinity;
  let minY = Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
  }
  return { minX, minY };
}

/* ==================== 2. REAL MATTER.JS PHYSICS HERO ==================== */
let physicsCleanup = null;

function initMatterPhysics() {
  const canvas = qs('#matter-canvas');
  if (!canvas || !window.Matter || !window.decomp) return;
  if (physicsCleanup) {
    physicsCleanup();
    physicsCleanup = null;
  }

  const {
    Engine,
    Render,
    World,
    Bodies,
    Body,
    Vertices,
    Events,
    Mouse,
    MouseConstraint,
    Common,
  } = window.Matter;

  Common.setDecomp(window.decomp);

  const vw = () => window.innerWidth;
  const vh = () => window.innerHeight;
  const isDesktop = () => vw() > 768;

  const engine = Engine.create({
    positionIterations: 12,
    velocityIterations: 8,
  });

  const render = Render.create({
    canvas,
    engine,
    options: {
      width: vw(),
      height: vh(),
      wireframes: false,
      showInternalEdges: false,
      background: 'transparent',
      pixelRatio: window.devicePixelRatio || 1,
    },
  });

  // Responsive physics sizing for 11 COLLE$TTYE. glyphs (388.4 units):
  // Desktop (>768px): 0.25vw (1-row, ~97% width, silky float room)
  // Tablet Portrait & Mobile (<=768px or portrait <=1024px): 0.57vw (+30% bigger bold mobile presence,
  // clean balanced 3-row zero-overlap layout: C O L / L E $ T / T Y E .)
  // Tablet Landscape (769..1024px): 0.23vw (1-row, ~90% width)
  const initW = vw();
  const initH = vh();
  const desktopMode = initW > 768;
  const twoRowMode = initW <= 768 || (initW <= 1024 && initH >= initW);
  const baseScale = twoRowMode
    ? (0.57 / 100) * initW
    : ((initW <= 1024 ? 0.23 : 0.25) / 100) * initW;

  const GLYPH_UNITS = { C: 47.3, O: 53.5, L: 31.6, E: 31.6, $: 36.0, T: 36.0, Y: 40.4, '.': 12.8 };
  const layoutRow = (chars, yList) => {
    const padX = Math.max(10, initW * 0.04);
    const widths = chars.map((ch) => GLYPH_UNITS[ch] * baseScale);
    const sumW = widths.reduce((a, b) => a + b, 0);
    const availW = Math.max(sumW, initW - padX * 2);
    const gap = chars.length > 1 ? Math.max(4, (availW - sumW) / (chars.length - 1)) : 0;
    const totalW = sumW + gap * Math.max(0, chars.length - 1);
    let cursorX = (initW - totalW) / 2;
    return chars.map((ch, idx) => {
      const cx = cursorX + widths[idx] / 2;
      cursorX += widths[idx] + gap;
      return { char: ch, x: cx / initW, y: yList[idx] };
    });
  };

  const spawns = twoRowMode
    ? [
        ...layoutRow(['C', 'O', 'L'], [-0.2, -0.26, -0.22]),
        ...layoutRow(['L', 'E', '$', 'T'], [-0.56, -0.62, -0.58, -0.64]),
        ...layoutRow(['T', 'Y', 'E', '.'], [-0.94, -1.0, -0.96, -1.04]),
      ]
    : [
        { char: 'C', x: 0.066, y: -0.24 },
        { char: 'O', x: 0.204, y: -0.34 },
        { char: 'L', x: 0.324, y: -0.22 },
        { char: 'L', x: 0.412, y: -0.38 },
        { char: 'E', x: 0.5, y: -0.26 },
        { char: '$', x: 0.594, y: -0.44 },
        { char: 'T', x: 0.694, y: -0.24 },
        { char: 'T', x: 0.794, y: -0.36 },
        { char: 'Y', x: 0.896, y: -0.28 },
        { char: 'E', x: 0.935, y: -0.78 },
        { char: '.', x: 0.875, y: -1.04 },
      ];

  // Ensure canvas CSS dimensions match current viewport cleanly on every init/re-init
  canvas.style.width = `${initW}px`;
  canvas.style.height = `${initH}px`;

  const DENSITY = 0.0005;
  const RESTITUTION = 0.45;
  const WALL_THICK = 200;
  const hiddenRender = { visible: false };
  const letterBodies = [];

  spawns.forEach((sp) => {
    const def = GLYPH_DEFS[sp.char];
    const sFactor = baseScale * (def.extraScale || 1);
    const spawnX = Math.round(vw() * sp.x);
    const spawnY = Math.round(vh() * sp.y);
    // Native Matter.Render styling (creates the subtle polygon facet sheen)
    const partRender = {
      fillStyle: '#FFFFFF',
      strokeStyle: '#FFFFFF',
      lineWidth: def.lineWidth || 0.5,
    };

    let body = null;

    if (def.type === 'dot') {
      const r = 6.4 * sFactor;
      body = Bodies.circle(spawnX, spawnY, r, {
        density: DENSITY,
        restitution: RESTITUTION,
        render: partRender,
      });
    } else if (def.type === 'polys') {
      const parts = def.polys.map((poly) => {
        // Scale from origin (0, 0) — NOT Vertices.scale (which scales around each part's own centroid!)
        const scaled = poly.map((p) => ({ x: p.x * sFactor, y: p.y * sFactor }));
        const c = Vertices.centre(scaled);
        return Bodies.fromVertices(c.x, c.y, scaled, {
          density: DENSITY,
          restitution: RESTITUTION,
          render: partRender,
        }, true);
      }).filter(Boolean);
      body = Body.create({
        parts,
        density: DENSITY,
        restitution: RESTITUTION,
      });
      Body.setPosition(body, { x: spawnX, y: spawnY });
    } else if (def.type === 'rects') {
      const parts = def.rects.map(([rx, ry, rw, rh]) =>
        Bodies.rectangle((rx + rw / 2) * sFactor, (ry + rh / 2) * sFactor, rw * sFactor, rh * sFactor, {
          density: DENSITY,
          restitution: RESTITUTION,
          render: partRender,
        })
      );
      body = Body.create({
        parts,
        density: DENSITY,
        restitution: RESTITUTION,
      });
      Body.setPosition(body, { x: spawnX, y: spawnY });
    } else {
      const rawPts = samplePathVertices(def.physicsD, def.sampleLen || 1);
      const rawMin = getMinXY(rawPts);
      // Vertices.scale before Bodies.fromVertices(..., flagInternal = true)
      const scaledPts = Vertices.scale(rawPts.map((p) => ({ x: p.x, y: p.y })), sFactor, sFactor);
      body = Bodies.fromVertices(
        0,
        0,
        scaledPts,
        {
          density: DENSITY,
          restitution: RESTITUTION,
          render: partRender,
        },
        true
      );

      if (body) {
        if (def.type === 'o') {
          // Invisible inner circle so O remains rigid and blocks smaller glyphs
          const bw = body.bounds.max.x - body.bounds.min.x;
          const bh = body.bounds.max.y - body.bounds.min.y;
          const innerRatio = desktopMode ? 0.36 : 0.25;
          const innerCircle = Bodies.circle(body.position.x, body.position.y, Math.min(bw, bh) * innerRatio, {
            density: DENSITY,
            render: hiddenRender,
          });
          const baseParts = body.parts.length > 1 ? body.parts.slice(1) : [body];
          Body.setParts(body, [...baseParts, innerCircle], false);
        } else if (def.type === 'dollar') {
          // Non-overlapping top & bottom detached vertical stem ticks (ZERO overlap triangles in Matter.Render!)
          const svgOriginX = body.bounds.min.x - rawMin.minX * sFactor;
          const svgOriginY = body.bounds.min.y - rawMin.minY * sFactor;
          const stemW = 7.6 * sFactor;
          const stemCx = svgOriginX + 18.9 * sFactor;
          const topStem = Bodies.rectangle(stemCx, svgOriginY - 5.1 * sFactor, stemW, 9.2 * sFactor, {
            density: DENSITY,
            restitution: RESTITUTION,
            render: partRender,
          });
          const botStem = Bodies.rectangle(stemCx, svgOriginY + 58.0 * sFactor, stemW, 9.2 * sFactor, {
            density: DENSITY,
            restitution: RESTITUTION,
            render: partRender,
          });
          const baseParts = body.parts.length > 1 ? body.parts.slice(1) : [body];
          Body.setParts(body, [...baseParts, topStem, botStem], false);
        }

        Body.setPosition(body, { x: spawnX, y: spawnY });
      }
    }

    if (body) {
      letterBodies.push(body);
    }
  });

  // Invisible boundary walls (top starts 100vh higher until letters drop in; bottom rests on disclaimer footer)
  const wallOpts = { isStatic: true, restitution: RESTITUTION, render: hiddenRender };
  const topWall = Bodies.rectangle(vw() / 2, -vh() - WALL_THICK / 2, vw() * 3, WALL_THICK, wallOpts);
  const bottomWall = Bodies.rectangle(vw() / 2, vh() - getDisclaimerOffset() + WALL_THICK / 2, vw() * 3, WALL_THICK, wallOpts);
  const leftWall = Bodies.rectangle(-WALL_THICK / 2, vh() / 2, WALL_THICK, vh() * 3, wallOpts);
  const rightWall = Bodies.rectangle(vw() + WALL_THICK / 2, vh() / 2, WALL_THICK, vh() * 3, wallOpts);
  updateBottomWall = () => {
    Body.setPosition(bottomWall, {
      x: vw() / 2,
      y: vh() - getDisclaimerOffset() + WALL_THICK / 2,
    });
  };
  let topLocked = false;

  World.add(engine.world, [...letterBodies, topWall, bottomWall, leftWall, rightWall]);

  // MouseConstraint config
  const mouse = Mouse.create(canvas);
  mouse.pixelRatio = window.devicePixelRatio || 1;
  const mouseConstraint = MouseConstraint.create(engine, {
    mouse,
    constraint: { stiffness: 0.15, damping: 0.1, render: hiddenRender },
  });
  World.add(engine.world, mouseConstraint);
  render.mouse = mouse;

  const releaseMouse = () => {
    mouseConstraint.mouse.button = -1;
  };
  window.addEventListener('mouseup', releaseMouse);
  window.addEventListener('touchend', releaseMouse, { passive: true });

  // Fixed-timestep physics loop (M = 8.333ms, max delta clamp = 100ms)
  const FIXED_STEP = 1000 / 60 / 2;
  const MAX_DELTA = 100;
  let rafId = 0;
  let lastTime = performance.now();
  let accumulator = 0;
  let elapsed = 0;

  // Gravity magnitude, interval & cycle (F=1 Down -> 2 Up -> 3 Right -> 4 Left)
  // Mobile & portrait tablets (twoRowMode) use gentler 0.5x floaty gravity so letters never slam.
  const B = initW;
  const N = twoRowMode ? 3000 * (B / 540) : 3000 * (B / 1280);
  const H_GRAV = (twoRowMode ? 0.5 : 1) * (twoRowMode ? 540 / B : 1280 / B);
  let F = 1;
  engine.gravity.x = 0;
  engine.gravity.y = H_GRAV;

  // Staggered safety drop for any glyph still above viewport after N ms
  function releaseTopWall() {
    if (topLocked) return;
    const W = vw();
    const H = vh();
    const stuck = letterBodies.filter((b) => b.bounds.min.y < 0);
    stuck.forEach((b, i) => {
      const s = stuck.length > 1 ? i / (stuck.length - 1) : 0.5;
      Body.setPosition(b, {
        x: Math.round(0.15 * W) + s * Math.round(0.7 * W),
        y: Math.round((0.15 + (i % 2) * 0.25) * H),
      });
      Body.setVelocity(b, { x: 0, y: 0 });
    });
    Body.setPosition(topWall, { x: W / 2, y: -WALL_THICK / 2 });
    topLocked = true;
  }

  // Clamp mouse coordinates inside viewport and max body speed <= 40
  const onBeforeUpdate = () => {
    const W = vw();
    const H = vh();
    mouse.position.x = Math.min(Math.max(mouse.position.x, 0), W);
    mouse.position.y = Math.min(Math.max(mouse.position.y, 0), H);

    for (let i = 0; i < letterBodies.length; i += 1) {
      const b = letterBodies[i];
      if (b.speed > 40) {
        const ratio = 40 / b.speed;
        Body.setVelocity(b, { x: b.velocity.x * ratio, y: b.velocity.y * ratio });
      }
    }
  };

  // Bounce-clamp inside viewport & track elapsed <= N for safety drop
  const onAfterUpdate = () => {
    const W = vw();
    const H = vh();
    let allInside = true;

    for (let i = 0; i < letterBodies.length; i += 1) {
      const b = letterBodies[i];
      let dx = 0;
      let dy = 0;
      if (b.bounds.min.x < 0) dx = -b.bounds.min.x;
      else if (b.bounds.max.x > W) dx = W - b.bounds.max.x;
      if (b.bounds.min.y < 0) {
        if (topLocked) dy = -b.bounds.min.y;
        else allInside = false;
      } else if (b.bounds.max.y > H) {
        dy = H - b.bounds.max.y;
      }
      if (dx !== 0 || dy !== 0) {
        Body.translate(b, { x: dx, y: dy });
        Body.setVelocity(b, {
          x: dx !== 0 ? -b.velocity.x * RESTITUTION : b.velocity.x,
          y: dy !== 0 ? -b.velocity.y * RESTITUTION : b.velocity.y,
        });
      }
    }

    elapsed += FIXED_STEP;
    if (!topLocked && (allInside || elapsed > N)) {
      releaseTopWall();
    }
  };

  Events.on(engine, 'beforeUpdate', onBeforeUpdate);
  Events.on(engine, 'afterUpdate', onAfterUpdate);

  const gravTimer = setInterval(() => {
    if (state.route !== 'home' || state.menuOpen || state.slideout) return;
    switch (F) {
      case 1:
        engine.gravity.y = H_GRAV;
        engine.gravity.x = 0;
        break;
      case 2:
        engine.gravity.y = -H_GRAV;
        engine.gravity.x = 0;
        break;
      case 3:
        engine.gravity.y = 0;
        engine.gravity.x = H_GRAV;
        break;
      case 4:
        engine.gravity.y = 0;
        engine.gravity.x = -H_GRAV;
        break;
      default:
        break;
    }
    F = (F % 4) + 1;
  }, N);

  let resizeDebounce = null;
  const onResize = () => {
    clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(() => {
      const W = vw();
      const H = vh();
      const nowTwoRow = W <= 768 || (W <= 1024 && H >= W);
      if (nowTwoRow !== twoRowMode || Math.abs(W - initW) > 120) {
        initMatterPhysics();
        return;
      }
      const pr = window.devicePixelRatio || 1;
      render.options.width = W;
      render.options.height = H;
      render.bounds.max.x = W;
      render.bounds.max.y = H;
      render.canvas.width = W * pr;
      render.canvas.height = H * pr;
      render.canvas.style.width = `${W}px`;
      render.canvas.style.height = `${H}px`;
      if (typeof Render.setPixelRatio === 'function') {
        Render.setPixelRatio(render, pr);
      }
      mouse.pixelRatio = pr;
      Body.setPosition(topWall, { x: W / 2, y: Math.min(topWall.position.y, -WALL_THICK / 2) });
      Body.setPosition(bottomWall, { x: W / 2, y: H - getDisclaimerOffset() + WALL_THICK / 2 });
      Body.setPosition(rightWall, { x: W + WALL_THICK / 2, y: H / 2 });
      Body.setPosition(leftWall, { x: -WALL_THICK / 2, y: H / 2 });
    }, 150);
  };
  window.addEventListener('resize', onResize);

  // Start Render + fixed-timestep RAF loop
  Render.run(render);
  const stepLoop = (now) => {
    if (now !== undefined) {
      accumulator = Math.min(accumulator + (now - lastTime), MAX_DELTA);
      lastTime = now;
    }
    while (accumulator >= FIXED_STEP) {
      Engine.update(engine, FIXED_STEP);
      accumulator -= FIXED_STEP;
    }
    rafId = requestAnimationFrame(stepLoop);
  };
  rafId = requestAnimationFrame(stepLoop);

  physicsCleanup = () => {
    cancelAnimationFrame(rafId);
    clearTimeout(resizeDebounce);
    clearInterval(gravTimer);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('mouseup', releaseMouse);
    window.removeEventListener('touchend', releaseMouse);
    Events.off(engine, 'beforeUpdate', onBeforeUpdate);
    Events.off(engine, 'afterUpdate', onAfterUpdate);
    if (typeof Mouse.clearSourceEvents === 'function') {
      Mouse.clearSourceEvents(mouse);
    }
    Render.stop(render);
    World.clear(engine.world, false);
    Engine.clear(engine);
  };
}

/* ==================== 3. CUSTOM CURSOR (EXACT GSAP QUICKTO SMOOTHNESS) ==================== */
function clearCursorLabel() {
  const cursor = qs('.o-cursor');
  const text = qs('.o-cursor__text');
  if (cursor) cursor.classList.remove('is-scroll');
  if (text) text.textContent = '';
}

function initCursor() {
  const cursor = qs('.o-cursor');
  const text = qs('.o-cursor__text');
  if (!cursor || !window.matchMedia('(pointer: fine)').matches) return;
  document.body.classList.add('has-custom-cursor');

  if (window.gsap) {
    window.gsap.set(cursor, { xPercent: -100, yPercent: -100 });
  }

  window.addEventListener('mousedown', () => cursor.classList.add('is--pressed'));
  window.addEventListener('mouseup', () => cursor.classList.remove('is--pressed'));

  document.addEventListener('pointermove', (e) => {
    cursor.classList.add('is-visible');
    if (window.gsap) {
      window.gsap.to(cursor, {
        duration: 0.5,
        ease: 'power1.out',
        x: e.clientX,
        y: e.clientY,
        xPercent: -50,
        yPercent: -50,
        overwrite: 'auto',
      });
    } else {
      cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
    }
    const overCard = e.target.closest('.c-work--item_inner');
    const overNext = e.target.closest('.c-next-work');
    const overBackdrop = (state.menuOpen || state.slideout) && e.target.closest('.c-background');
    const overMp4 = e.target.closest('[data-single-mp4]');
    // 1vw dot + floating label ("View" / "Scroll" / "Close" / "Play" / "Pause")
    let label = '';
    if (overBackdrop) label = 'Close';
    else if (overCard) label = 'View';
    else if (overNext) label = 'Scroll';
    else if (overMp4) label = overMp4.paused ? 'Play' : 'Pause';

    const overLink = e.target.closest('a:not(.c-work--item a), button, input[type="range"]');
    cursor.classList.toggle('is-scroll', Boolean(label));
    cursor.classList.toggle('is-hover', Boolean(overLink) && !label);
    if (text) text.textContent = label;
  });

  window.addEventListener('mouseleave', () => {
    cursor.classList.remove('is-visible');
    clearCursorLabel();
  });
}

/* ==================== 3B. GENUINE LOTTIE-WEB HEADER LOGO (./assets/json/logo.json) ==================== */
let logoLottieAnim = null;

function initKineticLogo() {
  const container = qs('[data-lottie-logo]');
  if (!container || !window.lottie) return;
  if (logoLottieAnim) {
    logoLottieAnim.destroy();
    logoLottieAnim = null;
  }
  const lottieConfig = {
    container,
    renderer: 'svg',
    loop: true,
    autoplay: true,
    rendererSettings: {
      preserveAspectRatio: 'xMidYMid meet',
      progressiveLoad: false,
    },
  };
  if (window.COLLESTTYE_LOGO_DATA) {
    lottieConfig.animationData = JSON.parse(JSON.stringify(window.COLLESTTYE_LOGO_DATA));
  } else {
    lottieConfig.path = './assets/json/logo.json?v=2';
  }
  logoLottieAnim = window.lottie.loadAnimation(lottieConfig);
}

/* ==================== 4. GSAP HOME SLIDESHOW WITH INNER PARALLAX ==================== */
function stopSlideTimer() {
  clearInterval(state.slideTimer);
  state.slideTimer = null;
}

function startSlideTimer() {
  stopSlideTimer();
  state.slideTimer = setInterval(() => {
    if (state.route === 'home' && !state.menuOpen && !state.slideout) {
      goToSlide(state.slideIdx + 1, 1);
    }
  }, 6000);
}

function initSlideshow() {
  const container = qs('.c-index--background');
  const metaLink = qs('#home-slide-meta');
  const homeSec = qs('#view-home');
  if (!container) return;

  container.innerHTML = SLIDES.map(
    (item, idx) => `<div class="c-index--background_slide${idx === 0 ? ' is-visible is-current' : ''}">
      <div class="c-index--background_slide--inner">
        <img
          src="${escapeHtml(item.slidePoster || item.poster)}"
          alt="${escapeHtml(item.title)}"
          class="c-index--background_slide--inner_background"
          decoding="async"
          ${item.slidePosMobile ? `style="--pos-mobile: ${escapeHtml(item.slidePosMobile)};"` : ''}
          ${idx === 0 ? 'fetchpriority="high"' : ''}
        />
      </div>
    </div>`
  ).join('');

  // Pre-decode all 4K slides in GPU memory so first transition never stutters or flashes black
  qsa('.c-index--background_slide img', container).forEach((img, idx) => {
    if (idx > 0 && typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  });

  if (metaLink && homeSec) {
    metaLink.addEventListener('mouseenter', () => {
      homeSec.classList.add('is--slide-hover');
      stopSlideTimer();
    });
    metaLink.addEventListener('mouseleave', () => {
      homeSec.classList.remove('is--slide-hover');
      startSlideTimer();
    });
  }

  updateSlideCaption(0);
  startSlideTimer();

  // Wheel changes background slides on home view
  window.addEventListener(
    'wheel',
    (e) => {
      if (state.route !== 'home' || state.menuOpen || state.slideout || state.slideAnimating) return;
      if (e.target.closest?.('.c-disclaimer')) return;
      if (Math.abs(e.deltaY) < 18) return;
      goToSlide(state.slideIdx + (e.deltaY > 0 ? 1 : -1), e.deltaY > 0 ? 1 : -1);
    },
    { passive: true }
  );
}

function updateSlideCaption(idx) {
  const item = SLIDES[idx];
  if (!item) return;
  const link = qs('#home-slide-meta');
  const title = qs('#home-slide-title');
  const sub = qs('#home-slide-sub');
  if (link) link.setAttribute('href', `#work/${item.slug}`);
  if (title) title.textContent = item.title;
  if (sub) sub.textContent = item.subtitle;
}

function goToSlide(targetIdx, dir = 1) {
  const slides = qsa('.c-index--background_slide');
  if (!slides.length || state.slideAnimating) return;
  const nextIdx = (targetIdx + slides.length) % slides.length;
  if (nextIdx === state.slideIdx) return;

  const currEl = slides[state.slideIdx];
  const nextEl = slides[nextIdx];
  state.slideIdx = nextIdx;
  updateSlideCaption(nextIdx);

  if (!window.gsap) {
    currEl.classList.remove('is-visible', 'is-current');
    nextEl.classList.add('is-visible', 'is-current');
    return;
  }

  state.slideAnimating = true;
  startSlideTimer();
  const currInner = qs('.c-index--background_slide--inner', currEl);
  const nextInner = qs('.c-index--background_slide--inner', nextEl);

  window.gsap.killTweensOf([currEl, nextEl, currInner, nextInner].filter(Boolean));

  nextEl.classList.add('is-visible', 'is-current');
  currEl.classList.remove('is-current');

  window.gsap.set(nextEl, { yPercent: dir > 0 ? 100 : -100, zIndex: 2, force3D: true });
  window.gsap.set(currEl, { yPercent: 0, zIndex: 1, force3D: true });
  if (nextInner) window.gsap.set(nextInner, { yPercent: dir > 0 ? -30 : 30, force3D: true });
  if (currInner) window.gsap.set(currInner, { yPercent: 0, force3D: true });

  const tl = window.gsap.timeline({
    defaults: { duration: 1.5, ease: 'power4.inOut', force3D: true },
    onStart: () => {
      nextEl.classList.add('is-visible', 'is-current');
      currEl.classList.remove('is-current');
    },
    onComplete: () => {
      currEl.classList.remove('is-visible');
      window.gsap.set(currEl, { yPercent: 0, zIndex: 0, force3D: true });
      if (currInner) window.gsap.set(currInner, { yPercent: 0, force3D: true });
      window.gsap.set(nextEl, { yPercent: 0, zIndex: 1, force3D: true });
      if (nextInner) window.gsap.set(nextInner, { yPercent: 0, force3D: true });
      state.slideAnimating = false;
    },
  });

  tl.addLabel('start', 0)
    .to(currEl, { yPercent: -100 * dir }, 'start')
    .fromTo(nextEl, { yPercent: 100 * dir }, { yPercent: 0 }, 'start');

  if (currInner) {
    tl.to(currInner, { yPercent: 30 * dir }, 'start');
  }
  if (nextInner) {
    tl.fromTo(nextInner, { yPercent: -30 * dir }, { yPercent: 0 }, 'start');
  }
}

/* ==================== 5. INFINITE LOOPING DRAWERS (GSAP + WHEEL) ==================== */
function populateDrawers() {
  const menuList = qs('[data-menu-list]');
  if (menuList) {
    const items = [
      `<li class="c-primary-navigation--list_item"><button type="button" class="button--underline" data-open-slideout="releases">Discography</button></li>`,
      `<li class="c-primary-navigation--list_item"><button type="button" class="button--underline" data-open-slideout="contact">Contact</button></li>`,
      `<li class="c-primary-navigation--list_item"><a href="#home" class="button--underline">Home</a></li>`,
      `<li class="c-primary-navigation--list_item"><a href="#work" class="button--underline">Work</a></li>`,
    ].join('');
    menuList.innerHTML = items.repeat(6);
  }

  const relList = qs('[data-releases-list]');
  if (relList) {
    const items = RELEASES_COLLECTIONS.map(
      (c) => `<li class="c-primary-navigation--list_item"><a href="#releases/${escapeHtml(c.slug)}" class="button--underline">${escapeHtml(c.title)}</a></li>`
    ).join('');
    relList.innerHTML = items.repeat(5);
  }

  initWheelLoop('[data-wheel-loop="menu"] .c-primary-navigation--list');
  initWheelLoop('[data-wheel-loop="releases"] .c-primary-navigation--list');
}

function initWheelLoop(selector) {
  const list = qs(selector);
  const mask = list?.parentElement;
  if (!list || !mask) return;

  // NO auto-scroll — poised centered loop driven smoothly by wheel / touch drag
  let targetY = 0;
  let currentY = 0;
  let half = 0;
  let dragging = false;
  let dragStartY = 0;
  let dragBaseY = 0;

  const measureAndCenter = () => {
    half = list.scrollHeight / 2;
    if (half > 0) {
      const maskH = mask.clientHeight || window.innerHeight;
      targetY = -(half - maskH / 2);
      currentY = targetY;
      list.style.transform = `translate3d(0, ${currentY}px, 0)`;
    }
  };
  requestAnimationFrame(measureAndCenter);
  window.addEventListener('resize', measureAndCenter);

  mask.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      targetY -= e.deltaY * 0.55;
    },
    { passive: false }
  );

  mask.addEventListener('touchstart', (e) => {
    dragging = true;
    dragStartY = e.touches[0].clientY;
    dragBaseY = targetY;
  }, { passive: true });
  mask.addEventListener('touchmove', (e) => {
    if (!dragging) return;
    targetY = dragBaseY + (e.touches[0].clientY - dragStartY);
  }, { passive: true });
  mask.addEventListener('touchend', () => { dragging = false; }, { passive: true });

  const tick = () => {
    if (half > 0) {
      currentY += (targetY - currentY) * 0.14;
      while (currentY <= -half) {
        currentY += half;
        targetY += half;
      }
      while (currentY > 0) {
        currentY -= half;
        targetY -= half;
      }
      list.style.transform = `translate3d(0, ${currentY}px, 0)`;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function syncDrawers() {
  document.body.classList.toggle('menu--active', state.menuOpen);
  document.body.classList.toggle('slideout--active', Boolean(state.slideout));
  qsa('.c-slideout--inner').forEach((el) => {
    el.classList.toggle('is-open', el.dataset.slideout === state.slideout);
  });
  const btn = qs('[data-menu-toggle]');
  if (btn) {
    btn.textContent = state.menuOpen ? 'Close' : 'Menu';
    btn.setAttribute('aria-expanded', String(state.menuOpen));
  }
}

function closeDrawers() {
  state.menuOpen = false;
  state.slideout = '';
  syncDrawers();
  clearCursorLabel();
}

/* ==================== 6. WORK & RELEASES VIEWS + LENIS SMOOTH SCROLL ==================== */
function renderCard(item) {
  const hasMp4 = Boolean(item.previewMp4);
  const hasYt = !hasMp4 && Boolean(item.youtubeId);
  const videoTag = hasMp4
    ? `<video src="${escapeHtml(item.previewMp4)}" muted loop playsinline preload="metadata" data-autoplay="hover" aria-hidden="true"></video>`
    : '';
  const ytAttr = hasYt ? ` data-yt-preview="${escapeHtml(item.youtubeId)}"` : '';
  const staticCls = !hasMp4 && !hasYt ? ' is--static-hover' : '';
  return `<div class="c-work--item">
    <a href="#work/${escapeHtml(item.slug)}">
      <div class="c-work--item_inner${staticCls}"${ytAttr}>
        <img src="${escapeHtml(item.poster)}" alt="${escapeHtml(item.title)}" loading="lazy" />
        ${videoTag}
      </div>
    </a>
    <a href="#work/${escapeHtml(item.slug)}">
      <h2 class="c-work--item_title">${escapeHtml(item.title)}</h2>
      <p class="c-work--item_sub-title">${escapeHtml(item.subtitle)}</p>
    </a>
  </div>`;
}

function bindCardHover(root) {
  qsa('.c-work--item_inner', root).forEach((box) => {
    const v = qs('video[data-autoplay="hover"]', box);
    const ytId = box.getAttribute('data-yt-preview');

    // Direct MP4 hover preview (Bluntonomics, MR Sector 50, Judgement Day Delhi)
    if (v) {
      let hovering = false;
      const showPlaying = () => {
        if (hovering && !v.paused) box.classList.add('is--hover');
      };
      const attemptPlay = () => {
        if (!hovering) return;
        v.muted = true;
        v.play().then(showPlaying).catch(() => {});
      };
      v.addEventListener('playing', showPlaying);
      v.addEventListener('canplay', attemptPlay);
      box.addEventListener('mouseenter', () => {
        hovering = true;
        if (v.readyState >= 2) attemptPlay();
        else v.load();
      });
      box.addEventListener('mouseleave', () => {
        hovering = false;
        box.classList.remove('is--hover');
        v.pause();
        v.currentTime = 0;
      });
      return;
    }

    // YouTube muted autoplay hover preview (lazy mount on 160ms intent, clean unmount on leave)
    if (ytId) {
      let timer = null;
      let revealTimer = null;
      let iframe = null;
      box.addEventListener('mouseenter', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          iframe = document.createElement('iframe');
          iframe.setAttribute('aria-hidden', 'true');
          iframe.setAttribute('tabindex', '-1');
          iframe.allow = 'autoplay; encrypted-media';
          iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&mute=1&controls=0&loop=1&playlist=${encodeURIComponent(ytId)}&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3`;
          iframe.addEventListener('load', () => {
            revealTimer = setTimeout(() => {
              if (iframe) box.classList.add('is--hover');
            }, 450);
          });
          box.appendChild(iframe);
        }, 160);
      });
      box.addEventListener('mouseleave', () => {
        clearTimeout(timer);
        clearTimeout(revealTimer);
        box.classList.remove('is--hover');
        if (iframe) {
          iframe.remove();
          iframe = null;
        }
      });
    }
  });
}

function renderWorkView() {
  const grid = qs('#work-grid');
  if (!grid) return;
  grid.innerHTML = WORKS.map(renderCard).join('');
  bindCardHover(grid);
}

function renderCollectionView(slug) {
  const idx = RELEASES_COLLECTIONS.findIndex((c) => c.slug === slug);
  const curr = idx >= 0 ? RELEASES_COLLECTIONS[idx] : RELEASES_COLLECTIONS[0];
  const prev = RELEASES_COLLECTIONS[(RELEASES_COLLECTIONS.indexOf(curr) - 1 + RELEASES_COLLECTIONS.length) % RELEASES_COLLECTIONS.length];
  const next = RELEASES_COLLECTIONS[(RELEASES_COLLECTIONS.indexOf(curr) + 1) % RELEASES_COLLECTIONS.length];

  qs('#collection-title').textContent = curr.title;
  qs('#collection-meta').textContent = curr.meta;

  const items = WORKS.filter((w) => w.collection === curr.slug);
  const grid = qs('#collection-grid');
  grid.innerHTML = items.map(renderCard).join('');
  bindCardHover(grid);

  const nextSec = qs('#collection-next');
  nextSec.dataset.nextHash = `#releases/${next.slug}`;
  qs('.c-next-work--inner_background img', nextSec).src = next.heroImg;
  qs('.c-next-work--inner_display', nextSec).textContent = next.title;

  setEdgeNav({
    leftLabel: prev.title,
    leftAction: () => navigateWithSlide(`#releases/${prev.slug}`, 'right'),
    rightLabel: next.title,
    rightAction: () => navigateWithSlide(`#releases/${next.slug}`, 'left'),
  });
}

/* ==================== 7. 70VW SINGLE WORK CINEMA PLAYER ==================== */
function renderSingleWork(slug) {
  const idx = WORKS.findIndex((w) => w.slug === slug);
  const item = idx >= 0 ? WORKS[idx] : WORKS[0];
  const prev = WORKS[(WORKS.indexOf(item) - 1 + WORKS.length) % WORKS.length];
  const next = WORKS[(WORKS.indexOf(item) + 1) % WORKS.length];

  const wrap = qs('#single-wrapper');
  wrap.innerHTML = `<img src="${escapeHtml(item.poster)}" alt="${escapeHtml(item.title)}" />`;

  if (item.directMp4) {
    wrap.innerHTML += `
      <video src="${escapeHtml(item.directMp4)}" poster="${escapeHtml(item.poster)}" playsinline loop preload="metadata" data-single-mp4></video>
      <div class="o-video-wrapper--controls">
        <button type="button" class="button--underline" data-mp4-play>Play</button>
        <input type="range" class="o-video-range" min="0" max="100" value="0" aria-label="Seek timeline" />
        <button type="button" class="button--underline" data-mp4-mute>Mute</button>
      </div>`;
    wireMp4Controls(wrap);
  } else if (item.youtubeId) {
    wrap.innerHTML += `
      <div class="o-video-wrapper--controls">
        <button type="button" class="button--underline" data-yt-play="${escapeHtml(item.youtubeId)}" data-yt-title="${escapeHtml(item.title)}">Play</button>
        <span style="color:#8a8a8a;font-weight:400;">Official Visual</span>
        <a href="${escapeHtml(item.youtubeUrl)}" target="_blank" rel="noopener noreferrer" class="button--underline">YouTube ↗</a>
      </div>`;
    qs('[data-yt-play]', wrap)?.addEventListener('click', () => {
      wrap.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.youtubeId)}?autoplay=1&rel=0" title="${escapeHtml(item.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    });
  }

  qs('#single-title').textContent = item.title;

  const tracksBox = qs('#single-tracks');
  tracksBox.hidden = true;
  if (item.tracks?.length) {
    tracksBox.innerHTML = `<ul>${item.tracks
      .map(([no, t, dur]) => `<li><span>${no} &nbsp; ${escapeHtml(t)}</span><span>${escapeHtml(dur)}</span></li>`)
      .join('')}</ul>`;
  } else {
    tracksBox.innerHTML = '';
  }

  const links = [
    `<a href="${escapeHtml(item.spotifyUrl)}" target="_blank" rel="noopener noreferrer" class="button--underline">Spotify</a>`,
    `<a href="${escapeHtml(item.appleUrl)}" target="_blank" rel="noopener noreferrer" class="button--underline">Apple Music</a>`,
    `<a href="${escapeHtml(item.youtubeUrl)}" target="_blank" rel="noopener noreferrer" class="button--underline">YouTube</a>`,
  ];
  if (item.tracks?.length) {
    links.push(`<button type="button" class="button--underline" data-toggle-tracks>Tracklist (10)</button>`);
  }
  qs('#single-links').innerHTML = links.join('');
  qs('[data-toggle-tracks]')?.addEventListener('click', () => {
    tracksBox.hidden = !tracksBox.hidden;
  });

  setEdgeNav({
    leftLabel: prev.title,
    leftAction: () => navigateWithSlide(`#work/${prev.slug}`, 'right'),
    rightLabel: next.title,
    rightAction: () => navigateWithSlide(`#work/${next.slug}`, 'left'),
  });
}

function wireMp4Controls(wrap) {
  const v = qs('[data-single-mp4]', wrap);
  const playBtn = qs('[data-mp4-play]', wrap);
  const muteBtn = qs('[data-mp4-mute]', wrap);
  const range = qs('.o-video-range', wrap);
  if (!v || !playBtn || !muteBtn || !range) return;

  const resetHide = (playing) => {
    clearTimeout(state.idleTimer);
    document.body.classList.remove('video--playing_hide');
    if (playing) {
      state.idleTimer = setTimeout(() => {
        if (!v.paused) document.body.classList.add('video--playing_hide');
      }, 2200);
    }
  };

  wrap.addEventListener('mousemove', () => resetHide(!v.paused));

  playBtn.addEventListener('click', () => {
    if (v.paused) {
      v.play().catch(() => {});
      playBtn.textContent = 'Pause';
      resetHide(true);
    } else {
      v.pause();
      playBtn.textContent = 'Play';
      resetHide(false);
    }
  });

  muteBtn.addEventListener('click', () => {
    v.muted = !v.muted;
    muteBtn.textContent = v.muted ? 'Unmute' : 'Mute';
  });

  v.addEventListener('timeupdate', () => {
    if (v.duration) range.value = String((v.currentTime / v.duration) * 100);
  });

  range.addEventListener('input', () => {
    if (v.duration) v.currentTime = (Number(range.value) / 100) * v.duration;
  });
}

/* ==================== 8. SMOOTH LENIS SCROLL, SCROLLBAR, NEXT-WORK PARALLAX & ROUTER ==================== */
let nextWorkTriggers = [];
let scrollBarBound = false;

function killNextWorkTriggers() {
  nextWorkTriggers.forEach((t) => {
    try { t.kill(true); } catch { /* noop */ }
  });
  nextWorkTriggers = [];
  qsa('.c-next-work_paragraph').forEach((p) => p.classList.remove('is--visible'));
}

function setupNextWorkTrigger(containerSelector) {
  killNextWorkTriggers();
  if (!window.gsap || !window.ScrollTrigger) return;
  const section = qs(`${containerSelector} .c-next-work`);
  const inner = section && qs('.c-next-work--inner', section);
  const para = section && qs('.c-next-work_paragraph', section);
  if (!section || !inner) return;

  // Scrubbed parallax: yPercent -50 -> 0, autoAlpha 0.25 -> 1
  const tl = window.gsap.timeline({ paused: true });
  tl.fromTo(
    inner,
    { yPercent: -50, autoAlpha: 0.25 },
    { yPercent: 0, autoAlpha: 1, ease: 'none' }
  );

  nextWorkTriggers.push(
    window.ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: `+=${Math.max(1, section.offsetHeight - 1)}`,
      animation: tl,
      scrub: true,
    })
  );

  if (para) {
    nextWorkTriggers.push(
      window.ScrollTrigger.create({
        trigger: section,
        start: 'top bottom',
        end: 'bottom top',
        toggleClass: { className: 'is--visible', targets: para },
      })
    );
  }
}

function initScrollBar() {
  if (scrollBarBound) return;
  const bar = qs('.o-scroll-bar');
  const thumb = qs('.o-scroll-bar--thumb');
  if (!bar || !thumb) return;
  scrollBarBound = true;

  const reveal = () => {
    if (!window.gsap) {
      bar.style.opacity = '1';
      return;
    }
    const tl = window.gsap.timeline({ overwrite: true });
    tl.to(bar, { opacity: 1, duration: 0.2, ease: 'circ.out' });
    tl.to(bar, { opacity: 0, delay: 1, duration: 1, ease: 'circ.out' });
  };
  const showHold = () => {
    if (window.gsap) window.gsap.to(bar, { opacity: 1, duration: 0.2, overwrite: true, ease: 'circ.out' });
    else bar.style.opacity = '1';
  };
  const hideSoon = () => {
    if (window.gsap) window.gsap.to(bar, { opacity: 0, delay: 1, duration: 1, ease: 'circ.out' });
  };

  window.addEventListener('scroll', () => {
    if (state.route === 'work' || state.route === 'releases') reveal();
  }, { passive: true });
  bar.addEventListener('mouseenter', showHold);
  bar.addEventListener('mouseleave', hideSoon);

  // Drag-to-scroll thumb
  let dragging = false;
  let dragOffsetY = 0;
  thumb.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragOffsetY = e.clientY - thumb.getBoundingClientRect().top;
    thumb.setPointerCapture(e.pointerId);
    showHold();
  });
  thumb.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const barH = bar.clientHeight;
    const thumbH = thumb.offsetHeight;
    const maxTrack = Math.max(1, barH - thumbH);
    const y = Math.min(maxTrack, Math.max(0, e.clientY - dragOffsetY));
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, (y / maxTrack) * maxScroll);
  });
  thumb.addEventListener('pointerup', () => {
    dragging = false;
    hideSoon();
  });
}

function initLenis() {
  if (!window.Lenis || !window.gsap) return;
  if (window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }
  const lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
  state.lenis = lenis;

  if (window.ScrollTrigger) {
    lenis.on('scroll', window.ScrollTrigger.update);
  }
  lenis.on('scroll', updateScrollState);

  window.gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  window.gsap.ticker.lagSmoothing(0);
}

function updateScrollState() {
  const thumb = qs('.o-scroll-bar--thumb');
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  if (thumb) {
    const pct = Math.min(100, Math.max(6, (window.innerHeight / Math.max(1, document.documentElement.scrollHeight)) * 100));
    thumb.style.height = `${pct}%`;
    const barH = qs('.o-scroll-bar')?.clientHeight || window.innerHeight;
    const maxTrack = Math.max(0, barH - thumb.offsetHeight);
    thumb.style.transform = `translate3d(0, ${ratio * maxTrack}px, 0)`;
    thumb.style.top = '0';
  }

  if ((state.route === 'work' || state.route === 'releases') && !state.nextLock && maxScroll > 250) {
    if (window.scrollY >= maxScroll - 2) {
      const nextWrap = state.route === 'work' ? qs('#work-next') : qs('#collection-next');
      const target = nextWrap?.dataset.nextHash;
      if (target) {
        state.nextLock = true;
        navigate(target);
        setTimeout(() => {
          state.nextLock = false;
        }, 1200);
      }
    }
  }
}

function setEdgeNav({ leftLabel, leftAction, rightLabel, rightAction }) {
  const l = qs('[data-edge-left]');
  const r = qs('[data-edge-right]');
  if (l) {
    l.textContent = leftLabel;
    l.onclick = leftAction;
  }
  if (r) {
    r.textContent = rightLabel;
    r.onclick = rightAction;
  }
}

function showView(id) {
  qsa('.view-section').forEach((s) => {
    s.hidden = s.id !== id;
  });
}

let pendingSlideDir = null;
let slideTransitionActive = false;

function navigate(hash) {
  if (window.location.hash === hash) handleRoute();
  else window.location.hash = hash;
}

function navigateWithSlide(hash, dir) {
  if (slideTransitionActive) return;
  pendingSlideDir = dir; // 'left' = TransitionLeft (next/right edge), 'right' = TransitionRight (prev/left edge)
  navigate(hash);
}

/** Dual-panel horizontal slide transition (duration: 1s, ease: 'power4.out'). */
function runHorizontalSlide(sectionEl, dir, swapContentFn) {
  if (!sectionEl || !window.gsap) {
    swapContentFn();
    return;
  }
  slideTransitionActive = true;
  const scrollOffset = window.scrollY;
  const clone = sectionEl.cloneNode(true);
  clone.removeAttribute('id');
  clone.setAttribute('aria-hidden', 'true');
  clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  clone.querySelectorAll('iframe').forEach((f) => f.remove());
  clone.querySelectorAll('video').forEach((v) => v.pause());
  clone.querySelectorAll('.c-next-work_paragraph').forEach((p) => p.remove());

  Object.assign(clone.style, {
    position: 'fixed',
    top: `${-scrollOffset}px`,
    left: '0',
    width: '100vw',
    minHeight: '100vh',
    margin: '0',
    zIndex: '12',
    pointerEvents: 'none',
    background: '#000000',
  });
  document.body.appendChild(clone);

  swapContentFn();

  const outX = dir === 'left' ? -100 : 100;
  const inX = dir === 'left' ? 100 : -100;
  window.gsap.set(sectionEl, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '100vw',
    minHeight: '100vh',
    zIndex: '15',
    xPercent: inX,
    background: '#000000',
  });

  const tl = window.gsap.timeline({
    onComplete: () => {
      clone.remove();
      window.gsap.set(sectionEl, { clearProps: 'position,top,left,width,minHeight,zIndex,xPercent,transform,background' });
      slideTransitionActive = false;
      window.ScrollTrigger?.refresh();
      updateScrollState();
    },
  });
  tl.fromTo(clone, { xPercent: 0 }, { xPercent: outX, duration: 1, ease: 'power4.out' }, 0);
  tl.fromTo(sectionEl, { xPercent: inX }, { xPercent: 0, duration: 1, ease: 'power4.out' }, 0);
}

function updateSeoMeta(title, desc, h1Text) {
  document.title = title;
  const setMeta = (sel, val) => {
    const el = qs(sel);
    if (el && val) el.setAttribute('content', val);
  };
  setMeta('meta[name="description"]', desc);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', desc);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', desc);
  const h1 = qs('#page-h1');
  if (h1 && h1Text) h1.textContent = h1Text;
}

function handleRoute() {
  closeDrawers();
  clearCursorLabel();
  const dir = pendingSlideDir;
  pendingSlideDir = null;
  qsa('.c-work--item_inner iframe').forEach((f) => f.remove());
  qsa('.c-work--item_inner.is--hover').forEach((b) => b.classList.remove('is--hover'));
  document.body.classList.remove('video--playing_hide', 'is--home', 'is--scrollable', 'work-single');
  qsa('[data-single-mp4]').forEach((v) => v.pause());

  const raw = (window.location.hash || '#home').replace(/^#/, '');
  const [section, slug] = raw.split('/');

  if (section === 'work' && slug) {
    killNextWorkTriggers();
    const item = WORKS.find((w) => w.slug === slug) || WORKS[0];
    updateSeoMeta(
      `${item.title} | Colle$ttye`,
      `${item.title} — ${item.subtitle}. Official visual and streaming links from Noida rapper Colle$ttye.`,
      `${item.title} – ${item.subtitle}`
    );
    const wasSingle = state.route === 'work-single';
    state.route = 'work-single';
    document.body.classList.add('work-single');
    const el = qs('#view-single');
    if (wasSingle && dir) {
      runHorizontalSlide(el, dir, () => {
        showView('view-single');
        renderSingleWork(slug);
        window.scrollTo(0, 0);
      });
    } else {
      showView('view-single');
      renderSingleWork(slug);
      window.scrollTo(0, 0);
    }
    return;
  }

  if (section === 'work') {
    updateSeoMeta(
      'Work & Music Videos – Colle$ttye | Discography',
      'Explore all 20 official releases and music videos by Colle$ttye including Bluntonomics ft. Wiz Khalifa, MR Sector 50, Dhua Dhua, CGPA, Fitoor, and Carter.',
      'Colle$ttye – Work, Official Music Videos & Discography'
    );
    state.route = 'work';
    document.body.classList.add('is--scrollable');
    showView('view-work');
    setEdgeNav({
      leftLabel: 'Discography',
      leftAction: () => {
        state.slideout = 'releases';
        syncDrawers();
      },
      rightLabel: 'Contact',
      rightAction: () => {
        state.slideout = 'contact';
        syncDrawers();
      },
    });
    state.lenis?.scrollTo(0, { immediate: true });
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      setupNextWorkTrigger('#view-work');
      window.ScrollTrigger?.refresh();
      updateScrollState();
    });
    return;
  }

  if (section === 'releases' && slug) {
    const col = RELEASES_COLLECTIONS.find((c) => c.slug === slug) || RELEASES_COLLECTIONS[0];
    updateSeoMeta(
      `${col.title} – Colle$ttye | Discography`,
      `${col.title} (${col.meta}) by Noida hip-hop artist Colle$ttye. Stream and watch official visuals.`,
      `Colle$ttye – ${col.title} (${col.meta})`
    );
    const wasReleases = state.route === 'releases';
    state.route = 'releases';
    document.body.classList.add('is--scrollable');
    const el = qs('#view-releases');
    if (wasReleases && dir) {
      killNextWorkTriggers();
      runHorizontalSlide(el, dir, () => {
        showView('view-releases');
        renderCollectionView(slug);
        state.lenis?.scrollTo(0, { immediate: true });
        window.scrollTo(0, 0);
        requestAnimationFrame(() => {
          setupNextWorkTrigger('#view-releases');
        });
      });
    } else {
      showView('view-releases');
      renderCollectionView(slug);
      state.lenis?.scrollTo(0, { immediate: true });
      window.scrollTo(0, 0);
      requestAnimationFrame(() => {
        setupNextWorkTrigger('#view-releases');
        window.ScrollTrigger?.refresh();
        updateScrollState();
      });
    }
    return;
  }

  updateSeoMeta(
    'Colle$ttye – Noida Rapper | MR Sector 50 & Bluntonomics',
    'Colle$ttye is the Noida (UP16) rapper behind Bluntonomics featuring Wiz Khalifa via D36 / Sony Music India and the 2026 album MR Sector 50.',
    'Colle$ttye – Noida Rapper | MR Sector 50 & Bluntonomics ft. Wiz Khalifa'
  );
  killNextWorkTriggers();
  state.route = 'home';
  document.body.classList.add('is--home');
  showView('view-home');
  syncDisclaimerOffset();
  setEdgeNav({
    leftLabel: 'Discography',
    leftAction: () => {
      state.slideout = 'releases';
      syncDrawers();
    },
    rightLabel: 'Work',
    rightAction: () => navigate('#work'),
  });
}

/* ==================== 9. BOOTSTRAP ==================== */
document.addEventListener('DOMContentLoaded', () => {
  initSlideshow();
  populateDrawers();
  renderWorkView();
  initCursor();
  initKineticLogo();
  initScrollBar();
  initLenis();
  syncDisclaimerOffset();
  initMatterPhysics();
  handleRoute();

  qsa('.c-next-work').forEach((sec) => {
    sec.addEventListener('click', () => {
      const target = sec.dataset.nextHash;
      if (target) navigate(target);
    });
  });

  // Staggered entry reveal: drop the opacity guard immediately on ready so CSS delays
  // reveal main + falling letters (0.2s), header menu (0.6s), and edge nav/cursor (1.6s) over 2s.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.body.classList.remove('is--loading');
    });
  });

  window.addEventListener('hashchange', handleRoute);
  window.addEventListener('scroll', updateScrollState, { passive: true });

  qs('[data-menu-toggle]')?.addEventListener('click', () => {
    state.slideout = '';
    state.menuOpen = !state.menuOpen;
    syncDrawers();
  });

  qsa('[data-close-drawers]').forEach((b) => b.addEventListener('click', closeDrawers));
  qs('.c-background')?.addEventListener('click', closeDrawers);

  const creditsLink = qs('[data-credits-link]');
  if (creditsLink) {
    creditsLink.addEventListener('mouseenter', () => { creditsLink.textContent = 'Noida · D36 / Sony Music'; });
    creditsLink.addEventListener('mouseleave', () => { creditsLink.textContent = 'Credits'; });
  }

  const disclaimerEl = qs('#site-disclaimer');
  if (disclaimerEl && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(syncDisclaimerOffset).observe(disclaimerEl);
  }
  syncDisclaimerOffset();
  window.addEventListener('resize', syncDisclaimerOffset);
  window.addEventListener('hashchange', syncDisclaimerOffset);
  requestAnimationFrame(syncDisclaimerOffset);

  document.addEventListener('click', (e) => {
    const slideBtn = e.target.closest('[data-open-slideout]');
    if (slideBtn) {
      state.menuOpen = false;
      state.slideout = slideBtn.getAttribute('data-open-slideout') || '';
      syncDrawers();
      return;
    }
    const link = e.target.closest('.c-primary-navigation a, .c-slideout--inner a');
    if (link && link.getAttribute('href')?.startsWith('#')) {
      closeDrawers();
    }
  });

  qs('[data-mobile-prev]')?.addEventListener('click', () => goToSlide(state.slideIdx - 1, -1));
  qs('[data-mobile-next]')?.addEventListener('click', () => goToSlide(state.slideIdx + 1, 1));
  qs('[data-single-close]')?.addEventListener('click', () => navigate('#work'));

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.menuOpen || state.slideout) closeDrawers();
      else if (state.route === 'work-single') navigate('#work');
    }
  });
});
})();
