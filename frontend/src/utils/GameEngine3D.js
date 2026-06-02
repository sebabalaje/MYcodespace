import * as THREE from 'three';
import audioManager from './AudioManager';

const WORLD_WIDTH = 30;
const WORLD_HEIGHT = 18;
const PLAYER_BOUNDS_X = 12;
const PLAYER_BOUNDS_Y = 7;

class GameEngine3D {
  constructor(container, onStatsUpdate) {
    this.container = container;
    this.onStatsUpdate = onStatsUpdate;
    this.onGameOver = null;
    this.onPause = null;
    this.audio = audioManager;

    this.width = container.clientWidth;
    this.height = container.clientHeight;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05050a, 0.012);

    this.camera = new THREE.PerspectiveCamera(60, this.width / this.height, 0.1, 200);
    this.camera.position.set(0, 4, 12);
    this.camera.lookAt(0, 0, -10);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(this.width, this.height);
    this.renderer.setClearColor(0x05050a, 1);
    container.appendChild(this.renderer.domElement);

    this.score = 0;
    this.health = 3;
    this.enemiesKilled = 0;
    this.survivalTime = 0;
    this.startTime = Date.now();
    this.lastFrameTime = performance.now();
    this.pauseStart = 0;
    this.pauseOffset = 0;
    this.lastStatsUpdate = 0;
    this.lastShot = 0;
    this.lastEnemySpawn = 0;
    this.lastPowerupSpawn = 0;
    this.lastMilestone = 0;
    this.wave = 1;
    this.invulnerableUntil = 0;
    this.postBossRecoveryUntil = 0;

    this.combo = 0;
    this.comboMultiplier = 1;
    this.lastKillTime = 0;
    this.comboWindow = 2000;

    this.activePowerups = [];
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.powerups = [];
    this.particles = [];

    this.keys = {};
    this.mouse = { x: 0, y: 0 };

    this.running = false;
    this.paused = false;
    this.animationFrameId = null;

