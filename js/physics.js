// 2D Oriented Bounding Box (OBB) SAT physics engine, tether constraint,
// conveyor surface drive, polarity forces, and bridge stability solver.

export const GRAVITY = 620;

export function createBody(cfg) {
  const w = cfg.w;
  const h = cfg.h;
  const mass = cfg.mass ?? 1.0;
  const inertia = (mass * (w * w + h * h)) / 12;
  return {
    id: cfg.id,
    kind: cfg.kind || "block", // "block" | "girder"
    polarity: cfg.polarity || null, // "+" | "-" | null
    x: cfg.x,
    y: cfg.y,
    vx: cfg.vx || 0,
    vy: cfg.vy || 0,
    angle: cfg.angle || 0,
    omega: cfg.omega || 0,
    w,
    h,
    mass,
    invMass: 1 / mass,
    inertia,
    invInertia: 1 / inertia,
    restitution: cfg.restitution ?? 0.08,
    friction: cfg.friction ?? 0.55,
    anchors: cfg.anchors || [{ lx: 0, ly: -h * 0.42 }],
    isStableBridge: false,
    seatedGapId: null,
    lockedInSocket: false,
    socketId: null,
    destroyed: false,
  };
}

export function localToWorld(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return {
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  };
}

export function getOBBCorners(body) {
  const hw = body.w * 0.5;
  const hh = body.h * 0.5;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const ux = hw * c, uy = hw * s;
  const vx = -hh * s, vy = hh * c;
  return [
    { x: body.x - ux - vx, y: body.y - uy - vy },
    { x: body.x + ux - vx, y: body.y + uy - vy },
    { x: body.x + ux + vx, y: body.y + uy + vy },
    { x: body.x - ux + vx, y: body.y - uy + vy },
  ];
}

function getAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectCorners(corners, axis) {
  let min = corners[0].x * axis.x + corners[0].y * axis.y;
  let max = min;
  for (let i = 1; i < 4; i++) {
    const p = corners[i].x * axis.x + corners[i].y * axis.y;
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return { min, max };
}

function getSupportFace(corners, normal) {
  // Find edge whose outward normal is most aligned with `normal`
  let bestDot = -Infinity;
  let bestIdx = 0;
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    // Clockwise corners in screen space (y down) -> outward normal is (ey, -ex)
    const len = Math.hypot(ex, ey) || 1;
    const nx = ey / len;
    const ny = -ex / len;
    const d = nx * normal.x + ny * normal.y;
    if (d > bestDot) {
      bestDot = d;
      bestIdx = i;
    }
  }
  const p1 = corners[bestIdx];
  const p2 = corners[(bestIdx + 1) % 4];
  return [p1, p2];
}

function clipSegmentToLine(points, normal, offset) {
  const out = [];
  if (points.length < 2) return out;
  const d0 = points[0].x * normal.x + points[0].y * normal.y - offset;
  const d1 = points[1].x * normal.x + points[1].y * normal.y - offset;
  if (d0 >= 0) out.push(points[0]);
  if (d1 >= 0) out.push(points[1]);
  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1);
    out.push({
      x: points[0].x + t * (points[1].x - points[0].x),
      y: points[0].y + t * (points[1].y - points[0].y),
    });
  }
  return out;
}

