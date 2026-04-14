import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import TWEEN from '@tweenjs/tween.js';

import { GridVertexShader, GridFragmentShader } from './shaders/gridShader.js';
import { SkyVertexShader, SkyFragmentShader } from './shaders/skyShader.js';
import { AudioBarVertexShader, AudioBarFragmentShader, PulseCoreVertexShader, PulseCoreFragmentShader } from './shaders/audioBarShader.js';
import { GeometryVertexShader, GeometryFragmentShader, ParticleVertexShader, ParticleFragmentShader } from './shaders/geometryShader.js';
import { PostProcessingVertexShader, PostProcessingFragmentShader } from './shaders/postProcessingShader.js';
import { AudioAnalyzer } from './audio/AudioAnalyzer.js';

const presets = {
  cyberpunk: {
    name: '赛博朋克',
    gridColor1: [0, 0.95, 1],
    gridColor2: [0.75, 0, 1],
    skyTop: [0.05, 0, 0.15],
    skyMid: [0.1, 0, 0.2],
    skyBot: [0.02, 0.02, 0.05],
    geoColor1: [0, 0.95, 1],
    geoColor2: [1, 0, 0.43],
    coreColor: [1, 0, 0.43],
    particleColor: [0, 0.95, 1],
    hueSpeed: 0.3
  },
  vaporwave: {
    name: '蒸汽波',
    gridColor1: [1, 0, 0.8],
    gridColor2: [0, 0.8, 1],
    skyTop: [0.3, 0, 0.5],
    skyMid: [0.5, 0.2, 0.4],
    skyBot: [0.1, 0.1, 0.3],
    geoColor1: [1, 0.6, 0.8],
    geoColor2: [0.4, 0.8, 1],
    coreColor: [1, 0.8, 0],
    particleColor: [1, 0.6, 0.8],
    hueSpeed: 0.5
  },
  industrial: {
    name: '暗黑工业',
    gridColor1: [1, 0.2, 0],
    gridColor2: [0.8, 0.8, 0.8],
    skyTop: [0.05, 0.05, 0.05],
    skyMid: [0.1, 0.1, 0.1],
    skyBot: [0.02, 0.02, 0.02],
    geoColor1: [1, 0.5, 0],
    geoColor2: [0.8, 0.8, 0.8],
    coreColor: [1, 0.2, 0],
    particleColor: [1, 0.5, 0],
    hueSpeed: 0.1
  }
};

class CyberpunkVisualizer {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.audioAnalyzer = new AudioAnalyzer();
    this.currentPreset = 'cyberpunk';
    this.colors = { ...presets.cyberpunk };
    this.time = 0;
    this.effects = {
      bloom: true,
      crt: true,
      aberration: true,
      vignette: true
    };
    this.lastAudioSource = 'demo';
    this.lastAudioFile = null;
    
