
// Factory background and decorative gear drawing.

import { WORLD_W, WORLD_H } from "./input.js";

export function drawFactoryBackground(ctx, t, resistance, gearSpinFactor) {
    // Industrial background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, "#0b1119");
    grad.addColorStop(0.65, "#101824");
    grad.addColorStop(1, "#090d14");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Soft, slowly breathing pools of ambient factory light.
    ctx.save();
    const lightPulse = 0.9 + Math.sin(t * 0.7) * 0.1;
    const ambientLights = [
        { x: WORLD_W * 0.22, y: WORLD_H * 0.18, radius: 250, color: "56, 189, 248" },
        { x: WORLD_W * 0.76, y: WORLD_H * 0.28, radius: 300, color: "251, 191, 36" },
        { x: WORLD_W * 0.5, y: WORLD_H * 0.82, radius: 280, color: "56, 189, 248" }
    ];
    for (const light of ambientLights) {
        const glow = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.radius);
        glow.addColorStop(0, `rgba(${light.color}, ${0.055 * lightPulse})`);
        glow.addColorStop(1, `rgba(${light.color}, 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(light.x - light.radius, light.y - light.radius, light.radius * 2, light.radius * 2);
    }
    ctx.restore();

    // Enhanced engineering grid
    ctx.save();

    // Fine grid lines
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

    // Major grid lines
    ctx.strokeStyle = "rgba(56, 189, 248, 0.12)";
    ctx.lineWidth = 1.5;

    for (let x = 200; x < WORLD_W; x += 200) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, WORLD_H);
        ctx.stroke();
    }

    for (let y = 200; y < WORLD_H; y += 200) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WORLD_W, y);
        ctx.stroke();
    }

    ctx.restore();

    // Background conveyor sections stay behind all interactive world objects.
    drawBackgroundConveyor(ctx, 72, 350, 250, 34, t, 1);
    drawBackgroundConveyor(ctx, 958, 570, 250, 34, t, -0.72);

    // Low intensity status lamps mounted along the factory structure.
    ctx.save();
    const warningLights = [
        { x: 430, y: 72, color: "239, 68, 68", phase: 0 },
        { x: 850, y: 72, color: "245, 158, 11", phase: 1.8 },
        { x: 1190, y: 330, color: "239, 68, 68", phase: 3.4 },
        { x: 90, y: 520, color: "245, 158, 11", phase: 5.1 }
    ];
    for (const light of warningLights) {
        const pulse = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t * 1.8 + light.phase));
        const glow = ctx.createRadialGradient(light.x, light.y, 1, light.x, light.y, 24);
        glow.addColorStop(0, `rgba(${light.color}, ${0.16 * pulse})`);
        glow.addColorStop(1, `rgba(${light.color}, 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(light.x - 24, light.y - 24, 48, 48);

        ctx.fillStyle = "#111923";
        ctx.fillRect(light.x - 7, light.y - 5, 14, 10);
        ctx.fillStyle = `rgba(${light.color}, ${0.55 + 0.3 * pulse})`;
        ctx.beginPath();
        ctx.arc(light.x, light.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // Quiet steam plumes rising from low-mounted factory vents.
    ctx.save();
    const steamVents = [
        { x: 360, y: WORLD_H - 24, phase: 0 },
        { x: 720, y: WORLD_H - 24, phase: 0.34 },
        { x: 1040, y: WORLD_H - 24, phase: 0.68 }
    ];
    for (const vent of steamVents) {
        ctx.fillStyle = "#182330";
        ctx.fillRect(vent.x - 18, vent.y, 36, 10);
        ctx.fillStyle = "#334155";
        ctx.fillRect(vent.x - 14, vent.y + 2, 28, 2);

        for (let i = 0; i < 4; i++) {
            const life = (t * 0.28 + vent.phase + i * 0.23) % 1;
            const drift = Math.sin(t * 1.1 + i * 1.7 + vent.phase * Math.PI * 2) * (4 + life * 8);
            const x = vent.x + drift;
            const y = vent.y - 8 - life * 76;
            const radius = 3 + (i % 3) * 1.2 + life * 5;
            const alpha = 0.12 * Math.sin(life * Math.PI);
            const steam = ctx.createRadialGradient(x, y, 0, x, y, radius);
            steam.addColorStop(0, `rgba(203, 213, 225, ${alpha})`);
            steam.addColorStop(1, "rgba(203, 213, 225, 0)");
            ctx.fillStyle = steam;
            ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }
    }
    ctx.restore();

    // Background steel trusses and decorative gears
    drawGear(ctx, 195, 195, 58, 12, t * (0.3 + gearSpinFactor * 0.6), "rgba(30, 41, 59, 0.7)");
    drawGear(ctx, 290, 265, 38, 9, -t * (0.45 + gearSpinFactor * 0.9), "rgba(30, 41, 59, 0.65)");
    drawGear(ctx, 1085, 190, 52, 11, -t * (0.28 + gearSpinFactor * 0.5), "rgba(30, 41, 59, 0.7)");
}

function drawBackgroundConveyor(ctx, x, y, width, height, t, direction) {
    ctx.save();
    ctx.fillStyle = "#111923";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 5);
    ctx.fill();
    ctx.stroke();

    // Keep the moving metal plates within the recessed belt track.
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 5, y + 5, width - 10, height - 10, 3);
    ctx.clip();
    ctx.fillStyle = "#202b38";
    ctx.fillRect(x + 5, y + 5, width - 10, height - 10);

    const plateWidth = 22;
    const spacing = 28;
    const offset = ((t * 30 * direction) % spacing + spacing) % spacing;
    for (let px = x + 5 - spacing + offset; px < x + width; px += spacing) {
        ctx.fillStyle = "#344252";
        ctx.fillRect(px, y + 7, plateWidth, height - 14);
        ctx.fillStyle = "rgba(203, 213, 225, 0.22)";
        ctx.fillRect(px + 2, y + 8, plateWidth - 4, 1.5);
        ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
        ctx.fillRect(px + plateWidth - 2, y + 7, 2, height - 14);
    }
    ctx.restore();

    // Polished guide rails and small end rollers.
    ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 4);
    ctx.lineTo(x + width - 8, y + 4);
    ctx.moveTo(x + 8, y + height - 4);
    ctx.lineTo(x + width - 8, y + height - 4);
    ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.arc(x + 10, y + height / 2, 3, 0, Math.PI * 2);
    ctx.arc(x + width - 10, y + height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// Draw an individual industrial gear
function drawGear(ctx, cx, cy, r, teeth, rot, color) {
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

        if (i === 0) {
            ctx.moveTo(px, py);
        } else {
            ctx.lineTo(px, py);
        }
    }

    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#0d141e";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
