/**
 * Authored Story Mode entities are part of the campaign world, not disposable
 * screen scenery. Keep them while the player scrolls away so backtracking and
 * checkpoint restoration can adopt the exact same objects.
 */
const STORY_ID_PREFIXES = Object.freeze(['chapter1-', 'totenkopf-', 'story-']);

export function isStoryPersistentWorldEntity(entity) {
  if (!entity || typeof entity !== 'object') return false;
  if (entity.storyPersistent === true || entity.storySetPiece === true ||
      entity.storyFacilityId || entity.storyRole || entity.storyObjectiveId ||
      entity.storyQuestCritical === true || entity.questCritical === true ||
      entity.storyRiver === true || entity.storyBridgeDeck === true ||
      entity.storyAlternateDeck === true || entity.storySawmill === true ||
      entity.storyBossManaged === true) return true;
  const id = typeof entity.id === 'string' ? entity.id : '';
  return STORY_ID_PREFIXES.some(prefix => id.startsWith(prefix));
}