// Returns manifold { normal (A -> B), depth, contacts: [{x, y, depth}] } or null
export function collideOBB(bodyA, bodyB) {
  const cornersA = getOBBCorners(bodyA);
  const cornersB = getOBBCorners(bodyB);
  const axesA = getAxes(bodyA);
  const axesB = getAxes(bodyB);
  const allAxes = [axesA[0], axesA[1], axesB[0], axesB[1]];

  let minOverlap = Infinity;
  let bestAxis = null;
  let refIsA = true;

  for (let i = 0; i < 4; i++) {
    const axis = allAxes[i];
    const pA = projectCorners(cornersA, axis);
    const pB = projectCorners(cornersB, axis);
    const overlap = Math.min(pA.max, pB.max) - Math.max(pA.min, pB.min);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = { x: axis.x, y: axis.y };
      refIsA = i < 2;
    }
  }

  // Ensure normal points from A -> B
  const dirX = bodyB.x - bodyA.x;
  const dirY = bodyB.y - bodyA.y;
  if (dirX * bestAxis.x + dirY * bestAxis.y < 0) {
    bestAxis.x = -bestAxis.x;
    bestAxis.y = -bestAxis.y;
  }

  const refCorners = refIsA ? cornersA : cornersB;
  const incCorners = refIsA ? cornersB : cornersA;
  const refNormal = refIsA ? bestAxis : { x: -bestAxis.x, y: -bestAxis.y };

  const refFace = getSupportFace(refCorners, refNormal);
  const incFace = getSupportFace(incCorners, { x: -refNormal.x, y: -refNormal.y });

  // Reference face tangent along refFace[0] -> refFace[1]
  const rx = refFace[1].x - refFace[0].x;
  const ry = refFace[1].y - refFace[0].y;
  const rLen = Math.hypot(rx, ry) || 1;
  const tx = rx / rLen;
  const ty = ry / rLen;

  const sideOffset0 = refFace[0].x * tx + refFace[0].y * ty;
  const sideOffset1 = -(refFace[1].x * tx + refFace[1].y * ty);

  let clipped = clipSegmentToLine(incFace, { x: tx, y: ty }, sideOffset0);
  if (clipped.length < 2) return null;
  clipped = clipSegmentToLine(clipped, { x: -tx, y: -ty }, sideOffset1);
  if (clipped.length < 2) return null;

  const refOffset = refFace[0].x * refNormal.x + refFace[0].y * refNormal.y;
  const contacts = [];
  for (const pt of clipped) {
    const sep = (pt.x * refNormal.x + pt.y * refNormal.y) - refOffset;
    if (sep <= 0.5) {
      contacts.push({
        x: pt.x,
        y: pt.y,
        depth: Math.max(0, -sep),
      });
    }
  }

  if (contacts.length === 0) {
    contacts.push({
      x: (clipped[0].x + clipped[1].x) * 0.5,
      y: (clipped[0].y + clipped[1].y) * 0.5,
      depth: minOverlap,
    });
  }

  return {
    normal: bestAxis,
    depth: minOverlap,
    contacts,
  };
}

function makeStaticProxy(rect) {
  return {
    x: rect.x + rect.w * 0.5,
    y: rect.y + rect.h * 0.5,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    w: rect.w,
    h: rect.h,
    mass: Infinity,
    invMass: 0,
    invInertia: 0,
    restitution: rect.restitution ?? 0.05,
    friction: rect.friction ?? 0.6,
    surfaceVx: rect.surfaceVx || 0,
  };
}

