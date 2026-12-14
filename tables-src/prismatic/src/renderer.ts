import { EVO_ART_CATALOG, PLUNGER_LEFT_WALL, PLUNGER_X, TABLE_H, TABLE_W, getArtById } from './config';
import { PinballTableEngine, SKILL_SHOT_SWEET_MAX, SKILL_SHOT_SWEET_MIN } from './physics';
import { RampDef, VideoModeState } from './types';

export class PrismaticTableRenderer {
  private cityImages = new Map<string, HTMLImageElement>();

  constructor() {
    for (const art of EVO_ART_CATALOG) {
      const img = new Image();
      img.src = art.src;
      this.cityImages.set(art.id, img);
    }
  }

  public render(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    ctx.save();
    ctx.translate(engine.shakeX, engine.shakeY);

    // 1. Deep Obsidian Playfield Base + Active City/World Artwork
    this.drawPlayfieldBackdrop(ctx, engine);

    // 2. Central 1970s Rock Album Art Geometric Prism & Rainbow Dispersion Beams
    this.drawCentralPrismArtwork(ctx, engine);

    // 3. Playfield Markings, Top E-V-O Lanes, Trap Doors, Portals
    this.drawRolloverLanes(ctx, engine);
    this.drawTrapDoors(ctx, engine);
    this.drawPortals(ctx, engine);
    this.drawCenterMagnetZone(ctx, engine);

    // 4. Walls, Guides, Plunger Spring, Slingshots, Targets, Bumpers
    this.drawWallsAndGuides(ctx, engine);
    this.drawPlunger(ctx, engine);
    this.drawSlingshots(ctx, engine);
    this.drawTargets(ctx, engine);
    this.drawBumpers(ctx, engine);

    // 5. Flippers
    this.drawFlippers(ctx, engine);

    // 6. Ball on Playfield (elevation === 0)
    if (engine.ball.elevation === 0 && !engine.ball.trappedDoorId) {
      this.drawBall(ctx, engine);
    }

    // 7. 3 Elevated Ramps (drawn above ground playfield!)
    this.drawRamps(ctx, engine);

    // 8. Ball on Elevated Ramp (elevation === 1)
    if (engine.ball.elevation === 1 && !engine.ball.trappedDoorId) {
      this.drawBall(ctx, engine);
    }

    // 9. Shockwaves, Particles, Floating Popups
    this.drawEffects(ctx, engine);

    // 10. Fourth-Wall Promptable Video Mode Overlay (when active)
    if (engine.videoMode.active) {
      this.drawVideoModeOverlay(ctx, engine.videoMode, engine.time);
    }

    // 11. Announcer Callout Banner (in-canvas top-center)
    if (engine.callout) {
      this.drawCalloutBanner(ctx, engine);
    }

    ctx.restore();
  }

  private drawPlayfieldBackdrop(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    ctx.fillStyle = '#07080f';
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);

    // Render active City/World Evo art subtly integrated into the playfield floor
    const cityImg = this.cityImages.get(engine.remix.cityId);
    if (cityImg && cityImg.complete && cityImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      const scale = Math.max(TABLE_W / cityImg.naturalWidth, TABLE_H / cityImg.naturalHeight);
      const dw = cityImg.naturalWidth * scale;
      const dh = cityImg.naturalHeight * scale;
      ctx.drawImage(cityImg, (TABLE_W - dw) * 0.5, (TABLE_H - dh) * 0.5, dw, dh);
      ctx.restore();
    }

