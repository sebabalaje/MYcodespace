import audioManager from './AudioManager';


class GameEngine {
  constructor(canvas, onStatsUpdate) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onStatsUpdate = onStatsUpdate;
    this.onGameOver = null;
    this.audio = audioManager;

    this.width = canvas.width;
    this.height = canvas.height;

    this.player = null;
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.powerups = [];
    this.particles = [];

    this.score = 0;
    this.health = 3;
    this.enemiesKilled = 0;
    this.startTime = Date.now();
    this.survivalTime = 0;

    this.activePowerups = [];
    this.invulnerable = false;
    this.invulnerableUntil = 0;

    this.boss = null;
    this.bossActive = false;
    this.nextBossScore = 500;
    this.bossLevel = 1;
    this.lastBossShot = 0;

    this.combo = 0;
    this.comboMultiplier = 1;
    this.maxCombo = 0;
    this.lastKillTime = 0;
    this.comboWindow = 2000;
    this.floatingTexts = [];

    this.wave = 1;
    this.postBossRecoveryUntil = 0;

    this.keys = {};
    this.mouse = { x: this.width / 2, y: this.height - 100, clicking: false };

    this.lastEnemySpawn = 0;
    this.lastPowerupSpawn = 0;
    this.lastShot = 0;

    this.backgroundOffset = 0;
    this.backgroundImage = null;
    this.playerImage = null;
    this.enemyImage = null;

    this.running = false;
    this.paused = false;
    this.onPause = null;
    this.animationFrameId = null;

