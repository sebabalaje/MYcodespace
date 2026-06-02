class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.masterVolume = 0.5;
    this.sfxVolume = 0.6;
    this.musicVolume = 0.4;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
      
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);
      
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
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
    }
    return this.muted;
  }

  setSfxVolume(v) {
    this.sfxVolume = v;
    if (this.sfxGain) this.sfxGain.gain.value = v;
  }

  setMusicVolume(v) {
    this.musicVolume = v;
    if (this.musicGain) this.musicGain.gain.value = v;
  }

  getSfxVolume() { return this.sfxVolume; }
  getMusicVolume() { return this.musicVolume; }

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
    gain.connect(this.sfxGain);
    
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
    gain.connect(this.sfxGain);
    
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

  startMenuMusic() {
    if (!this.initialized || this.muted || this.musicPlaying) return;
    this.musicPlaying = true;
    
    const ctx = this.ctx;
    
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicVolume;
    this.musicGain.connect(this.masterGain);
    
    this.droneOscA = ctx.createOscillator();
    this.droneOscA.type = 'sawtooth';
    this.droneOscA.frequency.value = 55;
    
    this.droneOscB = ctx.createOscillator();
    this.droneOscB.type = 'sine';
    this.droneOscB.frequency.value = 110;
    
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 320;
    droneFilter.Q.value = 8;
    
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.35;
    
    this.droneOscA.connect(droneFilter);
    this.droneOscB.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.musicGain);
    
    this.droneOscA.start();
    this.droneOscB.start();
    this.droneFilter = droneFilter;
    
    const sweep = () => {
      if (!this.musicPlaying) return;
      const now = ctx.currentTime;
      droneFilter.frequency.cancelScheduledValues(now);
      droneFilter.frequency.setValueAtTime(droneFilter.frequency.value, now);
      droneFilter.frequency.exponentialRampToValueAtTime(800, now + 4);
      droneFilter.frequency.exponentialRampToValueAtTime(280, now + 8);
    };
    sweep();
    this.droneSweepInterval = setInterval(sweep, 8000);
    
    const scale = [220, 261.63, 329.63, 392, 440, 523.25, 659.25, 783.99];
    let step = 0;
    const playArp = () => {
      if (!this.musicPlaying) return;
      const freq = scale[step % scale.length];
      step++;
      
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.375;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.4;
      
      osc.connect(gain);
      gain.connect(this.musicGain);
      gain.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(this.musicGain);
      
      osc.start(now);
      osc.stop(now + 1);
    };
    
    playArp();
    this.arpInterval = setInterval(playArp, 375);
    
    const playPad = () => {
      if (!this.musicPlaying) return;
      const padNotes = [
        [220, 277.18, 329.63],
        [196, 246.94, 293.66],
        [174.61, 220, 261.63],
        [196, 246.94, 329.63]
      ];
      const chord = padNotes[Math.floor(Math.random() * padNotes.length)];
      const now = ctx.currentTime;
      
      chord.forEach(freq => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 1.5);
        gain.gain.linearRampToValueAtTime(0, now + 4);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 4.5);
      });
    };
    
    playPad();
    this.padInterval = setInterval(playPad, 4000);
  }

  stopMenuMusic() {
    if (!this.musicPlaying) return;
    this.musicPlaying = false;
    
    if (this.arpInterval) clearInterval(this.arpInterval);
    if (this.padInterval) clearInterval(this.padInterval);
    if (this.droneSweepInterval) clearInterval(this.droneSweepInterval);
    
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
      this.musicGain.gain.linearRampToValueAtTime(0, now + 0.5);
    }
    
    try {
      if (this.droneOscA) this.droneOscA.stop(this.ctx.currentTime + 0.5);
      if (this.droneOscB) this.droneOscB.stop(this.ctx.currentTime + 0.5);
    } catch (e) { /* already stopped */ }
    
    this.droneOscA = null;
    this.droneOscB = null;
  }
}

const audioManager = new AudioManager();
export default audioManager;
