import test from 'node:test';import assert from 'node:assert/strict';
import {makePopulation,scaleConfig,recommendedArea} from '../src/scale.js';
import {World,V} from '../src/physics.js';
test('bounded count, area and 5000 exact non-overlapping population',()=>{
 assert.deepEqual(scaleConfig(99999,0),{count:5000,area:14});
 const area=recommendedArea(5000),balls=makePopulation(5000,area);assert.equal(balls.length,5000);const w=new World();w.half=area/2;for(const b of balls)w.add(b);
 const entries=w.buildTree();for(const e of entries)assert.equal(w.tree.query(e.bounds).length,1);
});
test('large area: 3000 spheres remain finite after 60 steps',()=>{
 const w=new World(),area=recommendedArea(3000);w.half=area/2;w.velocityIterations=4;w.positionIterations=2;
 makePopulation(3000,area).forEach(b=>w.add(b));for(let i=0;i<60;i++)w.step(1/60);
 assert.equal(w.bodies.length,3000);assert.ok(w.bodies.every(b=>[...b.p,...b.v,...b.w].every(Number.isFinite)));
});
