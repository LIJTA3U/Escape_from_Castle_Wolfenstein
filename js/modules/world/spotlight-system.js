/** Searchlight geometry shared by detection and rendering. */
export function getSearchlightPose(o, clock, ground) {
  const sweepRate = o.storySearchMode ? 1.08 : 0.62;
  const sweepArc = o.storySearchMode ? 0.78 : 0.52;
  const angle = Math.sin(clock * sweepRate + o.phase) * sweepArc - 0.18;
  return { x: o.x + o.w * 0.5, y: ground - o.h + 28, angle,
    secondaryAngle: angle + Math.sin(clock * (o.storySearchMode ? .86 : .47) + o.phase + 1.4) * (o.storySearchMode ? .62 : .44) + .58 };
}

/**
 * Returns true for points inside the forward 180-degree searchlight sector.
 * halfAngle is measured from the beam axis; Math.PI / 2 is a full 180-degree fan.
 */
export function pointInSearchlight(point, pose, maxRange = 520, halfAngle = Math.PI / 2) {
  const dx = point.x - pose.x;
  const dy = point.y - pose.y;
  const forward = dx * Math.sin(pose.angle) + dy * Math.cos(pose.angle);
  const lateral = dx * Math.cos(pose.angle) - dy * Math.sin(pose.angle);
  if (forward <= 0 || forward > maxRange) return false;
  return Math.atan2(Math.abs(lateral), forward) <= Math.min(Math.PI / 2, Math.max(0, halfAngle));
}
