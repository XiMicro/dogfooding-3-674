export class AudioAnalyzer {
  constructor() {
    this.audioContext = null;
    this.analyser = null;
    this.source = null;
    this.dataArray = null;
    this.frequencyData = new Float32Array(64);
    this.audioIntensity = 0;
    this.bassIntensity = 0;
    this.highFreqIntensity = 0;
    this.rawBassIntensity = 0;
    this.rawHighFreqIntensity = 0;
    this.sensitivity = 1.0;
    this.isPlaying = false;
    this.audioElement = null;
    this.currentFile = null;
  }

  async init() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 128;
    this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
  }

  async startMicrophone() {
    try {
      if (!this.audioContext) await this.init();
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.source = this.audioContext.createMediaStreamSource(stream);
      this.source.connect(this.analyser);
      this.isPlaying = true;
      return true;
    } catch (e) {
      console.error('麦克风访问失败:', e);
      return false;
    }
  }

  async startDemoAudio() {
    try {
      if (!this.audioContext) await this.init();
      
      this.audioElement = new Audio();
      this.audioElement.crossOrigin = 'anonymous';
      
      const audioContext = this.audioContext;
      const oscillator1 = audioContext.createOscillator();
      const oscillator2 = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      const filter = audioContext.createBiquadFilter();
      
      oscillator1.type = 'sawtooth';
      oscillator1.frequency.setValueAtTime(110, audioContext.currentTime);
      
      oscillator2.type = 'sine';
      oscillator2.frequency.setValueAtTime(220, audioContext.currentTime);
      
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1000, audioContext.currentTime);
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      
      oscillator1.connect(filter);
      oscillator2.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.analyser);
      gainNode.connect(audioContext.destination);
      
      const lfo = audioContext.createOscillator();
      const lfoGain = audioContext.createGain();
      lfo.frequency.setValueAtTime(0.5, audioContext.currentTime);
      lfoGain.gain.setValueAtTime(400, audioContext.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      
      oscillator1.start();
      oscillator2.start();
      
      this.oscillators = [oscillator1, oscillator2, lfo];
      this.isPlaying = true;
      
      return true;
    } catch (e) {
      console.error('演示音频启动失败:', e);
      return false;
    }
  }

  async startFileAudio(file) {
    try {
      if (!this.audioContext) await this.init();
      
      if (this.audioElement) {
        this.audioElement.pause();
        this.audioElement.src = '';
      }
      if (this.source) {
        this.source.disconnect();
      }
      
      this.currentFile = file;
      this.audioElement = new Audio(URL.createObjectURL(file));
      this.source = this.audioContext.createMediaElementSource(this.audioElement);
      this.source.connect(this.analyser);
      this.analyser.connect(this.audioContext.destination);
      
      this.audioElement.loop = true;
      this.audioElement.play();
      this.isPlaying = true;
      
      return true;
    } catch (e) {
      console.error('文件播放失败:', e);
      return false;
    }
  }

  resumeFileAudio() {
    if (this.audioElement && this.currentFile) {
      this.audioElement.play();
      this.isPlaying = true;
      return true;
    }
    return false;
  }

  stop() {
    if (this.oscillators) {
      this.oscillators.forEach(o => o.stop());
      this.oscillators = null;
    }
    if (this.audioElement) {
      this.audioElement.pause();
    }
    this.isPlaying = false;
  }

  setSensitivity(value) {
    this.sensitivity = value;
  }

  update() {
    if (!this.analyser || !this.isPlaying) {
      this.audioIntensity *= 0.95;
      this.bassIntensity *= 0.95;
      this.highFreqIntensity *= 0.95;
      this.rawBassIntensity *= 0.95;
      this.rawHighFreqIntensity *= 0.95;
      return;
    }

    this.analyser.getByteFrequencyData(this.dataArray);
    
    let sum = 0;
    let bassSum = 0;
    let highSum = 0;
    
    for (let i = 0; i < this.dataArray.length; i++) {
      const value = this.dataArray[i] / 255;
      this.frequencyData[i] = value * this.sensitivity;
      sum += value;
      
      if (i < 8) bassSum += value;
      if (i > 40) highSum += value;
    }
    
    this.audioIntensity = sum / this.dataArray.length * this.sensitivity;
    this.rawBassIntensity = bassSum / 8;
    this.rawHighFreqIntensity = highSum / 24;
    this.bassIntensity = this.rawBassIntensity * this.sensitivity;
    this.highFreqIntensity = this.rawHighFreqIntensity * this.sensitivity;
  }

  getFrequencyData() {
    return this.frequencyData;
  }
}
