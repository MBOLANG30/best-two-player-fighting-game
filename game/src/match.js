// Ember & Tide: Elemental Clash — the match loop.
// One job: rounds, the timer, hit resolution, projectiles, hitstop, screen
// shake, KO slow-mo and sparks. It owns the two fighters and the phase
// machine (title / intro / fight / roundEnd / matchEnd); main.js only feeds
// it input once per frame and asks render.js to draw the state.
//
// A hit is resolved here, never in the fighter: while an attack is in its
// active frames the attack box is tested against the opponent's body box.
// A landed blow freezes the game for a few frames (hitstop), throws a
// spark, shakes the screen and plays the move's sound.

import { ROUND_SECONDS, ROUNDS_TO_WIN, HITSTOP_KO, SHAKE_KO, VIEW_W, VIEW_H, GROUND_Y } from './config.js';
import { Fighter } from './fighter.js';
import { attackBox, bodyBox, boxesOverlap, separateBodies } from './physics.js';

const EMPTY_INTENT = { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };

export class Match {
  constructor(sounds) {
    this.sounds = sounds;
    this.phase = 'title'; // title | intro | fight | roundEnd | matchEnd
    this.mode = '2p'; // '2p' or 'cpu'
    this.p1 = new Fighter('ember', 1);
    this.p2 = new Fighter('tide', 2);
    this.projectiles = [];
    this.sparks = [];
    this.hitstop = 0;
    this.shake = 0;
    this.slowmoTimer = 0;
    this.timerFrames = ROUND_SECONDS * 60;
    this.round = 1;
    this.phaseTime = 0;
    this.roundWinner = null;
    this.matchWinner = null;
    this.koReason = null; // 'ko' | 'time'
    this.banner = ''; // big centre text the renderer draws
    this.subBanner = '';
  }

  // The KO slow-mo factor main.js applies to its frame accumulator.
  get timeScale() {
    return this.slowmoTimer > 0 ? 0.25 : 1;
  }

  startMatch(mode) {
    this.mode = mode;
    this.p1.wins = 0;
    this.p2.wins = 0;
    this.round = 1;
    this.matchWinner = null;
    this.startRound();
  }

  startRound() {
    this.projectiles = [];
    this.sparks = [];
    this.hitstop = 0;
    this.shake = 0;
    this.slowmoTimer = 0;
    this.timerFrames = ROUND_SECONDS * 60;
    this.p1.reset(420, 1);
    this.p2.reset(860, -1);
    this.phase = 'intro';
    this.phaseTime = 0;
    this.roundWinner = null;
    this.koReason = null;
    this.banner = `ROUND ${this.round}`;
    this.subBanner = this.round === 1 ? 'First to 2 rounds takes the match' : '';
  }

  // Face each other whenever both fighters are free to turn.
  faceEachOther() {
    if (this.p1.canAct) this.p1.facing = this.p2.x >= this.p1.x ? 1 : -1;
    if (this.p2.canAct) this.p2.facing = this.p1.x >= this.p2.x ? 1 : -1;
  }

  // One frame. `intents` are {p1, p2} intent objects from input.js (or the
  // CPU driver for p2); `jumps` are {p1, p2} edge-triggered jump presses.
  update(intents, jumps) {
    this.phaseTime += 1;
    this.updateSparks();
    if (this.shake > 0) this.shake *= 0.88;
    if (this.slowmoTimer > 0) this.slowmoTimer -= 1;
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }

    if (this.phase === 'intro') {
      if (this.phaseTime === 55) {
        this.banner = 'FIGHT!';
        this.sounds.roundStart();
      }
      if (this.phaseTime >= 80) {
        this.phase = 'fight';
        this.phaseTime = 0;
        this.banner = '';
        this.subBanner = '';
      }
      return;
    }

