// Ember & Tide: Elemental Clash — keyboard and mouse input.
// One job: turn raw DOM events into a per-frame intent object for each
// player, with an 8-frame buffer so a press slightly early still lands.
//
// Player 1: A/D move, W jump, S block (hold), F jab, G heavy, H special.
// Player 2: Arrow keys move/jump/block, Comma jab, Period heavy, Slash special.
// Menu: Enter/Space start, 1 = 2 players, 2 = vs CPU, R = rematch, M = mute.
// Mouse: click the on-screen buttons (title Start / Rematch).

import { INPUT_BUFFER_FRAMES } from './config.js';

const P1_KEYS = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'jump',
  KeyS: 'block',
  KeyF: 'jab',
  KeyG: 'heavy',
  KeyH: 'special',
};

const P2_KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'jump',
  ArrowDown: 'block',
  Comma: 'jab',
  Period: 'heavy',
  Slash: 'special',
};

// Keys the game owns: never let them scroll the page or trigger browser UI.
const OWNED_CODES = new Set([
  ...Object.keys(P1_KEYS),
  ...Object.keys(P2_KEYS),
  'Space',
  'Enter',
]);

export class Input {
  constructor() {
    this.held = new Set(); // codes currently down
    this.pressed = new Set(); // codes pressed since the last frame was read
    this.buffer = { p1: [], p2: [] }; // buffered attack intents {action, framesLeft}
    this.menuPress = null; // last menu key: 'start' | 'mode2p' | 'modeCpu' | 'rematch' | 'mute'
    this.click = null; // {x, y} of the last mouse click, consumed by the caller
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onMouseDown = this.onMouseDown.bind(this);
  }

  attach(target) {
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('mousedown', this.onMouseDown);
  }

  detach(target) {
    target.removeEventListener('keydown', this.onKeyDown);
    target.removeEventListener('keyup', this.onKeyUp);
    target.removeEventListener('mousedown', this.onMouseDown);
  }

  onKeyDown(event) {
    if (OWNED_CODES.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    this.held.add(event.code);
    this.pressed.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') this.menuPress = 'start';
    if (event.code === 'Digit1') this.menuPress = 'mode2p';
    if (event.code === 'Digit2') this.menuPress = 'modeCpu';
    if (event.code === 'KeyR') this.menuPress = 'rematch';
    if (event.code === 'KeyM') this.menuPress = 'mute';
  }

  onKeyUp(event) {
    this.held.delete(event.code);
  }

  onMouseDown(event) {
    const rect = event.target.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    this.click = { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  // Read this frame's intent for one player and age the attack buffer.
  // Returns { left, right, jump, block, jab, heavy, special } where the
  // attack fields are true only on the frame the (buffered) press fires.
  readPlayer(player) {
    const keys = player === 1 ? P1_KEYS : P2_KEYS;
    const intent = { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };
    for (const code of this.held) {
      const action = keys[code];
      if (action === 'left') intent.left = true;
      if (action === 'right') intent.right = true;
      if (action === 'jump') intent.jump = true;
      if (action === 'block') intent.block = true;
    }
    // Fresh presses join the buffer; a buffered attack stays live for its
    // whole window and is offered every frame until it expires. Offering it
    // repeatedly (instead of consuming it on first delivery) is what makes a
    // press during recovery still come out the moment the fighter is free —
    // the standard fighting-game input buffer. No double-fire is possible:
    // the shortest move lasts 15 frames, longer than the 8-frame window.
    for (const code of this.pressed) {
      const action = keys[code];
      if (action === 'jab' || action === 'heavy' || action === 'special') {
        this.buffer[player === 1 ? 'p1' : 'p2'].push({ action, framesLeft: INPUT_BUFFER_FRAMES });
      }
    }
    const buf = this.buffer[player === 1 ? 'p1' : 'p2'];
    for (let i = buf.length - 1; i >= 0; i--) {
      buf[i].framesLeft -= 1;
      if (buf[i].framesLeft <= 0) buf.splice(i, 1);
    }
    if (buf.length > 0) intent[buf[0].action] = true;
    return intent;
  }

  // Was a jump just pressed this frame (edge-triggered, not held)?
  jumpPressed(player) {
    const code = player === 1 ? 'KeyW' : 'ArrowUp';
    return this.pressed.has(code);
  }

  consumeMenuPress() {
    const press = this.menuPress;
    this.menuPress = null;
    return press;
  }

  consumeClick() {
    const click = this.click;
    this.click = null;
    return click;
  }

  // Call at the end of each frame so presses do not leak into the next one.
  endFrame() {
    this.pressed.clear();
  }
}
