// Ember & Tide: Elemental Clash — move data.
// One job: the frame data of every attack. Range, damage, startup, active
// frames, recovery, stun and pushback. The fighter state machine in
// fighter.js reads this table; it never hard-codes a move's numbers.
//
// Frame timing at 60 fps. A move's life: startup frames (wind-up, can be
// interrupted by a hit), active frames (the hitbox is live), recovery
// frames (vulnerable, cannot act). Blocking halves the damage to chip and
// replaces hitstun with shorter blockstun.

// Shared base frame data. Per-fighter range/damage overrides come from
// config.js (FIGHTERS[ id ].jabRange etc.) so the two fighters feel
// different while sharing one readable table.
export const MOVES = {
  jab: {
    id: 'jab',
    label: 'Jab',
    startup: 4,
    active: 3,
    recovery: 8,
    hitstun: 11,
    blockstun: 7,
    chip: 0,
    push: 5,
    knock: 1.2,
    hitstop: 4,
    shake: 3,
    sound: 'jab',
  },
  heavy: {
    id: 'heavy',
    label: 'Heavy',
    startup: 12,
    active: 4,
    recovery: 18,
    hitstun: 18,
    blockstun: 11,
    chip: 2,
    push: 11,
    knock: 3.4,
    hitstop: 7,
    shake: 7,
    sound: 'heavy',
  },
  special: {
    id: 'special',
    label: 'Special',
    startup: 14,
    active: 2,
    recovery: 20,
    cooldown: 180, // frames (3 s) before the next special
    hitstun: 14,
    blockstun: 9,
    chip: 2,
    push: 8,
    knock: 2.4,
    hitstop: 6,
    shake: 5,
    sound: 'special',
  },
};

// Resolve the full numbers for one fighter's move: base frames plus the
// fighter's own reach and damage from config.js.
export function moveStats(fighterDef, moveId) {
  const base = MOVES[moveId];
  if (!base) throw new Error(`unknown move ${moveId}`);
  const stats = { ...base };
  if (moveId === 'jab') {
    stats.range = fighterDef.jabRange;
    stats.damage = fighterDef.jabDamage;
  } else if (moveId === 'heavy') {
    stats.range = fighterDef.heavyRange;
    stats.damage = fighterDef.heavyDamage;
  } else if (moveId === 'special') {
    stats.range = 0; // projectile: no melee reach
    stats.damage = fighterDef.specialDamage;
    stats.speed = fighterDef.specialSpeed;
    stats.size = fighterDef.specialSize;
  }
  return stats;
}
