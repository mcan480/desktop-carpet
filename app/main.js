import * as THREE from './vendor/three.module.js';
import { Cloth } from './cloth.js';
import { makeRugCanvases, STYLES, loadRugFonts, setOwnPicture, rugAspect, rugShaped } from './rugTexture.js';

const api = window.halim || null; // provided by Electron preload; absent in a plain browser
// 'mirror': this window only draws the part of the rug that lies on its screen, from positions the rug's own window
// sends (see "the rug on more than one screen" in electron/main.cjs). It can be promoted to the rug's window.
let role = new URLSearchParams(location.search).get('role') === 'mirror' ? 'mirror' : 'rug';
const mirror = () => role === 'mirror';
if (!api) {
  document.body.classList.add('preview');
  document.body.style.background =
    'repeating-linear-gradient(0deg, rgba(0,0,0,.06) 0 2px, transparent 2px 46px),' +
    'repeating-linear-gradient(90deg, rgba(0,0,0,.05) 0 1px, transparent 1px 260px),' +
    'linear-gradient(#c8a073, #b98d5f)';
}

const SIZES = { kucuk: 380, orta: 520, buyuk: 700 };
const ASPECT = 1.58;
// How the rug feels under the cursor. follow: how fast the grabbed point chases the
// cursor (lower = more lag), pin: how hard it pulls per solver pass, lift: max height.
const WEIGHTS = {
  hafif:  { follow: 30, pin: 0.55, lift: 140, gravity: 2600, friction: 0.55, dragFriction: 0.93 },
  normal: { follow: 16, pin: 0.3,  lift: 105, gravity: 3600, friction: 0.38, dragFriction: 0.9 },
  agir:   { follow: 10, pin: 0.2,  lift: 80,  gravity: 4600, friction: 0.25, dragFriction: 0.85 },
};

let W = window.innerWidth, H = window.innerHeight;

// ---------- three.js scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true });
// ---------- render quality ----------
// The canvas covers the whole screen, so pixels are the main cost on the GPU. Cap the canvas at about 4 million
// pixels (a 1440p screen at 100%), and step quality down by itself on computers that can't keep up.
const PIXEL_BUDGET = 4.2e6;
let quality = 0;
try { quality = Math.min(3, Math.max(0, parseInt(localStorage.getItem('dc-quality') || '0', 10) || 0)); } catch {}
function pixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  const budget = Math.sqrt(PIXEL_BUDGET / Math.max(1, window.innerWidth * window.innerHeight));
  const pr = Math.min(dpr, 2, Math.max(0.75, budget));
  return pr * [1, 0.85, 0.72, 0.62][quality];
}
renderer.setPixelRatio(pixelRatio());
renderer.setSize(W, H);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const CAM_D = 2400;
const camera = new THREE.PerspectiveCamera(30, W / H, 10, 10000);

scene.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7560, 1.25));
const sun = new THREE.DirectionalLight(0xfff3e0, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(quality ? 1024 : 2048, quality ? 1024 : 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 1.2;
sun.shadow.radius = 6;
scene.add(sun, sun.target);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.38 }));
floor.receiveShadow = true;
scene.add(floor);

// The window's place on the desktop (sent by the main process), and for a mirror the rug window's size and place.
let myBounds = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }, view = null;
function layout() {
  W = window.innerWidth; H = window.innerHeight;
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(W, H);
  // The rug window's camera; a mirror uses the same one, shifted to look at its own screen (setViewOffset), so the
  // two halves of a rug across two screens meet, folds and all.
  const fw = mirror() && view ? view.W : W, fh = mirror() && view ? view.H : H;
  camera.aspect = fw / fh;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(fh / 2 / CAM_D));
  camera.position.set(0, 0, CAM_D);
  camera.lookAt(0, 0, 0);
  // the middle of this window, in the rug window's world (0,0 for the rug window itself)
  let cx = 0, cy = 0;
  if (mirror() && view) {
    const ox = myBounds.x - view.x, oy = myBounds.y - view.y;
    camera.setViewOffset(fw, fh, ox, oy, W, H);
    cx = ox + W / 2 - fw / 2; cy = fh / 2 - (oy + H / 2);
  } else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  floor.position.set(cx, cy, 0);
  floor.scale.set(W * 1.2, H * 1.2, 1);
  const half = Math.max(W, H) * 0.6;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: 6000 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(cx - 260, cy + 420, 2000);
  sun.target.position.set(cx, cy, 0);
  sun.target.updateMatrixWorld();
}
layout();

// ---------- rug ----------
let state = {
  style: 'tabriz',
  size: 'orta',
  weight: 'normal',
  hidden: false,
};
const W8 = () => WEIGHTS[state.weight] || WEIGHTS.normal;
let cloth, geom, front, back, pick, textures = [];
// A rug that isn't a rectangle: its outline as a small alpha map (w by h, one byte a pixel), what share of its box it
// covers, and which grid cells it reaches into. Null for a rectangle.
let shape = null;

