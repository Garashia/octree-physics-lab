import {V} from './physics.js';

// Camera-relative horizontal direction. Normalized so diagonals are not faster.
export function moveDirection(x,z,forward=[0,0,-1]){
 const horizontal=[forward[0],0,forward[2]];
 const f=V.len(horizontal)>1e-6?V.norm(horizontal):[0,0,-1];
 const right=[-f[2],0,f[0]];
 const d=V.add(V.mul(right,x),V.mul(f,z));
 const len=V.len(d);return len>1?V.mul(d,1/len):d;
}
export function isGrounded(body,world){
 if(body.v[1]>.65)return false;
 if(body.p[1]<=body.r+.025)return true;
 return world.contacts.some(c=>{
  if(c.a===body)return -c.n[1]>.55&&c.jn>0;
  if(c.b===body)return c.n[1]>.55&&c.jn>0;
  return false;
 });
}
export class PlayerMotor{
 constructor(body){this.body=body;this.jumpBuffer=0;this.jumpLock=0;}
 requestJump(){this.jumpBuffer=.14;}
 clear(){this.jumpBuffer=0;}
 step(world,dt,direction){
  const b=this.body,grounded=isGrounded(b,world);
  this.jumpLock=Math.max(0,this.jumpLock-dt);
  if(grounded){
   // v = ω × (0,r,0) for rolling; motor works through contact friction.
   const target=V.mul(V.cross([0,1,0],direction),5.2/b.r);
   const error=[target[0]-b.w[0],0,target[2]-b.w[2]];
   const raw=V.mul(error,(1/b.ii)*10);
   const max=b.m*Math.max(world.gravity,1)*b.r*.85;
   const len=V.len(raw);b.applyTorque(len>max?V.mul(raw,max/len):raw);
   // Impulse at center gives vertical velocity; no teleport and no extra spin.
   if(this.jumpBuffer>0&&this.jumpLock===0){
    b.impulse([0,b.m*Math.max(0,6-b.v[1]),0]);this.jumpBuffer=0;this.jumpLock=.18;
   }
  }
  this.jumpBuffer=Math.max(0,this.jumpBuffer-dt);
 }
}
