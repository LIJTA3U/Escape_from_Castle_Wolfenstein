/** One-shot reward policy for clearing a populated building. */
export function awardBuildingClear(game, building, {
  bonus = 500,
  suppressReward = false,
  addParticles = () => {},
  playRewardSound = () => {}
} = {}) {
  if (!game || !building || building.remaining !== 0 || building.rewarded) return false;
  building.rewarded = true;
  if (suppressReward) return true;
  game.score += bonus;
  game.notice = `РУИНЫ ЗАЧИЩЕНЫ · БОНУС +${bonus}`;
  playRewardSound();
  addParticles(building.x + building.w * 0.5, (building.floorYs?.[1] ?? 590) - 45, '#f5d47b', 20);
  return true;
}

/** Keep per-building progression internally consistent when a member is removed. */
export function decrementBuildingPopulation(game, buildingId, rewardOptions) {
  if (!buildingId) return { remaining: null, rewarded: false };
  const building = game.buildings.find(item => item.id === buildingId);
  if (!building) return { remaining: null, rewarded: false };
  building.remaining = Math.max(0, (building.remaining ?? 0) - 1);
  const rewarded = awardBuildingClear(game, building, rewardOptions);
  return { remaining: building.remaining, rewarded };
}
