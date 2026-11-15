/** Anatomical critical zones for special enemy silhouettes. */
export function specialHeadHitbox(e) {
  if(e.type===7) return {x:e.x+e.w*.40,y:e.y-76,w:e.w*.55,h:58}; // dog muzzle/skull
  if(e.type===4) return {x:e.x+e.w*.17,y:e.y-e.h-3,w:e.w*.66,h:Math.max(48,e.h*.43)}; // hunter: keep arms outside
  return null;
}