    this.loadAssets();
    this.setupEventListeners();
  }

  loadAssets() {
    this.backgroundImage = new Image();
    this.backgroundImage.crossOrigin = 'anonymous';
    this.backgroundImage.src = 'https://static.prod-images.emergentagent.com/jobs/9df488b7-8900-4e46-9526-b359d371d69a/images/ae4a56b4a29a1bec20e4eed230df3f360f6469f70ed682f76e7af0e84a4f822b.png';

    this.playerImage = new Image();
    this.playerImage.crossOrigin = 'anonymous';
    this.playerImage.src = 'https://static.prod-images.emergentagent.com/jobs/9df488b7-8900-4e46-9526-b359d371d69a/images/3d365c01255f56f288e93ceb77ef8800baa455c01805a5ddfd924d2927fb0130.png';
    this.playerImage.onload = () => {
      this.playerImageProcessed = this.removeWhiteBackground(this.playerImage);
    };

    this.enemyImage = new Image();
    this.enemyImage.crossOrigin = 'anonymous';
    this.enemyImage.src = 'https://static.prod-images.emergentagent.com/jobs/9df488b7-8900-4e46-9526-b359d371d69a/images/75a6cfd647df64fad06ed24a17ff2e5e7256c20c13babd39b16345e95fb59b64.png';
    this.enemyImage.onload = () => {
      this.enemyImageProcessed = this.removeWhiteBackground(this.enemyImage);
    };
  }

  removeWhiteBackground(img) {
    const offscreen = document.createElement('canvas');
    offscreen.width = img.naturalWidth || img.width;
    offscreen.height = img.naturalHeight || img.height;
    const ctx = offscreen.getContext('2d');
    
    try {
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
      const data = imageData.data;
      
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        
        if (r > 230 && g > 230 && b > 230) {
          data[i + 3] = 0;
        } else if (r > 200 && g > 200 && b > 200) {
          const avg = (r + g + b) / 3;
          data[i + 3] = Math.max(0, 255 - (avg - 180) * 3);
        }
      }
      
      ctx.putImageData(imageData, 0, 0);
    } catch (e) {
      console.warn('Could not process image, using original:', e);
      return img;
    }
    
    return offscreen;
  }

  setupEventListeners() {
    this.keyDownHandler = (e) => {
      this.keys[e.key] = true;
      if (e.key === ' ') {
        e.preventDefault();
      }
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        this.togglePause();
      }
    };

    this.keyUpHandler = (e) => {
      this.keys[e.key] = false;
    };

    this.mouseMoveHandler = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    };

    this.mouseDownHandler = () => {
      this.mouse.clicking = true;
    };

    this.mouseUpHandler = () => {
      this.mouse.clicking = false;
    };

    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    this.canvas.addEventListener('mousemove', this.mouseMoveHandler);
    this.canvas.addEventListener('mousedown', this.mouseDownHandler);
    this.canvas.addEventListener('mouseup', this.mouseUpHandler);
  }

  start() {
    this.player = {
      x: this.width / 2,
      y: this.height - 80,
      width: 40,
      height: 40,
      speed: 5
    };

    this.lastFrameTime = performance.now();
    this.lastStatsUpdate = 0;
    this.lastMilestone = 0;
    this.running = true;
    this.gameLoop();
  }

  togglePause() {
    if (!this.running) return;
    this.paused = !this.paused;
    if (!this.paused) {
      this.lastFrameTime = performance.now();
      this.pauseOffset = (this.pauseOffset || 0) + (Date.now() - this.pauseStart);
    } else {
      this.pauseStart = Date.now();
    }
    if (this.onPause) {
      this.onPause(this.paused);
    }
  }

  forcePause() {
    if (!this.running || this.paused) return;
    this.togglePause();
  }

  gameLoop() {
    if (!this.running) return;

    const frameStart = performance.now();
    
    if (this.paused) {
      this.renderPauseOverlay();
      this.animationFrameId = requestAnimationFrame(() => this.gameLoop());
      return;
    }

    const dt = Math.min((frameStart - this.lastFrameTime) / 16.667, 2);
    this.lastFrameTime = frameStart;

    const now = Date.now();
    this.survivalTime = (now - this.startTime - (this.pauseOffset || 0)) / 1000;

    this.update(now, dt);
    this.render();

    if (now - this.lastStatsUpdate > 100) {
      this.updateStats();
      this.lastStatsUpdate = now;
    }

    this.animationFrameId = requestAnimationFrame(() => this.gameLoop());
  }

  renderPauseOverlay() {
    this.ctx.fillStyle = 'rgba(5, 5, 10, 0.7)';
    this.ctx.fillRect(0, 0, this.width, this.height);
    
    this.ctx.save();
    this.ctx.fillStyle = '#00F3FF';
    this.ctx.shadowColor = '#00F3FF';
    this.ctx.shadowBlur = 25;
    this.ctx.font = 'bold 48px "Press Start 2P", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('PAUSED', this.width / 2, this.height / 2 - 20);
    
    this.ctx.font = 'bold 14px "Press Start 2P", monospace';
    this.ctx.shadowBlur = 10;
    this.ctx.fillText('PRESS ESC OR P TO RESUME', this.width / 2, this.height / 2 + 40);
    this.ctx.restore();
    this.ctx.textAlign = 'start';
  }

  update(now, dt = 1) {
    this.dt = dt;
    this.checkMilestones();
    this.checkComboExpiry();
    this.updatePlayer(dt);
    this.autoShoot(now);
    this.updateBullets(dt);
    
    if (!this.bossActive) {
      this.updateEnemies(now, dt);
      this.checkBossSpawn();
    } else {
      this.updateBoss(now, dt);
    }
    
    this.updatePowerups(now, dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.checkCollisions();
    this.updateActivePowerups();
  }

  checkMilestones() {
    const currentMilestone = Math.floor(this.score / 100);
    if (currentMilestone > this.lastMilestone) {
      this.lastMilestone = currentMilestone;
      this.wave = currentMilestone + 1;
      this.activateMegaWeapon();
      
      this.floatingTexts.push({
        text: `WAVE ${this.wave}`,
        x: this.width / 2,
        y: this.height / 2 - 40,
        vy: -0.4,
        life: 100,
        color: '#FFEA00',
        big: true
      });
    }
  }

  activateMegaWeapon() {
    const duration = 2000;
    const existing = this.activePowerups.find(p => p.type === 'mega');
    if (existing) {
      existing.endTime = Date.now() + duration;
      existing.remaining = duration / 1000;
    } else {
      this.activePowerups.push({
        type: 'mega',
        endTime: Date.now() + duration,
        remaining: duration / 1000
      });
    }
    this.audio.powerup();
  }

  registerKill(basePoints, x, y) {
    const now = Date.now();
    
    if (now - this.lastKillTime < this.comboWindow) {
      this.combo++;
    } else {
      this.combo = 1;
    }
    this.lastKillTime = now;
    
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }
    
    const prevMultiplier = this.comboMultiplier;
    if (this.combo >= 20) this.comboMultiplier = 5;
    else if (this.combo >= 10) this.comboMultiplier = 3;
    else if (this.combo >= 5) this.comboMultiplier = 2;
    else this.comboMultiplier = 1;
    
    const points = basePoints * this.comboMultiplier;
    this.score += points;
    this.enemiesKilled++;
    
    this.floatingTexts.push({
      text: this.comboMultiplier > 1 ? `+${points} x${this.comboMultiplier}` : `+${points}`,
      x: x,
      y: y,
      vy: -1.2,
      life: 60,
      color: this.comboMultiplier >= 5 ? '#FF00FF' : (this.comboMultiplier >= 3 ? '#FFEA00' : (this.comboMultiplier >= 2 ? '#39FF14' : '#FFFFFF'))
    });
    
    if (this.comboMultiplier > prevMultiplier) {
      this.audio.powerup();
      this.floatingTexts.push({
        text: `${this.comboMultiplier}X COMBO!`,
        x: this.width / 2,
        y: this.height / 2,
        vy: -0.5,
        life: 90,
        color: this.comboMultiplier >= 5 ? '#FF00FF' : (this.comboMultiplier >= 3 ? '#FFEA00' : '#39FF14'),
        big: true
      });
    }
  }

  updateFloatingTexts(dt = 1) {
    this.floatingTexts = this.floatingTexts.filter(t => {
      t.y += t.vy * dt;
      t.life -= dt;
      return t.life > 0;
    });
  }

  checkComboExpiry() {
    if (this.combo > 0 && Date.now() - this.lastKillTime > this.comboWindow) {
      this.combo = 0;
      this.comboMultiplier = 1;
    }
  }

  autoShoot(now) {
    const hasRapidFire = this.activePowerups.some(p => p.type === 'weapon');
    const hasMega = this.activePowerups.some(p => p.type === 'mega');
    const difficulty = this.getDifficulty();
    
    let fireRate = 350 - difficulty * 15;
    fireRate = Math.max(fireRate, 120);
    
    if (hasRapidFire) {
      fireRate = Math.max(fireRate * 0.5, 80);
    }
    if (hasMega) {
      fireRate = Math.max(fireRate * 0.7, 100);
    }

    if (now - this.lastShot < fireRate) return;

    if (hasMega) {
      const angles = [-0.3, -0.15, 0, 0.15, 0.3];
      angles.forEach(angle => {
        this.bullets.push({
          x: this.player.x,
          y: this.player.y - this.player.height / 2,
          width: 5,
          height: 14,
          speed: 9,
          vx: Math.sin(angle) * 9,
          vy: -Math.cos(angle) * 9,
          color: '#FFEA00',
          isMega: true
        });
      });
      this.audio.shoot();
    } else {
      this.bullets.push({
        x: this.player.x,
        y: this.player.y - this.player.height / 2,
        width: 4,
        height: 12,
        speed: 8,
        color: '#00F3FF'
      });
      this.audio.shoot();

      if (hasRapidFire) {
        this.bullets.push({
          x: this.player.x - 15,
          y: this.player.y - this.player.height / 2,
          width: 4,
          height: 12,
          speed: 8,
          color: '#00F3FF'
        });
        this.bullets.push({
          x: this.player.x + 15,
          y: this.player.y - this.player.height / 2,
          width: 4,
          height: 12,
          speed: 8,
          color: '#00F3FF'
        });
      }
    }

    this.lastShot = now;
  }

  updatePlayer(dt = 1) {
    const hasSpeedBoost = this.activePowerups.some(p => p.type === 'speed');
    const speed = (hasSpeedBoost ? this.player.speed * 1.5 : this.player.speed) * dt;

    if (this.keys['ArrowLeft'] || this.keys['a']) {
      this.player.x = Math.max(this.player.width / 2, this.player.x - speed);
    }
    if (this.keys['ArrowRight'] || this.keys['d']) {
      this.player.x = Math.min(this.width - this.player.width / 2, this.player.x + speed);
    }
    if (this.keys['ArrowUp'] || this.keys['w']) {
      this.player.y = Math.max(this.player.height / 2, this.player.y - speed);
    }
    if (this.keys['ArrowDown'] || this.keys['s']) {
      this.player.y = Math.min(this.height - this.player.height / 2, this.player.y + speed);
    }

    const dx = this.mouse.x - this.player.x;
    const dy = this.mouse.y - this.player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance > 5) {
      this.player.x += (dx / distance) * Math.min(speed, distance);
      this.player.y += (dy / distance) * Math.min(speed, distance);

      this.player.x = Math.max(this.player.width / 2, Math.min(this.width - this.player.width / 2, this.player.x));
      this.player.y = Math.max(this.player.height / 2, Math.min(this.height - this.player.height / 2, this.player.y));
    }

    this.emitShipTrail(hasSpeedBoost);
  }

  emitShipTrail(boosted) {
    const trailColor = boosted ? '#FFEA00' : '#00F3FF';
    const baseY = this.player.y + this.player.height / 2 - 4;
    
    for (let i = 0; i < 2; i++) {
      const offsetX = (Math.random() - 0.5) * 18;
      this.particles.push({
        x: this.player.x + offsetX,
        y: baseY,
        vx: (Math.random() - 0.5) * 0.6,
        vy: 1.5 + Math.random() * 1.5,
        life: 18 + Math.random() * 10,
        color: trailColor,
        isTrail: true
      });
    }
    
    if (Math.random() < 0.4) {
      this.particles.push({
        x: this.player.x + (Math.random() - 0.5) * 4,
        y: baseY - 2,
        vx: 0,
        vy: 2,
        life: 14,
        color: '#FFFFFF',
        isTrail: true
      });
    }
  }

  shoot() {
    const now = Date.now();
    const hasRapidFire = this.activePowerups.some(p => p.type === 'weapon');
    const fireRate = hasRapidFire ? 150 : 300;

    if (now - this.lastShot < fireRate) return;

    this.bullets.push({
      x: this.player.x,
      y: this.player.y - this.player.height / 2,
      width: 4,
      height: 12,
      speed: 8,
      color: '#00F3FF'
    });

    this.audio.shoot();

    if (hasRapidFire) {
      this.bullets.push({
        x: this.player.x - 15,
        y: this.player.y - this.player.height / 2,
        width: 4,
        height: 12,
        speed: 8,
        color: '#00F3FF'
      });
      this.bullets.push({
        x: this.player.x + 15,
        y: this.player.y - this.player.height / 2,
        width: 4,
        height: 12,
        speed: 8,
        color: '#00F3FF'
      });
    }

    this.lastShot = now;
  }

  updateBullets(dt = 1) {
    this.bullets = this.bullets.filter(bullet => {
      if (bullet.isMega && bullet.vy !== undefined) {
        bullet.x += bullet.vx * dt;
        bullet.y += bullet.vy * dt;
      } else {
        bullet.y -= bullet.speed * dt;
      }
      return bullet.y > -bullet.height && bullet.x > -50 && bullet.x < this.width + 50;
    });

    this.enemyBullets = this.enemyBullets.filter(bullet => {
      if (bullet.isBossBullet && bullet.vx !== undefined) {
        bullet.x += bullet.vx * dt;
        bullet.y += bullet.vy * dt;
      } else {
        bullet.y += bullet.speed * dt;
      }
      return bullet.y < this.height + bullet.height && bullet.x > -50 && bullet.x < this.width + 50;
    });
  }

  getDifficulty() {
    const scoreDifficulty = this.score / 100;
    const timeDifficulty = Math.max(0, (this.survivalTime - 8) / 30);
    return scoreDifficulty + timeDifficulty;
  }

  updateEnemies(now, dt = 1) {
    if (now < this.postBossRecoveryUntil) {
      this.enemies = this.enemies.filter(enemy => {
        enemy.y += enemy.speed * dt;
        if (enemy.pattern === 1) enemy.x += Math.sin(enemy.y * 0.05) * 2 * dt;
        else if (enemy.pattern === 2) enemy.x += Math.cos(enemy.y * 0.03) * 3 * dt;
        enemy.x = Math.max(20, Math.min(this.width - 20, enemy.x));
        return enemy.y < this.height + enemy.height && enemy.health > 0;
      });
      return;
    }

    const difficulty = this.getDifficulty();
    const spawnRate = Math.max(1700 - difficulty * 90, 240);
    const multiSpawn = difficulty > 6 ? 2 : 1;
    const tripleSpawn = difficulty > 10 ? 1 : 0;

    if (now - this.lastEnemySpawn > spawnRate) {
      const spawnCount = multiSpawn + tripleSpawn;
      for (let i = 0; i < spawnCount; i++) {
        this.spawnEnemy(difficulty);
      }
      this.lastEnemySpawn = now;
    }

    this.enemies = this.enemies.filter(enemy => {
      enemy.y += enemy.speed * dt;

      if (enemy.pattern === 1) {
        enemy.x += Math.sin(enemy.y * 0.05) * 2 * dt;
      } else if (enemy.pattern === 2) {
        enemy.x += Math.cos(enemy.y * 0.03) * 3 * dt;
      }

      enemy.x = Math.max(20, Math.min(this.width - 20, enemy.x));

      const shootChance = (enemy.type === 'tank' ? 0.015 : (enemy.type === 'scout' ? 0.005 : 0.008)) * dt;
      if (Math.random() < shootChance && enemy.y > 0) {
        this.enemyBullets.push({
          x: enemy.x,
          y: enemy.y + enemy.height / 2,
          width: 4,
          height: 12,
          speed: 3 + difficulty * 0.2,
          color: enemy.color
        });
      }

      return enemy.y < this.height + enemy.height && enemy.health > 0;
    });
  }

  spawnEnemy(difficulty) {
    const enemySpeed = 0.8 + difficulty * 0.18;
    const typeRoll = Math.random();
    let enemyType, enemyColor, enemyHealth, enemySize;
    
    if (difficulty < 2) {
      enemyType = 'grunt';
      enemyColor = '#FF003C';
      enemyHealth = 1;
      enemySize = 40;
    } else if (typeRoll < 0.5) {
      enemyType = 'grunt';
      enemyColor = '#FF003C';
      enemyHealth = 1;
      enemySize = 40;
    } else if (typeRoll < 0.8) {
      enemyType = 'scout';
      enemyColor = '#FF8800';
      enemyHealth = 1;
      enemySize = 32;
    } else {
      enemyType = 'tank';
      enemyColor = '#B026FF';
      enemyHealth = 3;
      enemySize = 50;
    }
    
    this.enemies.push({
      x: Math.random() * (this.width - 40) + 20,
      y: -40,
      width: enemySize,
      height: enemySize,
      speed: enemyType === 'scout' ? enemySpeed * 1.6 : (enemyType === 'tank' ? enemySpeed * 0.7 : enemySpeed),
      health: enemyHealth,
      maxHealth: enemyHealth,
      pattern: Math.floor(Math.random() * 3),
      type: enemyType,
      color: enemyColor
    });
  }

  checkBossSpawn() {
    if (this.score >= this.nextBossScore && !this.bossActive) {
      this.spawnBoss();
    }
  }

  spawnBoss() {
    this.bossActive = true;
    this.enemies = [];
    this.audio.bossSpawn();
    
    const bossHealth = 15 + this.wave * 8;
    
    this.boss = {
      x: this.width / 2,
      y: -100,
      width: 80,
      height: 80,
      speed: 2,
      health: bossHealth,
      maxHealth: bossHealth,
      direction: 1,
      pattern: 0,
      phaseTimer: 0
    };
  }

  updateBoss(now, dt = 1) {
    if (!this.boss) return;

    if (this.boss.y < 100) {
      this.boss.y += this.boss.speed * dt;
    } else {
      this.boss.phaseTimer += dt;

      if (this.boss.phaseTimer < 120) {
        this.boss.x += this.boss.direction * 3 * dt;
        if (this.boss.x <= 80 || this.boss.x >= this.width - 80) {
          this.boss.direction *= -1;
        }
      } else if (this.boss.phaseTimer < 240) {
        const centerX = this.width / 2;
        const radius = 100;
        const angle = (this.boss.phaseTimer - 120) * 0.05;
        this.boss.x = centerX + Math.cos(angle) * radius;
        this.boss.y = 100 + Math.sin(angle * 2) * 30;
      } else {
        this.boss.phaseTimer = 0;
      }
    }

    if (now - this.lastBossShot > 800) {
      this.bossShoot();
      this.lastBossShot = now;
    }
  }

  bossShoot() {
    if (!this.boss || this.boss.y < 50) return;

    const spreadCount = 5;
    const spreadAngle = Math.PI / 4;
    
    for (let i = 0; i < spreadCount; i++) {
      const angle = -Math.PI / 2 + spreadAngle * (i / (spreadCount - 1) - 0.5);
      this.enemyBullets.push({
        x: this.boss.x,
        y: this.boss.y + this.boss.height / 2,
        width: 6,
        height: 6,
        speed: 5,
        vx: Math.cos(angle) * 5,
        vy: Math.sin(angle) * 5,
        color: '#FF003C',
        isBossBullet: true
      });
    }

    this.enemyBullets.push({
      x: this.boss.x,
      y: this.boss.y + this.boss.height / 2,
      width: 8,
      height: 8,
      speed: 3,
      vx: (this.player.x - this.boss.x) * 0.02,
      vy: 4,
      color: '#FFEA00',
      isBossBullet: true
    });
  }

  defeatBoss() {
    const bossX = this.boss.x;
    const bossY = this.boss.y;
    const scoreBonus = 100 * this.bossLevel;
    this.score += scoreBonus;
    this.enemiesKilled++;
    this.audio.bossDefeat();
    
    this.createExplosion(bossX, bossY, '#FF003C');
    this.createExplosion(bossX - 20, bossY - 20, '#FFEA00');
    this.createExplosion(bossX + 20, bossY + 20, '#00F3FF');
    
    for (let i = 0; i < 30; i++) {
      setTimeout(() => {
        this.createExplosion(
          bossX + (Math.random() - 0.5) * 60,
          bossY + (Math.random() - 0.5) * 60,
          ['#FF003C', '#FFEA00', '#00F3FF', '#39FF14'][Math.floor(Math.random() * 4)]
        );
      }, i * 50);
    }
    
    this.powerups.push({
      x: bossX,
      y: bossY,
      width: 30,
      height: 30,
      speed: 1.5,
      type: ['shield', 'weapon', 'speed'][Math.floor(Math.random() * 3)]
    });
    
    this.boss = null;
    this.bossActive = false;
    this.bossLevel++;
    this.nextBossScore += 500;
    this.postBossRecoveryUntil = Date.now() + 4000;
    this.lastEnemySpawn = Date.now() + 2000;
    
    this.floatingTexts.push({
      text: 'BOSS DOWN!',
      x: this.width / 2,
      y: this.height / 2,
      vy: -0.4,
      life: 100,
      color: '#39FF14',
      big: true
    });
  }


  updatePowerups(now, dt = 1) {
    const difficulty = this.getDifficulty();
    const spawnInterval = Math.max(8000 - difficulty * 300, 5000);
    
    if (now - this.lastPowerupSpawn > spawnInterval) {
      const types = ['shield', 'weapon', 'speed'];
      const type = types[Math.floor(Math.random() * types.length)];
      
      this.powerups.push({
        x: Math.random() * (this.width - 30) + 15,
        y: -30,
        width: 30,
        height: 30,
        speed: 2,
        type: type
      });
      this.lastPowerupSpawn = now;
    }

    this.powerups = this.powerups.filter(powerup => {
      powerup.y += powerup.speed * dt;
      return powerup.y < this.height + powerup.height;
    });
  }

  updateParticles(dt = 1) {
    this.particles = this.particles.filter(particle => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
      return particle.life > 0;
    });
  }

  updateActivePowerups() {
    const now = Date.now();
    this.activePowerups = this.activePowerups.filter(powerup => {
      powerup.remaining = (powerup.endTime - now) / 1000;
      return now < powerup.endTime;
    });
  }

  checkCollisions() {
    this.bullets.forEach((bullet, bulletIndex) => {
      this.enemies.forEach((enemy, enemyIndex) => {
        if (this.isColliding(bullet, enemy)) {
          this.bullets.splice(bulletIndex, 1);
          enemy.health--;
          if (enemy.health <= 0) {
            this.enemies.splice(enemyIndex, 1);
            this.registerKill(5, enemy.x, enemy.y);
            this.createExplosion(enemy.x, enemy.y, enemy.color);
            this.audio.enemyExplode();
          } else {
            this.createExplosion(bullet.x, bullet.y, '#FFEA00');
          }
        }
      });

      if (this.boss && this.isColliding(bullet, this.boss)) {
        this.bullets.splice(bulletIndex, 1);
        this.boss.health--;
        this.createExplosion(bullet.x, bullet.y, '#FFEA00');
        this.audio.bossHit();
        
        if (this.boss.health <= 0) {
          this.defeatBoss();
        }
      }
    });

    const now = Date.now();
    const hasShield = this.activePowerups.some(p => p.type === 'shield');
    const isInvulnerable = hasShield || now < this.invulnerableUntil;

    if (!isInvulnerable) {
      this.enemies.forEach((enemy, index) => {
        if (this.isColliding(this.player, enemy)) {
          this.enemies.splice(index, 1);
          this.health--;
          this.invulnerableUntil = now + 1500;
          this.createExplosion(enemy.x, enemy.y, '#FFEA00');
          this.audio.playerHit();
          if (this.health <= 0) {
            this.gameOver();
          }
        }
      });

      if (this.boss && this.isColliding(this.player, this.boss)) {
        this.health--;
        this.invulnerableUntil = now + 1500;
        this.createExplosion(this.player.x, this.player.y, '#FFEA00');
        this.audio.playerHit();
        if (this.health <= 0) {
          this.gameOver();
        }
      }

      this.enemyBullets.forEach((bullet, index) => {
        if (this.isColliding(this.player, bullet)) {
          this.enemyBullets.splice(index, 1);
          this.health--;
          this.invulnerableUntil = now + 1500;
          this.createExplosion(this.player.x, this.player.y, '#FFEA00');
          this.audio.playerHit();
          if (this.health <= 0) {
            this.gameOver();
          }
        }
      });
    }

    this.powerups.forEach((powerup, index) => {
      if (this.isColliding(this.player, powerup)) {
        this.powerups.splice(index, 1);
        this.activatePowerup(powerup.type);
        this.createExplosion(powerup.x, powerup.y, '#39FF14');
        this.audio.powerup();
      }
    });
  }

  isColliding(obj1, obj2) {
    return (
      obj1.x < obj2.x + obj2.width / 2 &&
      obj1.x + obj1.width / 2 > obj2.x &&
      obj1.y < obj2.y + obj2.height / 2 &&
      obj1.y + obj1.height / 2 > obj2.y
    );
  }

  activatePowerup(type) {
    const duration = 10000;
    this.activePowerups.push({
      type: type,
      endTime: Date.now() + duration,
      remaining: duration / 1000
    });
  }

  createExplosion(x, y, color) {
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        life: 30,
        color: color
      });
    }
  }

  render() {
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, this.width, this.height);

    if (this.backgroundImage.complete) {
      const difficulty = this.getDifficulty();
      const scrollSpeed = (1 + difficulty * 0.2) * (this.dt || 1);
      this.backgroundOffset += scrollSpeed;
      
      const bgHeight = this.height;
      const bgY1 = this.backgroundOffset % bgHeight;
      const bgY2 = bgY1 - bgHeight;

      this.ctx.drawImage(this.backgroundImage, 0, bgY1, this.width, bgHeight);
      this.ctx.drawImage(this.backgroundImage, 0, bgY2, this.width, bgHeight);
    }

    this.renderParticles();
    this.renderPlayer();
    this.renderBullets();
    this.renderEnemies();
    this.renderBoss();
    this.renderPowerups();
    this.renderFloatingTexts();
  }

  renderFloatingTexts() {
    this.floatingTexts.forEach(t => {
      this.ctx.save();
      this.ctx.globalAlpha = Math.min(1, t.life / 30);
      this.ctx.fillStyle = t.color;
      this.ctx.shadowColor = t.color;
      this.ctx.shadowBlur = t.big ? 20 : 10;
      this.ctx.font = t.big ? 'bold 28px "Press Start 2P", monospace' : 'bold 14px "Press Start 2P", monospace';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(t.text, t.x, t.y);
      this.ctx.restore();
    });
    this.ctx.textAlign = 'start';
  }

  renderPlayer() {
    const hasShield = this.activePowerups.some(p => p.type === 'shield');
    const now = Date.now();
    const isInvulnerable = now < this.invulnerableUntil;
    
    this.ctx.save();
    
    if (hasShield) {
      this.ctx.strokeStyle = '#39FF14';
      this.ctx.lineWidth = 3;
      this.ctx.shadowColor = '#39FF14';
      this.ctx.shadowBlur = 20;
      this.ctx.beginPath();
      this.ctx.arc(this.player.x, this.player.y, this.player.width / 2 + 10, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.shadowBlur = 0;
    }

    if (isInvulnerable && !hasShield) {
      this.ctx.globalAlpha = Math.sin(Date.now() / 100) * 0.5 + 0.5;
    }

    this.ctx.shadowColor = '#00F3FF';
    this.ctx.shadowBlur = 15;

    const playerImg = this.playerImageProcessed || this.playerImage;
    if (playerImg && (this.playerImage.complete)) {
      this.ctx.drawImage(
        playerImg,
        this.player.x - this.player.width / 2,
        this.player.y - this.player.height / 2,
        this.player.width,
        this.player.height
      );
    } else {
      this.ctx.fillStyle = '#00F3FF';
      this.ctx.beginPath();
      this.ctx.moveTo(this.player.x, this.player.y - this.player.height / 2);
      this.ctx.lineTo(this.player.x + this.player.width / 2, this.player.y + this.player.height / 2);
      this.ctx.lineTo(this.player.x - this.player.width / 2, this.player.y + this.player.height / 2);
      this.ctx.closePath();
      this.ctx.fill();
    }
    
    this.ctx.restore();
  }

  renderBullets() {
    this.bullets.forEach(bullet => {
      this.ctx.save();
      this.ctx.shadowColor = bullet.color;
      this.ctx.shadowBlur = 12;
      this.ctx.fillStyle = bullet.color;
      
      this.ctx.beginPath();
      this.ctx.ellipse(
        bullet.x, 
        bullet.y + bullet.height / 2, 
        bullet.width / 2 + 1, 
        bullet.height / 2 + 2, 
        0, 0, Math.PI * 2
      );
      this.ctx.fill();
      
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.beginPath();
      this.ctx.ellipse(
        bullet.x, 
        bullet.y + bullet.height / 2, 
        bullet.width / 4, 
        bullet.height / 3, 
        0, 0, Math.PI * 2
      );
      this.ctx.fill();
      this.ctx.restore();
    });

    this.enemyBullets.forEach(bullet => {
      this.ctx.save();
      this.ctx.shadowColor = bullet.color;
      this.ctx.shadowBlur = 12;
      this.ctx.fillStyle = bullet.color;
      
      this.ctx.beginPath();
      this.ctx.arc(bullet.x, bullet.y, bullet.width / 2 + 2, 0, Math.PI * 2);
      this.ctx.fill();
      
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.beginPath();
      this.ctx.arc(bullet.x, bullet.y, bullet.width / 3, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });
  }

  renderEnemies() {
    this.enemies.forEach(enemy => {
      this.ctx.save();
      
      const auraSize = 12 + Math.sin(Date.now() * 0.005) * 4;
      this.ctx.shadowColor = enemy.color;
      this.ctx.shadowBlur = auraSize;
      
      if (this.enemyImage.complete) {
        const enemyImg = this.enemyImageProcessed || this.enemyImage;
        if (enemy.type === 'scout') {
          this.ctx.filter = 'hue-rotate(40deg) brightness(1.3) saturate(1.4)';
        } else if (enemy.type === 'tank') {
          this.ctx.filter = 'hue-rotate(280deg) brightness(1.1) saturate(1.6)';
        } else {
          this.ctx.filter = 'brightness(1.1) saturate(1.3)';
        }
        
        this.ctx.drawImage(
          enemyImg,
          enemy.x - enemy.width / 2,
          enemy.y - enemy.height / 2,
          enemy.width,
          enemy.height
        );
        
        this.ctx.shadowBlur = auraSize / 2;
        this.ctx.drawImage(
          enemyImg,
          enemy.x - enemy.width / 2,
          enemy.y - enemy.height / 2,
          enemy.width,
          enemy.height
        );
        
        this.ctx.filter = 'none';
      } else {
        this.ctx.fillStyle = enemy.color;
        this.ctx.beginPath();
        this.ctx.moveTo(enemy.x, enemy.y - enemy.height / 2);
        this.ctx.lineTo(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
        this.ctx.lineTo(enemy.x - enemy.width / 2, enemy.y + enemy.height / 2);
        this.ctx.closePath();
        this.ctx.fill();
      }
      
      this.ctx.shadowBlur = 0;
      this.ctx.restore();
      
      if (enemy.type === 'tank' && enemy.maxHealth > 1 && enemy.health < enemy.maxHealth) {
        const barWidth = enemy.width;
        const barHeight = 3;
        const healthPercent = enemy.health / enemy.maxHealth;
        
        this.ctx.fillStyle = 'rgba(0,0,0,0.6)';
        this.ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.height / 2 - 8, barWidth, barHeight);
        
        this.ctx.fillStyle = enemy.color;
        this.ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.height / 2 - 8, barWidth * healthPercent, barHeight);
      }
    });
  }

  renderBoss() {
    if (!this.boss) return;
    
    this.ctx.save();
    
    const pulseGlow = 25 + Math.sin(Date.now() * 0.005) * 10;
    this.ctx.shadowColor = '#FF003C';
    this.ctx.shadowBlur = pulseGlow;
    
    if (this.enemyImage.complete) {
      const enemyImg = this.enemyImageProcessed || this.enemyImage;
      this.ctx.filter = 'hue-rotate(0deg) brightness(1.4) saturate(2.2) contrast(1.3)';
      this.ctx.drawImage(
        enemyImg,
        this.boss.x - this.boss.width / 2,
        this.boss.y - this.boss.height / 2,
        this.boss.width,
        this.boss.height
      );
      
      this.ctx.shadowBlur = pulseGlow / 2;
      this.ctx.drawImage(
        enemyImg,
        this.boss.x - this.boss.width / 2,
        this.boss.y - this.boss.height / 2,
        this.boss.width,
        this.boss.height
      );
      this.ctx.filter = 'none';
    }
    
    this.ctx.shadowBlur = 0;
    this.ctx.restore();
    
    const barWidth = this.width * 0.6;
    const barHeight = 16;
    const barX = (this.width - barWidth) / 2;
    const barY = 20;
    const healthPercent = this.boss.health / this.boss.maxHealth;
    
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    this.ctx.fillRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4);
    
    this.ctx.strokeStyle = '#FF003C';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(barX, barY, barWidth, barHeight);
    
    const healthColor = healthPercent > 0.5 ? '#FF003C' : (healthPercent > 0.25 ? '#FFEA00' : '#FF8800');
    this.ctx.fillStyle = healthColor;
    this.ctx.shadowColor = healthColor;
    this.ctx.shadowBlur = 10;
    this.ctx.fillRect(barX + 2, barY + 2, (barWidth - 4) * healthPercent, barHeight - 4);
    this.ctx.shadowBlur = 0;
    
    this.ctx.fillStyle = '#FF003C';
    this.ctx.font = 'bold 14px "Press Start 2P", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.shadowColor = '#FF003C';
    this.ctx.shadowBlur = 10;
    this.ctx.fillText(`BOSS LV.${this.bossLevel}  ${this.boss.health}/${this.boss.maxHealth}`, this.width / 2, barY + barHeight + 18);
    this.ctx.shadowBlur = 0;
    this.ctx.textAlign = 'start';
  }

  renderPowerups() {
    const symbols = {
      shield: 'S',
      weapon: 'W',
      speed: '>>'
    };
    const colors = {
      shield: '#39FF14',
      weapon: '#00F3FF',
      speed: '#FFEA00'
    };

    this.powerups.forEach(powerup => {
      const color = colors[powerup.type];
      const symbol = symbols[powerup.type];
      const rotation = Date.now() * 0.003;
      const pulse = Math.sin(Date.now() * 0.008) * 0.15 + 1;
      const size = powerup.width / 2 * pulse;
      
      this.ctx.save();
      this.ctx.translate(powerup.x, powerup.y);
      this.ctx.rotate(rotation);
      
      this.ctx.shadowColor = color;
      this.ctx.shadowBlur = 20;
      
      this.ctx.fillStyle = color;
      this.ctx.beginPath();
      this.ctx.moveTo(0, -size);
      this.ctx.lineTo(size, 0);
      this.ctx.lineTo(0, size);
      this.ctx.lineTo(-size, 0);
      this.ctx.closePath();
      this.ctx.fill();
      
      this.ctx.strokeStyle = '#FFF';
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();
      
      this.ctx.restore();
      
      this.ctx.save();
      this.ctx.fillStyle = '#000';
      this.ctx.font = 'bold 10px "Press Start 2P", monospace';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(symbol, powerup.x, powerup.y);
      this.ctx.restore();
    });
  }

  renderParticles() {
    this.particles.forEach(particle => {
      this.ctx.save();
      this.ctx.fillStyle = particle.color;
      this.ctx.shadowColor = particle.color;
      
      if (particle.isTrail) {
        const fade = particle.life / 25;
        this.ctx.shadowBlur = 6;
        this.ctx.globalAlpha = Math.min(1, fade * 0.8);
        this.ctx.beginPath();
        this.ctx.arc(particle.x, particle.y, 2 * fade + 0.5, 0, Math.PI * 2);
        this.ctx.fill();
      } else {
        this.ctx.shadowBlur = 8;
        this.ctx.globalAlpha = particle.life / 30;
        this.ctx.beginPath();
        this.ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
        this.ctx.fill();
      }
      this.ctx.restore();
    });
  }

  updateStats() {
    const comboTimeLeft = Math.max(0, this.comboWindow - (Date.now() - this.lastKillTime)) / 1000;
    this.onStatsUpdate({
      score: this.score,
      health: this.health,
      survivalTime: this.survivalTime,
      enemiesKilled: this.enemiesKilled,
      activePowerups: this.activePowerups,
      combo: this.combo,
      comboMultiplier: this.comboMultiplier,
      comboTimeLeft: comboTimeLeft,
      wave: this.wave
    });
  }

  gameOver() {
    this.running = false;
    this.audio.gameOver();
    if (this.onGameOver) {
      this.onGameOver({
        score: this.score,
        health: 0,
        survivalTime: this.survivalTime,
        enemiesKilled: this.enemiesKilled,
        activePowerups: [],
        maxCombo: this.maxCombo,
        wave: this.wave
      });
    }
  }

  cleanup() {
    this.running = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }

    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    this.canvas.removeEventListener('mousemove', this.mouseMoveHandler);
    this.canvas.removeEventListener('mousedown', this.mouseDownHandler);
    this.canvas.removeEventListener('mouseup', this.mouseUpHandler);
  }
}

export default GameEngine;