/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Game: Futuristic Spaceman 3D Flight Browser Game (Neo-Frontier Defense System)
 * Author: Google AI Coding Agent
 * Features: High-performance 3D Perspective Projection Engine (without WebGL),
 *           3D Parallax Starfield, Infinite 3D Cyber-grid Floor, Snappy 3D Particle System,
 *           Responsive Virtual Coordinates, dynamic Web Audio Synthesizer sound effects.
 */

// --- VIRTUAL DISPLAY SIZES (COORDINATE GROUNDING) ---
const GAME_WIDTH = 1024;
const GAME_HEIGHT = 768;

// Camera parameters for 3D projections
const CENTER_X = GAME_WIDTH / 2;
const CENTER_Y = GAME_HEIGHT * 0.45; // Shifted horizon up to make grid floor look majestic
const FOV = 400; // Field of View projection factor

// --- GAME STATE SYSTEM ---
const STATE_MENU = 'MENU';
const STATE_PLAYING = 'PLAYING';
const STATE_GAMEOVER = 'GAMEOVER';

let currentGameState = STATE_MENU;
let score = 0;
let highScore = parseInt(localStorage.getItem('spacedust_highscore') || '0');
let level = 1;
let lastTime = 0;
let gameTime = 0;

// --- DYNAMIC WEB AUDIO SYNTH ENGINE ---
class SoundController {
  constructor() {
    this.ctx = null;
    this.isMuted = localStorage.getItem('spaceman_muted') === 'true';
    this.audioInitiated = false;
  }

  init() {
    if (this.audioInitiated) return;
    try {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtxClass();
      this.audioInitiated = true;
      this.updateMuteButtonVisual();
    } catch (err) {
      console.warn("Web Audio API is not supported.", err);
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    localStorage.setItem('spaceman_muted', this.isMuted);
    this.updateMuteButtonVisual();
    
    if (!this.isMuted && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.playHeal();
    }
  }

  updateMuteButtonVisual() {
    const btn = document.getElementById('btn-mute');
    if (!btn) return;
    if (this.isMuted) {
      btn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5">
          <line x1="1" y1="1" x2="23" y2="23"></line>
          <path d="M9 9v6a3 3 0 0 0 3 3h1.586l4.707 4.707A1 1 0 0 0 20 22V4a1 1 0 0 0-1.707-.707L13.586 8H12a3 3 0 0 0-3 3z"></path>
        </svg>
      `;
      btn.style.borderColor = 'rgba(255, 0, 234, 0.4)';
      btn.style.color = 'var(--neon-magenta)';
    } else {
      btn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
        </svg>
      `;
      btn.style.borderColor = 'rgba(0, 242, 255, 0.4)';
      btn.style.color = 'var(--neon-cyan)';
    }
  }

  playLaser() {
    if (this.isMuted || !this.ctx) return;
    this.resumeCtx();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  playExplosion() {
    if (this.isMuted || !this.ctx) return;
    this.resumeCtx();

    const bufferSize = this.ctx.sampleRate * 0.3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(20, this.ctx.currentTime + 0.3);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start();
    noise.stop(this.ctx.currentTime + 0.3);
  }

  playDamage() {
    if (this.isMuted || !this.ctx) return;
    this.resumeCtx();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(180, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(40, this.ctx.currentTime + 0.22);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.22);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.22);
  }

  playHeal() {
    if (this.isMuted || !this.ctx) return;
    this.resumeCtx();

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(350, this.ctx.currentTime);
    osc1.frequency.exponentialRampToValueAtTime(950, this.ctx.currentTime + 0.2);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(550, this.ctx.currentTime);
    osc2.frequency.exponentialRampToValueAtTime(1450, this.ctx.currentTime + 0.2);

    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(this.ctx.currentTime + 0.2);
    osc2.stop(this.ctx.currentTime + 0.2);
  }

  playGameOver() {
    if (this.isMuted || !this.ctx) return;
    this.resumeCtx();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(30, this.ctx.currentTime + 1.2);

    gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 1.2);
  }

  resumeCtx() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }
}

const sounds = new SoundController();

