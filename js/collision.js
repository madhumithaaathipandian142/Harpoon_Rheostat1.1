// OBB collision geometry and impulse response helpers.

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

export function makeStaticProxy(rect) {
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

export function resolveManifold(bodyA, bodyB, manifold, iterations = 3) {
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
