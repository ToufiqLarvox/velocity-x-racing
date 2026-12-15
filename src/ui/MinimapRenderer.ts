import { TrackSpline } from '../rendering/TrackSpline';
import { RacerTelemetry } from '../types/game';

export class MinimapRenderer {
  private ctx: CanvasRenderingContext2D | null = null;
  private pathPoints: Array<{ x: number; y: number }> = [];
  private minX = 0;
  private minZ = 0;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
  }

  public setTrack(spline: TrackSpline | null): void {
    if (!spline) {
      this.pathPoints = [];
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const s of spline.samples) {
      if (s.pos.x < minX) minX = s.pos.x;
      if (s.pos.x > maxX) maxX = s.pos.x;
      if (s.pos.z < minZ) minZ = s.pos.z;
      if (s.pos.z > maxZ) maxZ = s.pos.z;
    }

    this.minX = minX;
    this.minZ = minZ;

    const pad = 16;
    const w = this.canvas.width - pad * 2;
    const h = this.canvas.height - pad * 2;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    this.scale = Math.min(w / spanX, h / spanZ);
    this.offsetX = (this.canvas.width - spanX * this.scale) * 0.5;
    this.offsetY = (this.canvas.height - spanZ * this.scale) * 0.5;

    this.pathPoints = spline.samples
      .filter((_, idx) => idx % 3 === 0)
      .map((s) => this.project(s.pos.x, s.pos.z));
  }

  private project(wx: number, wz: number): { x: number; y: number } {
    return {
      x: this.offsetX + (wx - this.minX) * this.scale,
      y: this.offsetY + (wz - this.minZ) * this.scale
    };
  }

  public render(racers: RacerTelemetry[], isEndless = false): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (isEndless) {
      // Straight highway indicator
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h - 14);
      ctx.lineTo(w * 0.5, 14);
      ctx.stroke();

      ctx.fillStyle = '#00F0FF';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.72, 6, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (this.pathPoints.length < 2) return;

    // Track outline
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    this.pathPoints.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Start line marker
    const start = this.pathPoints[0];
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(start.x - 4, start.y - 4, 8, 8);

    // Racer dots (AI first, player on top)
    for (const r of racers) {
      if (r.isPlayer) continue;
      const p = this.project(r.worldX, r.worldZ);
      ctx.fillStyle = '#FF2A4B';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const player = racers.find((r) => r.isPlayer);
    if (player) {
      const p = this.project(player.worldX, player.worldZ);
      ctx.fillStyle = '#00F0FF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}
