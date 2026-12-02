// Collision geometry helpers shared by projectile and actor systems.
export function sweptRect(x0,y0,x1,y1,width=1,height=1){
 return {x:Math.min(x0,x1)-width/2,y:Math.min(y0,y1)-height/2,w:Math.abs(x1-x0)+width,h:Math.abs(y1-y0)+height};
}
export function intersects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
