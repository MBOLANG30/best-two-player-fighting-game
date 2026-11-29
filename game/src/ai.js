// Ember & Tide: Elemental Clash — the CPU opponent (vs CPU mode only).
// One job: drive player 2 with simple, readable fighting-game behaviour:
// close the distance, strike when in range, block sometimes when the
// opponent winds up, jump occasionally. It is a bonus mode — the 2-player
// local match is the game; this file never touches human input.

export class CpuDriver {
  constructor() {
    this.thinkTimer = 0;
    this.plan = 'approach'; // approach | attack | block | retreat
    this.planTimer = 0;
    this.aggression = 0.55; // 0..1, how often it attacks instead of blocking
  }

  // Decide this frame's intent for the CPU fighter, given both fighters.
  // Returns an intent object in the same shape input.js produces, plus a
  // `jump` edge flag the caller reads separately.
  decide(me, foe) {
    this.thinkTimer -= 1;
    this.planTimer -= 1;
    const intent = { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };
    const dist = Math.abs(foe.x - me.x);
    const dirToFoe = foe.x > me.x ? 1 : -1;

    if (this.thinkTimer <= 0) {
      this.thinkTimer = 12 + Math.floor(Math.random() * 14);
      const foeAttacking = foe.state === 'attack' && foe.attack && foe.attack.id !== 'special';
      if (foeAttacking && dist < 200 && Math.random() < 0.45) {
        this.plan = 'block';
        this.planTimer = 14 + Math.floor(Math.random() * 10);
      } else if (dist < 120 && Math.random() < this.aggression) {
        this.plan = 'attack';
        this.planTimer = 10;
      } else if (dist > 420 && Math.random() < 0.3) {
        this.plan = 'retreat';
        this.planTimer = 20;
      } else {
        this.plan = 'approach';
        this.planTimer = 24;
      }
    }

    if (!me.canAct) return { intent, jump: false };
    if (this.plan === 'block') {
      intent.block = true;
      return { intent, jump: false };
    }
    if (this.plan === 'retreat') {
      if (dirToFoe > 0) intent.left = true;
      else intent.right = true;
      return { intent, jump: false };
    }
    if (this.plan === 'attack') {
      if (dist > me.def.heavyRange + 40) {
        if (dirToFoe > 0) intent.right = true;
        else intent.left = true;
      } else if (dist > me.def.jabRange + 10) {
        if (Math.random() < 0.5) intent.heavy = true;
        else intent.jab = true;
      } else {
        const roll = Math.random();
        if (roll < 0.45) intent.jab = true;
        else if (roll < 0.75) intent.heavy = true;
        else if (me.specialCooldown <= 0) intent.special = true;
      }
      return { intent, jump: false };
    }
    // approach
    if (dirToFoe > 0) intent.right = true;
    else intent.left = true;
    if (dist > 500 && me.specialCooldown <= 0 && Math.random() < 0.06) intent.special = true;
    const jump = dist > 320 && Math.random() < 0.02;
    if (jump) intent.jump = true;
    return { intent, jump };
  }
}
