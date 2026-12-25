// Core game state & mechanics: harpoon projectile, winch, rheostat, conveyors,
// polarity docking, bridge rewards, hazards, scoring, tutorial progression.

import { LEVELS } from "./levels.js";
import { createBody, localToWorld, stepPhysics } from "./physics.js";

const MAX_HARPOON_RANGE = 650;
const HARPOON_SPEED = 1220;
const MIN_CABLE_LEN = 50;
const MAX_CABLE_LEN = 650;

export class GameSimulation {
  constructor(sound) {
    this.sound = sound;
    this.levelId = 1;
    this.level = null;
    this.status = "idle"; // "playing" | "paused" | "victory" | "gameover"
    this.elapsed = 0;
    this.score = 0;
    this.integrity = 100;
    this.peakTension = 0;
    this.failureReason = "";

    // Gantry & Harpoon
    this.gantry = { x: 580, y: 58, targetX: 580, dockIdx: 1 };
    this.harpoon = {
      state: "idle", // "idle" | "flying" | "retracting" | "attached"
      x: 580,
      y: 58,
      vx: 0,
      vy: 0,
      targetBody: null,
      anchorIndex: 0,
      restLength: 200,
    };
    this.cableTensionPct = 0;
    this.cableDistance = 0;
    this.tensionOverloadTimer = 0;

    // Rheostat & Electrical
    this.resistance = 75; // 10..100 Ohm
    this.coilHeat = 0; // 0..100 %

    // Conveyors
    this.activeBank = 0;
    this.bankThrottles = [0, 0]; // -1..+1

    // World entities
    this.staticRects = [];
    this.conveyors = [];
    this.bridgeGaps = [];
    this.bodies = [];
    this.polarityNodes = [];
    this.hazards = [];
    this.gates = [];
    this.particles = [];
    this.floatingTexts = [];
    this.repelCooldowns = new Map();

    // Tracking rewards & tutorial
    this.rewardedGaps = new Set();
    this.linkedCount = 0;
    this.totalLinksRequired = 2;
    this.tutorialStep = 0;
    this.hasMovedRheostat = false;
    this.hasMovedConveyor = false;

    this.onStateEvent = null; // callback for victory / gameover
  }

  loadLevel(levelId) {
    const template = LEVELS[levelId] || LEVELS[1];
    this.levelId = template.id;
    this.level = template;
    this.status = "playing";
    this.elapsed = 0;
    this.score = 0;
    this.integrity = 100;
    this.peakTension = 0;
    this.failureReason = "";

    const dock = template.docks[template.startDock] || template.docks[0];
    this.gantry = {
      x: dock.x,
      y: template.gantryY,
      targetX: dock.x,
      dockIdx: template.startDock,
    };

    this.harpoon = {
      state: "idle",
      x: dock.x,
      y: template.gantryY,
      vx: 0,
      vy: 0,
      targetBody: null,
      anchorIndex: 0,
      restLength: 200,
    };
    this.cableTensionPct = 0;
    this.cableDistance = 0;
    this.tensionOverloadTimer = 0;

    this.resistance = template.startResistance;
    this.coilHeat = 0;
    this.activeBank = 0;
    this.bankThrottles = [0, 0];

    this.staticRects = template.staticRects.map((r) => ({ ...r, active: true }));
    this.gates = template.gates.map((g) => {
      const rect = {
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h,
        style: "gate",
        active: true,
      };
      this.staticRects.push(rect);
      return { ...g, rect, isOpen: false };
    });

    this.conveyors = template.conveyors.map((c) => ({ ...c, effectiveVx: 0, phase: 0 }));
    this.bridgeGaps = template.bridgeGaps.map((g) => ({ ...g, satisfied: false }));
    this.bodies = template.bodies.map((b) => createBody(b));
    this.polarityNodes = template.polarityNodes.map((n) => ({ ...n, occupied: false }));
    this.hazards = template.hazards.map((h) => ({ ...h }));
    this.particles = [];
    this.floatingTexts = [];
    this.repelCooldowns.clear();

    this.rewardedGaps.clear();
    this.linkedCount = 0;
    this.totalLinksRequired = this.polarityNodes.filter((n) => n.kind === "socket").length;
    this.tutorialStep = 0;
    this.hasMovedRheostat = false;
    this.hasMovedConveyor = false;
  }

