// SI-like units: world unit=m, mass=kg, time=s. All vectors are arrays.
export const V={
 add:(a,b)=>a.map((x,i)=>x+b[i]), sub:(a,b)=>a.map((x,i)=>x-b[i]),
 mul:(a,s)=>a.map(x=>x*s), dot:(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 len:a=>Math.hypot(...a), norm:a=>{const n=Math.hypot(...a);return n>1e-12?a.map(x=>x/n):[1,0,0]}
};
const zero=()=>[0,0,0], clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export const overlap=(a,b)=>a.min.every((x,i)=>x<=b.max[i]&&a.max[i]>=b.min[i]);
const contains=(a,b)=>a.min.every((x,i)=>x<=b.min[i]&&a.max[i]>=b.max[i]);
export class Octree {
 constructor(bounds,depth=0,maxDepth=5,capacity=6){this.bounds=bounds;this.depth=depth;this.maxDepth=maxDepth;this.capacity=capacity;this.items=[];this.children=null;}
 split(){
  const {min,max}=this.bounds,c=V.mul(V.add(min,max),.5);
  this.children=Array.from({length:8},(_,n)=>new Octree({min:min.map((x,i)=>n&(1<<i)?c[i]:x),max:max.map((x,i)=>n&(1<<i)?x:c[i])},this.depth+1,this.maxDepth,this.capacity));
  const items=this.items;this.items=[];for(const e of items)this.insert(e);
 }
 insert(e){
  if(!contains(this.bounds,e.bounds))throw new Error('Out-of-bounds octree insertion');
  if(this.children){const child=this.children.find(c=>contains(c.bounds,e.bounds));if(child){child.insert(e);return;}}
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
  Object.assign(this,{id:nextId++,p:[...p],v:[...v],w:[...w],q:[0,0,0,1],r,m,color,im:1/m,ii:5/(2*m*r*r),force:zero(),torque:zero()});
 }
 aabb(){return {min:this.p.map(x=>x-this.r),max:this.p.map(x=>x+this.r)};}
 applyForce(f,point=this.p){this.force=V.add(this.force,f);this.torque=V.add(this.torque,V.cross(V.sub(point,this.p),f));}
 applyTorque(t){this.torque=V.add(this.torque,t);}
 impulse(j,point=this.p){this.v=V.add(this.v,V.mul(j,this.im));this.w=V.add(this.w,V.mul(V.cross(V.sub(point,this.p),j),this.ii));}
 integrateRotation(dt){const [x,y,z,s]=this.q,[a,b,c]=this.w;const q=[x+.5*dt*(a*s+b*z-c*y),y+.5*dt*(-a*z+b*s+c*x),z+.5*dt*(a*y-b*x+c*s),s-.5*dt*(a*x+b*y+c*z)];const n=Math.hypot(...q);this.q=q.map(x=>x/n);}
}
const velocityAt=(b,r)=>b?V.add(b.v,V.cross(b.w,r)):zero();
const effective=(b,r,n)=>b?b.im+b.ii*V.dot(V.cross(r,n),V.cross(r,n)):0;
function contact(a,b,n,depth,point,wall=''){
 const ra=V.sub(point,a.p),rb=b?V.sub(point,b.p):zero();
 const vn=V.dot(V.sub(velocityAt(b,rb),velocityAt(a,ra)),n);
 return {a,b,n,depth,point,ra,rb,wall,vn,jn:0,jt:zero()};
}
function pair(a,b){
 const d=V.sub(b.p,a.p),dist=V.len(d),depth=a.r+b.r-dist;
 if(depth<0)return null;
 const n=dist>1e-10?V.mul(d,1/dist):V.norm(V.sub(a.v,b.v));
 const point=V.add(a.p,V.mul(n,a.r-depth*.5));
 return contact(a,b,n,depth,point);
}
const apply=(c,j)=>{c.a.impulse(V.mul(j,-1),c.point);if(c.b)c.b.impulse(j,c.point);};
function solve(c,e,mu){
 const {a,b,n,ra,rb}=c;
 let rel=V.sub(velocityAt(b,rb),velocityAt(a,ra));
 const k=effective(a,ra,n)+effective(b,rb,n);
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
export class World{
 constructor(){this.bodies=[];this.gravity=9.81;this.restitution=.42;this.friction=.55;this.half=7;this.ceiling=12;this.steps=0;this.contacts=[];this.tree=null;this.candidates=0;}
 add(opts){const b=new Body(opts);this.bodies.push(b);return b;}
 buildTree(){
  const entries=this.bodies.map(b=>({b,bounds:b.aabb()}));
  const extent=Math.max(this.half,this.ceiling,...entries.flatMap(e=>[...e.bounds.min.map(Math.abs),...e.bounds.max.map(Math.abs)]))+1;
  const root=new Octree({min:[-extent,-extent,-extent],max:[extent,extent,extent]});
  entries.forEach(e=>root.insert(e));this.tree=root;return entries;
 }
 detect(){
  const entries=this.buildTree(),cs=[];this.candidates=0;
  for(const e of entries){
   const a=e.b;
   for(const other of this.tree.query(e.bounds)){if(other.b.id<=a.id)continue;this.candidates++;const c=pair(a,other.b);if(c)cs.push(c);}
   // normal points from sphere toward wall (wall has inverse mass 0)
   for(const [axis,limit,sign,name] of [[1,0,-1,'floor'],[0,-this.half,-1,'left'],[0,this.half,1,'right'],[2,-this.half,-1,'front'],[2,this.half,1,'back'],[1,this.ceiling,1,'ceiling']]){
    const depth=a.r+sign*(a.p[axis]-limit);
    if(depth<0)continue;
    const n=zero();n[axis]=sign;const point=V.add(a.p,V.mul(n,a.r));cs.push(contact(a,null,n,depth,point,name));
   }
  }
  return cs;
 }
 step(dt=1/240){
  // Semi-implicit Euler; substep is small enough for demo's speed/size limits.
  for(const b of this.bodies){b.v=V.add(b.v,V.mul(V.add(V.mul(b.force,b.im),[0,-this.gravity,0]),dt));b.w=V.add(b.w,V.mul(b.torque,b.ii*dt));b.force=zero();b.torque=zero();b.p=V.add(b.p,V.mul(b.v,dt));}
  const cs=this.detect();
  for(let i=0;i<10;i++)for(const c of cs)solve(c,this.restitution,this.friction);
  // Split position correction: never changes linear/angular velocity or adds bounce.
  // Recompute contacts each position pass so stacked contacts share corrections.
  for(let pass=0;pass<3;pass++){
   for(const c of pass===0?cs:this.detect()){
    const im=c.a.im+(c.b?.im??0),depth=Math.max(c.depth-.002,0);
    const corr=V.mul(c.n,Math.min(.15,depth*.55)/im);
    c.a.p=V.sub(c.a.p,V.mul(corr,c.a.im));if(c.b)c.b.p=V.add(c.b.p,V.mul(corr,c.b.im));
   }
  }
  for(const b of this.bodies){b.integrateRotation(dt);b.w=V.mul(b.w,Math.exp(-.025*dt));}
  this.contacts=cs;this.buildTree();this.steps++;
 }
 energy(){return this.bodies.reduce((s,b)=>s+.5*b.m*V.dot(b.v,b.v)+.5/b.ii*V.dot(b.w,b.w)+b.m*this.gravity*b.p[1],0);}
}
