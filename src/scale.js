// Bounded input and collision-free initial placement for high-count experiments.
export const MAX_BODIES=5000;
export const MIN_AREA=14,MAX_AREA=180;
export function scaleConfig(count,area){return {count:Math.min(MAX_BODIES,Math.max(1,Math.round(Number(count)||1))),area:Math.min(MAX_AREA,Math.max(MIN_AREA,Math.round(Number(area)||MIN_AREA)))};}
export function recommendedArea(count){return Math.min(MAX_AREA,Math.max(MIN_AREA,Math.ceil(Math.sqrt(count)*1.6+4)));}
export function makePopulation(count,area,existing=[]){
 const half=area/2,spacing=1.18,cols=Math.max(1,Math.floor((area-2)/spacing)),needed=Math.max(0,count-existing.length),out=[];
 // Deterministic lattice, one ball per cell, staggered drop heights to limit simultaneous contact.
 for(let k=0;out.length<needed;k++){
  const layer=Math.floor(k/(cols*cols)),ix=k%cols,iz=Math.floor(k/cols)%cols;
  const x=(ix-(cols-1)/2)*spacing,z=(iz-(cols-1)/2)*spacing,y=1.3+layer*1.25+((ix*13+iz*7)%5)*.07;
  const r=.4+((ix+iz*3)%4)*.035;
  if(existing.some(b=>Math.hypot(b.p[0]-x,b.p[1]-y,b.p[2]-z)<b.r+r+.04))continue;
  out.push({p:[x,y,z],r,m:.75+((ix*3+iz)%4)*.25,v:[0,0,0]});
 }
 return out;
}