function resolveManifold(bodyA, bodyB, manifold, iterations = 3) {
  const n = manifold.normal;
  const tx = -n.y;
  const ty = n.x;
  const totalInvMass = bodyA.invMass + bodyB.invMass;
  if (totalInvMass === 0) return;

  const e = Math.min(bodyA.restitution, bodyB.restitution);
  const mu = Math.sqrt(bodyA.friction * bodyB.friction);
  const contacts = manifold.contacts;
  const count = contacts.length;

  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < count; i++) {
      const c = contacts[i];
      const rAx = c.x - bodyA.x;
      const rAy = c.y - bodyA.y;
      const rBx = c.x - bodyB.x;
      const rBy = c.y - bodyB.y;

      const topDriveA = n.y < -0.5 ? (bodyA.surfaceVx || 0) : 0;
      const topDriveB = n.y > 0.5 ? (bodyB.surfaceVx || 0) : 0;
      const vAx = bodyA.vx - bodyA.omega * rAy + topDriveA;
      const vAy = bodyA.vy + bodyA.omega * rAx;
      const vBx = bodyB.vx - bodyB.omega * rBy + topDriveB;
      const vBy = bodyB.vy + bodyB.omega * rBx;

      const rvx = vBx - vAx;
      const rvy = vBy - vAy;

      const velAlongNormal = rvx * n.x + rvy * n.y;
      if (velAlongNormal > 0) continue;

      const rACrossN = rAx * n.y - rAy * n.x;
      const rBCrossN = rBx * n.y - rBy * n.x;
      const denomN =
        totalInvMass +
        rACrossN * rACrossN * bodyA.invInertia +
        rBCrossN * rBCrossN * bodyB.invInertia;

      const bounce = Math.abs(velAlongNormal) > 45 ? e : 0;
      let jn = (-(1 + bounce) * velAlongNormal) / (denomN * count);
      jn = Math.max(0, jn);

      const impNx = jn * n.x;
      const impNy = jn * n.y;

      bodyA.vx -= impNx * bodyA.invMass;
      bodyA.vy -= impNy * bodyA.invMass;
      bodyA.omega -= (rAx * impNy - rAy * impNx) * bodyA.invInertia;

      bodyB.vx += impNx * bodyB.invMass;
      bodyB.vy += impNy * bodyB.invMass;
      bodyB.omega += (rBx * impNy - rBy * impNx) * bodyB.invInertia;

      // Tangential friction (includes conveyor belt surfaceVx)
      const vAx2 = bodyA.vx - bodyA.omega * rAy + topDriveA;
      const vAy2 = bodyA.vy + bodyA.omega * rAx;
      const vBx2 = bodyB.vx - bodyB.omega * rBy + topDriveB;
      const vBy2 = bodyB.vy + bodyB.omega * rBx;

      const rvx2 = vBx2 - vAx2;
      const rvy2 = vBy2 - vAy2;
      const velAlongTangent = rvx2 * tx + rvy2 * ty;

      const rACrossT = rAx * ty - rAy * tx;
      const rBCrossT = rBx * ty - rBy * tx;
      const denomT =
        totalInvMass +
        rACrossT * rACrossT * bodyA.invInertia +
        rBCrossT * rBCrossT * bodyB.invInertia;

      let jt = -velAlongTangent / (denomT * count);
      const maxJt = jn * mu;
      jt = Math.max(-maxJt, Math.min(maxJt, jt));

      const impTx = jt * tx;
      const impTy = jt * ty;

      bodyA.vx -= impTx * bodyA.invMass;
      bodyA.vy -= impTy * bodyA.invMass;
      bodyA.omega -= (rAx * impTy - rAy * impTx) * bodyA.invInertia;

      bodyB.vx += impTx * bodyB.invMass;
      bodyB.vy += impTy * bodyB.invMass;
      bodyB.omega += (rBx * impTy - rBy * impTx) * bodyB.invInertia;
    }
  }

  // Baumgarte positional correction to prevent sinking
  const slop = 0.25;
  const percent = 0.62;
  const corrMag = (Math.max(0, manifold.depth - slop) / totalInvMass) * percent;
  bodyA.x -= corrMag * bodyA.invMass * n.x;
  bodyA.y -= corrMag * bodyA.invMass * n.y;
  bodyB.x += corrMag * bodyB.invMass * n.x;
  bodyB.y += corrMag * bodyB.invMass * n.y;
}

