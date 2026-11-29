// Ember & Tide: Elemental Clash — pure physics helpers.
// One job: positions, stage bounds, body separation and hitbox overlap.
// No game state lives here; every function is a pure calculation so the
// fighter and match code can be tested by reading it alone.

import { STAGE_LEFT, STAGE_RIGHT, GROUND_Y, GRAVITY } from './config.js';

// Keep a fighter inside the stage horizontally.
export function clampToStage(x, halfWidth) {
  return Math.max(STAGE_LEFT + halfWidth, Math.min(STAGE_RIGHT - halfWidth, x));
}

// One step of gravity for a jumping fighter. Mutates the passed body.
export function applyGravity(body, jumpVel) {
  if (body.y < GROUND_Y || body.vy !== 0) {
    body.vy += GRAVITY;
    body.y += body.vy;
    if (body.y >= GROUND_Y) {
      body.y = GROUND_Y;
      body.vy = 0;
      body.onGround = true;
    } else {
      body.onGround = false;
    }
  }
  return body;
}

// Push two overlapping fighters apart so their bodies never interpenetrate.
// The fighter being pushed less is the one moving into the other; here both
// share the push equally, which keeps corner play honest.
export function separateBodies(a, b) {
  const minGap = (a.width + b.width) / 2 - 4;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  a.x = clampToStage(a.x - push * dir, a.width / 2);
  b.x = clampToStage(b.x + push * dir, b.width / 2);
}

// Axis-aligned box overlap test. Boxes are {x, y, w, h} with x/y the centre.
export function boxesOverlap(a, b) {
  return (
    Math.abs(a.x - b.x) * 2 < a.w + b.w &&
    Math.abs(a.y - b.y) * 2 < a.h + b.h
  );
}

// The melee hitbox of an attack: a box reaching out from the attacker's
// front edge for `range` pixels, centred on the fighter's torso height.
export function attackBox(attacker, range) {
  const front = attacker.x + attacker.facing * (attacker.width / 2);
  return {
    x: front + attacker.facing * (range / 2),
    y: attacker.y - attacker.height * 0.55,
    w: range,
    h: attacker.height * 0.7,
  };
}

// A fighter's body box, used for receiving hits and projectiles.
export function bodyBox(fighter) {
  const h = fighter.state === 'crouch' ? fighter.crouchHeight : fighter.height;
  return { x: fighter.x, y: fighter.y - h / 2, w: fighter.width, h };
}
