/**
 * Jade-Tablet Bobbin
 * Complete 2D HTML5 Canvas Imperial Terrace Garden Puzzle Game
 * Phases 01-20: Garden Environment, Menu/HUD, Jade Bobbins, Thread Physics,
 * Seam Patterns, Spool Management, Stone Counterweights, 3-Second Trailing Shadow,
 * Procedural Web Audio & Full Verification.
 */
(function (global) {
  "use strict";

  const CONFIG = Object.freeze({
    GAME_TITLE: "JADE-TABLET BOBBIN",
    SUBTITLE: "Imperial Terrace Garden Thread-Winding Puzzle",
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    MAX_DT: 0.05,
    SHADOW_DELAY: 3.0,
    MAX_LEVELS: 2
  });

  const GAME_STATUS = Object.freeze({
    MENU: "menu",
    LEVEL_SELECT: "levelSelect",
    INSTRUCTIONS: "instructions",
    PLAYING: "playing",
    PAUSED: "paused",
    WON: "won",
    LOST: "lost"
  });

  const PALETTE = Object.freeze({
    forestDark: "#061812",
    emeraldDeep: "#0d2e22",
    jade: "#2fa374",
    jadeBright: "#52d19c",
    gold: "#e0b84c",
    goldGlow: "#ffd970",
    stone: "#6e7370",
    stoneDark: "#454a47",
    cream: "#f4ebd0",
    creamMuted: "#a8bca9",
    pond: "#12423d",
    shadowViolet: "#2d143d",
    shadowGlow: "#a855f7",
    danger: "#ef4444",
    panelBg: "rgba(7, 22, 16, 0.9)"
  });

  const gameState = {
    currentLevel: 1,
    gameStatus: GAME_STATUS.MENU,
    isPaused: false,
    muted: false,
    score: 0,
    elapsedTime: 0,
    levelTime: 0,
    frameCount: 0,
    hoveredId: null,
    statusMessage: "Select a jade bobbin node to begin winding.",
    failureReason: "",

    // Weaver cursor (for keyboard movement & 3s trailing shadow path)
    player: { x: 410, y: 360, radius: 14, speed: 220 },

    // Bobbin & Seam State
    nodes: [],
    selectedNodeId: null,
    targetSeams: [],
    woundThreads: [],
    completedSeams: 0,
    requiredSeams: 2,
    spoolRemaining: 100,
    spoolMax: 100,
    errorFlash: 0,

    // Level 2 Hazards
    shadowActive: false,
    shadow: { x: 410, y: 360, radius: 15, ready: false },
    pathHistory: [],
    counterweights: [],
    debrisParticles: [],
    fireflies: [],
    threadParticles: [],

    tutorialMessages: [],
    tutorialIndex: 0,
    tutorialTimer: 0,

    uiButtons: {
      startGame: { id: "btn-start", x: 490, y: 330, width: 300, height: 52, label: "START GAME" },
      levelSelect: { id: "btn-levels", x: 490, y: 396, width: 300, height: 48, label: "LEVEL SELECTION" },
      instructions: { id: "btn-inst", x: 490, y: 458, width: 300, height: 48, label: "INSTRUCTIONS" },
      backMenu: { id: "btn-back", x: 515, y: 585, width: 250, height: 48, label: "MAIN MENU" },
      lvl1Btn: { id: "btn-lvl1", x: 350, y: 280, width: 260, height: 145, label: "LEVEL 1" },
      lvl2Btn: { id: "btn-lvl2", x: 670, y: 280, width: 260, height: 145, label: "LEVEL 2" },
      mute: { id: "btn-mute", x: 964, y: 16, width: 82, height: 34, label: "SOUND" },
      pause: { id: "btn-pause", x: 1054, y: 16, width: 92, height: 34, label: "PAUSE" },
      restart: { id: "btn-restart", x: 1156, y: 16, width: 96, height: 34, label: "RESTART" },
      braceStones: { id: "btn-brace", x: 1030, y: 575, width: 205, height: 40, label: "[F] BRACE STONES" },
      resume: { id: "btn-resume", x: 515, y: 330, width: 250, height: 48, label: "RESUME" },
      nextLevel: { id: "btn-next", x: 515, y: 330, width: 250, height: 48, label: "NEXT GARDEN" },
      pauseRestart: { id: "btn-p-restart", x: 515, y: 392, width: 250, height: 48, label: "RESTART" },
      pauseMenu: { id: "btn-p-menu", x: 515, y: 454, width: 250, height: 48, label: "MAIN MENU" }
    }
  };

  const AudioFX = (function () {
    let ctx = null;
    function tone(f1, f2, dur, type, vol) {
      if (gameState.muted) return;
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") ctx.resume().catch(function () {});
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(f1, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol || 0.14, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
    return {
      tap: function () { tone(540, 720, 0.07, "sine", 0.11); },
      wind: function () { tone(440, 660, 0.15, "triangle", 0.15); },
      error: function () { tone(210, 130, 0.18, "sawtooth", 0.14); },
      crack: function () { tone(140, 80, 0.15, "square", 0.1); },
      shadowWarn: function () { tone(280, 210, 0.2, "sine", 0.1); },
      win: function () { tone(523, 784, 0.28, "triangle", 0.18); },
      lose: function () { tone(175, 65, 0.35, "sawtooth", 0.18); }
    };
  })();

  function initFireflies() {
    const list = [];
    for (let i = 0; i < 32; i++) {
      list.push({
        x: 60 + Math.random() * (CONFIG.LOGICAL_WIDTH - 120),
        y: 80 + Math.random() * (CONFIG.LOGICAL_HEIGHT - 160),
        vx: (Math.random() - 0.5) * 14,
        vy: -8 + Math.random() * 16,
        r: 1.4 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2
      });
    }
    gameState.fireflies = list;
  }

  function pointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.width && py >= rect.y && py <= rect.y + rect.height;
  }

  function pointInCircle(px, py, cx, cy, r) {
    const dx = px - cx;
    const dy = py - cy;
    return dx * dx + dy * dy <= r * r;
  }

  function seamMatches(a, b, seam) {
    return (seam.from === a && seam.to === b) || (seam.from === b && seam.to === a);
  }

  function startLevel(levelNum) {
    gameState.currentLevel = levelNum;
    gameState.isPaused = false;
    gameState.levelTime = 0;
    gameState.selectedNodeId = null;
    gameState.woundThreads = [];
    gameState.completedSeams = 0;
    gameState.errorFlash = 0;
    gameState.failureReason = "";
    gameState.debrisParticles = [];
    gameState.threadParticles = [];
    gameState.pathHistory = [];
    gameState.tutorialIndex = 0;
    gameState.tutorialTimer = 0;

    if (levelNum === 1) {
      gameState.spoolMax = 100;
      gameState.spoolRemaining = 100;
      gameState.nodes = [
        { id: "N1", label: "1", x: 390, y: 360, radius: 28 },
        { id: "N2", label: "2", x: 640, y: 245, radius: 28 },
        { id: "N3", label: "3", x: 890, y: 360, radius: 28 }
      ];
      gameState.targetSeams = [
        { from: "N1", to: "N2", cost: 30, done: false },
        { from: "N2", to: "N3", cost: 30, done: false }
      ];
      gameState.requiredSeams = 2;
      gameState.shadowActive = false;
      gameState.counterweights = [];
      gameState.player.x = 390;
      gameState.player.y = 430;
      gameState.tutorialMessages = [
        "Click Jade Bobbin [1] then [2] (or press 1 then 2) to wind golden thread.",
        "Complete the seam pattern shown in gold before your spool empties!",
        "Move the weaver with WASD/Arrows and press Space near any bobbin to wind."
      ];
    } else {
      gameState.spoolMax = 150;
      gameState.spoolRemaining = 150;
      gameState.nodes = [
        { id: "N1", label: "1", x: 360, y: 270, radius: 26 },
        { id: "N2", label: "2", x: 640, y: 185, radius: 26 },
        { id: "N3", label: "3", x: 920, y: 270, radius: 26 },
        { id: "N4", label: "4", x: 810, y: 485, radius: 26 },
        { id: "N5", label: "5", x: 470, y: 485, radius: 26 }
      ];
      gameState.targetSeams = [
        { from: "N1", to: "N2", cost: 24, done: false },
        { from: "N2", to: "N3", cost: 24, done: false },
        { from: "N3", to: "N4", cost: 24, done: false },
        { from: "N4", to: "N5", cost: 24, done: false },
        { from: "N5", to: "N1", cost: 24, done: false }
      ];
      gameState.requiredSeams = 5;
      gameState.shadowActive = true;
      gameState.player.x = 260;
      gameState.player.y = 360;
      gameState.shadow = { x: 260, y: 360, radius: 15, ready: false };
      gameState.pathHistory = [{ x: 260, y: 360, t: 0 }];
      gameState.counterweights = [
        { id: "SW1", label: "West Stone", x: 150, y: 245, width: 64, height: 84, crack: 0, rate: 7.5 },
        { id: "SW2", label: "East Stone", x: 1066, y: 245, width: 64, height: 84, crack: 0, rate: 8.5 }
      ];
      gameState.tutorialMessages = [
        "Level 2: Avoid the 3-second trailing shadow & brace cracking stones [F]!"
      ];
    }

    gameState.statusMessage = gameState.tutorialMessages[0];
    gameState.gameStatus = GAME_STATUS.PLAYING;
  }

  function createRuntime(canvas, stageContainer) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire 2D rendering context.");
    initFireflies();

    const mouse = { x: CONFIG.LOGICAL_WIDTH / 2, y: CONFIG.LOGICAL_HEIGHT / 2, justPressed: false };
    const keysDown = new Set();
    const keysJustPressed = new Set();

    function toLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return { x: mouse.x, y: mouse.y };
      return {
        x: (clientX - rect.left) * (CONFIG.LOGICAL_WIDTH / rect.width),
        y: (clientY - rect.top) * (CONFIG.LOGICAL_HEIGHT / rect.height)
      };
    }

    canvas.addEventListener("mousemove", function (e) {
      const p = toLogical(e.clientX, e.clientY);
      mouse.x = p.x;
      mouse.y = p.y;
    });

    canvas.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      const p = toLogical(e.clientX, e.clientY);
      mouse.x = p.x;
      mouse.y = p.y;
      mouse.justPressed = true;
    });

    global.addEventListener("keydown", function (e) {
      if (
        e.code === "Space" ||
        e.code === "Enter" ||
        e.code === "ArrowUp" ||
        e.code === "ArrowDown" ||
        e.code === "ArrowLeft" ||
        e.code === "ArrowRight"
      ) {
        e.preventDefault();
      }
      if (!keysDown.has(e.code)) keysJustPressed.add(e.code);
      keysDown.add(e.code);
    });

    global.addEventListener("keyup", function (e) {
      keysDown.delete(e.code);
    });

    global.addEventListener("blur", function () {
      keysDown.clear();
      keysJustPressed.clear();
    });

    function handleResize() {
      const padding = 24;
      const availW = Math.max(320, global.innerWidth - padding);
      const availH = Math.max(180, global.innerHeight - padding);
      const scale = Math.min(availW / CONFIG.LOGICAL_WIDTH, availH / CONFIG.LOGICAL_HEIGHT);
      const displayW = Math.floor(CONFIG.LOGICAL_WIDTH * scale);
      const displayH = Math.floor(CONFIG.LOGICAL_HEIGHT * scale);

      stageContainer.style.width = displayW + "px";
      stageContainer.style.height = displayH + "px";
      canvas.style.width = displayW + "px";
      canvas.style.height = displayH + "px";

      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(CONFIG.LOGICAL_WIDTH * dpr);
      canvas.height = Math.floor(CONFIG.LOGICAL_HEIGHT * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function checkButtons(list) {
      for (let i = 0; i < list.length; i++) {
        if (pointInRect(mouse.x, mouse.y, list[i])) {
          gameState.hoveredId = list[i].id;
          if (mouse.justPressed) return list[i];
        }
      }
      return null;
    }

    function selectOrWindNode(nodeId) {
      if (!gameState.selectedNodeId) {
        gameState.selectedNodeId = nodeId;
        AudioFX.tap();
        gameState.statusMessage = "Selected Bobbin " + nodeId + ". Choose target node to wind.";
        return;
      }
      if (gameState.selectedNodeId === nodeId) {
        gameState.selectedNodeId = null;
        return;
      }

      const fromId = gameState.selectedNodeId;
      const toId = nodeId;
      gameState.selectedNodeId = null;

      // Find matching target seam
      const seam = gameState.targetSeams.find(function (s) {
        return !s.done && seamMatches(fromId, toId, s);
      });

      if (seam) {
        const cost = seam.cost;
        gameState.spoolRemaining = Math.max(0, gameState.spoolRemaining - cost);
        seam.done = true;
        gameState.completedSeams += 1;
        const nA = gameState.nodes.find(function (n) { return n.id === fromId; });
        const nB = gameState.nodes.find(function (n) { return n.id === toId; });
        gameState.woundThreads.push({ x1: nA.x, y1: nA.y, x2: nB.x, y2: nB.y, valid: true });
        AudioFX.wind();

        for (let k = 0; k < 10; k++) {
          const t = k / 9;
          gameState.threadParticles.push({
            x: nA.x + (nB.x - nA.x) * t,
            y: nA.y + (nB.y - nA.y) * t,
            vy: -25 - Math.random() * 25,
            life: 0.7
          });
        }

        gameState.statusMessage =
          "Seam " + fromId + "-" + toId + " wound! (" + gameState.completedSeams + "/" + gameState.requiredSeams + ")";

        if (gameState.completedSeams >= gameState.requiredSeams) {
          gameState.score += Math.round(gameState.spoolRemaining * 10 + gameState.completedSeams * 250);
          gameState.gameStatus = GAME_STATUS.WON;
          AudioFX.win();
          return;
        }
      } else {
        // Invalid winding wastes small spool tension & flashes error
        gameState.spoolRemaining = Math.max(0, gameState.spoolRemaining - 12);
        gameState.errorFlash = 0.8;
        AudioFX.error();
        gameState.statusMessage = "Invalid seam " + fromId + "-" + toId + "! Wasted 12 thread.";
      }

      if (gameState.spoolRemaining <= 0 && gameState.completedSeams < gameState.requiredSeams) {
        gameState.failureReason = "Thread spool exhausted before completing the seam pattern!";
        gameState.gameStatus = GAME_STATUS.LOST;
        AudioFX.lose();
      }
    }

    function braceCounterweights() {
      if (gameState.counterweights.length === 0) return;
      gameState.counterweights.forEach(function (cw) {
        cw.crack = Math.max(0, cw.crack - 45);
      });
      AudioFX.tap();
      gameState.statusMessage = "Stone counterweights braced! Crack pressure relieved.";
    }

    function updatePlayerAndShadow(dt) {
      let mx = 0;
      let my = 0;
      if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) mx -= 1;
      if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) mx += 1;
      if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) my -= 1;
      if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) my += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        gameState.player.x = Math.max(80, Math.min(CONFIG.LOGICAL_WIDTH - 80, gameState.player.x + (mx / len) * gameState.player.speed * dt));
        gameState.player.y = Math.max(95, Math.min(CONFIG.LOGICAL_HEIGHT - 85, gameState.player.y + (my / len) * gameState.player.speed * dt));
      }

      // Space / Enter winds nearest bobbin node
      if (keysJustPressed.has("Space") || keysJustPressed.has("Enter")) {
        let nearest = null;
        let bestDist = 75;
        for (let i = 0; i < gameState.nodes.length; i++) {
          const n = gameState.nodes[i];
          const d = Math.hypot(gameState.player.x - n.x, gameState.player.y - n.y);
          if (d < bestDist) {
            bestDist = d;
            nearest = n;
          }
        }
        if (nearest) selectOrWindNode(nearest.id);
      }

      // Trailing 3-second shadow path-following (Level 2)
      if (gameState.shadowActive && gameState.gameStatus === GAME_STATUS.PLAYING) {
        gameState.pathHistory.push({ x: gameState.player.x, y: gameState.player.y, t: gameState.levelTime });

        const targetTime = gameState.levelTime - CONFIG.SHADOW_DELAY;
        if (targetTime >= 0) {
          if (!gameState.shadow.ready) {
            gameState.shadow.ready = true;
            AudioFX.shadowWarn();
          }
          // Find recorded path point at targetTime
          while (gameState.pathHistory.length > 2 && gameState.pathHistory[1].t <= targetTime) {
            gameState.pathHistory.shift();
          }
          const pt = gameState.pathHistory[0];
          gameState.shadow.x = pt.x;
          gameState.shadow.y = pt.y;

          const dist = Math.hypot(gameState.player.x - gameState.shadow.x, gameState.player.y - gameState.shadow.y);
          if (dist < gameState.player.radius + gameState.shadow.radius) {
            gameState.failureReason = "The 3-second trailing shadow caught your weaver!";
            gameState.gameStatus = GAME_STATUS.LOST;
            AudioFX.lose();
          }
        }
      }
    }

    function updateCounterweights(dt) {
      for (let i = 0; i < gameState.counterweights.length; i++) {
        const cw = gameState.counterweights[i];
        cw.crack = Math.min(100, cw.crack + cw.rate * dt);

        if (cw.crack >= 60 && gameState.debrisParticles.length < 40 && Math.random() < dt * 6) {
          gameState.debrisParticles.push({
            x: cw.x + Math.random() * cw.width,
            y: cw.y + cw.height,
            vy: 60 + Math.random() * 50,
            life: 0.9
          });
        }

        // Player touching a counterweight braces it slightly
        if (pointInRect(gameState.player.x, gameState.player.y, cw)) {
          cw.crack = Math.max(0, cw.crack - 28 * dt);
        }

        if (cw.crack >= 100) {
          gameState.failureReason = cw.label + " counterweight cracked and overwhelmed the garden!";
          gameState.gameStatus = GAME_STATUS.LOST;
          AudioFX.lose();
          return;
        }
      }
    }

    function update(dt) {
      gameState.elapsedTime += dt;
      gameState.frameCount += 1;
      gameState.hoveredId = null;

      if (!gameState.isPaused) {
        for (let i = 0; i < gameState.fireflies.length; i++) {
          const f = gameState.fireflies[i];
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.x < 40) f.x = CONFIG.LOGICAL_WIDTH - 40;
          if (f.x > CONFIG.LOGICAL_WIDTH - 40) f.x = 40;
          if (f.y < 70) f.y = CONFIG.LOGICAL_HEIGHT - 80;
          if (f.y > CONFIG.LOGICAL_HEIGHT - 80) f.y = 70;
        }
      }

      const btns = gameState.uiButtons;
      switch (gameState.gameStatus) {
        case GAME_STATUS.MENU: {
          const hit = checkButtons([btns.startGame, btns.levelSelect, btns.instructions]);
          if (hit === btns.startGame || keysJustPressed.has("Enter") || keysJustPressed.has("Space")) startLevel(1);
          else if (hit === btns.levelSelect) gameState.gameStatus = GAME_STATUS.LEVEL_SELECT;
          else if (hit === btns.instructions) gameState.gameStatus = GAME_STATUS.INSTRUCTIONS;
          break;
        }
        case GAME_STATUS.LEVEL_SELECT: {
          const hit = checkButtons([btns.lvl1Btn, btns.lvl2Btn, btns.backMenu]);
          if (hit === btns.lvl1Btn) startLevel(1);
          else if (hit === btns.lvl2Btn) startLevel(2);
          else if (hit === btns.backMenu || keysJustPressed.has("Escape")) gameState.gameStatus = GAME_STATUS.MENU;
          break;
        }
        case GAME_STATUS.INSTRUCTIONS: {
          const hit = checkButtons([btns.backMenu]);
          if (hit === btns.backMenu || keysJustPressed.has("Escape") || keysJustPressed.has("Enter")) gameState.gameStatus = GAME_STATUS.MENU;
          break;
        }
        case GAME_STATUS.PLAYING: {
          gameState.levelTime += dt;
          if (gameState.errorFlash > 0) gameState.errorFlash = Math.max(0, gameState.errorFlash - dt * 2);

          const playingBtns = [btns.mute, btns.pause, btns.restart];
          if (gameState.currentLevel === 2) playingBtns.push(btns.braceStones);
          const hit = checkButtons(playingBtns);

          if (hit === btns.mute || keysJustPressed.has("KeyM")) {
            gameState.muted = !gameState.muted;
          } else if (hit === btns.pause || keysJustPressed.has("KeyP") || keysJustPressed.has("Escape")) {
            gameState.isPaused = true;
            gameState.gameStatus = GAME_STATUS.PAUSED;
          } else if (hit === btns.restart || keysJustPressed.has("KeyR")) {
            startLevel(gameState.currentLevel);
          } else {
            if ((hit === btns.braceStones || keysJustPressed.has("KeyF")) && gameState.currentLevel === 2) {
              braceCounterweights();
            }

            // Direct number keys 1..5 to select/wind bobbin nodes
            for (let ni = 0; ni < gameState.nodes.length; ni++) {
              if (keysJustPressed.has("Digit" + (ni + 1))) {
                selectOrWindNode(gameState.nodes[ni].id);
              }
            }

            // Mouse hover/click on bobbin nodes
            for (let ni = 0; ni < gameState.nodes.length; ni++) {
              const n = gameState.nodes[ni];
              if (pointInCircle(mouse.x, mouse.y, n.x, n.y, n.radius + 6)) {
                gameState.hoveredId = n.id;
                if (mouse.justPressed) {
                  selectOrWindNode(n.id);
                }
              }
            }

            if (gameState.gameStatus === GAME_STATUS.PLAYING) {
              updatePlayerAndShadow(dt);
            }
            if (gameState.gameStatus === GAME_STATUS.PLAYING) {
              updateCounterweights(dt);
            }

            for (let i = gameState.threadParticles.length - 1; i >= 0; i--) {
              const p = gameState.threadParticles[i];
              p.y += p.vy * dt;
              p.life -= dt;
              if (p.life <= 0) gameState.threadParticles.splice(i, 1);
            }
            for (let i = gameState.debrisParticles.length - 1; i >= 0; i--) {
              const d = gameState.debrisParticles[i];
              d.y += d.vy * dt;
              d.life -= dt;
              if (d.life <= 0) gameState.debrisParticles.splice(i, 1);
            }
            if (gameState.tutorialMessages.length > 1) {
              gameState.tutorialTimer += dt;
              if (gameState.tutorialTimer >= 5.5) {
                gameState.tutorialTimer = 0;
                gameState.tutorialIndex = (gameState.tutorialIndex + 1) % gameState.tutorialMessages.length;
                gameState.statusMessage = gameState.tutorialMessages[gameState.tutorialIndex];
              }
            }
          }
          break;
        }
        case GAME_STATUS.PAUSED: {
          const hit = checkButtons([btns.resume, btns.pauseRestart, btns.pauseMenu]);
          if (hit === btns.resume || keysJustPressed.has("KeyP") || keysJustPressed.has("Escape")) {
            gameState.isPaused = false;
            gameState.gameStatus = GAME_STATUS.PLAYING;
          } else if (hit === btns.pauseRestart || keysJustPressed.has("KeyR")) {
            startLevel(gameState.currentLevel);
          } else if (hit === btns.pauseMenu) {
            gameState.isPaused = false;
            gameState.gameStatus = GAME_STATUS.MENU;
          }
          break;
        }
        case GAME_STATUS.WON: {
          const list = gameState.currentLevel < 2
            ? [btns.nextLevel, btns.pauseRestart, btns.pauseMenu]
            : [btns.pauseRestart, btns.pauseMenu];
          const hit = checkButtons(list);
          if (gameState.currentLevel < 2 && (hit === btns.nextLevel || keysJustPressed.has("Enter"))) startLevel(2);
          else if (hit === btns.pauseRestart || keysJustPressed.has("KeyR")) startLevel(gameState.currentLevel);
          else if (hit === btns.pauseMenu || keysJustPressed.has("Escape")) gameState.gameStatus = GAME_STATUS.MENU;
          break;
        }
        case GAME_STATUS.LOST: {
          const hit = checkButtons([btns.pauseRestart, btns.pauseMenu]);
          if (hit === btns.pauseRestart || keysJustPressed.has("KeyR") || keysJustPressed.has("Enter")) startLevel(gameState.currentLevel);
          else if (hit === btns.pauseMenu || keysJustPressed.has("Escape")) gameState.gameStatus = GAME_STATUS.MENU;
          break;
        }
      }

      mouse.justPressed = false;
      keysJustPressed.clear();
    }

    function drawButton(btn, fillOverride) {
      const isHover = gameState.hoveredId === btn.id;
      ctx.fillStyle = fillOverride || (isHover ? "#1e5c45" : "#11382a");
      ctx.fillRect(btn.x, btn.y, btn.width, btn.height);
      ctx.strokeStyle = isHover ? PALETTE.goldGlow : PALETTE.gold;
      ctx.lineWidth = isHover ? 2.4 : 1.5;
      ctx.strokeRect(btn.x, btn.y, btn.width, btn.height);
      ctx.fillStyle = PALETTE.cream;
      ctx.font = "bold " + (btn.height > 40 ? 15 : 12) + "px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(btn.label, btn.x + btn.width / 2, btn.y + btn.height / 2);
    }

    function drawImperialGarden() {
      const w = CONFIG.LOGICAL_WIDTH;
      const h = CONFIG.LOGICAL_HEIGHT;
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 90, w * 0.5, h * 0.5, w * 0.78);
      bg.addColorStop(0, PALETTE.emeraldDeep);
      bg.addColorStop(1, PALETTE.forestDark);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Lotus ponds on terrace flanks
      [[160, 520], [w - 160, 520]].forEach(function (pt) {
        ctx.fillStyle = PALETTE.pond;
        ctx.beginPath();
        ctx.ellipse(pt[0], pt[1], 110, 55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(82, 209, 156, 0.3)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Lily pads
        ctx.fillStyle = "#22664a";
        ctx.beginPath();
        ctx.arc(pt[0] - 28, pt[1] - 8, 16, 0.2, Math.PI * 1.9);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pt[0] + 30, pt[1] + 10, 13, 0.4, Math.PI * 1.85);
        ctx.fill();
      });

      // Stone terrace border & pillars
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.fillStyle = PALETTE.stoneDark;
      ctx.fillRect(60, 80, 24, 540);
      ctx.fillRect(w - 84, 80, 24, 540);

      // Fireflies
      for (let i = 0; i < gameState.fireflies.length; i++) {
        const f = gameState.fireflies[i];
        const a = 0.35 + 0.45 * Math.sin(gameState.elapsedTime * 3 + f.phase);
        ctx.fillStyle = "rgba(255, 217, 112, " + a + ")";
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawBobbinsAndThreads() {
      // Target Seam Pattern guides
      gameState.targetSeams.forEach(function (s) {
        const nA = gameState.nodes.find(function (n) { return n.id === s.from; });
        const nB = gameState.nodes.find(function (n) { return n.id === s.to; });
        if (!nA || !nB) return;
        ctx.save();
        ctx.setLineDash(s.done ? [] : [8, 8]);
        ctx.strokeStyle = s.done ? PALETTE.goldGlow : "rgba(224, 184, 76, 0.28)";
        ctx.lineWidth = s.done ? 5 : 2;
        ctx.beginPath();
        ctx.moveTo(nA.x, nA.y);
        ctx.lineTo(nB.x, nB.y);
        ctx.stroke();
        ctx.restore();
      });

      // Wound tensioned golden threads
      gameState.woundThreads.forEach(function (t) {
        ctx.save();
        ctx.shadowColor = PALETTE.goldGlow;
        ctx.shadowBlur = 10;
        ctx.strokeStyle = PALETTE.goldGlow;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(t.x1, t.y1);
        ctx.lineTo(t.x2, t.y2);
        ctx.stroke();
        ctx.restore();
      });

      // Jade-tablet bobbin nodes
      gameState.nodes.forEach(function (n) {
        const isSelected = gameState.selectedNodeId === n.id;
        const isHover = gameState.hoveredId === n.id;
        ctx.fillStyle = isSelected ? PALETTE.jadeBright : PALETTE.jade;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isSelected || isHover ? PALETTE.goldGlow : PALETTE.gold;
        ctx.lineWidth = isSelected ? 4 : 2.5;
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 16px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(n.label, n.x, n.y);
      });

      // Thread particles
      gameState.threadParticles.forEach(function (p) {
        ctx.fillStyle = "rgba(255, 217, 112, " + Math.max(0, p.life) + ")";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function drawHazardsAndPlayer() {
      // Cracking Stone Counterweights (Level 2)
      gameState.counterweights.forEach(function (cw) {
        const danger = cw.crack >= 70;
        ctx.fillStyle = danger ? "#5c3a3a" : PALETTE.stone;
        ctx.fillRect(cw.x, cw.y, cw.width, cw.height);
        ctx.strokeStyle = danger ? PALETTE.danger : PALETTE.stoneDark;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cw.x, cw.y, cw.width, cw.height);

        // Progressive crack lines
        if (cw.crack > 15) {
          ctx.strokeStyle = danger ? PALETTE.danger : "#1b1d1c";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cw.x + 14, cw.y + 8);
          ctx.lineTo(cw.x + cw.width * 0.5, cw.y + cw.height * (cw.crack / 130));
          if (cw.crack > 50) ctx.lineTo(cw.x + cw.width - 12, cw.y + cw.height - 10);
          ctx.stroke();
        }

        ctx.fillStyle = danger ? PALETTE.danger : PALETTE.cream;
        ctx.font = "bold 11px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText("CRACK: " + Math.round(cw.crack) + "%", cw.x + cw.width / 2, cw.y - 10);
      });

      gameState.debrisParticles.forEach(function (d) {
        ctx.fillStyle = "rgba(150, 155, 152, " + Math.max(0, d.life) + ")";
        ctx.fillRect(d.x, d.y, 4, 4);
      });

      // Trailing Shadow (Level 2)
      if (gameState.shadowActive && gameState.shadow.ready) {
        const sh = gameState.shadow;
        ctx.save();
        ctx.shadowColor = PALETTE.shadowGlow;
        ctx.shadowBlur = 16;
        ctx.fillStyle = PALETTE.shadowViolet;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, sh.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = PALETTE.shadowGlow;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#e9d5ff";
        ctx.font = "bold 10px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText("SHADOW", sh.x, sh.y - sh.radius - 7);
        ctx.restore();
      }

      // Weaver cursor
      const p = gameState.player;
      ctx.fillStyle = PALETTE.goldGlow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    function drawHud() {
      const w = CONFIG.LOGICAL_WIDTH;
      ctx.fillStyle = PALETTE.panelBg;
      ctx.fillRect(20, 12, w - 40, 44);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(20, 12, w - 40, 44);

      ctx.fillStyle = PALETTE.goldGlow;
      ctx.font = "bold 15px Georgia, serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("LEVEL " + gameState.currentLevel, 34, 34);

      ctx.fillStyle = gameState.spoolRemaining <= 30 ? PALETTE.danger : PALETTE.jadeBright;
      ctx.fillText("SPOOL: " + gameState.spoolRemaining + "/" + gameState.spoolMax, 145, 34);

      ctx.fillStyle = PALETTE.gold;
      ctx.fillText("SEAMS: " + gameState.completedSeams + "/" + gameState.requiredSeams, 330, 34);

      const maxCrack = gameState.counterweights.reduce(function (m, c) { return Math.max(m, c.crack); }, 0);
      const hazardText = gameState.shadowActive
        ? (gameState.shadow.ready ? "SHADOW ACTIVE | STONE: " + Math.round(maxCrack) + "%" : "SHADOW IN " + Math.max(0, 3 - gameState.levelTime).toFixed(1) + "s")
        : "CALM GARDEN";
      ctx.fillStyle = maxCrack >= 70 || (gameState.shadowActive && gameState.shadow.ready) ? PALETTE.danger : PALETTE.creamMuted;
      ctx.fillText(hazardText, 495, 34);

      gameState.uiButtons.mute.label = gameState.muted ? "MUTED" : "SOUND";
      drawButton(gameState.uiButtons.mute, gameState.muted ? "#4a2e2e" : "#11382a");
      drawButton(gameState.uiButtons.pause);
      drawButton(gameState.uiButtons.restart, "#542626");
      if (gameState.currentLevel === 2) drawButton(gameState.uiButtons.braceStones, "#3d4a3a");

      // Bottom guidance bar
      ctx.fillStyle = PALETTE.panelBg;
      ctx.fillRect(20, CONFIG.LOGICAL_HEIGHT - 46, w - 40, 32);
      ctx.fillStyle = PALETTE.cream;
      ctx.font = "13px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(gameState.statusMessage, w / 2, CONFIG.LOGICAL_HEIGHT - 30);

      if (gameState.errorFlash > 0) {
        ctx.fillStyle = "rgba(239, 68, 68, " + gameState.errorFlash * 0.22 + ")";
        ctx.fillRect(0, 0, w, CONFIG.LOGICAL_HEIGHT);
      }
    }

    function drawMenu() {
      const cx = CONFIG.LOGICAL_WIDTH / 2;
      ctx.fillStyle = PALETTE.goldGlow;
      ctx.font = "bold 46px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(CONFIG.GAME_TITLE, cx, 180);

      ctx.fillStyle = PALETTE.jadeBright;
      ctx.font = "italic 19px Georgia, serif";
      ctx.fillText(CONFIG.SUBTITLE, cx, 230);

      drawButton(gameState.uiButtons.startGame, "#1b5e43");
      drawButton(gameState.uiButtons.levelSelect);
      drawButton(gameState.uiButtons.instructions);

      ctx.fillStyle = PALETTE.creamMuted;
      ctx.font = "13px Georgia, serif";
      ctx.fillText("Controls: Click Bobbins or [1-5] / [WASD + Space]  |  [F] Brace Stones  |  [P] Pause  |  [R] Restart", cx, 545);
    }

    function drawLevelSelect() {
      const cx = CONFIG.LOGICAL_WIDTH / 2;
      ctx.fillStyle = PALETTE.goldGlow;
      ctx.font = "bold 34px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("SELECT IMPERIAL TERRACE", cx, 195);

      drawButton(gameState.uiButtons.lvl1Btn, "#1b5e43");
      ctx.fillStyle = PALETTE.creamMuted;
      ctx.font = "13px Georgia, serif";
      ctx.fillText("Introductory Jade Garden", gameState.uiButtons.lvl1Btn.x + 130, gameState.uiButtons.lvl1Btn.y + 106);

      drawButton(gameState.uiButtons.lvl2Btn, "#3d2247");
      ctx.fillText("Shadow of the Imperial Garden", gameState.uiButtons.lvl2Btn.x + 130, gameState.uiButtons.lvl2Btn.y + 106);

      drawButton(gameState.uiButtons.backMenu);
    }

    function drawInstructions() {
      const cx = CONFIG.LOGICAL_WIDTH / 2;
      ctx.fillStyle = PALETTE.panelBg;
      ctx.fillRect(230, 105, 820, 445);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(230, 105, 820, 445);

      ctx.fillStyle = PALETTE.goldGlow;
      ctx.font = "bold 28px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("BOBBIN WEAVING MANUAL", cx, 155);

      ctx.fillStyle = PALETTE.cream;
      ctx.font = "16px Georgia, serif";
      [
        "• Click two Jade Bobbins (or press 1-5 / WASD + Space) to wind golden thread.",
        "• Reproduce the glowing seam pattern before your thread spool runs out.",
        "• Level 2 introduces a 3-second trailing shadow that retraces your exact path!",
        "• Brace cracking stone counterweights with [F] before they overwhelm the stage.",
        "• [P] Pause  |  [R] Instant Restart  |  [M] Mute Sound"
      ].forEach(function (l, i) { ctx.fillText(l, cx, 225 + i * 48); });

      drawButton(gameState.uiButtons.backMenu);
    }

    function drawModal(title, subtitle, btns, accent) {
      ctx.fillStyle = "rgba(4, 13, 10, 0.72)";
      ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      ctx.fillStyle = PALETTE.panelBg;
      ctx.fillRect(380, 200, 520, 330);
      ctx.strokeStyle = accent || PALETTE.gold;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(380, 200, 520, 330);

      ctx.fillStyle = accent || PALETTE.goldGlow;
      ctx.font = "bold 30px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(title, CONFIG.LOGICAL_WIDTH / 2, 255);

      ctx.fillStyle = PALETTE.cream;
      ctx.font = "15px Georgia, serif";
      ctx.fillText(subtitle, CONFIG.LOGICAL_WIDTH / 2, 295);
      btns.forEach(function (b) { drawButton(b); });
    }

    function render() {
      drawImperialGarden();
      if (gameState.gameStatus === GAME_STATUS.MENU) drawMenu();
      else if (gameState.gameStatus === GAME_STATUS.LEVEL_SELECT) drawLevelSelect();
      else if (gameState.gameStatus === GAME_STATUS.INSTRUCTIONS) drawInstructions();
      else {
        drawBobbinsAndThreads();
        drawHazardsAndPlayer();
        drawHud();
        if (gameState.gameStatus === GAME_STATUS.PAUSED) {
          drawModal("GARDEN PAUSED", "Spool: " + gameState.spoolRemaining + "/" + gameState.spoolMax, [gameState.uiButtons.resume, gameState.uiButtons.pauseRestart, gameState.uiButtons.pauseMenu], PALETTE.gold);
        } else if (gameState.gameStatus === GAME_STATUS.WON) {
          const list = gameState.currentLevel < 2
            ? [gameState.uiButtons.nextLevel, gameState.uiButtons.pauseRestart, gameState.uiButtons.pauseMenu]
            : [gameState.uiButtons.pauseRestart, gameState.uiButtons.pauseMenu];
          drawModal(
            gameState.currentLevel === 2 ? "IMPERIAL LOOM MASTERED!" : "SEAM PATTERN COMPLETE!",
            "Score: " + gameState.score + "  |  Spool Left: " + gameState.spoolRemaining,
            list,
            PALETTE.jadeBright
          );
        } else if (gameState.gameStatus === GAME_STATUS.LOST) {
          drawModal("WEAVING FAILED", gameState.failureReason, [gameState.uiButtons.pauseRestart, gameState.uiButtons.pauseMenu], PALETTE.danger);
        }
      }
    }

    let lastTimestamp = 0;
    function frameLoop(timestamp) {
      if (lastTimestamp === 0) lastTimestamp = timestamp;
      const rawDt = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);
      update(dt);
      render();
      global.requestAnimationFrame(frameLoop);
    }

    global.addEventListener("resize", handleResize);
    handleResize();
    global.requestAnimationFrame(frameLoop);

    return {
      CONFIG: CONFIG,
      GAME_STATUS: GAME_STATUS,
      gameState: gameState,
      startLevel: startLevel,
      selectOrWindNode: selectOrWindNode,
      braceCounterweights: braceCounterweights,
      update: update,
      render: render,
      _testClick: function (x, y) { mouse.x = x; mouse.y = y; mouse.justPressed = true; }
    };
  }

  function init() {
    const canvas = document.getElementById("game-canvas");
    const stageContainer = document.getElementById("stage-container");
    if (!canvas || !stageContainer) throw new Error("Required canvas or stage container element not found.");
    global.JadeTabletBobbin = createRuntime(canvas, stageContainer);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window);