    this.init();
  }

  async init() {
    this.setupScene();
    this.setupCamera();
    this.setupRenderer();
    this.setupControls();
    this.setupPostProcessing();
    
    this.createGrid();
    this.createSkyDome();
    this.createFog();
    this.createLaserFence();
    this.createAudioBars();
    this.createPulseCore();
    this.createFloatingGeometry();
    this.createParticles();
    
    this.setupEventListeners();
    this.setupUI();
    
    setTimeout(() => {
      document.getElementById('loading-screen').classList.add('hidden');
    }, 2000);
    
    this.animate();
  }

  setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a1a);
  }

  setupCamera() {
    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 8, 20);
  }

  setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.5;
    this.container.appendChild(this.renderer.domElement);
  }

  setupControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 50;
    this.controls.maxPolarAngle = Math.PI / 2.1;
  }

  setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);
    
    this.postProcessingPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uBloomIntensity: { value: 2.0 },
        uCRTIntensity: { value: 1.0 },
        uAberrationIntensity: { value: 1.0 },
        uVignetteIntensity: { value: 1.0 },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uGlitchIntensity: { value: 0 },
        uGlitchSeed: { value: 0 }
      },
      vertexShader: PostProcessingVertexShader,
      fragmentShader: PostProcessingFragmentShader
    });
    this.composer.addPass(this.postProcessingPass);

    this.nextGlitchTime = 0;
    this.glitchActive = false;
  }

  createGrid() {
    const gridGeometry = new THREE.PlaneGeometry(200, 200, 128, 128);
    this.gridMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAudioIntensity: { value: 0 },
        uColor1: { value: new THREE.Color(...this.colors.gridColor1) },
        uColor2: { value: new THREE.Color(...this.colors.gridColor2) },
        uPulse: { value: 0 },
        uRippleTime1: { value: -999 },
        uRippleTime2: { value: -999 },
        uRippleTime3: { value: -999 }
      },
      vertexShader: GridVertexShader,
      fragmentShader: GridFragmentShader,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });

    const grid = new THREE.Mesh(gridGeometry, this.gridMaterial);
    grid.rotation.x = -Math.PI / 2;
    grid.position.y = -0.01;
    this.scene.add(grid);

    this.rippleIndex = 0;
    this.lastBassTrigger = 0;

    const mirrorGeometry = new THREE.PlaneGeometry(80, 80, 1, 1);
    const mirrorMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x0a0a1a,
      metalness: 0.9,
      roughness: 0.1,
      transparent: true,
      opacity: 0.3
    });
    const mirror = new THREE.Mesh(mirrorGeometry, mirrorMaterial);
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = -0.02;
    this.scene.add(mirror);
  }

  createSkyDome() {
    const skyGeometry = new THREE.SphereGeometry(100, 64, 64);
    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAudioIntensity: { value: 0 },
        uColorTop: { value: new THREE.Color(...this.colors.skyTop) },
        uColorMid: { value: new THREE.Color(...this.colors.skyMid) },
        uColorBot: { value: new THREE.Color(...this.colors.skyBot) },
        uHueShift: { value: 0 }
      },
      vertexShader: SkyVertexShader,
      fragmentShader: SkyFragmentShader,
      side: THREE.BackSide
    });

    const sky = new THREE.Mesh(skyGeometry, this.skyMaterial);
    this.scene.add(sky);
  }

  createFog() {
    this.scene.fog = new THREE.FogExp2(0x0a0a1a, 0.015);
  }

  createLaserFence() {
    this.laserPillars = [];
    const pillarCount = 8;
    const radius = 30;

    const laserVertexShader = `
      uniform float uTime;
      uniform float uHeight;
      varying float vY;
      varying vec3 vPosition;

      void main() {
        vec3 pos = position;
        pos.y *= uHeight;
        vY = position.y / uHeight;
        vPosition = pos;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `;

    const laserFragmentShader = `
      uniform vec3 uColor;
      uniform float uTime;
      varying float vY;
      varying vec3 vPosition;

      void main() {
        float glow = pow(1.0 - abs(vY - 0.5) * 2.0, 2.0);
        float flicker = sin(uTime * 30.0 + vPosition.y) * 0.1 + 0.9;
        float core = smoothstep(0.3, 0.5, 1.0 - length(gl_PointCoord - 0.5));
        
        vec3 color = uColor * (0.5 + glow * 2.0) * flicker;
        float alpha = (0.3 + glow * 0.7) * flicker;
        
        gl_FragColor = vec4(color, alpha);
      }
    `;

    for (let i = 0; i < pillarCount; i++) {
      const angle = (i / pillarCount) * Math.PI * 2;
      
      const pillarGeometry = new THREE.CylinderGeometry(0.3, 0.5, 1, 16, 32, true);
      const pillarMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uHeight: { value: 30 },
          uColor: { value: new THREE.Color(i % 2 === 0 ? 0x00ffff : 0xff00ff) }
        },
        vertexShader: laserVertexShader,
        fragmentShader: laserFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });

      const pillar = new THREE.Mesh(pillarGeometry, pillarMaterial);
      pillar.position.set(
        Math.cos(angle) * radius,
        15,
        Math.sin(angle) * radius
      );
      pillar.userData = { baseHeight: 30, index: i };
      
      this.laserPillars.push(pillar);
      this.scene.add(pillar);
    }

    this.createElectricArc();
  }

  createElectricArc() {
    this.arcs = [];
    this.nextArcTime = 0;

    const arcGeometry = new THREE.BufferGeometry();
    const arcPositions = new Float32Array(100 * 3);
    arcGeometry.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));

    const arcMaterial = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      linewidth: 10
    });

    this.arcSystem = new THREE.Line(arcGeometry, arcMaterial);
    this.arcSystem.visible = false;
    this.scene.add(this.arcSystem);
  }

  updateElectricArc(normalizedBass) {
    if (normalizedBass > 0.3 && this.time > this.nextArcTime) {
      const pillar1 = this.laserPillars[Math.floor(Math.random() * this.laserPillars.length)];
      let pillar2 = this.laserPillars[Math.floor(Math.random() * this.laserPillars.length)];
      while (pillar1 === pillar2) {
        pillar2 = this.laserPillars[Math.floor(Math.random() * this.laserPillars.length)];
      }

      const positions = this.arcSystem.geometry.attributes.position.array;
      const start = pillar1.position.clone();
      const end = pillar2.position.clone();
      start.y = Math.random() * pillar1.material.uniforms.uHeight.value;
      end.y = Math.random() * pillar2.material.uniforms.uHeight.value;

      for (let i = 0; i < 100; i++) {
        const t = i / 99;
        const x = THREE.MathUtils.lerp(start.x, end.x, t);
        const y = THREE.MathUtils.lerp(start.y, end.y, t);
        const z = THREE.MathUtils.lerp(start.z, end.z, t);
        
        const offset = (Math.sin(t * Math.PI) * (Math.random() - 0.5) * 4);
        positions[i * 3] = x + offset;
        positions[i * 3 + 1] = y + (Math.random() - 0.5) * 2;
        positions[i * 3 + 2] = z + (Math.random() - 0.5) * 2;
      }

      this.arcSystem.geometry.attributes.position.needsUpdate = true;
      this.arcSystem.visible = true;
      this.arcSystem.material.color.setHex(Math.random() > 0.5 ? 0x00ffff : 0xff00ff);
      
      setTimeout(() => {
        if (this.arcSystem) this.arcSystem.visible = false;
      }, 150);

      this.nextArcTime = this.time + 0.5 + Math.random();
    }
  }

  createAudioBars() {
    const barCount = 128;
    const radius = [8, 12, 16];
    
    this.barMaterials = [];
    
    radius.forEach((r, ringIndex) => {
      const barGeometry = new THREE.BoxGeometry(0.15, 1, 0.15);
      
      const positions = [];
      const indices = [];
      const aIndex = [];
      const aRadius = [];
      const aAngle = [];
      
      for (let i = 0; i < barCount; i++) {
        const angle = (i / barCount) * Math.PI * 2;
        positions.push(0, 0.5, 0);
        indices.push(i);
        aIndex.push(i + ringIndex * barCount);
        aRadius.push(r);
        aAngle.push(angle);
      }
      
      barGeometry.setAttribute('aIndex', new THREE.Float32BufferAttribute(aIndex, 1));
      barGeometry.setAttribute('aRadius', new THREE.Float32BufferAttribute(aRadius, 1));
      barGeometry.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
      
      const barMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAudioIntensity: { value: 0 },
          uFrequencyData: { value: new Array(64).fill(0) },
          uColor1: { value: new THREE.Color(...this.colors.geoColor1) },
          uColor2: { value: new THREE.Color(...this.colors.geoColor2) }
        },
        vertexShader: AudioBarVertexShader,
        fragmentShader: AudioBarFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending
      });
      
      this.barMaterials.push(barMaterial);
      
      const bars = new THREE.InstancedMesh(barGeometry, barMaterial, barCount);
      bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      
      for (let i = 0; i < barCount; i++) {
        const matrix = new THREE.Matrix4();
        matrix.setPosition(0, 0, 0);
        bars.setMatrixAt(i, matrix);
      }
      
      this.scene.add(bars);
    });
  }

  createPulseCore() {
    this.coreGroup = new THREE.Group();
    this.coreGroup.position.y = 3;
    
    const coreGeometry = new THREE.IcosahedronGeometry(1.5, 2);
    this.coreMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBassIntensity: { value: 0 },
        uColor: { value: new THREE.Color(...this.colors.coreColor) }
      },
      vertexShader: PulseCoreVertexShader,
      fragmentShader: PulseCoreFragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      wireframe: false
    });

    this.pulseCore = new THREE.Mesh(coreGeometry, this.coreMaterial);
    this.coreGroup.add(this.pulseCore);

    const ringRadii = [5, 8, 12];
    const ringSpeeds = [Math.PI / 1, -Math.PI / 1.5, Math.PI / 2.5];
    const ringColors = [0x00ffff, 0xff00ff, 0xffffff];

    this.pulseRings = [];
    for (let i = 0; i < 3; i++) {
      const ringGeometry = new THREE.TorusGeometry(ringRadii[i], 0.4, 16, 100);
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: ringColors[i],
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending
      });

      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.x = (i * Math.PI / 6) + Math.PI / 2;
      ring.rotation.z = i * Math.PI / 4;
      ring.userData = {
        speed: ringSpeeds[i],
        baseScale: 1
      };
      this.pulseRings.push(ring);
      this.coreGroup.add(ring);
    }

    this.targetScale = 1;
    this.scene.add(this.coreGroup);
  }

  createFloatingGeometry() {
    this.floatingGeo = [];
    
    const geometries = [
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.TorusKnotGeometry(0.7, 0.25, 64, 16),
      new THREE.OctahedronGeometry(1, 0)
    ];

    geometries.forEach((geo, i) => {
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAudioIntensity: { value: 0 },
          uBassIntensity: { value: 0 },
          uColor1: { value: new THREE.Color(...this.colors.geoColor1) },
          uColor2: { value: new THREE.Color(...this.colors.geoColor2) },
          uWireframe: { value: 0 }
        },
        vertexShader: GeometryVertexShader,
        fragmentShader: GeometryFragmentShader,
        transparent: true,
        side: THREE.DoubleSide
      });

      const mesh = new THREE.Mesh(geo, material);
      const angle = (i / 3) * Math.PI * 2;
      mesh.position.set(
        Math.cos(angle) * 6,
        4 + i * 1.5,
        Math.sin(angle) * 6
      );
      mesh.userData = {
        baseY: mesh.position.y,
        rotationSpeed: 0.005 + Math.random() * 0.01,
        floatOffset: Math.random() * Math.PI * 2
      };
      
      this.floatingGeo.push(mesh);
      this.scene.add(mesh);
    });
  }

  createParticles() {
    const particleCount = 6000;
    const aIndex = [];
    const aVelocity = [];
    const aLifeOffset = [];
    const aSpawnPos = [];
    const dummyPositions = [];

    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      
      dummyPositions.push(0, 0, 0);
      aIndex.push(i / particleCount);
      aLifeOffset.push(Math.random());
      
      const speed = 0.5 + Math.random() * 0.5;
      aVelocity.push(
        Math.sin(phi) * Math.cos(theta) * speed,
        0.5 + Math.random() * speed,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      
      const r = Math.random() * 0.5;
      aSpawnPos.push(
        Math.cos(theta) * r,
        3,
        Math.sin(theta) * r
      );
    }

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dummyPositions, 3));
    particleGeometry.setAttribute('aIndex', new THREE.Float32BufferAttribute(aIndex, 1));
    particleGeometry.setAttribute('aVelocity', new THREE.Float32BufferAttribute(aVelocity, 3));
    particleGeometry.setAttribute('aLifeOffset', new THREE.Float32BufferAttribute(aLifeOffset, 1));
    particleGeometry.setAttribute('aSpawnPos', new THREE.Float32BufferAttribute(aSpawnPos, 3));

    this.particleMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHighFreqIntensity: { value: 0 },
        uBurstTime: { value: 0 },
        uColor: { value: new THREE.Color(...this.colors.particleColor) }
      },
      vertexShader: ParticleVertexShader,
      fragmentShader: ParticleFragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.particles = new THREE.Points(particleGeometry, this.particleMaterial);
    this.lastHighFreqTrigger = 0;
    this.scene.add(this.particles);
  }

  setupUI() {
    document.getElementById('audio-source').addEventListener('change', async (e) => {
      this.audioAnalyzer.stop();
      document.getElementById('play-btn').textContent = '开始播放';
      document.getElementById('audio-status').textContent = '等待音频输入';
      
      if (e.target.value === 'mic') {
        await this.audioAnalyzer.startMicrophone();
        document.getElementById('audio-status').textContent = '麦克风输入';
        document.getElementById('play-btn').textContent = '停止播放';
      } else if (e.target.value === 'demo') {
        await this.audioAnalyzer.startDemoAudio();
        document.getElementById('audio-status').textContent = '演示音频';
        document.getElementById('play-btn').textContent = '停止播放';
      } else if (e.target.value === 'file') {
        document.getElementById('audio-file').click();
      }
    });

    document.getElementById('audio-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (file) {
        this.lastAudioFile = file;
        this.lastAudioSource = 'file';
        await this.audioAnalyzer.startFileAudio(file);
        document.getElementById('audio-status').textContent = file.name;
        document.getElementById('play-btn').textContent = '停止播放';
      }
    });

    document.getElementById('play-btn').addEventListener('click', async () => {
      const btn = document.getElementById('play-btn');
      if (this.audioAnalyzer.isPlaying) {
        this.audioAnalyzer.stop();
        btn.textContent = '开始播放';
        document.getElementById('audio-status').textContent = '等待音频输入';
      } else {
        const source = document.getElementById('audio-source').value;
        
        if (source === 'file' && this.lastAudioFile) {
          await this.audioAnalyzer.startFileAudio(this.lastAudioFile);
          document.getElementById('audio-status').textContent = this.lastAudioFile.name;
        } else if (source === 'demo' || (source === 'file' && !this.lastAudioFile)) {
          await this.audioAnalyzer.startDemoAudio();
          document.getElementById('audio-status').textContent = '演示音频';
          document.getElementById('audio-source').value = 'demo';
        } else if (source === 'mic') {
          await this.audioAnalyzer.startMicrophone();
          document.getElementById('audio-status').textContent = '麦克风输入';
        }
        
        btn.textContent = '停止播放';
      }
    });

    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.applyPreset(btn.dataset.preset);
      });
    });

    document.getElementById('sensitivity').addEventListener('input', (e) => {
      this.audioAnalyzer.setSensitivity(parseFloat(e.target.value));
      document.getElementById('sensitivity-value').textContent = e.target.value;
    });

    document.getElementById('bloom-toggle').addEventListener('click', (e) => {
      this.effects.bloom = !this.effects.bloom;
      e.target.classList.toggle('active');
      this.updatePostEffects();
    });

    document.getElementById('crt-toggle').addEventListener('click', (e) => {
      this.effects.crt = !this.effects.crt;
      e.target.classList.toggle('active');
      this.updatePostEffects();
    });

    document.getElementById('aberration-toggle').addEventListener('click', (e) => {
      this.effects.aberration = !this.effects.aberration;
      e.target.classList.toggle('active');
      this.updatePostEffects();
    });

    document.getElementById('vignette-toggle').addEventListener('click', (e) => {
      this.effects.vignette = !this.effects.vignette;
      e.target.classList.toggle('active');
      this.updatePostEffects();
    });

    this.updatePostEffects();
  }

  applyPreset(presetName) {
    this.currentPreset = presetName;
    this.colors = { ...presets[presetName] };
    
    new TWEEN.Tween(this.gridMaterial.uniforms.uColor1.value)
      .to({ r: this.colors.gridColor1[0], g: this.colors.gridColor1[1], b: this.colors.gridColor1[2] }, 1000)
      .start();
    new TWEEN.Tween(this.gridMaterial.uniforms.uColor2.value)
      .to({ r: this.colors.gridColor2[0], g: this.colors.gridColor2[1], b: this.colors.gridColor2[2] }, 1000)
      .start();
    
    new TWEEN.Tween(this.skyMaterial.uniforms.uColorTop.value)
      .to({ r: this.colors.skyTop[0], g: this.colors.skyTop[1], b: this.colors.skyTop[2] }, 1000)
      .start();
    new TWEEN.Tween(this.skyMaterial.uniforms.uColorMid.value)
      .to({ r: this.colors.skyMid[0], g: this.colors.skyMid[1], b: this.colors.skyMid[2] }, 1000)
      .start();
    new TWEEN.Tween(this.skyMaterial.uniforms.uColorBot.value)
      .to({ r: this.colors.skyBot[0], g: this.colors.skyBot[1], b: this.colors.skyBot[2] }, 1000)
      .start();
    
    new TWEEN.Tween(this.coreMaterial.uniforms.uColor.value)
      .to({ r: this.colors.coreColor[0], g: this.colors.coreColor[1], b: this.colors.coreColor[2] }, 1000)
      .start();
    
    new TWEEN.Tween(this.particleMaterial.uniforms.uColor.value)
      .to({ r: this.colors.particleColor[0], g: this.colors.particleColor[1], b: this.colors.particleColor[2] }, 1000)
      .start();
    
    this.floatingGeo.forEach(geo => {
      new TWEEN.Tween(geo.material.uniforms.uColor1.value)
        .to({ r: this.colors.geoColor1[0], g: this.colors.geoColor1[1], b: this.colors.geoColor1[2] }, 1000)
        .start();
      new TWEEN.Tween(geo.material.uniforms.uColor2.value)
        .to({ r: this.colors.geoColor2[0], g: this.colors.geoColor2[1], b: this.colors.geoColor2[2] }, 1000)
        .start();
    });
    
    this.barMaterials.forEach(mat => {
      new TWEEN.Tween(mat.uniforms.uColor1.value)
        .to({ r: this.colors.geoColor1[0], g: this.colors.geoColor1[1], b: this.colors.geoColor1[2] }, 1000)
        .start();
      new TWEEN.Tween(mat.uniforms.uColor2.value)
        .to({ r: this.colors.geoColor2[0], g: this.colors.geoColor2[1], b: this.colors.geoColor2[2] }, 1000)
        .start();
    });
  }

  updatePostEffects() {
    this.postProcessingPass.uniforms.uBloomIntensity.value = this.effects.bloom ? 2.0 : 0;
    this.postProcessingPass.uniforms.uCRTIntensity.value = this.effects.crt ? 1.0 : 0;
    this.postProcessingPass.uniforms.uAberrationIntensity.value = this.effects.aberration ? 1.0 : 0;
    this.postProcessingPass.uniforms.uVignetteIntensity.value = this.effects.vignette ? 1.0 : 0;
  }

  triggerGlitch() {
    this.glitchActive = true;
    this.postProcessingPass.uniforms.uGlitchSeed.value = Math.random();
    this.postProcessingPass.uniforms.uGlitchIntensity.value = 1;
    
    const duration = 100 + Math.random() * 200;
    setTimeout(() => {
      this.glitchActive = false;
      this.postProcessingPass.uniforms.uGlitchIntensity.value = 0;
    }, duration);
  }

  setupEventListeners() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
      this.postProcessingPass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this.triggerGlitch();
      }
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    
    this.time += 0.016;
    
    this.audioAnalyzer.update();
    const { audioIntensity, bassIntensity, highFreqIntensity } = this.audioAnalyzer;
    
    const sensitivity = this.audioAnalyzer.sensitivity;
    const normalizedBass = bassIntensity / Math.max(sensitivity, 0.01);
    const normalizedHighFreq = highFreqIntensity / Math.max(sensitivity, 0.01);
    
    this.gridMaterial.uniforms.uTime.value = this.time;
    this.gridMaterial.uniforms.uAudioIntensity.value = audioIntensity;
    this.gridMaterial.uniforms.uPulse.value = bassIntensity;
    
    if (normalizedBass > 0.4 && this.time - this.lastBassTrigger > 0.3) {
      this.rippleIndex = (this.rippleIndex + 1) % 3;
      const rippleUniform = `uRippleTime${this.rippleIndex + 1}`;
      this.gridMaterial.uniforms[rippleUniform].value = 0;
      this.lastBassTrigger = this.time;
    }

    this.gridMaterial.uniforms.uRippleTime1.value = Math.min(this.gridMaterial.uniforms.uRippleTime1.value + 0.016, 2.0);
    this.gridMaterial.uniforms.uRippleTime2.value = Math.min(this.gridMaterial.uniforms.uRippleTime2.value + 0.016, 2.0);
    this.gridMaterial.uniforms.uRippleTime3.value = Math.min(this.gridMaterial.uniforms.uRippleTime3.value + 0.016, 2.0);

    this.laserPillars.forEach((pillar, i) => {
      const targetHeight = 10 + bassIntensity * 40 + Math.sin(this.time * 2 + i) * 5;
      pillar.material.uniforms.uHeight.value = THREE.MathUtils.lerp(
        pillar.material.uniforms.uHeight.value,
        targetHeight,
        0.1
      );
      pillar.material.uniforms.uTime.value = this.time;
      pillar.position.y = pillar.material.uniforms.uHeight.value / 2;
    });

    this.updateElectricArc(normalizedBass);

    if (!this.glitchActive && this.time > this.nextGlitchTime) {
      if (Math.random() > 0.95) {
        this.triggerGlitch();
      }
      this.nextGlitchTime = this.time + 2 + Math.random() * 3;
    }
    
    this.skyMaterial.uniforms.uTime.value = this.time;
    this.skyMaterial.uniforms.uAudioIntensity.value = audioIntensity;
    this.skyMaterial.uniforms.uHueShift.value = (this.time * this.colors.hueSpeed) % 1;
    
    this.barMaterials.forEach(mat => {
      mat.uniforms.uTime.value = this.time;
      mat.uniforms.uAudioIntensity.value = audioIntensity;
      mat.uniforms.uFrequencyData.value = this.audioAnalyzer.getFrequencyData();
    });
    
    this.coreMaterial.uniforms.uTime.value = this.time;
    this.coreMaterial.uniforms.uBassIntensity.value = bassIntensity;
    
    this.pulseRings.forEach((ring, i) => {
      ring.rotation.y += ring.userData.speed * 0.016;
      ring.material.opacity = 0.6 + bassIntensity * 0.4;
    });

    if (normalizedBass > 0.4) {
      this.targetScale = 1.2;
    }
    this.targetScale = THREE.MathUtils.lerp(this.targetScale, 1, 0.1);
    this.coreGroup.scale.setScalar(this.targetScale);
    
    this.floatingGeo.forEach((geo, i) => {
      geo.material.uniforms.uTime.value = this.time;
      geo.material.uniforms.uAudioIntensity.value = audioIntensity;
      geo.material.uniforms.uBassIntensity.value = bassIntensity;
      geo.material.uniforms.uWireframe.value = audioIntensity > 0.5 ? 1 : 0;
      
      geo.rotation.x += geo.userData.rotationSpeed;
      geo.rotation.y += geo.userData.rotationSpeed * 0.7;
      geo.position.y = geo.userData.baseY + Math.sin(this.time + geo.userData.floatOffset) * 0.5;
    });
    
    this.particleMaterial.uniforms.uTime.value = this.time;
    this.particleMaterial.uniforms.uHighFreqIntensity.value = highFreqIntensity;

    if (normalizedHighFreq > 0.35 && this.time - this.lastHighFreqTrigger > 0.15) {
      this.particleMaterial.uniforms.uBurstTime.value = 0;
      this.lastHighFreqTrigger = this.time;
    }
    this.particleMaterial.uniforms.uBurstTime.value = (this.particleMaterial.uniforms.uBurstTime.value + 0.016) % 10.0;
    
    this.pulseCore.rotation.y += 0.01;
    this.pulseCore.rotation.x += 0.005;
    
    this.postProcessingPass.uniforms.uTime.value = this.time;
    
    TWEEN.update();
    this.controls.update();
    this.composer.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new CyberpunkVisualizer();
});
