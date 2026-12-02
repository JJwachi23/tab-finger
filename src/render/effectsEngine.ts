import type { SkeletonTheme } from '../commands/themes';
import { LANDMARK } from '../vision/gestureDetector';
import type { Point2D } from '../vision/types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
  delay: number;
}

interface TrailPoint {
  x: number;
  y: number;
  color: string;
  age: number;
  maxAge: number;
}

interface FloatingWord {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const FINGERTIP_INDICES = [
  LANDMARK.THUMB_TIP,
  LANDMARK.INDEX_TIP,
  LANDMARK.MIDDLE_TIP,
  LANDMARK.RING_TIP,
  LANDMARK.PINKY_TIP,
];

export class EffectsEngine {
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private trails: Map<string, TrailPoint[]> = new Map();
  private floatingWords: FloatingWord[] = [];

  public spawnFireworks(origin: Point2D, colors: string[], count = 85): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 110 + Math.random() * 340;
      const color = colors[Math.floor(Math.random() * colors.length)] ?? '#38bdf8';
      const maxLife = 0.75 + Math.random() * 0.85;
      this.particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 2.2 + Math.random() * 3.8,
        color,
        alpha: 1,
        life: 0,
        maxLife,
      });
    }
  }

  public spawnSparkle(origin: Point2D, colors: string[], count = 18): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 140;
      const color = colors[Math.floor(Math.random() * colors.length)] ?? '#ffffff';
      const maxLife = 0.35 + Math.random() * 0.35;
      this.particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.8 + Math.random() * 2.5,
        color,
        alpha: 1,
        life: 0,
        maxLife,
      });
    }
  }

  public spawnShockwave(origin: Point2D, colors: string[]): void {
    const rings = 3;
    for (let i = 0; i < rings; i++) {
      const color = colors[i % colors.length] ?? '#38bdf8';
      this.shockwaves.push({
        x: origin.x,
        y: origin.y,
        radius: 14,
        maxRadius: 340 + i * 70,
        color,
        alpha: 0.95,
        lineWidth: 6 - i * 1.2,
        delay: i * 0.09,
      });
    }
  }

  public spawnFloatingWord(origin: Point2D, text: string, color: string): void {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.floatingWords.push({
      x: origin.x,
      y: origin.y - 16,
      text: trimmed,
      color,
      life: 0,
      maxLife: 1.15,
    });
  }

  public clear(): void {
    this.particles = [];
    this.shockwaves = [];
    this.trails.clear();
    this.floatingWords = [];
  }

  public updateAndRender(
    ctx: CanvasRenderingContext2D,
    handsCanvasPoints: Point2D[][],
    theme: SkeletonTheme,
    options: {
      lightningEnabled: boolean;
      trailEnabled: boolean;
      dtSeconds: number;
    }
  ): void {
    const dt = Math.min(options.dtSeconds, 0.05);

    // 1. Update & draw air trails
    this.updateTrails(handsCanvasPoints, theme, options.trailEnabled, dt);
    this.renderTrails(ctx);

    // 2. Render procedural fingertip lightning arcs
    if (options.lightningEnabled && handsCanvasPoints.length > 0) {
      this.renderLightning(ctx, handsCanvasPoints, theme);
    }

    // 3. Update & draw shockwaves
    this.updateAndRenderShockwaves(ctx, dt);

    // 4. Update & draw particles
    this.updateAndRenderParticles(ctx, dt);

    // 5. Update & draw floating spoken words
    this.updateAndRenderFloatingWords(ctx, dt);
  }

  private updateTrails(
    handsCanvasPoints: Point2D[][],
    theme: SkeletonTheme,
    trailEnabled: boolean,
    dt: number
  ): void {
    if (trailEnabled) {
      const fingerColors = [
        theme.fingers.thumb,
        theme.fingers.index,
        theme.fingers.middle,
        theme.fingers.ring,
        theme.fingers.pinky,
      ];

      handsCanvasPoints.forEach((pts, handIdx) => {
        if (pts.length < 21) return;
        FINGERTIP_INDICES.forEach((tipIdx, fIdx) => {
          const key = `h${handIdx}-f${fIdx}`;
          const list = this.trails.get(key) ?? [];
          const p = pts[tipIdx];
          const prev = list[list.length - 1];
          // Avoid duplicate stationary points
          if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 3) {
            list.push({
              x: p.x,
              y: p.y,
              color: fingerColors[fIdx],
              age: 0,
              maxAge: 1.4,
            });
          }
          if (list.length > 60) {
            list.shift();
          }
          this.trails.set(key, list);
        });
      });
    }

    // Age and prune trails
    for (const [key, list] of this.trails.entries()) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].age += dt;
        if (list[i].age >= list[i].maxAge) {
          list.splice(i, 1);
        }
      }
      if (list.length === 0) {
        this.trails.delete(key);
      }
    }
  }

  private renderTrails(ctx: CanvasRenderingContext2D): void {
    if (this.trails.size === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const list of this.trails.values()) {
      if (list.length < 2) continue;
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1];
        const b = list[i];
        // Skip sudden jumps (e.g. hand re-entering frame)
        if (Math.hypot(b.x - a.x, b.y - a.y) > 140) continue;

        const lifeRatio = 1 - b.age / b.maxAge;
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = Math.max(0, lifeRatio * 0.85);
        ctx.lineWidth = Math.max(1.5, lifeRatio * 8);
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderLightning(
    ctx: CanvasRenderingContext2D,
    handsCanvasPoints: Point2D[][],
    theme: SkeletonTheme
  ): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const pts of handsCanvasPoints) {
      if (pts.length < 21) continue;
      const tips = FINGERTIP_INDICES.map((i) => pts[i]);

      // Arcs between adjacent fingertips
      for (let i = 0; i < tips.length - 1; i++) {
        this.drawBolt(ctx, tips[i], tips[i + 1], theme.jointGlow, 4);
      }

      // Occasional dramatic cross-arc from thumb to pinky
      if (Math.random() < 0.45) {
        this.drawBolt(ctx, tips[0], tips[4], theme.pinchColor, 5);
      }
    }

    // If two hands are visible, arc lightning between both index fingertips!
    if (handsCanvasPoints.length >= 2) {
      const h1 = handsCanvasPoints[0][LANDMARK.INDEX_TIP];
      const h2 = handsCanvasPoints[1][LANDMARK.INDEX_TIP];
      if (h1 && h2) {
        this.drawBolt(ctx, h1, h2, theme.pinchColor, 6);
        this.drawBolt(ctx, h1, h2, '#ffffff', 5);
      }
    }

    ctx.restore();
  }

  private drawBolt(
    ctx: CanvasRenderingContext2D,
    start: Point2D,
    end: Point2D,
    color: string,
    segments: number
  ): void {
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    if (dist < 10) return;

    const jitter = Math.min(dist * 0.22, 34);
    const pts: Point2D[] = [start];

    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const x = start.x + (end.x - start.x) * t + (Math.random() - 0.5) * jitter;
      const y = start.y + (end.y - start.y) * t + (Math.random() - 0.5) * jitter;
      pts.push({ x, y });
    }
    pts.push(end);

    // Outer electric glow
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.stroke();

    // White hot center bolt
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  private updateAndRenderShockwaves(ctx: CanvasRenderingContext2D, dt: number): void {
    if (this.shockwaves.length === 0) return;

    ctx.save();
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const ring = this.shockwaves[i];
      if (ring.delay > 0) {
        ring.delay -= dt;
        continue;
      }
      ring.radius += dt * 520;
      const progress = ring.radius / ring.maxRadius;
      ring.alpha = Math.max(0, 1 - progress);

      if (progress >= 1) {
        this.shockwaves.splice(i, 1);
        continue;
      }

      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = ring.alpha;
      ctx.lineWidth = Math.max(1, ring.lineWidth * (1 - progress * 0.7));
      ctx.shadowColor = ring.color;
      ctx.shadowBlur = 20;
      ctx.stroke();
    }
    ctx.restore();
  }

  private updateAndRenderParticles(ctx: CanvasRenderingContext2D, dt: number): void {
    if (this.particles.length === 0) return;

    ctx.save();
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      p.vy += 260 * dt; // gravity
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const ratio = 1 - p.life / p.maxLife;
      p.alpha = ratio;

      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * ratio), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private updateAndRenderFloatingWords(ctx: CanvasRenderingContext2D, dt: number): void {
    if (this.floatingWords.length === 0) return;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = this.floatingWords.length - 1; i >= 0; i--) {
      const fw = this.floatingWords[i];
      fw.life += dt;
      if (fw.life >= fw.maxLife) {
        this.floatingWords.splice(i, 1);
        continue;
      }

      fw.y -= 64 * dt;
      const progress = fw.life / fw.maxLife;
      // Pop-in scale for first 18% of lifetime, then steady
      const scale = progress < 0.18 ? 0.7 + (progress / 0.18) * 0.45 : 1.15 - progress * 0.15;
      const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);

      ctx.save();
      ctx.translate(fw.x, fw.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.font = '800 32px "Inter", sans-serif';
      ctx.shadowColor = fw.color;
      ctx.shadowBlur = 22;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(4, 7, 17, 0.85)';
      ctx.strokeText(fw.text, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(fw.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}