    if (this.phase === 'roundEnd') {
      if (this.phaseTime >= 150) {
        if (this.matchWinner) {
          this.phase = 'matchEnd';
          this.phaseTime = 0;
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      // Let the loser lie and the winner pose; no input is read.
      this.p1.update(EMPTY_INTENT, false);
      this.p2.update(EMPTY_INTENT, false);
      return;
    }

    if (this.phase !== 'fight') return;

    // Timer.
    this.timerFrames -= 1;
    if (this.timerFrames <= 0) {
      this.endRoundByTime();
      return;
    }

    this.faceEachOther();
    const e1 = this.p1.update(intents.p1, jumps.p1);
    const e2 = this.p2.update(intents.p2, jumps.p2);
    this.handleAttackInput(this.p1, intents.p1);
    this.handleAttackInput(this.p2, intents.p2);
    for (const e of e1) if (e.type === 'specialSpawn') this.spawnProjectile(this.p1, e.stats);
    for (const e of e2) if (e.type === 'specialSpawn') this.spawnProjectile(this.p2, e.stats);
    separateBodies(this.p1, this.p2);
    this.resolveMelee(this.p1, this.p2);
    this.resolveMelee(this.p2, this.p1);
    this.updateProjectiles();
  }

  handleAttackInput(fighter, intent) {
    if (!fighter.canAct) return;
    if (intent.jab) fighter.startAttack('jab');
    else if (intent.heavy) fighter.startAttack('heavy');
    else if (intent.special) fighter.startAttack('special');
  }

  // Test one fighter's live attack box against the other's body box.
  resolveMelee(attacker, defender) {
    if (!attacker.attackIsActive || attacker.attackHasHit) return;
    if (attacker.attack.id === 'special') return; // projectiles are separate
    const box = attackBox(attacker, attacker.attack.range);
    if (!boxesOverlap(box, bodyBox(defender))) return;
    attacker.attackHasHit = true;
    attacker.combo += 1;
    defender.combo = 0;
    this.applyHit(attacker, defender, attacker.attack);
  }

  applyHit(attacker, defender, stats) {
    const result = defender.takeHit(stats, attacker);
    const hitX = defender.x - defender.facing * (defender.width / 2);
    const hitY = defender.y - defender.height * 0.6;
    if (result.blocked) {
      this.addSpark(hitX, hitY, '#7fe7ff', false);
      this.sounds.block();
      this.hitstop = Math.max(this.hitstop, 2);
    } else {
      this.addSpark(hitX, hitY, attacker.glow, true);
      this.shake = Math.max(this.shake, stats.shake);
      this.hitstop = Math.max(this.hitstop, stats.hitstop);
      if (stats.sound === 'jab') this.sounds.jab();
      else if (stats.sound === 'heavy') this.sounds.heavy();
      else this.sounds.special();
    }
    if (result.ko) this.endRoundByKo(attacker, defender);
  }

  spawnProjectile(fighter, stats) {
    const x = fighter.x + fighter.facing * (fighter.width / 2 + stats.size);
    this.projectiles.push({
      x,
      y: fighter.y - fighter.height * 0.55,
      vx: fighter.facing * stats.speed,
      owner: fighter,
      stats,
      size: stats.size,
      color: fighter.glow,
      dead: false,
    });
    this.sounds.special();
  }

  updateProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.vx;
      if (p.x < 20 || p.x > VIEW_W - 20) p.dead = true;
    }
    // Opposing projectiles cancel each other out in a burst.
    for (let i = 0; i < this.projectiles.length; i++) {
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const a = this.projectiles[i];
        const b = this.projectiles[j];
        if (a.owner !== b.owner && Math.abs(a.x - b.x) < a.size + b.size && Math.abs(a.y - b.y) < 40) {
          a.dead = true;
          b.dead = true;
          this.addSpark((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', true);
        }
      }
    }
    for (const p of this.projectiles) {
      if (p.dead) continue;
      const target = p.owner === this.p1 ? this.p2 : this.p1;
      if (boxesOverlap({ x: p.x, y: p.y, w: p.size * 2, h: p.size * 2 }, bodyBox(target))) {
        p.dead = true;
        this.applyHit(p.owner, target, p.stats);
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  addSpark(x, y, color, big) {
    const count = big ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const speed = (big ? 7 : 4) * (0.5 + Math.random());
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        life: big ? 16 : 10,
        maxLife: big ? 16 : 10,
        color,
        size: big ? 5 : 3,
      });
    }
    this.sparks.push({ x, y, vx: 0, vy: 0, life: 6, maxLife: 6, color: '#ffffff', size: big ? 26 : 14, flash: true });
  }

  updateSparks() {
    for (const s of this.sparks) {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.25;
      s.life -= 1;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  endRoundByKo(winner, loser) {
    this.koReason = 'ko';
    this.roundWinner = winner;
    winner.wins += 1;
    winner.state = 'win';
    winner.stateTime = 0;
    this.banner = 'K.O.';
    this.subBanner = `${winner.name} takes round ${this.round}`;
    this.slowmoTimer = 55;
    this.hitstop = HITSTOP_KO;
    this.shake = SHAKE_KO;
    this.sounds.ko();
    this.phase = 'roundEnd';
    this.phaseTime = 0;
    if (winner.wins >= ROUNDS_TO_WIN) {
      this.matchWinner = winner;
      this.subBanner = `${winner.name} wins the match!`;
    }
  }

  endRoundByTime() {
    this.koReason = 'time';
    if (this.p1.hp === this.p2.hp) {
      // A drawn round is replayed: no win awarded, same round again.
      this.banner = 'DRAW';
      this.subBanner = 'Even health — round replayed';
      this.roundWinner = null;
      this.phase = 'roundEnd';
      this.phaseTime = 0;
      return;
    }
    const winner = this.p1.hp > this.p2.hp ? this.p1 : this.p2;
    const loser = winner === this.p1 ? this.p2 : this.p1;
    loser.state = 'ko';
    loser.stateTime = 0;
    this.roundWinner = winner;
    winner.wins += 1;
    winner.state = 'win';
    winner.stateTime = 0;
    this.banner = 'TIME UP';
    this.subBanner = `${winner.name} takes round ${this.round} on health`;
    this.phase = 'roundEnd';
    this.phaseTime = 0;
    if (winner.wins >= ROUNDS_TO_WIN) {
      this.matchWinner = winner;
      this.subBanner = `${winner.name} wins the match!`;
    }
  }

  get timerSeconds() {
    return Math.max(0, Math.ceil(this.timerFrames / 60));
  }

  get groundY() {
    return GROUND_Y;
  }
}
