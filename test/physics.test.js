import test from 'node:test';import assert from 'node:assert/strict';import {World,Octree,V,overlap} from '../src/physics.js';
const near=(a,b,t=.02)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
test('Octree agrees with exhaustive AABB search including boundaries and ancestors',()=>{
 const w=new World();let seed=11;const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/2**32);
 for(let i=0;i<100;i++)w.add({p:[(rand()-.5)*12,rand()*10,(rand()-.5)*12],r:.3+rand()});
 const es=w.buildTree();for(const e of es)assert.deepEqual(w.tree.query(e.bounds).map(x=>x.b.id).sort((a,b)=>a-b),es.filter(x=>overlap(x.bounds,e.bounds)).map(x=>x.b.id).sort((a,b)=>a-b));
});
test('frictionless elastic equal-mass impact exchanges velocity',()=>{
 const w=new World();w.gravity=0;w.friction=0;w.restitution=1;
 const a=w.add({p:[-1,4,0],v:[2,0,0]}),b=w.add({p:[1,4,0],v:[-2,0,0]});
 for(let i=0;i<100;i++)w.step();near(a.v[0],-2);near(b.v[0],2);
});
test('separating overlapping bodies are not given a rebound impulse',()=>{
 const w=new World();w.gravity=0;const a=w.add({p:[-.3,4,0],v:[-1,0,0]}),b=w.add({p:[.3,4,0],v:[1,0,0]});w.step();near(a.v[0],-1);near(b.v[0],1);assert.ok(V.len(V.sub(a.p,b.p))>.8);
});
test('off-center impulse preserves linear and angular impulse',()=>{
 const w=new World();const a=w.add({p:[0,5,0],r:1,m:2});a.impulse([0,0,4],[1,5,0]);near(a.v[2],2);near(a.w[1],-5);
});
test('applied force creates torque at offset',()=>{
 const w=new World();w.gravity=0;const a=w.add({p:[0,5,0],r:1,m:2});a.applyForce([0,0,4],[1,5,0]);w.step(.01);near(a.v[2],.02);near(a.w[1],-.05);
});
test('floor friction transfers horizontal speed to spin and rests without sinking',()=>{
 const w=new World();w.restitution=0;const b=w.add({p:[0,.5,0],v:[3,0,0],r:.5});
 for(let i=0;i<240;i++)w.step();assert.ok(b.w[2]<-1);near(b.p[1],.5,.01);near(b.v[0]+b.r*b.w[2],0,.04);
});
test('degenerate coincident spheres remain finite and depenetrate',()=>{
 const w=new World();w.gravity=0;const a=w.add({p:[0,5,0]}),b=w.add({p:[0,5,0]});for(let i=0;i<20;i++)w.step();assert.ok([...a.p,...b.p,...a.v,...b.w].every(Number.isFinite));assert.ok(V.len(V.sub(a.p,b.p))>.95);
});

test('sleeping isolated floor sphere wakes on force and gravity change',()=>{
 const w=new World();const b=w.add({p:[0,.5,0],r:.5});for(let i=0;i<200;i++)w.step();assert.equal(b.sleeping,true);assert.equal(w.sleepingCount,1);
 b.impulse([1,0,0]);w.step();assert.equal(b.sleeping,false);assert.ok(b.v[0]>0);
 b.p=[0,.5,0];b.v=[0,0,0];b.w=[0,0,0];for(let i=0;i<200;i++)w.step();assert.equal(b.sleeping,true);
 w.gravity=0;w.step();assert.equal(b.sleeping,false);
});
test('awake sphere wakes sleeping sphere without duplicate contact',()=>{
 const w=new World();w.restitution=0;const b=w.add({p:[0,.5,0],r:.5});for(let i=0;i<150;i++)w.step();assert.equal(b.sleeping,true);
 const a=w.add({p:[-1.001,.5,0],r:.5,v:[3,0,0]});w.step();assert.equal(b.sleeping,false);assert.equal(w.contacts.filter(c=>c.b).length,1);assert.ok(b.v[0]>0);
});
