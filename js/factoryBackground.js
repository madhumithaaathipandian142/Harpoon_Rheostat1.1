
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

    // Background steel trusses and decorative gears
    drawGear(ctx, 195, 195, 58, 12, t * (0.3 + gearSpinFactor * 0.6), "rgba(30, 41, 59, 0.7)");
    drawGear(ctx, 290, 265, 38, 9, -t * (0.45 + gearSpinFactor * 0.9), "rgba(30, 41, 59, 0.65)");
    drawGear(ctx, 1085, 190, 52, 11, -t * (0.28 + gearSpinFactor * 0.5), "rgba(30, 41, 59, 0.7)");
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
