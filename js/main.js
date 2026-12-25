// Application entry point: screen state machine, fullscreen API, event wiring, and fixed-step loop.

import { SoundEngine } from "./audio.js";
import { InputManager } from "./input.js";
import { GameSimulation } from "./game.js";
import { GameRenderer } from "./renderer.js";
import { UIController } from "./ui.js";

const appShell = document.getElementById("app-shell");
const stageWrap = document.getElementById("stage-wrap");
const canvas = document.getElementById("game-canvas");

const sound = new SoundEngine();
const input = new InputManager(canvas);
const sim = new GameSimulation(sound);
const renderer = new GameRenderer(canvas);
const ui = new UIController();

let appScreen = "menu"; // "menu" | "instructions" | "playing" | "pause" | "victory" | "gameover"
let returnFromInstructions = "menu";

function setScreen(next) {
  appScreen = next;
  ui.showScreen(next);
  renderer.resizeForDisplay();
}

function startLevel(levelId) {
  sound.ensureContext();
  ui.resetTutorialToast();
  sim.loadLevel(levelId);
  setScreen("playing");
  ui.updateHUD(sim);
}

function togglePause() {
  if (appScreen === "playing") {
    sim.status = "paused";
    setScreen("pause");
    sound.playClick();
  } else if (appScreen === "pause") {
    sim.status = "playing";
    setScreen("playing");
    sound.playClick();
  }
}

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function toggleFullscreen() {
  sound.playClick();
  if (getFullscreenElement()) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) Promise.resolve(exit.call(document)).catch(() => {});
  } else {
    const req = appShell.requestFullscreen || appShell.webkitRequestFullscreen;
    if (req) Promise.resolve(req.call(appShell)).catch(() => {});
  }
}

const syncFullscreenUI = () => {
  ui.updateFullscreenLabel(Boolean(getFullscreenElement()));
  renderer.resizeForDisplay();
};
document.addEventListener("fullscreenchange", syncFullscreenUI);
document.addEventListener("webkitfullscreenchange", syncFullscreenUI);

sim.onStateEvent = (eventType) => {
  if (eventType === "victory") {
    ui.populateVictory(sim);
    setScreen("victory");
  } else if (eventType === "gameover") {
    ui.populateGameOver(sim);
    setScreen("gameover");
  }
};

// Canvas click -> fire/detach harpoon or move crane dock
input.onCanvasClick = (wx, wy) => {
  if (appScreen !== "playing") return;
  sound.ensureContext();
  sim.handleCanvasClick(wx, wy);
};

// Discrete key actions (no conflicts with continuous hold keys)
input.onKeyAction = (code) => {
  if (code === "KeyF") {
    toggleFullscreen();
    return;
  }

  if (code === "Escape") {
    if (getFullscreenElement()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => {});
      return;
    }
    if (appScreen === "instructions") {
      setScreen(returnFromInstructions);
      sound.playClick();
    } else if (appScreen === "playing" || appScreen === "pause") {
      togglePause();
    }
    return;
  }

  if (code === "Space") {
    if (appScreen === "playing" || appScreen === "pause") {
      togglePause();
    } else if (appScreen === "gameover") {
      startLevel(sim.levelId);
    } else if (appScreen === "victory") {
      if (sim.levelId === 1) startLevel(2);
      else startLevel(1);
    }
    return;
  }

  if (code === "KeyR") {
    if (["playing", "pause", "gameover", "victory"].includes(appScreen)) {
      startLevel(sim.levelId);
    }
    return;
  }

  if (appScreen !== "playing") return;

  if (code === "ArrowUp") {
    sim.selectBank(0);
  } else if (code === "ArrowDown") {
    sim.selectBank(1);
  } else if (code === "Digit1") {
    sim.selectDock(0);
  } else if (code === "Digit2") {
    sim.selectDock(1);
  } else if (code === "Digit3") {
    sim.selectDock(2);
  } else if (code === "MouseRight") {
    sim.detachHarpoon();
  }
};

// Menu & Modal Button Wiring
document.getElementById("btn-play-l1").addEventListener("click", () => startLevel(1));
document.getElementById("btn-play-l2").addEventListener("click", () => startLevel(2));
document.getElementById("btn-open-instructions").addEventListener("click", () => {
  returnFromInstructions = "menu";
  sound.playClick();
  setScreen("instructions");
});
document.getElementById("btn-close-instructions").addEventListener("click", () => {
  sound.playClick();
  setScreen(returnFromInstructions);
});
document.getElementById("btn-inst-start-l1").addEventListener("click", () => startLevel(1));

