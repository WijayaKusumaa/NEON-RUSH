import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

(() => {
  const $ = id => document.getElementById(id);
  const trackWrap = $('trackWrap');
  const canvas = $('game');

  const ui = {
    score: $('score'),
    time: $('time'),
    lap: $('lap'),
    position: $('position'),
    bootLit: $('bootLit'),
    nitroBtn: $('nitroBtn'),
    gaugeSvg: $('gaugeSvg'),
    overlay: $('overlay'),
    title: $('overlayTitle'),
    text: $('overlayText'),
    start: $('startBtn'),
    pause: $('pauseBtn'),
    toast: $('toast')
  };

  // ===== SPEEDOMETER GAUGE =====
  let needleEl = null;
  let speedTextEl = null;

  function polar(cx, cy, r, deg) {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function arcPath(cx, cy, r, startDeg, endDeg) {
    const s = polar(cx, cy, r, startDeg);
    const e = polar(cx, cy, r, endDeg);
    const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
  }

  function initGauge() {
    const ns = 'http://www.w3.org/2000/svg';
    const el = (tag, attrs = {}) => {
      const n = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      return n;
    };

    const svg = ui.gaugeSvg;
    svg.innerHTML = '';

    const defs = el('defs');
    const bgGrad = el('radialGradient', { id: 'gBg', cx: '50%', cy: '45%', r: '58%' });
    bgGrad.append(
      el('stop', { offset: '0%', 'stop-color': '#182b44' }),
      el('stop', { offset: '75%', 'stop-color': '#0b1626' }),
      el('stop', { offset: '100%', 'stop-color': '#050b14' })
    );
    const rimGrad = el('linearGradient', { id: 'gRim', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    rimGrad.append(
      el('stop', { offset: '0%', 'stop-color': '#a6bbd4' }),
      el('stop', { offset: '50%', 'stop-color': '#425975' }),
      el('stop', { offset: '100%', 'stop-color': '#152336' })
    );
    defs.append(bgGrad, rimGrad);
    svg.appendChild(defs);

    svg.appendChild(el('circle', { cx: 100, cy: 100, r: 95, fill: 'url(#gRim)' }));
    svg.appendChild(el('circle', { cx: 100, cy: 100, r: 88, fill: '#081220', stroke: '#4d6580', 'stroke-width': 2 }));
    svg.appendChild(el('circle', { cx: 100, cy: 100, r: 84, fill: 'url(#gBg)' }));

    svg.appendChild(el('path', {
      d: arcPath(100, 100, 76, 135, 333),
      fill: 'none', stroke: '#3c90e8', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: '0.88'
    }));
    svg.appendChild(el('path', {
      d: arcPath(100, 100, 76, 333, 405),
      fill: 'none', stroke: '#ff3b30', 'stroke-width': 4.5, 'stroke-linecap': 'round'
    }));

    for (let i = 0; i <= 30; i++) {
      const deg = 135 + (i / 30) * 270;
      const isMajor = i % 6 === 0;
      const isMid = i % 3 === 0;
      const rOut = 79;
      const rIn = isMajor ? 68 : isMid ? 72 : 74.5;
      const p1 = polar(100, 100, rIn, deg);
      const p2 = polar(100, 100, rOut, deg);
      svg.appendChild(el('line', {
        x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
        stroke: i >= 22 ? '#ff4a40' : '#dbe8fa',
        'stroke-width': isMajor ? 2.4 : 1.3,
        'stroke-linecap': 'round'
      }));
    }

    [0, 60, 120, 180, 240, 300].forEach(val => {
      const deg = 135 + (val / 300) * 270;
      const p = polar(100, 100, 56, deg);
      const t = el('text', {
        x: p.x, y: p.y + 4,
        fill: '#e6effc',
        'font-family': 'Rajdhani, sans-serif',
        'font-weight': '700',
        'font-size': '13',
        'text-anchor': 'middle'
      });
      t.textContent = val;
      svg.appendChild(t);
    });

    speedTextEl = el('text', {
      x: 100, y: 138,
      fill: '#ffffff',
      'font-family': 'Rajdhani, sans-serif',
      'font-weight': '700',
      'font-size': '34',
      'text-anchor': 'middle'
    });
    speedTextEl.textContent = '142';
    svg.appendChild(speedTextEl);

    const unit = el('text', {
      x: 100, y: 155,
      fill: '#b9cae0',
      'font-family': 'Rajdhani, sans-serif',
      'font-weight': '700',
      'font-size': '13',
      'letter-spacing': '1',
      'text-anchor': 'middle'
    });
    unit.textContent = 'KM/H';
    svg.appendChild(unit);

    needleEl = el('g', { transform: 'rotate(0 100 100)' });
    needleEl.appendChild(el('polygon', {
      points: '97.8,102 100,32 102.2,102',
      fill: '#ff3b30'
    }));
    needleEl.appendChild(el('circle', {
      cx: 100, cy: 100, r: 7, fill: '#1e3048', stroke: '#9ab4cf', 'stroke-width': 2
    }));
    svg.appendChild(needleEl);
  }

  function updateGauge(spd) {
    const clamped = Math.max(0, Math.min(300, spd));
    const angle = -135 + (clamped / 300) * 270;
    if (needleEl) needleEl.setAttribute('transform', `rotate(${angle.toFixed(1)} 100 100)`);
    if (speedTextEl) speedTextEl.textContent = Math.round(clamped);
  }

  initGauge();

  // ===== SELF-CONTAINED WEB AUDIO SOUND ENGINE =====
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.engineGain = null;
      this.engineOsc1 = null;
      this.engineOsc2 = null;
      this.engineFilter = null;
      this.nitroGain = null;
      this.nitroFilter = null;
      this.ready = false;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);

        // Engine loop (dual detuned oscillators + warm lowpass)
        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.value = 180;
        this.engineFilter.Q.value = 2.2;

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;

        this.engineOsc1 = this.ctx.createOscillator();
        this.engineOsc1.type = 'sawtooth';
        this.engineOsc1.frequency.value = 52;

        this.engineOsc2 = this.ctx.createOscillator();
        this.engineOsc2.type = 'triangle';
        this.engineOsc2.frequency.value = 104;

        this.engineOsc1.connect(this.engineFilter);
        this.engineOsc2.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.master);

        this.engineOsc1.start();
        this.engineOsc2.start();

        // Nitro boost loop (filtered noise jet roar)
        const bufSize = this.ctx.sampleRate * 1.5;
        const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = noiseBuf;
        noiseSrc.loop = true;

        this.nitroFilter = this.ctx.createBiquadFilter();
        this.nitroFilter.type = 'bandpass';
        this.nitroFilter.frequency.value = 650;
        this.nitroFilter.Q.value = 1.4;

        this.nitroGain = this.ctx.createGain();
        this.nitroGain.gain.value = 0;

        noiseSrc.connect(this.nitroFilter);
        this.nitroFilter.connect(this.nitroGain);
        this.nitroGain.connect(this.master);
        noiseSrc.start();

        this.ready = true;
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    updateDrive(spd, boosting, active) {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      if (!active) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
        this.nitroGain.gain.setTargetAtTime(0, now, 0.06);
        return;
      }
      const norm = Math.max(0, Math.min(1, (spd - 100) / 180));
      const baseFreq = 46 + norm * 78 + (boosting ? 18 : 0);
      this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(160 + norm * 380 + (boosting ? 160 : 0), now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.16 + norm * 0.10, now, 0.06);

      this.nitroGain.gain.setTargetAtTime(boosting ? 0.28 : 0, now, 0.05);
      if (boosting) {
        this.nitroFilter.frequency.setTargetAtTime(750 + norm * 500, now, 0.08);
      }
    }

    playCoin() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const notes = [987.77, 1318.51]; // B5 -> E6 bright arcade coin chime
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.065);
        g.gain.setValueAtTime(0.001, now + idx * 0.065);
        g.gain.linearRampToValueAtTime(0.28, now + idx * 0.065 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.24);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now + idx * 0.065);
        osc.stop(now + idx * 0.065 + 0.26);
      });
    }

    playCrash() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;

      // 1. Heavy low-end impact thud
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(160, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + 0.45);
      subGain.gain.setValueAtTime(0.75, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      sub.connect(subGain);
      subGain.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.5);

      // 2. Metallic crunch / debris noise burst
      const dur = 0.6;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.18));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + dur);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.7, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      noise.start(now);

      // 3. Sharp metallic clang
      [540, 820].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.18);
        g.gain.setValueAtTime(0.18 / (i + 1), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.22);
      });
    }

    playZombieHit() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  const sound = new SoundEngine();

  // ===== THREE.JS 3D SCENE =====
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x284d17);
  scene.fog = new THREE.Fog(0x284d17, 55, 115);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 160);
  const baseCamPos = new THREE.Vector3(0, 14.0, 13.5);
  const baseCamLook = new THREE.Vector3(0, 0.2, -12.0);
  camera.position.copy(baseCamPos);
  camera.lookAt(baseCamLook);

  function resizeRenderer() {
    const rect = trackWrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setSize(rect.width, rect.height, false);
    const aspect = rect.width / rect.height;
    camera.aspect = aspect;
    camera.fov = aspect > 0.72 ? 38 : 45;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resizeRenderer);
  ro.observe(trackWrap);
  resizeRenderer();

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xd9eeff, 0x2c5718, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff6e0, 2.2);
  sunLight.position.set(-14, 28, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 90;
  sunLight.shadow.camera.left = -18;
  sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 42;
  sunLight.shadow.camera.bottom = -18;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // ===== PROCEDURAL TEXTURES FOR ROAD, KERBS & GRASS =====
  function makeAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#2d3136';
    x.fillRect(0, 0, 512, 512);

    // Subtle tire wear lanes
    x.fillStyle = 'rgba(0,0,0,0.16)';
    x.fillRect(92, 0, 74, 512);
    x.fillRect(346, 0, 74, 512);

    // Asphalt grain
    for (let i = 0; i < 4000; i++) {
      const px = Math.random() * 512;
      const py = Math.random() * 512;
      x.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
      x.fillRect(px, py, 2, 2);
    }

    // Center dashed white line
    x.fillStyle = '#f2f1ea';
    x.fillRect(249, 24, 14, 190);
    x.fillRect(249, 280, 14, 190);

    // Subtle edge lines
    x.fillStyle = 'rgba(255,255,255,0.22)';
    x.fillRect(10, 0, 5, 512);
    x.fillRect(497, 0, 5, 512);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 14);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeKerbTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#d93627';
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#f3f1eb';
    x.fillRect(0, 64, 64, 64);
    // 3D bevel shading
    const g = x.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.28)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0.22)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 128);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 46);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#386e1e';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const px = Math.random() * 256;
      const py = Math.random() * 256;
      x.fillStyle = i % 3 === 0 ? 'rgba(20,52,10,0.25)' : 'rgba(110,170,54,0.22)';
      x.fillRect(px, py, 3, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 26);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const asphaltTex = makeAsphaltTexture();
  const kerbTex = makeKerbTexture();
  const grassTex = makeGrassTexture();

  // Road, kerbs & grass meshes
  const ROAD_W = 8.4;
  const TRACK_LEN = 140;

  const grassGeo = new THREE.PlaneGeometry(70, TRACK_LEN);
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 });
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.rotation.x = -Math.PI / 2;
  grassMesh.position.set(0, -0.02, -45);
  grassMesh.receiveShadow = true;
  scene.add(grassMesh);

  const roadGeo = new THREE.PlaneGeometry(ROAD_W, TRACK_LEN);
  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.78, metalness: 0.05 });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, -45);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  const kerbGeo = new THREE.BoxGeometry(0.55, 0.14, TRACK_LEN);
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.65 });
  const kerbL = new THREE.Mesh(kerbGeo, kerbMat);
  kerbL.position.set(-ROAD_W / 2 - 0.25, 0.05, -45);
  kerbL.receiveShadow = true;
  const kerbR = new THREE.Mesh(kerbGeo, kerbMat);
  kerbR.position.set(ROAD_W / 2 + 0.25, 0.05, -45);
  kerbR.receiveShadow = true;
  scene.add(kerbL, kerbR);

  // Checkered Start / Finish line on asphalt
  function createStartLine() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const x = c.getContext('2d');
    const cols = 16;
    const rows = 3;
    const cw = 512 / cols;
    const ch = 96 / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        x.fillStyle = (r + col) % 2 === 0 ? '#f3f2ec' : '#14171c';
        x.fillRect(col * cw, r * ch, cw, ch);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 1.35), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0.012, -4.5);
    mesh.receiveShadow = true;
    return mesh;
  }
  const startLine = createStartLine();
  scene.add(startLine);

  // ===== WEATHER SYSTEMS (SNOW, HEAVY RAIN, METEORS, DROUGHT ZOMBIE) =====
  let weatherPhase = 0; // 0: Sunny, 1: Snowstorm, 2: Heavy Rain, 3: Meteor Shower, 4: Drought Zombie
  let lastNotifiedPhase = 0;
  let lightningTimer = 0;
  let meteorTimer = 0;
  let zombieTimer = 0;

  const weatherPresets = [
    { name: '☀️ CUACA CERAH', bg: 0x284d17, fog: 0x284d17, grassTint: 0xffffff, sunCol: 0xfff6e0, sunInt: 2.2, hemiInt: 0.85, roadRough: 0.78, roadMetal: 0.05 },
    { name: '❄️ BADAI SALJU!', bg: 0x8ea6be, fog: 0x9cb3c9, grassTint: 0xdbeafe, sunCol: 0xdbeafe, sunInt: 1.45, hemiInt: 1.05, roadRough: 0.65, roadMetal: 0.08 },
    { name: '⛈️ HUJAN LEBAT!', bg: 0x152236, fog: 0x1a2840, grassTint: 0x8aa899, sunCol: 0x9ab4d6, sunInt: 0.95, hemiInt: 0.55, roadRough: 0.25, roadMetal: 0.28 },
    { name: '☄️ HUJAN METEOR!', bg: 0x140d28, fog: 0x1c1136, grassTint: 0x9b8098, sunCol: 0xffa463, sunInt: 1.25, hemiInt: 0.52, roadRough: 0.60, roadMetal: 0.12 },
    { name: '☣️ KEMARAU WABAH ZOMBIE!', bg: 0x5c3c1e, fog: 0x734b24, grassTint: 0xc2934c, sunCol: 0xffb366, sunInt: 2.45, hemiInt: 0.65, roadRough: 0.92, roadMetal: 0.02 }
  ];
  const targetBgColor = new THREE.Color(weatherPresets[0].bg);
  const targetFogColor = new THREE.Color(weatherPresets[0].fog);
  const targetSunColor = new THREE.Color(weatherPresets[0].sunCol);
  const targetGrassTint = new THREE.Color(weatherPresets[0].grassTint);

  // 1. Snowstorm Points
  const SNOW_COUNT = 420;
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 30;
    snowPos[i * 3 + 1] = Math.random() * 18;
    snowPos[i * 3 + 2] = -45 + Math.random() * 58;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.26,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });
  const snowSystem = new THREE.Points(snowGeo, snowMat);
  snowSystem.visible = false;
  scene.add(snowSystem);

  // 2. Heavy Rain LineSegments
  const RAIN_COUNT = 300;
  const rainPos = new Float32Array(RAIN_COUNT * 6);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const rx = (Math.random() - 0.5) * 28;
    const ry = Math.random() * 18;
    const rz = -42 + Math.random() * 55;
    rainPos[i * 6] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.14;
    rainPos[i * 6 + 4] = ry - 1.15;
    rainPos[i * 6 + 5] = rz + 0.25;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xaad4ff,
    transparent: true,
    opacity: 0.55
  });
  const rainSystem = new THREE.LineSegments(rainGeo, rainMat);
  rainSystem.visible = false;
  scene.add(rainSystem);

  // 3. Falling Meteors
  const meteors = [];
  const meteorGeo = new THREE.DodecahedronGeometry(0.45, 0);
  const meteorTailGeo = new THREE.ConeGeometry(0.42, 3.2, 8);
  function spawnMeteor() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      meteorGeo,
      new THREE.MeshStandardMaterial({
        color: 0xff6a1a,
        emissive: 0xff4500,
        emissiveIntensity: 2.5,
        roughness: 0.4
      })
    );
    const tail = new THREE.Mesh(
      meteorTailGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffae42,
        transparent: true,
        opacity: 0.72
      })
    );
    tail.position.set(0.65, 1.35, -0.45);
    tail.rotation.set(-0.32, 0, -0.45);
    g.add(core, tail);

    const side = Math.random() < 0.5 ? -1 : 1;
    const startX = side * (6 + Math.random() * 12);
    const startY = 18 + Math.random() * 6;
    const startZ = -18 - Math.random() * 36;
    g.position.set(startX, startY, startZ);
    scene.add(g);

    meteors.push({
      mesh: g,
      vx: -side * (8 + Math.random() * 6),
      vy: -(18 + Math.random() * 8),
      vz: 4 + Math.random() * 5
    });
  }

  // 4. Drought Dust & Articulated 3D Zombies
  const DUST_COUNT = 260;
  const dustPos = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 28;
    dustPos[i * 3 + 1] = 0.2 + Math.random() * 8;
    dustPos[i * 3 + 2] = -42 + Math.random() * 54;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xd9a76a,
    size: 0.28,
    transparent: true,
    opacity: 0.45,
    depthWrite: false
  });
  const dustSystem = new THREE.Points(dustGeo, dustMat);
  dustSystem.visible = false;
  scene.add(dustSystem);

  const zombies = [];
  const zSkinMat = new THREE.MeshStandardMaterial({ color: 0x73915e, roughness: 0.78 });
  const zClothMat = new THREE.MeshStandardMaterial({ color: 0x3b352f, roughness: 0.9 });
  const zPantsMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.9 });
  const zEyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });

  function createZombieMesh() {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.70, 0.30), zClothMat);
    torso.position.y = 1.05;
    torso.rotation.x = 0.15;
    torso.castShadow = true;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), zSkinMat);
    head.position.set(0, 1.58, 0.08);
    head.rotation.z = (Math.random() - 0.5) * 0.22;
    head.castShadow = true;

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.04), zEyeMat);
    eyeL.position.set(-0.09, 1.60, 0.27);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.04), zEyeMat);
    eyeR.position.set(0.09, 1.60, 0.27);

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.56), zSkinMat);
    armL.position.set(-0.34, 1.25, 0.26);
    armL.castShadow = true;
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.56), zSkinMat);
    armR.position.set(0.34, 1.25, 0.26);
    armR.castShadow = true;

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.70, 0.22), zPantsMat);
    legL.position.set(-0.14, 0.35, 0);
    legL.castShadow = true;
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.70, 0.22), zPantsMat);
    legR.position.set(0.14, 0.35, 0);
    legR.castShadow = true;

    g.add(torso, head, eyeL, eyeR, armL, armR, legL, legR);
    return { g, armL, armR, legL, legR };
  }

  function spawnZombie(onRoad = true) {
    const parts = createZombieMesh();
    const x = onRoad
      ? (Math.random() * 2 - 1) * 2.8
      : (Math.random() < 0.5 ? -1 : 1) * (ROAD_W / 2 + 1.2 + Math.random() * 3.5);
    const z = -60 - Math.random() * 10;
    parts.g.position.set(x, 0, z);
    parts.g.scale.setScalar(0.95);
    worldGroup.add(parts.g);

    zombies.push({
      mesh: parts.g,
      parts,
      x,
      z,
      onRoad,
      hit: false,
      vy: 0,
      vx: 0,
      swaySeed: Math.random() * Math.PI * 2,
      walkPhase: Math.random() * Math.PI * 2
    });
  }

  function updateWeather(dt, worldSpeed) {
    const preset = weatherPresets[weatherPhase];
    targetBgColor.setHex(preset.bg);
    targetFogColor.setHex(preset.fog);
    targetSunColor.setHex(preset.sunCol);
    targetGrassTint.setHex(preset.grassTint);

    const k = Math.min(1, dt * 2.0);
    scene.background.lerp(targetBgColor, k);
    scene.fog.color.lerp(targetFogColor, k);
    sunLight.color.lerp(targetSunColor, k);
    grassMat.color.lerp(targetGrassTint, k);
    sunLight.intensity += (preset.sunInt - sunLight.intensity) * k;
    hemiLight.intensity += (preset.hemiInt - hemiLight.intensity) * k;
    roadMat.roughness += (preset.roadRough - roadMat.roughness) * k;
    roadMat.metalness += (preset.roadMetal - roadMat.metalness) * k;

    // Snowstorm animation
    snowSystem.visible = weatherPhase === 1;
    if (snowSystem.visible) {
      const pos = snowGeo.attributes.position.array;
      for (let i = 0; i < SNOW_COUNT; i++) {
        pos[i * 3] -= (3.2 + Math.sin(i + elapsed * 2) * 1.1) * dt;
        pos[i * 3 + 1] -= (5.5 + (i % 3)) * dt;
        pos[i * 3 + 2] += worldSpeed * 0.55 * dt;
        if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 17;
        if (pos[i * 3] < -15) pos[i * 3] = 15;
        if (pos[i * 3 + 2] > 12) pos[i * 3 + 2] = -46;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }

    // Heavy rain + lightning animation
    rainSystem.visible = weatherPhase === 2;
    if (rainSystem.visible) {
      const pos = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const idx = i * 6;
        const dy = -34 * dt;
        const dx = -4.2 * dt;
        const dz = worldSpeed * 0.65 * dt;
        pos[idx] += dx;
        pos[idx + 1] += dy;
        pos[idx + 2] += dz;
        pos[idx + 3] += dx;
        pos[idx + 4] += dy;
        pos[idx + 5] += dz;
        if (pos[idx + 1] < 0) {
          const rx = (Math.random() - 0.5) * 28;
          const ry = 16 + Math.random() * 3;
          const rz = -42 + Math.random() * 52;
          pos[idx] = rx;
          pos[idx + 1] = ry;
          pos[idx + 2] = rz;
          pos[idx + 3] = rx - 0.14;
          pos[idx + 4] = ry - 1.15;
          pos[idx + 5] = rz + 0.25;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;

      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        sunLight.intensity = 5.5;
        scene.background.setHex(0x4b638a);
        lightningTimer = 2.4 + Math.random() * 3.5;
      }
    }

    // Meteor shower animation
    if (weatherPhase === 3) {
      meteorTimer -= dt;
      if (meteorTimer <= 0) {
        spawnMeteor();
        meteorTimer = 0.45 + Math.random() * 0.65;
      }
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.mesh.position.x += m.vx * dt;
      m.mesh.position.y += m.vy * dt;
      m.mesh.position.z += (m.vz + worldSpeed * 0.35) * dt;
      m.mesh.children[0].rotation.x += 5 * dt;
      m.mesh.children[0].rotation.y += 4 * dt;
      if (m.mesh.position.y < -0.5) {
        scene.remove(m.mesh);
        meteors.splice(i, 1);
      }
    }

    // Drought dust & Zombie outbreak animation
    dustSystem.visible = weatherPhase === 4;
    if (dustSystem.visible) {
      const pos = dustGeo.attributes.position.array;
      for (let i = 0; i < DUST_COUNT; i++) {
        pos[i * 3] += (2.8 + Math.sin(i + elapsed) * 0.8) * dt;
        pos[i * 3 + 1] += Math.sin(elapsed * 2 + i) * 0.4 * dt;
        pos[i * 3 + 2] += worldSpeed * 0.55 * dt;
        if (pos[i * 3] > 14) pos[i * 3] = -14;
        if (pos[i * 3 + 2] > 12) pos[i * 3 + 2] = -44;
      }
      dustGeo.attributes.position.needsUpdate = true;

      zombieTimer -= dt;
      if (zombieTimer <= 0) {
        spawnZombie(Math.random() < 0.65);
        zombieTimer = 0.55 + Math.random() * 0.55;
      }
    }

    for (let i = zombies.length - 1; i >= 0; i--) {
      const zb = zombies[i];
      if (zb.hit) {
        zb.mesh.position.x += zb.vx * dt;
        zb.mesh.position.y += zb.vy * dt;
        zb.vy -= 26 * dt;
        zb.mesh.position.z += worldSpeed * 0.4 * dt;
        zb.mesh.rotation.x += 9 * dt;
        zb.mesh.rotation.z += 7 * dt;
        if (zb.mesh.position.y < -2 || zb.mesh.position.z > 14) {
          worldGroup.remove(zb.mesh);
          zombies.splice(i, 1);
        }
        continue;
      }

      zb.walkPhase += dt * 7.5;
      zb.z += (worldSpeed - 1.6) * dt;
      if (zb.onRoad) {
        zb.x += Math.sin(elapsed * 2.2 + zb.swaySeed) * 0.9 * dt;
        zb.x = Math.max(-MAX_ROAD_X, Math.min(MAX_ROAD_X, zb.x));
      }
      zb.mesh.position.set(zb.x, Math.abs(Math.sin(zb.walkPhase)) * 0.06, zb.z);
      zb.parts.legL.rotation.x = Math.sin(zb.walkPhase) * 0.55;
      zb.parts.legR.rotation.x = -Math.sin(zb.walkPhase) * 0.55;
      zb.parts.armL.rotation.x = Math.sin(zb.walkPhase * 0.5) * 0.15;
      zb.parts.armR.rotation.x = -Math.sin(zb.walkPhase * 0.5) * 0.15;

      if (zb.onRoad && Math.abs(zb.x - playerX) < 1.15 && Math.abs(zb.z - PLAYER_Z) < 1.95) {
        zb.hit = true;
        zb.vy = 10 + Math.random() * 4;
        zb.vx = (zb.x >= playerX ? 1 : -1) * (4 + Math.random() * 4);
        score += 150;
        sound.playZombieHit();
        showToast('+150 ZOMBIE HIT!');
      } else if (zb.z > 12) {
        worldGroup.remove(zb.mesh);
        zombies.splice(i, 1);
      }
    }
  }
  // ===== 3D ROADSIDE SIGNS =====
  function createSpeedRushSign() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 })
    );
    pole.position.y = 1.1;
    pole.castShadow = true;
    g.add(pole);

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#182b44';
    x.fillRect(0, 0, 128, 128);
    x.strokeStyle = '#cbd5e1';
    x.lineWidth = 8;
    x.strokeRect(4, 4, 120, 120);
    x.strokeStyle = '#ff6b4a';
    x.lineWidth = 6;
    x.beginPath();
    x.arc(64, 46, 22, Math.PI, 0);
    x.stroke();
    x.fillStyle = '#ffffff';
    x.font = 'bold 24px Rajdhani, sans-serif';
    x.textAlign = 'center';
    x.fillText('BYPASS', 64, 88);
    x.fillStyle = '#f87171';
    x.fillText('JUANDA', 64, 114);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.3, 0.1),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
    );
    board.position.y = 2.0;
    board.rotation.y = 0.28;
    board.castShadow = true;
    g.add(board);
    return g;
  }

  function createTurnSign() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.08, 2.0, 8),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 })
    );
    pole.position.y = 1.0;
    pole.castShadow = true;
    g.add(pole);

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#facc15';
    x.fillRect(0, 0, 128, 128);
    x.strokeStyle = '#1f2937';
    x.lineWidth = 10;
    x.strokeRect(5, 5, 118, 118);
    x.save();
    x.translate(64, 64);
    x.rotate(-Math.PI / 4);
    x.strokeStyle = '#111827';
    x.lineWidth = 12;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-10, 26);
    x.lineTo(-10, -4);
    x.lineTo(16, -18);
    x.stroke();
    x.fillStyle = '#111827';
    x.beginPath();
    x.moveTo(26, -24);
    x.lineTo(4, -28);
    x.lineTo(16, -6);
    x.closePath();
    x.fill();
    x.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 1.0, 0.08),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
    );
    board.position.y = 1.85;
    board.rotation.z = Math.PI / 4;
    board.rotation.y = -0.2;
    board.castShadow = true;
    g.add(board);
    return g;
  }

  // ===== STANDALONE GLB ASSET LOADER (WITH FALLBACK) =====
  const loader = new GLTFLoader();
  const templates = {
    car: null,
    treeLush: null,
    treePalm: null,
    rock: null,
    coin: null
  };

  function enableShadows(root) {
    root.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return root;
  }

  function loadGLB(url) {
    return new Promise((resolve, reject) => {
      loader.load(url, gltf => resolve(enableShadows(gltf.scene)), undefined, reject);
    });
  }

  function makeFallbackCar() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.65, 4.1),
      new THREE.MeshStandardMaterial({ color: 0xd91f1a, metalness: 0.6, roughness: 0.25 })
    );
    body.name = 'Body';
    body.position.y = 0.48;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.42, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xd91f1a, metalness: 0.6, roughness: 0.25 })
    );
    roof.name = 'Roof';
    roof.position.set(0, 0.96, 0.1);
    g.add(body, roof);
    return enableShadows(g);
  }

  function makeFallbackTree() {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x573316, roughness: 0.9 })
    );
    trunk.position.y = 0.7;
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.1, 1),
      new THREE.MeshStandardMaterial({ color: 0x357b1b, roughness: 0.8 })
    );
    crown.position.y = 1.9;
    g.add(trunk, crown);
    return enableShadows(g);
  }

  function cloneCar(hexColor, stripeHex = null, hasSpoiler = false) {
    const car = templates.car.clone(true);
    car.traverse(obj => {
      if (!obj.isMesh) return;
      obj.material = obj.material.clone();
      if (obj.name === 'Body' || obj.name === 'Roof') {
        obj.material.color.set(hexColor);
      } else if (obj.name === 'Stripes') {
        if (stripeHex) {
          obj.visible = true;
          obj.material.color.set(stripeHex);
        } else {
          obj.visible = false;
        }
      } else if (obj.name === 'Spoiler') {
        obj.visible = hasSpoiler;
      }
    });
    car.scale.setScalar(0.84);
    return car;
  }

  // ===== SCENE ENTITIES =====
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  let playerCar = null;
  let speedSign = createSpeedRushSign();
  let turnSign = createTurnSign();
  worldGroup.add(speedSign, turnSign);

  const roadsideProps = [];
  const traffic = [];
  const coins = [];
  const smokeParticles = [];

  const carPalette = [
    { color: '#1b222a', stripe: null },
    { color: '#c82020', stripe: null },
    { color: '#e9edf2', stripe: '#1a5cc8' },
    { color: '#135ec4', stripe: '#ffffff' },
    { color: '#f2b81d', stripe: null },
    { color: '#279e6b', stripe: '#ffffff' }
  ];

  function populateRoadside() {
    roadsideProps.forEach(p => worldGroup.remove(p.mesh));
    roadsideProps.length = 0;

    for (let i = 0; i < 34; i++) {
      const z = 8 - i * 3.1;
      const isRight = i % 2 === 1;
      const laneOffset = ROAD_W / 2 + 1.55 + ((i * 17) % 10) * 0.35;
      const x = isRight ? laneOffset : -laneOffset;

      let mesh;
      if (i === 4 || i === 18) {
        mesh = templates.treePalm.clone(true);
        mesh.scale.setScalar(0.95);
      } else if (i % 5 === 0) {
        mesh = templates.rock.clone(true);
        mesh.scale.setScalar(0.75 + (i % 3) * 0.22);
        mesh.rotation.y = i * 1.1;
      } else {
        mesh = templates.treeLush.clone(true);
        mesh.scale.setScalar(0.78 + (i % 4) * 0.16);
        mesh.rotation.y = i * 0.9;
      }
      mesh.position.set(x, 0, z);
      worldGroup.add(mesh);
      roadsideProps.push({ mesh, z, x });
    }

    speedSign.position.set(-ROAD_W / 2 - 1.75, 0, -14);
    turnSign.position.set(ROAD_W / 2 + 1.45, 0, -3);
  }

  function spawnShowcaseEntities() {
    traffic.forEach(t => worldGroup.remove(t.mesh));
    traffic.length = 0;
    coins.forEach(c => worldGroup.remove(c.mesh));
    coins.length = 0;

    const showcase = [
      { x: -1.9, z: -38, color: '#1b222a', stripe: null, v: 18 },
      { x: 1.9, z: -31, color: '#c82020', stripe: null, v: 20 },
      { x: -2.0, z: -24, color: '#e9edf2', stripe: '#1a5cc8', v: 19 },
      { x: 1.9, z: -17, color: '#135ec4', stripe: '#ffffff', v: 21 },
      { x: -2.0, z: -10, color: '#f2b81d', stripe: null, v: 18 }
    ];
    for (const s of showcase) {
      const mesh = cloneCar(s.color, s.stripe, false);
      mesh.position.set(s.x, 0, s.z);
      worldGroup.add(mesh);
      traffic.push({ mesh, x: s.x, z: s.z, v: s.v });
    }

    const coinSpots = [
      { x: 2.5, z: -22 },
      { x: 2.4, z: -5 }
    ];
    for (const cs of coinSpots) {
      const mesh = templates.coin.clone(true);
      mesh.position.set(cs.x, 0.75, cs.z);
      mesh.scale.setScalar(0.85);
      worldGroup.add(mesh);
      coins.push({ mesh, x: cs.x, z: cs.z });
    }
  }

  // ===== GAME STATE & PHYSICS =====
  let state = 'loading';
  let last = 0;
  let elapsed = 45;
  let score = 1250;
  let lap = 1;
  let nitro = 100;
  let speed = 142;
  let displaySpeed = 142;
  let playerX = 0.25;
  let targetX = 0.25;
  let playerVx = 0;
  let spawnTimer = 0.4;
  let coinTimer = 1.0;
  let toastTimer = 0;
  let shake = 0;
  let keys = {};
  let touchNitro = false;

  let activePointerId = null;
  let pointerStartX = 0;
  let pointerLastX = 0;
  let pointerMoved = false;
  let touchHoldDir = 0;

  const MAX_ROAD_X = 3.15;
  const PLAYER_Z = -1.5;

  function reset() {
    sound.unlock();
    elapsed = 0;
    score = 0;
    lap = 1;
    nitro = 100;
    speed = 142;
    displaySpeed = 142;
    playerX = 0.25;
    targetX = 0.25;
    playerVx = 0;
    spawnTimer = 0.4;
    coinTimer = 0.9;
    shake = 0;

    traffic.forEach(t => worldGroup.remove(t.mesh));
    traffic.length = 0;
    coins.forEach(c => worldGroup.remove(c.mesh));
    coins.length = 0;
    smokeParticles.forEach(p => worldGroup.remove(p.mesh));
    smokeParticles.length = 0;
    meteors.forEach(m => scene.remove(m.mesh));
    meteors.length = 0;
    zombies.forEach(zb => worldGroup.remove(zb.mesh));
    zombies.length = 0;

    weatherPhase = 0;
    lastNotifiedPhase = 0;
    lightningTimer = 1.5;
    meteorTimer = 0.4;
    zombieTimer = 0.4;
    snowSystem.visible = false;
    rainSystem.visible = false;
    dustSystem.visible = false;
    grassMat.color.setHex(weatherPresets[0].grassTint);
    scene.background.setHex(weatherPresets[0].bg);
    scene.fog.color.setHex(weatherPresets[0].fog);
    sunLight.color.setHex(weatherPresets[0].sunCol);
    sunLight.intensity = weatherPresets[0].sunInt;
    hemiLight.intensity = weatherPresets[0].hemiInt;
    roadMat.roughness = weatherPresets[0].roadRough;
    roadMat.metalness = weatherPresets[0].roadMetal;

    if (playerCar) {
      playerCar.position.set(playerX, 0, PLAYER_Z);
      playerCar.rotation.set(0, 0, 0);
    }
    startLine.position.z = -4.5;
    startLine.visible = true;

    state = 'running';
    ui.overlay.classList.remove('intro');
    ui.overlay.classList.add('hidden');
    syncHud();
  }

  function syncHud() {
    ui.score.textContent = Math.floor(score).toLocaleString('id-ID');
    const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const secs = String(Math.floor(elapsed % 60)).padStart(2, '0');
    ui.time.textContent = `${mins}:${secs}`;
    ui.lap.textContent = `${lap} / ∞`;
    updateGauge(displaySpeed);

    const clipRight = Math.max(0, Math.min(100, 100 - nitro));
    ui.bootLit.style.clipPath = `inset(0 ${clipRight.toFixed(1)}% 0 0)`;

    if (state === 'ready' || state === 'loading') {
      ui.position.innerHTML = '3 <small>/ 6</small>';
    } else {
      const behind = traffic.filter(t => t.z > PLAYER_Z).length;
      const pos = Math.max(1, Math.min(6, 6 - behind - Math.min(5, Math.floor(score / 600))));
      ui.position.innerHTML = `${pos} <small>/ 6</small>`;
    }
  }

  function makeSmokeTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    g.addColorStop(0.35, 'rgba(240, 246, 252, 0.45)');
    g.addColorStop(0.7, 'rgba(225, 235, 245, 0.14)');
    g.addColorStop(1, 'rgba(225, 235, 245, 0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const smokeTex = makeSmokeTexture();
  let smokeTimer = 0;

  function spawnSmoke(x, z, isNitro) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: isNitro ? 0x5cd6ff : 0xedf3f8,
      transparent: true,
      opacity: isNitro ? 0.52 : 0.30,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, 0.24, z);
    const baseScale = isNitro ? 0.62 : 0.50;
    sprite.scale.set(baseScale, baseScale, 1);
    worldGroup.add(sprite);
    smokeParticles.push({
      mesh: sprite,
      life: 0.55,
      maxLife: 0.55,
      baseScale,
      driftX: (Math.random() - 0.5) * 0.45,
      maxOpacity: isNitro ? 0.52 : 0.30
    });
  }

  function update(dt) {
    if (state !== 'running') {
      sound.updateDrive(0, false, false);
      // Gentle coin rotation even in showcase mode
      coins.forEach(c => {
        c.mesh.rotation.y += dt * 2.2;
      });
      return;
    }

    elapsed += dt;
    const boosting = (keys.Space || touchNitro) && nitro > 0;
    ui.nitroBtn.classList.toggle('active', boosting);

    const targetSpeed = boosting ? 268 : 148 + Math.min(45, elapsed * 0.35);
    speed += (targetSpeed - speed) * Math.min(1, dt * (boosting ? 3.5 : 2.2));
    displaySpeed += (speed - displaySpeed) * Math.min(1, dt * 10);
    sound.updateDrive(speed, boosting, true);

    if (boosting) {
      nitro = Math.max(0, nitro - 32 * dt);
      shake = 0.08;
    } else {
      nitro = Math.min(100, nitro + 8.5 * dt);
      shake = Math.max(0, shake - 0.4 * dt);
    }

    const worldSpeed = speed * 0.16; // units/sec
    score += dt * (boosting ? 28 : 12);

    // Change weather every 1000 score: 0 Sunny -> 1 Snowstorm -> 2 Heavy Rain -> 3 Meteor Shower -> 4 Drought Zombie
    weatherPhase = Math.floor(score / 1000) % 5;
    if (weatherPhase !== lastNotifiedPhase) {
      lastNotifiedPhase = weatherPhase;
      showToast(weatherPresets[weatherPhase].name);
    }
    updateWeather(dt, worldSpeed);

    // Scroll road & grass textures
    asphaltTex.offset.y -= worldSpeed * dt * 0.105;
    kerbTex.offset.y -= worldSpeed * dt * 0.34;
    grassTex.offset.y -= worldSpeed * dt * 0.185;

    // Scroll checkered start line once at the beginning of the race
    if (startLine.visible) {
      startLine.position.z += worldSpeed * dt;
      if (startLine.position.z > 12) startLine.visible = false;
    }

    // Move roadside trees & signs
    for (const p of roadsideProps) {
      p.z += worldSpeed * dt;
      if (p.z > 12) p.z -= 105;
      p.mesh.position.z = p.z;
    }
    speedSign.position.z += worldSpeed * dt;
    if (speedSign.position.z > 12) speedSign.position.z -= 85;
    turnSign.position.z += worldSpeed * dt;
    if (turnSign.position.z > 12) turnSign.position.z -= 85;

    // Smooth, realistic steering (keyboard + tap-hold + damped touch drag)
    const steerSpeed = 5.4;
    if (keys.ArrowLeft || keys.KeyA || touchHoldDir < 0) targetX -= steerSpeed * dt;
    if (keys.ArrowRight || keys.KeyD || touchHoldDir > 0) targetX += steerSpeed * dt;
    targetX = Math.max(-MAX_ROAD_X, Math.min(MAX_ROAD_X, targetX));

    const prevX = playerX;
    playerX += (targetX - playerX) * Math.min(1, dt * 8.5);
    playerVx = (playerX - prevX) / Math.max(dt, 0.001);

    if (playerCar) {
      playerCar.position.x = playerX;
      playerCar.rotation.y = THREE.MathUtils.clamp(-playerVx * 0.045, -0.22, 0.22);
      playerCar.rotation.z = THREE.MathUtils.clamp(-playerVx * 0.025, -0.10, 0.10);
    }

    // Camera subtly follows car + nitro shake
    camera.position.x += (playerX * 0.28 - camera.position.x) * Math.min(1, dt * 5);
    camera.position.y = baseCamPos.y + (Math.random() - 0.5) * shake;
    camera.lookAt(playerX * 0.18, baseCamLook.y, baseCamLook.z);

    // Spawn traffic
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const lanes = [-2.55, -0.85, 0.85, 2.55];
      const lx = lanes[Math.floor(Math.random() * lanes.length)];
      const blocked = traffic.some(t => t.z < -42 && Math.abs(t.x - lx) < 1.6);
      if (!blocked) {
        const style = carPalette[Math.floor(Math.random() * carPalette.length)];
        const mesh = cloneCar(style.color, style.stripe, false);
        mesh.position.set(lx, 0, -68);
        worldGroup.add(mesh);
        traffic.push({ mesh, x: lx, z: -68, v: 9 + Math.random() * 6 });
      }
      spawnTimer = Math.max(0.48, 1.05 - elapsed * 0.004);
    }

    // Spawn coins
    coinTimer -= dt;
    if (coinTimer <= 0) {
      const cx = (Math.random() * 2 - 1) * 2.6;
      const mesh = templates.coin.clone(true);
      mesh.position.set(cx, 0.75, -66);
      mesh.scale.setScalar(0.85);
      worldGroup.add(mesh);
      coins.push({ mesh, x: cx, z: -66 });
      coinTimer = 0.95 + Math.random() * 0.8;
    }

    // Move traffic & coins
    for (let i = traffic.length - 1; i >= 0; i--) {
      const t = traffic[i];
      t.z += (worldSpeed - t.v * 0.45) * dt;
      t.mesh.position.z = t.z;
      if (t.z > 14) {
        worldGroup.remove(t.mesh);
        traffic.splice(i, 1);
      }
    }

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.z += worldSpeed * dt;
      c.mesh.position.z = c.z;
      c.mesh.rotation.y += dt * 4.5;
      if (c.z > 12) {
        worldGroup.remove(c.mesh);
        coins.splice(i, 1);
      }
    }

    // Smooth continuous exhaust smoke
    smokeTimer += dt;
    const emitInterval = boosting ? 0.022 : 0.036;
    while (smokeTimer >= emitInterval) {
      smokeTimer -= emitInterval;
      spawnSmoke(playerX - 0.36 + (Math.random() - 0.5) * 0.06, PLAYER_Z + 1.82, boosting);
      spawnSmoke(playerX + 0.36 + (Math.random() - 0.5) * 0.06, PLAYER_Z + 1.82, boosting);
    }
    for (let i = smokeParticles.length - 1; i >= 0; i--) {
      const p = smokeParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        worldGroup.remove(p.mesh);
        p.mesh.material.dispose();
        smokeParticles.splice(i, 1);
        continue;
      }
      const k = p.life / p.maxLife;
      const progress = 1 - k;
      p.mesh.position.z += worldSpeed * 0.48 * dt;
      p.mesh.position.x += p.driftX * dt;
      p.mesh.position.y += 0.45 * dt;
      const s = p.baseScale * (1 + progress * 2.4);
      p.mesh.scale.set(s, s, 1);
      p.mesh.material.opacity = Math.pow(k, 1.5) * p.maxOpacity;
    }

    // Collisions
    for (const t of traffic) {
      if (Math.abs(t.x - playerX) < 1.35 && Math.abs(t.z - PLAYER_Z) < 3.05) {
        sound.playCrash();
        endGame('CRASHED!', 'Kamu menabrak kendaraan. Coba lagi dan pecahkan skor terbaikmu.');
        return;
      }
    }

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (Math.abs(c.x - playerX) < 1.35 && Math.abs(c.z - PLAYER_Z) < 1.9) {
        worldGroup.remove(c.mesh);
        coins.splice(i, 1);
        score += 250;
        nitro = Math.min(100, nitro + 16);
        sound.playCoin();
        showToast('+250 COINS');
      }
    }

    lap = Math.floor(elapsed / 45) + 1;

    syncHud();
  }

  function showToast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    toastTimer = 0.85;
  }

  function endGame(title, msg) {
    state = 'over';
    touchNitro = false;
    touchHoldDir = 0;
    ui.nitroBtn.classList.remove('active');
    ui.title.innerHTML = title.includes('COMPLETE')
      ? 'RACE<br/><span>COMPLETE!</span>'
      : 'GAME<br/><span>OVER</span>';
    ui.text.textContent = `${msg} Final score: ${Math.floor(score).toLocaleString('id-ID')}.`;
    ui.start.innerHTML = 'RACE AGAIN <span>→</span>';
    ui.overlay.classList.remove('intro', 'hidden');
  }

  function pause() {
    if (state === 'running') {
      state = 'paused';
      touchNitro = false;
      touchHoldDir = 0;
      ui.nitroBtn.classList.remove('active');
      ui.title.innerHTML = 'RACE<br/><span>PAUSED</span>';
      ui.text.textContent = 'Tarik napas. Jalanan menunggumu.';
      ui.start.innerHTML = 'RESUME RACE <span>→</span>';
      ui.overlay.classList.remove('intro', 'hidden');
    } else if (state === 'paused') {
      state = 'running';
      ui.overlay.classList.add('hidden');
    }
  }

  function frame(ts) {
    const dt = Math.min((ts - last) / 1000 || 0, 0.04);
    last = ts;
    update(dt);
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) ui.toast.classList.remove('show');
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  // ===== CONTROLS =====
  ui.start.addEventListener('click', () => {
    if (state === 'loading') return;
    if (state === 'paused') {
      pause();
      return;
    }
    reset();
  });
  ui.pause.addEventListener('click', pause);

  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      e.preventDefault();
    }
    keys[e.code] = true;
    if (e.code === 'KeyP' || e.code === 'Escape') pause();
    if ((e.code === 'Enter' || e.code === 'Space') && (state === 'ready' || state === 'over')) {
      reset();
    }
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
  });

  // Mobile Nitro hold (supports multi-touch alongside steering)
  ui.nitroBtn.addEventListener('pointerdown', e => {
    e.preventDefault();
    sound.unlock();
    touchNitro = true;
    if (state === 'ready') reset();
  });
  const stopNitro = () => {
    touchNitro = false;
    ui.nitroBtn.classList.remove('active');
  };
  ui.nitroBtn.addEventListener('pointerup', stopNitro);
  ui.nitroBtn.addEventListener('pointercancel', stopNitro);
  ui.nitroBtn.addEventListener('pointerleave', stopNitro);
  ui.nitroBtn.addEventListener('contextmenu', e => e.preventDefault());

  // Calibrated realistic touch drag steering + tap-hold fallback
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    sound.unlock();
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    pointerStartX = e.clientX;
    pointerLastX = e.clientX;
    pointerMoved = false;

    const r = canvas.getBoundingClientRect();
    touchHoldDir = e.clientX - r.left < r.width / 2 ? -1 : 1;
  });

  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== activePointerId || state !== 'running') return;
    e.preventDefault();
    const dx = e.clientX - pointerLastX;
    pointerLastX = e.clientX;
    if (Math.abs(e.clientX - pointerStartX) > 6) {
      pointerMoved = true;
      touchHoldDir = 0;
    }
    if (pointerMoved) {
      const r = canvas.getBoundingClientRect();
      // Full road width (~6.3 world units) maps smoothly to ~85% of canvas width
      const sensitivity = (MAX_ROAD_X * 2) / Math.max(200, r.width * 0.85);
      targetX = Math.max(-MAX_ROAD_X, Math.min(MAX_ROAD_X, targetX + dx * sensitivity));
    }
  });

  const endPointer = e => {
    if (e.pointerId !== activePointerId) return;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    activePointerId = null;
    touchHoldDir = 0;
    pointerMoved = false;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // ===== BOOTSTRAP STANDALONE GLB ASSETS =====
  async function initAssets() {
    try {
      const [car, treeLush, treePalm, rock, coin] = await Promise.all([
        loadGLB('./assets/models/gt-car.glb'),
        loadGLB('./assets/models/tree-lush.glb'),
        loadGLB('./assets/models/tree-palm.glb'),
        loadGLB('./assets/models/rock.glb'),
        loadGLB('./assets/models/coin.glb')
      ]);
      templates.car = car;
      templates.treeLush = treeLush;
      templates.treePalm = treePalm;
      templates.rock = rock;
      templates.coin = coin;
    } catch (err) {
      console.warn('GLB load fallback (e.g. file:// CORS):', err);
      templates.car = templates.car || makeFallbackCar();
      templates.treeLush = templates.treeLush || makeFallbackTree();
      templates.treePalm = templates.treePalm || makeFallbackTree();
      templates.rock = templates.rock || new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({ color: 0x7a807a, roughness: 0.9 })
      );
      templates.coin = templates.coin || new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.14, 18),
        new THREE.MeshStandardMaterial({ color: 0xf6b818, metalness: 0.8, roughness: 0.2 })
      );
    }

    playerCar = cloneCar('#d91f1a', '#ffffff', true);
    playerCar.position.set(playerX, 0, PLAYER_Z);
    worldGroup.add(playerCar);

    populateRoadside();
    spawnShowcaseEntities();

    state = 'ready';
    syncHud();
    requestAnimationFrame(frame);
  }

  initAssets();
})();
