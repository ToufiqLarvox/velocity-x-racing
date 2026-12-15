import { CarCustomization, CarSpec, CarStats, WheelStyle } from '../types/game';

export const PAINT_PRESETS: Array<{ name: string; hex: string }> = [
  { name: 'Cyber Cyan', hex: '#00D8FF' },
  { name: 'Velocity Red', hex: '#FF2A4B' },
  { name: 'Obsidian Carbon', hex: '#1E2430' },
  { name: 'Solar Gold', hex: '#FFB800' },
  { name: 'Emerald Strike', hex: '#00E676' },
  { name: 'Hyper Violet', hex: '#8F3BFF' },
  { name: 'Arctic Pearl', hex: '#E8EEF5' },
  { name: 'Cobalt Blue', hex: '#1E6BFF' }
];

export const WHEEL_STYLES: Array<{ id: WheelStyle; name: string; spokes: number }> = [
  { id: 'aero', name: '5-Spoke Aero', spokes: 5 },
  { id: 'twinstar', name: 'Twin-Star Forged', spokes: 10 },
  { id: 'turbofan', name: 'Turbofan GT', spokes: 8 },
  { id: 'mesh', name: 'Carbon Mesh', spokes: 12 }
];

export const UPGRADE_COSTS = [400, 900, 1600] as const;
export const MAX_UPGRADE_LEVEL = 3;

export const CARS: CarSpec[] = [
  {
    id: 'vx01-apex',
    name: 'VX-01 Apex',
    manufacturer: 'Veloce Dynamics',
    tagline: 'Balanced factory twin-turbo coupe built for crisp apex control.',
    cost: 0,
    bodyStyle: 'apex',
    defaultColor: '#00D8FF',
    accentColor: '#FF2A4B',
    stats: {
      maxSpeed: 64, // ~230 km/h
      acceleration: 7.4,
      handling: 7.8,
      braking: 7.6,
      nitroCapacity: 100,
      mass: 1280
    }
  },
  {
    id: 'kurogane-gt',
    name: 'Kurogane GT',
    manufacturer: 'Kurogane Works',
    tagline: 'Track-bred aero specialist with razor-sharp high-speed grip.',
    cost: 1200,
    bodyStyle: 'gt',
    defaultColor: '#FF2A4B',
    accentColor: '#00F0FF',
    stats: {
      maxSpeed: 68, // ~245 km/h
      acceleration: 7.8,
      handling: 8.8,
      braking: 8.5,
      nitroCapacity: 110,
      mass: 1220
    }
  },
  {
    id: 'spectre-r9',
    name: 'Spectre R9',
    manufacturer: 'Apex Skunkworks',
    tagline: 'Featherweight drift-tuned weapon with explosive corner exit.',
    cost: 2500,
    bodyStyle: 'drift',
    defaultColor: '#8F3BFF',
    accentColor: '#00F0FF',
    stats: {
      maxSpeed: 70, // ~252 km/h
      acceleration: 8.6,
      handling: 8.4,
      braking: 8.0,
      nitroCapacity: 120,
      mass: 1150
    }
  },
  {
    id: 'titan-v12',
    name: 'Titan V12',
    manufacturer: 'Ironclad Motors',
    tagline: 'Brutal V12 interceptor with immense straight-line velocity and nitro.',
    cost: 4000,
    bodyStyle: 'muscle',
    defaultColor: '#FFB800',
    accentColor: '#1E2430',
    stats: {
      maxSpeed: 74, // ~266 km/h
      acceleration: 8.4,
      handling: 7.2,
      braking: 7.4,
      nitroCapacity: 145,
      mass: 1420
    }
  },
  {
    id: 'hyperion-x',
    name: 'Hyperion X',
    manufacturer: 'Velocity X Lab',
    tagline: 'Prototype active-aero hypercar engineered to dominate every circuit.',
    cost: 6500,
    bodyStyle: 'hyper',
    defaultColor: '#E8EEF5',
    accentColor: '#00F0FF',
    stats: {
      maxSpeed: 78, // ~281 km/h
      acceleration: 9.4,
      handling: 9.2,
      braking: 9.0,
      nitroCapacity: 140,
      mass: 1120
    }
  }
];

export function getCarSpec(carId: string): CarSpec {
  return CARS.find((c) => c.id === carId) ?? CARS[0];
}

export function getEffectiveCarStats(car: CarSpec, custom?: CarCustomization): CarStats {
  const engineLvl = custom?.upgrades.engine ?? 0;
  const handlingLvl = custom?.upgrades.handling ?? 0;
  const nitroLvl = custom?.upgrades.nitro ?? 0;

  return {
    maxSpeed: car.stats.maxSpeed * (1 + engineLvl * 0.045),
    acceleration: car.stats.acceleration * (1 + engineLvl * 0.08),
    handling: Math.min(10, car.stats.handling + handlingLvl * 0.45),
    braking: Math.min(10, car.stats.braking + handlingLvl * 0.4),
    nitroCapacity: car.stats.nitroCapacity * (1 + nitroLvl * 0.14),
    mass: car.stats.mass
  };
}
