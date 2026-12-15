import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { getTrackSpec } from '../src/data/tracks';
import { RaceManager } from '../src/race/RaceManager';
import { TrackSpline } from '../src/rendering/TrackSpline';

describe('RaceManager Checkpoints, Laps, Ranking & Ghost', () => {
  it('enforces sequential checkpoints before counting a lap and ranks racers accurately', () => {
    const track = getTrackSpec('neon-city');
    const spline = new TrackSpline(track);
    const rm = new RaceManager(spline, 2);

    const startPos = spline.samples[0].pos.clone();
    const startQuat = new THREE.Quaternion();
    rm.registerRacer('player', 'YOU', true, 'vx01-apex', startPos, startQuat);
    rm.registerRacer('ai-1', 'AI 1', false, 'kurogane-gt', startPos, startQuat);

    // Tick countdown to GO
    for (let i = 0; i < 210; i++) {
      rm.tickCountdown(1 / 60);
    }
    expect(rm.raceStarted).toBe(true);

    // Trying to cross start/finish immediately without hitting checkpoints must NOT count a lap
    rm.updateRacerProgress('player', startPos, startQuat);
    expect(rm.racers.get('player')?.lap).toBe(1);
    expect(rm.racers.get('player')?.nextCheckpoint).toBe(1);

    // Pass through all checkpoints in order for 2 laps
    let finished = false;
    for (let lap = 0; lap < 2; lap++) {
      for (let cp = 1; cp < spline.checkpoints.length; cp++) {
        const pt = spline.checkpoints[cp].pos;
        rm.updateRacerProgress('player', pt, startQuat);
      }
      // Cross finish line (cp 0)
      rm.updateRacerProgress(
        'player',
        spline.checkpoints[0].pos,
        startQuat,
        undefined,
        undefined,
        () => {
          finished = true;
        }
      );
    }

    expect(finished).toBe(true);
    expect(rm.racers.get('player')?.finished).toBe(true);

    const ranks = rm.computeRankings();
    expect(ranks.get('player')).toBe(1);
    expect(ranks.get('ai-1')).toBe(2);
  });

  it('interpolates recorded ghost samples smoothly', () => {
    const track = getTrackSpec('neon-city');
    const spline = new TrackSpline(track);
    const rm = new RaceManager(spline, 3);
    rm.setBestLapGhost([
      { t: 0, x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 },
      { t: 1, x: 10, y: 0, z: -20, qx: 0, qy: 0, qz: 0, qw: 1 }
    ]);

    const mid = rm.sampleGhostAtTime(0.5);
    expect(mid).not.toBeNull();
    expect(mid!.x).toBeCloseTo(5, 3);
    expect(mid!.z).toBeCloseTo(-10, 3);
  });
});
