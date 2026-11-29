/** Stable post-pass compaction. Keeps the shared enemy array identity intact. */
export function cleanupEnemyActors(enemies) {
  let write = 0;
  for (let read = 0; read < enemies.length; read += 1) {
    const enemy = enemies[read];
    if (enemy && !enemy.dead) enemies[write++] = enemy;
  }
  enemies.length = write;
  return write;
}
