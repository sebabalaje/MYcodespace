class GameEngine {
  constructor(canvas, onStatsUpdate) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onStatsUpdate = onStatsUpdate;
    this.onGameOver = null;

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
    this.animationFrameId = null;

    this.loadAssets();
    this.setupEventListeners();
  }

  loadAssets() {
    this.backgroundImage = new Image();
    this.backgroundImage.src = 'https://static.prod-images.emergentagent.com/jobs/9df488b7-8900-4e46-9526-b359d371d69a/images/ae4a56b4a29a1bec20e4eed230df3f360f6469f70ed682f76e7af0e84a4f822b.png';

    this.playerImage = new Image();
    this.playerImage.src = 'https://static.prod-images.emergentagent.com/jobs/9df488b7-8900-4e46-9526-b359d371d69a/images/3d365c01255f56f288e93ceb77ef8800baa455c01805a5ddfd924d2927fb0130.png';

    this.enemyImage = new Image();
    this.enemyImage.src = 'https://static.prod-images.emergentagent.com/jobs/9df488b7-8900-4e46-9526-b359d371d69a/images/75a6cfd647df64fad06ed24a17ff2e5e7256c20c13babd39b16345e95fb59b64.png';
  }

  setupEventListeners() {
    this.keyDownHandler = (e) => {
      this.keys[e.key] = true;
      if (e.key === ' ') {
        e.preventDefault();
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

    this.running = true;
    this.gameLoop();
  }

  gameLoop() {
    if (!this.running) return;

    const now = Date.now();
    this.survivalTime = (now - this.startTime) / 1000;

    this.update(now);
    this.render();

    this.updateStats();

    this.animationFrameId = requestAnimationFrame(() => this.gameLoop());
  }

  update(now) {
    this.updatePlayer();
    this.autoShoot(now);
    this.updateBullets();
    
    if (!this.bossActive) {
      this.updateEnemies(now);
      this.checkBossSpawn();
    } else {
      this.updateBoss(now);
    }
    
    this.updatePowerups(now);
    this.updateParticles();
    this.checkCollisions();
    this.updateActivePowerups();
  }

  autoShoot(now) {
    const hasRapidFire = this.activePowerups.some(p => p.type === 'weapon');
    const difficulty = this.getDifficulty();
    
    let fireRate = 350 - difficulty * 15;
    fireRate = Math.max(fireRate, 120);
    
    if (hasRapidFire) {
      fireRate = Math.max(fireRate * 0.5, 80);
    }

    if (now - this.lastShot < fireRate) return;

    this.bullets.push({
      x: this.player.x,
      y: this.player.y - this.player.height / 2,
      width: 4,
      height: 12,
      speed: 8,
      color: '#00F3FF'
    });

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

  updatePlayer() {
    const hasSpeedBoost = this.activePowerups.some(p => p.type === 'speed');
    const speed = hasSpeedBoost ? this.player.speed * 1.5 : this.player.speed;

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

  updateBullets() {
    this.bullets = this.bullets.filter(bullet => {
      bullet.y -= bullet.speed;
      return bullet.y > -bullet.height;
    });

    this.enemyBullets = this.enemyBullets.filter(bullet => {
      if (bullet.isBossBullet && bullet.vx !== undefined) {
        bullet.x += bullet.vx;
        bullet.y += bullet.vy;
      } else {
        bullet.y += bullet.speed;
      }
      return bullet.y < this.height + bullet.height && bullet.x > -50 && bullet.x < this.width + 50;
    });
  }

  getDifficulty() {
    const scoreDifficulty = this.score / 150;
    const timeDifficulty = Math.max(0, (this.survivalTime - 10) / 40);
    return scoreDifficulty + timeDifficulty;
  }

  updateEnemies(now) {
    const difficulty = this.getDifficulty();
    const spawnRate = Math.max(1200 - difficulty * 60, 250);

    if (now - this.lastEnemySpawn > spawnRate) {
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
      this.lastEnemySpawn = now;
    }

    this.enemies = this.enemies.filter(enemy => {
      enemy.y += enemy.speed;

      if (enemy.pattern === 1) {
        enemy.x += Math.sin(enemy.y * 0.05) * 2;
      } else if (enemy.pattern === 2) {
        enemy.x += Math.cos(enemy.y * 0.03) * 3;
      }

      enemy.x = Math.max(20, Math.min(this.width - 20, enemy.x));

      const shootChance = enemy.type === 'tank' ? 0.015 : (enemy.type === 'scout' ? 0.005 : 0.008);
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

  checkBossSpawn() {
    if (this.score >= this.nextBossScore && !this.bossActive) {
      this.spawnBoss();
    }
  }

  spawnBoss() {
    this.bossActive = true;
    this.enemies = [];
    
    const bossHealth = 10 + (this.bossLevel - 1) * 5;
    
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

  updateBoss(now) {
    if (!this.boss) return;

    if (this.boss.y < 100) {
      this.boss.y += this.boss.speed;
    } else {
      this.boss.phaseTimer++;

      if (this.boss.phaseTimer < 120) {
        this.boss.x += this.boss.direction * 3;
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
  }


  updatePowerups(now) {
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
      powerup.y += powerup.speed;
      return powerup.y < this.height + powerup.height;
    });
  }

  updateParticles() {
    this.particles = this.particles.filter(particle => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.life -= 1;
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
            const points = enemy.type === 'tank' ? 30 : (enemy.type === 'scout' ? 15 : 10);
            this.score += points;
            this.enemiesKilled++;
            this.createExplosion(enemy.x, enemy.y, enemy.color);
          } else {
            this.createExplosion(bullet.x, bullet.y, '#FFEA00');
          }
        }
      });

      if (this.boss && this.isColliding(bullet, this.boss)) {
        this.bullets.splice(bulletIndex, 1);
        this.boss.health--;
        this.createExplosion(bullet.x, bullet.y, '#FFEA00');
        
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
          if (this.health <= 0) {
            this.gameOver();
          }
        }
      });

      if (this.boss && this.isColliding(this.player, this.boss)) {
        this.health--;
        this.invulnerableUntil = now + 1500;
        this.createExplosion(this.player.x, this.player.y, '#FFEA00');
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
      const scrollSpeed = 1 + difficulty * 0.2;
      this.backgroundOffset += scrollSpeed;
      
      const bgHeight = this.height;
      const bgY1 = this.backgroundOffset % bgHeight;
      const bgY2 = bgY1 - bgHeight;

      this.ctx.drawImage(this.backgroundImage, 0, bgY1, this.width, bgHeight);
      this.ctx.drawImage(this.backgroundImage, 0, bgY2, this.width, bgHeight);
    }

    this.renderPlayer();
    this.renderBullets();
    this.renderEnemies();
    this.renderBoss();
    this.renderPowerups();
    this.renderParticles();
  }

  renderPlayer() {
    const hasShield = this.activePowerups.some(p => p.type === 'shield');
    const now = Date.now();
    const isInvulnerable = now < this.invulnerableUntil;
    
    if (hasShield) {
      this.ctx.strokeStyle = '#39FF14';
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(this.player.x, this.player.y, this.player.width / 2 + 10, 0, Math.PI * 2);
      this.ctx.stroke();
    }

    if (isInvulnerable && !hasShield) {
      this.ctx.globalAlpha = Math.sin(Date.now() / 100) * 0.5 + 0.5;
    }

    if (this.playerImage.complete) {
      this.ctx.drawImage(
        this.playerImage,
        this.player.x - this.player.width / 2,
        this.player.y - this.player.height / 2,
        this.player.width,
        this.player.height
      );
    } else {
      this.ctx.fillStyle = '#00F3FF';
      this.ctx.fillRect(
        this.player.x - this.player.width / 2,
        this.player.y - this.player.height / 2,
        this.player.width,
        this.player.height
      );
    }

    this.ctx.globalAlpha = 1;
  }

  renderBullets() {
    this.bullets.forEach(bullet => {
      this.ctx.fillStyle = bullet.color;
      this.ctx.fillRect(bullet.x - bullet.width / 2, bullet.y, bullet.width, bullet.height);
      
      this.ctx.shadowColor = bullet.color;
      this.ctx.shadowBlur = 10;
      this.ctx.fillRect(bullet.x - bullet.width / 2, bullet.y, bullet.width, bullet.height);
      this.ctx.shadowBlur = 0;
    });

    this.enemyBullets.forEach(bullet => {
      this.ctx.fillStyle = bullet.color;
      this.ctx.fillRect(bullet.x - bullet.width / 2, bullet.y, bullet.width, bullet.height);
      
      this.ctx.shadowColor = bullet.color;
      this.ctx.shadowBlur = 10;
      this.ctx.fillRect(bullet.x - bullet.width / 2, bullet.y, bullet.width, bullet.height);
      this.ctx.shadowBlur = 0;
    });
  }

  renderEnemies() {
    this.enemies.forEach(enemy => {
      this.ctx.save();
      
      this.ctx.shadowColor = enemy.color;
      this.ctx.shadowBlur = 15;
      
      const aura = 4 + Math.sin(Date.now() * 0.005) * 2;
      this.ctx.strokeStyle = enemy.color;
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(
        enemy.x - enemy.width / 2 - aura / 2,
        enemy.y - enemy.height / 2 - aura / 2,
        enemy.width + aura,
        enemy.height + aura
      );
      
      if (this.enemyImage.complete) {
        if (enemy.type === 'scout') {
          this.ctx.filter = 'hue-rotate(40deg) brightness(1.2)';
        } else if (enemy.type === 'tank') {
          this.ctx.filter = 'hue-rotate(280deg) brightness(0.9) saturate(1.5)';
        }
        
        this.ctx.drawImage(
          this.enemyImage,
          enemy.x - enemy.width / 2,
          enemy.y - enemy.height / 2,
          enemy.width,
          enemy.height
        );
        
        this.ctx.filter = 'none';
      } else {
        this.ctx.fillStyle = enemy.color;
        this.ctx.fillRect(
          enemy.x - enemy.width / 2,
          enemy.y - enemy.height / 2,
          enemy.width,
          enemy.height
        );
      }
      
      this.ctx.shadowBlur = 0;
      
      if (enemy.type === 'tank' && enemy.maxHealth > 1) {
        const barWidth = enemy.width;
        const barHeight = 3;
        const healthPercent = enemy.health / enemy.maxHealth;
        
        this.ctx.fillStyle = '#333';
        this.ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.height / 2 - 8, barWidth, barHeight);
        
        this.ctx.fillStyle = enemy.color;
        this.ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.height / 2 - 8, barWidth * healthPercent, barHeight);
      }
      
      this.ctx.restore();
    });
  }

  renderBoss() {
    if (!this.boss) return;
    
    this.ctx.save();
    
    const pulseSize = Math.sin(Date.now() * 0.005) * 5 + 10;
    this.ctx.strokeStyle = '#FF003C';
    this.ctx.lineWidth = 3;
    this.ctx.shadowColor = '#FF003C';
    this.ctx.shadowBlur = 25;
    this.ctx.strokeRect(
      this.boss.x - this.boss.width / 2 - pulseSize / 2,
      this.boss.y - this.boss.height / 2 - pulseSize / 2,
      this.boss.width + pulseSize,
      this.boss.height + pulseSize
    );
    
    if (this.enemyImage.complete) {
      this.ctx.filter = 'hue-rotate(0deg) brightness(1.3) saturate(2) contrast(1.2)';
      this.ctx.drawImage(
        this.enemyImage,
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
    this.ctx.fillText(`BOSS LV.${this.bossLevel}`, this.width / 2, barY + barHeight + 18);
    this.ctx.shadowBlur = 0;
    this.ctx.textAlign = 'start';
  }

  renderPowerups() {
    this.powerups.forEach(powerup => {
      const colors = {
        shield: '#39FF14',
        weapon: '#00F3FF',
        speed: '#FFEA00'
      };

      this.ctx.fillStyle = colors[powerup.type];
      this.ctx.fillRect(
        powerup.x - powerup.width / 2,
        powerup.y - powerup.height / 2,
        powerup.width,
        powerup.height
      );

      this.ctx.strokeStyle = colors[powerup.type];
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(
        powerup.x - powerup.width / 2,
        powerup.y - powerup.height / 2,
        powerup.width,
        powerup.height
      );
    });
  }

  renderParticles() {
    this.particles.forEach(particle => {
      this.ctx.fillStyle = particle.color;
      this.ctx.globalAlpha = particle.life / 30;
      this.ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
      this.ctx.globalAlpha = 1;
    });
  }

  updateStats() {
    this.onStatsUpdate({
      score: this.score,
      health: this.health,
      survivalTime: this.survivalTime,
      enemiesKilled: this.enemiesKilled,
      activePowerups: this.activePowerups
    });
  }

  gameOver() {
    this.running = false;
    if (this.onGameOver) {
      this.onGameOver({
        score: this.score,
        health: 0,
        survivalTime: this.survivalTime,
        enemiesKilled: this.enemiesKilled,
        activePowerups: []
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