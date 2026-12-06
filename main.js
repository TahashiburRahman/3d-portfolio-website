import { UI } from './ui.js';
import { NAV_NODES, NAV_EDGES, DESTINATIONS, routeFromPosition } from './navigation.js';

// ── Portfolio configuration ───────────────────────────────────────────────────
const BUILDINGS = [
  { id: 'about', title: 'The Home Cottage', label: 'About me', x: -7, z: 5.5, y: 4.2, type: 'cottage' },
  { id: 'skills', title: 'The Developer Workshop', label: 'The workshop', x: -10, z: -2, y: 4.1, type: 'workshop' },
  { id: 'projects', title: 'The Project Gallery', label: 'Selected work', x: -2, z: -8, y: 5.0, type: 'gallery' },
  { id: 'experience', title: 'The Career Tower', label: 'The journey', x: 4, z: -8, y: 7.0, type: 'tower' },
  { id: 'education', title: 'The Knowledge Library', label: 'The library', x: 11, z: -6, y: 4.6, type: 'library' },
  { id: 'lab', title: 'The Innovation Lab', label: 'Little experiments', x: -10, z: -8, y: 4.8, type: 'lab' },
  { id: 'services', title: 'The Digital Marketplace', label: 'The marketplace', x: 11, z: 5, y: 3.7, type: 'market' },
  { id: 'contact', title: 'The Contact Post Office', label: 'Say hello', x: 1, z: 7, y: 4.0, type: 'post' },
];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 760px)');
const safeStore = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* Private browsing is supported. */ } },
};
let world, night = safeStore.get('village-night') === 'true', standard = reducedMotion.matches;
let audio, ui;

ui = new UI({
  onVisit: id => world ? world.visit(id) : ui.openPanel(id),
  onReset: () => world?.resetCamera(),
  onNight: value => { night = value; safeStore.set('village-night', String(value)); world?.setNight(value); audio?.setNight(value); },
  onSound: value => {
    audio ??= new AudioManager();
    audio.setEnabled(value).catch(() => {
      if (ui.sound) document.querySelector('#sound-toggle')?.click();
      ui.notice('Sound is unavailable in this browser.');
    });
  },
  onFullscreen: async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { ui.notice('Fullscreen is unavailable in this browser.'); }
  },
  onSkip: () => world?.arrive(),
  onMode: value => {
    standard = value; world?.setActive(!value);
    if (value && ui?.sound) document.querySelector('#sound-toggle')?.click();
  },
  onMap: () => world?.updateMap(),
});
ui.setNight(night);

// Keep preferences independent of the WebGL lifecycle. Some Chromium versions
// update MediaQueryList.matches without dispatching its initial change listener.
function syncMotionPreference() {
  if (ui.reducedMotion === reducedMotion.matches) return;
  ui.reducedMotion = reducedMotion.matches;
  if (reducedMotion.matches) {
    ui.setMode(true);
    ui.notice('Reduced motion is on. Your standard portfolio is ready.');
  }
}
reducedMotion.addEventListener('change', syncMotionPreference);
window.addEventListener('focus', syncMotionPreference);

// ── Audio manager: synthesized, local and silent until explicitly enabled ──────
class AudioManager {
  constructor() { this.context = null; this.enabled = false; this.night = night; this.eventTimer = null; }
  async setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) { this.clearAmbientTimer(); if (this.context) await this.context.suspend(); return; }
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error('Web Audio unavailable');
      this.context = new AudioContext();
      this.createSoundscape();
    }
    await this.context.resume();
    this.scheduleAmbience(450);
  }
  createSoundscape() {
    const ctx = this.context, master = this.master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) { brown = (brown + (Math.random() * 2 - 1) * 0.018) / 1.018; data[i] = brown * 3; }
    const source = ctx.createBufferSource(), lowCut = ctx.createBiquadFilter(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = buffer; source.loop = true;
    lowCut.type = 'highpass'; lowCut.frequency.value = 110;
    filter.type = 'lowpass'; filter.frequency.value = 620;
    gain.gain.value = 0.085;
    source.connect(lowCut).connect(filter).connect(gain).connect(master); source.start();
    [196, 293.66, 392].forEach((frequency, i) => {
      const oscillator = ctx.createOscillator(), volume = ctx.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = frequency; volume.gain.value = 0.007 / (i + 1);
      oscillator.connect(volume).connect(master); oscillator.start();
    });
  }
  setNight(value) {
    if (this.night === value) return;
    this.night = value;
    if (this.enabled) this.scheduleAmbience(350);
  }
  clearAmbientTimer() {
    if (this.eventTimer !== null) clearTimeout(this.eventTimer);
    this.eventTimer = null;
  }
  scheduleAmbience(delay) {
    this.clearAmbientTimer();
    if (!this.enabled || this.context?.state !== 'running') return;
    this.eventTimer = setTimeout(() => {
      this.eventTimer = null;
      if (!this.enabled || this.context?.state !== 'running') return;
      if (this.night) this.playCrickets();
      else this.playBirdsong();
      this.scheduleAmbience(this.night ? 1900 + Math.random() * 1700 : 3600 + Math.random() * 3200);
    }, delay);
  }
  playTone(startFrequency, endFrequency, duration, volume, delay = 0) {
    if (!this.enabled || this.context?.state !== 'running') return;
    const ctx = this.context, start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator(), envelope = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(startFrequency, start);
    if (startFrequency !== endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration * 0.7);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(volume, start + Math.min(0.012, duration / 4));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope).connect(this.master);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }
  playBirdsong() {
    [[1850, 2550, 0.13], [2250, 2950, 0.11], [2700, 2050, 0.17]].forEach(([from, to, duration], index) => {
      this.playTone(from, to, duration, 0.009, index * 0.16);
    });
  }
  playCrickets() {
    for (let chirp = 0; chirp < 3; chirp++) {
      const pitch = 4400 + Math.random() * 260;
      this.playTone(pitch, pitch * 0.96, 0.052, 0.012, chirp * 0.085);
    }
  }
  playArrival() {
    [[659.25, 0, 0.022], [830.61, 0.11, 0.017], [987.77, 0.22, 0.013]].forEach(([frequency, delay, volume]) => {
      this.playTone(frequency, frequency * 0.995, 0.72, volume, delay);
    });
  }
  async pause() {
    this.clearAmbientTimer();
    if (this.context) await this.context.suspend();
  }
  async resume() {
    if (!this.enabled || !this.context) return;
    await this.context.resume();
    this.scheduleAmbience(450);
  }
}

// ── Asset management / application initialization ─────────────────────────────
async function initialize() {
  try {
    // Dynamic imports keep the HTML interface usable if WebGL or a vendor file fails.
    const [THREE, { OrbitControls }] = await Promise.all([
      import('./vendor/three.module.min.js'), import('./vendor/OrbitControls.js'),
    ]);
    world = new Village(THREE, OrbitControls);
    await world.initialize();
    world.setNight(night, true);
    world.setActive(!standard && !ui.standard);
    ui.setReady();
    if (reducedMotion.matches && !location.hash) ui.notice('Reduced motion is on. Your standard portfolio is ready.');
  } catch (error) {
    console.warn('Village unavailable:', error.message);
    ui.setError('The 3D village could not start. Your complete portfolio is still available.');
  }
}

class Village {
  constructor(THREE, OrbitControls) {
    this.T = THREE; this.OrbitControls = OrbitControls;
    this.canvas = document.querySelector('#world');
    this.active = true; this.disposed = false; this.running = false;
    this.route = []; this.destination = null; this.elapsed = 0; this.nightMix = night ? 1 : 0; this.nightTarget = this.nightMix;
    this.buildings = []; this.labels = []; this.windowMaterials = []; this.lanternMaterials = [];
    this.animated = []; this.frame = 0; this.fpsSamples = [];
    this.resourceGeometries = new Set(); this.resourceMaterials = new Set(); this.resourceTextures = new Set();
    this.seed = 17;
  }
  random() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  mat(color, options = {}) {
    const material = new this.T.MeshStandardMaterial({ color, roughness: 0.86, ...options });
    this.resourceMaterials.add(material); return material;
  }
  geometry(g) { this.resourceGeometries.add(g); return g; }
  mesh(parent, geometry, material, x = 0, y = 0, z = 0, scale) {
    const item = new this.T.Mesh(geometry, material); item.position.set(x, y, z);
    if (scale) item.scale.set(...scale);
    item.castShadow = true; item.receiveShadow = true; parent.add(item); return item;
  }
  box(parent, material, x, y, z, w, h, d) { return this.mesh(parent, this.geo.box, material, x, y, z, [w, h, d]); }
  sphere(parent, material, x, y, z, r, scale = [1, 1, 1]) { return this.mesh(parent, this.geo.sphere, material, x, y, z, scale.map(v => v * r)); }
  cylinder(parent, material, x, y, z, radius, height, top = radius, segments = 10) {
    return this.mesh(parent, this.geometry(new this.T.CylinderGeometry(top, radius, height, segments)), material, x, y, z);
  }
  group(parent, x = 0, y = 0, z = 0) { const group = new this.T.Group(); group.position.set(x, y, z); parent.add(group); return group; }

