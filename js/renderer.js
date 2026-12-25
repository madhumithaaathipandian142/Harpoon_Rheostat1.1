// Industrial HTML5 Canvas 2D renderer for HARPOON RHEOSTAT.

import { WORLD_W, WORLD_H } from "./input.js";
import { localToWorld } from "./physics.js";

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.menuTime = 0;
  }

  resizeForDisplay() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const wrap = this.canvas.parentElement;
    if (!wrap) return;
    const availW = Math.max(320, wrap.clientWidth);
    const availH = Math.max(180, wrap.clientHeight);
    const scale = Math.min(availW / WORLD_W, availH / WORLD_H);
    const cssW = Math.floor(WORLD_W * scale);
    const cssH = Math.floor(WORLD_H * scale);

    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    const targetW = Math.floor(cssW * dpr);
    const targetH = Math.floor(cssH * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(targetW / WORLD_W, 0, 0, targetH / WORLD_H, 0, 0);
  }

  renderMenuBackdrop(dt) {
    this.menuTime += dt;
    const ctx = this.ctx;
    this._drawFactoryBackground(ctx, this.menuTime, 55, 0.4);

    // Decorative swinging tether & glowing blocks on menu canvas
    const sway = Math.sin(this.menuTime * 1.1) * 90;
    ctx.save();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(WORLD_W * 0.5, 58);
    ctx.quadraticCurveTo(WORLD_W * 0.5 + sway * 0.4, 240, WORLD_W * 0.5 + sway, 380);
    ctx.stroke();

    ctx.fillStyle = "#ea580c";
    ctx.strokeStyle = "#fed7aa";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(WORLD_W * 0.5 + sway - 28, 380, 56, 56, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 28px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("+", WORLD_W * 0.5 + sway, 409);
    ctx.restore();
  }

  render(sim, input, dt) {
    const ctx = this.ctx;
    const t = sim.elapsed || 0;
    const beltAvg =
      sim.conveyors.length > 0
        ? sim.conveyors.reduce((acc, c) => acc + Math.abs(c.effectiveVx), 0) / sim.conveyors.length
        : 0;

    this._drawFactoryBackground(ctx, t, sim.resistance, beltAvg / 180);
    this._drawRheostatCoilBank(ctx, sim.resistance, sim.coilHeat, t);
    this._drawHazards(ctx, sim.hazards, t);
    this._drawBridgeBlueprints(ctx, sim.bridgeGaps, t);
    this._drawStaticWorld(ctx, sim.staticRects);
    this._drawGates(ctx, sim.gates, t);
    this._drawConveyors(ctx, sim.conveyors, sim.activeBank, sim.level?.bankCount || 1);
    this._drawPolarityNodes(ctx, sim.polarityNodes, t);
    this._drawBodies(ctx, sim.bodies, sim, t);
    this._drawGantryAndHarpoon(ctx, sim, input, t);
    this._drawParticles(ctx, sim.particles);
    this._drawFloatingTexts(ctx, sim.floatingTexts);
  }

  _drawFactoryBackground(ctx, t, resistance, gearSpinFactor) {
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, "#0b1119");
    grad.addColorStop(0.65, "#101824");
    grad.addColorStop(1, "#090d14");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle engineering grid
    ctx.strokeStyle = "rgba(56, 189, 248, 0.045)";
    ctx.lineWidth = 1;
    for (let x = 40; x < WORLD_W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let y = 40; y < WORLD_H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }

    // Background steel trusses & gears
    this._drawGear(ctx, 195, 195, 58, 12, t * (0.3 + gearSpinFactor * 0.6), "rgba(30, 41, 59, 0.7)");
    this._drawGear(ctx, 290, 265, 38, 9, -t * (0.45 + gearSpinFactor * 0.9), "rgba(30, 41, 59, 0.65)");
    this._drawGear(ctx, 1085, 190, 52, 11, -t * (0.28 + gearSpinFactor * 0.5), "rgba(30, 41, 59, 0.7)");
  }

  _drawGear(ctx, cx, cy, r, teeth, rot, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i * Math.PI) / teeth;
      const rad = i % 2 === 0 ? r : r - 10;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0d141e";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawRheostatCoilBank(ctx, resistance, coilHeat, t) {
    // Visual wall-mounted electrical rheostat panel at top-left background
    const x = 62, y = 84, w = 132, h = 54;
    ctx.save();
    ctx.fillStyle = "#111924";
    ctx.strokeStyle = coilHeat > 60 ? "#ef4444" : "#334155";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 9px monospace";
    ctx.fillText("RHEOSTAT COIL", x + 8, y + 14);

    // Glowing zigzag resistor coil
    const heatNorm = Math.max(0, Math.min(1, (65 - resistance) / 55));
    const pulse = 0.75 + 0.25 * Math.sin(t * 7);
    const coilColor =
      resistance <= 25
        ? `rgba(248, 113, 113, ${pulse})`
        : resistance <= 55
        ? `rgba(251, 191, 36, ${0.7 + heatNorm * 0.3})`
        : "rgba(56, 189, 248, 0.65)";

    ctx.strokeStyle = coilColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const px = x + 12 + i * 10.5;
      const py = y + 34 + (i % 2 === 0 ? -8 : 8);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Slider wiper position reflecting resistance
    const sliderX = x + 12 + ((resistance - 10) / 90) * 105;
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(sliderX - 3, y + 19, 6, 30);
    ctx.restore();
  }

  _drawHazards(ctx, hazards, t) {
    for (const hz of hazards) {
      const grad = ctx.createLinearGradient(0, hz.y, 0, hz.y + hz.h);
      grad.addColorStop(0, "rgba(239, 68, 68, 0.08)");
      grad.addColorStop(0.45, "rgba(239, 68, 68, 0.38)");
      grad.addColorStop(1, "rgba(153, 27, 27, 0.85)");
      ctx.fillStyle = grad;
      ctx.fillRect(hz.x, hz.y, hz.w, hz.h);

      // Animated electric plasma waves
      ctx.strokeStyle = "rgba(252, 165, 165, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let px = hz.x; px <= hz.x + hz.w; px += 12) {
        const py = hz.y + 24 + Math.sin(px * 0.08 + t * 8) * 5;
        if (px === hz.x) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.fillStyle = "#fecaca";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`⚠ ${hz.label}`, hz.x + hz.w * 0.5, hz.y + hz.h - 14);
    }
  }

  _drawBridgeBlueprints(ctx, bridgeGaps, t) {
    for (const gap of bridgeGaps) {
      const bx = gap.blueprintX - gap.blueprintW * 0.5;
      const by = gap.seatY - 20;
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2;
      if (gap.satisfied) {
        ctx.strokeStyle = "rgba(74, 222, 128, 0.8)";
        ctx.fillStyle = "rgba(34, 197, 94, 0.1)";
      } else {
        const alpha = 0.45 + 0.25 * Math.sin(t * 3.5);
        ctx.strokeStyle = `rgba(251, 191, 36, ${alpha})`;
        ctx.fillStyle = "rgba(245, 158, 11, 0.06)";
      }
      ctx.fillRect(bx, by, gap.blueprintW, 20);
      ctx.strokeRect(bx, by, gap.blueprintW, 20);
      ctx.setLineDash([]);

      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = gap.satisfied ? "#4ade80" : "#fbbf24";
      ctx.fillText(
        gap.satisfied ? "✓ STABLE BRIDGE" : "BRIDGE SPAN ZONE",
        gap.blueprintX,
        by - 8
      );
      ctx.restore();
    }
  }

  _drawStaticWorld(ctx, staticRects) {
    for (const r of staticRects) {
      if (r.active === false || r.style === "gate") continue;

      if (r.style === "pier") {
        ctx.fillStyle = "#1f2b3a";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        // Hazard yellow-black pier seat stripe
        ctx.fillStyle = "#eab308";
        ctx.fillRect(r.x, r.y, r.w, 6);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      } else if (r.style === "shelf") {
        ctx.fillStyle = "#263445";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = "#475569";
        ctx.fillRect(r.x, r.y, r.w, 4);
      } else if (r.style === "bumper") {
        ctx.fillStyle = "#334155";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(r.x, r.y, r.w, 4);
      } else if (r.style === "pylon") {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = "#ea580c";
        ctx.lineWidth = 2;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      } else {
        ctx.fillStyle = "#182230";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = "#2b3a4f";
        ctx.fillRect(r.x, r.y, r.w, 4);
      }
    }
  }

  _drawGates(ctx, gates, t) {
    for (const g of gates) {
      ctx.save();
      if (g.isOpen) {
        ctx.strokeStyle = "rgba(74, 222, 128, 0.45)";
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(g.x, g.y, g.w, g.h);
        ctx.setLineDash([]);
        ctx.fillStyle = "#4ade80";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.fillText("OPEN", g.x + g.w * 0.5, g.y - 8);
      } else {
        ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.strokeStyle = "#f87171";
        ctx.lineWidth = 2;
        ctx.strokeRect(g.x, g.y, g.w, g.h);
        // Laser bars
        for (let py = g.y + 10; py < g.y + g.h - 6; py += 18) {
          ctx.fillStyle = `rgba(248, 113, 113, ${0.55 + 0.4 * Math.sin(t * 10 + py)})`;
          ctx.fillRect(g.x + 3, py, g.w - 6, 4);
        }
        ctx.fillStyle = "#fca5a5";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.fillText(g.label, g.x + g.w * 0.5, g.y - 8);
      }
      ctx.restore();
    }
  }

  _drawConveyors(ctx, conveyors, activeBank, bankCount) {
    for (const c of conveyors) {
      const isSelectedBank = bankCount > 1 && c.bank === activeBank;
      ctx.save();
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = isSelectedBank ? "#38bdf8" : "#475569";
      ctx.lineWidth = isSelectedBank ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, c.h, 7);
      ctx.fill();
      ctx.stroke();

      // Animated directional chevrons
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(c.x + 2, c.y + 1, c.w - 4, c.h - 2, 6);
      ctx.clip();

      const speed = c.effectiveVx || 0;
      const dir = speed >= 0 ? 1 : -1;
      const active = Math.abs(speed) > 2;
      ctx.strokeStyle = active ? "#38bdf8" : "#64748b";
      ctx.lineWidth = 2;
      const offset = ((c.phase % 28) + 28) % 28;
      for (let px = c.x - 28 + offset; px < c.x + c.w + 28; px += 28) {
        const cy = c.y + c.h * 0.5;
        ctx.beginPath();
        ctx.moveTo(px - 4 * dir, cy - 4);
        ctx.lineTo(px + 3 * dir, cy);
        ctx.lineTo(px - 4 * dir, cy + 4);
        ctx.stroke();
      }
      ctx.restore();

      // Rollers at ends
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.arc(c.x + 7, c.y + c.h * 0.5, 4, 0, Math.PI * 2);
      ctx.arc(c.x + c.w - 7, c.y + c.h * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();

      if (bankCount > 1) {
        ctx.fillStyle = isSelectedBank ? "#38bdf8" : "#94a3b8";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "left";
        ctx.fillText(`BANK ${c.bank + 1}`, c.x + 8, c.y + c.h + 14);
      }
      ctx.restore();
    }
  }

  _drawPolarityNodes(ctx, nodes, t) {
    for (const node of nodes) {
      const isPos = node.polarity === "+";
      const mainColor = isPos ? "#fb923c" : "#38bdf8";
      const bgColor = isPos ? "rgba(234, 88, 12, 0.16)" : "rgba(2, 132, 199, 0.16)";

      ctx.save();
      if (node.kind === "repulsor") {
        // Pulsing danger field
        const pulse = 0.12 + 0.08 * Math.sin(t * 5);
        ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
        ctx.strokeStyle = "rgba(251, 146, 60, 0.45)";
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#ea580c";
        ctx.strokeStyle = "#fed7aa";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 18px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("+", node.x, node.y + 1);
        ctx.font = "bold 10px monospace";
        ctx.fillStyle = "#fdba74";
        ctx.fillText(node.label, node.x, node.y + 30);
      } else {
        // Goal Receptor Socket
        ctx.fillStyle = node.occupied ? "rgba(34, 197, 94, 0.22)" : bgColor;
        ctx.strokeStyle = node.occupied ? "#4ade80" : mainColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(node.x - 28, node.y - 28, 56, 56, 8);
        ctx.fill();
        ctx.stroke();

        // Expected polarity hint
        const expects = isPos ? "−" : "+";
        ctx.fillStyle = node.occupied ? "#4ade80" : mainColor;
        ctx.font = "bold 20px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(node.occupied ? "✓" : node.polarity, node.x, node.y - 2);

        ctx.font = "bold 10px monospace";
        ctx.fillStyle = node.occupied ? "#86efac" : "#cbd5e1";
        ctx.fillText(
          node.occupied ? "LINKED" : `NEEDS (${expects})`,
          node.x,
          node.y - 38
        );
      }
      ctx.restore();
    }
  }

  _drawBodies(ctx, bodies, sim, t) {
    const tutStep = sim.level?.hasTutorial ? sim.tutorialStep : -1;

    for (const b of bodies) {
      if (b.destroyed) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      if (b.kind === "girder") {
        // Steel Truss Bridge Girder
        ctx.fillStyle = b.isStableBridge ? "#1e3a2f" : "#334155";
        ctx.strokeStyle = b.isStableBridge ? "#4ade80" : "#94a3b8";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h, 4);
        ctx.fill();
        ctx.stroke();

        // Top non-slip roller deck highlight
        ctx.fillStyle = b.isStableBridge ? "#22c55e" : "#cbd5e1";
        ctx.fillRect(-b.w * 0.5 + 3, -b.h * 0.5 + 1, b.w - 6, 3);

        // Truss ribs
        ctx.strokeStyle = b.isStableBridge ? "#86efac" : "#64748b";
        ctx.lineWidth = 1.5;
        for (let rx = -b.w * 0.42; rx <= b.w * 0.42; rx += 26) {
          ctx.beginPath();
          ctx.moveTo(rx, -b.h * 0.35);
          ctx.lineTo(rx + 12, b.h * 0.35);
          ctx.stroke();
        }
      } else {
        // Polarity Block (+ or -)
        const isPos = b.polarity === "+";
        ctx.fillStyle = isPos ? "#c2410c" : "#0369a1";
        ctx.strokeStyle = b.lockedInSocket
          ? "#4ade80"
          : isPos
          ? "#fed7aa"
          : "#bae6fd";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h, 7);
        ctx.fill();
        ctx.stroke();

        // Inner bevel
        ctx.fillStyle = isPos ? "#ea580c" : "#0284c7";
        ctx.fillRect(-b.w * 0.34, -b.h * 0.34, b.w * 0.68, b.h * 0.68);

        // Big crisp polarity sign
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 26px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.polarity, 0, 2);
      }
      ctx.restore();

      // Anchor Ring drawn in world space
      if (!b.lockedInSocket) {
        for (const a of b.anchors) {
          const aw = localToWorld(b, a.lx, a.ly);
          const isTargetTutorial = tutStep === 0 && b.id === "girder1";
          const pulseR = isTargetTutorial ? 13 + Math.sin(t * 7) * 3 : 9;
          ctx.save();
          if (isTargetTutorial) {
            ctx.strokeStyle = "rgba(251, 191, 36, 0.7)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(aw.x, aw.y, pulseR + 5, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = "#0f172a";
          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(aw.x, aw.y, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  _drawGantryAndHarpoon(ctx, sim, input, t) {
    const railY = sim.level.gantryY;
    const docks = sim.level.docks;

    // Overhead rail track
    ctx.fillStyle = "#334155";
    ctx.fillRect(60, railY - 7, WORLD_W - 120, 8);

    // Clickable Gantry Docks
    for (let i = 0; i < docks.length; i++) {
      const d = docks[i];
      const active = sim.gantry.dockIdx === i;
      const hovered = Math.hypot(input.mouseWorld.x - d.x, input.mouseWorld.y - railY) <= 26;
      ctx.save();
      ctx.fillStyle = active ? "#f59e0b" : hovered ? "#38bdf8" : "#1e293b";
      ctx.strokeStyle = active ? "#fef08a" : "#64748b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(d.x, railY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? "#fef08a" : "#94a3b8";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(d.label, d.x, railY + 23);
      ctx.restore();
    }

    // Aim sightline when idle
    if (sim.harpoon.state === "idle") {
      const dx = input.mouseWorld.x - sim.gantry.x;
      const dy = input.mouseWorld.y - sim.gantry.y;
      const dist = Math.hypot(dx, dy) || 1;
      const aimLen = Math.min(dist, 650);
      const ax = sim.gantry.x + (dx / dist) * aimLen;
      const ay = sim.gantry.y + (dy / dist) * aimLen;

      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.38)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sim.gantry.x, sim.gantry.y);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Tether Cable
    if (sim.harpoon.state !== "idle") {
      const gx = sim.gantry.x;
      const gy = sim.gantry.y;
      const hx = sim.harpoon.x;
      const hy = sim.harpoon.y;
      const dist = Math.hypot(hx - gx, hy - gy);
      const slack =
        sim.harpoon.state === "attached"
          ? Math.max(0, sim.harpoon.restLength - dist)
          : 0;

      const tension = sim.cableTensionPct;
      const cableColor =
        tension >= 90 ? "#ef4444" : tension >= 65 ? "#fbbf24" : "#38bdf8";

      ctx.save();
      ctx.strokeStyle = cableColor;
      ctx.lineWidth = tension >= 85 ? 3.5 : 2.6;

      // Subtle vibration if high tension
      const vib =
        tension >= 75 ? Math.sin(t * 55) * ((tension - 70) * 0.08) : 0;

      ctx.beginPath();
      ctx.moveTo(gx, gy);
      const mx = (gx + hx) * 0.5 + vib;
      const my = (gy + hy) * 0.5 + Math.min(75, slack * 0.45);
      ctx.quadraticCurveTo(mx, my, hx, hy);
      ctx.stroke();

      // Harpoon claw tip
      const angle = Math.atan2(hy - gy, hx - gx);
      ctx.translate(hx, hy);
      ctx.rotate(angle);
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Winch Turret Carriage
    const aimAngle = Math.atan2(input.mouseWorld.y - railY, input.mouseWorld.x - sim.gantry.x);
    ctx.save();
    ctx.translate(sim.gantry.x, railY);
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-22, -10, 44, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Turret barrel
    ctx.rotate(aimAngle);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, -4, 24, 8);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(18, -5, 6, 10);
    ctx.restore();
  }

  _drawParticles(ctx, particles) {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawFloatingTexts(ctx, texts) {
    ctx.save();
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    for (const ft of texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }
}