    this.buildScene();
    this.setupEventListeners();
  }

  buildScene() {
    const ambient = new THREE.AmbientLight(0x404060, 0.6);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0x00f3ff, 0.8);
    dirLight.position.set(5, 10, 5);
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xff003c, 0.4);
    rimLight.position.set(-5, 5, -10);
    this.scene.add(rimLight);

    this.buildStarfield();
    this.buildPlayer();
    this.buildGrid();
  }

  buildStarfield() {
    const starCount = 1500;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    
    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 200;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 100;
      positions[i * 3 + 2] = -Math.random() * 180;
      
      const tint = Math.random();
      if (tint < 0.3) {
        colors[i * 3] = 0.5; colors[i * 3 + 1] = 0.9; colors[i * 3 + 2] = 1.0;
      } else if (tint < 0.5) {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.5; colors[i * 3 + 2] = 0.9;
      } else {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 1.0; colors[i * 3 + 2] = 1.0;
      }
    }
    
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    
    const mat = new THREE.PointsMaterial({ 
      size: 0.2, 
      vertexColors: true, 
      transparent: true, 
      opacity: 0.9,
      sizeAttenuation: true 
    });
    
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  buildGrid() {
    const grid = new THREE.GridHelper(200, 50, 0x00f3ff, 0x002030);
    grid.position.y = -8;
    grid.material.transparent = true;
    grid.material.opacity = 0.3;
    this.scene.add(grid);
    this.grid = grid;
  }

  buildPlayer() {
    const group = new THREE.Group();
    
    const bodyGeo = new THREE.ConeGeometry(0.6, 1.8, 8);
    bodyGeo.rotateX(-Math.PI / 2);
    const bodyMat = new THREE.MeshStandardMaterial({ 
      color: 0xaaccff, 
      emissive: 0x0066aa, 
      emissiveIntensity: 0.5,
      metalness: 0.7,
      roughness: 0.3
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    group.add(body);

    const wingGeo = new THREE.BoxGeometry(2.2, 0.15, 0.8);
    const wingMat = new THREE.MeshStandardMaterial({ 
      color: 0x6688aa, 
      emissive: 0x00f3ff, 
      emissiveIntensity: 0.4,
      metalness: 0.6 
    });
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.position.set(0, 0, 0.2);
    group.add(wing);

    const engineGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const engineMat = new THREE.MeshBasicMaterial({ color: 0x00f3ff });
    const engineL = new THREE.Mesh(engineGeo, engineMat);
    engineL.position.set(-0.5, 0, 0.6);
    group.add(engineL);
    const engineR = new THREE.Mesh(engineGeo, engineMat);
    engineR.position.set(0.5, 0, 0.6);
    group.add(engineR);
    this.engineMeshes = [engineL, engineR];

    const playerLight = new THREE.PointLight(0x00f3ff, 1.2, 8);
    playerLight.position.set(0, 0.5, 0.5);
    group.add(playerLight);
    
    group.position.set(0, 0, 4);
    this.scene.add(group);
    this.player = {
      mesh: group,
      vx: 0,
      vy: 0,
      radius: 1.2
    };
  }

  setupEventListeners() {
    this.keyDownHandler = (e) => {
      this.keys[e.key] = true;
      if (e.key === ' ') e.preventDefault();
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        this.togglePause();
      }
    };
    this.keyUpHandler = (e) => { this.keys[e.key] = false; };
    this.mouseMoveHandler = (e) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    this.resizeHandler = () => {
      this.width = this.container.clientWidth;
      this.height = this.container.clientHeight;
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width, this.height);
    };

    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    this.renderer.domElement.addEventListener('mousemove', this.mouseMoveHandler);
    window.addEventListener('resize', this.resizeHandler);
  }

  start() {
    this.running = true;
    this.lastFrameTime = performance.now();
    this.gameLoop();
  }

  togglePause() {
    if (!this.running) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.pauseStart = Date.now();
    } else {
      this.lastFrameTime = performance.now();
      this.pauseOffset += Date.now() - this.pauseStart;
    }
    if (this.onPause) this.onPause(this.paused);
  }

  gameLoop() {
    if (!this.running) return;
    const frameStart = performance.now();
    
    if (this.paused) {
      this.renderer.render(this.scene, this.camera);
      this.animationFrameId = requestAnimationFrame(() => this.gameLoop());
      return;
    }

    const dt = Math.min((frameStart - this.lastFrameTime) / 16.667, 2);
    this.lastFrameTime = frameStart;

    const now = Date.now();
    this.survivalTime = (now - this.startTime - this.pauseOffset) / 1000;

    this.update(now, dt);
    this.renderer.render(this.scene, this.camera);

    if (now - this.lastStatsUpdate > 100) {
      this.updateStats();
      this.lastStatsUpdate = now;
    }

    this.animationFrameId = requestAnimationFrame(() => this.gameLoop());
  }

  update(now, dt) {
    this.checkMilestones();
    this.checkComboExpiry();
    this.updatePlayer(dt);
    this.autoShoot(now);
    this.updateBullets(dt);
    this.updateEnemies(now, dt);
    this.updatePowerups(now, dt);
    this.updateParticles(dt);
    this.updateStarfield(dt);
    this.checkCollisions();
    this.updateActivePowerups();
    this.updateCamera();
  }

  updateStarfield(dt) {
    if (this.stars) {
      const pos = this.stars.geometry.attributes.position;
      const scrollSpeed = 0.4 * dt + this.getDifficulty() * 0.05 * dt;
      for (let i = 0; i < pos.count; i++) {
        pos.array[i * 3 + 2] += scrollSpeed;
        if (pos.array[i * 3 + 2] > 15) {
          pos.array[i * 3 + 2] = -180;
        }
      }
      pos.needsUpdate = true;
    }
    if (this.grid) {
      this.grid.position.z = (this.grid.position.z + 0.3 * dt) % 4;
    }
  }

  updatePlayer(dt) {
    const speed = 0.18 * dt;
    const hasSpeed = this.activePowerups.some(p => p.type === 'speed');
    const factor = hasSpeed ? 1.5 : 1;

    if (this.keys['ArrowLeft'] || this.keys['a']) this.player.mesh.position.x -= speed * factor * 5;
    if (this.keys['ArrowRight'] || this.keys['d']) this.player.mesh.position.x += speed * factor * 5;
    if (this.keys['ArrowUp'] || this.keys['w']) this.player.mesh.position.y += speed * factor * 5;
    if (this.keys['ArrowDown'] || this.keys['s']) this.player.mesh.position.y -= speed * factor * 5;

    const targetX = this.mouse.x * PLAYER_BOUNDS_X;
    const targetY = this.mouse.y * PLAYER_BOUNDS_Y * 0.7;
    this.player.mesh.position.x += (targetX - this.player.mesh.position.x) * 0.12 * dt;
    this.player.mesh.position.y += (targetY - this.player.mesh.position.y) * 0.12 * dt;

    this.player.mesh.position.x = Math.max(-PLAYER_BOUNDS_X, Math.min(PLAYER_BOUNDS_X, this.player.mesh.position.x));
    this.player.mesh.position.y = Math.max(-PLAYER_BOUNDS_Y, Math.min(PLAYER_BOUNDS_Y, this.player.mesh.position.y));

    const tiltX = this.player.mesh.position.x * 0.04;
    this.player.mesh.rotation.z = -tiltX;
    this.player.mesh.rotation.x = -this.player.mesh.position.y * 0.03;

    this.engineMeshes.forEach(m => {
      m.scale.setScalar(0.8 + Math.sin(Date.now() * 0.02) * 0.3);
    });
    
    this.spawnTrail();
  }

  spawnTrail() {
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.SphereGeometry(0.12 + Math.random() * 0.08, 6, 6);
      const mat = new THREE.MeshBasicMaterial({ 
        color: 0x00f3ff, 
        transparent: true, 
        opacity: 0.7 
      });
      const p = new THREE.Mesh(geo, mat);
      p.position.set(
        this.player.mesh.position.x + (Math.random() - 0.5) * 1.0,
        this.player.mesh.position.y - 0.1,
        this.player.mesh.position.z + 0.6
      );
      this.scene.add(p);
      this.particles.push({
        mesh: p,
        vx: (Math.random() - 0.5) * 0.05,
        vy: -0.02,
        vz: 0.25,
        life: 20,
        isTrail: true
      });
    }
  }

  updateCamera() {
    const targetX = this.player.mesh.position.x * 0.4;
    const targetY = 4 + this.player.mesh.position.y * 0.2;
    this.camera.position.x += (targetX - this.camera.position.x) * 0.08;
    this.camera.position.y += (targetY - this.camera.position.y) * 0.08;
    this.camera.lookAt(this.player.mesh.position.x * 0.5, this.player.mesh.position.y * 0.3, -10);
  }

  autoShoot(now) {
    const hasMega = this.activePowerups.some(p => p.type === 'mega');
    const hasTriple = this.activePowerups.some(p => p.type === 'weapon');
    const difficulty = this.getDifficulty();
    let fireRate = Math.max(320 - difficulty * 15, 130);
    if (hasTriple) fireRate = Math.max(fireRate * 0.5, 80);
    if (hasMega) fireRate = Math.max(fireRate * 0.7, 100);

    if (now - this.lastShot < fireRate) return;
    this.lastShot = now;

    const px = this.player.mesh.position.x;
    const py = this.player.mesh.position.y;
    const pz = this.player.mesh.position.z;

    const spawnBullet = (offsetX, vx, vy, color = 0x00f3ff) => {
      const geo = new THREE.SphereGeometry(0.18, 8, 8);
      const mat = new THREE.MeshBasicMaterial({ color });
      const bullet = new THREE.Mesh(geo, mat);
      bullet.position.set(px + offsetX, py, pz - 1);
      const light = new THREE.PointLight(color, 1, 3);
      bullet.add(light);
      this.scene.add(bullet);
      this.bullets.push({ mesh: bullet, vx, vy, vz: -1.2, radius: 0.4 });
    };

    if (hasMega) {
      [-0.4, -0.2, 0, 0.2, 0.4].forEach(a => {
        spawnBullet(0, a, 0, 0xff00ff);
      });
    } else {
      spawnBullet(0, 0, 0);
      if (hasTriple) {
        spawnBullet(-0.6, -0.05, 0);
        spawnBullet(0.6, 0.05, 0);
      }
    }
    this.audio.shoot();
  }

  updateBullets(dt) {
    this.bullets = this.bullets.filter(b => {
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.mesh.position.z < -60 || Math.abs(b.mesh.position.x) > 30) {
        this.scene.remove(b.mesh);
        return false;
      }
      return true;
    });

    this.enemyBullets = this.enemyBullets.filter(b => {
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.mesh.position.z > 10) {
        this.scene.remove(b.mesh);
        return false;
      }
      return true;
    });
  }

  getDifficulty() {
    return (this.score / 100) + Math.max(0, (this.survivalTime - 8) / 30);
  }

  updateEnemies(now, dt) {
    if (now > this.postBossRecoveryUntil) {
      const difficulty = this.getDifficulty();
      const spawnRate = Math.max(1700 - difficulty * 90, 240);
      const multiSpawn = difficulty > 6 ? 2 : 1;

      if (now - this.lastEnemySpawn > spawnRate) {
        for (let i = 0; i < multiSpawn; i++) this.spawnEnemy(difficulty);
        this.lastEnemySpawn = now;
      }
    }

    this.enemies = this.enemies.filter(e => {
      e.mesh.position.z += e.speed * dt;
      e.mesh.position.x += Math.sin(e.mesh.position.z * 0.1 + e.phase) * 0.04 * dt;
      e.mesh.rotation.x += 0.04 * dt;
      e.mesh.rotation.y += 0.02 * dt;
      
      if (Math.random() < 0.004 * dt && e.mesh.position.z > -30 && e.mesh.position.z < 2) {
        this.enemyShoot(e);
      }
      
      if (e.mesh.position.z > 10 || e.health <= 0) {
        this.scene.remove(e.mesh);
        return false;
      }
      return true;
    });
  }

  spawnEnemy(difficulty) {
    const geo = new THREE.OctahedronGeometry(0.8, 0);
    const colors = [0xff003c, 0xff8800, 0xb026ff];
    const colorIdx = difficulty < 2 ? 0 : Math.floor(Math.random() * 3);
    const color = colors[colorIdx];
    
    const mat = new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: 0.7,
      metalness: 0.4,
      roughness: 0.5
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      (Math.random() - 0.5) * PLAYER_BOUNDS_X * 1.8,
      (Math.random() - 0.5) * PLAYER_BOUNDS_Y * 1.4,
      -50 - Math.random() * 20
    );
    const light = new THREE.PointLight(color, 0.8, 5);
    mesh.add(light);
    this.scene.add(mesh);

    this.enemies.push({
      mesh,
      speed: 0.25 + difficulty * 0.03,
      health: colorIdx === 2 ? 3 : 1,
      color,
      phase: Math.random() * Math.PI * 2,
      radius: 0.9
    });
  }

  enemyShoot(enemy) {
    const geo = new THREE.SphereGeometry(0.2, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: enemy.color });
    const b = new THREE.Mesh(geo, mat);
    b.position.copy(enemy.mesh.position);
    const dx = this.player.mesh.position.x - enemy.mesh.position.x;
    const dy = this.player.mesh.position.y - enemy.mesh.position.y;
    const dz = this.player.mesh.position.z - enemy.mesh.position.z;
    const len = Math.sqrt(dx*dx + dy*dy + dz*dz);
    const speed = 0.45;
    this.scene.add(b);
    this.enemyBullets.push({
      mesh: b,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      vz: (dz / len) * speed,
      radius: 0.3
    });
  }

  updatePowerups(now, dt) {
    const difficulty = this.getDifficulty();
    const interval = Math.max(8000 - difficulty * 300, 5000);
    if (now - this.lastPowerupSpawn > interval) {
      this.spawnPowerup();
      this.lastPowerupSpawn = now;
    }
    this.powerups = this.powerups.filter(p => {
      p.mesh.position.z += 0.2 * dt;
      p.mesh.rotation.x += 0.05 * dt;
      p.mesh.rotation.y += 0.05 * dt;
      if (p.mesh.position.z > 10) {
        this.scene.remove(p.mesh);
        return false;
      }
      return true;
    });
  }

  spawnPowerup() {
    const types = ['shield', 'weapon', 'speed'];
    const type = types[Math.floor(Math.random() * types.length)];
    const colorMap = { shield: 0x39ff14, weapon: 0x00f3ff, speed: 0xffea00 };
    const color = colorMap[type];
    const geo = new THREE.OctahedronGeometry(0.6, 0);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.2,
      metalness: 0.5
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((Math.random() - 0.5) * PLAYER_BOUNDS_X * 1.5, (Math.random() - 0.5) * PLAYER_BOUNDS_Y, -45);
    const light = new THREE.PointLight(color, 1.5, 6);
    mesh.add(light);
    this.scene.add(mesh);
    this.powerups.push({ mesh, type, radius: 0.8 });
  }

  updateParticles(dt) {
    this.particles = this.particles.filter(p => {
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.life -= dt;
      const lifeRatio = Math.max(0, p.life / 20);
      p.mesh.material.opacity = lifeRatio * 0.7;
      p.mesh.scale.setScalar(lifeRatio + 0.2);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        return false;
      }
      return true;
    });
  }

  createExplosion(position, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const geo = new THREE.SphereGeometry(0.15, 6, 6);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const p = new THREE.Mesh(geo, mat);
      p.position.copy(position);
      this.scene.add(p);
      this.particles.push({
        mesh: p,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        vz: (Math.random() - 0.5) * 0.5,
        life: 20 + Math.random() * 10,
        isTrail: false
      });
    }
  }

  checkCollisions() {
    const now = Date.now();
    const hasShield = this.activePowerups.some(p => p.type === 'shield');
    const isInvulnerable = hasShield || now < this.invulnerableUntil;

    this.bullets.forEach((bullet, bIdx) => {
      this.enemies.forEach((enemy) => {
        if (this.distance(bullet.mesh.position, enemy.mesh.position) < bullet.radius + enemy.radius) {
          this.scene.remove(bullet.mesh);
          this.bullets.splice(bIdx, 1);
          enemy.health--;
          if (enemy.health <= 0) {
            this.registerKill(5, enemy.mesh.position);
            this.createExplosion(enemy.mesh.position, enemy.color);
            this.audio.enemyExplode();
            enemy.health = 0;
          } else {
            this.createExplosion(bullet.mesh.position, 0xffea00, 5);
          }
        }
      });
    });

    if (!isInvulnerable) {
      this.enemies.forEach((enemy) => {
        if (this.distance(this.player.mesh.position, enemy.mesh.position) < this.player.radius + enemy.radius) {
          this.createExplosion(enemy.mesh.position, 0xffea00);
          this.scene.remove(enemy.mesh);
          enemy.health = 0;
          this.health--;
          this.invulnerableUntil = now + 1500;
          this.audio.playerHit();
          if (this.health <= 0) this.gameOver();
        }
      });

      this.enemyBullets.forEach((b, bi) => {
        if (this.distance(this.player.mesh.position, b.mesh.position) < this.player.radius + b.radius) {
          this.scene.remove(b.mesh);
          this.enemyBullets.splice(bi, 1);
          this.createExplosion(this.player.mesh.position, 0xffea00, 8);
          this.health--;
          this.invulnerableUntil = now + 1500;
          this.audio.playerHit();
          if (this.health <= 0) this.gameOver();
        }
      });
    }

    this.powerups.forEach((p, pi) => {
      if (this.distance(this.player.mesh.position, p.mesh.position) < this.player.radius + p.radius) {
        this.scene.remove(p.mesh);
        this.powerups.splice(pi, 1);
        this.activatePowerup(p.type);
        this.createExplosion(p.mesh.position, 0x39ff14, 10);
        this.audio.powerup();
      }
    });
  }

  distance(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return Math.sqrt(dx*dx + dy*dy + dz*dz);
  }

  registerKill(basePoints, position) {
    const now = Date.now();
    if (now - this.lastKillTime < this.comboWindow) this.combo++;
    else this.combo = 1;
    this.lastKillTime = now;
    
    if (this.combo >= 20) this.comboMultiplier = 5;
    else if (this.combo >= 10) this.comboMultiplier = 3;
    else if (this.combo >= 5) this.comboMultiplier = 2;
    else this.comboMultiplier = 1;
    
    this.score += basePoints * this.comboMultiplier;
    this.enemiesKilled++;
  }

  checkComboExpiry() {
    if (this.combo > 0 && Date.now() - this.lastKillTime > this.comboWindow) {
      this.combo = 0;
      this.comboMultiplier = 1;
    }
  }

  checkMilestones() {
    const m = Math.floor(this.score / 100);
    if (m > this.lastMilestone) {
      this.lastMilestone = m;
      this.wave = m + 1;
      this.activateMega();
    }
  }

  activateMega() {
    const duration = 2000;
    const existing = this.activePowerups.find(p => p.type === 'mega');
    if (existing) {
      existing.endTime = Date.now() + duration;
    } else {
      this.activePowerups.push({ type: 'mega', endTime: Date.now() + duration, remaining: 2 });
    }
    this.audio.powerup();
  }

  activatePowerup(type) {
    const duration = 10000;
    this.activePowerups.push({ type, endTime: Date.now() + duration, remaining: duration / 1000 });
  }

  updateActivePowerups() {
    const now = Date.now();
    this.activePowerups = this.activePowerups.filter(p => {
      p.remaining = (p.endTime - now) / 1000;
      return now < p.endTime;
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
      comboTimeLeft,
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
        activePowerups: []
      });
    }
  }

  cleanup() {
    this.running = false;
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    window.removeEventListener('resize', this.resizeHandler);
    if (this.renderer.domElement && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
    this.renderer.dispose();
    this.scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}

export default GameEngine3D;
