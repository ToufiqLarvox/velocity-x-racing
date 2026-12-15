import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/data/tracks';
import { TrackSpline } from '../src/rendering/TrackSpline';

describe('TrackSpline & Environments', () => {
  it('builds 4 continuous, navigable closed-loop tracks without self-intersections', () => {
    expect(TRACKS.length).toBe(4);

    for (const track of TRACKS) {
      const spline = new TrackSpline(track);
      expect(spline.totalLength).toBeGreaterThan(800);
      expect(spline.checkpoints.length).toBe(track.checkpointCount);

      // Verify closure: last sample connects smoothly back to sample 0
      const first = spline.samples[0];
      const last = spline.samples[spline.samples.length - 1];
      const gap = first.pos.distanceTo(last.pos);
      expect(gap).toBeLessThan(12);

      // Verify no non-adjacent segments overlap (no self-intersection)
      const minClearSq = (track.roadWidth * 0.9) ** 2;
      for (let i = 0; i < spline.samples.length; i += 4) {
        for (let j = i + 30; j < spline.samples.length - 30; j += 4) {
          const dSq = spline.samples[i].pos.distanceToSquared(spline.samples[j].pos);
          expect(dSq).toBeGreaterThan(minClearSq);
        }
      }

      // Verify projection detects on-road vs off-road
      const onRoad = spline.projectPoint(first.pos.x, first.pos.z, 0);
      expect(onRoad.isOffRoad).toBe(false);

      const offPos = first.pos.clone().addScaledVector(first.right, track.roadWidth);
      const offRoad = spline.projectPoint(offPos.x, offPos.z, 0);
      expect(offRoad.isOffRoad).toBe(true);
    }
  });
});