export function stepPhysics({
  bodies,
  staticRects,
  conveyors,
  tether,
  gantryPos,
  bridgeGaps,
  polarityNodes,
  rheostatResistance,
  dt,
  onPolarityEvent,
}) {
  const subSteps = 4;
  const h = dt / subSteps;
  let peakStepTensionPct = 0;
  let currentDist = 0;

  // Surge multiplier from very low resistance (<35 Ohm)
  const surgeMult = 1 + Math.max(0, (35 - rheostatResistance) / 35) * 0.45;
  // Build static proxy list once per frame
  const staticProxies = [];
  for (const r of staticRects) {
    if (r.active === false) continue;
    staticProxies.push(makeStaticProxy(r));
  }
  for (const c of conveyors) {
    staticProxies.push(
      makeStaticProxy({
        x: c.x,
        y: c.y,
        w: c.w,
        h: c.h,
        friction: 0.92,
        restitution: 0.02,
        surfaceVx: c.effectiveVx || 0,
      })
    );
  }

  for (let step = 0; step < subSteps; step++) {
    // 1. Gravity + air drag + upright bias for girders on tether
    for (const b of bodies) {
      if (b.destroyed || b.lockedInSocket) continue;
      b.vy += GRAVITY * h;
      b.vx *= Math.pow(0.992, h * 60);
      b.vy *= Math.pow(0.996, h * 60);
      b.omega *= Math.pow(0.92, h * 60);
    }

    // 2. Polarity forces between blocks & polarity nodes
    applyPolarityForces(bodies, polarityNodes, rheostatResistance, h, onPolarityEvent);

    // 3. Tether unilateral spring-damper
    if (tether.attached && tether.body && !tether.body.destroyed && !tether.body.lockedInSocket) {
      const b = tether.body;
      const anchor = b.anchors[tether.anchorIndex || 0];
      const aw = localToWorld(b, anchor.lx, anchor.ly);
      const dx = gantryPos.x - aw.x;
      const dy = gantryPos.y - aw.y;
      const dist = Math.hypot(dx, dy) || 1;
      currentDist = dist;

      // Mild uprighting torque for suspended girders so they balance naturally
      if (b.kind === "girder") {
        b.omega += (-b.angle * 9.5 - b.omega * 1.4) * h;
      }

      if (dist > tether.restLength) {
        const stretch = dist - tether.restLength;
        const nx = dx / dist;
        const ny = dy / dist;
        const rx = aw.x - b.x;
        const ry = aw.y - b.y;
        const vax = b.vx - b.omega * ry;
        const vay = b.vy + b.omega * rx;
        const vRel = vax * nx + vay * ny;

        const kSpring = 105 * b.mass;
        const cDamp = 15 * b.mass;
        let force = kSpring * stretch - cDamp * vRel;
        force = Math.max(0, Math.min(force, 6500));

        const imp = force * h;
        b.vx += nx * imp * b.invMass;
        b.vy += ny * imp * b.invMass;
        b.omega += (rx * ny * imp - ry * nx * imp) * b.invInertia;

        // Rated safe capacity is ~2300 N * massFactor; girders are heavier
        const ratedLimit = b.kind === "girder" ? 2800 : 1900;
        const tensionPct = (force * surgeMult / ratedLimit) * 100;
        if (tensionPct > peakStepTensionPct) peakStepTensionPct = tensionPct;
      }
    }

    // 4. Integrate velocities -> positions
    for (const b of bodies) {
      if (b.destroyed || b.lockedInSocket) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.omega * h;
      // Keep angle normalized
      if (b.angle > Math.PI) b.angle -= Math.PI * 2;
      if (b.angle < -Math.PI) b.angle += Math.PI * 2;
    }

    // 5. Collisions: Dynamic vs Static & Conveyors
    for (const b of bodies) {
      if (b.destroyed || b.lockedInSocket) continue;
      for (const sp of staticProxies) {
        // Quick AABB reject
        const rad = Math.max(b.w, b.h) * 0.72;
        if (
          b.x + rad < sp.x - sp.w * 0.5 ||
          b.x - rad > sp.x + sp.w * 0.5 ||
          b.y + rad < sp.y - sp.h * 0.5 ||
          b.y - rad > sp.y + sp.h * 0.5
        ) {
          continue;
        }
        const m = collideOBB(sp, b);
        if (m) resolveManifold(sp, b, m, 3);
      }
    }

    // 6. Collisions: Dynamic vs Dynamic
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.destroyed) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.destroyed) continue;
        if (a.lockedInSocket && b.lockedInSocket) continue;
        const rad = (Math.max(a.w, a.h) + Math.max(b.w, b.h)) * 0.72;
        if (Math.abs(a.x - b.x) > rad || Math.abs(a.y - b.y) > rad) continue;
        const m = collideOBB(a, b);
        if (m) resolveManifold(a, b, m, 3);
      }
    }

    // 7. Bridge stability detection & pier-seating lock assist
    updateBridgeStability(bodies, bridgeGaps, tether, rheostatResistance, h);
  }

  return {
    tensionPct: peakStepTensionPct,
    cableDistance: currentDist,
  };
}

