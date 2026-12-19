import {performance} from 'node:perf_hooks';
import {World} from '../src/physics.js';
import {makePopulation,recommendedArea} from '../src/scale.js';
const percent=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*q))];
for(const count of [1000,3000,5000]){
 const area=recommendedArea(count),hz=count>=3500?30:60;
 const w=new World();w.half=area/2;w.ceiling=Math.max(12,area*.22);w.velocityIterations=hz===30?3:4;w.positionIterations=2;
 makePopulation(count,area).forEach(b=>w.add(b));let active=[],rest=[];
 for(let i=0;i<hz*3;i++){const t=performance.now();w.step(1/hz);const ms=performance.now()-t;(w.activeCount?active:rest).push(ms);}
 console.log(JSON.stringify({count,area,hz,activeSteps:active.length,activeMedianMs:+percent(active,.5).toFixed(2),activeP95Ms:+percent(active,.95).toFixed(2),restSteps:rest.length,restMedianMs:rest.length?+percent(rest,.5).toFixed(3):null,sleeping:w.sleepingCount,finite:w.bodies.every(b=>[...b.p,...b.v,...b.w,...b.q].every(Number.isFinite))}));
}