    // Dark vignette to keep ball & geometric vector lines ultra-high contrast
    const vig = ctx.createRadialGradient(250, 440, 80, 250, 440, 520);
    vig.addColorStop(0, 'rgba(10, 12, 24, 0.35)');
    vig.addColorStop(1, 'rgba(4, 5, 11, 0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);

    // Optional remixable geometric wireframe grid
    if (engine.remix.wireframeGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 20; x < PLUNGER_LEFT_WALL; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 40);
        ctx.lineTo(x, TABLE_H - 20);
        ctx.stroke();
      }
      for (let y = 60; y < TABLE_H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(18, y);
        ctx.lineTo(PLUNGER_LEFT_WALL, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawCentralPrismArtwork(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    const cx = 250;
    const cy = 530;
    const pulse = 1 + engine.prismPulse * 0.08 + Math.sin(engine.time * 2.2) * 0.02;

    ctx.save();
    // Incoming white beam from left
    ctx.beginPath();
    ctx.moveTo(18, cy + 48);
    ctx.lineTo(cx - 56, cy + 4);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Full-spectrum rainbow dispersion fan exiting right
    const spectrum = ['#ff1744', '#ff7b00', '#ffd400', '#39ff14', '#00e5ff', '#7c4dff'];
    spectrum.forEach((col, i) => {
      const spread = (i - 2.5) * 16;
      ctx.beginPath();
      ctx.moveTo(cx + 28, cy - 6 + i * 3);
      ctx.lineTo(PLUNGER_LEFT_WALL, cy + spread * 2.4 + 20);
      ctx.lineTo(PLUNGER_LEFT_WALL, cy + spread * 2.4 + 34);
      ctx.lineTo(cx + 26, cy - 2 + i * 3);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.22 + engine.prismPulse * 0.14;
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Bold 1970s geometric equilateral prism triangle
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.moveTo(0, -78);
    ctx.lineTo(74, 52);
    ctx.lineTo(-74, 52);
    ctx.closePath();

    const triGrad = ctx.createLinearGradient(-60, -60, 60, 60);
    triGrad.addColorStop(0, 'rgba(18, 22, 42, 0.85)');
    triGrad.addColorStop(0.5, 'rgba(30, 38, 68, 0.65)');
    triGrad.addColorStop(1, 'rgba(12, 16, 30, 0.9)');
    ctx.fillStyle = triGrad;
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 14 + engine.prismPulse * 14;
    ctx.stroke();

    // Inner nested geometric triangle
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(44, 34);
    ctx.lineTo(-44, 34);
    ctx.closePath();
    ctx.strokeStyle = getArtById(engine.remix.cityId).accentColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Multiplier readout inside prism
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Audiowide, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${engine.activePlayer.multiplier}X`, 0, 8);

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = 'bold 9px ChakraPetch, sans-serif';
    ctx.fillText('PRISM MULT', 0, 26);

    ctx.restore();
  }

  private drawRolloverLanes(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    for (const ro of engine.rollovers) {
      ctx.save();
      const lit = ro.lit || ro.flash > 0.1;
      ctx.beginPath();
      ctx.arc(ro.x, ro.y, ro.radius, 0, Math.PI * 2);
      ctx.fillStyle = lit ? 'rgba(57, 255, 20, 0.28)' : 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = lit ? '#39ff14' : 'rgba(255, 255, 255, 0.35)';
      if (lit) {
        ctx.shadowColor = '#39ff14';
        ctx.shadowBlur = 12;
      }
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = lit ? '#ffffff' : 'rgba(255, 255, 255, 0.58)';
      ctx.font = 'bold 16px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ro.letter, ro.x, ro.y + 1);
      ctx.restore();
    }
  }

  private drawTrapDoors(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    for (const td of engine.trapDoors) {
      ctx.save();
      ctx.translate(td.x, td.y);

      // Octagonal geometric hatch
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(a) * td.radius;
        const py = Math.sin(a) * td.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const col = `hsl(${td.hue}, 100%, 60%)`;
      if (td.open) {
        ctx.fillStyle = '#04050a';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 12 + Math.sin(engine.time * 6) * 4;
        ctx.stroke();

        // Swirling inner vortex lines
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, td.radius * 0.55, engine.time * 3, engine.time * 3 + Math.PI * 1.3);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
      ctx.fillStyle = td.open ? col : 'rgba(255, 255, 255, 0.45)';
      ctx.font = 'bold 8px ChakraPetch, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(td.id === 'underground_vault' ? 'VAULT' : 'MIRROR', 0, td.radius + 11);
      ctx.fillText(td.open ? 'OPEN' : 'LOCKED', 0, td.radius + 20);
      ctx.restore();
    }
  }

  private drawPortals(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    const charged = engine.activePlayer.portalCharge >= 100;
    for (const pt of engine.portals) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      const col = `hsl(${pt.hue}, 100%, 60%)`;

      // Outer ring
      ctx.beginPath();
      ctx.arc(0, 0, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = charged ? `hsla(${pt.hue}, 100%, 50%, 0.22)` : 'rgba(255,255,255,0.05)';
      ctx.fill();
      ctx.lineWidth = charged ? 3 : 1.5;
      ctx.strokeStyle = charged ? col : 'rgba(255,255,255,0.3)';
      if (charged) {
        ctx.shadowColor = col;
        ctx.shadowBlur = 16;
      }
      ctx.stroke();

      // Rotating geometric portal arcs
      ctx.rotate(pt.spin);
      ctx.shadowBlur = 0;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(0, 0, pt.radius * 0.65, (k * Math.PI * 2) / 3, (k * Math.PI * 2) / 3 + 1.1);
        ctx.strokeStyle = charged ? '#ffffff' : col;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.rotate(-pt.spin);

      ctx.fillStyle = charged ? '#ffffff' : 'rgba(255,255,255,0.5)';
      ctx.font = 'bold 8px ChakraPetch, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pt.label, 0, pt.radius + 11);
      ctx.restore();
    }
  }

  private drawCenterMagnetZone(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    const hasMagnet = engine.activePlayer.magnetCharges > 0;
    const saverOn =
      engine.telemetry.ballSaverTimer > 0 &&
      engine.screen === 'playing' &&
      engine.balls.length <= 1 &&
      engine.telemetry.multiballMode === 'none';
    ctx.save();
    ctx.translate(250, 846);

    // Ball Saver / Magnet badge between flippers
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    const activeColor = hasMagnet ? '#39ff14' : saverOn ? '#00e5ff' : 'rgba(255,255,255,0.18)';
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 2;
    if (hasMagnet || saverOn || engine.magnetFlash > 0) {
      ctx.shadowColor = activeColor;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = activeColor;
    ctx.font = 'bold 8px ChakraPetch, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hasMagnet ? `MAG x${engine.activePlayer.magnetCharges}` : saverOn ? 'SAVE' : 'DRAIN', 0, 0);
    ctx.restore();
  }

  private drawWallsAndGuides(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    ctx.save();
    ctx.lineCap = 'round';
    for (const w of engine.walls) {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      if (w.oneWay) {
        ctx.strokeStyle = 'rgba(255, 212, 0, 0.55)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
      } else {
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(225, 240, 255, 0.72)';
        ctx.lineWidth = 3;
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawPlunger(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    const topY = 838 + engine.plungerPull * 24;
    const botY = 890;
    ctx.save();

    // Spring coils
    ctx.strokeStyle = '#ff7b00';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const coils = 7;
    for (let i = 0; i <= coils; i++) {
      const t = i / coils;
      const y = topY + t * (botY - topY);
      const x = PLUNGER_X + (i % 2 === 0 ? -9 : 9);
      if (i === 0) ctx.moveTo(PLUNGER_X, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Plunger tip cap
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(PLUNGER_X - 12, topY - 4, 24, 6);

    // Full-Spectrum Skill Shot Indicator Bar next to shooter lane
    const barX = PLUNGER_LEFT_WALL - 14;
    const barTop = 720;
    const barH = 144;
    const barW = 8;
    const grad = ctx.createLinearGradient(0, barTop + barH, 0, barTop);
    grad.addColorStop(0.0, '#7c3aed');
    grad.addColorStop(0.2, '#2563eb');
    grad.addColorStop(0.4, '#00e5ff');
    grad.addColorStop(0.6, '#39ff14');
    grad.addColorStop(0.72, '#ffd400');
    grad.addColorStop(0.86, '#ff7b00');
    grad.addColorStop(1.0, '#ff2e93');
    ctx.fillStyle = 'rgba(6, 10, 22, 0.85)';
    ctx.fillRect(barX - 2, barTop - 2, barW + 4, barH + 4);
    ctx.fillStyle = grad;
    ctx.fillRect(barX, barTop, barW, barH);

    // Sweet-spot bracket
    const sweetBot = barTop + barH * (1 - SKILL_SHOT_SWEET_MIN);
    const sweetTop = barTop + barH * (1 - SKILL_SHOT_SWEET_MAX);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX - 3, sweetTop, barW + 6, sweetBot - sweetTop);

    // Live power needle
    const needleY = barTop + barH * (1 - engine.plungerPull);
    const inSweet = engine.plungerPull >= SKILL_SHOT_SWEET_MIN && engine.plungerPull <= SKILL_SHOT_SWEET_MAX;
    ctx.fillStyle = inSweet ? '#ffd400' : '#ffffff';
    ctx.fillRect(barX - 5, needleY - 2, barW + 10, 4);

    // Label
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = 'bold 8px ChakraPetch, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SKILL', PLUNGER_X, 792);
    ctx.restore();
  }

  private drawSlingshots(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    for (const sl of engine.slingshots) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sl.ax, sl.ay);
      ctx.lineTo(sl.bx, sl.by);
      ctx.lineTo(sl.cx, sl.cy);
      ctx.closePath();
      ctx.fillStyle = sl.flash > 0 ? 'rgba(255, 46, 147, 0.55)' : 'rgba(255, 46, 147, 0.16)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = sl.flash > 0 ? '#ffffff' : '#ff2e93';
      if (sl.flash > 0) {
        ctx.shadowColor = '#ff2e93';
        ctx.shadowBlur = 16;
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawTargets(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    for (const t of engine.targets) {
      ctx.save();
      const mx = (t.x1 + t.x2) * 0.5;
      const my = (t.y1 + t.y2) * 0.5;
      const col = `hsl(${t.hue}, 100%, 60%)`;

      if (t.isDrop && t.dropped) {
        // Disappeared drop target slot
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(t.x1, t.y1);
        ctx.lineTo(t.x2, t.y2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = t.hitFlash > 0 ? '#ffffff' : t.lit ? col : '#e2e8f0';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        if (t.lit || t.hitFlash > 0) {
          ctx.shadowColor = col;
          ctx.shadowBlur = 12;
        }
        ctx.beginPath();
        ctx.moveTo(t.x1, t.y1);
        ctx.lineTo(t.x2, t.y2);
        ctx.stroke();
      }

      // Letter indicator next to target
      ctx.shadowBlur = 0;
      const lx = t.bank === 'BALLS' ? mx + 17 : mx - 17;
      ctx.fillStyle = t.lit ? col : 'rgba(255, 255, 255, 0.55)';
      ctx.font = 'bold 12px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.letter, lx, my);
      ctx.restore();
    }
  }

  private drawBumpers(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    for (const bm of engine.bumpers) {
      ctx.save();
      ctx.translate(bm.x, bm.y);
      const scale = 1 + bm.hitFlash * 0.16;
      ctx.scale(scale, scale);

      const col = `hsl(${bm.hue}, 100%, 58%)`;
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, bm.radius);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, col);
      grad.addColorStop(1, '#101426');

      ctx.beginPath();
      ctx.arc(0, 0, bm.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.shadowColor = col;
      ctx.shadowBlur = 14 + bm.hitFlash * 18;
      ctx.fill();

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#07080f';
      ctx.font = 'bold 9px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bm.label, 0, 1);
      ctx.restore();
    }
  }

  private drawFlippers(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    for (const fl of engine.flippers) {
      ctx.save();
      ctx.translate(fl.pivot.x, fl.pivot.y);
      ctx.rotate(fl.angle);

      const grad = ctx.createLinearGradient(0, -10, fl.length, 10);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, fl.side === 'left' ? '#00e5ff' : '#ff2e93');
      grad.addColorStop(1, '#ffd400');

      ctx.beginPath();
      ctx.arc(0, 0, fl.baseRadius, Math.PI * 0.5, Math.PI * 1.5);
      ctx.lineTo(fl.length, -fl.tipRadius);
      ctx.arc(fl.length, 0, fl.tipRadius, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();

      ctx.fillStyle = grad;
      ctx.shadowColor = fl.side === 'left' ? '#00e5ff' : '#ff2e93';
      ctx.shadowBlur = fl.pressed ? 16 : 6;
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Pivot bolt
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#07080f';
      ctx.fill();
      ctx.restore();
    }
  }

  private drawRamps(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    for (const ramp of engine.ramps) {
      this.drawSingleRamp(ctx, ramp, engine.ball.activeRampId === ramp.id);
    }
  }

  private drawSingleRamp(ctx: CanvasRenderingContext2D, ramp: RampDef, isBallOnRamp: boolean): void {
    ctx.save();
    const col = `hsl(${ramp.hue}, 100%, 60%)`;

    // Semi-transparent prism track ribbon
    ctx.beginPath();
    ramp.points.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isBallOnRamp || ramp.flash > 0 ? `hsla(${ramp.hue}, 100%, 62%, 0.42)` : `hsla(${ramp.hue}, 100%, 58%, 0.16)`;
    ctx.lineWidth = 22;
    ctx.stroke();

    // Crisp neon vector centerline
    ctx.strokeStyle = isBallOnRamp || ramp.flash > 0 ? '#ffffff' : col;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Entry chevron gate
    ctx.beginPath();
    ctx.arc(ramp.entry.x, ramp.entry.y, 14, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.shadowColor = col;
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    const b = engine.ball;
    ctx.save();

    // Full-spectrum prismatic motion trail
    for (let i = 0; i < b.trail.length; i++) {
      const tr = b.trail[i];
      const alpha = ((i + 1) / b.trail.length) * 0.45;
      const rad = b.radius * (0.35 + (i / b.trail.length) * 0.55);
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, rad, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${tr.hue}, 100%, 62%, ${alpha})`;
      ctx.fill();
    }

    // Elevated shadow when riding a ramp
    if (b.elevation === 1) {
      ctx.beginPath();
      ctx.arc(b.x + 8, b.y + 10, b.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fill();
    }

    // Chrome steel pinball with specular highlight
    const scale = b.elevation === 1 ? 1.15 : 1.0;
    const r = b.radius * scale;
    const grad = ctx.createRadialGradient(b.x - r * 0.35, b.y - r * 0.35, r * 0.1, b.x, b.y, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, '#cbd5e1');
    grad.addColorStop(0.85, '#475569');
    grad.addColorStop(1, '#0f172a');

    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();
  }

  private drawEffects(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    // Shockwaves
    for (const sw of engine.shockwaves) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Sparks
    for (const pt of engine.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      ctx.restore();
    }
  }

  private drawVideoModeOverlay(ctx: CanvasRenderingContext2D, vm: VideoModeState, time: number): void {
    ctx.save();
    // Fourth-wall cutaway frame
    const pad = 28;
    const x = pad;
    const y = 135;
    const w = TABLE_W - pad * 2;
    const h = 580;

    ctx.fillStyle = 'rgba(5, 7, 15, 0.94)';
    ctx.fillRect(x, y, w, h);

    // Rainbow prismatic border
    const borderGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    borderGrad.addColorStop(0, '#ff2e93');
    borderGrad.addColorStop(0.35, '#ffd400');
    borderGrad.addColorStop(0.7, '#00e5ff');
    borderGrad.addColorStop(1, '#39ff14');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, w, h);

    // Clip inside cutaway
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, w - 4, h - 4);
    ctx.clip();

    // Background 1: Analog Mechanical Brass Gears (breaking the 4th wall!)
    this.drawGear(ctx, x + 90, y + 170, 68, 12, vm.gearAngle, 'rgba(255, 212, 0, 0.24)');
    this.drawGear(ctx, x + 210, y + 245, 52, 10, -vm.gearAngle * 1.25, 'rgba(255, 123, 0, 0.22)');
    this.drawGear(ctx, x + w - 85, y + 195, 76, 14, -vm.gearAngle * 0.9, 'rgba(0, 229, 255, 0.2)');

    // Background 2: Glowing 1970s Digital Wireframe Horizon Grid
    ctx.strokeStyle = vm.style === 'wireframe' ? 'rgba(0, 229, 255, 0.35)' : 'rgba(255, 46, 147, 0.24)';
    ctx.lineWidth = 1.2;
    const horizonY = y + 210;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5 + i * 24, horizonY);
      ctx.lineTo(x + w * 0.5 + i * 115, y + h);
      ctx.stroke();
    }
    for (let row = 0; row < 8; row++) {
      const ry = horizonY + Math.pow((row + ((time * 2) % 1)) / 8, 1.7) * (h - 210);
      ctx.beginPath();
      ctx.moveTo(x, ry);
      ctx.lineTo(x + w, ry);
      ctx.stroke();
    }

    // Header & Customizable Storyline Prompt
    ctx.fillStyle = '#ffd400';
    ctx.font = 'bold 18px Audiowide, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('4TH-WALL VIDEO MODE', x + w * 0.5, y + 36);

    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 11px SpaceMono, monospace';
    const promptLine = vm.promptText.length > 52 ? `${vm.promptText.slice(0, 52)}...` : vm.promptText;
    ctx.fillText(promptLine, x + w * 0.5, y + 60);

    // Timer & Bonus Readout
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px SpaceMono, monospace';
    ctx.fillText(`TIME: ${vm.timeLeft.toFixed(1)}s   BONUS: +${vm.scoreEarned.toLocaleString()}`, x + w * 0.5, y + 86);

    // Falling Prism Cores & Static Glitches
    const playX = x + 36;
    const playW = w - 72;
    const playTop = y + 115;
    const playH = h - 165;

    for (const node of vm.nodes) {
      if (node.caught || node.y < 0 || node.y > 1.05) continue;
      const nx = playX + (node.x * 0.5 + 0.5) * playW;
      const ny = playTop + node.y * playH;
      ctx.save();
      ctx.translate(nx, ny);
      if (node.kind === 'prism') {
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(13, 10);
        ctx.lineTo(-13, 10);
        ctx.closePath();
        ctx.fillStyle = `hsl(${node.hue}, 100%, 60%)`;
        ctx.shadowColor = `hsl(${node.hue}, 100%, 60%)`;
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(10, 10);
        ctx.moveTo(10, -10);
        ctx.lineTo(-10, 10);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Flipper-Controlled Wireframe Prism Catcher
    const cx = playX + (vm.cursorX * 0.5 + 0.5) * playW;
    const cy = playTop + 0.82 * playH;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(-36, 10);
    ctx.lineTo(0, -16);
    ctx.lineTo(36, 10);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.font = 'bold 11px ChakraPetch, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS LEFT / RIGHT FLIPPERS TO STEER PRISM COLLECTOR', x + w * 0.5, y + h - 18);

    ctx.restore();
  }

  private drawGear(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    teeth: number,
    angle: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? radius : radius * 0.82;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawCalloutBanner(ctx: CanvasRenderingContext2D, engine: PinballTableEngine): void {
    const c = engine.callout;
    if (!c) return;
    const alpha = Math.min(1, c.timer * 2.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    const bw = 370;
    const bh = 48;
    const bx = (TABLE_W - bw) * 0.5;
    const by = 16;

    ctx.fillStyle = 'rgba(7, 9, 18, 0.92)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = c.color;
    ctx.shadowBlur = 12;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.shadowBlur = 0;
    ctx.fillStyle = c.color;
    ctx.font = 'bold 15px Audiowide, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.title, TABLE_W * 0.5, by + 20);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px ChakraPetch, sans-serif';
    ctx.fillText(c.subtitle, TABLE_W * 0.5, by + 37);
    ctx.restore();
  }
}