  getCurrentAmps() {
    // 100V nominal factory bus -> 10 Ohm = 10.0A, 55 Ohm = 1.8A, 100 Ohm = 1.0A
    return 100 / this.resistance;
  }

  getConveyorCurrentFactor() {
    // Real rheostat effect on conveyor speed:
    // 100 Ohm -> 0.24x speed (crawl), 55 Ohm -> 0.85x, 35 Ohm -> 1.15x, 10 Ohm -> 1.48x (overdrive)
    return Math.max(0.22, Math.min(1.5, 52 / (this.resistance + 6)));
  }

  adjustResistance(delta) {
    if (this.status !== "playing") return;
    const prev = this.resistance;
    this.resistance = Math.max(10, Math.min(100, Math.round((this.resistance + delta) / 5) * 5));
    if (this.resistance !== prev) {
      this.hasMovedRheostat = true;
      this.sound.playRheostatStep(this.resistance);
    }
  }

  setResistance(value) {
    if (this.status !== "playing") return;
    const clamped = Math.max(10, Math.min(100, Math.round(value / 5) * 5));
    if (clamped !== this.resistance) {
      this.resistance = clamped;
      this.hasMovedRheostat = true;
      this.sound.playRheostatStep(this.resistance);
    }
  }

  adjustConveyorThrottle(delta) {
    if (this.status !== "playing") return;
    const next = Math.max(-1, Math.min(1, this.bankThrottles[this.activeBank] + delta));
    this.bankThrottles[this.activeBank] = Math.round(next * 10) / 10;
    this.hasMovedConveyor = true;
    this.sound.playClick();
  }

  stopActiveConveyor() {
    if (this.status !== "playing") return;
    this.bankThrottles[this.activeBank] = 0;
    this.sound.playClick();
  }

  selectBank(idx) {
    if (!this.level || idx < 0 || idx >= this.level.bankCount) return;
    this.activeBank = idx;
    this.sound.playClick();
  }

  selectDock(idx) {
    if (!this.level || idx < 0 || idx >= this.level.docks.length) return;
    this.gantry.dockIdx = idx;
    this.gantry.targetX = this.level.docks[idx].x;
    this.sound.playClick();
  }

  handleCanvasClick(wx, wy) {
    if (this.status !== "playing") return;

    // 1. Check if clicking a Gantry Dock node on the ceiling rail
    for (let i = 0; i < this.level.docks.length; i++) {
      const dock = this.level.docks[i];
      if (Math.hypot(wx - dock.x, wy - this.gantry.y) <= 26) {
        this.selectDock(i);
        return;
      }
    }

    // 2. If attached or flying, detach cleanly
    if (this.harpoon.state === "attached" || this.harpoon.state === "flying") {
      this.detachHarpoon();
      return;
    }

    // 3. Fire harpoon toward (wx, wy)
    if (this.harpoon.state === "idle") {
      const dx = wx - this.gantry.x;
      const dy = wy - this.gantry.y;
      const len = Math.hypot(dx, dy) || 1;
      this.harpoon.state = "flying";
      this.harpoon.x = this.gantry.x;
      this.harpoon.y = this.gantry.y;
      this.harpoon.vx = (dx / len) * HARPOON_SPEED;
      this.harpoon.vy = (dy / len) * HARPOON_SPEED;
      this.harpoon.targetBody = null;
      this.sound.playHarpoonFire();
    }
  }

  detachHarpoon() {
    if (this.harpoon.state === "idle") return;
    this.harpoon.state = "retracting";
    this.harpoon.targetBody = null;
    this.cableTensionPct = 0;
    this.tensionOverloadTimer = 0;
    this.sound.playDetach();
  }

