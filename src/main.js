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
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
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
        uPulse: { value: 0 }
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

  setupUI() {
    document.getElementById('audio-source').addEventListener('change', async (e) => {
      this.audioAnalyzer.stop();
      
      if (e.target.value === 'mic') {
        await this.audioAnalyzer.startMicrophone();
        document.getElementById('audio-status').textContent = '麦克风输入';
      } else if (e.target.value === 'demo') {
        await this.audioAnalyzer.startDemoAudio();
        document.getElementById('audio-status').textContent = '演示音频';
      } else if (e.target.value === 'file') {
        document.getElementById('audio-file').click();
      }
    });

    document.getElementById('audio-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (file) {
        await this.audioAnalyzer.startFileAudio(file);
        document.getElementById('audio-status').textContent = file.name;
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
    
    this.gridMaterial.uniforms.uTime.value = this.time;
    this.gridMaterial.uniforms.uAudioIntensity.value = audioIntensity;
    this.gridMaterial.uniforms.uPulse.value = bassIntensity;
    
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
      ring.scale.setScalar(1 + bassIntensity * (i + 1) * 0.5);
      ring.rotation.x += 0.005;
      ring.rotation.z += 0.003;
      ring.material.opacity = 0.3 + bassIntensity * 0.5;
    });
    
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