const handleSoundToggle = () => {
  const muted = sound.toggleMute();
  ui.updateSoundLabel(muted);
};
document.getElementById("btn-menu-sound").addEventListener("click", handleSoundToggle);
document.getElementById("btn-hud-sound").addEventListener("click", handleSoundToggle);

document.getElementById("btn-menu-fullscreen").addEventListener("click", toggleFullscreen);
document.getElementById("btn-hud-fullscreen").addEventListener("click", toggleFullscreen);
document.getElementById("btn-pause-fullscreen").addEventListener("click", toggleFullscreen);

// HUD Buttons
document.getElementById("btn-hud-pause").addEventListener("click", togglePause);
document.getElementById("btn-hud-restart").addEventListener("click", () => startLevel(sim.levelId));
document.getElementById("btn-hud-help").addEventListener("click", () => {
  if (appScreen === "playing") {
    sim.status = "paused";
    returnFromInstructions = "pause";
    setScreen("instructions");
    sound.playClick();
  }
});

// HUD Interactive Winch / Rheostat / Conveyor controls (full mouse support)
const btnWinchIn = document.getElementById("btn-winch-in");
const btnWinchOut = document.getElementById("btn-winch-out");
btnWinchIn.addEventListener("mousedown", () => (input.hudButtonsHeld.winchIn = true));
btnWinchOut.addEventListener("mousedown", () => (input.hudButtonsHeld.winchOut = true));
window.addEventListener("mouseup", () => {
  input.hudButtonsHeld.winchIn = false;
  input.hudButtonsHeld.winchOut = false;
});
document.getElementById("btn-release-harpoon").addEventListener("click", () => sim.detachHarpoon());

document.getElementById("btn-res-down").addEventListener("click", () => sim.adjustResistance(-5));
document.getElementById("btn-res-up").addEventListener("click", () => sim.adjustResistance(5));
const rheostatSlider = document.getElementById("slider-rheostat");
rheostatSlider.addEventListener("input", (e) => {
  sim.setResistance(Number(e.target.value));
});
rheostatSlider.addEventListener("change", () => rheostatSlider.blur());

document.getElementById("btn-conv-left").addEventListener("click", () => sim.adjustConveyorThrottle(-0.2));
document.getElementById("btn-conv-right").addEventListener("click", () => sim.adjustConveyorThrottle(0.2));
document.getElementById("btn-conv-stop").addEventListener("click", () => sim.stopActiveConveyor());
document.getElementById("btn-bank-1").addEventListener("click", () => sim.selectBank(0));
document.getElementById("btn-bank-2").addEventListener("click", () => sim.selectBank(1));

// Pause / Victory / Game Over buttons
document.getElementById("btn-resume").addEventListener("click", togglePause);
document.getElementById("btn-pause-restart").addEventListener("click", () => startLevel(sim.levelId));
document.getElementById("btn-pause-instructions").addEventListener("click", () => {
  returnFromInstructions = "pause";
  sound.playClick();
  setScreen("instructions");
});
document.getElementById("btn-pause-menu").addEventListener("click", () => {
  sound.playClick();
  setScreen("menu");
});

document.getElementById("btn-next-level").addEventListener("click", () => startLevel(2));
document.getElementById("btn-vic-replay").addEventListener("click", () => startLevel(sim.levelId));
document.getElementById("btn-vic-menu").addEventListener("click", () => {
  sound.playClick();
  setScreen("menu");
});

document.getElementById("btn-go-restart").addEventListener("click", () => startLevel(sim.levelId));
document.getElementById("btn-go-menu").addEventListener("click", () => {
  sound.playClick();
  setScreen("menu");
});

window.addEventListener("resize", () => renderer.resizeForDisplay());
if (typeof ResizeObserver !== "undefined" && stageWrap) {
  new ResizeObserver(() => renderer.resizeForDisplay()).observe(stageWrap);
}

// Main animation loop with clamped delta time
let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  if (appScreen === "menu" || appScreen === "instructions") {
    renderer.renderMenuBackdrop(dt);
  } else {
    if (appScreen === "playing") {
      sim.update(dt, input);
    }
    renderer.render(sim, input, dt);
    ui.updateHUD(sim);
  }

  requestAnimationFrame(loop);
}

// Expose debug/inspection hook safely for automated QA if needed
window.__HARPOON_GAME__ = { sim, startLevel };

setScreen("menu");
ui.updateFullscreenLabel(Boolean(getFullscreenElement()));
renderer.resizeForDisplay();
requestAnimationFrame(loop);
