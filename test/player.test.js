import test from 'node:test';
import assert from 'node:assert/strict';
import {World,V} from '../src/physics.js';
import {PlayerMotor,isGrounded,moveDirection} from '../src/player.js';
const dt=1/240,run=(world,motor,seconds,dir=[0,0,0])=>{for(let i=0;i<Math.round(seconds/dt);i++){motor.step(world,dt,dir);world.step(dt);}};
const make=(friction=.55)=>{const world=new World();world.friction=friction;world.restitution=0;const body=world.add({p:[0,.66,0],r:.66,m:1.8});return {world,body,motor:new PlayerMotor(body)}};
test('camera-relative cardinal directions and normalized diagonals',()=>{
 assert.deepEqual(moveDirection(1,0),[1,0,0]);assert.deepEqual(moveDirection(0,1),[0,0,-1]);
 const d=moveDirection(1,1);assert.ok(Math.abs(V.len(d)-1)<1e-10);assert.ok(d[0]>0&&d[2]<0);
 assert.deepEqual(moveDirection(1,0,[1,0,0]),[0,0,1]);
});
test('motor drives translation through torque and contact friction',()=>{
 const {world,body,motor}=make();run(world,motor,.8,[1,0,0]);assert.ok(body.p[0]>.5);assert.ok(body.w[2]<-.8);assert.ok(body.v[0]>1);
});
test('frictionless floor prevents traction although ball rotates',()=>{
 const {world,body,motor}=make(0);run(world,motor,.8,[1,0,0]);assert.ok(Math.abs(body.p[0])<1e-8);assert.ok(body.w[2]<-1);
});
test('jump is a vertical impulse only when grounded',()=>{
 const {world,body,motor}=make();assert.ok(isGrounded(body,world));motor.requestJump();run(world,motor,.12);assert.ok(body.p[1]>.9);assert.ok(body.v[1]>0);assert.equal(isGrounded(body,world),false);const vy=body.v[1];motor.requestJump();run(world,motor,.08);assert.ok(body.v[1]<vy);run(world,motor,2);assert.ok(isGrounded(body,world));assert.ok(body.p[1]<.69);
});
test('move plus jump preserves existing horizontal velocity',()=>{
 const {world,body,motor}=make();run(world,motor,.6,[1,0,0]);const vx=body.v[0];motor.requestJump();run(world,motor,.08,[1,0,0]);assert.ok(body.v[0]>vx*.98);assert.ok(body.v[1]>0);
});
test('releasing movement brakes via ground friction',()=>{
 const {world,body,motor}=make();run(world,motor,.8,[1,0,0]);const speed=body.v[0];run(world,motor,.8);assert.ok(Math.abs(body.v[0])<speed*.7);
});
