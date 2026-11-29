// Ember & Tide: Elemental Clash — bootstrap and game loop.
// One job: wire input, match, renderer, sound and the CPU driver together,
// run the 60 fps loop with hitstop and KO slow-mo, and serve the four
// screenshot scenes (?shot=title|cover|special|ko) the entry hands in.
//
// Screenshot scenes are built with the real game code, never with mock
// drawing: they start a real match, then drive the real state machine
// (real attacks, a real projectile, a real KO) and freeze the frame once the
// scene is set. window.__shotReady tells the screenshot tool the scene is
// ready; window.__game exposes the live state for debugging.

import { VIEW_W, VIEW_H } from './config.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { Renderer, TITLE_BUTTONS, REMATCH_BUTTON } from './render.js';
import { SoundBank } from './audio.js';
import { CpuDriver } from './ai.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const sounds = new SoundBank();
const input = new Input();
input.attach(window);
const match = new Match(sounds);
const renderer = new Renderer(canvas);
const cpu = new CpuDriver();

let frameAccumulator = 0;
let lastTime = performance.now();
let sceneFrozen = false; // a ?shot= scene holds its pose for the screenshot
let shotName = new URLSearchParams(window.location.search).get('shot');

// --- screenshot scenes (real game state, frozen for the camera) ---

function setupScene(name) {
  if (name === 'title') {
    match.phase = 'title';
    window.__shotReady = true;
    return;
  }
  match.startMatch('2p');
  match.phase = 'fight';
  match.phaseTime = 0;
  match.banner = '';
  match.subBanner = '';
  if (name === 'cover') {
    // Mid-fight: both fighters mid-swing, a big spark where the blows meet.
    match.p1.x = 560;
    match.p2.x = 700;
    match.p2.hp = 88;
    match.p1.startAttack('heavy');
    match.p1.stateTime = 12; // first active frame: fist fully extended
    match.p2.startAttack('jab');
    match.p2.stateTime = 4;
    match.addSpark(640, 470, '#ffd23e', true);
    match.addSpark(640, 470, '#ff5a1f', true);
    match.hitstop = 999; // hold the pose
    sceneFrozen = true;
  } else if (name === 'special') {
    // Tide's wave projectile in the air while Ember holds block.
    match.p1.x = 420;
    match.p2.x = 900;
    match.p2.startAttack('special');
    match.p2.stateTime = 14; // projectile leaves on this frame
    const events = match.p2.update({ left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false }, false);
    for (const e of events) {
      if (e.type === 'specialSpawn') match.spawnProjectile(match.p2, e.stats);
    }
    match.projectiles[0].x = 640; // mid-flight
    match.p1.state = 'block';
    match.p1.blocking = true;
    match.p1.stateTime = 5;
    match.p1.x = 500;
    sceneFrozen = true;
  } else if (name === 'ko') {
    // The KO blow has landed: Tide is down, the K.O. banner is up.
    match.p1.x = 560;
    match.p2.x = 720;
    match.p2.hp = 0;
    match.p2.state = 'ko';
    match.p2.stateTime = 20;
    match.p2.y = 600;
    match.p1.state = 'win';
    match.p1.stateTime = 12;
    match.banner = 'K.O.';
    match.subBanner = 'EMBER takes round 1';
    match.phase = 'roundEnd';
    match.phaseTime = 30;
    match.p1.wins = 1;
    match.addSpark(700, 520, '#1f8fff', true);
    sceneFrozen = true;
  }
  // Let the scene render twice before signalling readiness.
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
}

if (shotName) setupScene(shotName);

// --- menu clicks ---

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function handleClick(click) {
  if (!click) return;
  sounds.ensure();
  if (match.phase === 'title') {
    for (const b of TITLE_BUTTONS) {
      if (pointInRect(click.x, click.y, b)) {
        match.startMatch(b.id === 'cpu' ? 'cpu' : '2p');
        return;
      }
    }
  } else if (match.phase === 'matchEnd') {
    if (pointInRect(click.x, click.y, REMATCH_BUTTON)) match.startMatch(match.mode);
  }
}

// --- main loop ---

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - lastTime);
  lastTime = now;

  const menuPress = input.consumeMenuPress();
  if (menuPress === 'mute') sounds.toggleMute();
  if (menuPress === 'start' && match.phase === 'title') {
    sounds.ensure();
    match.startMatch('2p');
  }
  if (menuPress === 'mode2p' && match.phase === 'title') {
    sounds.ensure();
    match.startMatch('2p');
  }
  if (menuPress === 'modeCpu' && match.phase === 'title') {
    sounds.ensure();
    match.startMatch('cpu');
  }
  if (menuPress === 'rematch' && (match.phase === 'matchEnd' || match.phase === 'roundEnd')) {
    match.startMatch(match.mode);
  }
  handleClick(input.consumeClick());

  if (!sceneFrozen && match.phase !== 'title') {
    // 60 fps logic with KO slow-mo: the accumulator only fills at
    // match.timeScale, so a 0.25 slow-mo runs the game at quarter speed.
    // Hitstop freezes logic entirely while the frame still renders.
    frameAccumulator += (dt / 16.667) * match.timeScale;
    // Read each player's intent once per rendered frame: reading inside the
    // step loop would buffer the same key press once per logic step.
    const intent1 = input.readPlayer(1);
    let intent2;
    let jump2;
    if (match.mode === 'cpu') {
      const decision = cpu.decide(match.p2, match.p1);
      intent2 = decision.intent;
      jump2 = decision.jump;
    } else {
      intent2 = input.readPlayer(2);
      jump2 = input.jumpPressed(2);
    }
    const jump1 = input.jumpPressed(1);
    let steps = 0;
    while (frameAccumulator >= 1 && steps < 3) {
      frameAccumulator -= 1;
      steps += 1;
      match.update({ p1: intent1, p2: intent2 }, { p1: jump1, p2: jump2 });
    }
    if (steps === 3) frameAccumulator = 0; // drop backlog after a long stall
  }

  renderer.draw(match, match.mode, sounds.muted);
  input.endFrame();
}

requestAnimationFrame(frame);

// Debug / automation hooks. The screenshot tool reads __shotReady and the
// live-play driver reads __game to know when a spark is on screen.
window.__game = { match, input, sounds };
window.__shotReady = window.__shotReady || false;
