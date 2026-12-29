(() => {
  "use strict";

  // ---------- DOM ----------
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const scoreVal = document.getElementById("scoreVal");
  const bestVal = document.getElementById("bestVal");
  const comboBadge = document.getElementById("comboBadge");
  const comboVal = document.getElementById("comboVal");
  const seasonLabel = document.getElementById("seasonLabel");
  const timerVal = document.getElementById("timerVal");
  const hudWarning = document.getElementById("hudWarning");
  const siloPips = document.getElementById("siloPips");
  const equinoxFill = document.getElementById("equinoxFill");
  const equinoxReady = document.getElementById("equinoxReady");

  const titleOverlay = document.getElementById("titleOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const titleBest = document.getElementById("titleBest");
  const finalScore = document.getElementById("finalScore");
  const finalBest = document.getElementById("finalBest");
  const finalCycle = document.getElementById("finalCycle");
  const endHeading = document.getElementById("endHeading");
  const endCrest = document.getElementById("endCrest");

  const playBtn = document.getElementById("playBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartPauseBtn = document.getElementById("restartPauseBtn");
  const retryBtn = document.getElementById("retryBtn");
  const muteBtn = document.getElementById("muteBtn");
  const pauseBtn = document.getElementById("pauseBtn");

  // ---------- Audio (Web Audio API procedural synth) ----------
  const AudioFX = {
    ctx: null,
    muted: false,
    musicTimer: null,
    step: 0,
    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => { });
      }
    },
    startMusic() {
      if (this.musicTimer) return;
      const chords = [
        [220.0, 261.63, 329.63, 392.0],  // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0],  // G6
        [164.81, 207.65, 246.94, 329.63] // E7-ish twilight
      ];
      this.musicTimer = setInterval(() => {
        if (this.muted || !this.ctx || state !== "playing") return;
        const chord = chords[Math.floor(this.step / 4) % chords.length];
        const note = chord[this.step % 4];
        this.tone(note, 0.58, "sine", 0.022);
        if (this.step % 4 === 0) {
          this.tone(chord[0] * 0.5, 1.35, "triangle", 0.028);
        }
        this.step++;
      }, 420);
    },
    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    },
    tone(freq, dur, type = "sine", vol = 0.09, slideTo = null) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    harvest(combo) {
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66];
      const f = scale[Math.min(scale.length - 1, combo - 1)];
      this.tone(f, 0.16, "triangle", 0.09);
      this.tone(f * 1.5, 0.11, "sine", 0.045);
    },
    shift() {
      this.tone(310, 0.07, "triangle", 0.055, 480);
    },
    pulse() {
      this.tone(420, 0.18, "sawtooth", 0.055, 140);
      this.tone(840, 0.12, "sine", 0.05, 520);
    },
    shatter() {
      this.tone(240, 0.14, "square", 0.045, 90);
      this.tone(620, 0.09, "triangle", 0.04, 280);
    },
    damage() {
      this.tone(130, 0.34, "sawtooth", 0.1, 52);
    },
    equinox() {
      this.tone(220, 0.7, "triangle", 0.12, 440);
      this.tone(329.6, 0.65, "sine", 0.08, 659.2);
      this.tone(440, 0.8, "sine", 0.07, 880);
    }
  };

  // ---------- Constants ----------
  const STORAGE_KEY = "granary_astrolabe_best_v1";
  const MAX_HP = 5;
  const RING_FRACS = [0.34, 0.56, 0.78]; // inner, middle, outer radii relative to boardRadius
  const SEASONS = [
    { name: "SPRING", glow: "rgba(235, 198, 95, 0.18)", ring: "#d9a441", bg: "#1c150c" },
    { name: "SUMMER", glow: "rgba(255, 174, 66, 0.22)", ring: "#e8a33a", bg: "#21140b" },
    { name: "AUTUMN", glow: "rgba(224, 120, 62, 0.22)", ring: "#cf7d3e", bg: "#1e110c" },
    { name: "SOLSTICE", glow: "rgba(182, 210, 255, 0.18)", ring: "#d8be7d", bg: "#141219" }
  ];
  const ZODIAC_GLYPHS = ["☉", "☽", "☿", "♀", "♂", "♃", "♄", "✦", "◈", "☤", "✧", "⬡"];

  // ---------- State ----------
  let W = 0, H = 0, cx = 0, cy = 0, boardRadius = 260, dpr = 1;
  let state = "title"; // title | playing | paused | gameover
  let bestScore = parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10) || 0;
  titleBest.textContent = bestScore.toLocaleString();
  bestVal.textContent = bestScore.toLocaleString();

  let score = 0;
  let hp = MAX_HP;
  let combo = 1;
  let comboTimer = 0;
  let equinox = 0; // 0..100
  let elapsed = 0;
  let cycle = 1;
  let pulseCooldown = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let flashAlpha = 0;

  const player = {
    ring: 1, // 0, 1, 2
    radius: 0,
    angle: -Math.PI / 2,
    angVel: 0,
    animPhase: 0,
    lean: 0,
    pulseFlash: 0,
    trail: []
  };

  let grains = [];
  let enemies = [];
  let beams = [];
  let particles = [];
  let floaters = [];
  let shockwaves = [];
  let motes = [];
  let stars = [];
  let shootingStars = [];
  let shootingStarTimer = 4;
  let bearingStar = null;
  let bearingTimer = 2.0;
  const STAR_NAMES = ["POLARIS", "VEGA", "SIRIUS", "ALTAIR", "SPICA", "ARCTURUS", "DENEB", "CAPELLA"];
  const chuteFill = { left: 0, right: 0 };
  let augerClog = 0; // 0..100
  let augerAngle = 0;
  let tutorialDone = false;
  let hudTimerAcc = 0;

  let ringAngles = [0, 0.8, 1.7];
  let grainSpawnTimer = 0;
  let enemySpawnTimer = 0;

  // ---------- Input ----------
  const keys = {};
  let pointerActive = false;
  let pointerAngle = null;

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "spacebar"].includes(k)) {
      e.preventDefault();
    }
    keys[k] = true;

    if (k === "m") toggleMute();

    if (state === "title" && (k === "enter" || k === " ")) {
      startGame();
      return;
    }
    if (state === "gameover" && (k === "enter" || k === " ")) {
      startGame();
      return;
    }
    if ((k === "p" || k === "escape") && (state === "playing" || state === "paused")) {
      togglePause();
      return;
    }

    if (state !== "playing") return;

    if (k === "w" || k === "arrowup") { if (!e.repeat) shiftRing(1); }
    if (k === "s" || k === "arrowdown") { if (!e.repeat) shiftRing(-1); }
    if (k === " ") firePulse();
    if (k === "shift" || k === "e") { if (!e.repeat) triggerEquinox(); }
    if (k === "f") { if (!e.repeat) clearAugerClog(); }
    if (k === "r") { if (!e.repeat) startGame(); }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  window.addEventListener("blur", () => {
    for (const k in keys) keys[k] = false;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - rect.left - cx;
    const dy = e.clientY - rect.top - cy;
    pointerAngle = Math.atan2(dy, dx);
    pointerActive = true;
  });

  canvas.addEventListener("pointerdown", (e) => {
    AudioFX.init();
    if (state !== "playing") return;
    if (e.button === 2) {
      triggerEquinox();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - rect.left - cx;
    const dy = e.clientY - rect.top - cy;
    const dist = Math.hypot(dx, dy);
    pointerAngle = Math.atan2(dy, dx);
    pointerActive = true;

    // Snap ring if user clicks noticeably close to another ring
    let nearest = player.ring;
    let bestDiff = Infinity;
    for (let i = 0; i < RING_FRACS.length; i++) {
      const r = RING_FRACS[i] * boardRadius;
      const diff = Math.abs(dist - r);
      if (diff < bestDiff) {
        bestDiff = diff;
        nearest = i;
      }
    }
    if (nearest !== player.ring && bestDiff < boardRadius * 0.14) {
      player.ring = nearest;
      AudioFX.shift();
    }
    firePulse();
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("wheel", (e) => {
    if (state !== "playing") return;
    e.preventDefault();
    if (e.deltaY < 0) shiftRing(1);
    else if (e.deltaY > 0) shiftRing(-1);
  }, { passive: false });

  // Buttons
  playBtn.addEventListener("click", () => { AudioFX.init(); startGame(); });
  resumeBtn.addEventListener("click", togglePause);
  restartPauseBtn.addEventListener("click", () => { AudioFX.init(); startGame(); });
  retryBtn.addEventListener("click", () => { AudioFX.init(); startGame(); });
  pauseBtn.addEventListener("click", togglePause);
  muteBtn.addEventListener("click", toggleMute);

  function toggleMute() {
    AudioFX.muted = !AudioFX.muted;
    muteBtn.textContent = AudioFX.muted ? "✕" : "♪";
    muteBtn.style.opacity = AudioFX.muted ? "0.55" : "1";
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      pauseOverlay.classList.remove("hidden");
    } else if (state === "paused") {
      state = "playing";
      pauseOverlay.classList.add("hidden");
    }
  }

  // ---------- Resize ----------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2;
    cy = H / 2 + 8;
    boardRadius = Math.max(150, Math.min(W, H) * 0.43);
    if (player.radius === 0) {
      player.radius = RING_FRACS[player.ring] * boardRadius;
    }
  }
  window.addEventListener("resize", resize);
  resize();

  // Initialize ambient dust motes
  for (let i = 0; i < 42; i++) {
    motes.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.8 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 14,
      vy: -6 - Math.random() * 14,
      a: 0.15 + Math.random() * 0.35
    });
  }

  // Initialize starry sky
  function initStars() {
    stars = [];
    const count = Math.min(180, Math.floor((W * H) / 6500));
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * (H * 0.78),
        r: 0.5 + Math.random() * 1.6,
        a: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        speed: 1 + Math.random() * 2.2
      });
    }
  }
  initStars();
  window.addEventListener("resize", initStars);

  // ---------- HUD Helpers ----------
  function renderSiloPips() {
    siloPips.innerHTML = "";
    for (let i = 0; i < MAX_HP; i++) {
      const pip = document.createElement("div");
      pip.className = i < hp ? "silo-pip" : "silo-pip lost";
      siloPips.appendChild(pip);
    }
  }

  function updateHUD() {
    scoreVal.textContent = score.toLocaleString();
    bestVal.textContent = Math.max(bestScore, score).toLocaleString();
    comboVal.textContent = `×${combo}`;
    const seasonIdx = (cycle - 1) % SEASONS.length;
    seasonLabel.textContent = `LVL ${cycle} · ${SEASONS[seasonIdx].name}`;
    const mins = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const secs = String(Math.floor(elapsed % 60)).padStart(2, "0");
    timerVal.textContent = `${mins}:${secs}`;
    equinoxFill.style.width = `${Math.min(100, equinox)}%`;
    if (equinox >= 100) equinoxReady.classList.remove("hidden");
    else equinoxReady.classList.add("hidden");

    const balDiff = chuteFill.right - chuteFill.left;
    if (augerClog >= 60) {
      hudWarning.textContent = "▲ AUGER CLOG [F]";
      hudWarning.classList.remove("hidden");
    } else if (Math.abs(balDiff) >= 55) {
      hudWarning.textContent = balDiff > 0 ? "▲ FEED WEST MILL" : "▲ FEED EAST PORT";
      hudWarning.classList.remove("hidden");
    } else {
      hudWarning.classList.add("hidden");
    }
  }

  function toRoman(num) {
    const pairs = [
      [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]
    ];
    let out = "";
    let n = num;
    for (const [v, s] of pairs) {
      while (n >= v) { out += s; n -= v; }
    }
    return out || String(num);
  }

  // ---------- Game Lifecycle ----------
  function startGame() {
    state = "playing";
    score = 0;
    hp = MAX_HP;
    combo = 1;
    comboTimer = 0;
    equinox = 0;
    elapsed = 0;
    cycle = 1;
    pulseCooldown = 0;
    shakeTime = 0;
    flashAlpha = 0;

    player.ring = 1;
    player.radius = RING_FRACS[1] * boardRadius;
    player.angle = -Math.PI / 2;
    player.angVel = 0;
    player.trail = [];

    grains = [];
    enemies = [];
    beams = [];
    particles = [];
    floaters = [];
    shockwaves = [];

    grainSpawnTimer = 0.25;
    enemySpawnTimer = 1.1;
    bearingStar = null;
    bearingTimer = 1.8;
    chuteFill.left = 0;
    chuteFill.right = 0;
    augerClog = 0;
    tutorialDone = false;
    spawnBearingStar();

    // Seed initial golden grains so the player has immediate targets
    for (let i = 0; i < 4; i++) {
      spawnGrain(i % 3, (i * Math.PI) / 2 + 0.3);
    }

    titleOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    renderSiloPips();
    updateHUD();
    AudioFX.startMusic();
  }

  function endGame(won = false) {
    state = "gameover";
    AudioFX.stopMusic();
    if (won) AudioFX.equinox();
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    }
    endHeading.textContent = won ? "GRAND SOLSTICE WON!" : "HARVEST LOST";
    endHeading.style.color = won ? "#8ef0b2" : "#f6d57a";
    endCrest.textContent = won ? "✦ ◯ ✦" : "✧ ◯ ✧";
    titleBest.textContent = bestScore.toLocaleString();
    finalScore.textContent = score.toLocaleString();
    finalBest.textContent = bestScore.toLocaleString();
    finalCycle.textContent = String(Math.min(3, cycle));
    hud.classList.add("hidden");
    gameOverOverlay.classList.remove("hidden");
  }

  // ---------- Actions ----------
  function shiftRing(delta) {
    const next = Math.max(0, Math.min(2, player.ring + delta));
    if (next !== player.ring) {
      player.ring = next;
      AudioFX.shift();
      const px = cx + Math.cos(player.angle) * player.radius;
      const py = cy + Math.sin(player.angle) * player.radius;
      spawnBurst(px, py, "#f6d57a", 6, 65);
    }
  }

  function firePulse() {
    if (pulseCooldown > 0) return;
    pulseCooldown = 0.22;
    AudioFX.pulse();

    const angle = player.angle;
    player.pulseFlash = 1;
    const innerR = boardRadius * 0.14;
    const outerR = boardRadius * 1.05;
    beams.push({ angle, life: 0.22, maxLife: 0.22, innerR, outerR });
    addShake(0.08, 3);

    // Hit enemies & harvest grains along the radial spoke
    const hitAngleTol = 0.22;
    let hits = 0;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (Math.abs(angleDiff(en.angle, angle)) < hitAngleTol) {
        shatterEnemy(i, true);
        hits++;
      }
    }

    for (let i = grains.length - 1; i >= 0; i--) {
      const g = grains[i];
      if (Math.abs(angleDiff(g.angle, angle)) < hitAngleTol * 0.9) {
        harvestGrain(i);
      }
    }

    if (hits >= 2) {
      addFloater(cx + Math.cos(angle) * (boardRadius * 0.52), cy + Math.sin(angle) * (boardRadius * 0.52), `ALIGNMENT ×${hits}`, "#f6d57a");
    }

    // Check Star Bearing + Ring alignment challenge
    if (bearingStar && player.ring === bearingStar.ring && Math.abs(angleDiff(angle, bearingStar.angle)) < 0.16) {
      completeBearingStar();
    }
  }

  function spawnBearingStar() {
    const angle = Math.random() * Math.PI * 2;
    const ring = Math.floor(Math.random() * 3);
    const name = STAR_NAMES[Math.floor(Math.random() * STAR_NAMES.length)];
    const life = cycle >= 2 ? Math.max(8, 13 - cycle * 1.2) : 16;
    bearingStar = {
      angle,
      ring,
      name,
      life,
      maxLife: life,
      hold: 0
    };
  }

  function clearAugerClog() {
    if (augerClog < 20) return;
    const bonus = augerClog >= 60 ? 120 * combo : 40 * combo;
    augerClog = 0;
    score += bonus;
    AudioFX.shift();
    spawnBurst(W * 0.5, H * 0.87 - 10, "#f6d57a", 12, 110);
    addFloater(W * 0.5, H * 0.87 - 36, `AUGER CLEARED +${bonus}`, "#fff4c2");
    updateHUD();
  }

  function completeBearingStar() {
    if (!bearingStar) return;
    const sr = RING_FRACS[bearingStar.ring] * boardRadius;
    const sx = cx + Math.cos(bearingStar.angle) * sr;
    const sy = cy + Math.sin(bearingStar.angle) * sr;
    const bonus = 250 * combo;
    score += bonus;
    equinox = Math.min(100, equinox + 22);
    combo = Math.min(8, combo + 1);
    comboTimer = 3.5;

    AudioFX.equinox();
    flashAlpha = 0.22;
    addShake(0.18, 5);
    spawnBurst(sx, sy, "#fff4c2", 18, 150);
    spawnBurst(sx, sy, "#9ee7ff", 12, 110);
    shockwaves.push({ r: boardRadius * 0.16, maxR: boardRadius * 1.04, life: 0.48, maxLife: 0.48, color: "#9ee7ff" });
    addFloater(sx, sy - 12, `RING LOCKED · ${bearingStar.name} +${bonus}`, "#d6f4ff");
    if (!tutorialDone && cycle === 1) {
      tutorialDone = true;
      addFloater(cx, cy - boardRadius * 0.34, "TUTORIAL COMPLETE!", "#8ef0b2");
    }
    bearingStar = null;
    bearingTimer = 4.5;
    updateHUD();
  }

  function triggerEquinox() {
    if (equinox < 100) return;
    equinox = 0;
    AudioFX.equinox();
    flashAlpha = 0.48;
    addShake(0.45, 10);
    shockwaves.push({ r: boardRadius * 0.12, maxR: boardRadius * 1.25, life: 0.7, maxLife: 0.7, color: "#f6d57a" });

    // Convert all enemies into bonus points & burst
    let cleared = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      const ex = cx + Math.cos(en.angle) * en.r;
      const ey = cy + Math.sin(en.angle) * en.r;
      spawnBurst(ex, ey, "#f6d57a", 12, 150);
      enemies.splice(i, 1);
      cleared++;
    }
    // Harvest all grains
    for (let i = grains.length - 1; i >= 0; i--) {
      harvestGrain(i);
    }
    const bonus = (cleared + 1) * 150;
    score += bonus;
    addFloater(cx, cy - boardRadius * 0.2, `EQUINOX +${bonus}`, "#fff2c2");
    updateHUD();
  }

  // ---------- Spawners ----------
  function spawnGrain(ringIdx = null, fixedAngle = null) {
    const rIdx = ringIdx !== null ? ringIdx : Math.floor(Math.random() * 3);
    const angle = fixedAngle !== null ? fixedAngle : Math.random() * Math.PI * 2;
    const isSolar = Math.random() < 0.2;
    grains.push({
      ring: rIdx,
      angle,
      angVel: (rIdx === 1 ? -1 : 1) * ((cycle >= 2 ? 0.3 : 0.18) + Math.random() * (cycle >= 2 ? 0.24 : 0.16)),
      life: cycle >= 2 ? Math.max(6.5, 9.5 - (cycle - 2) * 0.7) : 11,
      maxLife: cycle >= 2 ? Math.max(6.5, 9.5 - (cycle - 2) * 0.7) : 11,
      solar: isSolar,
      pulse: Math.random() * Math.PI * 2
    });
  }

  function spawnEnemy() {
    const angle = Math.random() * Math.PI * 2;
    const isCrow = cycle >= 2 && Math.random() < 0.48;
    const speedBase = cycle >= 2 ? 56 + cycle * 13 : 40 + cycle * 9;
    enemies.push({
      type: isCrow ? "crow" : "scarab",
      angle,
      r: boardRadius * 1.12,
      speed: isCrow ? speedBase * 1.42 : speedBase,
      swirl: isCrow ? (Math.random() < 0.5 ? 1 : -1) * (0.7 + Math.random() * 0.45) : 0,
      hp: 1,
      wobble: Math.random() * Math.PI * 2
    });
  }

  // ---------- Effects ----------
  function harvestGrain(idx) {
    const g = grains[idx];
    const r = RING_FRACS[g.ring] * boardRadius;
    const x = cx + Math.cos(g.angle) * r;
    const y = cy + Math.sin(g.angle) * r;
    grains.splice(idx, 1);

    combo = Math.min(8, combo + 1);
    comboTimer = 3.2;
    const balanced = Math.abs(chuteFill.left - chuteFill.right) <= 22 && (chuteFill.left > 0 || chuteFill.right > 0);
    const balMult = balanced ? 1.5 : 1;
    const pts = Math.round((g.solar ? 120 : 50) * combo * balMult);
    score += pts;
    equinox = Math.min(100, equinox + (g.solar ? 14 : 7));

    AudioFX.harvest(combo);
    spawnBurst(x, y, g.solar ? "#fff0a6" : "#f0bd52", g.solar ? 14 : 8, g.solar ? 130 : 85);
    addFloater(x, y, `+${pts}`, g.solar ? "#fff4c2" : "#f6d57a");

    // Route harvested grain into the competing output chutes (left = West Mill, right = East Port)
    const side = Math.cos(g.angle) < 0 ? "left" : "right";
    chuteFill[side] = Math.min(100, chuteFill[side] + (g.solar ? 32 : 18));
    if (chuteFill[side] >= 100) {
      chuteFill[side] = 0;
      const shipBonus = 200 * combo;
      score += shipBonus;
      AudioFX.equinox();
      const sx = side === "left" ? W * 0.22 : W * 0.78;
      const label = side === "left" ? `WEST MILL +${shipBonus}` : `EAST PORT +${shipBonus}`;
      const col = side === "left" ? "#f6d57a" : "#9ee7ff";
      spawnBurst(sx, H * 0.87 - 8, col, 16, 130);
      addFloater(sx, H * 0.87 - 34, label, col);
    }

    comboBadge.classList.remove("pop");
    void comboBadge.offsetWidth;
    comboBadge.classList.add("pop");
    updateHUD();
  }

  function shatterEnemy(idx, byPulse = false) {
    const en = enemies[idx];
    const x = cx + Math.cos(en.angle) * en.r;
    const y = cy + Math.sin(en.angle) * en.r;
    enemies.splice(idx, 1);

    combo = Math.min(8, combo + 1);
    comboTimer = 3.2;
    const pts = (en.type === "crow" ? 110 : 75) * combo;
    score += pts;
    equinox = Math.min(100, equinox + (byPulse ? 9 : 6));

    AudioFX.shatter();
    spawnBurst(x, y, "#e05a47", 12, 130);
    spawnBurst(x, y, "#f6d57a", 5, 70);
    addFloater(x, y, `+${pts}`, "#ffd3a1");
    addShake(0.1, 4);
    updateHUD();
  }

  function damageCore(x, y) {
    hp = Math.max(0, hp - 1);
    combo = 1;
    comboTimer = 0;
    AudioFX.damage();
    addShake(0.32, 10);
    flashAlpha = 0.28;
    spawnBurst(x, y, "#e05a47", 18, 160);
    shockwaves.push({ r: boardRadius * 0.14, maxR: boardRadius * 0.48, life: 0.35, maxLife: 0.35, color: "#e05a47" });
    renderSiloPips();
    updateHUD();

    if (hp <= 0) {
      endGame();
    }
  }

  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.35 + Math.random() * 0.85) * speed;
      particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: 1.8 + Math.random() * 2.8,
        color,
        life: 0.28 + Math.random() * 0.32,
        maxLife: 0.6
      });
    }
  }

  function addFloater(x, y, text, color) {
    floaters.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  function addShake(dur, mag) {
    shakeTime = Math.max(shakeTime, dur);
    shakeMag = Math.max(shakeMag, mag);
  }

  function angleDiff(a, b) {
    let d = (a - b + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    return d;
  }

  // ---------- Update ----------
  function update(dt) {
    // Rotate rings slowly even on title screen
    ringAngles[0] += dt * 0.12;
    ringAngles[1] -= dt * 0.08;
    ringAngles[2] += dt * 0.05;

    // Ambient motes
    for (const m of motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
      if (m.x < -10) m.x = W + 10;
      if (m.x > W + 10) m.x = -10;
    }

    // Star twinkle & occasional shooting stars
    for (const s of stars) {
      s.phase += s.speed * dt;
    }
    shootingStarTimer -= dt;
    if (shootingStarTimer <= 0) {
      shootingStarTimer = 5 + Math.random() * 8;
      shootingStars.push({
        x: Math.random() * W * 0.7,
        y: Math.random() * H * 0.3,
        vx: 360 + Math.random() * 180,
        vy: 140 + Math.random() * 90,
        life: 0.65,
        maxLife: 0.65
      });
    }
    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const ss = shootingStars[i];
      ss.x += ss.vx * dt;
      ss.y += ss.vy * dt;
      ss.life -= dt;
      if (ss.life <= 0) shootingStars.splice(i, 1);
    }

    if (state !== "playing") return;

    elapsed += dt;
    hudTimerAcc += dt;
    if (hudTimerAcc >= 0.25) {
      hudTimerAcc = 0;
      updateHUD();
    }
    const newCycle = 1 + Math.floor(elapsed / 26);
    if (newCycle > cycle) {
      cycle = newCycle;
      if (cycle >= 4) {
        endGame(true);
        return;
      }
      shockwaves.push({ r: boardRadius * 0.16, maxR: boardRadius * 1.15, life: 0.55, maxLife: 0.55, color: "#f6d57a" });
      const banner = cycle === 2 ? "LVL 2 · SPLIT LANE" : `CYCLE ${toRoman(cycle)}`;
      addFloater(cx, cy - boardRadius * 0.22, banner, "#fff4c2");
      AudioFX.equinox();
      updateHUD();
    }

    if (pulseCooldown > 0) pulseCooldown -= dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.2);

    if (combo > 1) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 1;
        updateHUD();
      }
    }

    // Player smooth angular movement with acceleration & damping
    const left = keys["a"] || keys["arrowleft"];
    const right = keys["d"] || keys["arrowright"];
    let targetVel = 0;
    if (left || right) {
      pointerActive = false;
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      targetVel = dir * 3.35;
      player.angVel += (targetVel - player.angVel) * Math.min(1, dt * 11);
      player.angle += player.angVel * dt;
    } else if (pointerActive && pointerAngle !== null) {
      const diff = angleDiff(pointerAngle, player.angle);
      targetVel = Math.max(-4.5, Math.min(4.5, diff * 10));
      player.angVel += (targetVel - player.angVel) * Math.min(1, dt * 12);
      player.angle += player.angVel * dt;
    } else {
      player.angVel *= Math.pow(0.06, dt);
      player.angle += player.angVel * dt;
    }

    player.animPhase += dt * (4.5 + Math.abs(player.angVel) * 2.8);
    const targetLean = Math.max(-0.42, Math.min(0.42, player.angVel * 0.11));
    player.lean += (targetLean - player.lean) * Math.min(1, dt * 10);
    if (player.pulseFlash > 0) player.pulseFlash = Math.max(0, player.pulseFlash - dt * 5);

    // Smooth radial snap to ring
    const targetR = RING_FRACS[player.ring] * boardRadius;
    player.radius += (targetR - player.radius) * Math.min(1, dt * 16);

    const px = cx + Math.cos(player.angle) * player.radius;
    const py = cy + Math.sin(player.angle) * player.radius;

    player.trail.push({ x: px, y: py, life: 0.25 });
    for (let i = player.trail.length - 1; i >= 0; i--) {
      player.trail[i].life -= dt;
      if (player.trail[i].life <= 0) player.trail.splice(i, 1);
    }

    // Spawning
    grainSpawnTimer -= dt;
    if (grainSpawnTimer <= 0 && grains.length < 7) {
      spawnGrain();
      grainSpawnTimer = Math.max(0.85, 1.85 - cycle * 0.12);
    }

    enemySpawnTimer -= dt;
    if (enemySpawnTimer <= 0) {
      spawnEnemy();
      enemySpawnTimer = (!tutorialDone && cycle === 1)
        ? 4.6
        : cycle >= 2
          ? Math.max(0.55, 1.65 - (cycle - 2) * 0.2)
          : Math.max(0.75, 2.2 - cycle * 0.18);
    }

    // Update grains & player pickup collision (with subtle near-field attraction)
    for (let i = grains.length - 1; i >= 0; i--) {
      const g = grains[i];
      g.angle += g.angVel * dt;
      g.pulse += dt * 4;
      g.life -= dt;
      const gr = RING_FRACS[g.ring] * boardRadius;
      const gx = cx + Math.cos(g.angle) * gr;
      const gy = cy + Math.sin(g.angle) * gr;
      const dist = Math.hypot(gx - px, gy - py);
      g.nearPlayer = dist < 58;
      if (dist < 58 && dist >= 28 && g.ring === player.ring) {
        g.angle += angleDiff(player.angle, g.angle) * Math.min(1, dt * 6);
      }
      if (dist < 30) {
        player.pulseFlash = Math.max(player.pulseFlash, 0.55);
        harvestGrain(i);
        continue;
      }
      if (g.life <= 0) grains.splice(i, 1);
    }

    // Update enemies & player intercept collision
    const coreRadius = boardRadius * 0.16;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      en.r -= en.speed * dt;
      en.angle += en.swirl * dt;
      en.wobble += dt * 6;
      const ex = cx + Math.cos(en.angle) * en.r;
      const ey = cy + Math.sin(en.angle) * en.r;
      const dist = Math.hypot(ex - px, ey - py);
      en.nearPlayer = dist < 56;

      // Player body can intercept enemies directly
      if (dist < 29) {
        player.pulseFlash = 1;
        shockwaves.push({ r: 8, maxR: 38, life: 0.2, maxLife: 0.2, color: "#f6d57a" });
        shatterEnemy(i, false);
        continue;
      }

      if (en.r <= coreRadius) {
        enemies.splice(i, 1);
        damageCore(cx + Math.cos(en.angle) * coreRadius, cy + Math.sin(en.angle) * coreRadius);
      }
    }

    // Update beams
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }

    // Update shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.life -= dt;
      const p = 1 - Math.max(0, s.life / s.maxLife);
      s.r = s.maxR * (0.15 + 0.85 * p);
      if (s.life <= 0) shockwaves.splice(i, 1);
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update floaters
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }

    // Star bearing alignment challenge
    if (!bearingStar) {
      bearingTimer -= dt;
      if (bearingTimer <= 0) spawnBearingStar();
    } else {
      bearingStar.life -= dt;
      const aligned = player.ring === bearingStar.ring && Math.abs(angleDiff(player.angle, bearingStar.angle)) < (cycle >= 2 ? 0.12 : 0.14);
      if (aligned) {
        bearingStar.hold += dt;
        if (bearingStar.hold >= (cycle >= 2 ? 0.72 : 0.9)) completeBearingStar();
      } else {
        bearingStar.hold = Math.max(0, bearingStar.hold - dt * (cycle >= 2 ? 2.0 : 1.4));
      }
      if (bearingStar && bearingStar.life <= 0) {
        bearingStar = null;
        bearingTimer = 3.5;
      }
    }

    // Auger hopper gradual clogging challenge (gentle during Level 1 tutorial)
    const clogRate = (!tutorialDone && cycle === 1) ? 0.6 : (2.6 + cycle * 0.45);
    augerAngle += dt * (5.5 * (1 - augerClog / 130));
    augerClog = Math.min(100, augerClog + dt * clogRate);
    if (augerClog >= 100) {
      augerClog = 0;
      damageCore(W * 0.5, H * 0.87 - 8);
      addFloater(W * 0.5, H * 0.87 - 38, "AUGER JAMMED!", "#ff856d");
    }

    // Level 2+ competing output chutes slowly drain under active demand
    if (cycle >= 2) {
      const drain = 2.6 + (cycle - 2) * 0.75;
      chuteFill.left = Math.max(0, chuteFill.left - drain * dt);
      chuteFill.right = Math.max(0, chuteFill.right - drain * dt);
    }
  }

  // ---------- Render ----------
  function render() {
    const season = SEASONS[(cycle - 1) % SEASONS.length];

    ctx.save();
    if (shakeTime > 0) {
      const s = shakeMag * (shakeTime / 0.35);
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    // Starry sky & grain elevator landscape
    drawGrainElevatorEnvironment(season);

    // Ambient warm dust motes
    for (const m of motes) {
      ctx.fillStyle = `rgba(246, 213, 122, ${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer celestial halo
    const halo = ctx.createRadialGradient(cx, cy, boardRadius * 0.75, cx, cy, boardRadius * 1.15);
    halo.addColorStop(0, season.glow);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, boardRadius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Intricate brass astrolabe machine with rotating altitude rings (almucantars)
    drawAstrolabeMachine(season);

    // Level 2+ split-lane meridian dividing West Mill and East Port lanes
    if (cycle >= 2) {
      drawSplitLaneDivider();
    }

    // Outer engraved zodiac dial
    drawZodiacDial(boardRadius * 0.94, ringAngles[2] * 0.45, season.ring);

    // Target Star & Bearing Indicator
    if (bearingStar && (state === "playing" || state === "paused")) {
      drawBearingStar();
    }

    // Three concentric playable astrolabe rings
    RING_FRACS.forEach((frac, i) => {
      const r = frac * boardRadius;
      const isPlayerRing = state === "playing" && player.ring === i;
      drawAstrolabeRing(r, ringAngles[i], isPlayerRing, season.ring);
    });

    // Central Grand Granary Core
    drawCore();

    // Solar Pulse beams
    for (const b of beams) {
      const t = b.life / b.maxLife;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(b.angle);
      const grad = ctx.createLinearGradient(b.innerR, 0, b.outerR, 0);
      grad.addColorStop(0, `rgba(255, 244, 194, ${t * 0.95})`);
      grad.addColorStop(0.6, `rgba(246, 213, 122, ${t * 0.65})`);
      grad.addColorStop(1, "rgba(246, 213, 122, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(b.innerR, -5 * t);
      ctx.lineTo(b.outerR, -18 * t);
      ctx.lineTo(b.outerR, 18 * t);
      ctx.lineTo(b.innerR, 5 * t);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Shockwaves
    for (const s of shockwaves) {
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = t * 0.85;
      ctx.lineWidth = 4 * t + 1;
      ctx.beginPath();
      ctx.arc(cx, cy, s.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Golden Grain Orbs
    for (const g of grains) {
      const r = RING_FRACS[g.ring] * boardRadius;
      const gx = cx + Math.cos(g.angle) * r;
      const gy = cy + Math.sin(g.angle) * r;
      const scale = 1 + Math.sin(g.pulse) * 0.14;
      const fade = g.life < 2 ? g.life / 2 : 1;

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(gx, gy);
      ctx.rotate(g.angle + Math.PI / 2);

      // Glow
      const gg = ctx.createRadialGradient(0, 0, 2, 0, 0, g.solar ? 22 : 16);
      gg.addColorStop(0, g.solar ? "rgba(255,244,180,0.9)" : "rgba(240,189,82,0.75)");
      gg.addColorStop(1, "rgba(240,189,82,0)");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(0, 0, g.solar ? 22 : 16, 0, Math.PI * 2);
      ctx.fill();

      // Kernel / sheaf diamond shape
      ctx.fillStyle = g.solar ? "#fff4c2" : "#f6d57a";
      ctx.strokeStyle = "#7a5314";
      ctx.lineWidth = 1.4;
      ctx.scale(scale, scale);
      ctx.beginPath();
      ctx.ellipse(0, 0, g.solar ? 7 : 5.5, g.solar ? 11 : 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Blight Enemies
    for (const en of enemies) {
      const ex = cx + Math.cos(en.angle) * en.r;
      const ey = cy + Math.sin(en.angle) * en.r;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(en.angle + Math.PI);

      // Danger glow
      const eg = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      eg.addColorStop(0, "rgba(224, 90, 71, 0.7)");
      eg.addColorStop(1, "rgba(224, 90, 71, 0)");
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();

      if (en.type === "crow") {
        // Shadow crow chevron
        const wing = Math.sin(en.wobble) * 4;
        ctx.fillStyle = "#2b1615";
        ctx.strokeStyle = "#e05a47";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-8, -11 + wing);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 11 - wing);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Blight scarab diamond
        ctx.fillStyle = "#331714";
        ctx.strokeStyle = "#e05a47";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(0, -8);
        ctx.lineTo(-9, 0);
        ctx.lineTo(0, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Glowing eye
        ctx.fillStyle = "#ff856d";
        ctx.beginPath();
        ctx.arc(3, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Player trail & Keeper's Brass Lens
    if (state === "playing" || state === "paused") {
      for (const tr of player.trail) {
        const a = tr.life / 0.25;
        ctx.fillStyle = `rgba(246, 213, 122, ${a * 0.35})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 4 + a * 4, 0, Math.PI * 2);
        ctx.fill();
      }

      const px = cx + Math.cos(player.angle) * player.radius;
      const py = cy + Math.sin(player.angle) * player.radius;

      // Subtle radial aiming reticle line
      ctx.save();
      ctx.strokeStyle = "rgba(246, 213, 122, 0.28)";
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(player.angle) * boardRadius * 0.18, cy + Math.sin(player.angle) * boardRadius * 0.18);
      ctx.lineTo(cx + Math.cos(player.angle) * boardRadius * 0.96, cy + Math.sin(player.angle) * boardRadius * 0.96);
      ctx.stroke();
      ctx.restore();

      // Animated Astrolabe Keeper character
      drawPlayerCharacter(px, py);
    }

    // Particles
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score popups
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const f of floaters) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.globalAlpha = a;
      ctx.font = "700 14px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // Screen flash
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 232, 165, ${flashAlpha})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Level 1 Tutorial guidance banner
    if (state === "playing" && cycle === 1 && !tutorialDone && bearingStar) {
      const ringOk = player.ring === bearingStar.ring;
      const angleOk = Math.abs(angleDiff(player.angle, bearingStar.angle)) < 0.14;
      const msg = !ringOk
        ? "TUTORIAL · Shift to the dashed cyan ring  [W / S  or  ↑ / ↓]"
        : !angleOk
          ? `TUTORIAL · Align bearing with ${bearingStar.name}  [A / D  or  ← / →]`
          : "TUTORIAL · Hold steady or press [SPACE] to lock in!";
      ctx.save();
      ctx.font = "600 12px system-ui, -apple-system, sans-serif";
      const tw = ctx.measureText(msg).width + 28;
      const bx = cx - tw / 2;
      const by = 82;
      ctx.fillStyle = "rgba(18, 14, 10, 0.78)";
      ctx.strokeStyle = (ringOk && angleOk) ? "rgba(142, 240, 178, 0.7)" : "rgba(158, 231, 255, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, tw, 28, 14) : ctx.rect(bx, by, tw, 28);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = (ringOk && angleOk) ? "#8ef0b2" : "#d6f4ff";
      ctx.fillText(msg, cx, by + 14);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawPlayerCharacter(px, py) {
    const bob = Math.sin(player.animPhase) * 2.2;
    const flutter = Math.sin(player.animPhase * 1.6) * (2.5 + Math.abs(player.angVel) * 1.4);
    const glowR = 26 + player.pulseFlash * 16;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(player.angle + player.lean);
    ctx.translate(bob * 0.4, 0);

    // Warm halo aura
    const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, glowR);
    aura.addColorStop(0, `rgba(255, 245, 200, ${0.75 + player.pulseFlash * 0.25})`);
    aura.addColorStop(0.5, "rgba(217, 164, 65, 0.32)");
    aura.addColorStop(1, "rgba(217, 164, 65, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Flowing amber cloak/scarf behind the keeper
    ctx.fillStyle = "#c9852f";
    ctx.strokeStyle = "#f6d57a";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -7);
    ctx.quadraticCurveTo(-18, -9 + flutter * 0.6, -24, flutter);
    ctx.quadraticCurveTo(-16, 4 + flutter * 0.4, -22, 9 + flutter * 0.7);
    ctx.quadraticCurveTo(-12, 9, -4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Body / brass mantle
    ctx.fillStyle = "#2b1d0f";
    ctx.strokeStyle = "#f6d57a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Keeper hood & visor pointing outward
    ctx.fillStyle = "#e8bc5e";
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(3, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(3, 7);
    ctx.closePath();
    ctx.fill();

    // Starlight lantern held at front tip
    const lanternR = 4.5 + player.pulseFlash * 3.5;
    ctx.fillStyle = "#fff8dc";
    ctx.beginPath();
    ctx.arc(13, 0, lanternR, 0, Math.PI * 2);
    ctx.fill();

    // Visor core eye
    ctx.fillStyle = "#fff2c2";
    ctx.beginPath();
    ctx.arc(1.5, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawGrainElevatorEnvironment(season) {
    // 1. Starry twilight sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#090c18");
    sky.addColorStop(0.45, "#151624");
    sky.addColorStop(0.75, "#261b12");
    sky.addColorStop(1, "#160f09");
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    // Subtle warm horizon glow behind silos
    const horizonY = H * 0.84;
    const hGlow = ctx.createRadialGradient(cx, horizonY, 20, cx, horizonY, Math.max(W, H) * 0.55);
    hGlow.addColorStop(0, "rgba(217, 152, 62, 0.22)");
    hGlow.addColorStop(0.6, "rgba(120, 74, 30, 0.08)");
    hGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = hGlow;
    ctx.fillRect(0, 0, W, H);

    // 2. Twinkling stars
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(s.phase);
      ctx.fillStyle = `rgba(255, 244, 214, ${s.a * tw})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shooting stars
    for (const ss of shootingStars) {
      const t = ss.life / ss.maxLife;
      const g = ctx.createLinearGradient(ss.x, ss.y, ss.x - ss.vx * 0.14, ss.y - ss.vy * 0.14);
      g.addColorStop(0, `rgba(255, 244, 200, ${t * 0.9})`);
      g.addColorStop(1, "rgba(255, 244, 200, 0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ss.x, ss.y);
      ctx.lineTo(ss.x - ss.vx * 0.14, ss.y - ss.vy * 0.14);
      ctx.stroke();
    }

    // 3. Crescent moon (upper right)
    const moonX = W * 0.82;
    const moonY = H * 0.18;
    const moonR = Math.max(18, Math.min(W, H) * 0.032);
    const mGlow = ctx.createRadialGradient(moonX, moonY, moonR * 0.5, moonX, moonY, moonR * 4);
    mGlow.addColorStop(0, "rgba(255, 238, 190, 0.25)");
    mGlow.addColorStop(1, "rgba(255, 238, 190, 0)");
    ctx.fillStyle = mGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.fillStyle = "#f9ecc6";
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0e111f";
    ctx.beginPath();
    ctx.arc(moonX - moonR * 0.36, moonY - moonR * 0.18, moonR * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Rolling wheat hills silhouette
    const deckY = H * 0.87;
    ctx.fillStyle = "#17110b";
    ctx.beginPath();
    ctx.moveTo(0, deckY);
    for (let x = 0; x <= W; x += 60) {
      const y = deckY - 18 - Math.sin(x * 0.0045) * 14 - Math.cos(x * 0.011) * 6;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // 5. Flanking Grain Silos & Central Elevator Headhouse
    const drawSilo = (sx, w, h) => {
      const top = deckY - h;
      const bodyGrad = ctx.createLinearGradient(sx, 0, sx + w, 0);
      bodyGrad.addColorStop(0, "#19130d");
      bodyGrad.addColorStop(0.28, "#2b2016");
      bodyGrad.addColorStop(0.75, "#1b140e");
      bodyGrad.addColorStop(1, "#0f0b07");
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(sx, top, w, h);

      // Subtle rim highlights
      ctx.strokeStyle = "rgba(217, 164, 65, 0.18)";
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, top, w, h);

      // Conical dome roof
      const roofH = Math.max(18, w * 0.36);
      ctx.fillStyle = "#221911";
      ctx.beginPath();
      ctx.moveTo(sx - 3, top);
      ctx.lineTo(sx + w / 2, top - roofH);
      ctx.lineTo(sx + w + 3, top);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Horizontal steel bands
      ctx.strokeStyle = "rgba(217, 164, 65, 0.09)";
      for (let by = top + 28; by < deckY - 10; by += 34) {
        ctx.beginPath();
        ctx.moveTo(sx, by);
        ctx.lineTo(sx + w, by);
        ctx.stroke();
      }
    };

    const sW = Math.max(36, Math.min(72, W * 0.055));
    // Left silo cluster
    drawSilo(W * 0.07, sW, H * 0.34);
    drawSilo(W * 0.07 + sW - 2, sW * 1.05, H * 0.42);
    drawSilo(W * 0.07 + sW * 2 - 4, sW * 0.9, H * 0.3);

    // Right silo cluster
    drawSilo(W * 0.93 - sW * 2.9, sW * 0.9, H * 0.32);
    drawSilo(W * 0.93 - sW * 2.0 + 2, sW * 1.05, H * 0.44);
    drawSilo(W * 0.93 - sW + 2, sW, H * 0.35);

    // Overhead grain conveyor bridges connecting silo clusters
    const bridgeY = deckY - H * 0.31;
    ctx.strokeStyle = "rgba(217, 164, 65, 0.16)";
    ctx.fillStyle = "#17110b";
    ctx.lineWidth = 1.2;
    ctx.fillRect(W * 0.07 + sW * 0.5, bridgeY, W * 0.24, 14);
    ctx.strokeRect(W * 0.07 + sW * 0.5, bridgeY, W * 0.24, 14);
    ctx.fillRect(W * 0.69 - sW * 0.5, bridgeY + 12, W * 0.24, 14);
    ctx.strokeRect(W * 0.69 - sW * 0.5, bridgeY + 12, W * 0.24, 14);

    // Terraced grain elevator chutes with animated flowing golden grain
    const drawTerraceChute = (x1, y1, x2, y2, count) => {
      ctx.save();
      ctx.strokeStyle = "rgba(217, 164, 65, 0.28)";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = "#1a120b";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Animated grain flow along chute
      for (let i = 0; i < count; i++) {
        const t = ((elapsed * 0.38) + i / count) % 1;
        const gx = x1 + (x2 - x1) * t;
        const gy = y1 + (y2 - y1) * t;
        ctx.fillStyle = i % 3 === 0 ? "#fff0b3" : "#e8b44c";
        ctx.beginPath();
        ctx.arc(gx, gy, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Stepped terrace platforms flanking the silos
    ctx.fillStyle = "#1b130c";
    ctx.strokeStyle = "rgba(217, 164, 65, 0.2)";
    ctx.lineWidth = 1.2;
    const leftBase = W * 0.07 + sW * 2.1;
    const rightBase = W * 0.93 - sW * 2.1;
    ctx.fillRect(leftBase - 8, deckY - H * 0.22, 46, H * 0.22);
    ctx.strokeRect(leftBase - 8, deckY - H * 0.22, 46, H * 0.22);
    ctx.fillRect(leftBase + 38, deckY - H * 0.13, 46, H * 0.13);
    ctx.strokeRect(leftBase + 38, deckY - H * 0.13, 46, H * 0.13);

    ctx.fillRect(rightBase - 38, deckY - H * 0.22, 46, H * 0.22);
    ctx.strokeRect(rightBase - 38, deckY - H * 0.22, 46, H * 0.22);
    ctx.fillRect(rightBase - 84, deckY - H * 0.13, 46, H * 0.13);
    ctx.strokeRect(rightBase - 84, deckY - H * 0.13, 46, H * 0.13);

    // Animated grain chutes flowing down the terraces
    drawTerraceChute(W * 0.07 + sW * 1.45, bridgeY + 7, leftBase + 16, deckY - H * 0.22, 8);
    drawTerraceChute(leftBase + 16, deckY - H * 0.2, leftBase + 62, deckY - H * 0.13, 6);
    drawTerraceChute(leftBase + 62, deckY - H * 0.11, leftBase + 104, deckY - 6, 5);

    drawTerraceChute(W * 0.93 - sW * 1.45, bridgeY + 19, rightBase - 16, deckY - H * 0.22, 8);
    drawTerraceChute(rightBase - 16, deckY - H * 0.2, rightBase - 62, deckY - H * 0.13, 6);
    drawTerraceChute(rightBase - 62, deckY - H * 0.11, rightBase - 104, deckY - 6, 5);

    // Warm elevator tower windows & aviation beacons
    const winPairs = [
      [W * 0.07 + sW * 1.45, deckY - H * 0.37],
      [W * 0.07 + sW * 1.45, deckY - H * 0.28],
      [W * 0.93 - sW * 1.48, deckY - H * 0.39],
      [W * 0.93 - sW * 1.48, deckY - H * 0.3]
    ];
    for (const [wx, wy] of winPairs) {
      ctx.fillStyle = "rgba(246, 198, 96, 0.72)";
      ctx.fillRect(wx - 4, wy - 6, 8, 12);
      const wg = ctx.createRadialGradient(wx, wy, 2, wx, wy, 20);
      wg.addColorStop(0, "rgba(246, 198, 96, 0.25)");
      wg.addColorStop(1, "rgba(246, 198, 96, 0)");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Foreground wooden & iron platform deck
    const deckGrad = ctx.createLinearGradient(0, deckY, 0, H);
    deckGrad.addColorStop(0, "#24190f");
    deckGrad.addColorStop(0.25, "#19110a");
    deckGrad.addColorStop(1, "#0d0905");
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, deckY, W, H - deckY);

    // Platform railing & posts
    ctx.strokeStyle = "rgba(217, 164, 65, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, deckY);
    ctx.lineTo(W, deckY);
    ctx.stroke();

    ctx.strokeStyle = "rgba(217, 164, 65, 0.16)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, deckY - 14);
    ctx.lineTo(W, deckY - 14);
    ctx.stroke();
    for (let x = 30; x < W; x += 68) {
      ctx.beginPath();
      ctx.moveTo(x, deckY - 16);
      ctx.lineTo(x, deckY);
      ctx.stroke();
    }

    // Lantern posts on the platform
    const lanterns = [W * 0.22, W * 0.78];
    for (const lx of lanterns) {
      ctx.strokeStyle = "rgba(217, 164, 65, 0.4)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lx, deckY);
      ctx.lineTo(lx, deckY - 46);
      ctx.stroke();

      const lg = ctx.createRadialGradient(lx, deckY - 48, 2, lx, deckY - 48, 52);
      lg.addColorStop(0, "rgba(255, 224, 138, 0.48)");
      lg.addColorStop(0.5, "rgba(217, 152, 62, 0.14)");
      lg.addColorStop(1, "rgba(217, 152, 62, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, deckY - 48, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff1bd";
      ctx.beginPath();
      ctx.arc(lx, deckY - 48, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Two competing output chutes on the platform deck
    const drawOutputChute = (x, label, fill, color) => {
      const cw = 96;
      const ch = 10;
      const y = deckY + 26;
      ctx.save();
      // Hopper spout
      ctx.fillStyle = "#2b1f13";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 16, deckY - 2);
      ctx.lineTo(x + 16, deckY - 2);
      ctx.lineTo(x + 9, deckY + 12);
      ctx.lineTo(x - 9, deckY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Label
      ctx.font = "700 9px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = color;
      ctx.fillText(label, x, y - 5);

      // Fill meter bar
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(x - cw / 2, y, cw, ch);
      ctx.fillStyle = color;
      ctx.fillRect(x - cw / 2 + 1, y + 1, Math.max(0, (cw - 2) * (fill / 100)), ch - 2);
      ctx.strokeStyle = "rgba(217, 164, 65, 0.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x - cw / 2, y, cw, ch);
      ctx.restore();
    };

    drawOutputChute(W * 0.22, "WEST MILL", chuteFill.left, "#f6d57a");
    drawOutputChute(W * 0.78, "EAST PORT", chuteFill.right, "#9ee7ff");

    // Supply Balance Gauge centered between the two competing chutes
    const balanceDiff = chuteFill.right - chuteFill.left; // -100..+100
    const absDiff = Math.abs(balanceDiff);
    const isBalanced = absDiff <= 22;
    const isWarn = absDiff >= 55;
    const bx = W * 0.5;
    const by = deckY + 31;
    const bw = Math.min(200, W * 0.28);

    ctx.save();
    ctx.font = "700 9px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = isBalanced ? "#8ef0b2" : isWarn ? "#e05a47" : "#f6d57a";
    const statusText = isBalanced
      ? "SUPPLY BALANCED · 1.5×"
      : isWarn
        ? (balanceDiff > 0 ? "FEED WEST MILL!" : "FEED EAST PORT!")
        : "BALANCE CHUTES";
    ctx.fillText(statusText, bx, by - 7);

    // Track
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(bx - bw / 2, by, bw, 6);
    ctx.strokeStyle = "rgba(217, 164, 65, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - bw / 2, by, bw, 6);

    // Center sweet-spot zone
    ctx.fillStyle = "rgba(142, 240, 178, 0.28)";
    ctx.fillRect(bx - bw * 0.11, by + 1, bw * 0.22, 4);

    // Sliding needle indicator
    const nx = bx + (balanceDiff / 100) * (bw / 2 - 4);
    ctx.fillStyle = isBalanced ? "#8ef0b2" : isWarn ? "#e05a47" : "#f6d57a";
    ctx.beginPath();
    ctx.arc(nx, by + 3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 8. Auger Hopper with spinning screw & clogging warning indicator
    const hx = W * 0.5;
    const hy = deckY - 6;
    const isClogWarn = augerClog >= 60;
    const warnPulse = isClogWarn ? 0.55 + 0.45 * Math.sin(elapsed * 12) : 1;

    ctx.save();
    // Hopper funnel housing
    ctx.fillStyle = isClogWarn ? `rgba(74, 24, 18, ${0.85})` : "#261b10";
    ctx.strokeStyle = isClogWarn ? `rgba(224, 90, 71, ${warnPulse})` : "rgba(217, 164, 65, 0.55)";
    ctx.lineWidth = isClogWarn ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(hx - 24, hy - 14);
    ctx.lineTo(hx + 24, hy - 14);
    ctx.lineTo(hx + 16, hy + 6);
    ctx.lineTo(hx - 16, hy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated rotating auger spiral blades inside the hopper
    ctx.save();
    ctx.beginPath();
    ctx.rect(hx - 18, hy - 12, 36, 16);
    ctx.clip();
    ctx.strokeStyle = isClogWarn ? "#ff856d" : "#f6d57a";
    ctx.lineWidth = 2.4;
    const offset = (augerAngle * 5) % 10;
    for (let sx = hx - 26 + offset; sx < hx + 26; sx += 10) {
      ctx.beginPath();
      ctx.moveTo(sx, hy - 12);
      ctx.lineTo(sx + 6, hy + 4);
      ctx.stroke();
    }
    ctx.restore();

    // Mini clog progress bar under hopper
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(hx - 22, hy + 8, 44, 4);
    ctx.fillStyle = isClogWarn ? "#e05a47" : augerClog >= 35 ? "#f0bd52" : "#8ef0b2";
    ctx.fillRect(hx - 21, hy + 9, Math.max(0, 42 * (augerClog / 100)), 2);

    // Warning badge when clogging gets critical
    if (isClogWarn) {
      ctx.font = "700 10px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(255, 133, 109, ${warnPulse})`;
      ctx.fillText("▲ AUGER CLOG [F]", hx, hy - 22);
    }
    ctx.restore();
  }

  function drawSplitLaneDivider() {
    ctx.save();
    // Subtle left (amber) / right (cyan) lane tint halves
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, boardRadius * 0.9, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = "rgba(246, 213, 122, 0.045)";
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, boardRadius * 0.9, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fillStyle = "rgba(158, 231, 255, 0.045)";
    ctx.fill();
    ctx.restore();

    // Vertical brass split-lane divider line
    ctx.strokeStyle = "rgba(246, 213, 122, 0.42)";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(cx, cy - boardRadius * 0.92);
    ctx.lineTo(cx, cy + boardRadius * 0.92);
    ctx.stroke();
    ctx.setLineDash([]);

    // Lane labels
    ctx.font = "700 10px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(246, 213, 122, 0.78)";
    ctx.fillText("◀ WEST MILL", cx - boardRadius * 0.48, cy - boardRadius * 0.96);
    ctx.fillStyle = "rgba(158, 231, 255, 0.78)";
    ctx.fillText("EAST PORT ▶", cx + boardRadius * 0.48, cy - boardRadius * 0.96);
    ctx.restore();
  }

  function drawAstrolabeMachine(season) {
    ctx.save();
    ctx.translate(cx, cy);

    // 1. Subtle radial meridian spokes
    ctx.strokeStyle = "rgba(217, 164, 65, 0.1)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * boardRadius * 0.18, Math.sin(a) * boardRadius * 0.18);
      ctx.lineTo(Math.cos(a) * boardRadius * 0.96, Math.sin(a) * boardRadius * 0.96);
      ctx.stroke();
    }

    // 2. Outer mater brass frame with 3D recessed shadow bevel, specular rim & rivets
    const outerR = boardRadius * 0.985;
    const bevel = ctx.createRadialGradient(-boardRadius * 0.18, -boardRadius * 0.22, outerR * 0.72, 0, 0, outerR * 1.04);
    bevel.addColorStop(0, "rgba(0,0,0,0)");
    bevel.addColorStop(0.82, "rgba(10, 6, 3, 0.34)");
    bevel.addColorStop(1, "rgba(246, 213, 122, 0.18)");
    ctx.fillStyle = bevel;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(217, 164, 65, 0.42)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Specular brass highlight arc along top-left rim
    ctx.strokeStyle = "rgba(255, 245, 200, 0.34)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, outerR - 1.5, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();

    ctx.fillStyle = "rgba(246, 213, 122, 0.62)";
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16 + ringAngles[2] * 0.15;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * outerR, Math.sin(a) * outerR, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Counter-rotating planetary gears on the outer shoulders
    const drawMiniGear = (gx, gy, r, teeth, rot, alpha) => {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#c99234";
      ctx.strokeStyle = "#f6d57a";
      ctx.lineWidth = 1;
      for (let i = 0; i < teeth; i++) {
        const ta = (i * Math.PI * 2) / teeth;
        ctx.save();
        ctx.rotate(ta);
        ctx.fillRect(r - 1.5, -2.2, 5.5, 4.4);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = "#2b1d0f";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = "#f6d57a";
      ctx.fill();
      ctx.restore();
    };
    const shoulderD = outerR * 0.99;
    drawMiniGear(-shoulderD * 0.72, -shoulderD * 0.68, boardRadius * 0.085, 10, ringAngles[0] * 1.4, 0.6);
    drawMiniGear(shoulderD * 0.72, -shoulderD * 0.68, boardRadius * 0.085, 10, -ringAngles[0] * 1.4, 0.6);

    // 3. Rotating 3D-tilt altitude rings (gimballed almucantar ellipses)
    const breathe = Math.sin(elapsed * 0.9) * 0.08;
    const altitudes = [
      { rx: 0.86, ry: Math.max(0.2, 0.42 + breathe), rot: ringAngles[0] * 0.65, alpha: 0.28, width: 1.8, dash: [] },
      { rx: 0.72, ry: Math.max(0.22, 0.56 - breathe), rot: -ringAngles[1] * 0.85, alpha: 0.26, width: 1.7, dash: [6, 4] },
      { rx: 0.64, ry: Math.max(0.18, 0.28 + breathe * 0.7), rot: ringAngles[2] * 1.4 + 0.9, alpha: 0.24, width: 1.5, dash: [] },
      { rx: 0.48, ry: Math.max(0.26, 0.82 - breathe * 0.6), rot: -ringAngles[0] * 0.5 + 0.5, alpha: 0.22, width: 1.4, dash: [3, 5] }
    ];
    for (const alt of altitudes) {
      ctx.save();
      ctx.rotate(alt.rot);
      ctx.strokeStyle = season.ring;
      ctx.globalAlpha = alt.alpha;
      ctx.lineWidth = alt.width;
      ctx.setLineDash(alt.dash);
      ctx.beginPath();
      ctx.ellipse(0, 0, boardRadius * alt.rx, boardRadius * alt.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Rotating brass alidade (sighting bar)
    ctx.save();
    ctx.rotate(ringAngles[1] * 0.55);
    ctx.strokeStyle = "rgba(246, 213, 122, 0.22)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-boardRadius * 0.88, 0);
    ctx.lineTo(boardRadius * 0.88, 0);
    ctx.stroke();
    ctx.fillStyle = "rgba(246, 213, 122, 0.35)";
    ctx.beginPath();
    ctx.moveTo(boardRadius * 0.92, 0);
    ctx.lineTo(boardRadius * 0.83, -5);
    ctx.lineTo(boardRadius * 0.83, 5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-boardRadius * 0.92, 0);
    ctx.lineTo(-boardRadius * 0.83, -5);
    ctx.lineTo(-boardRadius * 0.83, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 5. Inner brass gear ring around the core
    ctx.save();
    ctx.rotate(-ringAngles[0] * 1.1);
    const gearR = boardRadius * 0.195;
    const teeth = 18;
    ctx.fillStyle = "rgba(217, 164, 65, 0.32)";
    for (let i = 0; i < teeth; i++) {
      const a = (i * Math.PI * 2) / teeth;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(gearR - 2, -2.5, 6, 5);
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawBearingStar() {
    const a = bearingStar.angle;
    const deg = String(Math.round((((a * 180) / Math.PI) + 450) % 360)).padStart(3, "0");
    const angleAligned = Math.abs(angleDiff(player.angle, a)) < 0.14;
    const ringAligned = player.ring === bearingStar.ring;
    const aligned = angleAligned && ringAligned;
    const r = boardRadius * 0.94;
    const tr = RING_FRACS[bearingStar.ring] * boardRadius;
    const sx = cx + Math.cos(a) * r;
    const sy = cy + Math.sin(a) * r;
    const tx = cx + Math.cos(a) * tr;
    const ty = cy + Math.sin(a) * tr;

    ctx.save();
    // Highlight target ring subtly when star challenge is active
    ctx.strokeStyle = ringAligned ? "rgba(184, 242, 255, 0.55)" : "rgba(158, 231, 255, 0.22)";
    ctx.lineWidth = ringAligned ? 3 : 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, tr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dashed bearing sightline from core to star
    ctx.strokeStyle = aligned ? "rgba(158, 231, 255, 0.8)" : "rgba(158, 231, 255, 0.34)";
    ctx.lineWidth = aligned ? 2.4 : 1.4;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * boardRadius * 0.18, cy + Math.sin(a) * boardRadius * 0.18);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Target node reticle on the required ring
    ctx.strokeStyle = aligned ? "#ffffff" : "#9ee7ff";
    ctx.lineWidth = aligned ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.arc(tx, ty, aligned ? 17 : 14, 0, Math.PI * 2);
    ctx.stroke();

    // Hold progress arc around the target ring node
    const progress = Math.min(1, bearingStar.hold / 0.9);
    if (progress > 0) {
      ctx.strokeStyle = "#fff4c2";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(tx, ty, 22, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
    }

    // 4-point celestial star glow
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 26);
    glow.addColorStop(0, "rgba(214, 244, 255, 0.95)");
    glow.addColorStop(0.5, "rgba(120, 206, 255, 0.4)");
    glow.addColorStop(1, "rgba(120, 206, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(sx, sy);
    ctx.rotate(elapsed * 1.4);
    ctx.fillStyle = aligned ? "#ffffff" : "#b8f2ff";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const sa = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? 12 : 4;
      if (i === 0) ctx.moveTo(Math.cos(sa) * rad, Math.sin(sa) * rad);
      else ctx.lineTo(Math.cos(sa) * rad, Math.sin(sa) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Bearing label & degree readout
    ctx.save();
    ctx.font = "700 10px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lx = cx + Math.cos(a) * (r + 28);
    const ly = cy + Math.sin(a) * (r + 28);
    ctx.fillStyle = aligned ? "#ffffff" : "#b8f2ff";
    ctx.fillText(`${bearingStar.name} ${deg}°`, lx, ly);
    ctx.restore();
  }

  function drawZodiacDial(r, rot, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = "rgba(217, 164, 65, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.font = `${Math.max(11, Math.floor(boardRadius * 0.05))}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const gx = Math.cos(a) * (r + 16);
      const gy = Math.sin(a) * (r + 16);
      ctx.fillText(ZODIAC_GLYPHS[i], gx, gy);
    }
    ctx.restore();
  }

  function drawAstrolabeRing(r, rot, active, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    ctx.strokeStyle = active ? "#f6d57a" : color;
    ctx.globalAlpha = active ? 0.95 : 0.42;
    ctx.lineWidth = active ? 3.2 : 1.8;
    if (active) {
      ctx.shadowColor = "rgba(246, 213, 122, 0.7)";
      ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Vernier degree ticks
    const ticks = 36;
    ctx.lineWidth = 1;
    for (let i = 0; i < ticks; i++) {
      const a = (i * Math.PI * 2) / ticks;
      const major = i % 3 === 0;
      const inner = r - (major ? 7 : 3.5);
      const outer = r + (major ? 7 : 3.5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCore() {
    const r = boardRadius * 0.145;
    ctx.save();
    ctx.translate(cx, cy);

    const cg = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.45);
    cg.addColorStop(0, "#fff2c2");
    cg.addColorStop(0.55, "#d9a441");
    cg.addColorStop(0.8, "rgba(122, 83, 20, 0.5)");
    cg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Silo ring
    ctx.fillStyle = "#261a0c";
    ctx.strokeStyle = "#f6d57a";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner compass star
    ctx.rotate(ringAngles[0] * 0.8);
    ctx.fillStyle = "#f6d57a";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r * 0.65 : r * 0.24;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------- Main Loop ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
