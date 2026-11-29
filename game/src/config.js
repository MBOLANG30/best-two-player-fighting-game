// Ember & Tide: Elemental Clash — tuning constants and fighter definitions.
// One job: every number the game balances on lives here, nowhere else.

// Canvas and stage.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 600;
export const STAGE_LEFT = 70;
export const STAGE_RIGHT = 1210;
export const GRAVITY = 0.9;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;

// Frame budget for an input press to still count (input buffering).
export const INPUT_BUFFER_FRAMES = 8;

// Hitstop: how many frames the whole game freezes when a blow lands.
export const HITSTOP_JAB = 4;
export const HITSTOP_HEAVY = 7;
export const HITSTOP_SPECIAL = 6;
export const HITSTOP_KO = 10;

// Screen shake magnitudes (pixels).
export const SHAKE_JAB = 3;
export const SHAKE_HEAVY = 7;
export const SHAKE_KO = 12;

// Fighter definitions. Ember is quick, short-reaching, combo-friendly.
// Tide is slow, long-reaching, heavy-hitting. Both are original characters.
export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'The Living Flame',
    color: '#ff5a1f',
    dark: '#a82a00',
    accent: '#ffd23e',
    glow: '#ff8a3c',
    walkSpeed: 4.6,
    jumpVel: -16.5,
    width: 62,
    height: 152,
    crouchHeight: 108,
    // Per-move tuning overrides (see moves.js for the shared base table).
    jabRange: 76,
    jabDamage: 6,
    heavyRange: 108,
    heavyDamage: 13,
    specialSpeed: 8.5,
    specialDamage: 10,
    specialSize: 26,
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    title: 'The Deep Current',
    color: '#1f8fff',
    dark: '#0a4d8f',
    accent: '#7fe7ff',
    glow: '#3cb8ff',
    walkSpeed: 3.4,
    jumpVel: -15.5,
    width: 78,
    height: 168,
    crouchHeight: 118,
    jabRange: 88,
    jabDamage: 7,
    heavyRange: 128,
    heavyDamage: 16,
    specialSpeed: 6.5,
    specialDamage: 12,
    specialSize: 34,
  },
};

// Player-facing control text, shown on the title screen and the HUD footer.
export const CONTROLS = {
  p1: 'P1 — A/D move · W jump · S block · F jab · G heavy · H special',
  p2: 'P2 — ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / special',
  menu: '1: 2 players · 2: vs CPU · Enter: start · R: rematch · M: mute',
};
