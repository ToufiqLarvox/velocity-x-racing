import { beforeEach, describe, expect, it } from 'vitest';
import { UPGRADE_COSTS } from '../src/data/cars';
import { SAVE_STORAGE_KEY, SaveManager } from '../src/save/SaveManager';

describe('SaveManager', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('creates default save data when storage is empty and handles corrupted JSON safely', () => {
    const sm = new SaveManager();
    expect(sm.getData().credits).toBe(500);
    expect(sm.getData().unlockedCars).toContain('vx01-apex');

    localStorage.setItem(SAVE_STORAGE_KEY, '{corrupted_json!!!');
    const recovered = new SaveManager();
    expect(recovered.getData().version).toBe(1);
    expect(recovered.getData().selectedCarId).toBe('vx01-apex');
  });

  it('persists car unlocks, upgrades, paint, settings, and records across reloads', () => {
    const sm = new SaveManager();
    sm.addCredits(2000);
    expect(sm.unlockCar('kurogane-gt')).toBe(true);
    expect(sm.getData().credits).toBe(2500 - 1200);

    sm.updateCarAppearance('kurogane-gt', { paintColor: '#00E676', wheelStyle: 'turbofan' });
    expect(sm.purchaseUpgrade('kurogane-gt', 'engine', UPGRADE_COSTS[0])).toBe(true);

    sm.updateSettings({ masterVolume: 0.45, quality: 'low', rainEnabled: true });
    sm.recordRaceFinish({
      mode: 'circuit',
      trackId: 'neon-city',
      carId: 'kurogane-gt',
      carName: 'Kurogane GT',
      timeMs: 92400,
      difficulty: 'medium'
    });

    const reloaded = new SaveManager();
    expect(reloaded.getData().unlockedCars).toContain('kurogane-gt');
    expect(reloaded.getData().selectedCarId).toBe('kurogane-gt');
    expect(reloaded.getCarCustomization('kurogane-gt').paintColor).toBe('#00E676');
    expect(reloaded.getCarCustomization('kurogane-gt').upgrades.engine).toBe(1);
    expect(reloaded.getData().settings.quality).toBe('low');
    expect(reloaded.getData().settings.rainEnabled).toBe(true);
    expect(reloaded.getData().personalRecords['neon-city'].bestRaceMs).toBe(92400);
  });
});