// ---------- the Invisible rug ----------
// It shows the wallpaper pixel that is right behind each point of it, so whatever lies under it on the desktop
// (icons, files) seems to vanish. Folds bend the picture a little and the edges catch a faint glint, so you can
// still find it.
let wallInfo = null, wallImg = null, wallTex = null;
const wallCanvas = document.createElement('canvas');

function drawWallpaper() {
  const buf = new THREE.Vector2();
  renderer.getDrawingBufferSize(buf);
  wallCanvas.width = Math.max(1, buf.x); wallCanvas.height = Math.max(1, buf.y);
  const ctx = wallCanvas.getContext('2d');
  const k = buf.x / W; // canvas pixels per window (DIP) pixel
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = wallInfo?.color || '#000';
  ctx.fillRect(0, 0, wallCanvas.width, wallCanvas.height);
  if (wallInfo && wallImg) {
    const { bounds: b, workArea: a, mode, scale = 1 } = wallInfo;
    // Lay the picture out over the whole display the way the OS does, then look at it from the rug window,
    // which covers only the work area (no taskbar / menu bar / Dock).
    ctx.setTransform(k, 0, 0, k, (b.x - a.x) * k, (b.y - a.y) * k);
    const iw = wallImg.width, ih = wallImg.height, dw = b.width, dh = b.height;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, dw, dh); ctx.clip();
    if (mode === 'stretch') ctx.drawImage(wallImg, 0, 0, dw, dh);
    else if (mode === 'center' || mode === 'tile') {
      const w = iw / scale, h = ih / scale; // these modes show the picture at its own pixel size
      if (mode === 'center') ctx.drawImage(wallImg, (dw - w) / 2, (dh - h) / 2, w, h);
      else for (let y = 0; y < dh; y += h) for (let x = 0; x < dw; x += w) ctx.drawImage(wallImg, x, y, w, h);
    } else if (mode === 'span' && wallInfo.virtual) {
      // one picture filling the box round all the screens, centred on it; this screen shows its own part
      const v = wallInfo.virtual, f = Math.max(v.width / iw, v.height / ih);
      ctx.drawImage(wallImg, v.x - b.x + (v.width - iw * f) / 2, v.y - b.y + (v.height - ih * f) / 2, iw * f, ih * f);
    } else {
      const f = mode === 'fit' ? Math.min(dw / iw, dh / ih) : Math.max(dw / iw, dh / ih); // fill
      // Where the OS puts a cropped picture: centered by default, or what the main process measured on screen.
      const t = mode === 'fit' ? 0.5 : (wallInfo.anchor ?? 0.5);
      ctx.drawImage(wallImg, (dw - iw * f) * t, (dh - ih * f) * t, iw * f, ih * f);
    }
    ctx.restore();
  }
  // three.js keeps a texture's GPU storage at the size it was first made, so a canvas of another size (the window moved
  // to a screen of another shape) needs a new texture, or the old picture stays and is stretched over the new window.
  if (wallTex && (wallTex.userData.w !== wallCanvas.width || wallTex.userData.h !== wallCanvas.height)) { wallTex.dispose(); wallTex = null; }
  if (!wallTex) {
    wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.userData = { w: wallCanvas.width, h: wallCanvas.height };
    wallTex.colorSpace = THREE.NoColorSpace; // pass the wallpaper's pixels through untouched
    wallTex.generateMipmaps = false;
    wallTex.minFilter = wallTex.magFilter = THREE.LinearFilter;
  } else {
    wallTex.image = wallCanvas;
  }
  wallTex.needsUpdate = true;
  invisibleUniforms.uRes.value.set(wallCanvas.width, wallCanvas.height);
  invisibleUniforms.uWall.value = wallTex;
}

// Your rug: the picture the user chose in the panel. Weave it (if it's the rug in use) and send the panel small
// previews of both looks, woven and hooked.
async function setOwn(bytes) {
  let img = null;
  if (bytes) { try { img = await createImageBitmap(new Blob([bytes])); } catch (e) { console.error('own picture', e); } }
  setOwnPicture(img);
  if (cloth && STYLES[state.style]?.own) buildRug();
  if (!api || mirror()) return;
  if (!img) { api.ownThumbs(null); return; }
  setTimeout(() => {                             // after the rug is down: it shouldn't wait for the previews
    const thumbs = {};
    for (const k of ['kendi', 'kendih']) {
      const big = makeRugCanvases(k, ASPECT, 7, { frontOnly: true }).front;
      const c = document.createElement('canvas'); c.width = 360; c.height = 228;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, 360, 228);
      thumbs[k] = c.toDataURL('image/webp', 0.85);
    }
    api.ownThumbs(thumbs);
  }, 400);
}

async function setWallpaper(info) {
  wallInfo = info;
  wallImg = null;
  if (info?.bytes) {
    try { wallImg = await createImageBitmap(new Blob([info.bytes])); } catch (e) { console.error('wallpaper image', e); }
  }
  drawWallpaper();
  wake();
}

const invisibleUniforms = {
  uWall: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) },
  uAspect: { value: ASPECT },
};

