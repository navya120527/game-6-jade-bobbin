/**
 * Jade-Tablet Bobbin — Full Automated Verification Suite
 */
"use strict";

const noop = function () {};
const mockGrad = { addColorStop: noop };
const mockCtx = {
  fillRect: noop, strokeRect: noop, fillText: noop, setTransform: noop,
  beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop, ellipse: noop, fill: noop, stroke: noop,
  save: noop, restore: noop, setLineDash: noop, createRadialGradient: function () { return mockGrad; }
};
const listeners = {};
const mockCanvas = {
  width: 1280, height: 720, style: {},
  getContext: function () { return mockCtx; },
  addEventListener: function (ev, fn) { listeners["c_" + ev] = fn; },
  getBoundingClientRect: function () { return { left: 0, top: 0, width: 1280, height: 720 }; }
};
global.window = global;
global.innerWidth = 1440;
global.innerHeight = 900;
global.devicePixelRatio = 1;
global.requestAnimationFrame = function () { return 1; };
global.addEventListener = function (ev, fn) { listeners["w_" + ev] = fn; };
global.document = {
  readyState: "interactive",
  getElementById: function (id) { return id === "game-canvas" ? mockCanvas : id === "stage-container" ? { style: {} } : null; },
  addEventListener: noop
};

require("./script.js");
const rt = global.JadeTabletBobbin;
const assert = function (cond, msg) { if (!cond) throw new Error("TEST FAILED: " + msg); };

// 1. Menu, Level Select & Instructions
assert(rt.gameState.gameStatus === "menu", "Starts on menu");
rt._testClick(600, 415); rt.update(0.016);
assert(rt.gameState.gameStatus === "levelSelect", "Level select opens");
rt._testClick(600, 605); rt.update(0.016);
rt._testClick(600, 475); rt.update(0.016);
assert(rt.gameState.gameStatus === "instructions", "Instructions open");
rt._testClick(600, 605); rt.update(0.016);

// 2. Level 1: Bobbin winding, seam validation, spool tracking, win & loss
rt.startLevel(1);
assert(rt.gameState.nodes.length === 3 && !rt.gameState.shadowActive, "L1 setup");
rt.selectOrWindNode("N1");
rt.selectOrWindNode("N2");
assert(rt.gameState.completedSeams === 1 && rt.gameState.spoolRemaining === 70, "L1 seam 1 wound");
rt.selectOrWindNode("N2");
rt.selectOrWindNode("N3");
assert(rt.gameState.gameStatus === "won" && rt.gameState.score > 0, "L1 win verified");

// Spool exhaustion loss
rt.startLevel(1);
rt.gameState.spoolRemaining = 10;
rt.selectOrWindNode("N1");
rt.selectOrWindNode("N3"); // invalid seam costs 12 -> spool=0 -> lost
assert(rt.gameState.gameStatus === "lost", "Spool exhaustion triggers lost");

// 3. Level 2: 3-second trailing shadow, cracking stone counterweights, multi-node seams
rt.startLevel(2);
assert(rt.gameState.nodes.length === 5 && rt.gameState.shadowActive, "L2 multi-node & shadow active");

// Move player away for 3.2 seconds, verify shadow activates and trails path
listeners.w_keydown({ code: "KeyD", preventDefault: noop });
for (let i = 0; i < 66; i++) rt.update(0.05); // 3.3s
listeners.w_keyup({ code: "KeyD" });
assert(rt.gameState.shadow.ready && rt.gameState.shadow.x < rt.gameState.player.x, "3-second trailing shadow follows player path");

// Brace cracking stone counterweights
rt.gameState.counterweights[0].crack = 80;
rt.braceCounterweights();
assert(rt.gameState.counterweights[0].crack < 50, "Brace stones reduces crack pressure");

// Complete all 5 seams on Level 2 -> WON
rt.startLevel(2);
const pairs = [["N1", "N2"], ["N2", "N3"], ["N3", "N4"], ["N4", "N5"], ["N5", "N1"]];
for (const [a, b] of pairs) {
  rt.selectOrWindNode(a);
  rt.selectOrWindNode(b);
}
assert(rt.gameState.gameStatus === "won", "L2 all 5 seams win verified");

rt.render();
console.log("ALL JADE-TABLET BOBBIN TESTS PASSED!");
