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
