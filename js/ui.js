// DOM HUD & Screen Overlay Controller.

export class UIController {
  constructor() {
    this.els = {
      hudBar: document.getElementById("hud-bar"),
      tutorialBanner: document.getElementById("tutorial-banner"),
      tutStepTag: document.getElementById("tut-step-tag"),
      tutText: document.getElementById("tut-text"),

      // HUD readouts
      levelName: document.getElementById("hud-level-name"),
      objectives: document.getElementById("hud-objectives"),
      score: document.getElementById("hud-score"),
      cableLen: document.getElementById("hud-cable-len"),
      tensionBar: document.getElementById("hud-tension-bar"),
      tensionPct: document.getElementById("hud-tension-pct"),
      resistanceVal: document.getElementById("hud-resistance-val"),
      sliderRheostat: document.getElementById("slider-rheostat"),
      heatBar: document.getElementById("hud-heat-bar"),
      heatPct: document.getElementById("hud-heat-pct"),
      conveyorVal: document.getElementById("hud-conveyor-val"),
      bankRow: document.getElementById("hud-bank-row"),
      btnBank1: document.getElementById("btn-bank-1"),
      btnBank2: document.getElementById("btn-bank-2"),
      integrityVal: document.getElementById("hud-integrity-val"),
      polarityBadge: document.getElementById("hud-polarity-badge"),

      // Screens
      screenMenu: document.getElementById("screen-menu"),
      screenInstructions: document.getElementById("screen-instructions"),
      screenPause: document.getElementById("screen-pause"),
      screenVictory: document.getElementById("screen-victory"),
      screenGameOver: document.getElementById("screen-gameover"),

      // Victory & Game Over fields
      victoryTitle: document.getElementById("victory-title"),
      victoryGrade: document.getElementById("victory-grade"),
      vicScore: document.getElementById("vic-score"),
      vicTime: document.getElementById("vic-time"),
      vicTension: document.getElementById("vic-tension"),
      vicIntegrity: document.getElementById("vic-integrity"),
      btnNextLevel: document.getElementById("btn-next-level"),
      gameoverTitle: document.getElementById("gameover-title"),
      gameoverReason: document.getElementById("gameover-reason"),

      // Sound & Fullscreen buttons
      btnMenuSound: document.getElementById("btn-menu-sound"),
      btnHudSound: document.getElementById("btn-hud-sound"),
      btnMenuFullscreen: document.getElementById("btn-menu-fullscreen"),
      btnHudFullscreen: document.getElementById("btn-hud-fullscreen"),
      btnPauseFullscreen: document.getElementById("btn-pause-fullscreen"),
    };

    this.lastTutStep = -1;
    this.tutHideAt = 0;
  }

  resetTutorialToast() {
    this.lastTutStep = -1;
    this.tutHideAt = 0;
    this.els.tutorialBanner.classList.remove("fading");
    this.els.tutorialBanner.classList.add("hidden");
  }

  showScreen(name) {
    const screens = [
      this.els.screenMenu,
      this.els.screenInstructions,
      this.els.screenPause,
      this.els.screenVictory,
      this.els.screenGameOver,
    ];
    for (const s of screens) s.classList.add("hidden");

    const playing = name === "playing";
    const inGameOverlay = ["pause", "victory", "gameover"].includes(name);
    this.els.hudBar.classList.toggle("hidden", !(playing || inGameOverlay));
    if (!playing) {
      this.els.tutorialBanner.classList.add("hidden");
    }

    if (name === "menu") this.els.screenMenu.classList.remove("hidden");
    if (name === "instructions") this.els.screenInstructions.classList.remove("hidden");
    if (name === "pause") this.els.screenPause.classList.remove("hidden");
    if (name === "victory") this.els.screenVictory.classList.remove("hidden");
    if (name === "gameover") this.els.screenGameOver.classList.remove("hidden");
  }

  updateSoundLabel(muted) {
    this.els.btnMenuSound.textContent = muted ? "🔇 SOUND: OFF" : "🔊 SOUND: ON";
    this.els.btnHudSound.textContent = muted ? "🔇" : "🔊";
  }

  updateFullscreenLabel(isFullscreen) {
    const label = isFullscreen ? "🗗 EXIT FULLSCREEN" : "⛶ FULLSCREEN";
    if (this.els.btnMenuFullscreen) this.els.btnMenuFullscreen.textContent = label;
    if (this.els.btnPauseFullscreen) this.els.btnPauseFullscreen.textContent = label;
    if (this.els.btnHudFullscreen) {
      this.els.btnHudFullscreen.textContent = isFullscreen ? "🗗" : "⛶";
      this.els.btnHudFullscreen.title = isFullscreen ? "Exit Fullscreen (Esc / F)" : "Enter Fullscreen (F)";
    }
  }