function invisibleMaterial(side) {
  return new THREE.ShaderMaterial({
    uniforms: invisibleUniforms,
    side,
    vertexShader: `
      varying vec3 vN; varying vec2 vUv;
      void main() {
        vUv = uv;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uWall; uniform vec2 uRes; uniform float uAspect;
      varying vec3 vN; varying vec2 vUv;
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vN : -vN);
        float tilt = 1.0 - abs(n.z);                       // 0 where it lies flat, up to 1 on steep folds
        vec2 uv = gl_FragCoord.xy / uRes + n.xy * 0.018;   // a little refraction where it bends
        vec3 col = texture2D(uWall, uv).rgb;
        // faint glint along the four edges, a touch stronger on folds
        vec2 e = min(vUv, 1.0 - vUv) * vec2(uAspect, 1.0);
        float edge = 1.0 - smoothstep(0.0, 0.012, min(e.x, e.y));
        float rim = pow(tilt, 2.0);
        col = mix(col, vec3(0.86, 0.93, 1.0), clamp(edge * 0.28 + rim * 0.22, 0.0, 0.6));
        col *= 1.0 - tilt * 0.12;                           // folds read as slightly darker glass
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function makeMaterials(style) {
  shape = null;
  if (STYLES[style]?.invisible) {
    if (!wallTex) drawWallpaper();
    return { front: invisibleMaterial(THREE.FrontSide), back: invisibleMaterial(THREE.BackSide), invisible: true };
  }
  textures.forEach((t) => t.dispose());
  const aspect = rugAspect(style), shaped = rugShaped(style);
  const { front: fc, back: bc, bump } = makeRugCanvases(style, aspect);
  if (shaped) shape = readShape(fc);
  const ft = new THREE.CanvasTexture(fc);
  ft.colorSpace = THREE.SRGBColorSpace;
  ft.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const bt = new THREE.CanvasTexture(bc);
  bt.colorSpace = THREE.SRGBColorSpace;
  const bm = new THREE.CanvasTexture(bump);
  bm.wrapS = bm.wrapT = THREE.RepeatWrapping;
  bm.repeat.set(10, 10 / aspect);
  textures = [ft, bt, bm];
  // a shaped rug: the transparent outside of its picture isn't drawn (and casts no shadow); alpha to coverage keeps the
  // cut edge smooth
  const cutout = shaped ? { alphaTest: 0.5, alphaToCoverage: true } : {};
  return {
    front: new THREE.MeshStandardMaterial({ map: ft, bumpMap: bm, bumpScale: 0.6, roughness: 0.96, metalness: 0, side: THREE.FrontSide, ...cutout }),
    back: new THREE.MeshStandardMaterial({ map: bt, roughness: 1, metalness: 0, side: THREE.BackSide, ...cutout }),
  };
}

// The outline of a shaped rug, from its picture's transparency: a small alpha map and the share of the box it covers.
function readShape(canvas) {
  const w = 160, h = Math.max(24, Math.round(w * canvas.height / canvas.width));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h);
  let on = 0;
  for (let i = 0; i < w * h; i++) { a[i] = d[i * 4 + 3]; if (a[i] > 127) on++; }
  return { w, h, a, cover: on / (w * h) };
}
// Is the point (u, v) of the rug (0..1 across and down) inside its outline?
function inShape(u, v) {
  if (!shape) return true;
  const x = Math.min(shape.w - 1, Math.max(0, Math.floor(u * shape.w))), y = Math.min(shape.h - 1, Math.max(0, Math.floor(v * shape.h)));
  return shape.a[y * shape.w + x] > 127;
}
// The grid cells (nx-1 by ny-1) the outline reaches into.
function shapeCells(nx, ny) {
  const cw = nx - 1, ch = ny - 1, cells = new Uint8Array(cw * ch), S = 5;
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    let on = 0;
    for (let b = 0; b <= S && !on; b++) for (let a = 0; a <= S && !on; a++) if (inShape((i + a / S) / cw, (j + b / S) / ch)) on = 1;
    cells[j * cw + i] = on;
  }
  return cells;
}

// Points across the rug. Fewer points make the physics cheaper; 26 still folds smoothly at every size.
const GRID = 26;
// A rug of another shape gets about as many points (and so costs about the same) as the usual one: more across for a
// long runner, fewer for a round one. And its size is set so it covers about as much of the desktop.
function gridFor(aspect) { return aspect === ASPECT ? GRID : Math.max(14, Math.round(Math.sqrt(GRID * 17 * aspect))); }
function widthFor(aspect) {
  const base = SIZES[state.size] || SIZES.orta;
  if (aspect === ASPECT && !shape) return base;
  // about the area of the usual rug of this size, but never longer than a quarter more than it, nor taller than it is long
  let w = Math.sqrt(base * base / ASPECT * 0.95 * aspect / (shape ? shape.cover : 1));
  w = Math.min(w, base * 1.25, base * 0.95 * aspect);
  return Math.round(w);
}

// Where a rug saved with the old 40-point grid lay, and which way it pointed.
function savedPlace(p) {
  const n = p.length / 3, nx = 40, ny = n / nx;
  if (!Number.isInteger(ny) || ny < 2) return null;
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += p[i * 3]; y += p[i * 3 + 1]; }
  const a = ((ny / 2) | 0) * nx * 3, b = a + (nx - 1) * 3;
  const angle = Math.atan2(p[b + 1] - p[a + 1], p[b] - p[a]);
  return Number.isFinite(x + y + angle) ? { x: x / n, y: y / n, angle } : null;
}

function buildRug({ keepPose = true, saved = null } = {}) {
  let cx = W * 0.5, cy = H * 0.55, angle = 0;
  if (keepPose && cloth) { ({ x: cx, y: cy } = cloth.centroid()); angle = cloth.angle(); }
  // the picture first: a shaped rug's outline decides its size and which points are part of it
  const mats = makeMaterials(state.style);
  const aspect = rugAspect(state.style), width = widthFor(aspect), height = width / aspect, nx = gridFor(aspect);
  // A pose saved with another grid (before 1.16.7 the rug had 40 points across): lay the rug flat where it was.
  if (saved && saved.length % 3 === 0 && saved.length !== Cloth.count(width, height, nx) * 3) {
    const old = savedPlace(saved);
    if (old) ({ x: cx, y: cy, angle } = old);
    saved = null;
  }
  const cells = shape ? shapeCells(nx, Cloth.rows(width, height, nx)) : null;
  cloth = new Cloth({ width, height, cx, cy, angle, nx, cells });
  // the box of a shaped rug is laid out round (cx, cy); move it so the rug itself is
  if (shape) { const c0 = cloth.centroid(); cloth.translate(cx - c0.x, cy - c0.y); }
  cloth.setWeight(W8());
  if (saved) {
    cloth.pos.set(saved);
    cloth.prev.set(saved);
  }

  if (front) { scene.remove(front, back); geom.dispose(); front.material.dispose(); back.material.dispose(); }
  geom = new THREE.BufferGeometry();
  const ny = cloth.ny;
  const uv = new Float32Array(cloth.n * 2);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = j * nx + i;
    uv[p * 2] = i / (nx - 1);
    uv[p * 2 + 1] = 1 - j / (ny - 1);
  }
  const index = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (!cloth.cellOn(i, j)) continue;
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    // screen y is flipped into world y, so this winding faces the camera
    index.push(a, c, b, b, c, d);
  }
  geom.setIndex(index);
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cloth.n * 3), 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  front = new THREE.Mesh(geom, mats.front);
  back = new THREE.Mesh(geom, mats.back);
  // The Invisible rug casts no shadow and takes none, or it would give itself away.
  front.castShadow = back.castShadow = front.receiveShadow = back.receiveShadow = !mats.invisible;
  pick = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  pick.visible = false;
  scene.add(front, back);
  syncGeometry();
  wake();
}

function syncGeometry() {
  const arr = geom.attributes.position.array, p = cloth.pos;
  const hw = (mirror() && view ? view.W : W) / 2, hh = (mirror() && view ? view.H : H) / 2;
  for (let i = 0; i < cloth.n; i++) {
    const k = i * 3;
    arr[k] = p[k] - hw;
    arr[k + 1] = hh - p[k + 1];
    arr[k + 2] = p[k + 2];
  }
  geom.attributes.position.needsUpdate = true;
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
}

// ---------- picking ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function hitTest(mx, my) {
  if (state.hidden || !pick) return null;   // no rug yet: still starting up
  ndc.set((mx / W) * 2 - 1, -(my / H) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  // a shaped rug: the first hit inside its outline (the clear corners round a round rug let clicks through)
  for (const hit of raycaster.intersectObject(pick, false)) if (!shape || !hit.uv || inShape(hit.uv.x, 1 - hit.uv.y)) return hit;
  return null;
}

// Screen point → world point on the horizontal plane at height z (screen coords).
const tmpPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const tmpV = new THREE.Vector3();
function screenToPlane(mx, my, z) {
  ndc.set((mx / W) * 2 - 1, -(my / H) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  tmpPlane.constant = -z;
  if (!raycaster.ray.intersectPlane(tmpPlane, tmpV)) return { x: mx, y: my };
  return { x: tmpV.x + W / 2, y: H / 2 - tmpV.y };
}

// ---------- interaction ----------
let grab = null; // { i, z, offX, offY }
let over = false;
let mouse = { x: -1, y: -1 };

function setOver(v, force = false) {
  if (mirror()) return;
  if (v === over && !force) return;
  over = v;
  document.body.classList.toggle('over', v);
  api?.setIgnoreMouse(!v);
}

// Cursor position and left-button state polled by the main process. Windows sometimes stops
// sending mouse events to a click-through window (after a menu, an overlay or a focus change), so
// hover, dragging and letting go all keep working from this even when those events are missing.
let polledDown = false, pendingStart = 0, pollSeesButton = false, lastEvent = 0;
function onCursor(p) {
  const moved = p.x !== mouse.x || p.y !== mouse.y;
  mouse = { x: p.x, y: p.y };
  const down = p.down, wasDown = polledDown;
  if (down !== null && down !== undefined) polledDown = down;
  if (down) pollSeesButton = true; // only trust "button up" from a poll that has ever seen it down
  if (grab) {
    const now = performance.now();
    // Let go when the button is up. Ignore the first moments of a grab: the poll can lag behind
    // the pointerdown event that started it.
    if (down === false && pollSeesButton && now - grab.at > 150) { endGrab(); return; }
    // A grab that a pointerdown started gets pointer events for as long as the button is held (the window has the
    // pointer captured). If they stop while the cursor moves and the button doesn't read as down, the mouse-up went
    // somewhere else (seen on macOS with a trackpad, where the button state may never read as down): let go, or the
    // rug would stay stuck to the cursor.
    if (grab.byEvent && moved && down !== true && now - grab.at > 250 && now - lastEvent > 300) { endGrab(); return; }
    wake();
    return;
  }
  const hit = hitTest(p.x, p.y);
  setOver(!!hit);
  // Pressed over the rug but no pointerdown arrived: start the drag from the poll instead.
  if (down && !wasDown && hit && p.free !== false) {
    clearTimeout(pendingStart);
    const sx = p.x, sy = p.y;
    pendingStart = setTimeout(() => { if (!grab && polledDown) startGrab(sx, sy); }, 60);
  }
}

window.addEventListener('pointermove', (e) => {
  lastEvent = performance.now();
  mouse = { x: e.clientX, y: e.clientY };
  if (grab && e.buttons === 0) { endGrab(); return; } // missed a mouse-up
  if (grab) { wake(); return; }
  setOver(!!hitTest(e.clientX, e.clientY));
});

window.addEventListener('pointerdown', (e) => {
  lastEvent = performance.now();
  if (e.button !== 0) return;
  mouse = { x: e.clientX, y: e.clientY };
  // Pressing while the rug is still held means its mouse-up was missed: this click puts it down.
  if (grab && performance.now() - grab.at > 200) { endGrab(); return; }
  if (!startGrab(e.clientX, e.clientY)) return;
  grab.byEvent = true;
  try { e.target.setPointerCapture?.(e.pointerId); } catch {}
});

function startGrab(mx, my) {
  if (grab) return true;
  const hit = hitTest(mx, my);
  if (!hit) return false;
  clearTimeout(pendingStart);
  const f = hit.face;
  const cands = [f.a, f.b, f.c];
  let best = cands[0], bd = Infinity;
  const pa = geom.attributes.position.array;
  for (const c of cands) {
    const d = (pa[c * 3] - hit.point.x) ** 2 + (pa[c * 3 + 1] - hit.point.y) ** 2 + (pa[c * 3 + 2] - hit.point.z) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  const k = best * 3;
  grab = { i: best, z: cloth.pos[k + 2], startZ: cloth.pos[k + 2], t: 0, x: cloth.pos[k], y: cloth.pos[k + 1], speed: 0, at: performance.now() };
  document.body.classList.add('grabbing');
  api?.setIgnoreMouse(false);
  wake();
  return true;
}

// While the rug is carried (and when it's let go), tell the main process where its middle is, so the window can follow
// it onto another screen.
let placeSent = 0;
function reportPlace() {
  if (mirror()) return;
  placeSent = performance.now();
  const { x, y } = cloth.centroid();
  api?.rugAt?.(x, y, !!grab);
}

function endGrab() {
  if (!grab) return;
  grab = null;
  reportPlace();
  cloth.releasePin();
  checkTangle = true;
  document.body.classList.remove('grabbing');
  setOver(!!hitTest(mouse.x, mouse.y));
  wake();
}
window.addEventListener('pointerup', () => { lastEvent = performance.now(); endGrab(); });
window.addEventListener('pointercancel', endGrab);
window.addEventListener('blur', endGrab);

window.addEventListener('dblclick', (e) => {
  if (hitTest(e.clientX, e.clientY)) flatten();
});

window.addEventListener('wheel', (e) => {
  if (!hitTest(e.clientX, e.clientY)) return;
  e.preventDefault();
  if (e.ctrlKey) {
    const order = ['kucuk', 'orta', 'buyuk'];
    const i = order.indexOf(state.size) + (e.deltaY < 0 ? 1 : -1);
    if (i >= 0 && i < order.length) { state.size = order[i]; buildRug(); save(); }
  } else {
    cloth.rotate(Math.sign(e.deltaY) * 0.06);
    wake();
  }
}, { passive: false });

window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!mirror() && hitTest(e.clientX, e.clientY)) api?.showMenu();
});

// Every point is a number and every thread between neighbours is about its own length.
function poseIntact(c) {
  const p = c.pos;
  for (let k = 0; k < p.length; k++) if (!Number.isFinite(p[k])) return false;
  for (let j = 0; j < c.ny; j++) for (let i = 0; i < c.nx; i++) {
    const a = (j * c.nx + i) * 3;
    for (const [b, rest] of [[i < c.nx - 1 && c.hEdge(i, j) ? a + 3 : -1, c.dx], [j < c.ny - 1 && c.vEdge(i, j) ? a + c.nx * 3 : -1, c.dy]]) {
      if (b < 0) continue;
      const d = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
      if (d > rest * 2.5 || d < rest * 0.2) return false;
    }
  }
  return true;
}

function flatten() {
  const { x, y } = cloth.centroid();
  const a = cloth.angle();
  cloth.layFlat(x, y, a);
  // a little drop so it settles visibly
  for (let i = 0; i < cloth.n; i++) cloth.pos[i * 3 + 2] += 40;
  cloth.prev.set(cloth.pos);
  // layFlat puts a shaped rug's middle where its box's middle was: keep the rug itself where it lay
  const c2 = cloth.centroid(); cloth.translate(x - c2.x, y - c2.y);
  wake();
}

function center() {
  const { x, y } = cloth.centroid();
  cloth.translate(W / 2 - x, H * 0.55 - y);
  wake();
}

// ---------- simulation loop (sleeps when still) ----------
let awake = false, still = 0, last = 0, acc = 0, checkTangle = false, restlessSince = 0, calmSince = 0;
// Physics gets at most this much of a frame. On a computer that can't keep up the rug moves a little slower instead of
// keeping a full-screen window busy (which makes the whole desktop feel stuck).
const PHYSICS_BUDGET_MS = 6;
// A rug settled higher than this (in grid spacings) is a wad, not a fold, and gets laid back out flat. The crease of a
// rug folded in half stands about 4 high.
const HEAP = 10;
const DT = 1 / 120;
// While dragging: at this hand speed (px/s) the held point is carried LOW_MAX lower than its usual lift.
const LOW_SPEED = 1500, LOW_MAX = 0.6;
// Let go: after SETTLE_AFTER ms the rug's sideways motion dies away quickly (each step keeps SETTLE_KEEP of it; falling
// isn't slowed), so a fold that is still rolling over or a rug that is still turning comes to a stop. It counts as
// landed once nothing moves more than CALM px a step for CALM_MS, and REST_BY ms after the last touch at the latest.
const SETTLE_AFTER = 800, SETTLE_KEEP = 0.6, CALM = 0.5, CALM_MS = 300, REST_BY = 3000;

function wake() {
  if (mirror()) { drawMirror(); return; }
  still = 0;
  restlessSince = performance.now();
  if (!awake) { awake = true; last = restlessSince; requestAnimationFrame(frame); }
}

// Quality watch: while the rug is moving, keep an eye on the frame rate. If it stays under ~38 fps, step the
// quality down (smaller canvas, smaller shadow map, then no shadows); the level is remembered between runs.
let fpsFrames = 0, fpsTime = 0;
function applyQuality() {
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(W, H);
  const size = quality ? 1024 : 2048;
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  renderer.shadowMap.enabled = quality < 3;
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  if (wallTex) drawWallpaper();
  try { localStorage.setItem('dc-quality', String(quality)); } catch {}
}
function watchFps(interval) {
  if (interval > 250) { fpsFrames = 0; fpsTime = 0; return; } // a pause, not a slow frame
  fpsFrames++; fpsTime += interval;
  if (fpsFrames < 60) return;
  const avg = fpsTime / fpsFrames;
  fpsFrames = 0; fpsTime = 0;
  if (avg > 26 && quality < 3) { quality++; applyQuality(); }
}

function frame(now) {
  if (mirror()) { awake = false; return; }   // handed the rug over: no more physics here
  const interval = now - last;
  let elapsed = Math.min(0.05, interval / 1000);
  last = now;
  acc += elapsed;
  // Fast monitors (120/144 Hz) call us more often than the physics runs; draw only when something stepped.
  if (acc < DT) { requestAnimationFrame(frame); return; }
  if (grab || still < 10) watchFps(interval);
  let moved = 0, steps = 0;
  const t0 = performance.now(), settling = !grab && now - restlessSince > SETTLE_AFTER;
  while (acc >= DT) {
    // A slow frame shouldn't snowball into more and more catch-up steps: run at most 3 (and only while there's time
    // left in the budget), then drop the rest.
    if (++steps > 3 || (steps > 1 && performance.now() - t0 > PHYSICS_BUDGET_MS)) { acc = 0; break; }
    if (grab) {
      const w = W8();
      grab.t = Math.min(1, grab.t + DT * 4);
      const ease = 1 - Math.pow(1 - grab.t, 3);
      // A hand moving fast carries the rug lower: it drags the rug along instead of waving it about, which folded
      // parts of it over that were never touched.
      const low = Math.min(LOW_MAX, grab.speed / LOW_SPEED);
      grab.z = grab.startZ + (w.lift * (1 - low) - grab.startZ) * ease;
      const target = screenToPlane(mouse.x, mouse.y, grab.z);
      const f = 1 - Math.exp(-DT * w.follow);
      const ox = grab.x, oy = grab.y;
      grab.x += (target.x - grab.x) * f;
      grab.y += (target.y - grab.y) * f;
      grab.speed += (Math.hypot(grab.x - ox, grab.y - oy) / DT - grab.speed) * 0.08;
      cloth.setPin(grab.i, grab.x, grab.y, grab.z, w.pin);
    } else if (settling) cloth.settle(SETTLE_KEEP);
    moved = Math.max(moved, cloth.step(DT));
    acc -= DT;
  }
  syncGeometry();
  renderer.render(scene, camera);
  postFrame();

  if (grab) { restlessSince = now; if (now - placeSent > 100) reportPlace(); }
  if (!grab && moved < 0.02) still++; else still = 0;
  // Barely moving a while after the last touch, or still going 3 s after it: it has landed, let it rest where it is
  // (folds and all) instead of creeping and turning on.
  if (grab || moved >= CALM || now - restlessSince < SETTLE_AFTER) calmSince = now;
  const overdue = !grab && still <= 45 && (now - restlessSince > REST_BY || now - calmSince > CALM_MS);
  if (checkTangle && (still > 45 || overdue)) {
    // Let go and it settled as a heap (twisted round and round): lay it back out flat. A fold stays a fold.
    checkTangle = false;
    if (cloth.maxHeight() > cloth.spacing * HEAP) { flatten(); requestAnimationFrame(frame); return; }
  }
  if (overdue) { cloth.prev.set(cloth.pos); still = 46; }
  if (still > 45) {
    awake = false;
    save();
    reportPlace();   // at rest: on another screen, the window there takes the rug over
    return;
  }
  requestAnimationFrame(frame);
}

// ---------- persistence & commands ----------
let saveTimer = 0;
function save() {
  if (!api || mirror()) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    api.saveState({ ...state, pos: Array.from(cloth.pos, (v) => Math.round(v * 10) / 10), screen: [W, H] });
  }, 300);
}

function applyHidden() {
  front.visible = back.visible = !state.hidden;
  if (state.hidden) { endGrab(); setOver(false); }
  wake();
}

// Bring the rug back onto the screen if it ended up (mostly) outside it.
function ensureOnScreen() {
  const { x, y } = cloth.centroid();
  if (x < 40 || y < 40 || x > W - 40 || y > H - 40) center();
}

function command(cmd, arg) {
  if (mirror() && !['bounds', 'ports-reset', 'promote', 'redraw', 'layout', 'own'].includes(cmd)) return;
  switch (cmd) {
    case 'style': if (STYLES[arg]) { state.style = arg; buildRug(); } break;
    case 'size': if (SIZES[arg]) { state.size = arg; buildRug(); } break;
    case 'flatten': endGrab(); flatten(); break;
    case 'center': endGrab(); center(); break;
    case 'hide': state.hidden = true; applyHidden(); break;
    case 'show': state.hidden = false; applyHidden(); ensureOnScreen(); break;
    case 'weight': if (WEIGHTS[arg]) { state.weight = arg; cloth.setWeight(W8()); } break;
    case 'layout': layout(); syncGeometry(); if (wallTex) drawWallpaper(); wake(); break;
    case 'wallpaper': setWallpaper(arg); return;
    case 'own': setOwn(arg); return;
    case 'cursor': onCursor(arg); return;
    // The window moved to another screen while the rug was carried: keep the rug (and the hand) where they are.
    case 'shift':
      cloth.translate(arg.dx, arg.dy);
      if (grab) { grab.x += arg.dx; grab.y += arg.dy; }
      mouse = { x: mouse.x + arg.dx, y: mouse.y + arg.dy };
      wake(); return;
    case 'redraw': wake(); return;
    case 'bounds': myBounds = arg; layout(); if (cloth) syncGeometry(); wake(); return;
    case 'ports-reset': for (const p of ports) p.close(); ports = []; if (srcPort) { srcPort.close(); srcPort = null; } return;
    case 'demote': demote(); return;
    case 'resume': role = 'rug'; layout(); wake(); return;
    case 'promote': promote(arg); return;
    case 'reset-input': endGrab(); setOver(!!hitTest(mouse.x, mouse.y), true); return;
  }
  if (mirror()) return;
  save();
  api?.reportState({ style: state.style, size: state.size, weight: state.weight });
}

window.addEventListener('resize', () => command('layout'));
// Lettered rugs (postcard, diner, Route 66…) use the panel's display fonts; once they're loaded, redraw such a rug
// so its lettering switches from the fallback font.
loadRugFonts().then(() => { if (STYLES[state.style]?.fonts && cloth) buildRug(); });
if (!api) window.__dcCommand = command; // plain-browser preview: lets a test page drive the rug

// ---------- the rug on more than one screen ----------
// The rug's window sends every drawn frame (where each point of the rug is, and its own size and place on the desktop)
// to each mirror; a mirror draws it when any of it reaches its screen.
let ports = [], srcPort = null, drawPending = false, mirrorEmpty = true;
window.addEventListener('message', (e) => {
  if (e.source !== window || e.data !== 'dc-mirror-port' || !e.ports?.[0]) return;
  const port = e.ports[0];
  if (mirror()) { srcPort = port; port.onmessage = (m) => onMirrorFrame(m.data); port.start(); }
  else { ports.push(port); port.start(); postFrame(); }
});
function postFrame() {
  if (mirror() || !ports.length || !cloth) return;
  const msg = { style: state.style, size: state.size, hidden: state.hidden, pos: cloth.pos.slice(), W, H, x: myBounds.x, y: myBounds.y };
  for (const p of ports) { try { p.postMessage(msg); } catch {} }
}
function onMirrorFrame(f) {
  if (!mirror() || !f?.pos) return;
  const rebuild = !cloth || f.style !== state.style || f.size !== state.size;
  state.style = f.style; state.size = f.size; state.hidden = !!f.hidden;
  const v = { W: f.W, H: f.H, x: f.x, y: f.y };
  const moved = !view || view.W !== v.W || view.H !== v.H || view.x !== v.x || view.y !== v.y;
  view = v;
  if (moved) layout();
  if (rebuild) buildRug({ keepPose: false });
  if (cloth.pos.length !== f.pos.length) return;   // being rebuilt
  cloth.pos.set(f.pos);
  drawMirror();
}
// Draw what reaches this screen (with room for a lifted corner and the shadow); clear once when nothing does.
function drawMirror() {
  if (!mirror() || !cloth || !view || drawPending) return;
  drawPending = true;
  requestAnimationFrame(() => {
    drawPending = false;
    if (!cloth || !view) return;
    const ox = myBounds.x - view.x, oy = myBounds.y - view.y, p = cloth.pos, m = 160;
    let hit = false;
    for (let k = 0; k < p.length && !hit; k += 3) {
      const x = p[k] - ox, y = p[k + 1] - oy;
      if (x > -m && x < W + m && y > -m && y < H + m) hit = true;
    }
    const invisible = state.style === 'gorunmez';   // the Invisible rug needs this screen's wallpaper: not drawn here
    if ((!hit || invisible) && mirrorEmpty) return;
    if (front) front.visible = back.visible = hit && !invisible && !state.hidden;
    syncGeometry();
    renderer.render(scene, camera);
    mirrorEmpty = !hit || invisible;
  });
}
// The rug moves to the mirror on the screen where it came to rest: this window hands it over and becomes a mirror.
function demote() {
  endGrab(); setOver(false, true);
  document.body.classList.remove('over', 'grabbing');
  const s = { style: state.style, size: state.size, weight: state.weight, hidden: state.hidden, pos: Array.from(cloth.pos), prev: Array.from(cloth.prev), x: myBounds.x, y: myBounds.y };
  role = 'mirror'; awake = false; view = { W, H, x: myBounds.x, y: myBounds.y }; mirrorEmpty = false;
  api?.handover(s);
}
// This mirror takes the rug over: same rug, same pose, now in this window's coordinates.
function promote(s) {
  role = 'rug'; view = null; mirrorEmpty = true;
  for (const p of ports) p.close(); ports = [];
  if (srcPort) { srcPort.close(); srcPort = null; }
  layout();
  if (STYLES[s.style]) state.style = s.style;
  if (SIZES[s.size]) state.size = s.size;
  if (WEIGHTS[s.weight]) state.weight = s.weight;
  state.hidden = !!s.hidden;
  const dx = s.x - myBounds.x, dy = s.y - myBounds.y;
  const shift = (a) => Float32Array.from(a, (v, i) => v + (i % 3 === 0 ? dx : i % 3 === 1 ? dy : 0));
  if (cloth && cloth.pos.length === s.pos.length && front) {
    // already woven here (as a mirror): only the pose changes hands
    cloth.pos.set(shift(s.pos));
    cloth.prev.set(shift(s.prev));
    cloth.setWeight(W8());
    syncGeometry();
  } else {
    buildRug({ keepPose: false, saved: shift(s.pos) });
    if (cloth.prev.length === s.prev.length) cloth.prev.set(shift(s.prev));
  }
  applyHidden();
  save();
  api?.reportState({ style: state.style, size: state.size, weight: state.weight });
}

(async () => {
  if (mirror()) {
    // A mirror: the user's own picture (for that rug), then it waits for the rug's window
    try { const b = await api?.loadOwn?.(); if (b) await setOwn(b); } catch {}
    api?.onCommand(command);
    return;
  }
  let saved = null;
  if (api) {
    try { saved = await api.loadState(); } catch {}
    // the user's own picture, if they chose one, so that rug comes up woven from the start (before any command)
    try { const b = await api.loadOwn?.(); if (b) await setOwn(b); } catch {}
    api.onCommand(command);
  }
  if (saved) {
    if (STYLES[saved.style]) state.style = saved.style;
    if (SIZES[saved.size]) state.size = saved.size;
    if (WEIGHTS[saved.weight]) state.weight = saved.weight;
  }
  state.hidden = false; // opening the app always shows the rug
  const sameScreen = saved?.screen && saved.screen[0] === W && saved.screen[1] === H;
  buildRug({ keepPose: false, saved: sameScreen && saved.pos ? Float32Array.from(saved.pos) : null });
  // A saved pose that's torn apart (1.16.2 could leave a rug like that): start again flat in the middle.
  // One left crumpled up in a heap: lay it flat where it is.
  if (saved?.pos && !poseIntact(cloth)) buildRug({ keepPose: false });
  if (!saved?.pos || !poseIntact(cloth) || cloth.maxHeight() > cloth.spacing * HEAP) flatten();
  applyHidden();
  ensureOnScreen();
  api?.reportState({ style: state.style, size: state.size, weight: state.weight });
})();

// test hooks for automated preview
window.__halim = { command, get cloth() { return cloth; }, wake, get role() { return role; } };
