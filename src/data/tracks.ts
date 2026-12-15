import { TrackId, TrackSpec } from '../types/game';

/**
 * Four closed-loop racing circuits with generous road widths (18-20m)
 * and smooth Catmull-Rom control points free of self-intersections.
 */
export const TRACKS: TrackSpec[] = [
  {
    id: 'neon-city',
    name: 'Neon City',
    subtitle: 'Elevated futuristic metropolis loop with neon gantries & sweeping chicanes',
    environment: 'city',
    defaultLighting: 'night',
    laps: 3,
    roadWidth: 20,
    shoulderWidth: 4,
    checkpointCount: 10,
    rewardBase: 450,
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -130 },
      { x: 55, y: 2, z: -245 },
      { x: 175, y: 5, z: -285, bridge: true },
      { x: 295, y: 4, z: -230 },
      { x: 335, y: 1, z: -115 },
      { x: 260, y: 0, z: -25 },
      { x: 295, y: 0, z: 95 },
      { x: 225, y: 2, z: 200 },
      { x: 105, y: 1, z: 215 },
      { x: 20, y: 0, z: 145 }
    ]
  },
  {
    id: 'mountain-rush',
    name: 'Mountain Rush',
    subtitle: 'High-altitude alpine switchbacks, pine ridges, and a glowing rock tunnel',
    environment: 'mountain',
    defaultLighting: 'day',
    laps: 3,
    roadWidth: 18,
    shoulderWidth: 3.5,
    checkpointCount: 10,
    rewardBase: 550,
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 1.5, z: -145 },
      { x: 85, y: 7, z: -255 },
      { x: 215, y: 12, z: -260, tunnel: true },
      { x: 325, y: 11, z: -175, tunnel: true },
      { x: 310, y: 7, z: -55 },
      { x: 195, y: 5, z: -15 },
      { x: 255, y: 4, z: 110 },
      { x: 195, y: 2, z: 220 },
      { x: 65, y: 1, z: 210 },
      { x: 5, y: 0.5, z: 125 }
    ]
  },
  {
    id: 'desert-storm',
    name: 'Desert Storm',
    subtitle: 'Fast red-rock canyon blast with wide sand shoulders and rapid esses',
    environment: 'desert',
    defaultLighting: 'day',
    laps: 3,
    roadWidth: 20,
    shoulderWidth: 5,
    checkpointCount: 10,
    rewardBase: 600,
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -155 },
      { x: 95, y: 3, z: -275 },
      { x: 245, y: 4, z: -290 },
      { x: 355, y: 2, z: -190 },
      { x: 315, y: 0, z: -65 },
      { x: 210, y: 1, z: 20 },
      { x: 280, y: 2, z: 145 },
      { x: 185, y: 1, z: 245 },
      { x: 55, y: 0, z: 215 },
      { x: 0, y: 0, z: 120 }
    ]
  },
  {
    id: 'coastal-highway',
    name: 'Coastal Highway',
    subtitle: 'Sunlit oceanfront viaduct, suspension bridge straights, and palm curves',
    environment: 'coastal',
    defaultLighting: 'day',
    laps: 3,
    roadWidth: 20,
    shoulderWidth: 4,
    checkpointCount: 10,
    rewardBase: 650,
    controlPoints: [
      { x: 0, y: 2, z: 0 },
      { x: 0, y: 3, z: -160, bridge: true },
      { x: 75, y: 6, z: -285, bridge: true },
      { x: 220, y: 6, z: -300, bridge: true },
      { x: 345, y: 3, z: -205 },
      { x: 340, y: 1, z: -70 },
      { x: 245, y: 1, z: 35 },
      { x: 285, y: 2, z: 165 },
      { x: 180, y: 3, z: 250 },
      { x: 50, y: 2, z: 205 },
      { x: 0, y: 2, z: 115 }
    ]
  }
];

export function getTrackSpec(trackId: TrackId): TrackSpec {
  return TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
}