function applyPolarityForces(bodies, polarityNodes, resistance, h, onPolarityEvent) {
  // Current factor modulates electromagnetic field strength
  const fieldScale = Math.max(0.35, Math.min(1.5, 55 / Math.max(15, resistance)));

  // Block <-> Polarity Node (Sockets & Repulsor Pylons)
  for (const b of bodies) {
    if (b.destroyed || b.lockedInSocket || !b.polarity) continue;
    for (const node of polarityNodes) {
      if (node.occupied) continue;
      const dx = node.x - b.x;
      const dy = node.y - b.y;
      const dist = Math.hypot(dx, dy) || 1;
      const radius = node.radius || 110;
      if (dist > radius) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const opposite = b.polarity !== node.polarity;

      if (opposite && node.kind === "socket") {
        // Gentle attraction toward opposite receptor socket
        const strength = (1 - dist / radius) * 520 * fieldScale;
        b.vx += nx * strength * h * b.invMass;
        b.vy += ny * strength * h * b.invMass;
      } else if (!opposite) {
        // Same-polarity repulsion!
        const triggerDist = node.kind === "repulsor" ? radius : 74;
        if (dist < triggerDist) {
          const push = (1 - dist / triggerDist) * 1450 * fieldScale + 420;
          b.vx -= nx * push * h * b.invMass;
          b.vy -= ny * push * h * b.invMass - 110 * h;
          if (onPolarityEvent) {
            onPolarityEvent({
              type: "repel",
              x: (b.x + node.x) * 0.5,
              y: (b.y + node.y) * 0.5,
              key: `${b.id}:${node.id}`,
              damage: node.kind === "repulsor" ? 16 : 14,
            });
          }
        }
      }
    }
  }

  // Block <-> Block polarity interactions
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.destroyed || a.lockedInSocket || !a.polarity) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      if (b.destroyed || b.lockedInSocket || !b.polarity) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 98) continue;

      const nx = dx / dist;
      const ny = dy / dist;

      if (a.polarity === b.polarity) {
        const push = (1 - dist / 98) * 1100 * fieldScale + 260;
        a.vx -= nx * push * h * a.invMass;
        a.vy -= ny * push * h * a.invMass;
        b.vx += nx * push * h * b.invMass;
        b.vy += ny * push * h * b.invMass;
        if (dist < 64 && onPolarityEvent) {
          onPolarityEvent({
            type: "repel",
            x: (a.x + b.x) * 0.5,
            y: (a.y + b.y) * 0.5,
            key: `${a.id}:${b.id}`,
            damage: 12,
          });
        }
      } else {
        // Opposite polarity blocks attract smoothly when close
        const pull = (1 - dist / 98) * 260 * fieldScale;
        a.vx += nx * pull * h * a.invMass;
        a.vy += ny * pull * h * a.invMass;
        b.vx -= nx * pull * h * b.invMass;
        b.vy -= ny * pull * h * b.invMass;
      }
    }
  }
}

function updateBridgeStability(bodies, bridgeGaps, tether, resistance, h) {
  for (const b of bodies) {
    if (b.kind !== "girder" || b.destroyed) continue;
    let matchedGap = null;
    const corners = getOBBCorners(b);
    let minX = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const c of corners) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y > maxY) maxY = c.y;
    }

    const activelyTethered = tether.attached && tether.body === b;

    for (const gap of bridgeGaps) {
      const coversLeft = minX <= gap.leftPierX + 8;
      const coversRight = maxX >= gap.rightPierX - 8;
      const nearSeatY = Math.abs(maxY - gap.seatY) < 16;
      const levelTilt = Math.abs(b.angle) < 0.14;
      const calmSpeed = Math.hypot(b.vx, b.vy) < 85 && Math.abs(b.omega) < 1.2;

      if (coversLeft && coversRight && nearSeatY && levelTilt && calmSpeed && !activelyTethered) {
        matchedGap = gap;
        break;
      }
    }

    if (matchedGap) {
      b.isStableBridge = true;
      b.seatedGapId = matchedGap.id;
      // Magnetic pier clamp strength scales when circuit current is healthy (R <= 75 Ohm)
      const clampFactor = resistance <= 80 ? 1.0 : 0.45;
      b.vx *= Math.pow(1 - 0.18 * clampFactor, h * 60);
      b.omega *= Math.pow(1 - 0.35 * clampFactor, h * 60);
      b.angle += -b.angle * 6.5 * clampFactor * h;
    } else {
      b.isStableBridge = false;
      b.seatedGapId = null;
    }
  }
}
