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
