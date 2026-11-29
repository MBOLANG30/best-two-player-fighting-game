// Ember & Tide: Elemental Clash — all drawing.
// One job: turn match state into pixels on a 1280x720 canvas. Stage, two
// procedurally drawn fighters with per-state poses, HUD (health bars, timer,
// round pips, cooldowns), hit sparks, projectiles, banners and the title /
// match-end screens. No images, no fonts from the network — canvas shapes
// and system fonts only, so the game renders identically offline.

import { VIEW_W, VIEW_H, GROUND_Y, CONTROLS } from './config.js';

// Clickable buttons, shared with main.js so clicks and drawing agree.
export const TITLE_BUTTONS = [
  { id: '2p', label: '1 — TWO PLAYERS', x: 340, y: 520, w: 280, h: 64 },
  { id: 'cpu', label: '2 — VS CPU', x: 660, y: 520, w: 280, h: 64 },
];
export const REMATCH_BUTTON = { id: 'rematch', label: 'R — REMATCH', x: 490, y: 520, w: 300, h: 64 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.displayedHp = { p1: 100, p2: 100 }; // health bars ease toward real hp
  }

  draw(match, mode, muted) {
    const ctx = this.ctx;
    this.time += 1;
    ctx.save();
    // Screen shake: translate by a decaying random offset.
    if (match.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
    }
    this.drawStage(ctx);
    this.drawProjectiles(ctx, match);
    this.drawFighter(ctx, match.p2);
    this.drawFighter(ctx, match.p1);
    this.drawSparks(ctx, match);
    ctx.restore();
    if (match.phase === 'title') {
      this.drawTitle(ctx, match);
    } else {
      this.drawHud(ctx, match);
      if (match.phase === 'matchEnd') this.drawMatchEnd(ctx, match);
      else if (match.banner) this.drawBanner(ctx, match);
    }
    if (muted) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('MUTED (M)', VIEW_W - 16, VIEW_H - 14);
    }
  }

  // ----- stage -----

  drawStage(ctx) {
    // Dusk sky.
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#241645');
    sky.addColorStop(0.55, '#6b2d5e');
    sky.addColorStop(0.85, '#ff7a3c');
    sky.addColorStop(1, '#ffb347');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, VIEW_W + 40, GROUND_Y + 20);
    // Low sun.
    const sunX = 640;
    const sunY = 430;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
    sunGlow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    sunGlow.addColorStop(0.35, 'rgba(255, 170, 80, 0.55)');
    sunGlow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = '#ffedb0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.fill();
    // Mountain silhouettes.
    ctx.fillStyle = '#3a2350';
    ctx.beginPath();
    ctx.moveTo(-20, GROUND_Y);
    ctx.lineTo(180, 380);
    ctx.lineTo(330, 480);
    ctx.lineTo(520, 360);
    ctx.lineTo(700, 500);
    ctx.lineTo(900, 390);
    ctx.lineTo(1080, 490);
    ctx.lineTo(1300, 400);
    ctx.lineTo(1300, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a183c';
    ctx.beginPath();
    ctx.moveTo(-20, GROUND_Y);
    ctx.lineTo(240, 470);
    ctx.lineTo(470, 520);
    ctx.lineTo(760, 460);
    ctx.lineTo(1020, 530);
    ctx.lineTo(1300, 470);
    ctx.lineTo(1300, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Torches flanking the arena.
    this.drawTorch(ctx, 110, GROUND_Y);
    this.drawTorch(ctx, VIEW_W - 110, GROUND_Y);
    // Stone floor.
    const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
    floor.addColorStop(0, '#5b4a68');
    floor.addColorStop(0.25, '#463852');
    floor.addColorStop(1, '#241a2e');
    ctx.fillStyle = floor;
    ctx.fillRect(-20, GROUND_Y, VIEW_W + 40, VIEW_H - GROUND_Y + 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = GROUND_Y + 14 + i * 22;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
      ctx.stroke();
    }
    // Centre line and fighter shadows are drawn with the fighters.
    ctx.strokeStyle = 'rgba(255, 210, 62, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(VIEW_W / 2, GROUND_Y + 4);
    ctx.lineTo(VIEW_W / 2, VIEW_H - 8);
    ctx.stroke();
  }

  drawTorch(ctx, x, baseY) {
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(x - 4, baseY - 90, 8, 90);
    const flick = Math.sin(this.time * 0.25 + x) * 4;
    const flame = ctx.createRadialGradient(x, baseY - 104 + flick, 2, x, baseY - 104 + flick, 26);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.5, '#ff9a2e');
    flame.addColorStop(1, 'rgba(255, 90, 31, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.arc(x, baseY - 104 + flick, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a1c';
    ctx.fillRect(x - 10, baseY - 96, 20, 8);
  }

  // ----- fighters -----

  drawFighter(ctx, f) {
    ctx.save();
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 8, f.width * 0.7, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === 'ko') {
      // Lying flat on the ground, face up.
      ctx.translate(f.x, GROUND_Y + 6);
      ctx.rotate(f.facing * -Math.PI / 2 * 0.94);
      this.drawBody(ctx, f, 0, 'ko');
      ctx.restore();
      return;
    }

    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);
    let lean = 0;
    let sink = 0;
    if (f.state === 'hitstun') lean = -0.22;
    if (f.state === 'blockstun') lean = -0.12;
    if (f.state === 'block') sink = f.height * 0.16;
    if (f.state === 'walk') sink = Math.abs(Math.sin(f.stateTime * 0.35)) * 3;
    if (f.state === 'idle') sink = -Math.sin(f.stateTime * 0.07) * 2;
    ctx.rotate(lean);
    ctx.translate(0, sink);
    this.drawBody(ctx, f, f.stateTime, f.state);
    ctx.restore();
  }

  // Draw one fighter in local space: feet at (0,0), facing +x, height up.
  // `t` is the state's frame counter, used for walk cycles and attack poses.
  drawBody(ctx, f, t, state) {
    const h = f.height;
    const w = f.width;
    const legH = h * 0.32;
    const torsoH = h * 0.42;
    const headR = h * 0.11;
    const hipY = -legH;
    const shoulderY = hipY - torsoH;
    const headY = shoulderY - headR * 1.4;

    // Legs.
    ctx.strokeStyle = f.dark;
    ctx.lineCap = 'round';
    ctx.lineWidth = w * 0.16;
    let legSwing = 0;
    if (state === 'walk') legSwing = Math.sin(t * 0.35) * 14;
    if (state === 'jump') legSwing = 12;
    if (state === 'block') legSwing = 8;
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(-8 - legSwing, 0);
    ctx.moveTo(0, hipY);
    ctx.lineTo(10 + legSwing, 0);
    ctx.stroke();

    // Torso.
    ctx.fillStyle = f.color;
    roundRect(ctx, -w * 0.32, shoulderY, w * 0.64, torsoH + 6, 10);
    ctx.fill();
    // Belt / sash in the accent colour.
    ctx.fillStyle = f.accent;
    ctx.fillRect(-w * 0.32, hipY - 8, w * 0.64, 8);
    if (f.def.id === 'ember') {
      // Flame scarf trailing behind.
      ctx.strokeStyle = f.accent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-w * 0.3, shoulderY + 8);
      const wave = Math.sin(t * 0.3) * 8;
      ctx.quadraticCurveTo(-w * 0.8, shoulderY + 14 + wave, -w * 1.05, shoulderY + 26 + wave);
      ctx.stroke();
    }

    // Head.
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(2, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    // Eyes (always looking toward the opponent, +x).
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, headY - 2, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(7.5, headY - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Crest: Ember's flame tuft, Tide's wave crest.
    if (f.def.id === 'ember') {
      ctx.fillStyle = f.accent;
      ctx.beginPath();
      ctx.moveTo(-6, headY - headR + 4);
      ctx.quadraticCurveTo(2, headY - headR - 16, 10, headY - headR + 2);
      ctx.quadraticCurveTo(4, headY - headR - 6, 0, headY - headR + 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = f.accent;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(2, headY - 4, headR + 4, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10, headY - 8, 5, Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    // Arms — the pose depends on the state.
    const armLen = h * 0.3;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = w * 0.13;
    if (state === 'block' || state === 'blockstun') {
      // Guard: both forearms crossed in front of the face.
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 8);
      ctx.lineTo(w * 0.42, headY + 6);
      ctx.moveTo(0, shoulderY + 16);
      ctx.lineTo(w * 0.4, headY + 16);
      ctx.stroke();
      // Guard shimmer.
      ctx.strokeStyle = 'rgba(127, 231, 255, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w * 0.42, headY + 8, 26, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    } else if (state === 'attack' && f.attack) {
      const a = f.attack;
      const frame = t;
      let ext = 0;
      if (frame < a.startup) ext = -0.25; // wind-up pulls back
      else if (frame < a.startup + a.active) ext = 1; // full extension
      else ext = 0.35; // recovery retracts
      const reach = a.id === 'heavy' ? armLen + 46 : a.id === 'jab' ? armLen + 22 : armLen + 10;
      const fistX = ext * reach;
      // Rear arm stays tucked.
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 10);
      ctx.lineTo(-w * 0.2, shoulderY + 26);
      ctx.stroke();
      // Striking arm.
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 8);
      ctx.lineTo(fistX, shoulderY + 6);
      ctx.stroke();
      // Fist + elemental glow at full extension.
      ctx.fillStyle = f.glow;
      ctx.beginPath();
      ctx.arc(fistX, shoulderY + 6, 9 + (ext > 0.9 ? 5 : 0), 0, Math.PI * 2);
      ctx.fill();
      if (a.id === 'special' && frame >= a.startup - 4 && frame < a.startup + a.active) {
        const orb = ctx.createRadialGradient(fistX + 14, shoulderY + 6, 2, fistX + 14, shoulderY + 6, 30);
        orb.addColorStop(0, '#ffffff');
        orb.addColorStop(0.4, f.glow);
        orb.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(fistX + 14, shoulderY + 6, 30, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (state === 'win') {
      // Victory: one arm raised, bouncing.
      const bounce = Math.abs(Math.sin(t * 0.2)) * 6;
      ctx.translate(0, -bounce);
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 8);
      ctx.lineTo(6, shoulderY - armLen - 6);
      ctx.moveTo(0, shoulderY + 12);
      ctx.lineTo(-w * 0.25, shoulderY + 30);
      ctx.stroke();
    } else {
      // Idle / walk / jump / hitstun: relaxed guard, swinging with the walk.
      const swing = state === 'walk' ? Math.sin(t * 0.35) * 8 : Math.sin(t * 0.07) * 3;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 8);
      ctx.lineTo(w * 0.22, shoulderY + 26 + swing);
      ctx.moveTo(0, shoulderY + 12);
      ctx.lineTo(-w * 0.18, shoulderY + 28 - swing);
      ctx.stroke();
    }
  }

  // ----- projectiles & sparks -----

  drawProjectiles(ctx, match) {
    for (const p of match.projectiles) {
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.size * 1.6);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.35, p.color);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 1.6, 0, Math.PI * 2);
      ctx.fill();
      // Trail.
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(p.x - Math.sign(p.vx) * p.size * 1.4, p.y, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawSparks(ctx, match) {
    for (const s of match.sparks) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.globalAlpha = alpha;
      if (s.flash) {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * alpha + 4, 0, Math.PI * 2);
        ctx.fill();
        // Starburst spikes.
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(s.x + Math.cos(ang) * s.size * 0.4, s.y + Math.sin(ang) * s.size * 0.4);
          ctx.lineTo(s.x + Math.cos(ang) * s.size * (1 + alpha), s.y + Math.sin(ang) * s.size * (1 + alpha));
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * alpha + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ----- HUD -----

  drawHud(ctx, match) {
    const barW = 480;
    const barH = 26;
    const y = 26;
    this.drawHealthBar(ctx, match.p1, 40, y, barW, barH, false);
    this.drawHealthBar(ctx, match.p2, VIEW_W - 40 - barW, y, barW, barH, true);
    // Fighter names.
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = match.p1.color;
    ctx.fillText(`P1 · ${match.p1.name}`, 40, y + barH + 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = match.p2.color;
    ctx.fillText(`${match.p2.name} · P2`, VIEW_W - 40, y + barH + 24);
    // Round-win pips under the names.
    this.drawPips(ctx, match.p1, 40, y + barH + 34);
    this.drawPips(ctx, match.p2, VIEW_W - 40, y + barH + 34, true);
    // Timer.
    ctx.fillStyle = '#1c1230';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, 46, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(match.timerSeconds), VIEW_W / 2, 56);
    // Round label.
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`ROUND ${match.round}`, VIEW_W / 2, 92);
    // Special cooldown meters.
    this.drawCooldown(ctx, match.p1, 40, y + barH + 52);
    this.drawCooldown(ctx, match.p2, VIEW_W - 40 - 160, y + barH + 52, true);
    // Controls footer.
    ctx.font = '14px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.textAlign = 'center';
    ctx.fillText(`${CONTROLS.p1}    |    ${CONTROLS.p2}`, VIEW_W / 2, VIEW_H - 10);
  }

  drawHealthBar(ctx, fighter, x, y, w, h, mirrored) {
    // Ease the displayed value toward the real one (damage lag).
    const key = fighter.side === 1 ? 'p1' : 'p2';
    const shown = this.displayedHp[key];
    this.displayedHp[key] = shown + (fighter.hp - shown) * 0.08;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 6);
    ctx.fill();
    ctx.fillStyle = '#3a0d0d';
    ctx.fillRect(x, y, w, h);
    // Lag bar (pale) trails behind the real bar (red/green).
    const shownW = (Math.max(0, this.displayedHp[key]) / 100) * w;
    const realW = (fighter.hp / 100) * w;
    ctx.fillStyle = '#ffe9a8';
    if (mirrored) ctx.fillRect(x + w - shownW, y, shownW, h);
    else ctx.fillRect(x, y, shownW, h);
    const hpColor = fighter.hp > 50 ? '#37d67a' : fighter.hp > 25 ? '#ffb02e' : '#ff3b30';
    ctx.fillStyle = hpColor;
    if (mirrored) ctx.fillRect(x + w - realW, y, realW, h);
    else ctx.fillRect(x, y, realW, h);
    // Segment ticks.
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (w / 4) * i, y);
      ctx.lineTo(x + (w / 4) * i, y + h);
      ctx.stroke();
    }
  }

  drawPips(ctx, fighter, x, y, rightAligned) {
    for (let i = 0; i < 2; i++) {
      const px = rightAligned ? x - i * 26 : x + i * 26;
      ctx.beginPath();
      ctx.arc(px - (rightAligned ? 10 : -10) + (rightAligned ? 0 : 10), y, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < fighter.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  drawCooldown(ctx, fighter, x, y, rightAligned) {
    const w = 160;
    const ready = fighter.specialCooldown <= 0;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, x, y, w, 10, 5);
    ctx.fill();
    const frac = ready ? 1 : 1 - fighter.specialCooldown / 180;
    ctx.fillStyle = ready ? fighter.glow : 'rgba(255,255,255,0.4)';
    roundRect(ctx, x, y, w * frac, 10, 5);
    ctx.fill();
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.textAlign = rightAligned ? 'right' : 'left';
    ctx.fillStyle = ready ? fighter.accent : 'rgba(255,255,255,0.55)';
    ctx.fillText(ready ? 'SPECIAL READY' : 'SPECIAL…', rightAligned ? x + w : x, y + 24);
  }

  // ----- banners, title, match end -----

  drawBanner(ctx, match) {
    const scale = match.phaseTime < 12 ? 0.6 + (match.phaseTime / 12) * 0.4 : 1;
    ctx.save();
    ctx.translate(VIEW_W / 2, 300);
    ctx.scale(scale, scale);
    ctx.font = '900 96px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    const grad = ctx.createLinearGradient(0, -50, 0, 50);
    grad.addColorStop(0, '#fff3b0');
    grad.addColorStop(0.5, '#ffd23e');
    grad.addColorStop(1, '#ff5a1f');
    ctx.fillStyle = grad;
    ctx.fillText(match.banner, 0, 0);
    ctx.restore();
    if (match.subBanner) {
      ctx.font = 'bold 28px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 10;
      ctx.fillText(match.subBanner, VIEW_W / 2, 360);
      ctx.shadowBlur = 0;
    }
  }

  drawTitle(ctx, match) {
    // Dim the stage behind the menu.
    ctx.fillStyle = 'rgba(20, 10, 40, 0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = '900 92px Arial, sans-serif';
    const grad = ctx.createLinearGradient(0, 130, 0, 230);
    grad.addColorStop(0, '#ffd23e');
    grad.addColorStop(0.5, '#ff5a1f');
    grad.addColorStop(1, '#1f8fff');
    ctx.fillStyle = grad;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 26;
    ctx.fillText('EMBER & TIDE', VIEW_W / 2, 210);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('— ELEMENTAL CLASH —', VIEW_W / 2, 262);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('A two-player fighting game. First to 2 rounds wins the match.', VIEW_W / 2, 310);
    ctx.fillText('Ember is fast and close. Tide is slow, long-reaching and heavy.', VIEW_W / 2, 340);
    // Controls.
    ctx.font = '17px Arial, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(CONTROLS.p1, VIEW_W / 2, 400);
    ctx.fillText(CONTROLS.p2, VIEW_W / 2, 428);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(CONTROLS.menu, VIEW_W / 2, 462);
    // Mode buttons.
    for (const b of TITLE_BUTTONS) {
      ctx.fillStyle = '#ffd23e';
      roundRect(ctx, b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.fillStyle = '#241645';
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 40);
    }
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('Click a mode or press 1 / 2 — Enter starts 2 players', VIEW_W / 2, 620);
  }

  drawMatchEnd(ctx, match) {
    ctx.fillStyle = 'rgba(20, 10, 40, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const winner = match.matchWinner;
    ctx.textAlign = 'center';
    ctx.font = '900 84px Arial, sans-serif';
    ctx.fillStyle = winner ? winner.color : '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.fillText(winner ? `${winner.name} WINS!` : 'DRAW', VIEW_W / 2, 300);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${match.p1.wins} — ${match.p2.wins}  ·  ${match.mode === 'cpu' ? 'vs CPU' : '2 players'}`, VIEW_W / 2, 360);
    const b = REMATCH_BUTTON;
    ctx.fillStyle = '#ffd23e';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = '#241645';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 40);
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('Press R or click Rematch to fight again', VIEW_W / 2, 620);
  }
}