  updateHUD(sim) {
    if (!sim.level) return;
    this.els.levelName.textContent = `LVL ${sim.level.id}`;
    const bridgesDone = sim.bridgeGaps.filter((g) => g.satisfied).length;
    this.els.objectives.textContent = `BRG ${bridgesDone}/${sim.bridgeGaps.length} • LNK ${sim.linkedCount}/${sim.totalLinksRequired}`;
    this.els.score.textContent = String(sim.score).padStart(4, "0");

    // Cable & tension
    if (sim.harpoon.state === "attached") {
      const meters = (sim.harpoon.restLength / 50).toFixed(1);
      this.els.cableLen.textContent = `${meters}m`;
    } else {
      this.els.cableLen.textContent = "--";
    }

    const tPct = Math.min(100, Math.round(sim.cableTensionPct));
    this.els.tensionPct.textContent = `${Math.round(sim.cableTensionPct)}%`;
    this.els.tensionBar.style.width = `${tPct}%`;
    this.els.tensionBar.className = `meter-fill ${
      sim.cableTensionPct >= 85 ? "danger" : sim.cableTensionPct >= 58 ? "warn" : "safe"
    }`;

    // Rheostat & Heat
    this.els.resistanceVal.textContent = `${sim.resistance}Ω`;
    if (document.activeElement !== this.els.sliderRheostat) {
      this.els.sliderRheostat.value = String(sim.resistance);
    }

    const heat = Math.round(sim.coilHeat);
    this.els.heatPct.textContent = `${heat}%`;
    this.els.heatBar.style.width = `${heat}%`;
    this.els.heatBar.className = `meter-fill ${
      heat >= 75 ? "danger" : heat >= 45 ? "warn" : "safe"
    }`;

    // Conveyor speed & banks
    const throttle = sim.bankThrottles[sim.activeBank] || 0;
    const effFactor = sim.getConveyorCurrentFactor();
    const effPct = Math.round(throttle * effFactor * 100);
    this.els.conveyorVal.textContent = `${effPct > 0 ? "+" : ""}${effPct}%`;

    const multiBank = sim.level.bankCount > 1;
    this.els.bankRow.classList.toggle("hidden", !multiBank);
    if (multiBank) {
      this.els.btnBank1.classList.toggle("active", sim.activeBank === 0);
      this.els.btnBank2.classList.toggle("active", sim.activeBank === 1);
    }

    // Integrity & compact Polarity chip
    this.els.integrityVal.textContent = `${Math.round(sim.integrity)}%`;
    const pol = sim.getActivePolarityStatus();
    const shortChip =
      pol.cls === "positive" ? "+" : pol.cls === "negative" ? "−" : pol.cls === "girder" ? "G" : "•";
    this.els.polarityBadge.textContent = shortChip;
    this.els.polarityBadge.className = `polarity-chip ${pol.cls}`;
    this.els.polarityBadge.title = `Tethered: ${pol.text}`;

    // Short temporary tutorial prompt (auto-fades after 5.5s per step)
    const tut = sim.status === "playing" ? sim.getTutorialPrompt() : null;
    if (tut) {
      const now = performance.now();
      if (tut.step !== this.lastTutStep) {
        this.lastTutStep = tut.step;
        this.tutHideAt = now + 5500;
        this.els.tutStepTag.textContent = tut.tag;
        this.els.tutText.textContent = tut.text;
        this.els.tutorialBanner.classList.remove("hidden", "fading");
      } else if (now > this.tutHideAt + 450) {
        this.els.tutorialBanner.classList.add("hidden");
      } else if (now > this.tutHideAt) {
        this.els.tutorialBanner.classList.add("fading");
      }
    } else {
      this.els.tutorialBanner.classList.add("hidden");
    }
  }

  populateVictory(sim) {
    this.els.victoryTitle.textContent = `${sim.level.name} COMPLETE`;
    this.els.victoryGrade.textContent = sim.getPerformanceGrade();
    this.els.vicScore.textContent = String(sim.score);
    this.els.vicTime.textContent = `${sim.elapsed.toFixed(1)}s`;
    this.els.vicTension.textContent = `${Math.round(sim.peakTension)}%`;
    this.els.vicIntegrity.textContent = `${Math.round(sim.integrity)}%`;
    this.els.btnNextLevel.classList.toggle("hidden", sim.levelId >= 2);
  }

  populateGameOver(sim) {
    this.els.gameoverTitle.textContent = sim.failureTitle || "MECHANICAL FAILURE";
    this.els.gameoverReason.textContent = sim.failureReason || "System fault detected.";
  }
}
