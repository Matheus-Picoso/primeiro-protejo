export function createGame({ mount, sdk, ready, tweaks, assets }) {
  let cleanup = () => {};

  // Game configuration & constants
  const BOARD_COLS = 11;
  const BOARD_ROWS = 20;

  // Sound Engine using Playabl SDK Web Audio
  class RetroAudio {
    constructor(sdkAudio) {
      this.sdkAudio = sdkAudio;
      this.ctx = null;
      this.volume = 0.2;
    }

    async init() {
      try {
        this.ctx = this.sdkAudio.context;
      } catch {
        console.warn("RetroAudio: context unavailable");
      }
    }

    setVolume(v) {
      this.volume = v;
    }

    playBeep(freq, duration, type = "square") {
      if (!this.ctx || this.volume <= 0) return;
      try {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        
        gain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
      } catch {
        // Audio context might be suspended
      }
    }

    playMove() {
      this.playBeep(880, 0.05, "square");
    }

    playPass() {
      if (!this.ctx || this.volume <= 0) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = "square";
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.setValueAtTime(880, now + 0.06); // A5
        
        gain.gain.setValueAtTime(this.volume, now);
        gain.gain.setValueAtTime(this.volume, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(now + 0.12);
      } catch {
        // Ignore audio errors during playPass
      }
    }

    playCrash() {
      if (!this.ctx || this.volume <= 0) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.linearRampToValueAtTime(30, now + 0.7);
        
        gain.gain.setValueAtTime(this.volume * 1.5, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.7);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(now + 0.7);
      } catch {
        // Ignore audio errors during playCrash
      }
    }

    playLevelUp() {
      if (!this.ctx || this.volume <= 0) return;
      try {
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "square";
          osc.frequency.setValueAtTime(freq, now + idx * 0.07);
          gain.gain.setValueAtTime(this.volume, now + idx * 0.07);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.1);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now + idx * 0.07);
          osc.stop(now + idx * 0.07 + 0.1);
        });
      } catch {
        // Ignore audio errors during playLevelUp
      }
    }
  }

  return {
    async start() {
      // Create and mount the physical retro console template
      const container = document.createElement("div");
      container.className = "console-wrapper";
      container.innerHTML = `
        <div class="console-body">
          <div class="console-header">
            <h1 class="console-title">Brick Racer</h1>
            <div class="console-subtitle">9999 em 1 • Auto-Race</div>
          </div>

          <div class="screen-bezel">
            <div class="screen-header-text">
              <span>Auto-Race Pro</span>
              <span id="sound-indicator-top">🔊</span>
            </div>

            <div class="lcd-screen">
              <!-- Playfield Matrix -->
              <div class="lcd-playfield">
                <canvas class="game-canvas"></canvas>
                
                <!-- Start / Game Over LCD overlay -->
                <div class="start-overlay" id="overlay-screen">
                  <div class="overlay-panel">
                    <h2 class="overlay-title" id="overlay-title">Brick Racer</h2>
                    <p class="overlay-text" id="overlay-text">
                      Desvie dos outros carros!<br>
                      Você tem 3 vidas em duas faixas de estrada!
                    </p>
                    <button class="overlay-btn" id="overlay-action-btn">Jogar</button>
                    <div class="kbd-hint">Controles: [A] [D] / [←] [→]</div>
                    <div class="kbd-hint">[Espaço] para Boost</div>
                  </div>
                </div>
              </div>

              <!-- Retro LCD Side Panel -->
              <div class="lcd-sidebar">
                <div class="sidebar-section">
                  <div class="sidebar-item">
                    <div class="sidebar-label">LIVES</div>
                    <div class="sidebar-value" id="lives-val">♥♥❤</div>
                  </div>
                </div>

                <div class="sidebar-section">
                  <div class="sidebar-item">
                    <div class="sidebar-label">HI-SCORE</div>
                    <div class="sidebar-value" id="hi-score-val">0000</div>
                  </div>
                  <div class="sidebar-item">
                    <div class="sidebar-label">SCORE</div>
                    <div class="sidebar-value" id="score-val">0000</div>
                  </div>
                </div>

                <div class="sidebar-section">
                  <div class="sidebar-item">
                    <div class="sidebar-label">SPEED</div>
                    <div class="sidebar-value" id="speed-val">01</div>
                  </div>
                  <div class="sidebar-item">
                    <div class="sidebar-label">LEVEL</div>
                    <div class="sidebar-value" id="level-val">01</div>
                  </div>
                </div>

                <div class="sidebar-section">
                  <div class="sidebar-status-icons">
                    <span class="status-icon" id="icon-pause">PAUSE</span>
                    <span class="status-icon active" id="icon-audio">SOUND</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Middle speaker grille and status LED -->
          <div class="console-middle">
            <div class="status-led-group">
              <div class="status-led on" id="led-indicator"></div>
              <span class="led-label">Power</span>
            </div>
            <div class="speaker-grille">
              <div class="speaker-line"></div>
              <div class="speaker-line"></div>
              <div class="speaker-line"></div>
              <div class="speaker-line"></div>
            </div>
          </div>

          <!-- Controls panel (D-pad, system buttons, boost button) -->
          <div class="controls-panel">
            <div class="system-row">
              <div class="system-btn-container">
                <button class="system-btn" id="btn-pause" title="Pausar"></button>
                <div class="system-btn-label">Pause</div>
              </div>
              <div class="system-btn-container">
                <button class="system-btn" id="btn-sound" title="Alternar som"></button>
                <div class="system-btn-label">Som</div>
              </div>
              <div class="system-btn-container">
                <button class="system-btn" id="btn-reset" title="Reiniciar"></button>
                <div class="system-btn-label">Reset</div>
              </div>
            </div>

            <div class="play-row">
              <!-- Physical D-pad for Steering -->
              <div class="dpad-container">
                <div class="dpad-cross">
                  <button class="dpad-btn left" id="btn-left" aria-label="Move Esquerda">
                    <div class="dpad-arrow left"></div>
                  </button>
                  <div class="dpad-center"></div>
                  <button class="dpad-btn right" id="btn-right" aria-label="Move Direita">
                    <div class="dpad-arrow right"></div>
                  </button>
                </div>
              </div>

              <!-- Large Action Button for BOOST/SPEED -->
              <div class="action-btn-container">
                <button class="action-btn" id="btn-boost" aria-label="Boost Velocidade">
                  <div class="action-btn-inner">Boost</div>
                </button>
                <div class="action-label">Acelerar</div>
              </div>
            </div>
          </div>
        </div>
      `;

      mount.replaceChildren(container);

      // Initialize Sound Engine
      const retroAudio = new RetroAudio(sdk.audio);
      await retroAudio.init();

      // Get DOM element handles
      const canvas = container.querySelector(".game-canvas");
      const ctx = canvas.getContext("2d");
      const overlayScreen = container.querySelector("#overlay-screen");
      const overlayTitle = container.querySelector("#overlay-title");
      const overlayText = container.querySelector("#overlay-text");
      const overlayActionBtn = container.querySelector("#overlay-action-btn");
      
      const hiScoreVal = container.querySelector("#hi-score-val");
      const scoreVal = container.querySelector("#score-val");
      const speedVal = container.querySelector("#speed-val");
      const levelVal = container.querySelector("#level-val");
      const livesVal = container.querySelector("#lives-val");
      
      const iconPause = container.querySelector("#icon-pause");
      const iconAudio = container.querySelector("#icon-audio");
      const soundIndicatorTop = container.querySelector("#sound-indicator-top");
      const ledIndicator = container.querySelector("#led-indicator");
      
      // Control buttons
      const btnPause = container.querySelector("#btn-pause");
      const btnSound = container.querySelector("#btn-sound");
      const btnReset = container.querySelector("#btn-reset");
      const btnLeft = container.querySelector("#btn-left");
      const btnRight = container.querySelector("#btn-right");
      const btnBoost = container.querySelector("#btn-boost");

      // Game state variables
      let score = 0;
      let highScore = 0;
      let currentSpeedLevel = 1;
      let currentLevel = 1;
      let lives = 3;
      let isGameOver = false;
      let isPaused = false;
      let isMuted = false;
      let isBoostActive = false;
      let isGameStarted = false;

      // Positions & Movement logic
      let playerLane = 0; // 0: Left Lane, 1: Right Lane
      let scrollingOffset = 0;
      let enemies = [];
      let roadSpawnProgress = 0; // Steps since last spawn
      
      // Timing
      let lastTime = 0;
      let accumulatedTime = 0;
      let animFrameId = null;

      // Load save data (high score)
      try {
        const saveData = await sdk.gameState.load();
        if (saveData && typeof saveData.highScore === "number") {
          highScore = saveData.highScore;
        }
      } catch {
        console.warn("Failed to load save state");
      }
      updateUI();

      // Crash / game over transition variables
      let isCrashing = false;
      let crashTransitionProgress = 0; // 0 to 20 rows of blocks

      // Read initial colors and constants from tweaks
      function applyTweaks() {
        const consoleColor = tweaks.get("consoleColor") || "#fbc02d";
        const lcdColor = tweaks.get("lcdColor") || "#9fbc97";
        const pixelOn = tweaks.get("pixelOnColor") || "#181a18";
        const pixelOff = tweaks.get("pixelOffColor") || "#8fae87";
        const soundVol = tweaks.get("soundVolume") !== undefined ? tweaks.get("soundVolume") : 0.2;

        document.documentElement.style.setProperty("--console-color", consoleColor);
        document.documentElement.style.setProperty("--lcd-color", lcdColor);
        document.documentElement.style.setProperty("--pixel-on", pixelOn);
        document.documentElement.style.setProperty("--pixel-off", pixelOff);
        
        retroAudio.setVolume(isMuted ? 0 : soundVol);
      }

      applyTweaks();

      // Subscribe to tweaks changes
      const unsubscribeTweaks = tweaks.onChange(() => {
        applyTweaks();
      });

      // Canvas Resizing handling
      function resize() {
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
      }

      const resizeObserver = new ResizeObserver(() => {
        resize();
        draw();
      });
      resizeObserver.observe(canvas);
      resize();

      // Setup Retro sound indicator status
      function updateMuteState() {
        if (isMuted) {
          iconAudio.classList.remove("active");
          soundIndicatorTop.textContent = "🔇";
          retroAudio.setVolume(0);
        } else {
          iconAudio.classList.add("active");
          soundIndicatorTop.textContent = "🔊";
          retroAudio.setVolume(tweaks.get("soundVolume") || 0.2);
        }
      }

      // Initial state
      updateMuteState();

      // Check if coordinate is ON for player or enemy cars
      // Car layout centered at c_col, r_row:
      // (c_col, r_row)     - Top middle
      // (c_col-1..c_col+1, r_row+1) - Windshield line
      // (c_col, r_row+2)   - Driver line
      // (c_col-1, r_row+3), (c_col+1, r_row+3) - Rear wheels
      function getCarCells(c_col, r_row) {
        return [
          { x: c_col, y: r_row },
          { x: c_col - 1, y: r_row + 1 },
          { x: c_col, y: r_row + 1 },
          { x: c_col + 1, y: r_row + 1 },
          { x: c_col, y: r_row + 2 },
          { x: c_col - 1, y: r_row + 3 },
          { x: c_col + 1, y: r_row + 3 }
        ];
      }

      // Collision detection between player and enemies
      function checkCollisions() {
        const playerCol = getLaneColumn(playerLane);
        const playerCells = getCarCells(playerCol, 16);

        for (const enemy of enemies) {
          const enemyCol = getLaneColumn(enemy.lane);
          const enemyCells = getCarCells(enemyCol, Math.floor(enemy.row));

          // Check if any block overlaps
          for (const pCell of playerCells) {
            for (const eCell of enemyCells) {
              if (pCell.x === eCell.x && pCell.y === eCell.y) {
                return true;
              }
            }
          }
        }
        return false;
      }

      // Helper to convert lane index to column
      // 2 Lanes inside 11 columns board:
      // Lane 0: center col 3 (covers 2, 3, 4)
      // Lane 1: center col 7 (covers 6, 7, 8)
      function getLaneColumn(lane) {
        return lane === 0 ? 3 : 7;
      }

      // Controls handlers
      function steerLeft() {
        if (isGameOver || isPaused || !isGameStarted || isCrashing) return;
        if (playerLane > 0) {
          playerLane--;
          retroAudio.playMove();
          if (sdk.device.haptics.isSupported()) {
            sdk.device.haptics.vibrate(25).catch(() => {});
          }
          draw();
        }
      }

      // Player lane can now only be 0 or 1
      function steerRight() {
        if (isGameOver || isPaused || !isGameStarted || isCrashing) return;
        if (playerLane < 1) {
          playerLane++;
          retroAudio.playMove();
          if (sdk.device.haptics.isSupported()) {
            sdk.device.haptics.vibrate(25).catch(() => {});
          }
          draw();
        }
      }

      function togglePause() {
        if (!isGameStarted || isGameOver || isCrashing) return;
        isPaused = !isPaused;
        if (isPaused) {
          iconPause.classList.add("active");
          ledIndicator.classList.remove("on");
        } else {
          iconPause.classList.remove("active");
          ledIndicator.classList.add("on");
          lastTime = performance.now();
        }
        retroAudio.playMove();
        draw();
      }

      // Boost control (hold to activate)
      const activateBoost = (e) => {
        if (e) e.preventDefault();
        if (isGameOver || isPaused || !isGameStarted || isCrashing) return;
        isBoostActive = true;
      };
      const deactivateBoost = (e) => {
        if (e) e.preventDefault();
        isBoostActive = false;
      };

      function toggleMute() {
        isMuted = !isMuted;
        updateMuteState();
        retroAudio.playMove();
      }

      function handleReset() {
        resetGame();
        retroAudio.playLevelUp();
      }

      // Game main start trigger
      async function triggerStart() {
        await sdk.audio.unlock();
        overlayScreen.hidden = true;
        isGameStarted = true;
        ledIndicator.classList.add("on");
        resetGame();
        
        // Loop trigger
        lastTime = performance.now();
        if (animFrameId) cancelAnimationFrame(animFrameId);
        animFrameId = requestAnimationFrame(gameLoop);
      }

      // Action overlay button or action button triggers
      overlayActionBtn.addEventListener("click", triggerStart);

      // Mouse/Touch controls mapping
      btnLeft.addEventListener("pointerdown", (e) => { e.preventDefault(); steerLeft(); });
      btnRight.addEventListener("pointerdown", (e) => { e.preventDefault(); steerRight(); });
      
      btnPause.addEventListener("click", togglePause);
      btnSound.addEventListener("click", toggleMute);
      btnReset.addEventListener("click", handleReset);

      btnBoost.addEventListener("pointerdown", activateBoost);
      btnBoost.addEventListener("pointerup", deactivateBoost);
      btnBoost.addEventListener("pointerleave", deactivateBoost);
      btnBoost.addEventListener("pointercancel", deactivateBoost);

      // Keyboard Controls
      const handleKeyDown = (e) => {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          steerLeft();
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          steerRight();
        } else if (e.key === " " || e.key === "Spacebar") {
          activateBoost();
        } else if (e.key === "p" || e.key === "P") {
          togglePause();
        } else if (e.key === "m" || e.key === "M") {
          toggleMute();
        } else if (e.key === "r" || e.key === "R") {
          handleReset();
        }
      };

      const handleKeyUp = (e) => {
        if (e.key === " " || e.key === "Spacebar") {
          deactivateBoost();
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      window.addEventListener("keyup", handleKeyUp);

      // Main logic reset
      function resetGame() {
        score = 0;
        currentSpeedLevel = tweaks.get("initialSpeed") || 5;
        currentLevel = 1;
        lives = 3;
        playerLane = 0;
        enemies = [];
        roadSpawnProgress = 0;
        scrollingOffset = 0;
        isGameOver = false;
        isPaused = false;
        isBoostActive = false;
        isCrashing = false;
        crashTransitionProgress = 0;
        
        iconPause.classList.remove("active");
        ledIndicator.classList.add("on");

        updateUI();
        draw();
      }

      // Sync variables with HUD elements
      function updateUI() {
        scoreVal.textContent = String(score).padStart(4, "0");
        hiScoreVal.textContent = String(highScore).padStart(4, "0");
        speedVal.textContent = String(currentSpeedLevel).padStart(2, "0");
        levelVal.textContent = String(currentLevel).padStart(2, "0");
        livesVal.textContent = "♥".repeat(lives);
      }

      // Dynamic clock interval based on speed level and boost state
      function getTickInterval() {
        const baseSpeedHz = currentSpeedLevel; // 1 to 20 updates per second
        const hz = isBoostActive ? baseSpeedHz * 2.2 : baseSpeedHz;
        return 1000 / hz;
      }

      // Game engine loop
      function gameLoop(now) {
        if (!isGameStarted) return;

        let delta = now - lastTime;
        if (delta > 200) delta = 200; // Cap to avoid massive skips
        lastTime = now;

        if (!isPaused && !isGameOver) {
          accumulatedTime += delta;
          const interval = getTickInterval();

          while (accumulatedTime >= interval) {
            updateTick();
            accumulatedTime -= interval;
          }
        }

        draw();
        animFrameId = requestAnimationFrame(gameLoop);
      }

      // Move game entities forward by one logical step
      function updateTick() {
        if (isCrashing) {
          crashTransitionProgress++;
          if (crashTransitionProgress > BOARD_ROWS * 2) {
            // End of crash animation, trigger game over
            isCrashing = false;
            isGameOver = true;
            triggerGameOver();
          }
          return;
        }

        // Scroll the walls
        scrollingOffset = (scrollingOffset + 1) % 4;

        // Move active enemies
        for (let i = enemies.length - 1; i >= 0; i--) {
          const enemy = enemies[i];
          enemy.row += 1; // Move down 1 cell

          // Score point if successfully passed player car (which sits at row 16)
          if (!enemy.passed && enemy.row > 16) {
            enemy.passed = true;
            score += isBoostActive ? 15 : 10; // Extra points for boost risk!
            retroAudio.playPass();
            
            // Speed progression
            if (score % 80 === 0) {
              const maxLimit = tweaks.get("maxSpeed") || 20;
              if (currentSpeedLevel < maxLimit) {
                currentSpeedLevel++;
                retroAudio.playLevelUp();
              }
              // Level up
              if (currentSpeedLevel % 3 === 0 && currentLevel < 10) {
                currentLevel++;
              }
            }
            updateUI();
          }

          // Delete enemies that moved off-screen
          if (enemy.row >= BOARD_ROWS) {
            enemies.splice(i, 1);
          }
        }

        // Handle lane shifting for advanced AI cars in Level 3+
        if (currentLevel >= 3) {
          enemies.forEach((enemy) => {
            // Give 12% chance of lane-shifting on each step if they have space
            if (Math.random() < 0.12 && enemy.row >= 0 && enemy.row <= 12) {
              const nextLane = 1 - enemy.lane; // Toggle between 0 and 1
              // Ensure no adjacent collision
              const overlap = enemies.some(
                (other) => other !== enemy && other.lane === nextLane && Math.abs(other.row - enemy.row) < 5
              );
              if (!overlap) {
                enemy.lane = nextLane;
              }
            }
          });
        }

        // Handle new enemy car spawner
        roadSpawnProgress++;
        
        // Spawn distance becomes shorter at higher speeds to escalate pressure
        const spawnDistance = Math.max(7, 12 - Math.floor(currentLevel / 2));
        
        if (roadSpawnProgress >= spawnDistance) {
          // Select lane keeping layout open (0 or 1)
          let lane = Math.floor(Math.random() * 2);
          
          // Make sure we don't block both lanes immediately
          if (enemies.length > 0) {
            const lastEnemy = enemies[enemies.length - 1];
            // If spawning too close, pick the other lane
            if (lastEnemy.row < 4 && lastEnemy.lane === lane) {
              lane = 1 - lane;
            }
          }

          enemies.push({
            lane: lane,
            row: -4, // Spawn above the visible field
            passed: false
          });
          roadSpawnProgress = 0;
        }

        // Crash collision trigger check
        if (checkCollisions()) {
          lives--;
          enemies = []; // Clear active vehicles to prevent instant re-crash
          retroAudio.playCrash();
          if (sdk.device.haptics.isSupported()) {
            sdk.device.haptics.vibrate([100, 50, 100]).catch(() => {});
          }
          updateUI();

          if (lives <= 0) {
            isCrashing = true;
            crashTransitionProgress = 0;
          } else {
            // Delay next spawn to let player recover
            roadSpawnProgress = -3;
          }
        }
      }

      // Leaderboard submission and score persistence at GameOver
      async function triggerGameOver() {
        ledIndicator.classList.remove("on");
        
        // Save best high score
        if (score > highScore) {
          highScore = score;
          try {
            await sdk.gameState.save({ highScore });
          } catch {
            console.warn("Failed to save high score state");
          }
        }

        updateUI();

        // Submit to Playabl leaderboard
        try {
          await sdk.leaderboard.submit(score);
        } catch {
          console.warn("Leaderboard submit error");
        }

        // Show Game Over LCD panel
        overlayTitle.textContent = "Fim de Jogo";
        overlayText.innerHTML = `
          Pontuação: <strong style="font-size: 1.1rem; color: var(--pixel-on);">${score}</strong><br>
          Recorde Atual: ${highScore}<br><br>
          Gostaria de correr novamente?
        `;
        overlayActionBtn.textContent = "Correr de Novo";
        overlayScreen.hidden = false;
      }

      // Drawing function
      function draw() {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const cellW = w / BOARD_COLS;
        const cellH = h / BOARD_ROWS;
        const gap = cellW * 0.12;

        // Setup Virtual LCD Matrix (20 rows x 11 columns)
        const grid = Array.from({ length: BOARD_ROWS }, () => Array(BOARD_COLS).fill(0));

        if (isCrashing) {
          // Classic fill up crash animation
          const fillCount = crashTransitionProgress;
          for (let y = BOARD_ROWS - 1; y >= 0; y--) {
            for (let x = 0; x < BOARD_COLS; x++) {
              if (fillCount < BOARD_ROWS) {
                // Phase 1: filling up from bottom
                if (BOARD_ROWS - 1 - y < fillCount) {
                  grid[y][x] = 1;
                }
              } else {
                // Phase 2: emptying out from bottom
                if (BOARD_ROWS - 1 - y >= fillCount - BOARD_ROWS) {
                  grid[y][x] = 1;
                }
              }
            }
          }
        } else {
          // Normal game frame rendering grid mapping

          // 1. Draw scrolling borders in cols 0 and 10
          for (let y = 0; y < BOARD_ROWS; y++) {
            const state = (y + scrollingOffset) % 4;
            if (state < 2) {
              grid[y][0] = 1;
              grid[y][BOARD_COLS - 1] = 1;
            }
          }

          // 2. Map player car
          if (isGameStarted && !isGameOver) {
            const playerCol = getLaneColumn(playerLane);
            const pCells = getCarCells(playerCol, 16);
            pCells.forEach((c) => {
              if (c.x >= 0 && c.x < BOARD_COLS && c.y >= 0 && c.y < BOARD_ROWS) {
                grid[c.y][c.x] = 1;
              }
            });
          }

          // 3. Map enemy cars
          enemies.forEach((enemy) => {
            const enemyCol = getLaneColumn(enemy.lane);
            const eCells = getCarCells(enemyCol, Math.floor(enemy.row));
            eCells.forEach((c) => {
              if (c.x >= 0 && c.x < BOARD_COLS && c.y >= 0 && c.y < BOARD_ROWS) {
                grid[c.y][c.x] = 1;
              }
            });
          });
        }

        // Get LCD Theme Colors dynamically from styles/DOM computed variables
        const computedStyle = getComputedStyle(document.documentElement);
        const pixelOnColor = computedStyle.getPropertyValue("--pixel-on").trim() || "#181a18";
        const pixelOffColor = computedStyle.getPropertyValue("--pixel-off").trim() || "rgba(0,0,0,0.06)";

        // Draw the virtual matrix onto the real Canvas
        for (let y = 0; y < BOARD_ROWS; y++) {
          for (let x = 0; x < BOARD_COLS; x++) {
            const isOn = grid[y][x] === 1;

            const cx = x * cellW + gap;
            const cy = y * cellH + gap;
            const cw = cellW - gap * 2;
            const ch = cellH - gap * 2;

            // Retro segment shadows/borders look
            if (isOn) {
              // Draw solid active pixel block
              ctx.fillStyle = pixelOnColor;
              drawRoundedRect(ctx, cx, cy, cw, ch, cw * 0.15);
              ctx.fill();

              // Highlight inset block to mimic a physical LCD segment bevel
              ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
              drawRoundedRect(ctx, cx + cw * 0.15, cy + ch * 0.15, cw * 0.7, ch * 0.7, cw * 0.1);
              ctx.fill();
            } else {
              // Draw reflective pixel-off ghosting background block
              ctx.strokeStyle = pixelOffColor;
              ctx.lineWidth = 1;
              drawRoundedRect(ctx, cx, cy, cw, ch, cw * 0.15);
              ctx.stroke();

              // Light inner ghosting fill
              ctx.fillStyle = "rgba(0,0,0,0.02)";
              drawRoundedRect(ctx, cx, cy, cw, ch, cw * 0.15);
              ctx.fill();
            }
          }
        }
      }

      // Clean rounded rect helper
      function drawRoundedRect(context, x, y, width, height, radius) {
        context.beginPath();
        context.moveTo(x + radius, y);
        context.lineTo(x + width - radius, y);
        context.quadraticCurveTo(x + width, y, x + width, y + radius);
        context.lineTo(x + width, y + height - radius);
        context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        context.lineTo(x + radius, y + height);
        context.quadraticCurveTo(x, y + height, x, y + height - radius);
        context.lineTo(x, y + radius);
        context.quadraticCurveTo(x, y, x + radius, y);
        context.closePath();
      }

      // Cleanup logic on teardown
      cleanup = () => {
        if (animFrameId) cancelAnimationFrame(animFrameId);
        unsubscribeTweaks();
        resizeObserver.disconnect();
        window.removeEventListener("keydown", handleKeyDown);
        window.removeEventListener("keyup", handleKeyUp);
        mount.replaceChildren();
      };
    },
    destroy() {
      cleanup();
      cleanup = () => {};
    },
    sdk,
    ready,
    tweaks,
    assets,
  };
}