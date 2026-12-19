// SI-like units: world unit=m, mass=kg, time=s. All vectors are arrays.
export const V={
 add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
 mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 len:a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]),norm:a=>{const n=Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);return n>1e-12?[a[0]/n,a[1]/n,a[2]/n]:[1,0,0]}
};
const zero=()=>[0,0,0], clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export const overlap=(a,b)=>a.min[0]<=b.max[0]&&a.max[0]>=b.min[0]&&a.min[1]<=b.max[1]&&a.max[1]>=b.min[1]&&a.min[2]<=b.max[2]&&a.max[2]>=b.min[2];
const contains=(a,b)=>a.min[0]<=b.min[0]&&a.max[0]>=b.max[0]&&a.min[1]<=b.min[1]&&a.max[1]>=b.max[1]&&a.min[2]<=b.min[2]&&a.max[2]>=b.max[2];
export class Octree {
 constructor(bounds,depth=0,maxDepth=8,capacity=12){this.region=bounds;this.depth=depth;this.maxDepth=maxDepth;this.capacity=capacity;this.items=[];this.children=null;this.center=V.mul(V.add(bounds.min,bounds.max),.5);const margin=depth?V.mul(V.sub(bounds.max,bounds.min),.25):[0,0,0];this.bounds={min:V.sub(bounds.min,margin),max:V.add(bounds.max,margin)};}
 split(){
  const {min,max}=this.region,c=this.center;
  this.children=Array.from({length:8},(_,n)=>new Octree({min:min.map((x,i)=>n&(1<<i)?c[i]:x),max:max.map((x,i)=>n&(1<<i)?x:c[i])},this.depth+1,this.maxDepth,this.capacity));
  const items=this.items;this.items=[];for(const e of items)this.insert(e);
 }
 insert(e){
  if(!contains(this.bounds,e.bounds))throw new Error('Out-of-bounds octree insertion');
  if(this.children){const c=this.center,b=e.bounds;let i=0;for(let a=0;a<3;a++)if(b.min[a]+b.max[a]>=2*c[a])i|=1<<a;const child=this.children[i];if(contains(child.bounds,b)){child.insert(e);return;}}
  this.items.push(e);
  if(!this.children&&this.items.length>this.capacity&&this.depth<this.maxDepth)this.split();
 }
 query(bounds,out=[]){
  if(!overlap(bounds,this.bounds))return out;
  for(const e of this.items)if(overlap(bounds,e.bounds))out.push(e);
  for(const child of this.children??[])child.query(bounds,out);
  return out;
 }
 nodes(out=[]){out.push(this);for(const c of this.children??[])c.nodes(out);return out;}
}
let nextId=1;
export class Body{
 constructor({p=[0,2,0],v=zero(),w=zero(),r=.48,m=1,color=0x48c6d9}={}){
  if(r<=0||m<=0)throw new RangeError('radius and mass must be positive');
  Object.assign(this,{id:nextId++,p:[...p],v:[...v],w:[...w],q:[0,0,0,1],r,m,color,im:1/m,ii:5/(2*m*r*r),force:zero(),torque:zero(),sleeping:false,sleepTime:0,neverSleep:false});
 }
 aabb(){const [x,y,z]=this.p,r=this.r;return {min:[x-r,y-r,z-r],max:[x+r,y+r,z+r]};}
 wake(){this.sleeping=false;this.sleepTime=0;}
 applyForce(f,point=this.p){if(V.dot(f,f)>0)this.wake();this.force=V.add(this.force,f);this.torque=V.add(this.torque,V.cross(V.sub(point,this.p),f));}
 applyTorque(t){if(V.dot(t,t)>0)this.wake();this.torque=V.add(this.torque,t);}
 impulse(j,point=this.p){if(V.dot(j,j)>0)this.wake();this._impulse(j,point);}
 _impulse(j,point){const r=V.sub(point,this.p),c=V.cross(r,j);for(let i=0;i<3;i++){this.v[i]+=j[i]*this.im;this.w[i]+=c[i]*this.ii;}}
 integrateRotation(dt){const [x,y,z,s]=this.q,[a,b,c]=this.w;const q=[x+.5*dt*(a*s+b*z-c*y),y+.5*dt*(-a*z+b*s+c*x),z+.5*dt*(a*y-b*x+c*s),s-.5*dt*(a*x+b*y+c*z)];const n=Math.hypot(...q);this.q=q.map(x=>x/n);}
}
const velocityAt=(b,r)=>b?V.add(b.v,V.cross(b.w,r)):zero();
const effective=(b,r,n)=>b?b.im+b.ii*V.dot(V.cross(r,n),V.cross(r,n)):0;
function contact(a,b,n,depth,point,wall=''){
 const ra=V.sub(point,a.p),rb=b?V.sub(point,b.p):zero();
 const vn=V.dot(V.sub(velocityAt(b,rb),velocityAt(a,ra)),n);
 return {a,b,n,depth,point,ra,rb,wall,vn,jn:0,jt:zero(),k:effective(a,ra,n)+effective(b,rb,n)};
}
function pair(a,b){
 const d=V.sub(b.p,a.p),dist=V.len(d),depth=a.r+b.r-dist;
 if(depth<0)return null;
 const n=dist>1e-10?V.mul(d,1/dist):V.norm(V.sub(a.v,b.v));
 const point=V.add(a.p,V.mul(n,a.r-depth*.5));
 return contact(a,b,n,depth,point);
}
const apply=(c,j)=>{if(V.dot(j,j)<1e-24)return;c.a._impulse(V.mul(j,-1),c.point);if(c.b)c.b._impulse(j,c.point);};
function solve(c,e,mu){
 const {a,b,n,ra,rb}=c;
 let rel=V.sub(velocityAt(b,rb),velocityAt(a,ra));
 const k=c.k;
 const bounce=c.vn < -0.7 ? -e*c.vn : 0;
 const old=c.jn;c.jn=Math.max(0,old+(bounce-V.dot(rel,n))/k);
 apply(c,V.mul(n,c.jn-old));
 rel=V.sub(velocityAt(b,rb),velocityAt(a,ra));
 const tang=V.sub(rel,V.mul(n,V.dot(rel,n))),speed=V.len(tang);
 if(speed<1e-10)return;
 const t=V.mul(tang,1/speed),kt=effective(a,ra,t)+effective(b,rb,t);
 let next=V.sub(c.jt,V.mul(t,speed/kt));const limit=mu*c.jn,len=V.len(next);
 if(len>limit&&len>0)next=V.mul(next,limit/len);
 apply(c,V.sub(next,c.jt));c.jt=next;
}
const WALLS=[[1,-1,'floor'],[0,-1,'left'],[0,1,'right'],[2,-1,'front'],[2,1,'back'],[1,1,'ceiling']];
export class World{
 constructor(){this.bodies=[];this.gravity=9.81;this.restitution=.42;this.friction=.55;this.half=7;this.ceiling=12;this.steps=0;this.contacts=[];this.tree=null;this.candidates=0;this.velocityIterations=10;this.positionIterations=3;this.sleepEnabled=true;this.sleepingCount=0;this.activeCount=0;this._lastGravity=this.gravity;}
 add(opts){const b=new Body(opts);this.bodies.push(b);this.tree=null;return b;}
 buildTree(){
  const entries=this.bodies.map(b=>({b,bounds:b.aabb()}));
  const min=[-this.half-1,-1,-this.half-1],max=[this.half+1,this.ceiling+1,this.half+1];
  for(const e of entries)for(let i=0;i<3;i++){min[i]=Math.min(min[i],e.bounds.min[i]-.01);max[i]=Math.max(max[i],e.bounds.max[i]+.01);}
  const root=new Octree({min,max});for(const e of entries)root.insert(e);this.tree=root;return entries;
 }
 detect(){
  const entries=this.buildTree(),cs=[],hits=[],active=new Set(entries.filter(e=>!e.b.sleeping).map(e=>e.b));this.candidates=0;
  for(const e of entries){
   const a=e.b;if(!active.has(a))continue;
   hits.length=0;this.tree.query(e.bounds,hits);
   for(const other of hits){
    const b=other.b;if(b===a||(active.has(b)&&b.id<a.id))continue;
    this.candidates++;const c=pair(a,b);if(c){if(b.sleeping)b.wake();cs.push(c);}
   }
   for(const [axis,sign,name] of WALLS){
    const limit=axis===1?(sign<0?0:this.ceiling):sign*this.half;
    const depth=a.r+sign*(a.p[axis]-limit);if(depth<0)continue;
    const n=zero();n[axis]=sign;const point=V.add(a.p,V.mul(n,a.r));cs.push(contact(a,null,n,depth,point,name));
   }
  }
  return cs;
 }
 step(dt=1/240){
  if(this.gravity!==this._lastGravity||!this.sleepEnabled){for(const b of this.bodies)if(b.sleeping)b.wake();this._lastGravity=this.gravity;}
  // Isolated floor sleepers remain in broadphase, but do not integrate or solve
  // until an awake body overlaps them or an external force wakes them.
  let awake=0;
  for(const b of this.bodies){
   if(b.sleeping&&!b.neverSleep)continue;if(b.sleeping)b.wake();awake++;
   for(let i=0;i<3;i++){b.v[i]+=(b.force[i]*b.im-(i===1?this.gravity:0))*dt;b.w[i]+=b.torque[i]*b.ii*dt;b.force[i]=0;b.torque[i]=0;b.p[i]+=b.v[i]*dt;}
  }
  if(!awake){this.sleepingCount=this.bodies.length;this.activeCount=0;this.contacts=[];this.candidates=0;if(!this.tree)this.buildTree();this.steps++;return;}
  const cs=this.detect();
  for(let i=0;i<this.velocityIterations;i++)for(const c of cs)solve(c,this.restitution,this.friction);
  // Refresh penetration on the same manifold instead of rebuilding the octree
  // three more times. Newly introduced contacts are detected next fixed step.
  const touching=new Set();
  for(const c of cs)if(c.b){touching.add(c.a);touching.add(c.b);}
  for(let pass=0;pass<this.positionIterations;pass++)for(const c of cs){
   let n=c.n,depth;
   if(c.b){const d=V.sub(c.b.p,c.a.p),dist=V.len(d);depth=c.a.r+c.b.r-dist;if(dist>1e-10)n=V.mul(d,1/dist);}
   else{const axis=n[0]?0:n[1]?1:2,sign=n[axis],limit=axis===1?(sign<0?0:this.ceiling):sign*this.half;depth=c.a.r+sign*(c.a.p[axis]-limit);}
   depth=Math.max(depth-.002,0);if(depth===0)continue;
   const im=c.a.im+(c.b?.im??0),amt=Math.min(.15,depth*.55)/im;
   for(let i=0;i<3;i++){c.a.p[i]-=n[i]*amt*c.a.im;if(c.b)c.b.p[i]+=n[i]*amt*c.b.im;}
  }
  const damping=Math.exp(-.025*dt);let asleep=0;
  for(const b of this.bodies){
   if(!b.sleeping){
    b.integrateRotation(dt);for(let i=0;i<3;i++)b.w[i]*=damping;
    // Conservative sleep: only isolated floor contacts, never a suspended stack.
    if(this.sleepEnabled&&!b.neverSleep&&!touching.has(b)&&this.gravity>0&&b.p[1]<=b.r+.004&&V.dot(b.v,b.v)<.0004&&V.dot(b.w,b.w)<.0016){
     b.sleepTime+=dt;if(b.sleepTime>.45){b.sleeping=true;b.v.fill(0);b.w.fill(0);b.p[1]=b.r;}
    }else b.sleepTime=0;
   }
   if(b.sleeping)asleep++;
  }
  this.sleepingCount=asleep;this.activeCount=this.bodies.length-asleep;this.contacts=cs;this.steps++;
 }
 energy(){return this.bodies.reduce((s,b)=>s+.5*b.m*V.dot(b.v,b.v)+.5/b.ii*V.dot(b.w,b.w)+b.m*this.gravity*b.p[1],0);}
}