  async initialize() {
    const T = this.T;
    this.manager = new T.LoadingManager();
    this.manager.onProgress = (_, loaded, total) => ui.setProgress(loaded, total);
    this.manager.itemStart('procedural-village');
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#e9ede3');
    this.scene.fog = new T.Fog('#e9ede3', 52, 115);
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: !compact.matches, alpha: false, powerPreference: 'high-performance' });
    const gl = this.renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info');
    this.softwareRenderer = !!debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
    this.frameInterval = this.softwareRenderer ? 1000 / 30 : 0;
    this.lastDraw = 0;
    this.renderer.setPixelRatio(this.softwareRenderer ? 1 : Math.min(devicePixelRatio, compact.matches ? 1.4 : 1.75));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false; this.renderer.shadowMap.needsUpdate = true;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.22;
    this.camera = new T.OrthographicCamera(-30, 30, 18, -18, 0.1, 150);
    this.camera.position.set(34, 32, 40);
    this.controls = new this.OrbitControls(this.camera, this.canvas);
    this.controls.target.set(0, 0, 0); this.controls.enableDamping = true; this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false; this.controls.minPolarAngle = Math.PI * 0.18; this.controls.maxPolarAngle = Math.PI * 0.39;
    this.controls.minAzimuthAngle = -Math.PI * 0.3; this.controls.maxAzimuthAngle = Math.PI * 0.68;
    this.controls.minZoom = 0.75; this.controls.maxZoom = 2.5; this.controls.rotateSpeed = 0.5; this.controls.zoomSpeed = 0.7;
    this.controls.touches.ONE = T.TOUCH.ROTATE; this.controls.touches.TWO = T.TOUCH.DOLLY_ROTATE;
    this.hemi = new T.HemisphereLight('#eaf3f5', '#8c8862', 2.4); this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight('#fff0d0', 3.3); this.sun.position.set(-14, 28, 14); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(compact.matches || this.softwareRenderer ? 1024 : 2048, compact.matches || this.softwareRenderer ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -25, right: 25, top: 22, bottom: -22, near: 1, far: 75 });
    this.sun.shadow.normalBias = 0.045; this.sun.shadow.bias = -0.0002; this.sun.shadow.radius = 3;
    this.scene.add(this.sun);
    this.fill = new T.DirectionalLight('#c1d9ef', 0.65); this.fill.position.set(12, 12, -15); this.scene.add(this.fill);
    this.geo = {
      box: this.geometry(new T.BoxGeometry(1, 1, 1)), sphere: this.geometry(new T.IcosahedronGeometry(1, 1)),
      leaf: this.geometry(new T.IcosahedronGeometry(1, 0)), cone: this.geometry(new T.ConeGeometry(1, 1, 7)),
    };
    this.makeMaterials();
    // The portrait is a real, locally hosted source asset, tracked by Three's manager.
    const portrait = await new T.TextureLoader(this.manager).loadAsync('./assets/images/tahashibur-rahman.jpeg').catch(() => null);
    if (portrait) {
      portrait.colorSpace = T.SRGBColorSpace; this.resourceTextures.add(portrait);
      this.portraitMaterial = this.mat('#ffffff', { map: portrait });
    }
    this.scenery = this.group(this.scene);
    this.makeTerrain(); this.makePaths(); this.makeRiver(); this.makeBridge();
    for (let i = 0; i < BUILDINGS.length; i++) this.makeBuilding(BUILDINGS[i], i);
    this.makeVillageSquare(); this.makeVegetation(); this.makeDecorations();
    this.makeCharacter(); this.makeParticles(); this.makeSky();
    this.bake(this.scenery);
    this.raycaster = new T.Raycaster(); this.pointer = new T.Vector2();
    this.clock = new T.Clock(); this.bindEvents(); this.resize(); this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.manager.itemEnd('procedural-village');
    this.startLoop();
  }

  makeMaterials() {
    this.m = {
      plaster: this.mat('#e5d7b7'), ivory: this.mat('#f4e7c9'), rose: this.mat('#d6a17e'),
      sage: this.mat('#82977c'), teal: this.mat('#537a72'), darkTeal: this.mat('#335d53'),
      roof: this.mat('#a45e43'), roofLight: this.mat('#bc7851'), roofDark: this.mat('#794936'),
      slate: this.mat('#4d6566'), slateLight: this.mat('#647b77'), wood: this.mat('#8c6844'), woodLight: this.mat('#c6a879'),
      woodDark: this.mat('#544c36'), ink: this.mat('#304839'), cream: this.mat('#ede1c5'),
      stone: this.mat('#b9b6a2'), stoneLight: this.mat('#d2cab5'), grass: this.mat('#8b9c73'),
      grassLight: this.mat('#a3ae83'), grassDark: this.mat('#758b63'), earth: this.mat('#b49b76'),
      earthDark: this.mat('#998464'), river: this.mat('#75acac', { metalness: 0.15, roughness: 0.28 }),
      leaf: this.mat('#617c4b'), leafLight: this.mat('#8c9c63'), leafDark: this.mat('#3f6447'),
      trunk: this.mat('#7c6446'), gold: this.mat('#d8ad63'), red: this.mat('#b65944'),
      navy: this.mat('#364c53'), white: this.mat('#f4edda'), glass: this.mat('#63837f', { roughness: 0.3, metalness: 0.18 }),
      flower: this.mat('#d9a2a0'), lavender: this.mat('#938baa'), yellow: this.mat('#e8c36d'),
    };
    this.window = this.mat('#acba9c', { emissive: '#ffc26d', emissiveIntensity: 0.1 });
    this.windowMaterials.push(this.window);
    this.lantern = this.mat('#f0cf87', { emissive: '#ffb750', emissiveIntensity: 0.35 });
    this.lanternMaterials.push(this.lantern);
  }

  // ── Environment generation: original geometry, no remote models ──────────────
  makeTerrain() {
    const T = this.T;
    const outline = new T.Shape();
    outline.moveTo(-15, -12); outline.bezierCurveTo(-7, -14, 8, -13, 14, -11);
    outline.bezierCurveTo(17, -8, 17, 7, 14, 11); outline.bezierCurveTo(10, 14, -8, 14, -14, 11);
    outline.bezierCurveTo(-17, 8, -18, -7, -15, -12);
    const geo = this.geometry(new T.ExtrudeGeometry(outline, { depth: 0.8, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.45, bevelThickness: 0.22, curveSegments: 14 }));
    geo.rotateX(-Math.PI / 2);
    this.mesh(this.scenery, geo, this.m.earth, 0, -1.13, 0);
    const top = this.geometry(new T.ShapeGeometry(outline, 14)); top.rotateX(-Math.PI / 2);
    this.mesh(this.scenery, top, this.m.grass, 0, 0.025, 0);
    const floor = this.mesh(this.scene, this.geometry(new T.PlaneGeometry(250, 250)), this.mat('#e5e9df'), 0, -1.43, 0);
    this.floorMaterial = floor.material;
    floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
    // A fine contour around the island makes the diorama feel intentionally made.
    for (let i = 0; i < 65; i++) {
      const angle = i / 65 * Math.PI * 2, x = Math.cos(angle) * 15.7, z = Math.sin(angle) * 12.1;
      if (x > 5.5 && x < 9) continue;
      const rock = this.sphere(this.scenery, i % 3 ? this.m.stone : this.m.stoneLight, x, 0.13, z, 0.25 + this.random() * 0.22, [1.3, 0.6, 0.8]);
      rock.rotation.y = this.random() * 6;
    }
  }

  makePaths() {
    const T = this.T;
    const pathMat = this.mat('#c5bea5'), cobbleMat = [this.m.stoneLight, this.mat('#c2bca7'), this.mat('#d2c9b2')];
    for (const [a, b] of NAV_EDGES) {
      if (a === 'bridgeWest' && b === 'bridgeEast') continue;
      const p = NAV_NODES[a], q = NAV_NODES[b], dx = q[0] - p[0], dz = q[1] - p[1], length = Math.hypot(dx, dz);
      const road = this.box(this.scenery, pathMat, (p[0] + q[0]) / 2, 0.035, (p[1] + q[1]) / 2, 1.14, 0.055, length + 0.35);
      road.rotation.y = Math.atan2(dx, dz);
      const count = Math.ceil(length / 0.47);
      for (let i = 0; i <= count; i++) for (let lane = -1; lane <= 1; lane++) {
        const t = i / count, jitter = (this.random() - 0.5) * 0.08;
        const x = p[0] + dx * t + dz / length * lane * 0.34, z = p[1] + dz * t - dx / length * lane * 0.34;
        if (x > 5.6 && x < 9 && z > 0.4 && z < 2.6) continue;
        const stone = this.box(this.scenery, cobbleMat[Math.floor(this.random() * 3)], x + jitter, 0.083, z + jitter, 0.29 + this.random() * 0.06, 0.045, 0.36 + this.random() * 0.04);
        stone.rotation.y = Math.atan2(dx, dz) + (this.random() - 0.5) * 0.18;
      }
    }
    const square = this.cylinder(this.scenery, this.m.stoneLight, -1, 0.055, 2, 2.25, 0.11, 2.25, 36);
    square.receiveShadow = true;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      const stone = this.box(this.scenery, this.m.stone, -1 + Math.sin(a) * 2.1, 0.14, 2 + Math.cos(a) * 2.1, 0.39, 0.06, 0.22); stone.rotation.y = a;
    }
  }

  riverX(z) { return 7.15 + Math.sin(z * 0.28) * 0.55; }
  makeRiver() {
    const T = this.T, positions = [], indices = [];
    for (let i = 0; i <= 64; i++) {
      const z = -12.8 + i / 64 * 26.1, x = this.riverX(z);
      positions.push(x - 1.06, 0.1, z, x + 1.06, 0.1, z);
      if (i < 64) { const j = i * 2; indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
    }
    const geo = this.geometry(new T.BufferGeometry()); geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geo.setIndex(indices); geo.computeVertexNormals();
    this.water = this.mesh(this.scene, geo, this.m.river); this.water.castShadow = false;
    for (let i = 0; i < 42; i++) {
      const z = -12.4 + i * 0.62;
      if (Math.abs(z - 1.5) < 1.5) continue;
      for (const side of [-1, 1]) {
        this.sphere(this.scenery, i % 3 ? this.m.stone : this.m.stoneLight, this.riverX(z) + side * (1.16 + this.random() * 0.1), 0.16, z, 0.22 + this.random() * 0.15, [1, 0.7, 1.2]);
        if (i % 4 === 0) this.reeds(this.scenery, this.riverX(z) + side * 1.38, z);
      }
    }
    const rippleMat = new T.MeshBasicMaterial({ color: '#d4e5cd', transparent: true, opacity: 0.5 }); this.resourceMaterials.add(rippleMat);
    this.ripples = this.group(this.scene);
    for (let i = 0; i < 28; i++) {
      const z = -12 + this.random() * 24, x = this.riverX(z) + (this.random() - 0.5) * 1.5;
      const ripple = this.box(this.ripples, rippleMat, x, 0.115, z, 0.1 + this.random() * 0.32, 0.007, 0.025); ripple.castShadow = false;
      ripple.userData.startZ = z;
    }
    // Little stepping stones, lily pads and a pair of ducks reward a closer look.
    for (let i = 0; i < 7; i++) {
      const z = -10 + i * 3.5;
      if (Math.abs(z - 1.5) < 2) continue;
      this.cylinder(this.scenery, this.m.leafDark, this.riverX(z) + 0.5, 0.12, z, 0.19, 0.025, 0.19, 9);
      this.sphere(this.scenery, this.m.flower, this.riverX(z) + 0.5, 0.18, z, 0.055);
    }
    this.ducks = this.group(this.scene, 7.1, 0.18, 6);
    for (const [x, z, size] of [[0, 0, 1], [0.3, 0.6, 0.7]]) {
      const duck = this.group(this.ducks, x, 0, z); duck.scale.setScalar(size);
      this.sphere(duck, this.m.cream, 0, 0.1, 0, 0.17, [1, 0.7, 1.4]);
      this.sphere(duck, this.m.leafDark, 0, 0.26, 0.17, 0.1);
      this.box(duck, this.m.gold, 0, 0.24, 0.28, 0.09, 0.035, 0.1);
    }
  }

  makeBridge() {
    const bridge = this.group(this.scenery, 7.2, 0, 1.5);
    for (let i = 0; i < 15; i++) {
      const x = -2.03 + i * 0.29, height = 0.17 + Math.sin(i / 14 * Math.PI) * 0.15;
      this.box(bridge, i % 3 ? this.m.woodLight : this.m.wood, x, height, 0, 0.275, 0.15, 1.65);
    }
    for (const z of [-0.83, 0.83]) {
      for (const x of [-2.02, -1.05, 0, 1.05, 2.02]) {
        this.box(bridge, this.m.wood, x, 0.62, z, 0.11, 1.13, 0.11);
        this.sphere(bridge, this.m.woodLight, x, 1.22, z, 0.09);
      }
      this.box(bridge, this.m.woodLight, 0, 1.12, z, 4.3, 0.12, 0.13);
      this.box(bridge, this.m.wood, 0, 0.68, z, 4.2, 0.09, 0.1);
    }
  }

  roof(parent, width, depth, base, rise, material = this.m.roof) {
    const T = this.T;
    const shape = new T.Shape(); shape.moveTo(-width / 2, 0); shape.lineTo(0, rise); shape.lineTo(width / 2, 0); shape.closePath();
    const geo = this.geometry(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }));
    this.mesh(parent, geo, material, 0, base, -depth / 2);
    // Individually articulated tile courses, ridge caps and projecting eaves.
    const slope = Math.atan2(rise, width / 2), sideLength = Math.hypot(width / 2, rise);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const f = (i + 0.5) / 6, x = side * width / 2 * f, y = base + rise * (1 - f) + 0.04;
        const lightTile = material === this.m.slate ? this.m.slateLight : material === this.m.darkTeal ? this.m.teal : this.m.roofLight;
        const strip = this.box(parent, i % 3 ? material : lightTile, x, y, 0, sideLength / 6 + 0.04, 0.07, depth + 0.08);
        strip.rotation.z = -side * slope;
      }
      const edge = this.box(parent, this.m.woodDark, side * width / 4, base + rise / 2 - 0.01, depth / 2 + 0.04, sideLength, 0.12, 0.13);
      edge.rotation.z = -side * slope;
    }
    for (let i = 0; i < Math.ceil(depth / 0.24); i++) this.cylinder(parent, material, 0, base + rise + 0.05, -depth / 2 + i * 0.24, 0.11, 0.24, 0.11, 6).rotation.x = Math.PI / 2;
  }

  windowFrame(parent, x, y, z, width = 0.62, height = 0.84, options = {}) {
    this.box(parent, this.m.woodDark, x, y, z, width + 0.15, height + 0.14, 0.13);
    this.box(parent, this.window, x, y, z + 0.085, width, height, 0.035);
    this.box(parent, this.m.cream, x, y, z + 0.12, 0.045, height, 0.045);
    this.box(parent, this.m.cream, x, y, z + 0.12, width, 0.045, 0.045);
    this.box(parent, this.m.woodLight, x, y - height / 2 - 0.05, z + 0.17, width + 0.22, 0.09, 0.23);
    if (options.shutters) for (const s of [-1, 1]) {
      this.box(parent, this.m.sage, x + s * (width / 2 + 0.19), y, z + 0.06, 0.24, height, 0.08);
      for (let i = 0; i < 4; i++) this.box(parent, this.m.darkTeal, x + s * (width / 2 + 0.19), y - 0.27 + i * 0.18, z + 0.11, 0.21, 0.025, 0.025);
    }
  }
  door(parent, x, z, height = 1.55, material = this.m.wood) {
    this.box(parent, this.m.woodDark, x, height / 2 + 0.17, z, 0.93, height + 0.14, 0.16);
    this.box(parent, material, x, height / 2 + 0.15, z + 0.09, 0.76, height, 0.09);
    for (const xx of [-0.23, 0, 0.23]) this.box(parent, this.m.woodLight, x + xx, height / 2 + 0.15, z + 0.145, 0.025, height - 0.12, 0.015);
    this.sphere(parent, this.m.gold, x + 0.23, 0.88, z + 0.22, 0.055);
    for (let i = 0; i < 2; i++) this.box(parent, this.m.stoneLight, x, 0.1 + i * 0.11, z + 0.62 - i * 0.19, 1.2, 0.12, 0.5);
  }
  sign(parent, text, x, y, z, width = 1.8, color = '#f2e5c6', bg = '#4c5f45') {
    const T = this.T, canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.strokeRect(9, 9, 494, 110);
    ctx.strokeStyle = 'rgba(20,35,27,.8)'; ctx.lineWidth = 2; ctx.strokeRect(17, 17, 478, 94);
    ctx.fillStyle = color; ctx.font = '700 36px Manrope, Inter, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = text.split(' / ');
    if (lines.length > 1) {
      ctx.fillText(lines[0], 256, 48, 464);
      ctx.fillText(lines.slice(1).join(' '), 256, 84, 464);
    } else {
      ctx.fillText(text, 256, 66, 464);
    }
    const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 4; this.resourceTextures.add(texture);
    const material = new T.MeshStandardMaterial({ map: texture, roughness: 0.9 }); this.resourceMaterials.add(material);
    this.box(parent, this.m.woodDark, x, y, z, width + 0.08, width / 4 + 0.07, 0.12);
    this.mesh(parent, this.geometry(new T.PlaneGeometry(width, width / 4)), material, x, y, z + 0.07);
  }
  flowerPot(parent, x, y, z, size = 0.25) {
    this.cylinder(parent, this.m.roof, x, y + size * 0.5, z, size * 0.65, size, size, 8);
    this.cylinder(parent, this.m.roofLight, x, y + size, z, size * 1.1, size * 0.18, size * 1.1, 8);
    this.sphere(parent, this.m.leaf, x, y + size * 1.4, z, size * 0.95, [1, 0.8, 1]);
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4; this.sphere(parent, i % 2 ? this.m.flower : this.m.yellow, x + Math.sin(a) * size * 0.6, y + size * 1.85, z + Math.cos(a) * size * 0.6, size * 0.3);
    }
  }

  makeBuilding(definition, index) {
    const g = this.group(this.scene, definition.x, 0.12, definition.z); g.userData.building = definition.id;
    const make = {
      cottage: () => this.makeCottage(g), workshop: () => this.makeWorkshop(g), gallery: () => this.makeGallery(g),
      tower: () => this.makeTower(g), library: () => this.makeLibrary(g), lab: () => this.makeLab(g),
      market: () => this.makeMarket(g), post: () => this.makePost(g),
    };
    make[definition.type](); this.bake(g);
    const ring = this.mesh(this.scene, this.geometry(new this.T.RingGeometry(2.4, 2.48, 48)), new this.T.MeshBasicMaterial({ color: '#f1d18a', transparent: true, opacity: 0, depthWrite: false }), definition.x, 0.14, definition.z);
    this.resourceMaterials.add(ring.material); ring.rotation.x = -Math.PI / 2; ring.castShadow = false;
    this.buildings.push({ ...definition, group: g, ring });
    const button = document.createElement('button'); button.type = 'button'; button.className = 'world-label';
    button.dataset.destination = definition.id; button.setAttribute('aria-label', `Visit ${definition.title}`);
    const number = document.createElement('span'); number.className = 'label-number'; number.textContent = String(index + 1).padStart(2, '0');
    const name = document.createElement('span'); name.textContent = definition.label; button.append(number, name);
    button.addEventListener('click', () => this.visit(definition.id));
    button.addEventListener('pointerenter', () => this.highlight(definition.id));
    button.addEventListener('pointerleave', () => this.highlight(null));
    document.querySelector('#world-labels')?.append(button);
    this.labels.push({ element: button, point: new this.T.Vector3(definition.x, definition.y, definition.z) });
  }

  makeCottage(g) {
    this.box(g, this.m.stone, 0, 0.12, 0, 4.1, 0.24, 3.25);
    this.box(g, this.m.ivory, 0, 1.24, 0, 3.5, 2.1, 2.7);
    for (const x of [-1.71, 1.71]) this.box(g, this.m.wood, x, 1.3, 1.37, 0.13, 2.25, 0.15);
    this.box(g, this.m.wood, 0, 0.48, 1.38, 3.5, 0.11, 0.12);
    this.roof(g, 4.1, 3.3, 2.4, 1.2);
    this.door(g, 0, 1.4, 1.53, this.m.darkTeal);
    this.windowFrame(g, -1.13, 1.4, 1.4, 0.58, 0.78, { shutters: true });
    this.windowFrame(g, 1.13, 1.4, 1.4, 0.58, 0.78, { shutters: true });
    if (this.portraitMaterial) {
      const portrait = this.mesh(g, this.geometry(new this.T.PlaneGeometry(0.6, 0.78)), this.portraitMaterial, 1.76, 1.45, 0.15);
      portrait.rotation.y = Math.PI / 2;
    }
    this.sign(g, 'HOME, SWEET / HOME', 0, 2.25, 1.73, 1.7);
    this.box(g, this.m.stone, -1.15, 3, -0.5, 0.5, 1.75, 0.54);
    this.box(g, this.m.stoneLight, -1.15, 3.9, -0.5, 0.65, 0.14, 0.67);
    for (const x of [-1.05, 1.05]) this.flowerPot(g, x, 0.1, 1.75, 0.24);
    for (const side of [-1, 1]) this.fence(g, side * 2, 1.8, 1.25, Math.PI / 2);
    this.smokeOrigin = new this.T.Vector3(-8.15, 4.2, 5);
  }
  makeWorkshop(g) {
    this.box(g, this.m.woodDark, 0, 0.14, 0, 3.8, 0.27, 3.2);
    this.box(g, this.m.sage, 0, 1.3, 0, 3.4, 2.3, 2.8);
    for (let y = 0.4; y < 2.4; y += 0.23) this.box(g, this.m.darkTeal, 0, y, 1.42, 3.4, 0.024, 0.024);
    this.roof(g, 4, 3.45, 2.52, 1.1, this.m.slate);
    this.door(g, -0.92, 1.46, 1.65, this.m.wood);
    this.windowFrame(g, 0.75, 1.45, 1.47, 1.2, 1.1);
    this.sign(g, '</> THE WORKSHOP', 0, 2.55, 1.83, 2.4);
    const panel = this.box(g, this.m.navy, 0.8, 3.18, 0.5, 1.35, 0.08, 1.05); panel.rotation.z = -0.5;
    for (let i = 0; i < 4; i++) this.box(g, this.m.glass, 0.15 + i * 0.3, 3.18 + (0.8 - (0.15 + i * 0.3)) * 0.48, 0.5, 0.025, 0.1, 1.02).rotation.z = -0.5;
    // A genuine miniature outdoor coding desk, screen and server cabinet.
    this.box(g, this.m.wood, 1.2, 0.8, 2, 1.4, 0.12, 0.65);
    for (const x of [0.64, 1.76]) this.box(g, this.m.woodDark, x, 0.43, 2, 0.09, 0.8, 0.5);
    this.box(g, this.m.ink, 1.2, 1.2, 1.9, 0.66, 0.48, 0.08);
    this.box(g, this.m.glass, 1.2, 1.2, 1.96, 0.56, 0.37, 0.02);
    for (let i = 0; i < 4; i++) this.box(g, i % 2 ? this.m.gold : this.m.cream, 1.12, 1.31 - i * 0.07, 1.98, 0.22 + i % 2 * 0.1, 0.02, 0.01);
    this.box(g, this.m.ink, 1.2, 0.91, 1.9, 0.06, 0.14, 0.08);
    this.box(g, this.m.cream, 1.15, 0.89, 2.12, 0.5, 0.035, 0.17);
    this.box(g, this.m.navy, -1.94, 0.65, 0.4, 0.5, 1.15, 0.8);
    for (let i = 0; i < 4; i++) { this.box(g, this.m.ink, -1.94, 0.3 + i * 0.22, 0.82, 0.4, 0.15, 0.03); this.sphere(g, this.lantern, -1.8, 0.3 + i * 0.22, 0.86, 0.025); }
    this.makeCat(g, -1.6, 0.13, 2.1);
  }
  makeGallery(g) {
    this.box(g, this.m.stone, 0, 0.15, 0, 4.6, 0.3, 3.4);
    this.box(g, this.m.rose, 0, 1.8, 0, 4.1, 3.25, 2.9);
    this.box(g, this.m.cream, 0, 0.5, 1.48, 4.2, 0.18, 0.14);
    this.box(g, this.m.cream, 0, 2.3, 1.48, 4.2, 0.13, 0.13);
    this.roof(g, 4.65, 3.6, 3.5, 1.1, this.m.slate);
    this.door(g, 0, 1.54, 1.9, this.m.darkTeal);
    for (const x of [-1.4, 1.4]) { this.windowFrame(g, x, 2.8, 1.5, 0.64, 0.7); this.box(g, this.m.ivory, x, 1.3, 1.58, 0.9, 1.2, 0.09); }
    this.sign(g, 'THE PROJECT GALLERY', 0, 3.48, 1.84, 3.3, '#344d3a', '#efdfbd');
    for (const side of [-1, 1]) {
      this.box(g, this.m.woodDark, side * 1.4, 1.3, 1.66, 0.67, 0.91, 0.08);
      this.box(g, side < 0 ? this.m.sage : this.m.roof, side * 1.4, 1.3, 1.72, 0.54, 0.78, 0.025);
      this.box(g, this.m.cream, side * 1.4, 1.45, 1.75, 0.38, 0.23, 0.015);
      for (let i = 0; i < 3; i++) this.box(g, this.m.gold, side * 1.4, 1.18 - i * 0.09, 1.75, 0.35 - i * 0.07, 0.025, 0.015);
    }
    for (const x of [-1.95, 1.95]) { this.box(g, this.m.cream, x, 1.2, 1.85, 0.17, 2.3, 0.17); this.flowerPot(g, x, 0.1, 2.25, 0.28); }
  }
  makeTower(g) {
    this.box(g, this.m.stone, 0, 0.12, 0, 3.6, 0.25, 3.2);
    this.box(g, this.m.ivory, -0.65, 1.7, 0, 1.8, 3.2, 2.6);
    this.box(g, this.m.plaster, 0.8, 2.7, 0, 1.65, 5.4, 2.1);
    for (let y = 0.7; y < 5.5; y += 1.4) this.box(g, this.m.woodLight, 0.8, y, 1.1, 1.8, 0.13, 0.12);
    const towerRoof = this.mesh(g, this.geo.cone, this.m.roof, 0.8, 6, 0, [1.65, 1.6, 1.65]); towerRoof.rotation.y = Math.PI / 4;
    this.sphere(g, this.m.gold, 0.8, 6.9, 0, 0.1);
    this.roof(this.group(g, -0.65, 0, 0), 2.15, 3.1, 3.4, 1, this.m.slate);
    this.door(g, -0.65, 1.35, 1.65);
    this.windowFrame(g, -0.65, 2.65, 1.35, 0.65, 0.68);
    this.windowFrame(g, 0.8, 2.4, 1.1, 0.58, 0.85);
    this.windowFrame(g, 0.8, 3.85, 1.1, 0.58, 0.85);
    const clock = this.cylinder(g, this.m.woodDark, 0.8, 4.95, 1.12, 0.48, 0.09, 0.48, 32); clock.rotation.x = Math.PI / 2;
    const face = this.cylinder(g, this.m.cream, 0.8, 4.95, 1.18, 0.41, 0.03, 0.41, 32); face.rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const tick = this.box(g, this.m.ink, 0.8 + Math.sin(a) * 0.34, 4.95 + Math.cos(a) * 0.34, 1.205, 0.027, 0.075, 0.01); tick.rotation.z = -a; }
    this.box(g, this.m.ink, 0.8, 5.04, 1.23, 0.035, 0.23, 0.02);
    this.box(g, this.m.ink, 0.93, 4.95, 1.23, 0.28, 0.035, 0.02);
    this.sign(g, 'A WORK IN PROGRESS', -0.3, 1.95, 1.52, 2.4);
  }
  makeLibrary(g) {
    this.box(g, this.m.stone, 0, 0.15, 0, 4.1, 0.28, 3);
    this.box(g, this.m.ivory, 0, 1.45, 0, 3.65, 2.6, 2.6);
    this.roof(g, 4.15, 3.25, 2.9, 1, this.m.slate);
    this.door(g, 0, 1.4, 1.7, this.m.wood);
    for (const x of [-1.25, 1.25]) {
      this.windowFrame(g, x, 1.5, 1.35, 0.8, 1.15);
      for (let i = 0; i < 5; i++) this.box(g, [this.m.roof, this.m.gold, this.m.navy, this.m.sage, this.m.roofLight][i], x - 0.28 + i * 0.14, 1.35, 1.51, 0.09, 0.35 + i % 2 * 0.12, 0.055);
    }
    for (const x of [-1.75, -0.62, 0.62, 1.75]) {
      this.cylinder(g, this.m.stoneLight, x, 1.35, 1.8, 0.1, 2.5, 0.12, 10);
      this.box(g, this.m.cream, x, 0.2, 1.8, 0.3, 0.15, 0.3); this.box(g, this.m.cream, x, 2.63, 1.8, 0.32, 0.16, 0.32);
    }
    this.box(g, this.m.cream, 0, 2.8, 1.8, 3.9, 0.22, 0.5);
    this.sign(g, 'STAY CURIOUS', 0, 3.1, 1.66, 2.2);
    this.bench(g, -1.1, 2.5, 0.8); this.flowerPot(g, 2.1, 0, 1.6, 0.3);
  }
  makeLab(g) {
    const T = this.T;
    this.cylinder(g, this.m.stone, 0, 0.12, 0, 1.9, 0.24, 1.9, 16);
    this.cylinder(g, this.m.teal, 0, 1.35, 0, 1.62, 2.5, 1.62, 16);
    this.cylinder(g, this.m.cream, 0, 2.6, 0, 1.78, 0.16, 1.78, 16);
    const domeGeo = this.geometry(new T.SphereGeometry(1.77, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2));
    this.mesh(g, domeGeo, this.m.darkTeal, 0, 2.7, 0);
    for (const x of [-0.94, 0.94]) this.windowFrame(g, x, 1.45, 1.36, 0.6, 0.78);
    this.door(g, 0, 1.65, 1.54, this.m.roof);
    this.sign(g, 'THE CURIOSITY LAB', 0, 2.43, 1.85, 2.15);
    const scope = this.group(g, 0.3, 4.1, 0); scope.rotation.z = -0.65;
    this.cylinder(scope, this.m.gold, 0, 0.3, 0, 0.18, 1.5, 0.24, 10);
    this.cylinder(scope, this.m.ink, 0, 1.08, 0, 0.27, 0.12, 0.27, 10);
    this.cylinder(g, this.m.woodDark, -1.5, 3.25, -0.8, 0.035, 2, 0.035, 6);
    this.sphere(g, this.lantern, -1.5, 4.3, -0.8, 0.12);
    this.box(g, this.m.gold, 1.94, 0.6, 0.9, 0.58, 1, 0.55);
    this.box(g, this.m.navy, 1.94, 0.8, 1.2, 0.45, 0.38, 0.04);
    for (let i = 0; i < 3; i++) this.sphere(g, [this.m.red, this.m.leaf, this.lantern][i], 1.78 + i * 0.15, 0.5, 1.22, 0.045);
  }
  makeMarket(g) {
    for (const [side, color, label] of [[-1, this.m.rose, 'WEB & CO.'], [1, this.m.plaster, 'IDEAS FOR GOOD']]) {
      const shop = this.group(g, side * 0.94, 0, 0);
      this.box(shop, color, 0, 1.1, 0, 1.8, 2, 2.5);
      this.roof(shop, 2.05, 2.9, 2.2, 0.75, side === -1 ? this.m.roof : this.m.darkTeal);
      this.windowFrame(shop, 0, 1.3, 1.28, 1.18, 0.9);
      const awning = this.group(shop, 0, 1.95, 1.72); awning.rotation.x = -0.24;
      for (let i = 0; i < 7; i++) this.box(awning, i % 2 ? this.m.cream : side === -1 ? this.m.roof : this.m.sage, -0.87 + i * 0.29, 0, 0, 0.29, 0.09, 1.14);
      for (const x of [-0.95, 0.95]) this.box(shop, this.m.wood, x, 0.95, 2.2, 0.07, 1.9, 0.07);
      this.box(shop, this.m.wood, 0, 0.58, 1.85, 1.6, 0.85, 0.53);
      this.sign(shop, label, 0, 2.23, 1.58, 1.65);
      for (let i = 0; i < 8; i++) this.sphere(shop, i % 2 ? this.m.gold : this.m.red, -0.61 + i % 4 * 0.38, 1.03, 1.7 + Math.floor(i / 4) * 0.26, 0.11);
    }
    this.flowerPot(g, -2.2, 0, 1.8, 0.24);
  }
  makePost(g) {
    this.box(g, this.m.stone, 0, 0.12, 0, 3.7, 0.25, 2.9);
    this.box(g, this.m.plaster, 0, 1.25, 0, 3.3, 2.2, 2.5);
    this.roof(g, 3.9, 3.1, 2.5, 1.1, this.m.roof);
    this.door(g, 0.2, 1.32, 1.55, this.m.red);
    this.windowFrame(g, -1, 1.45, 1.3, 0.65, 0.76, { shutters: true });
    this.sign(g, 'LETTERS & LITTLE HELLOS', 0, 2.38, 1.65, 2.7, '#f2e4c4', '#a45641');
    // Envelope relief, red post box and small fluttering pennant.
    this.box(g, this.m.cream, 0.7, 2.97, 0.99, 0.62, 0.37, 0.08);
    const fold1 = this.box(g, this.m.roof, 0.56, 2.99, 1.04, 0.36, 0.025, 0.02); fold1.rotation.z = -0.5;
    const fold2 = this.box(g, this.m.roof, 0.85, 2.99, 1.04, 0.36, 0.025, 0.02); fold2.rotation.z = 0.5;
    this.box(g, this.m.woodDark, 1.85, 0.53, 1.8, 0.12, 1.05, 0.12);
    this.box(g, this.m.red, 1.85, 1.17, 1.8, 0.48, 0.58, 0.64);
    this.sphere(g, this.m.red, 1.85, 1.48, 1.8, 0.245, [1, 0.7, 1.3]);
    this.box(g, this.m.ink, 1.85, 1.27, 2.13, 0.27, 0.045, 0.02);
    this.box(g, this.m.gold, 2.14, 1.45, 1.78, 0.04, 0.32, 0.18);
    this.bench(g, -2, 1.7, 0.8);
    this.flowerPot(g, 1.18, 0.1, 1.5, 0.22);
    this.cylinder(g, this.m.woodDark, -1.5, 3.4, -0.75, 0.025, 1.8, 0.025, 6);
    const flag = this.box(this.scene, this.m.gold, 0, 0, 0, 0.65, 0.35, 0.03);
    flag.position.set(g.position.x - 1.2, 4.2, g.position.z - 0.75); this.flag = flag;
  }

  fence(g, x, z, length, rotation = 0) {
    const f = this.group(g, x, 0, z); f.rotation.y = rotation;
    const count = Math.ceil(length / 0.26);
    for (let i = 0; i <= count; i++) {
      this.box(f, this.m.cream, -length / 2 + i / count * length, 0.39, 0, 0.12, 0.72, 0.075);
      this.mesh(f, this.geo.cone, this.m.cream, -length / 2 + i / count * length, 0.8, 0, [0.087, 0.15, 0.065]);
    }
    for (const y of [0.26, 0.59]) this.box(f, this.m.woodLight, 0, y, -0.05, length + 0.1, 0.08, 0.07);
  }
  bench(g, x, z, scale = 1) {
    const b = this.group(g, x, 0, z); b.scale.setScalar(scale);
    for (let i = 0; i < 3; i++) this.box(b, this.m.woodLight, 0, 0.5, -0.16 + i * 0.16, 1.3, 0.085, 0.13);
    for (const x of [-0.48, 0.48]) { this.box(b, this.m.ink, x, 0.25, 0, 0.07, 0.5, 0.45); this.box(b, this.m.ink, x, 0.73, -0.25, 0.07, 0.65, 0.07); }
    for (const y of [0.75, 0.95]) this.box(b, this.m.woodLight, 0, y, -0.25, 1.3, 0.14, 0.07);
  }
  lanternPost(x, z) {
    const g = this.group(this.scenery, x, 0, z);
    this.cylinder(g, this.m.woodDark, 0, 1.08, 0, 0.065, 2.1, 0.045, 8);
    this.cylinder(g, this.m.stone, 0, 0.13, 0, 0.19, 0.25, 0.14, 8);
    this.box(g, this.m.woodDark, 0.16, 2.16, 0, 0.44, 0.07, 0.07);
    this.box(g, this.lantern, 0.32, 1.95, 0, 0.23, 0.32, 0.23);
    for (const x of [0.19, 0.45]) for (const z of [-0.13, 0.13]) this.box(g, this.m.woodDark, x, 1.95, z, 0.025, 0.36, 0.025);
    this.mesh(g, this.geo.cone, this.m.woodDark, 0.32, 2.2, 0, [0.25, 0.22, 0.25]);
    this.box(g, this.m.woodDark, 0.32, 1.76, 0, 0.32, 0.04, 0.32);
  }
  makeVillageSquare() {
    // A round well and a hand-built direction sign anchor the village.
    const g = this.group(this.scenery, -1, 0.13, 0.35);
    this.cylinder(g, this.m.stone, 0, 0.3, 0, 0.65, 0.6, 0.65, 14);
    this.cylinder(g, this.m.stoneLight, 0, 0.63, 0, 0.75, 0.15, 0.75, 14);
    this.cylinder(g, this.m.river, 0, 0.72, 0, 0.53, 0.015, 0.53, 14);
    for (const x of [-0.62, 0.62]) this.box(g, this.m.wood, x, 1.14, 0, 0.11, 1.55, 0.11);
    this.roof(g, 1.7, 1.4, 1.9, 0.5);
    this.cylinder(g, this.m.woodDark, 0, 1.5, 0, 0.06, 1.3, 0.06, 8).rotation.z = Math.PI / 2;
    this.box(g, this.m.woodLight, 0.1, 1.18, 0, 0.025, 0.7, 0.025);
    this.lanternPost(-3.6, 0.3); this.lanternPost(3.3, 3.1); this.lanternPost(9.5, 0.3);
    this.lanternPost(-5.9, -4.8); this.lanternPost(-3.9, 9.3); this.lanternPost(12.9, 9.2);
    this.nightLights = [[-1, 1.8, 0.35], [1, 1.8, 8.7], [7.2, 1.6, 1.5]].map(position => {
      const light = new this.T.PointLight('#ffc16b', 0, 5, 2);
      light.position.set(...position); this.scene.add(light); return light;
    });
    const sign = this.group(this.scenery, -4.7, 0, 3.3);
    this.box(sign, this.m.woodDark, 0, 0.85, 0, 0.09, 1.7, 0.09);
    this.sign(sign, 'MAKE YOURSELF AT HOME', 0.08, 1.49, 0, 1.65, '#344d3a', '#d9bd8d');
    this.bench(this.scenery, 1.6, -0.3, 1.1);
    this.flowerPot(this.scenery, -2.65, 0.08, 1.2, 0.28);
  }

  tree(parent, x, z, size = 1, kind = 'round') {
    const g = this.group(parent, x, 0, z); g.scale.setScalar(size);
    this.cylinder(g, this.m.trunk, 0, 0.95, 0, 0.12, 1.9, 0.07, 7);
    if (kind === 'pine') {
      for (let i = 0; i < 3; i++) this.mesh(g, this.geo.cone, i % 2 ? this.m.leaf : this.m.leafDark, 0, 1.15 + i * 0.65, 0, [1 - i * 0.2, 1.6, 1 - i * 0.2]);
    } else {
      this.sphere(g, this.m.leaf, 0, 2.1, 0, 1.05, [1, 1.12, 0.92]);
      this.sphere(g, this.m.leafLight, -0.42, 2.45, 0.16, 0.76, [1.1, 1, 1]);
      this.sphere(g, this.m.leafDark, 0.5, 1.8, 0.2, 0.72);
      if (this.random() > 0.6) for (let i = 0; i < 5; i++) this.sphere(g, this.m.gold, Math.sin(i * 2.4) * 0.72, 2 + this.random() * 0.8, Math.cos(i * 2.4) * 0.7, 0.09);
    }
  }
  bush(parent, x, z, size = 0.5) {
    this.sphere(parent, this.m.leaf, x, size * 0.45, z, size, [1.3, 0.8, 1]);
    this.sphere(parent, this.m.leafLight, x - size * 0.4, size * 0.66, z + 0.07, size * 0.68);
  }
  reeds(parent, x, z) {
    for (let i = 0; i < 5; i++) {
      const reed = this.box(parent, this.m.leaf, x + (this.random() - 0.5) * 0.3, 0.35, z + (this.random() - 0.5) * 0.3, 0.035, 0.6 + this.random() * 0.2, 0.04);
      reed.rotation.z = (this.random() - 0.5) * 0.5;
    }
  }
  nearPath(x, z, margin = 1.2) {
    for (const [a, b] of NAV_EDGES) {
      const p = NAV_NODES[a], q = NAV_NODES[b], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) < margin) return true;
    }
    return BUILDINGS.some(b => Math.abs(x - b.x) < 2.6 && Math.abs(z - b.z) < 2.6) || Math.abs(x - this.riverX(z)) < 1.65;
  }
  makeVegetation() {
    for (const [x, z, s, type] of [
      [-14,-9,1.5,'pine'],[-13,-5,1.25,'round'],[-14.3,-1.3,1.15,'round'],[-13,3,1.35,'round'],[-13.2,7.5,1.1,'round'],
      [-11.7,10,1.25,'round'],[-9,10.4,0.9,'round'],[-4,11.3,0.8,'round'],[3.3,11.5,1.05,'round'],
      [13.9,-8.5,1.4,'pine'],[14.2,-4,1.2,'round'],[14,0,1.05,'round'],[13,10.1,1.05,'round'],
      [-12,-11,1.3,'pine'],[-6.7,-11.2,1.25,'pine'],[-4.2,-11.6,1.55,'pine'],[0.6,-11.6,1.3,'pine'],
      [5.3,-11,1.2,'pine'],[9.5,-10.5,1.4,'pine'],[-6.2,-0.5,0.73,'round'],[-0.7,-2.7,0.9,'round'],
      [2.4,4,0.9,'round'],[9.3,9.9,0.9,'round'],[-4.6,5.5,0.72,'round'],
    ]) this.tree(this.scenery, x, z, s, type);
    for (let i = 0; i < 100; i++) {
      const x = (this.random() - 0.5) * 29, z = (this.random() - 0.5) * 22;
      if (this.nearPath(x, z, 1.15)) continue;
      if (i % 3 === 0) this.bush(this.scenery, x, z, 0.3 + this.random() * 0.4);
      else {
        const size = 0.09 + this.random() * 0.08;
        this.box(this.scenery, this.m.leaf, x, size, z, 0.025, size * 2, 0.025);
        this.sphere(this.scenery, i % 2 ? this.m.lavender : this.m.flower, x, size * 2, z, size * 0.65);
      }
    }
    // Repeated grass blades share one GPU draw call.
    const T = this.T, grassGeometry = this.geometry(new T.ConeGeometry(0.045, 0.24, 3));
    const count = compact.matches ? 280 : 620, grass = new T.InstancedMesh(grassGeometry, this.m.grassDark, count), dummy = new T.Object3D();
    for (let i = 0; i < count; i++) {
      let x, z, attempts = 0;
      do { x = (this.random() - 0.5) * 29; z = (this.random() - 0.5) * 22; attempts++; } while (this.nearPath(x, z, 0.85) && attempts < 25);
      dummy.position.set(x, 0.1, z); dummy.scale.setScalar(0.5 + this.random() * 0.8); dummy.rotation.set(0, this.random() * 6, (this.random() - 0.5) * 0.4); dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(grass); grass.receiveShadow = true;
    const distantColors = ['#9eafba', '#a8b8bb', '#a1b3bb'].map(color => this.mat(color));
    const nearColors = ['#aebba9', '#b7c1ad', '#a5b5ad'].map(color => this.mat(color));
    const snow = this.mat('#e4e8df');
    const addPeak = (x, z, height, width, depth, material, snowCap) => {
      const base = -2.6;
      const skewX = (this.random() - 0.5) * 0.24, skewZ = (this.random() - 0.5) * 0.24;
      const geometry = this.geo.cone.clone(), vertices = geometry.getAttribute('position');
      for (let i = 0; i < vertices.count; i++) {
        if (vertices.getY(i) > 0.49) vertices.setXYZ(i, vertices.getX(i) + skewX, vertices.getY(i), vertices.getZ(i) + skewZ);
      }
      geometry.computeVertexNormals();
      const rotationY = this.random() * 0.6 - 0.3;
      const offsetX = width * skewX * Math.cos(rotationY) + depth * skewZ * Math.sin(rotationY);
      const offsetZ = -width * skewX * Math.sin(rotationY) + depth * skewZ * Math.cos(rotationY);
      const mountain = this.mesh(this.scenery, this.geometry(geometry), material, x, base + height / 2, z, [width, height, depth]);
      mountain.rotation.y = rotationY;
      mountain.castShadow = false; mountain.receiveShadow = false;
      if (snowCap) {
        const capHeight = height * 0.25;
        const cap = this.mesh(this.scenery, this.geo.cone, snow, x + offsetX, base + height - capHeight / 2 + 0.025, z + offsetZ, [width * 0.31, capHeight, depth * 0.31]);
        cap.rotation.y = mountain.rotation.y; cap.castShadow = false; cap.receiveShadow = false;
      }
    };
    const distantPeaks = [
      [-25.5,-28.8,4.4,5.8,4.4],[-20.4,-29.4,6.7,6.1,4.8],[-12.2,-27.9,3.8,4.2,4.1],
      [-9.6,-30.2,7.2,6,4.7],[-1.8,-28.6,4.8,5.3,4.4],[2.6,-30.1,5.8,5.1,4.9],
      [11.5,-28.3,3.7,4.8,4.2],[15.8,-29.7,6.9,6.2,4.7],[25,-28.5,4.1,5.4,4.3],
    ];
    for (const [x, z, height, width, depth] of distantPeaks) {
      addPeak(x, z, height, width, depth, distantColors[Math.floor(this.random() * distantColors.length)], height > 5.6);
    }
    const nearPeaks = [
      [-24.5,-21.4,2.4,4.5,3.4],[-19.8,-22.1,4.3,5,3.8],[-11.2,-20.3,2.5,4,3.4],
      [-7.8,-21.8,3.1,5.5,3.6],[-0.5,-20.5,4.5,4,3.6],[4.1,-22,2.6,4.6,3.2],
      [13.2,-20.7,4.2,4.8,3.8],[15.6,-21.9,2.7,4.1,3.5],[24.4,-20.6,4,5.2,3.5],
    ];
    for (const [x, z, height, width, depth] of nearPeaks) {
      addPeak(x, z, height, width, depth, nearColors[Math.floor(this.random() * nearColors.length)], height > 3.6);
    }
  }
  makeCat(g, x, y, z) {
    const cat = this.group(g, x, y, z);
    this.sphere(cat, this.m.roofLight, 0, 0.2, 0, 0.18, [1, 1.2, 1.5]);
    this.sphere(cat, this.m.roofLight, 0, 0.4, 0.13, 0.16);
    for (const s of [-1, 1]) {
      this.mesh(cat, this.geo.cone, this.m.roofLight, s * 0.11, 0.57, 0.13, [0.075, 0.16, 0.075]);
      this.sphere(cat, this.m.ink, s * 0.065, 0.43, 0.27, 0.018);
    }
    const tail = this.cylinder(cat, this.m.roofLight, 0.18, 0.24, -0.2, 0.045, 0.4, 0.03, 6); tail.rotation.z = -0.6;
  }
  makeDecorations() {
    this.fence(this.scenery, -6.7, 3.3, 3.2);
    this.fence(this.scenery, -9.4, 5, 3, Math.PI / 2);
    for (let i = 0; i < 8; i++) this.flowerPot(this.scenery, -8.4 + i * 0.45, 0.05, 3.65, 0.13);
    this.bench(this.scenery, -11.4, 5.7, 1);
    // Stacked wood, a bicycle and a tiny original arcade next to the workshop.
    for (let i = 0; i < 6; i++) this.cylinder(this.scenery, this.m.woodLight, -12.5 + i % 3 * 0.22, 0.2 + Math.floor(i / 3) * 0.22, -2.2, 0.12, 0.65, 0.12, 8).rotation.x = Math.PI / 2;
    const arcade = this.group(this.scenery, -12.2, 0.1, -0.5);
    this.box(arcade, this.m.roof, 0, 0.6, 0, 0.6, 1.2, 0.65);
    this.box(arcade, this.m.navy, 0, 0.93, 0.35, 0.48, 0.42, 0.035);
    for (let i = 0; i < 4; i++) this.box(arcade, this.m.sage, -0.12 + i * 0.07, 0.93, 0.38, 0.06, 0.06, 0.015);
    this.box(arcade, this.m.gold, 0, 0.61, 0.42, 0.58, 0.07, 0.26);
    this.sphere(arcade, this.m.ink, -0.12, 0.75, 0.42, 0.05);
    const treasure = this.group(this.scenery, 4.9, 0.1, 7.3);
    this.box(treasure, this.m.wood, 0, 0.25, 0, 0.65, 0.5, 0.45);
    for (const x of [-0.23, 0.23]) this.box(treasure, this.m.gold, x, 0.27, 0.24, 0.07, 0.52, 0.035);
    this.box(treasure, this.m.gold, 0, 0.32, 0.25, 0.12, 0.14, 0.035);
  }

  // ── Character controller: articulated original miniature ─────────────────────
  makeCharacter() {
    this.character = this.group(this.scene, -1, 0.15, 2);
    const skin = this.mat('#bc8d64'), hair = this.mat('#3d392c'), shirt = this.mat('#d7b36e');
    this.body = this.group(this.character, 0, 0.64, 0);
    this.box(this.body, shirt, 0, 0.3, 0, 0.42, 0.58, 0.27);
    this.box(this.body, this.m.sage, 0, 0.3, -0.23, 0.34, 0.44, 0.2);
    for (const x of [-0.15, 0.15]) this.box(this.body, this.m.woodDark, x, 0.38, -0.14, 0.035, 0.45, 0.04);
    this.cylinder(this.body, skin, 0, 0.68, 0, 0.075, 0.16, 0.075, 8);
    this.sphere(this.body, skin, 0, 0.91, 0.015, 0.23, [0.88, 1.04, 0.86]);
    this.sphere(this.body, hair, 0, 1.06, -0.025, 0.225, [0.93, 0.65, 0.92]);
    this.sphere(this.body, skin, 0, 0.9, 0.21, 0.055, [0.75, 0.8, 1]);
    for (const s of [-1, 1]) this.sphere(this.body, this.m.ink, s * 0.08, 0.98, 0.185, 0.019);
    this.legs = []; this.arms = [];
    for (const s of [-1, 1]) {
      const leg = this.group(this.character, s * 0.12, 0.66, 0);
      this.box(leg, this.m.navy, 0, -0.24, 0, 0.18, 0.47, 0.19);
      this.box(leg, this.m.cream, 0, -0.49, 0.06, 0.2, 0.14, 0.31);
      this.box(leg, this.m.woodDark, 0, -0.57, 0.06, 0.2, 0.035, 0.31); this.legs.push(leg);
      const arm = this.group(this.body, s * 0.29, 0.54, 0);
      this.box(arm, shirt, 0, -0.16, 0, 0.16, 0.3, 0.18);
      this.box(arm, skin, 0, -0.38, 0, 0.12, 0.19, 0.13);
      this.sphere(arm, skin, 0, -0.49, 0, 0.075); this.arms.push(arm);
    }
    const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = shadowCanvas.height = 64;
    const ctx = shadowCanvas.getContext('2d'), gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 32); gradient.addColorStop(0, 'rgba(32,43,24,.32)'); gradient.addColorStop(1, 'rgba(32,43,24,0)'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
    const shadowTexture = new this.T.CanvasTexture(shadowCanvas); this.resourceTextures.add(shadowTexture);
    const mat = new this.T.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }); this.resourceMaterials.add(mat);
    this.characterShadow = this.mesh(this.scene, this.geometry(new this.T.PlaneGeometry(1.2, 1.2)), mat, -1, 0.14, 2);
    this.characterShadow.rotation.x = -Math.PI / 2; this.characterShadow.castShadow = false;
    this.waveUntil = 3.5;
    this.routeLine = null;
  }

  makeParticles() {
    const T = this.T, count = compact.matches ? 40 : 100, positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { positions[i * 3] = (this.random() - 0.5) * 29; positions[i * 3 + 1] = 0.4 + this.random() * 4; positions[i * 3 + 2] = (this.random() - 0.5) * 22; }
    const geo = this.geometry(new T.BufferGeometry()); geo.setAttribute('position', new T.BufferAttribute(positions, 3));
    const mat = new T.PointsMaterial({ color: '#f9dc93', size: 0.075, transparent: true, opacity: 0.35, sizeAttenuation: true, depthWrite: false }); this.resourceMaterials.add(mat);
    this.fireflies = new T.Points(geo, mat); this.scene.add(this.fireflies);
    const smokeMat = new T.MeshBasicMaterial({ color: '#eee9d7', transparent: true, opacity: 0.28, depthWrite: false }); this.resourceMaterials.add(smokeMat);
    this.smoke = this.group(this.scene);
    for (let i = 0; i < 5; i++) this.sphere(this.smoke, smokeMat, 0, 0, 0, 0.2);
  }
  makeSky() {
    const T = this.T;
    this.skyGeometry = this.geometry(new T.SphereGeometry(88, 32, 24));
    const skyPosition = this.skyGeometry.getAttribute('position'), skyColors = new Float32Array(skyPosition.count * 3);
    this.skyHeights = new Float32Array(skyPosition.count);
    for (let i = 0; i < skyPosition.count; i++) this.skyHeights[i] = skyPosition.getY(i) / 88;
    this.skyColorAttribute = new T.BufferAttribute(skyColors, 3);
    this.skyGeometry.setAttribute('color', this.skyColorAttribute);
    const skyMaterial = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, depthWrite: false, fog: false });
    this.resourceMaterials.add(skyMaterial);
    this.skyDome = new T.Mesh(this.skyGeometry, skyMaterial);
    this.skyDome.renderOrder = -10; this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);
    this.dayHorizon = new T.Color('#f3e7d2'); this.nightHorizon = new T.Color('#31475a');
    this.dayZenith = new T.Color('#a9c8d8'); this.nightZenith = new T.Color('#111d30');
    this.skyHorizon = new T.Color(); this.skyZenith = new T.Color(); this.skyVertexColor = new T.Color();

    this.clouds = this.group(this.scene);
    const cloud = this.cloudMaterial = this.mat('#f5f1e2', { transparent: true, opacity: 0.72, roughness: 1 });
    for (const [x, y, z, scale] of [[-17, 7, -14, 0.7], [0, 8, -15, 0.8], [15, 7, -10, 0.7], [-8, 6, -19, 0.55], [9, 9, -21, 0.6]]) {
      const g = this.group(this.clouds, x, y, z); g.scale.setScalar(scale);
      for (let i = 0; i < 4; i++) this.sphere(g, cloud, i * 0.8, Math.sin(i * 1.6) * 0.3, 0, 0.8, [1.2, 0.65, 0.8]);
    }
    this.makeBirds();
    this.sunModel = this.group(this.scene);
    this.daySunPosition = new T.Vector3(4, 3, -18);
    this.nightSunPosition = new T.Vector3(10, -3, -14);
    this.dayMoonPosition = new T.Vector3(-11, -3, -16);
    this.nightMoonPosition = new T.Vector3(5, 7, -18);
    this.sunMaterials = [];
    const sunDisk = new T.Mesh(new T.SphereGeometry(1.05, 20, 16), new T.MeshBasicMaterial({ color: '#ffd783', transparent: true, opacity: 1, depthWrite: false }));
    this.sunMaterials.push(sunDisk.material); this.resourceGeometries.add(sunDisk.geometry); this.resourceMaterials.add(sunDisk.material);
    this.sunModel.add(sunDisk);
    const sunGlow = new T.Mesh(new T.SphereGeometry(1.45, 16, 12), new T.MeshBasicMaterial({ color: '#ffc876', transparent: true, opacity: 0.2, depthWrite: false }));
    this.sunMaterials.push(sunGlow.material); this.resourceGeometries.add(sunGlow.geometry); this.resourceMaterials.add(sunGlow.material);
    this.sunModel.add(sunGlow);
    const sunRayMaterial = new T.MeshBasicMaterial({ color: '#f5ad58', transparent: true, opacity: 0.85, depthWrite: false });
    this.sunMaterials.push(sunRayMaterial); this.resourceMaterials.add(sunRayMaterial);
    const rayGeometry = this.geometry(new T.ConeGeometry(0.12, 0.42, 7));
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, ray = new T.Mesh(rayGeometry, sunRayMaterial);
      ray.position.set(Math.sin(angle) * 1.55, Math.cos(angle) * 1.55, 0);
      ray.rotation.z = angle;
      this.sunModel.add(ray);
    }

    this.moonModel = this.group(this.scene);
    this.moonMaterials = [];
    const moonSurface = new T.MeshStandardMaterial({ color: '#e4e6d9', emissive: '#7d8ba0', emissiveIntensity: 0.5, roughness: 0.92, transparent: true, opacity: 0, depthWrite: false });
    this.moonMaterials.push(moonSurface); this.resourceMaterials.add(moonSurface);
    const moonDisk = new T.Mesh(new T.SphereGeometry(0.95, 20, 16), moonSurface);
    this.resourceGeometries.add(moonDisk.geometry); this.moonModel.add(moonDisk);
    const craterMaterial = new T.MeshBasicMaterial({ color: '#b8c0b9', transparent: true, opacity: 0, depthWrite: false });
    this.moonMaterials.push(craterMaterial); this.resourceMaterials.add(craterMaterial);
    for (const [x, y, radius] of [[-0.32, 0.26, 0.19], [0.28, 0.38, 0.13], [0.25, -0.22, 0.22], [-0.38, -0.3, 0.1]]) {
      const crater = new T.Mesh(new T.SphereGeometry(radius, 10, 8), craterMaterial);
      crater.position.set(x, y, Math.sqrt(0.95 * 0.95 - x * x - y * y) + 0.015);
      crater.scale.z = 0.14;
      this.resourceGeometries.add(crater.geometry); this.moonModel.add(crater);
    }
    this.setCelestialPositions(this.nightMix);
    const positions = [];
    for (let i = 0; i < 100; i++) positions.push((this.random() - 0.5) * 75, 9 + this.random() * 18, -15 - this.random() * 22);
    const starGeo = this.geometry(new this.T.BufferGeometry()); starGeo.setAttribute('position', new this.T.Float32BufferAttribute(positions, 3));
    const starMat = new this.T.PointsMaterial({ color: '#d7e1ec', size: 0.1, transparent: true, opacity: 0, depthWrite: false }); this.resourceMaterials.add(starMat);
    this.stars = new this.T.Points(starGeo, starMat); this.scene.add(this.stars);
    this.updateSkyGradient(this.nightMix);
    this.updateBirds(0);
  }
  updateSkyGradient(nightMix) {
    const horizon = this.skyHorizon.copy(this.dayHorizon).lerp(this.nightHorizon, nightMix);
    const zenith = this.skyZenith.copy(this.dayZenith).lerp(this.nightZenith, nightMix);
    for (let i = 0; i < this.skyHeights.length; i++) {
      const height = Math.max(0, Math.min(1, (this.skyHeights[i] + 0.2) / 0.95));
      const blend = height * height * (3 - 2 * height);
      this.skyVertexColor.copy(horizon).lerp(zenith, blend);
      this.skyColorAttribute.setXYZ(i, this.skyVertexColor.r, this.skyVertexColor.g, this.skyVertexColor.b);
    }
    this.skyColorAttribute.needsUpdate = true;
  }
  makeBirds() {
    const T = this.T;
    this.birdMaterial = new T.MeshBasicMaterial({ color: '#3e5352', side: T.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false });
    this.resourceMaterials.add(this.birdMaterial);
    const wingGeometry = this.geometry(new T.BufferGeometry());
    wingGeometry.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0.62, 0.14, 0, 0.18, -0.045, 0.045], 3));
    wingGeometry.computeVertexNormals();
    const bodyGeometry = this.geometry(new T.SphereGeometry(0.085, 8, 6));
    this.birds = [];
    for (let i = 0; i < 5; i++) {
      const group = this.group(this.scene), body = new T.Mesh(bodyGeometry, this.birdMaterial);
      body.scale.set(1, 0.55, 0.7); body.castShadow = false; body.receiveShadow = false; group.add(body);
      const wings = [];
      for (const side of [-1, 1]) {
        const pivot = this.group(group, side * 0.035, 0, 0);
        pivot.scale.x = side;
        const wing = new T.Mesh(wingGeometry, this.birdMaterial);
        wing.castShadow = false; wing.receiveShadow = false; pivot.add(wing); wings.push(pivot);
      }
      this.birds.push({ group, wings, phase: i * 1.7, offset: i * 1.55 });
    }
  }
  updateBirds(time) {
    const nightFade = Math.max(0, Math.min(1, (this.nightMix - 0.48) / 0.32));
    this.birdMaterial.opacity = 0.9 * (1 - nightFade * nightFade * (3 - 2 * nightFade));
    for (const bird of this.birds) {
      const flight = (time * 0.95 + bird.offset) % 30;
      bird.group.position.set(-16 + flight, 6.2 + Math.sin(time * 1.1 + bird.phase) * 0.45, -13 + Math.sin(time * 0.34 + bird.phase) * 1.1);
      bird.group.rotation.y = Math.sin(time * 0.52 + bird.phase) * 0.1;
      const flap = Math.sin(time * 9 + bird.phase) * 0.42;
      bird.wings[0].rotation.z = -flap; bird.wings[1].rotation.z = flap;
    }
  }

  /** Merge static primitives by material, retaining each building's raycast identity. */
  bake(group) {
    const T = this.T, buckets = new Map(), meshes = [];
    group.updateWorldMatrix(true, true);
    const inverse = group.matrixWorld.clone().invert();
    group.traverse(item => {
      if (!item.isMesh || item.isInstancedMesh || Array.isArray(item.material)) return;
      const key = item.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { material: item.material, items: [] });
      buckets.get(key).items.push(item); meshes.push(item);
    });
    for (const { material, items } of buckets.values()) {
      const positions = [], normals = [], uvs = [];
      const point = new T.Vector3(), normal = new T.Vector3();
      for (const item of items) {
        const geometry = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry;
        const transform = new T.Matrix4().multiplyMatrices(inverse, item.matrixWorld), normalMatrix = new T.Matrix3().getNormalMatrix(transform);
        const position = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv');
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i).applyMatrix4(transform); positions.push(point.x, point.y, point.z);
          if (n) normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix); else normal.set(0, 1, 0);
          normals.push(normal.x, normal.y, normal.z); uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
        }
        if (geometry !== item.geometry) geometry.dispose();
      }
      const geometry = this.geometry(new T.BufferGeometry());
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3)); geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); geometry.computeBoundingSphere();
      const combined = this.mesh(group, geometry, material);
      combined.castShadow = items.some(item => item.castShadow);
      combined.receiveShadow = items.some(item => item.receiveShadow);
    }
    for (const mesh of meshes) mesh.removeFromParent();
  }

  // ── Pathfinding / interaction manager ─────────────────────────────────────────
  visit(id) {
    if (!DESTINATIONS[id]) return;
    if (this.uiDisabled || standard || ui.standard || reducedMotion.matches) { ui.openPanel(id); return; }
    ui.setExploring?.(true);
    ui.closePanel(); this.destination = id;
    this.route = routeFromPosition(this.character.position, id);
    this.selected = id; this.highlight(id); this.updateRouteLine();
    ui.setJourney(id, true); this.updateMap();
    const building = this.buildings.find(item => item.id === id);
    document.querySelectorAll('.world-label').forEach(el => el.classList.toggle('selected', el.dataset.destination === id));
    if (!this.route.length || this.route.length === 1 && Math.hypot(this.route[0].x - this.character.position.x, this.route[0].z - this.character.position.z) < 0.1) this.arrive();
    // Retain the village composition; focus only after a visitor has zoomed far in.
    if (this.camera.zoom > 1.65 && building) this.tween(this.controls.target, { x: building.x * 0.45, z: building.z * 0.45 }, 1);
  }
  arrive() {
    if (!this.destination) return;
    const node = NAV_NODES[DESTINATIONS[this.destination]];
    this.character.position.set(node[0], 0.15, node[1]); this.route = [];
    audio?.playArrival();
    this.renderer.shadowMap.needsUpdate = true;
    this.waveUntil = this.elapsed + 1.1; this.character.rotation.y = Math.PI;
    this.updateRouteLine(); this.updateMap(); ui.setJourney(this.destination, false); ui.openPanel(this.destination);
  }
  updateRouteLine() {
    if (this.routeLine) { this.scene.remove(this.routeLine); this.routeLine.geometry.dispose(); this.routeLine.material.dispose(); this.routeLine = null; }
    if (!this.route.length) return;
    const points = [this.character.position, ...this.route].map(p => new this.T.Vector3(p.x, this.groundHeight(p.x, p.z) + 0.08, p.z));
    const geo = new this.T.BufferGeometry().setFromPoints(points), mat = new this.T.LineDashedMaterial({ color: '#e4c681', dashSize: 0.17, gapSize: 0.13, transparent: true, opacity: 0.9 });
    this.routeLine = new this.T.Line(geo, mat); this.routeLine.computeLineDistances(); this.scene.add(this.routeLine);
  }
  groundHeight(x, z) {
    if (x > 5.1 && x < 9.3 && Math.abs(z - 1.5) < 0.9) return 0.25 + Math.sin((x - 5.1) / 4.2 * Math.PI) * 0.15;
    return 0.15;
  }
  updateCharacter(dt, time) {
    const walking = this.route.length > 0;
    if (walking) {
      let remaining = dt * 5.8;
      while (remaining > 0 && this.route.length) {
        const target = this.route[0], dx = target.x - this.character.position.x, dz = target.z - this.character.position.z, distance = Math.hypot(dx, dz);
        if (distance <= remaining + 0.01) { this.character.position.x = target.x; this.character.position.z = target.z; remaining -= distance; this.route.shift(); }
        else {
          this.character.position.x += dx / distance * remaining; this.character.position.z += dz / distance * remaining;
          const angle = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(angle - this.character.rotation.y), Math.cos(angle - this.character.rotation.y));
          this.character.rotation.y += diff * Math.min(1, dt * 12); remaining = 0;
        }
      }
      if (!this.route.length) this.arrive();
    }
    const stride = walking ? Math.sin(time * 15.5) : 0;
    this.legs[0].rotation.x = stride * 0.65; this.legs[1].rotation.x = -stride * 0.65;
    this.arms[0].rotation.x = -stride * 0.48; this.arms[1].rotation.x = stride * 0.48;
    this.arms[0].rotation.z = 0.08; this.arms[1].rotation.z = -0.08;
    if (!walking && time < this.waveUntil && !reducedMotion.matches) this.arms[1].rotation.z = -2.3 + Math.sin(time * 9) * 0.2;
    this.body.position.y = 0.64 + (walking ? Math.abs(stride) * 0.045 : Math.sin(time * 2) * 0.014);
    this.character.position.y = this.groundHeight(this.character.position.x, this.character.position.z);
    this.characterShadow.position.set(this.character.position.x, this.character.position.y - 0.01, this.character.position.z);
  }
  highlight(id) {
    this.hovered = id;
    for (const building of this.buildings) building.ring.material.opacity = building.id === id ? 0.75 : building.id === this.selected ? 0.4 : 0;
    this.canvas.style.cursor = id ? 'pointer' : 'grab';
  }
  pick(event) {
    const rect = this.canvas.getBoundingClientRect(); this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.buildings.map(item => item.group), true);
    if (!hits.length) return null;
    let node = hits[0].object;
    while (node && !node.userData.building) node = node.parent;
    return node?.userData.building ?? null;
  }
  updateMap() { ui.updateMap({ position: { x: this.character.position.x, z: this.character.position.z }, route: this.route, selected: this.selected }); }

  // ── Camera controller ────────────────────────────────────────────────────────
  tween(target, values, duration = 0.8) {
    if (window.gsap && !reducedMotion.matches) window.gsap.to(target, { ...values, duration, ease: 'power2.inOut', overwrite: 'auto' });
    else Object.assign(target, values);
  }
  resetCamera() {
    this.tween(this.camera.position, { x: 34, y: 32, z: 40 }, 1.1);
    this.tween(this.camera, { zoom: 1 }, 1.1); this.tween(this.controls.target, { x: 0, y: 0, z: 0 }, 1.1);
    this.resize();
  }
  overhead() {
    this.tween(this.camera.position, { x: 0.01, y: 56, z: 20 }, 1); this.tween(this.controls.target, { x: 0, y: 0, z: 0 }, 1);
  }
  resize() {
    if (!this.renderer) return;
    const width = innerWidth, height = innerHeight, aspect = width / height, exploring = document.body.classList.contains('exploring');
    const half = compact.matches ? Math.max(22, 22 / aspect) : Math.max(18, 22 / aspect);
    this.camera.left = -half * aspect; this.camera.right = half * aspect; this.camera.top = half; this.camera.bottom = -half;
    this.camera.setViewOffset(width, height, compact.matches ? 0 : exploring ? 0 : -width * 0.155, compact.matches && !exploring ? -height * 0.145 : 0, width, height);
    this.camera.updateProjectionMatrix(); this.renderer.setSize(width, height);
  }

  // ── Day / night system: interpolate actual lights and materials ──────────────
  setNight(value, instant = false) {
    this.nightTarget = value ? 1 : 0;
    if (instant) this.nightMix = this.nightTarget;
    ui.setNight(value);
    this.applyLighting();
  }
  applyLighting() {
    const T = this.T, t = this.nightMix;
    this.setCelestialPositions(t);
    this.updateSkyGradient(t);
    this.cloudMaterial.color.set('#f5f1e2').lerp(new T.Color('#77879a'), t);
    this.cloudMaterial.opacity = 0.72 - t * 0.18;
    this.updateBirds(this.elapsed);
    this.scene.background.set('#e9ede3').lerp(new T.Color('#101e2b'), t);
    this.floorMaterial.color.set('#e5e9df').lerp(new T.Color('#142936'), t);
    this.scene.fog.color.copy(this.scene.background);
    this.hemi.color.set('#eaf3f5').lerp(new T.Color('#95adcf'), t);
    this.hemi.groundColor.set('#8c8862').lerp(new T.Color('#263e3c'), t);
    this.hemi.intensity = 2.4 - t * 1.78; this.sun.intensity = 3.3 - t * 2.65;
    this.sun.color.set('#fff0d0').lerp(new T.Color('#b4c9ea'), t);
    this.sun.position.copy(this.sunModel.position);
    this.fill.intensity = 0.65 - t * 0.25;
    this.fill.position.copy(this.moonModel.position);
    this.renderer.toneMappingExposure = 1.22 - t * 0.18;
    for (const material of this.windowMaterials) material.emissiveIntensity = 0.1 + t * 2.5;
    for (const material of this.lanternMaterials) material.emissiveIntensity = 0.35 + t * 3;
    this.fireflies.material.opacity = 0.13 + t * 0.72;
    this.stars.material.opacity = t * 0.9;
    for (const light of this.nightLights) light.intensity = t * 7;
    this.clouds.visible = t < 0.94;
  }
  setCelestialPositions(nightMix) {
    const T = this.T, t = Math.max(0, Math.min(1, nightMix));
    const fade = (start, end, value) => {
      const x = Math.max(0, Math.min(1, (value - start) / (end - start)));
      return x * x * (3 - 2 * x);
    };
    const sunFade = 1 - fade(0.32, 0.72, t), moonFade = fade(0.28, 0.68, t);
    this.sunModel.position.lerpVectors(this.daySunPosition, this.nightSunPosition, t);
    this.moonModel.position.lerpVectors(this.dayMoonPosition, this.nightMoonPosition, t);
    this.sunMaterials.forEach(material => { material.opacity = sunFade * (material === this.sunMaterials[1] ? 0.2 : 1); });
    this.moonMaterials.forEach(material => { material.opacity = moonFade; });
    this.sunModel.visible = sunFade > 0.001;
    this.moonModel.visible = moonFade > 0.001;
  }

  // ── Performance management / lifecycle ───────────────────────────────────────
  bindEvents() {
    this.abort = new AbortController(); const options = { signal: this.abort.signal };
    window.addEventListener('resize', () => this.resize(), options);
    this.canvas.parentElement.addEventListener('wheel', event => {
      if (!this.active || ui.dialog?.open) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.deltaY) return;
      const nextNight = event.deltaY > 0;
      if (nextNight !== Boolean(this.nightTarget)) ui.call('onNight', nextNight);
    }, { ...options, capture: true });
    this.canvas.addEventListener('keydown', event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const direction = event.key === 'ArrowUp' ? 1 : -1;
      const zoom = Math.min(this.controls.maxZoom, Math.max(this.controls.minZoom, this.camera.zoom * (direction > 0 ? 1.15 : 1 / 1.15)));
      this.tween(this.camera, { zoom }, 0.18);
    }, options);
    this.activePointers = new Set();
    this.canvas.addEventListener('pointerdown', event => {
      this.activePointers.add(event.pointerId);
      if (this.activePointers.size > 1) { this.suppressSelection = true; this.down = null; }
      else if (!this.suppressSelection) this.down = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
    }, options);
    this.canvas.addEventListener('pointermove', event => {
      if (event.buttons || compact.matches || !this.active) return;
      this.highlight(this.pick(event));
    }, options);
    this.canvas.addEventListener('pointerleave', () => this.highlight(null), options);
    this.canvas.addEventListener('pointerup', event => {
      this.activePointers.delete(event.pointerId);
      const blocked = this.suppressSelection;
      if (!this.activePointers.size) this.suppressSelection = false;
      const down = this.down; this.down = null;
      if (blocked || !down || down.id !== event.pointerId || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6 || performance.now() - down.time > 650) return;
      const id = this.pick(event); if (id) this.visit(id);
    }, options);
    this.canvas.addEventListener('pointercancel', event => {
      this.activePointers.delete(event.pointerId); this.down = null;
      if (!this.activePointers.size) this.suppressSelection = false;
    }, options);
    document.addEventListener('visibilitychange', () => {
      syncMotionPreference();
      if (document.hidden) {
        this.stopLoop();
        audio?.pause().catch(error => console.warn('Ambient audio could not pause:', error.message));
      } else {
        if (this.active) this.startLoop();
        audio?.resume().catch(error => {
          console.warn('Ambient audio could not resume:', error.message);
          if (audio?.enabled) ui.notice('Ambient sound could not resume. Turn it off and on to try again.');
        });
      }
    }, options);
    this.canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); this.setActive(false); this.uiDisabled = true; standard = true;
      ui.setError('The graphics connection was interrupted. You can continue with the standard portfolio.');
    }, options);
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.uiDisabled = false;
      this.renderer.shadowMap.needsUpdate = true;
      ui.ready = true;
      ui.setMode(true, false);
      ui.notice('Graphics are available again. You can return to the 3D village whenever you like.');
    }, options);
    window.addEventListener('pagehide', event => { if (!event.persisted) this.dispose(); }, options);
    this.bodyObserver = new MutationObserver(() => this.resize());
    this.bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  setActive(value) {
    this.active = value; this.controls.enabled = value;
    if (value && !document.hidden) { this.clock?.getDelta(); this.startLoop(); }
    else this.stopLoop();
  }
  startLoop() {
    if (this.running || this.disposed || !this.active || document.hidden) return;
    this.running = true; this.clock.getDelta(); this.animate();
  }
  stopLoop() { this.running = false; cancelAnimationFrame(this.raf); }
  animate(timestamp = performance.now()) {
    if (!this.running || this.disposed) return;
    this.raf = requestAnimationFrame(time => this.animate(time));
    syncMotionPreference();
    if (!this.running) return;
    const interval = ui.dialog?.open ? Math.max(1000 / 30, this.frameInterval) : this.frameInterval;
    if (interval && timestamp - this.lastDraw < interval) return;
    this.lastDraw = interval ? timestamp - (timestamp - this.lastDraw) % interval : timestamp;
    const dt = Math.min(this.clock.getDelta(), 0.05); this.elapsed += dt; this.frame++;
    this.controls.update(); this.camera.updateProjectionMatrix();
    const moving = !reducedMotion.matches;
    this.updateCharacter(moving ? dt : 0, this.elapsed);
    if (Math.abs(this.nightMix - (this.nightTarget ?? 0)) > 0.001) {
      this.nightMix += ((this.nightTarget ?? 0) - this.nightMix) * Math.min(1, dt * 2.4); this.applyLighting();
    }
    if (moving) {
      this.clouds.position.x = Math.sin(this.elapsed * 0.035) * 1.6;
      this.updateBirds(this.elapsed);
      this.flag.rotation.y = Math.sin(this.elapsed * 2.1) * 0.2;
      for (const ripple of this.ripples.children) { ripple.position.z = ((ripple.userData.startZ + this.elapsed * 0.16 + 13) % 26) - 13; ripple.position.x = this.riverX(ripple.position.z) + Math.sin(ripple.id) * 0.55; }
      this.ducks.position.z = 6 + Math.sin(this.elapsed * 0.2) * 1.8; this.ducks.rotation.y = Math.sin(this.elapsed * 0.2) * 0.4;
      this.fireflies.position.y = Math.sin(this.elapsed * 0.6) * 0.18; this.fireflies.rotation.y = Math.sin(this.elapsed * 0.08) * 0.025;
      this.smoke.children.forEach((puff, i) => {
        const phase = (this.elapsed * 0.24 + i / 5) % 1;
        puff.position.copy(this.smokeOrigin); puff.position.y += phase * 2.4; puff.position.x += Math.sin(phase * 4 + this.elapsed * 0.3) * phase * 0.5; puff.scale.setScalar(0.6 + phase * 1.4);
      });
    }
    const screen = new this.T.Vector3();
    const placedLabels = [];
    const compactLayout = innerWidth <= 600;
    if (compactLayout) {
      const intro = document.querySelector('.intro');
      if (intro && Number(getComputedStyle(intro).opacity) > 0.05) {
        const bounds = intro.getBoundingClientRect();
        placedLabels.push({ left: bounds.left - 24, right: bounds.right + 24, top: bounds.top - 20, bottom: bounds.bottom + 22 });
      }
    }
    for (const label of this.labels) {
      screen.copy(label.point).project(this.camera);
      const x = (screen.x * 0.5 + 0.5) * innerWidth, y = (-screen.y * 0.5 + 0.5) * innerHeight;
      const hidden = screen.z > 1 || x < 20 || x > innerWidth - 20 || y < 95 || y > innerHeight - 65;
      label.element.hidden = hidden;
      let offsetY = 0;
      if (compactLayout && !hidden) {
        const width = label.element.offsetWidth, height = label.element.offsetHeight;
        const candidates = [0];
        for (let distance = height + 8; distance < innerHeight; distance += height + 8) candidates.push(-distance, distance);
        for (const offset of candidates) {
          const box = { left: x - width / 2, right: x + width / 2, top: y + offset - height, bottom: y + offset };
          if (box.top < 95 || box.bottom > innerHeight - 65) continue;
          if (placedLabels.every(other => box.right + 4 <= other.left || box.left >= other.right + 4 || box.bottom + 4 <= other.top || box.top >= other.bottom + 4)) {
            offsetY = offset;
            placedLabels.push(box);
            break;
          }
        }
      }
      label.element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y + offsetY)}px) translate(-50%, -100%)`;
    }
    if (this.route.length || this.frame % 4 === 0) this.updateMap();
    // Adapt resolution only after a sustained slow interval; never claim unmeasured FPS.
    if (this.frame < 90 && dt > 0) this.fpsSamples.push(dt);
    if (this.frame === 90 && this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length > 0.034) {
      this.renderer.setPixelRatio(1); this.frameInterval = 1000 / 30;
    }
    if (this.route.length && this.frame % 8 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.disposed = true; this.stopLoop(); this.abort?.abort(); this.bodyObserver?.disconnect(); this.controls?.dispose();
    this.scene?.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
    for (const geometry of this.resourceGeometries) geometry.dispose();
    for (const material of this.resourceMaterials) material.dispose();
    for (const texture of this.resourceTextures) texture.dispose();
    if (this.routeLine) { this.routeLine.geometry.dispose(); this.routeLine.material.dispose(); }
    this.labels.forEach(label => label.element.remove()); this.renderer?.dispose();
  }
}

initialize();
