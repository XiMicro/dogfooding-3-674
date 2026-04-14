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
import { LaserVertexShader, LaserFragmentShader, ArcVertexShader, ArcFragmentShader } from './shaders/laserShader.js';
import { ParticleBurstVertexShader, ParticleBurstFragmentShader } from './shaders/particleBurstShader.js';
import { RingVertexShader, RingFragmentShader } from './shaders/ringShader.js';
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
    laserColor: [0, 1, 1],
    ringColor: [0, 0.95, 1],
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
    laserColor: [1, 0, 1],
    ringColor: [1, 0.5, 0.8],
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
    laserColor: [1, 0.2, 0],
    ringColor: [1, 0.3, 0],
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
      vignette: true,
      glitch: true
    };
    
    // Glitch效果控制
    this.glitchState = {
      intensity: 0,
      seed: 0,
      nextTrigger: 2,
      duration: 0.2
    };
    
    // 电弧控制
    this.arcState = {
      active: false,
      endTime: 0,
      laserIndices: [0, 0]
    };
    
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
    this.createAudioBars();
    this.createPulseCore();
    this.createFloatingGeometry();
    this.createParticles();
    
    // 新增效果
    this.createLaserFences();
    this.createParticleBurst();
    this.createRotatingRings();
    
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
  }

  createGrid() {
    const gridGeometry = new THREE.PlaneGeometry(200, 200, 1, 1);
    this.gridMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAudioIntensity: { value: 0 },
        uColor1: { value: new THREE.Color(...this.colors.gridColor1) },
        uColor2: { value: new THREE.Color(...this.colors.gridColor2) },
        uPulse: { value: 0 },
        uRippleCenter: { value: new THREE.Vector2(0, 0) },
        uRippleTime: { value: 0 }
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
    this.pulseCore.position.y = 3;
    this.scene.add(this.pulseCore);

    const ringGeometry = new THREE.TorusGeometry(3, 0.05, 16, 100);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color(...this.colors.coreColor),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending
    });

    this.pulseRings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(ringGeometry, ringMaterial.clone());
      ring.position.y = 3;
      ring.rotation.x = Math.random() * Math.PI;
      ring.rotation.z = Math.random() * Math.PI;
      this.pulseRings.push(ring);
      this.scene.add(ring);
    }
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
    const particleCount = 500;
    const positions = [];
    const aIndex = [];
    const aVelocity = [];

    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const r = Math.random() * 5;
      positions.push(
        Math.cos(theta) * r,
        Math.random() * 2,
        Math.sin(theta) * r
      );
      aIndex.push(i / particleCount);
      aVelocity.push(
        (Math.random() - 0.5) * 0.5,
        Math.random() * 0.5,
        (Math.random() - 0.5) * 0.5
      );
    }

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    particleGeometry.setAttribute('aIndex', new THREE.Float32BufferAttribute(aIndex, 1));
    particleGeometry.setAttribute('aVelocity', new THREE.Float32BufferAttribute(aVelocity, 3));

    this.particleMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHighFreqIntensity: { value: 0 },
        uColor: { value: new THREE.Color(...this.colors.particleColor) }
      },
      vertexShader: ParticleVertexShader,
      fragmentShader: ParticleFragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.particles = new THREE.Points(particleGeometry, this.particleMaterial);
    this.particles.position.y = 3;
    this.scene.add(this.particles);
  }

  // ========== 新增效果 ==========
  
  createLaserFences() {
    // 8根激光柱
    this.lasers = [];
    const laserCount = 8;
    const radius = 25;
    
    for (let i = 0; i < laserCount; i++) {
      const angle = (i / laserCount) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      
      const laserGeometry = new THREE.CylinderGeometry(0.3, 0.3, 1, 16, 32, true);
      const laserMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uBassIntensity: { value: 0 },
          uHeight: { value: 30 },
          uColor: { value: new THREE.Color(...this.colors.laserColor) },
          uIntensity: { value: 2.0 }
        },
        vertexShader: LaserVertexShader,
        fragmentShader: LaserFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      
      const laser = new THREE.Mesh(laserGeometry, laserMaterial);
      laser.position.set(x, 15, z);
      laser.userData = {
        baseHeight: 30,
        minHeight: 10,
        maxHeight: 50,
        angle: angle
      };
      
      this.lasers.push(laser);
      this.scene.add(laser);
    }
    
    // 电弧系统 - 使用Points
    this.createArcSystem();
  }
  
  createArcSystem() {
    const arcParticleCount = 200;
    const positions = [];
    const aProgress = [];
    
    for (let i = 0; i < arcParticleCount; i++) {
      positions.push(0, 0, 0);
      aProgress.push(i / arcParticleCount);
    }
    
    const arcGeometry = new THREE.BufferGeometry();
    arcGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    arcGeometry.setAttribute('aProgress', new THREE.Float32BufferAttribute(aProgress, 1));
    
    this.arcMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uStart: { value: new THREE.Vector3(0, 0, 0) },
        uEnd: { value: new THREE.Vector3(0, 0, 0) },
        uIntensity: { value: 0 },
        uColor: { value: new THREE.Color(0, 1, 1) }
      },
      vertexShader: ArcVertexShader,
      fragmentShader: ArcFragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    
    this.arcParticles = new THREE.Points(arcGeometry, this.arcMaterial);
    this.arcParticles.visible = false;
    this.scene.add(this.arcParticles);
  }
  
  createParticleBurst() {
    const particleCount = 5000;
    const positions = [];
    const velocities = [];
    const offsets = [];
    const indices = [];
    const lives = [];
    
    for (let i = 0; i < particleCount; i++) {
      // 初始位置 - 中心区域
      const theta = Math.random() * Math.PI * 2;
      const r = Math.random() * 2;
      offsets.push(
        Math.cos(theta) * r,
        Math.random() * 0.5,
        Math.sin(theta) * r
      );
      
      // 速度 - 随机方向，Y轴正向偏置
      const phi = Math.random() * Math.PI * 2;
      const thetaVel = Math.random() * Math.PI * 0.5;
      const speed = 0.5 + Math.random() * 1.5;
      velocities.push(
        Math.sin(thetaVel) * Math.cos(phi) * speed,
        Math.cos(thetaVel) * speed + 0.5, // Y轴正向偏置
        Math.sin(thetaVel) * Math.sin(phi) * speed
      );
      
      positions.push(0, 0, 0);
      indices.push(i / particleCount);
      lives.push(Math.random());
    }
    
    const burstGeometry = new THREE.BufferGeometry();
    burstGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    burstGeometry.setAttribute('aVelocity', new THREE.Float32BufferAttribute(velocities, 3));
    burstGeometry.setAttribute('aOffset', new THREE.Float32BufferAttribute(offsets, 3));
    burstGeometry.setAttribute('aIndex', new THREE.Float32BufferAttribute(indices, 1));
    burstGeometry.setAttribute('aLife', new THREE.Float32BufferAttribute(lives, 1));
    
    this.burstMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHighFreqIntensity: { value: 0 },
        uTrigger: { value: 0 }
      },
      vertexShader: ParticleBurstVertexShader,
      fragmentShader: ParticleBurstFragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    
    this.burstParticles = new THREE.Points(burstGeometry, this.burstMaterial);
    this.burstParticles.position.y = 3;
    this.scene.add(this.burstParticles);
  }
  
  createRotatingRings() {
    this.rings = [];
    const ringConfigs = [
      { radius: 5, tube: 0.15, speed: Math.PI, emissive: 3.0 },      // 内环 - 2秒/圈
      { radius: 8, tube: 0.2, speed: -Math.PI * 0.67, emissive: 2.5 }, // 中环 - 3秒/圈，反向
      { radius: 12, tube: 0.25, speed: Math.PI * 0.4, emissive: 2.0 }  // 外环 - 5秒/圈
    ];
    
    ringConfigs.forEach((config, i) => {
      const ringGeometry = new THREE.TorusGeometry(config.radius, config.tube, 16, 100);
      const ringMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uBassIntensity: { value: 0 },
          uRotationSpeed: { value: config.speed },
          uPulseScale: { value: 1.0 },
          uColor: { value: new THREE.Color(...this.colors.ringColor) },
          uEmissive: { value: config.emissive }
        },
        vertexShader: RingVertexShader,
        fragmentShader: RingFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.position.y = 3;
      ring.rotation.x = Math.PI / 2;
      ring.userData = {
        rotationSpeed: config.speed,
        index: i
      };
      
      this.rings.push(ring);
      this.scene.add(ring);
    });
    
    // 核心组 - 用于整体缩放
    this.coreGroup = new THREE.Group();
    this.coreGroup.position.y = 3;
    this.pulseCore.parent.remove(this.pulseCore);
    this.coreGroup.add(this.pulseCore);
    this.pulseRings.forEach(ring => {
      ring.parent.remove(ring);
      this.coreGroup.add(ring);
    });
    this.rings.forEach(ring => {
      ring.parent.remove(ring);
      this.coreGroup.add(ring);
    });
    this.scene.add(this.coreGroup);
  }

  setupUI() {
    document.getElementById('audio-source').addEventListener('change', async (e) => {
      this.audioAnalyzer.stop();
      document.getElementById('play-btn').textContent = '开始播放';
      
      if (e.target.value === 'mic') {
        document.getElementById('audio-status').textContent = '等待音频输入';
      } else if (e.target.value === 'demo') {
        document.getElementById('audio-status').textContent = '等待音频输入';
      } else if (e.target.value === 'file') {
        document.getElementById('audio-status').textContent = '请选择音频文件';
      }
    });

    document.getElementById('audio-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (file) {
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
        if (source === 'demo') {
          await this.audioAnalyzer.startDemoAudio();
          document.getElementById('audio-status').textContent = '演示音频';
          btn.textContent = '停止播放';
        } else if (source === 'mic') {
          await this.audioAnalyzer.startMicrophone();
          document.getElementById('audio-status').textContent = '麦克风输入';
          btn.textContent = '停止播放';
        } else if (source === 'file') {
          // 文件模式需要用户先选择文件
          document.getElementById('audio-file').click();
        }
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
    
    // 空格键触发Glitch
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        this.triggerGlitch();
      }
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
    
    // 更新激光颜色
    this.lasers.forEach(laser => {
      new TWEEN.Tween(laser.material.uniforms.uColor.value)
        .to({ r: this.colors.laserColor[0], g: this.colors.laserColor[1], b: this.colors.laserColor[2] }, 1000)
        .start();
    });
    
    // 更新环颜色
    this.rings.forEach(ring => {
      new TWEEN.Tween(ring.material.uniforms.uColor.value)
        .to({ r: this.colors.ringColor[0], g: this.colors.ringColor[1], b: this.colors.ringColor[2] }, 1000)
        .start();
    });
    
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
    this.glitchState.intensity = 1.0;
    this.glitchState.seed = Math.random() * 100;
  }

  setupEventListeners() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
      this.postProcessingPass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    
    this.time += 0.016;
    
    this.audioAnalyzer.update();
    const { audioIntensity, bassIntensity, highFreqIntensity } = this.audioAnalyzer;
    
    // 更新网格
    this.gridMaterial.uniforms.uTime.value = this.time;
    this.gridMaterial.uniforms.uAudioIntensity.value = audioIntensity;
    this.gridMaterial.uniforms.uPulse.value = bassIntensity;
    this.gridMaterial.uniforms.uRippleTime.value = this.time;
    
    // 更新天空
    this.skyMaterial.uniforms.uTime.value = this.time;
    this.skyMaterial.uniforms.uAudioIntensity.value = audioIntensity;
    this.skyMaterial.uniforms.uHueShift.value = (this.time * this.colors.hueSpeed) % 1;
    
    // 更新音频条
    this.barMaterials.forEach(mat => {
      mat.uniforms.uTime.value = this.time;
      mat.uniforms.uAudioIntensity.value = audioIntensity;
      mat.uniforms.uFrequencyData.value = this.audioAnalyzer.getFrequencyData();
    });
    
    // 更新核心
    this.coreMaterial.uniforms.uTime.value = this.time;
    this.coreMaterial.uniforms.uBassIntensity.value = bassIntensity;
    
    // 更新脉冲环
    this.pulseRings.forEach((ring, i) => {
      ring.scale.setScalar(1 + bassIntensity * (i + 1) * 0.5);
      ring.rotation.x += 0.005;
      ring.rotation.z += 0.003;
      ring.material.opacity = 0.3 + bassIntensity * 0.5;
    });
    
    // 更新浮动几何体
    this.floatingGeo.forEach((geo, i) => {
      geo.material.uniforms.uTime.value = this.time;
      geo.material.uniforms.uAudioIntensity.value = audioIntensity;
      geo.material.uniforms.uBassIntensity.value = bassIntensity;
      geo.material.uniforms.uWireframe.value = audioIntensity > 0.5 ? 1 : 0;
      
      geo.rotation.x += geo.userData.rotationSpeed;
      geo.rotation.y += geo.userData.rotationSpeed * 0.7;
      geo.position.y = geo.userData.baseY + Math.sin(this.time + geo.userData.floatOffset) * 0.5;
    });
    
    // 更新粒子
    this.particleMaterial.uniforms.uTime.value = this.time;
    this.particleMaterial.uniforms.uHighFreqIntensity.value = highFreqIntensity;
    
    // ========== 更新新增效果 ==========
    
    // 更新激光柱
    this.lasers.forEach((laser, i) => {
      laser.material.uniforms.uTime.value = this.time;
      laser.material.uniforms.uBassIntensity.value = bassIntensity;
      
      // 高度随低频跳动
      const heightRange = laser.userData.maxHeight - laser.userData.minHeight;
      const targetHeight = laser.userData.minHeight + bassIntensity * heightRange;
      laser.material.uniforms.uHeight.value = targetHeight;
      laser.scale.y = targetHeight;
      laser.position.y = targetHeight / 2;
    });
    
    // 电弧逻辑
    if (bassIntensity > 0.6 && !this.arcState.active && Math.random() > 0.3) {
      // 触发电弧
      this.arcState.active = true;
      this.arcState.endTime = this.time + 0.2;
      this.arcState.laserIndices = [
        Math.floor(Math.random() * 8),
        Math.floor(Math.random() * 8)
      ];
      
      const laser1 = this.lasers[this.arcState.laserIndices[0]];
      const laser2 = this.lasers[this.arcState.laserIndices[1]];
      
      this.arcMaterial.uniforms.uStart.value.copy(laser1.position);
      this.arcMaterial.uniforms.uStart.value.y = Math.min(laser1.position.y, 20);
      this.arcMaterial.uniforms.uEnd.value.copy(laser2.position);
      this.arcMaterial.uniforms.uEnd.value.y = Math.min(laser2.position.y, 20);
      this.arcMaterial.uniforms.uIntensity.value = 1.0;
      this.arcParticles.visible = true;
    }
    
    if (this.arcState.active) {
      if (this.time > this.arcState.endTime) {
        this.arcState.active = false;
        this.arcParticles.visible = false;
      } else {
        this.arcMaterial.uniforms.uTime.value = this.time;
        // 衰减
        const remaining = (this.arcState.endTime - this.time) / 0.2;
        this.arcMaterial.uniforms.uIntensity.value = remaining;
      }
    }
    
    // 更新粒子爆发
    this.burstMaterial.uniforms.uTime.value = this.time;
    this.burstMaterial.uniforms.uHighFreqIntensity.value = highFreqIntensity;
    this.burstMaterial.uniforms.uTrigger.value = highFreqIntensity > 0.7 ? 1.0 : 0.0;
    
    // 更新旋转环
    this.rings.forEach((ring, i) => {
      ring.material.uniforms.uTime.value = this.time;
      ring.material.uniforms.uBassIntensity.value = bassIntensity;
      
      // 独立旋转
      ring.rotation.x = Math.PI / 2;
      ring.rotation.y += ring.userData.rotationSpeed * 0.016;
      ring.rotation.z += ring.userData.rotationSpeed * 0.008 * (i % 2 === 0 ? 1 : -1);
    });
    
    // 核心组缩放脉动
    const targetScale = 1.0 + bassIntensity * 0.2;
    this.coreGroup.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.2);
    
    // 更新Glitch效果
    this.updateGlitch();
    
    // 更新后期处理
    this.postProcessingPass.uniforms.uTime.value = this.time;
    this.postProcessingPass.uniforms.uGlitchIntensity.value = this.glitchState.intensity;
    this.postProcessingPass.uniforms.uGlitchSeed.value = this.glitchState.seed;
    
    TWEEN.update();
    this.controls.update();
    this.composer.render();
  }
  
  updateGlitch() {
    // 自动触发Glitch
    if (this.time > this.glitchState.nextTrigger) {
      this.triggerGlitch();
      this.glitchState.nextTrigger = this.time + 2 + Math.random() * 3; // 2-5秒间隔
      this.glitchState.duration = 0.1 + Math.random() * 0.2; // 0.1-0.3秒持续
    }
    
    // 衰减Glitch强度
    if (this.glitchState.intensity > 0) {
      this.glitchState.intensity -= 0.016 / this.glitchState.duration;
      if (this.glitchState.intensity < 0) this.glitchState.intensity = 0;
    }
  }
}

new CyberpunkVisualizer();