// --- 3D PARTICLE SYSTEMS ---
class Particle3D {
  constructor(x, y, z, vx, vy, vz, color, size, lifespan) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.color = color;
    this.size = size;
    this.maxLife = lifespan;
    this.life = lifespan;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.z += this.vz;
    this.life--;
  }

  draw(ctx) {
    if (this.z <= 10) return; // Prevent division by zero behind camera

    // Perspective projection calculation
    const scale = FOV / this.z;
    const screenX = CENTER_X + this.x * scale;
    const screenY = CENTER_Y + this.y * scale;
    const screenRadius = Math.max(0.5, this.size * scale);

    // Skip drawing if pushed outside screen bounds
    if (screenX < 0 || screenX > GAME_WIDTH || screenY < 0 || screenY > GAME_HEIGHT) return;

    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(screenX, screenY, screenRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// --- PLAYER SPACEMAN (3D INTEGRITY) ---
class Spaceman3D {
  constructor() {
    // Spatial coordinates relative to camera center
    this.x = 0; 
    this.y = 75;  // Float on top of the 3D grid floor
    this.z = 130;  // Fixed foreground Z depth coordinate for perfect 3D scaling

    this.vx = 0;
    this.vy = 0;
    this.maxSpeed = 16;
    this.accel = 1.35;
    this.friction = 0.88;

    this.tiltX = 0; // Turn aesthetic horizontal roll
    this.tiltY = 0; // Altitude aesthetic pitch

    this.width = 65;  // Core projection reference metrics
    this.height = 80;

    this.health = 100;
    this.maxHealth = 100;
    this.isDying = false;

    this.shootCooldown = 0;
    this.shootDelay = 11; // High performance fire rate
  }

  update() {
    // 3D Matrix Input Routing (Smooth flight behavior)
    let movingLeft = keys['ArrowLeft'] || keys['KeyA'] || virtualLeft;
    let movingRight = keys['ArrowRight'] || keys['KeyD'] || virtualRight;
    let movingUp = keys['ArrowUp'] || keys['KeyW'];
    let movingDown = keys['ArrowDown'] || keys['KeyS'];

    if (movingLeft) {
      this.vx -= this.accel;
      this.tiltX = Math.max(-0.4, this.tiltX - 0.05);
    } else if (movingRight) {
      this.vx += this.accel;
      this.tiltX = Math.min(0.4, this.tiltX + 0.05);
    } else {
      this.vx *= this.friction;
      this.tiltX *= 0.82;
    }

    if (movingUp) {
      this.vy -= this.accel;
      this.tiltY = Math.max(-0.25, this.tiltY - 0.04);
    } else if (movingDown) {
      this.vy += this.accel;
      this.tiltY = Math.min(0.25, this.tiltY + 0.04);
    } else {
      this.vy *= this.friction;
      this.tiltY *= 0.82;
    }

    // Velocity restraints
    this.vx = Math.min(this.maxSpeed, Math.max(-this.maxSpeed, this.vx));
    this.vy = Math.min(this.maxSpeed, Math.max(-this.maxSpeed, this.vy));

    this.x += this.vx;
    this.y += this.vy;

    // Rigid flight envelope boundary walls adjusted for Z=130 scale limits so the astronaut stays fully on screen
    this.x = Math.min(135, Math.max(-135, this.x));
    this.y = Math.min(115, Math.max(-80, this.y));

    // Refiring timers
    if (this.shootCooldown > 0) {
      this.shootCooldown--;
    }

    if ((keys['Space'] || keys['KeyE'] || virtualShoot) && this.shootCooldown === 0) {
      this.shoot();
    }

    // Infinite vector exhaust gas particles trailing behind Spaceman in depth
    if (Math.random() < 0.6) {
      const pOffset = this.tiltX * 15;
      // Core jetpack engine thrusters left and right
      particles.push(new Particle3D(
        this.x - 14 + pOffset, 
        this.y + 24, 
        this.z - 2, 
        this.vx * 0.4 + (Math.random() - 0.5) * 2, 
        Math.random() * 1.5 + 2, 
        -4.5, // Emitting backwards in depth
        'rgba(0, 242, 255, 0.8)', 
        2.5, 
        18
      ));
      particles.push(new Particle3D(
        this.x + 14 + pOffset, 
        this.y + 24, 
        this.z - 2, 
        this.vx * 0.4 + (Math.random() - 0.5) * 2, 
        Math.random() * 1.5 + 2, 
        -4.5,
        'rgba(255, 0, 234, 0.8)', 
        2.5, 
        18
      ));
    }
  }

  shoot() {
    this.shootCooldown = this.shootDelay;
    
    // Fire twin parallel custom 3D lasers soaring directly into depth
    bullets.push(new Laser3D(this.x - 18, this.y - 12, this.z + 5, 23));
    bullets.push(new Laser3D(this.x + 18, this.y - 12, this.z + 5, 23));
    sounds.playLaser();
  }

  damage(amount) {
    if (this.isDying) return;
    this.health = Math.max(0, this.health - amount);
    flashDamageScreen();
    sounds.playDamage();

    // Trigger explosive sparks around pilot capsule
    for (let i = 0; i < 20; i++) {
      particles.push(new Particle3D(
        this.x, 
        this.y, 
        this.z, 
        (Math.random() - 0.5) * 15, 
        (Math.random() - 0.5) * 15, 
        (Math.random() - 0.5) * 10, 
        '#ff00ea', 
        Math.random() * 3.5 + 2.0, 
        28
      ));
    }

    if (this.health <= 0) {
      this.isDying = true;
      triggerGameoverSequence();
    }
  }

  heal(amount) {
    this.health = Math.min(this.maxHealth, this.health + amount);
    sounds.playHeal();

    // Rising green healing particles wrapping player
    for (let i = 0; i < 15; i++) {
      particles.push(new Particle3D(
        this.x + (Math.random() - 0.5) * 45, 
        this.y + (Math.random() - 0.5) * 45, 
        this.z + (Math.random() - 0.5) * 15, 
        (Math.random() - 0.5) * 2, 
        -Math.random() * 3 - 2, 
        Math.random() * 1, 
        '#00ff66', 
        2, 
        24
      ));
    }
  }

  draw(ctx) {
    if (this.isDying) return;

    // Player perspective scale factor
    const scale = FOV / this.z;
    const screenX = CENTER_X + this.x * scale;
    const screenY = CENTER_Y + this.y * scale;

    const w = this.width * scale;
    const h = this.height * scale;

    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(this.tiltX);

    // Glowing Neon flight footprint aura shadow
    ctx.shadowBlur = 30;
    ctx.shadowColor = 'rgba(0, 242, 255, 0.7)';

    // --- RENDER HIGH INTENSITY NEO-SPACEMAN JETSUIT ---

    // 1. Dual Left & Right Jetpack Thruster Cores
    ctx.fillStyle = '#0a0d16';
    ctx.strokeStyle = 'var(--neon-magenta)';
    ctx.lineWidth = 2.5;

    // Draw Left Pod
    ctx.beginPath();
    ctx.roundRect(-w * 0.44, -h * 0.15, w * 0.18, h * 0.5, [w * 0.05]);
    ctx.fill();
    ctx.stroke();

    // Draw Right Pod
    ctx.beginPath();
    ctx.roundRect(w * 0.26, -h * 0.15, w * 0.18, h * 0.5, [w * 0.05]);
    ctx.fill();
    ctx.stroke();

    // Plasma Core Fuel rods inside thruster pods
    ctx.fillStyle = 'var(--neon-cyan)';
    ctx.fillRect(-w * 0.4, 0, w * 0.1, h * 0.25);
    ctx.fillStyle = 'var(--neon-magenta)';
    ctx.fillRect(w * 0.3, 0, w * 0.1, h * 0.25);

    // 2. White futuristic armor torso plates
    ctx.shadowColor = 'rgba(0, 242, 255, 0.4)';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'var(--neon-cyan)';
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.roundRect(-w * 0.26, -h * 0.25, w * 0.52, h * 0.55, [w * 0.1]);
    ctx.fill();
    ctx.stroke();

    // Holographic Flight Emblem on chest
    ctx.strokeStyle = 'var(--neon-magenta)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -h * 0.05, w * 0.09, 0, Math.PI * 2);
    ctx.stroke();
    // Glowing center
    ctx.fillStyle = 'var(--neon-cyan)';
    ctx.beginPath();
    ctx.arc(0, -h * 0.05, w * 0.045, 0, Math.PI * 2);
    ctx.fill();

    // 3. Astronaut Space Helmet
    ctx.shadowColor = 'rgba(255, 255, 255, 0.3)';
    ctx.fillStyle = '#f1f5f9';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -h * 0.38, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hyper-Visor Glass Pane (Neon Blue Reflection)
    ctx.shadowColor = 'var(--neon-cyan)';
    ctx.fillStyle = '#020b18';
    ctx.strokeStyle = 'var(--neon-cyan)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-w * 0.18, -h * 0.48, w * 0.36, h * 0.18, [w * 0.07]);
    ctx.fill();
    ctx.stroke();

    // Glossy reflection line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-w * 0.06, -h * 0.42, w * 0.06, Math.PI, Math.PI * 1.5);
    ctx.stroke();

    // 4. Jetpack stabilizer fins & Boots
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = 'var(--neon-cyan)';
    ctx.lineWidth = 2;
    // Left boot
    ctx.beginPath();
    ctx.roundRect(-w * 0.22, h * 0.3, w * 0.16, h * 0.15, [w * 0.04]);
    ctx.fill();
    ctx.stroke();
    // Right boot
    ctx.beginPath();
    ctx.roundRect(w * 0.06, h * 0.3, w * 0.16, h * 0.15, [w * 0.04]);
    ctx.fill();
    ctx.stroke();

    // Left stabilizer wing fin
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = 'var(--neon-magenta)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.26, 0);
    ctx.lineTo(-w * 0.48, h * 0.15);
    ctx.lineTo(-w * 0.26, h * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right stabilizer wing fin
    ctx.beginPath();
    ctx.moveTo(w * 0.26, 0);
    ctx.lineTo(w * 0.48, h * 0.15);
    ctx.lineTo(w * 0.26, h * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

// --- 3D PLASMA LASERS ---
class Laser3D {
  constructor(x, y, z, speedZ) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.speedZ = speedZ;
    this.length = 50; // Visual laser tail length
    this.color = '#00f2ff';
  }

  update() {
    this.z += this.speedZ;
  }

  draw(ctx) {
    if (this.z < 10) return;

    // Calculations of tail and head points
    const scaleHead = FOV / this.z;
    const screenXHead = CENTER_X + this.x * scaleHead;
    const screenYHead = CENTER_Y + this.y * scaleHead;

    const tailZ = Math.max(10, this.z - this.length);
    const scaleTail = FOV / tailZ;
    const screenXTail = CENTER_X + this.x * scaleTail;
    const screenYTail = CENTER_Y + this.y * scaleTail;

    const thickness = Math.max(1, 4 * scaleHead);

    ctx.save();
    ctx.shadowBlur = 15;
    ctx.shadowColor = 'var(--neon-cyan)';
    ctx.strokeStyle = this.color;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(screenXTail, screenYTail);
    ctx.lineTo(screenXHead, screenYHead);
    ctx.stroke();
    ctx.restore();
  }
}

// --- 3D ENEMIES SYSTEM ---
class Enemy3D {
  constructor() {
    // Spawn objects far away at the deep sector horizon
    this.z = 1000;
    
    // Spread coordinate positions across wider 3D tunnel range
    this.x = (Math.random() - 0.5) * 580;
    this.y = (Math.random() - 0.5) * 380 - 20;

    // Movement speed sliding towards screen
    this.speedZ = -6.5 - (level * 0.72) - Math.random() * 2;

    const typeDecision = Math.random();
    if (typeDecision < 0.45) {
      this.type = 'ASTEROID';
      this.size = Math.random() * 20 + 20; // 3D radius scale
      this.maxHealth = Math.ceil(this.size / 10);
      this.points = 15;
      this.damage = 15;
      this.color = '#ff9900';
      this.rotX = Math.random() * Math.PI;
      this.rotY = Math.random() * Math.PI;
      this.rotSpeedX = (Math.random() - 0.5) * 0.04;
      this.rotSpeedY = (Math.random() - 0.5) * 0.04;
      this.polyPoints = [];
      const pts = 8;
      for (let i = 0; i < pts; i++) {
        const theta = (i / pts) * Math.PI * 2;
        this.polyPoints.push((Math.sin(theta * 3) * 0.2 + 0.8));
      }
    } else if (typeDecision < 0.8) {
      this.type = 'PROBE';
      this.size = 28;
      this.maxHealth = 2;
      this.points = 35;
      this.damage = 20;
      this.color = '#ff00ea'; // Neon Pink
      this.timeOffset = Math.random() * 100;
      // Wavy floating vector pattern
      this.waveX = Math.random() * 2.5 + 1.5;
      this.waveY = Math.random() * 2.5 + 1.5;
    } else {
      this.type = 'CYBER_DRONE';
      this.size = 36;
      this.maxHealth = 4;
      this.points = 60;
      this.damage = 30;
      this.color = '#00ff66'; // Neon Green
      this.timeOffset = Math.random() * 200;
      // Lock drone into dynamic scrolling spiraling rotation
      this.spiralSpeed = (Math.random() - 0.5) * 0.06;
      this.angle = Math.random() * Math.PI * 2;
    }

    this.health = this.maxHealth;
  }

  update() {
    this.z += this.speedZ;

    if (this.type === 'ASTEROID') {
      this.rotX += this.rotSpeedX;
      this.rotY += this.rotSpeedY;
    } else if (this.type === 'PROBE') {
      // Periodic trigonometric wavy orbits
      this.x += Math.sin(gameTime * 0.06 + this.timeOffset) * this.waveX;
      this.y += Math.cos(gameTime * 0.04 + this.timeOffset) * this.waveY;
    } else if (this.type === 'CYBER_DRONE') {
      // Spiraling inwards pattern closer to path center
      this.angle += this.spiralSpeed;
      this.x += Math.cos(this.angle) * 1.5;
      this.y += Math.sin(this.angle) * 1.5;
    }
  }

  draw(ctx) {
    if (this.z < 20) return; // Prevent zooming distortions close to camera frame

    const scale = FOV / this.z;
    const screenX = CENTER_X + this.x * scale;
    const screenY = CENTER_Y + this.y * scale;
    const r = this.size * scale;

    // Filter drawing entities offscreen
    if (screenX < -r || screenX > GAME_WIDTH + r || screenY < -r || screenY > GAME_HEIGHT + r) return;

    ctx.save();
    ctx.translate(screenX, screenY);

    if (this.type === 'ASTEROID') {
      ctx.rotate(this.rotX);
      ctx.shadowBlur = Math.min(30, 20 * scale);
      ctx.shadowColor = this.color;
      ctx.strokeStyle = this.color;
      ctx.fillStyle = 'rgba(10, 6, 5, 0.95)';
      ctx.lineWidth = Math.max(1, 2.5 * scale);

      ctx.beginPath();
      const ptsCount = this.polyPoints.length;
      for (let i = 0; i < ptsCount; i++) {
        const theta = (i / ptsCount) * Math.PI * 2;
        const currentR = r * this.polyPoints[i];
        const px = currentR * Math.cos(theta);
        const py = currentR * Math.sin(theta);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lava Core cracks glowing inside
      ctx.strokeStyle = 'rgba(255, 60, 0, 0.7)';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.2);
      ctx.lineTo(r * 0.2, r * 0.3);
      ctx.lineTo(r * 0.4, -r * 0.1);
      ctx.stroke();

    } else if (this.type === 'PROBE') {
      ctx.shadowBlur = Math.min(30, 25 * scale);
      ctx.shadowColor = 'var(--neon-magenta)';
      ctx.strokeStyle = 'var(--neon-magenta)';
      ctx.fillStyle = '#06010a';
      ctx.lineWidth = Math.max(1.5, 3 * scale);

      // Spherical vector body
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Holographic lens glowing core
      const blink = Math.sin(gameTime * 0.12) * 0.35 + 0.65;
      ctx.fillStyle = `rgba(255, 0, 234, ${blink})`;
      ctx.shadowColor = '#ff00ea';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Scanner side antennas
      ctx.strokeStyle = 'white';
      ctx.lineWidth = Math.max(1, 1 * scale);
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(-r * 1.6, -r * 0.3);
      ctx.moveTo(r, 0);
      ctx.lineTo(r * 1.6, -r * 0.3);
      ctx.stroke();

    } else if (this.type === 'CYBER_DRONE') {
      ctx.shadowBlur = Math.min(30, 25 * scale);
      ctx.shadowColor = 'var(--neon-green)';
      ctx.strokeStyle = 'var(--neon-green)';
      ctx.fillStyle = '#010f05';
      ctx.lineWidth = Math.max(1.5, 2.5 * scale);

      // Delta fighter vector wireframe
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.1); // Tip snout
      ctx.lineTo(r, r * 0.6); // Right engine wing
      ctx.lineTo(r * 0.5, r * 1.0); // Shield stabilizer
      ctx.lineTo(-r * 0.5, r * 1.0);
      ctx.lineTo(-r, r * 0.6); // Left engine wing
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wing glow bars
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, 0);
      ctx.lineTo(-r * 0.45, r * 0.5);
      ctx.moveTo(r * 0.45, 0);
      ctx.lineTo(r * 0.45, r * 0.5);
      ctx.stroke();

      // Glowing targeting red visor eye
      ctx.fillStyle = '#ff0000';
      ctx.shadowColor = '#ff0000';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.15, r * 0.45, r * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Modern flat health floating line for partially wounded systems
    if (this.health < this.maxHealth) {
      const barW = r * 1.6;
      const barH = Math.max(2, 3.5 * scale);
      const pct = this.health / this.maxHealth;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.fillRect(-barW / 2, -r - 12 * scale, barW, barH);
      ctx.fillStyle = '#ff3333';
      ctx.fillRect(-barW / 2, -r - 12 * scale, barW * pct, barH);
    }

    ctx.restore();
  }
}

// --- 3D REJUVENATION SHUNT PODS ---
class HealingPod3D {
  constructor() {
    this.z = 1000;
    this.x = (Math.random() - 0.5) * 450;
    this.y = (Math.random() - 0.5) * 280;
    this.speedZ = -7.5;
    this.rotation = 0;
    this.size = 20;
  }

  update() {
    this.z += this.speedZ;
    this.rotation += 0.045;
  }

  draw(ctx) {
    if (this.z < 20) return;

    const scale = FOV / this.z;
    const screenX = CENTER_X + this.x * scale;
    const screenY = CENTER_Y + this.y * scale;
    const r = this.size * scale;

    if (screenX < -r || screenX > GAME_WIDTH + r || screenY < -r || screenY > GAME_HEIGHT + r) return;

    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(this.rotation);

    ctx.shadowBlur = Math.min(30, 25 * scale);
    ctx.shadowColor = 'var(--neon-green)';
    ctx.fillStyle = '#010c04';
    ctx.strokeStyle = 'var(--neon-green)';
    ctx.lineWidth = Math.max(1.5, 3 * scale);

    // Modern 3D Octagonal box silhouette
    ctx.beginPath();
    ctx.roundRect(-r, -r, r * 2, r * 2, [r * 0.25]);
    ctx.fill();
    ctx.stroke();

    // Rejuvenation cross symbol inside
    ctx.fillStyle = '#00ff66';
    ctx.shadowBlur = 8;
    ctx.fillRect(-r * 0.2, -r * 0.7, r * 0.4, r * 1.4);
    ctx.fillRect(-r * 0.7, -r * 0.2, r * 1.4, r * 0.4);

    ctx.restore();
  }
}

// --- 3D STARS ENGINE ---
class Star3D {
  constructor() {
    this.reset(true);
  }

  reset(distributeRandomly = false) {
    this.x = (Math.random() - 0.5) * 1600;
    this.y = (Math.random() - 0.5) * 1100;
    this.z = distributeRandomly ? Math.random() * 1000 : 1000;
    // Variety of sizes - mostly small background stars, with a few giant shiny ones
    const sizeRoll = Math.random();
    if (sizeRoll < 0.85) {
      this.size = Math.random() * 1.0 + 0.4;
      this.isBright = false;
    } else {
      this.size = Math.random() * 1.5 + 1.2;
      this.isBright = true;
    }
    this.alpha = Math.random() * 0.5 + 0.5;

    // Twinkling cycle options
    this.twinklePhase = Math.random() * Math.PI * 2;
    this.twinkleSpeed = Math.random() * 0.04 + 0.015;

    // Outer space star color combinations
    const colors = [
      '#ffffff', // Absolute white
      '#93f2ff', // Light glowing space blue
      '#d1f0ff', // Soft sky blue dust
      '#ffdede', // Pastel warm red dwarf
      '#fef08a', // Pale cosmic yellow star
      '#e9d5ff'  // Lavender cosmic spark
    ];
    this.color = colors[Math.floor(Math.random() * colors.length)];
  }

  update(speedZ) {
    this.z -= speedZ;
    this.twinklePhase += this.twinkleSpeed;
    if (this.z <= 0) {
      this.reset(false);
    }
  }

  draw(ctx) {
    if (this.z <= 10) return;

    const scale = FOV / this.z;
    const screenX = CENTER_X + this.x * scale;
    const screenY = CENTER_Y + this.y * scale;
    const rad = this.size * scale;

    if (screenX < 0 || screenX > GAME_WIDTH || screenY < 0 || screenY > GAME_HEIGHT) return;

    const twinkle = Math.sin(this.twinklePhase) * 0.25 + 0.75;
    
    ctx.save();
    ctx.globalAlpha = Math.min(1.0, this.alpha * (scale * 0.4) * twinkle);
    ctx.fillStyle = this.color;

    // Large bright stars get a gorgeous neon glow halo to emulate high-end PC vector design
    if (this.isBright && this.z < 600) {
      ctx.shadowBlur = Math.min(15, 8 * scale);
      ctx.shadowColor = this.color;
    }

    ctx.beginPath();
    ctx.arc(screenX, screenY, rad, 0, Math.PI * 2);
    ctx.fill();

    // Draw lens flares for extremely bright close stars
    if (this.isBright && this.z < 250) {
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 0.5;
      // Horizontal beam
      ctx.beginPath();
      ctx.moveTo(screenX - rad * 2.5, screenY);
      ctx.lineTo(screenX + rad * 2.5, screenY);
      ctx.stroke();
      // Vertical beam
      ctx.beginPath();
      ctx.moveTo(screenX, screenY - rad * 2.5);
      ctx.lineTo(screenX, screenY + rad * 2.5);
      ctx.stroke();
    }

    ctx.restore();
  }
}

// --- CORE SYSTEM REGISTRIES & STATE ---
let canvas;
let ctx;
let player;
let bullets = [];
let enemies = [];
let healingItems = [];
let particles = [];
let starfield3D = [];

const keys = {};

// Mobile virtual pad states
let virtualLeft = false;
let virtualRight = false;
let virtualShoot = false;

// Spawn timers
let enemySpawnTimer = 0;
let enemySpawnInterval = 60;
let itemSpawnTimer = 0;
let itemSpawnInterval = 450;

// Damage screening indicators and speed warping factors
let flashTimer = 0;
let warpSpeedZ = 12; // Base scrolling forward speed in depth

// Interactive level system indicators
window.addEventListener('DOMContentLoaded', () => {
  canvas = document.getElementById('gameCanvas');
  ctx = canvas.getContext('2d');

  sounds.init();

  // Handle flexible layouts
  setupCanvasResize();

  // Populate immersive 3D space star coordinates with dense interstellar count
  for (let i = 0; i < 380; i++) {
    starfield3D.push(new Star3D());
  }

  player = new Spaceman3D();

  // Key and touch triggers
  registerEventBindings();

  // Start frame rendering loop
  requestAnimationFrame(gameMainLoop);
});

// Grid layout monitors
function setupCanvasResize() {
  const container = document.getElementById('canvas-container');
  
  const handleResize = () => {
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    // Scale canvas buffer
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    ctx.imageSmoothingEnabled = true;

    // Toggle overlay
    detectTouchControls();
  };

  handleResize();

  const resizeObserver = new ResizeObserver(() => {
    handleResize();
  });
  resizeObserver.observe(container);

  window.addEventListener('resize', handleResize);
}

function detectTouchControls() {
  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const touchPanel = document.getElementById('mobile-controls');
  if (isTouchDevice) {
    touchPanel.classList.remove('hidden');
  } else {
    touchPanel.classList.add('hidden');
  }
}

// Coordinate events
function registerEventBindings() {
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    sounds.init();
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  document.getElementById('btn-play').addEventListener('click', () => {
    sounds.init();
    startGame();
  });

  document.getElementById('btn-restart').addEventListener('click', () => {
    sounds.init();
    startGame();
  });

  document.getElementById('btn-mute').addEventListener('click', (e) => {
    sounds.init();
    sounds.toggleMute();
    e.stopPropagation();
  });

  // Mobile navigation gamepads
  const ctrlLeft = document.getElementById('ctrl-left');
  const ctrlRight = document.getElementById('ctrl-right');
  const ctrlFire = document.getElementById('ctrl-fire');

  if (ctrlLeft) {
    ctrlLeft.addEventListener('touchstart', (e) => {
      e.preventDefault();
      sounds.init();
      virtualLeft = true;
    });
    ctrlLeft.addEventListener('touchend', (e) => {
      e.preventDefault();
      virtualLeft = false;
    });
  }

  if (ctrlRight) {
    ctrlRight.addEventListener('touchstart', (e) => {
      e.preventDefault();
      sounds.init();
      virtualRight = true;
    });
    ctrlRight.addEventListener('touchend', (e) => {
      e.preventDefault();
      virtualRight = false;
    });
  }

  if (ctrlFire) {
    ctrlFire.addEventListener('touchstart', (e) => {
      e.preventDefault();
      sounds.init();
      virtualShoot = true;
    });
    ctrlFire.addEventListener('touchend', (e) => {
      e.preventDefault();
      virtualShoot = false;
    });
  }
}

function startGame() {
  score = 0;
  level = 1;
  gameTime = 0;
  bullets = [];
  enemies = [];
  healingItems = [];
  particles = [];
  warpSpeedZ = 12;

  player = new Spaceman3D();
  currentGameState = STATE_PLAYING;

  document.getElementById('menu-screen').classList.add('hidden');
  document.getElementById('gameover-screen').classList.add('hidden');
  updateHUD();
}

function triggerGameoverSequence() {
  currentGameState = STATE_GAMEOVER;
  sounds.playGameOver();

  if (score > highScore) {
    highScore = score;
    localStorage.setItem('spacedust_highscore', highScore);
  }

  document.getElementById('over-final-score').innerText = score;
  document.getElementById('over-high-score').innerText = highScore;
  document.getElementById('over-final-level').innerText = level;

  document.getElementById('gameover-screen').classList.remove('hidden');
}

function flashDamageScreen() {
  flashTimer = 10;
  const overlay = document.getElementById('damage-indicator');
  if (overlay) {
    overlay.classList.add('active');
  }
}

function updateDamageOverlayState() {
  if (flashTimer > 0) {
    flashTimer--;
    if (flashTimer === 0) {
      const overlay = document.getElementById('damage-indicator');
      if (overlay) {
        overlay.classList.remove('active');
      }
    }
  }
}

function updateHUD() {
  document.getElementById('hud-score').innerText = score;
  document.getElementById('hud-level').innerText = level;
  
  const pct = Math.max(0, (player.health / player.maxHealth) * 100);
  const fill = document.getElementById('health-bar');
  fill.style.width = `${pct}%`;
  
  if (pct < 30) {
    fill.style.background = 'linear-gradient(90deg, #ff3333, #ff6666)';
    fill.style.boxShadow = '0 0 15px #ff3333';
  } else {
    fill.style.background = 'linear-gradient(90deg, var(--neon-cyan), #008cff)';
    fill.style.boxShadow = '0 0 15px var(--neon-cyan)';
  }
}

// --- ENGINE CONTROLLER ---
function gameMainLoop(timestamp) {
  if (!lastTime) lastTime = timestamp;
  const dt = timestamp - lastTime;
  lastTime = timestamp;

  if (currentGameState === STATE_PLAYING) {
    tickGameEngine();
  }

  drawScreen();

  requestAnimationFrame(gameMainLoop);
}

function tickGameEngine() {
  gameTime++;

  // Gradually speed up warp space scroll velocity based on points
  warpSpeedZ = 12 + Math.min(15, score * 0.003);

  // 1. Update 3D stars with active forward depth scrolling speed
  starfield3D.forEach(star => star.update(warpSpeedZ * 0.8));

  // 2. Update player
  if (player) {
    player.update();
  }

  // 3. Process obstacle / drone spawning
  processSpawnLogic();

  // 4. Update 3D player laser projectiles
  bullets.forEach((bullet, index) => {
    bullet.update();
    // Cleans lasers flying away into deep outer dimension horizon
    if (bullet.z > 1200) {
      bullets.splice(index, 1);
    }
  });

  // 5. Update active shunt/healing pod items
  healingItems.forEach((item, index) => {
    item.update();
    // Cleanup items zooming behind camera Zplane
    if (item.z <= player.z - 15) {
      healingItems.splice(index, 1);
    }
  });

  // 6. Update 3D enemies
  enemies.forEach((enemy, index) => {
    enemy.update();
    if (enemy.z <= player.z - 25) {
      enemies.splice(index, 1);
      // Penalize minor health damage (5) for escaping drones breaching local airspace barrier!
      player.damage(5);
      updateHUD();
    }
  });

  // 7. Update active micro-particles
  particles.forEach((p, index) => {
    p.update();
    if (p.life <= 0) {
      particles.splice(index, 1);
    }
  });

  // 8. 3D Spatial bounding sphere collisions checks
  handleCollisionCycles();

  // 9. Damage triggers
  updateDamageOverlayState();
}

function processSpawnLogic() {
  enemySpawnTimer++;
  if (enemySpawnTimer >= enemySpawnInterval) {
    enemySpawnTimer = 0;
    enemies.push(new Enemy3D());

    // Scale rate based on player accomplishments
    enemySpawnInterval = Math.max(20, 60 - Math.floor(score / 500));
  }

  itemSpawnTimer++;
  if (itemSpawnTimer >= itemSpawnInterval) {
    itemSpawnTimer = 0;
    itemSpawnInterval = Math.max(220, 450 - level * 20);
    healingItems.push(new HealingPod3D());
  }

  // Level wave configuration
  const potentialLevel = Math.floor(score / 1000) + 1;
  if (potentialLevel > level) {
    level = potentialLevel;
    
    // Wave announcement visuals using dense spherical explosion rings
    for (let i = 0; i < 40; i++) {
      particles.push(new Particle3D(
        (Math.random() - 0.5) * 600, 
        (Math.random() - 0.5) * 400, 
        500, 
        (Math.random() - 0.5) * 10, 
        (Math.random() - 0.5) * 10, 
        (Math.random() - 0.5) * 6, 
        'var(--neon-cyan)', 
        4, 
        50
      ));
    }
    updateHUD();
  }
}

// 3D Colllision System
function handleCollisionCycles() {
  if (player.isDying) return;

  // A. Twin lasers vs 3D Enemies (Checked in Z-depth buffer)
  bullets.forEach((bullet, bIdx) => {
    enemies.forEach((enemy, eIdx) => {
      // Check if laser matches target's depth range (Z-buffer zone)
      const depthTolerance = 25; // Z depth range tolerance
      if (Math.abs(bullet.z - enemy.z) < depthTolerance) {
        
        // Measure horizontal and vertical distances on actual 3D planes
        const dx = bullet.x - enemy.x;
        const dy = bullet.y - enemy.y;
        const collisionRadius = enemy.size * 0.95;

        if (Math.hypot(dx, dy) < collisionRadius) {
          // Remove bullet
          bullets.splice(bIdx, 1);

          // Apply damage
          enemy.health--;

          // Spark collision blast point
          for (let i = 0; i < 6; i++) {
            particles.push(new Particle3D(
              enemy.x, 
              enemy.y, 
              enemy.z, 
              (Math.random() - 0.5) * 8, 
              (Math.random() - 0.5) * 8, 
              (Math.random() - 0.5) * 4, 
              'var(--neon-cyan)', 
              1.5, 
              15
            ));
          }

          if (enemy.health <= 0) {
            sounds.playExplosion();
            score += enemy.points;
            updateHUD();

            // Huge spatial colorful feedback explosion
            createExplosion3D(enemy.x, enemy.y, enemy.z, enemy.color);

            // Deregister enemy system
            enemies.splice(eIdx, 1);
          }
        }
      }
    });
  });

  // B. Enemies colliding with Space Pilot directly
  enemies.forEach((enemy, eIdx) => {
    // Overlapping depth checks
    const targetDistanceZ = 20;
    if (Math.abs(player.z - enemy.z) < targetDistanceZ) {
      
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const criticalRadius = player.width * 0.5 + enemy.size * 0.8;

      if (Math.hypot(dx, dy) < criticalRadius) {
        player.damage(enemy.damage);
        updateHUD();

        createExplosion3D(enemy.x, enemy.y, enemy.z, enemy.color);
        enemies.splice(eIdx, 1);
      }
    }
  });

  // C. Player hovering over nanotherapeutic pods
  healingItems.forEach((kit, kIdx) => {
    const targetDistanceZ = 25;
    if (Math.abs(player.z - kit.z) < targetDistanceZ) {
      
      const dx = player.x - kit.x;
      const dy = player.y - kit.y;
      const grabRadius = player.width * 0.65 + kit.size;

      if (Math.hypot(dx, dy) < grabRadius) {
        player.heal(25);
        updateHUD();

        healingItems.splice(kIdx, 1);
      }
    }
  });
}

function createExplosion3D(x, y, z, color) {
  const partsNum = 22;
  for (let i = 0; i < partsNum; i++) {
    const angle = (i / partsNum) * Math.PI * 2;
    const offsetZ = (Math.random() - 0.5) * 5;
    const vel = Math.random() * 8 + 3;
    
    particles.push(new Particle3D(
      x, 
      y, 
      z, 
      Math.cos(angle) * vel, 
      Math.sin(angle) * vel, 
      offsetZ, 
      color, 
      Math.random() * 3 + 1.5, 
      Math.random() * 15 + 20
    ));
  }
}

/**
 * Paints a highly majestic, dynamic deep space nebula with stellar clouds.
 * Includes a soft cosmic drift effect based on gameTime loops.
 */
function drawDeepSpaceNebula(ctx) {
  // Clear background with extremely deep cosmic obsidian color
  ctx.fillStyle = '#020206';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Organic drift coordinates using long sine wave forms
  const driftX = Math.sin(gameTime * 0.003) * 25;
  const driftY = Math.cos(gameTime * 0.002) * 18;

  // 1. Deep Indigo / Space Blue Nebula Cloud (Upper Left Sector)
  const leftNebula = ctx.createRadialGradient(
    GAME_WIDTH * 0.25 + driftX, GAME_HEIGHT * 0.3 + driftY, 40,
    GAME_WIDTH * 0.25 + driftX, GAME_HEIGHT * 0.3 + driftY, 500
  );
  leftNebula.addColorStop(0, 'rgba(26, 21, 95, 0.35)');
  leftNebula.addColorStop(0.4, 'rgba(15, 10, 50, 0.16)');
  leftNebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftNebula;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // 2. Cosmic Pink / Fuchsia Stellar cloud (Lower Right Sector)
  const rightNebula = ctx.createRadialGradient(
    GAME_WIDTH * 0.82 - driftX, GAME_HEIGHT * 0.5 - driftY, 30,
    GAME_WIDTH * 0.82 - driftX, GAME_HEIGHT * 0.5 - driftY, 450
  );
  rightNebula.addColorStop(0, 'rgba(92, 4, 110, 0.28)');
  rightNebula.addColorStop(0.5, 'rgba(40, 2, 50, 0.12)');
  rightNebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rightNebula;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // 3. Central Horizon Warm Radiant Starbleen Bloom
  const horizonBloom = ctx.createRadialGradient(
    CENTER_X, CENTER_Y, 15,
    CENTER_X, CENTER_Y, 300
  );
  horizonBloom.addColorStop(0, 'rgba(0, 242, 255, 0.12)');
  horizonBloom.addColorStop(0.5, 'rgba(255, 0, 234, 0.04)');
  horizonBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = horizonBloom;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
}

// Screen render operations
function drawScreen() {
  // Clear base buffer
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const scaleX = canvas.width / GAME_WIDTH;
  const scaleY = canvas.height / GAME_HEIGHT;

  ctx.save();
  ctx.scale(scaleX, scaleY);

  // Draw the rich, dynamic deep space nebula background
  drawDeepSpaceNebula(ctx);

  if (currentGameState === STATE_PLAYING) {
    // 1. Draw 3D deep space stars
    starfield3D.forEach(star => star.draw(ctx));

    // 2. Draw majestic glowing infinite 3D Cyber-grid floor
    drawImmersiveCybergrid(ctx);

    // 3. Draw active lasers
    bullets.forEach(b => b.draw(ctx));

    // 4. Draw healing pods
    healingItems.forEach(item => item.draw(ctx));

    // 5. Draw active drones
    enemies.forEach(drone => drone.draw(ctx));

    // 6. Draw glowing 3D space dust particles
    particles.forEach(p => p.draw(ctx));

    // 7. Draw foreground Pilot Spaceman
    player.draw(ctx);
  } else {
    // Scrolling stars background decoration on menu/gameover scenes
    starfield3D.forEach(star => {
      star.update(4.5);
      star.draw(ctx);
    });

    // Draw grid base line grids
    drawImmersiveCybergrid(ctx);
  }

  ctx.restore();
}

/**
 * Draws an extremely majestic glowing perspective infinite space grid floor.
 * Computes forward vector lines mapped along the ground segment mapping formulas.
 */
function drawImmersiveCybergrid(ctx) {
  ctx.save();
  ctx.shadowBlur = 0; // Pure clean performance vector lines

  const horizonY = CENTER_Y;
  const groundY = 130;  // Spatially offset floor height

  // A. Perspective grid segments stretching outwards from horizon
  ctx.strokeStyle = 'rgba(0, 242, 255, 0.12)';
  ctx.lineWidth = 1.5;

  const linesNum = 20;
  for (let i = 0; i <= linesNum; i++) {
    const fraction = (i / linesNum) - 0.5; // From -0.5 to 0.5
    const farX = CENTER_X + fraction * (GAME_WIDTH * 0.12);
    const nearX = CENTER_X + fraction * (GAME_WIDTH * 3.5);

    ctx.beginPath();
    ctx.moveTo(farX, horizonY);
    ctx.lineTo(nearX, GAME_HEIGHT);
    ctx.stroke();
  }

  // B. Horizon division glow line
  ctx.strokeStyle = 'var(--neon-magenta)';
  ctx.shadowBlur = 15;
  ctx.shadowColor = 'var(--neon-magenta)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(GAME_WIDTH, horizonY);
  ctx.stroke();

  // Highlight glowing neon space strip below horizon
  ctx.fillStyle = 'rgba(255, 0, 234, 0.035)';
  ctx.fillRect(0, horizonY, GAME_WIDTH, GAME_HEIGHT - horizonY);

  // C. Horizontal perspective lanes gliding forward in speed
  ctx.strokeStyle = 'rgba(0, 242, 255, 0.2)';
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.2;

  const speedOffsetMultiplier = (gameTime * (warpSpeedZ * 0.18)) % 60;
  
  const crosslinesCount = 12;
  for (let i = 0; i < crosslinesCount; i++) {
    // Generate exponential distance curves to represent 3D depth ratios
    const z = (i * 60) + speedOffsetMultiplier;
    if (z <= 0) continue;

    // Projected lines
    const projectedY = horizonY + (FOV / z) * groundY;
    if (projectedY > horizonY && projectedY < GAME_HEIGHT) {
      // Fade out crosslines closer to horizon center
      const alpha = Math.min(0.6, (projectedY - horizonY) / (GAME_HEIGHT - horizonY));
      ctx.strokeStyle = `rgba(0, 242, 255, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, projectedY);
      ctx.lineTo(GAME_WIDTH, projectedY);
      ctx.stroke();
    }
  }

  ctx.restore();
}
