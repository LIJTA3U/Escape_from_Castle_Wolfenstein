/** Searchlight geometry shared by detection and rendering. */
export function getSearchlightPose(o, clock, ground) {
  return { x:o.x+o.w*.5, y:ground-o.h+28, angle:Math.sin(clock*.62+o.phase)*.52-.18 };
}
export function pointInSearchlight(point, pose, maxRange=520, halfAngle=.235) {
  const dx=point.x-pose.x, dy=point.y-pose.y;
  const forward=dx*Math.sin(pose.angle)+dy*Math.cos(pose.angle);
  const lateral=dx*Math.cos(pose.angle)-dy*Math.sin(pose.angle);
  return forward>0 && forward<maxRange && Math.abs(lateral)<Math.max(12,forward*Math.tan(halfAngle));
}
