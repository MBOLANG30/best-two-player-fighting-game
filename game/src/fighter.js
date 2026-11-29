// Ember & Tide: Elemental Clash — the fighter state machine.
// One job: one fighter's states (idle / walk / jump / block / attack /
// hitstun / blockstun / ko / win), its movement, and taking hits. It knows
// nothing about rounds, the timer or the other fighter's input — the match
// loop in match.js owns those and calls this once per frame.
//
// Attack timing comes from moves.js. A hit is resolved by the match loop:
// while an attack is in its active frames the loop tests the attack box
// against the opponent's body box and calls takeHit() once per swing.

import { FIGHTERS, GRAVITY, GROUND_Y } from './config.js';
import { moveStats } from './moves.js';
import { clampToStage, applyGravity } from './physics.js';

export class Fighter {
  constructor(fighterId, side) {
    this.def = FIGHTERS[fighterId];
    this.side = side; // 1 = left player, 2 = right player
    this.name = this.def.name;
    this.color = this.def.color;
    this.dark = this.def.dark;
    this.accent = this.def.accent;
    this.glow = this.def.glow;
    this.width = this.def.width;
    this.height = this.def.height;
    this.crouchHeight = this.def.crouchHeight;
    this.walkSpeed = this.def.walkSpeed;
    this.jumpVel = this.def.jumpVel;
    this.reset(side === 1 ? 420 : 860, side === 1 ? 1 : -1);
    this.wins = 0;
    this.specialCooldown = 0;
    this.combo = 0; // consecutive hits landed by this fighter, reset on whiff
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vy = 0;
    this.onGround = true;
    this.facing = facing;
    this.hp = 100;
    this.state = 'idle';
    this.stateTime = 0;
    this.stunFrames = 0;
    this.attack = null; // active move stats, while state === 'attack'
    this.attackHasHit = false;
    this.projectileSpawned = false;
    this.blocking = false;
  }

  get busy() {
    return this.state === 'attack' || this.state === 'hitstun' || this.state === 'blockstun' || this.state === 'ko';
  }

  get canAct() {
    return !this.busy && this.state !== 'win';
  }

  get crouching() {
    return this.state === 'block';
  }

  // Begin a move. Returns the move stats, or null when the fighter cannot
  // start it (busy, airborne, or the special is still on cooldown).
  startAttack(moveId) {
    if (!this.canAct) return null;
    if (this.state === 'jump') return null;
    if (moveId === 'special' && this.specialCooldown > 0) return null;
    const stats = moveStats(this.def, moveId);
    this.attack = stats;
    this.attackHasHit = false;
    this.projectileSpawned = false;
    this.state = 'attack';
    this.stateTime = 0;
    this.blocking = false;
    if (moveId === 'special') this.specialCooldown = stats.cooldown;
    return stats;
  }

  // Resolve a landed blow. Returns { blocked, damage, ko }.
  // `blocked` is true only when this fighter is holding block and facing
  // the attacker: then only chip damage lands and the stun is shorter.
  takeHit(stats, attacker) {
    const blocked = this.state === 'block' && this.facing === -attacker.facing;
    if (blocked) {
      this.hp = Math.max(0, this.hp - stats.chip);
      this.state = 'blockstun';
      this.stateTime = 0;
      this.stunFrames = stats.blockstun;
      this.x = clampToStage(this.x + attacker.facing * stats.push * 0.6, this.width / 2);
      return { blocked: true, damage: stats.chip, ko: false };
    }
    this.hp = Math.max(0, this.hp - stats.damage);
    this.attack = null; // a clean hit interrupts whatever this fighter was doing
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateTime = 0;
      this.vy = -7; // knocked off the ground on the KO blow
      this.onGround = false;
      return { blocked: false, damage: stats.damage, ko: true };
    }
    this.state = 'hitstun';
    this.stateTime = 0;
    this.stunFrames = stats.hitstun;
    this.x = clampToStage(this.x + attacker.facing * stats.push, this.width / 2);
    return { blocked: false, damage: stats.damage, ko: false };
  }

  // One frame of behaviour. `intent` is this fighter's input for the frame
  // (see input.js); `jumpPressed` is the edge-triggered jump. Returns a list
  // of events for the match loop: 'specialSpawn' on the frame the
  // projectile leaves the fighter's hands.
  update(intent, jumpPressed) {
    const events = [];
    this.stateTime += 1;
    if (this.specialCooldown > 0) this.specialCooldown -= 1;

    if (this.state === 'ko' || this.state === 'win') {
      applyGravity(this, this.jumpVel);
      this.x = clampToStage(this.x, this.width / 2);
      return events;
    }

    if (this.state === 'hitstun' || this.state === 'blockstun') {
      if (this.stateTime >= this.stunFrames) {
        this.state = 'idle';
        this.stateTime = 0;
      }
      applyGravity(this, this.jumpVel);
      this.x = clampToStage(this.x, this.width / 2);
      return events;
    }

    if (this.state === 'attack') {
      const a = this.attack;
      const frame = this.stateTime;
      if (a.id === 'special' && !this.projectileSpawned && frame >= a.startup) {
        this.projectileSpawned = true;
        events.push({ type: 'specialSpawn', stats: a });
      }
      if (frame >= a.startup + a.active + a.recovery) {
        this.state = 'idle';
        this.stateTime = 0;
        this.attack = null;
      }
      applyGravity(this, this.jumpVel);
      this.x = clampToStage(this.x, this.width / 2);
      return events;
    }

    // Free states: idle / walk / jump / block.
    if (!this.onGround) {
      this.state = 'jump';
      if (intent.left) this.x -= this.walkSpeed * 0.6;
      if (intent.right) this.x += this.walkSpeed * 0.6;
      applyGravity(this, this.jumpVel);
      this.x = clampToStage(this.x, this.width / 2);
      return events;
    }

    if (intent.block) {
      this.state = 'block';
      this.blocking = true;
    } else {
      this.blocking = false;
      if (intent.left || intent.right) {
        this.state = 'walk';
        const dir = intent.left ? -1 : 1;
        this.x += dir * this.walkSpeed;
      } else {
        this.state = 'idle';
      }
      if (jumpPressed) {
        this.vy = this.jumpVel;
        this.onGround = false;
        this.state = 'jump';
      }
    }
    applyGravity(this, this.jumpVel);
    this.x = clampToStage(this.x, this.width / 2);
    return events;
  }

  // Is the current attack inside its active frames right now?
  get attackIsActive() {
    if (this.state !== 'attack' || !this.attack) return false;
    const f = this.stateTime;
    return f >= this.attack.startup && f < this.attack.startup + this.attack.active;
  }

  // Fraction of the special cooldown remaining, 0..1 (0 = ready).
  get specialReadyFraction() {
    if (!this.attack || this.attack.id !== 'special') return this.specialCooldown > 0 ? 1 - this.specialCooldown / 180 : 0;
    return 1;
  }
}