  spawnParticles(x, y, color, count = 12, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 30,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  addFloatingText(x, y, text, color = "#fbbf24") {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.5,
      maxLife: 1.5,
    });
  }

  update(dt, input) {
    if (this.status !== "playing") return;
    this.elapsed += dt;

    // 1. Gantry carriage slide along ceiling rail
    const gxDiff = this.gantry.targetX - this.gantry.x;
    if (Math.abs(gxDiff) > 1) {
      const step = Math.sign(gxDiff) * Math.min(Math.abs(gxDiff), 380 * dt);
      this.gantry.x += step;
    }

    // 2. Continuous keyboard controls: Rheostat (A/D), Conveyors (Left/Right), Winch (W/S)
    if (input.isDown("KeyA")) {
      if (!this._keyHoldTimerA || this._keyHoldTimerA <= 0) {
        this.adjustResistance(-5);
        this._keyHoldTimerA = 0.14;
      } else {
        this._keyHoldTimerA -= dt;
      }
    } else {
      this._keyHoldTimerA = 0;
    }

    if (input.isDown("KeyD")) {
      if (!this._keyHoldTimerD || this._keyHoldTimerD <= 0) {
        this.adjustResistance(5);
        this._keyHoldTimerD = 0.14;
      } else {
        this._keyHoldTimerD -= dt;
      }
    } else {
      this._keyHoldTimerD = 0;
    }

    if (input.isDown("ArrowLeft")) {
      if (!this._keyHoldTimerL || this._keyHoldTimerL <= 0) {
        this.adjustConveyorThrottle(-0.2);
        this._keyHoldTimerL = 0.15;
      } else {
        this._keyHoldTimerL -= dt;
      }
    } else {
      this._keyHoldTimerL = 0;
    }

    if (input.isDown("ArrowRight")) {
      if (!this._keyHoldTimerR || this._keyHoldTimerR <= 0) {
        this.adjustConveyorThrottle(0.2);
        this._keyHoldTimerR = 0.15;
      } else {
        this._keyHoldTimerR -= dt;
      }
    } else {
      this._keyHoldTimerR = 0;
    }

    if (this.harpoon.state === "attached") {
      if (input.isWinchIn()) {
        this.harpoon.restLength = Math.max(MIN_CABLE_LEN, this.harpoon.restLength - 185 * dt);
        this.sound.playWinchTick(true);
      } else if (input.isWinchOut()) {
        this.harpoon.restLength = Math.min(MAX_CABLE_LEN, this.harpoon.restLength + 215 * dt);
        this.sound.playWinchTick(false);
      }
    }

    // 3. Update Conveyor effective speeds from Rheostat
    const currentFactor = this.getConveyorCurrentFactor();
    let activeDriveLoad = 0;
    for (const c of this.conveyors) {
      const throttle = this.bankThrottles[c.bank] || 0;
      c.effectiveVx = throttle * c.baseMaxVx * currentFactor;
      c.phase = (c.phase + c.effectiveVx * dt) % 28;
      activeDriveLoad += Math.abs(throttle);
    }

    // 4. Update Magnetic Gates (Level 2)
    for (const g of this.gates) {
      const shouldOpen = this.resistance <= g.maxOpenResistance;
      if (shouldOpen !== g.isOpen) {
        g.isOpen = shouldOpen;
        g.rect.active = !shouldOpen;
        this.addFloatingText(
          g.x + 10,
          g.y - 12,
          shouldOpen ? "GATE ENERGIZED" : "GATE CLOSED",
          shouldOpen ? "#4ade80" : "#f87171"
        );
      }
    }

    // 5. Update Rheostat Coil Heat
    if (this.resistance < 25) {
      const heatRate = ((25 - this.resistance) / 15) * (14 + activeDriveLoad * 9);
      this.coilHeat = Math.min(100, this.coilHeat + heatRate * dt);
    } else {
      const coolRate = (this.resistance - 20) * 0.28;
      this.coilHeat = Math.max(0, this.coilHeat - coolRate * dt);
    }

    if (this.coilHeat >= 100) {
      this.triggerGameOver(
        "THERMAL COIL MELTDOWN",
        `Rheostat resistance stayed critically low (${this.resistance} Ω), overheating the factory coils to 100%.`
      );
      return;
    }

    // 6. Update Harpoon Projectile flight / retraction
    this.updateHarpoonFlight(dt);

    // 7. Cooldowns for polarity repel events
    for (const [key, timer] of this.repelCooldowns.entries()) {
      if (timer - dt <= 0) this.repelCooldowns.delete(key);
      else this.repelCooldowns.set(key, timer - dt);
    }

    // 8. Step Physics
    const tetherArg = {
      attached: this.harpoon.state === "attached",
      body: this.harpoon.targetBody,
      anchorIndex: this.harpoon.anchorIndex,
      restLength: this.harpoon.restLength,
    };

    const physResult = stepPhysics({
      bodies: this.bodies,
      staticRects: this.staticRects,
      conveyors: this.conveyors,
      tether: tetherArg,
      gantryPos: this.gantry,
      bridgeGaps: this.bridgeGaps,
      polarityNodes: this.polarityNodes,
      rheostatResistance: this.resistance,
      dt,
      onPolarityEvent: (ev) => this.handlePolarityEvent(ev),
    });

    // Smooth displayed tension & check overload snap
    if (this.harpoon.state === "attached" && this.harpoon.targetBody) {
      const targetT = physResult.tensionPct;
      this.cableTensionPct += (targetT - this.cableTensionPct) * Math.min(1, dt * 16);
      this.cableDistance = physResult.cableDistance;
      if (this.cableTensionPct > this.peakTension) {
        this.peakTension = this.cableTensionPct;
      }

      if (this.cableTensionPct >= 100) {
        const rate = this.cableTensionPct >= 140 ? 4.5 : 1.0;
        this.tensionOverloadTimer += dt * rate;
        if (this.tensionOverloadTimer >= 1.15) {
          const aw = localToWorld(
            this.harpoon.targetBody,
            this.harpoon.targetBody.anchors[this.harpoon.anchorIndex].lx,
            this.harpoon.targetBody.anchors[this.harpoon.anchorIndex].ly
          );
          this.spawnParticles(aw.x, aw.y, "#f87171", 24, 260);
          this.triggerGameOver(
            "TETHER CABLE SNAPPED",
            "Cable tension exceeded structural limit (100%+). Extend slack (S), raise resistance (D), or clear jams before pulling."
          );
          return;
        }
      } else {
        this.tensionOverloadTimer = Math.max(0, this.tensionOverloadTimer - dt * 1.6);
      }
    } else {
      this.cableTensionPct = 0;
      this.cableDistance = 0;
      this.tensionOverloadTimer = 0;
    }

    // 9. Check Bridge rewards, Socket connections, and Hazard pits
    this.checkBridgesAndSockets();
    this.checkHazards();
    this.updateTutorialStep();
    this.updateParticles(dt);
  }

  updateHarpoonFlight(dt) {
    if (this.harpoon.state === "flying") {
      const steps = 4;
      const sh = dt / steps;
      for (let i = 0; i < steps; i++) {
        this.harpoon.x += this.harpoon.vx * sh;
        this.harpoon.y += this.harpoon.vy * sh;

        // Check valid anchor points on dynamic bodies
        for (const body of this.bodies) {
          if (body.destroyed || body.lockedInSocket) continue;
          for (let aIdx = 0; aIdx < body.anchors.length; aIdx++) {
            const aw = localToWorld(body, body.anchors[aIdx].lx, body.anchors[aIdx].ly);
            if (Math.hypot(this.harpoon.x - aw.x, this.harpoon.y - aw.y) <= 28) {
              this.harpoon.state = "attached";
              this.harpoon.targetBody = body;
              this.harpoon.anchorIndex = aIdx;
              const dist = Math.hypot(aw.x - this.gantry.x, aw.y - this.gantry.y);
              this.harpoon.restLength = Math.max(MIN_CABLE_LEN, Math.min(MAX_CABLE_LEN, dist * 0.96));
              this.spawnParticles(aw.x, aw.y, "#fbbf24", 12, 160);
              this.sound.playLatch();
              return;
            }
          }
        }

        // Check static obstacle hit (ricochet)
        for (const r of this.staticRects) {
          if (r.active === false) continue;
          if (
            this.harpoon.x >= r.x &&
            this.harpoon.x <= r.x + r.w &&
            this.harpoon.y >= r.y &&
            this.harpoon.y <= r.y + r.h
          ) {
            this.spawnParticles(this.harpoon.x, this.harpoon.y, "#94a3b8", 8, 130);
            this.sound.playRicochet();
            this.harpoon.state = "retracting";
            return;
          }
        }

        // Check max range
        if (Math.hypot(this.harpoon.x - this.gantry.x, this.harpoon.y - this.gantry.y) >= MAX_HARPOON_RANGE) {
          this.harpoon.state = "retracting";
          return;
        }
      }
    } else if (this.harpoon.state === "retracting") {
      const dx = this.gantry.x - this.harpoon.x;
      const dy = this.gantry.y - this.harpoon.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 28) {
        this.harpoon.state = "idle";
        this.harpoon.x = this.gantry.x;
        this.harpoon.y = this.gantry.y;
      } else {
        const move = Math.min(dist, 1500 * dt);
        this.harpoon.x += (dx / dist) * move;
        this.harpoon.y += (dy / dist) * move;
      }
    } else if (this.harpoon.state === "idle") {
      this.harpoon.x = this.gantry.x;
      this.harpoon.y = this.gantry.y;
    } else if (this.harpoon.state === "attached" && this.harpoon.targetBody) {
      const aw = localToWorld(
        this.harpoon.targetBody,
        this.harpoon.targetBody.anchors[this.harpoon.anchorIndex].lx,
        this.harpoon.targetBody.anchors[this.harpoon.anchorIndex].ly
      );
      this.harpoon.x = aw.x;
      this.harpoon.y = aw.y;
    }
  }

  handlePolarityEvent(ev) {
    if (ev.type === "repel") {
      if (this.repelCooldowns.has(ev.key)) return;
      this.repelCooldowns.set(ev.key, 0.5);
      this.sound.playZap();
      this.spawnParticles(ev.x, ev.y, "#f87171", 16, 220);
      this.addFloatingText(ev.x, ev.y - 20, "POLARITY SHORT!", "#f87171");
      this.integrity = Math.max(0, this.integrity - ev.damage);
      if (this.integrity <= 0) {
        this.triggerGameOver(
          "CIRCUIT INTEGRITY FAILURE",
          "Repeated same-polarity short circuits overloaded the factory electrical grid."
        );
      }
    }
  }

  checkBridgesAndSockets() {
    // Bridge seating awards
    for (const gap of this.bridgeGaps) {
      const hasStable = this.bodies.some((b) => b.kind === "girder" && b.seatedGapId === gap.id);
      gap.satisfied = hasStable;
      if (hasStable && !this.rewardedGaps.has(gap.id)) {
        this.rewardedGaps.add(gap.id);
        this.score += 300;
        this.sound.playBridgeLock();
        this.spawnParticles(gap.blueprintX, gap.seatY - 10, "#4ade80", 18, 170);
        this.addFloatingText(gap.blueprintX, gap.seatY - 36, "BRIDGE STABLE +300", "#4ade80");
      }
    }

    // Opposite-polarity socket docking
    for (const b of this.bodies) {
      if (b.kind !== "block" || b.destroyed || b.lockedInSocket) continue;
      for (const node of this.polarityNodes) {
        if (node.kind !== "socket" || node.occupied) continue;
        if (b.polarity === node.polarity) continue; // Only opposite polarity locks in!
        const dist = Math.hypot(b.x - node.x, b.y - node.y);
        if (dist <= 34) {
          b.lockedInSocket = true;
          b.socketId = node.id;
          b.x = node.x;
          b.y = node.y;
          b.vx = 0;
          b.vy = 0;
          b.omega = 0;
          b.angle = 0;
          node.occupied = true;
          this.linkedCount += 1;
          this.score += 500;
          if (this.harpoon.state === "attached" && this.harpoon.targetBody === b) {
            this.detachHarpoon();
          }
          this.sound.playPolarityMatch();
          this.spawnParticles(node.x, node.y, "#4ade80", 24, 220);
          this.addFloatingText(node.x, node.y - 40, "CIRCUIT LINKED +500", "#4ade80");
          break;
        }
      }
    }

    // Victory check: all sockets linked AND all bridges stable
    const allBridgesStable = this.bridgeGaps.every((g) => g.satisfied);
    if (this.linkedCount >= this.totalLinksRequired && allBridgesStable) {
      const timeBonus = Math.max(100, Math.round(600 - this.elapsed * 4));
      const integrityBonus = Math.round(this.integrity * 3);
      this.score += timeBonus + integrityBonus;
      this.status = "victory";
      this.sound.playVictory();
      if (this.onStateEvent) this.onStateEvent("victory");
    }
  }

  checkHazards() {
    for (const b of this.bodies) {
      if (b.destroyed || b.lockedInSocket) continue;
      for (const hz of this.hazards) {
        if (b.x > hz.x && b.x < hz.x + hz.w && b.y > hz.y && b.y < hz.y + hz.h) {
          b.destroyed = true;
          this.spawnParticles(b.x, b.y, "#ef4444", 26, 250);
          const itemLabel = b.kind === "girder" ? "Bridge Girder" : `Polarity Block (${b.polarity})`;
          this.triggerGameOver(
            "PAYLOAD DESTROYED",
            `${itemLabel} fell into the ${hz.label}. Keep bridges level and control winch slack carefully.`
          );
          return;
        }
      }
      if (b.y > 760) {
        b.destroyed = true;
        this.triggerGameOver("OBJECT LOST", "A critical component fell out of the factory bay.");
        return;
      }
    }
  }

  triggerGameOver(title, reason) {
    if (this.status !== "playing") return;
    this.status = "gameover";
    this.failureTitle = title;
    this.failureReason = reason;
    this.sound.playFailure();
    if (this.onStateEvent) this.onStateEvent("gameover");
  }

  updateTutorialStep() {
    if (!this.level?.hasTutorial) return;
    const bridgeDone = this.bridgeGaps[0]?.satisfied;
    const hasAttached = this.harpoon.state === "attached";
    const sockADone = this.polarityNodes.find((n) => n.id === "sockA")?.occupied;

    if (this.tutorialStep === 0 && hasAttached) {
      this.tutorialStep = 1;
    }
    if (this.tutorialStep <= 1 && bridgeDone) {
      this.tutorialStep = 2;
    }
    if (this.tutorialStep === 2 && this.hasMovedRheostat && this.hasMovedConveyor) {
      this.tutorialStep = 3;
    }
    if (this.tutorialStep <= 3 && sockADone) {
      this.tutorialStep = 4;
    }
  }

  getTutorialPrompt() {
    if (!this.level?.hasTutorial) return null;
    const prompts = [
      { step: 0, tag: "1/5", text: "Click the glowing Girder ring to latch." },
      { step: 1, tag: "2/5", text: "Reel (W) & lower (S) girder flat onto both Pier Seats, then click to detach." },
      { step: 2, tag: "3/5", text: "Lower Rheostat (A) ~45 Ω, then press → to drive (+) across the bridge." },
      { step: 3, tag: "4/5", text: "Click DOCK 3 on the rail, then latch the (−) Block on the upper shelf." },
      { step: 4, tag: "5/5", text: "Lower (S) the (−) Block into the upper (+) Socket to finish." },
    ];
    return prompts[Math.min(this.tutorialStep, prompts.length - 1)];
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  getActivePolarityStatus() {
    if (this.harpoon.state === "attached" && this.harpoon.targetBody) {
      const b = this.harpoon.targetBody;
      if (b.kind === "girder") return { text: "GIRDER", cls: "girder" };
      if (b.polarity === "+") return { text: "+ POSITIVE", cls: "positive" };
      if (b.polarity === "-") return { text: "− NEGATIVE", cls: "negative" };
    }
    return { text: "STANDBY", cls: "neutral" };
  }

  getPerformanceGrade() {
    if (this.integrity >= 95 && this.peakTension < 85 && this.elapsed < 95) return "S";
    if (this.integrity >= 80 && this.peakTension < 100) return "A";
    if (this.integrity >= 55) return "B";
    return "C";
  }
}
