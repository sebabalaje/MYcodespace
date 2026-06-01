class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.volume = 0.3;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio API not supported');
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
    return this.muted;
  }

  setVolume(v) {
    this.volume = v;
    if (this.masterGain && !this.muted) {
      this.masterGain.gain.value = v;
    }
  }

  playTone(freq, duration, type = 'square', volume = 1, sweep = 0) {
    if (!this.initialized || this.muted) return;
    
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    
    if (sweep !== 0) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(freq + sweep, 20), 
        now + duration
      );
    }
    
    gain.gain.setValueAtTime(volume * 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    
    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration, volume = 1, filterFreq = 1000) {
    if (!this.initialized || this.muted) return;
    
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(100, now + duration);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume * 0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    
    source.start(now);
    source.stop(now + duration);
  }

  shoot() {
    this.playTone(880, 0.05, 'square', 0.4, -400);
  }

  enemyExplode() {
    this.playNoise(0.2, 0.6, 2000);
    this.playTone(150, 0.15, 'sawtooth', 0.5, -100);
  }

  playerHit() {
    this.playTone(200, 0.3, 'sawtooth', 0.8, -150);
    this.playNoise(0.15, 0.4, 800);
  }

  powerup() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.1, 'square', 0.5), i * 50);
    });
  }

  bossSpawn() {
    if (!this.initialized || this.muted) return;
    this.playTone(220, 0.3, 'sawtooth', 0.7, 0);
    setTimeout(() => this.playTone(220, 0.3, 'sawtooth', 0.7, 0), 200);
    setTimeout(() => this.playTone(220, 0.3, 'sawtooth', 0.7, 0), 400);
  }

  bossHit() {
    this.playTone(120, 0.08, 'square', 0.4, 0);
  }

  bossDefeat() {
    if (!this.initialized || this.muted) return;
    this.playNoise(0.6, 0.8, 3000);
    this.playTone(80, 0.5, 'sawtooth', 0.8, -40);
    setTimeout(() => this.playNoise(0.4, 0.6, 2000), 200);
    setTimeout(() => this.playNoise(0.3, 0.5, 1500), 400);
  }

  gameOver() {
    if (!this.initialized || this.muted) return;
    [440, 392, 349, 294, 220].forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.25, 'square', 0.6), i * 150);
    });
  }

  uiClick() {
    this.playTone(660, 0.05, 'square', 0.3, 200);
  }
}

const audioManager = new AudioManager();
export default audioManager;
