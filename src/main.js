import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {World,V} from './physics.js';
import {PlayerMotor,isGrounded,moveDirection} from './player.js?v=3';
const $=id=>document.getElementById(id);
const world=new World(), colors=[0x37b6ca,0xf0b76a,0xb99bf1,0x76d7a3,0xf181a3,0x7a9ff5];
const scene=new THREE.Scene();scene.background=new THREE.Color(0x101c2b);scene.fog=new THREE.Fog(0x101c2b,32,65);
const camera=new THREE.PerspectiveCamera(46,1,.1,110);
let renderer, fallback=false;
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){fallback=true;renderer=canvasRenderer();document.querySelector('.caption').lastChild.textContent=' SOFTWARE PREVIEW · WebGL unavailable';}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;$('scene').append(renderer.domElement);

// Canvas fallback uses the same Three.js camera, quaternion and raycaster.
// Only rasterization changes; collision simulation and all controls remain the same.
function canvasRenderer(){
 const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');let w=1,h=1,dpr=1;
 const project=(v)=>{const p=new THREE.Vector3(...v).project(camera);return [(p.x+1)*w/2,(1-p.y)*h/2,p.z];};
 const segment=(a,b)=>{const p=project(a),q=project(b);ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);};
 const polygon=points=>{ctx.beginPath();points.forEach((p,i)=>{const q=project(p);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);});ctx.closePath();};
 const segments=(obj,color)=>{const a=obj.geometry.getAttribute('position');if(!a)return;ctx.beginPath();for(let i=0;i<a.count;i+=2)segment([a.getX(i),a.getY(i),a.getZ(i)],[a.getX(i+1),a.getY(i+1),a.getZ(i+1)]);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();};
 return {domElement:canvas,shadowMap:{},setPixelRatio(n){dpr=n;},setSize(x,y){w=x;h=y;canvas.width=Math.round(x*dpr);canvas.height=Math.round(y*dpr);},
 render(){
  camera.updateMatrixWorld();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#101b29');bg.addColorStop(1,'#172b3d');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  polygon([[-7,0,-7],[7,0,-7],[7,0,7],[-7,0,7]]);ctx.fillStyle='#283b50';ctx.fill();ctx.strokeStyle='#6c99ad';ctx.stroke();
  ctx.beginPath();for(let i=-6;i<=6;i++){segment([i,0,-7],[i,0,7]);segment([-7,0,i],[7,0,i]);}ctx.strokeStyle='#3e566a';ctx.stroke();
  segments(treeLines,'#62bdcc45');
  const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
  const draw=world.bodies.map(b=>({b,p:project(b.p),d:camera.position.distanceTo(new THREE.Vector3(...b.p))})).sort((a,b)=>b.d-a.d);
  for(const {b,p} of draw){
   const edge=project(V.add(b.p,[right.x*b.r,right.y*b.r,right.z*b.r]));const r=Math.max(1,Math.hypot(edge[0]-p[0],edge[1]-p[1]));if(p[2]>1||p[2]<-1)continue;
   const ground=project([b.p[0],0,b.p[2]]);ctx.beginPath();ctx.ellipse(ground[0],ground[1],r*.95,r*.38,0,0,Math.PI*2);ctx.fillStyle='#030c16a0';ctx.fill();
   const c=new THREE.Color(b.color);const base='#'+c.getHexString(),dark='#'+c.clone().multiplyScalar(.23).getHexString();const g=ctx.createRadialGradient(p[0]-r*.35,p[1]-r*.4,r*.08,p[0],p[1],r);g.addColorStop(0,b.isPlayer?'#8e98a4':'#f1f8ff');g.addColorStop(.4,base);g.addColorStop(1,dark);
   ctx.beginPath();ctx.arc(p[0],p[1],r,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();if(b.isPlayer){ctx.strokeStyle='#aeb9c3';ctx.lineWidth=1.5;ctx.stroke();}
   // Mark the visible local axes on the sphere to show physical rotation.
   ctx.save();ctx.clip();const q=new THREE.Quaternion(...b.q);const toward=V.norm(V.sub([camera.position.x,camera.position.y,camera.position.z],b.p));
   for(const axis of [[1,0,0],[0,1,0],[0,0,1]]){const u=new THREE.Vector3(...axis).applyQuaternion(q).toArray();if(V.dot(u,toward)<0)continue;const tip=project(V.add(b.p,V.mul(u,b.r*.87)));ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(tip[0],tip[1]);ctx.lineWidth=Math.max(1,r*.10);ctx.strokeStyle=b.isPlayer?'#8693a3':'#263c50b0';ctx.stroke();ctx.beginPath();ctx.arc(tip[0],tip[1],Math.max(2,r*.1),0,Math.PI*2);ctx.fillStyle='#f1f9ff';ctx.fill();}ctx.restore();
   if(selected===b||b.isPlayer){ctx.beginPath();ctx.arc(p[0],p[1],r+4,0,Math.PI*2);ctx.strokeStyle='#68f5df';ctx.lineWidth=2;ctx.stroke();}
  }segments(normalLines,'#fca0c7');segments(velocityLines,'#f4d27f');
 }
 };
}
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.49;controls.minDistance=7;controls.maxDistance=50;
function resetCamera(){if(player){const [x,,z]=player.p;camera.position.set(x+9,9,z+12);controls.target.set(x,.9,z);}else{camera.position.set(16,12,20);controls.target.set(0,2,0);}controls.update();}$('camera').onclick=resetCamera;
scene.add(new THREE.HemisphereLight(0xd6ebff,0x283950,2.1));const light=new THREE.DirectionalLight(0xffe1c0,3.4);light.position.set(-6,14,7);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.5,far:35});light.shadow.normalBias=.025;scene.add(light);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.MeshStandardMaterial({color:0x243449,roughness:.8,metalness:.13}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(14,14,0x7197ac,0x3b526a);grid.position.y=.012;scene.add(grid);
const border=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(14,.2,14)),new THREE.LineBasicMaterial({color:0x5a8395}));border.position.y=.1;scene.add(border);
const meshes=new Map(), geom=new THREE.SphereGeometry(1,32,24);
const texture=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,512,256);ctx.fillStyle='#334459';for(let x=0;x<512;x+=128)ctx.fillRect(x,0,16,256);ctx.fillRect(0,116,512,12);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
const selectedRing=new THREE.Mesh(new THREE.RingGeometry(1.04,1.13,64),new THREE.MeshBasicMaterial({color:0x68f5df,side:THREE.DoubleSide,transparent:true,opacity:.9}));selectedRing.rotation.x=-Math.PI/2;scene.add(selectedRing);
const treeLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x64c8db,transparent:true,opacity:.22,depthWrite:false}));
const normalLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xfca0c7}));const velocityLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xf4d27f}));scene.add(treeLines,normalLines,velocityLines);
let selected=null,player=null,motor=null,preset='player',paused=false,acc=0,serial=0;
const playerTexture=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#14171c';ctx.fillRect(0,0,512,256);ctx.fillStyle='#727a85';for(let x=0;x<512;x+=128)ctx.fillRect(x,0,7,256);ctx.fillRect(0,124,512,7);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
function add(opts={}){if(world.bodies.length>=80)return null;const b=world.add({color:colors[world.bodies.length%colors.length],...opts});b.isPlayer=!!opts.player;const m=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({map:b.isPlayer?playerTexture:texture,color:b.isPlayer?0xffffff:b.color,roughness:b.isPlayer?.4:.32,metalness:b.isPlayer?.22:.12}));m.scale.setScalar(b.r);m.castShadow=true;m.receiveShadow=true;m.userData.body=b;scene.add(m);meshes.set(b.id,m);return b;}
const descriptions={player:'黒い球を転がして、他の剛体に衝突させよう。摩擦が小さいほど滑りやすくなる。',collision:'異なる方向から球が衝突。摩擦により角運動量が生じる経過を観察。',pile:'多数の球が落下し、床と互いの接触で押し出される様子を確認。',rolling:'初期角速度ゼロの球に床摩擦が働き、滑りから転がりへ変化。',torque:'空中の球に偏心インパルスを与えると、並進と回転が同時に生じる。'};
function reset(which=preset){preset=which;for(const m of meshes.values()){scene.remove(m);m.material.dispose();}meshes.clear();world.bodies=[];world.contacts=[];world.candidates=0;world.steps=0;acc=0;selected=null;player=null;motor=null;serial=0;clearInput();
 if(which==='player'){player=add({p:[0,.66,3.6],r:.66,m:1.8,color:0x15171d,player:true});motor=new PlayerMotor(player);selected=player;for(let i=0;i<12;i++){const x=(i%4-1.5)*2.25,z=-3.8+Math.floor(i/4)*2;add({p:[x,.49,z],r:.45+(i%3)*.06,m:.8+(i%3)*.4});}}
 if(which==='collision'){selected=add({p:[-4,1.1,-.35],v:[5.5,0,0],r:.66,m:1.6});add({p:[2.8,1.1,.25],v:[-2.5,0,0],r:.7,m:1.9});for(let i=0;i<8;i++)add({p:[(i%4-1.5)*2.4,1.5+Math.floor(i/4)*2,-4.5],r:.42,m:.8});}
 if(which==='pile'){for(let y=0;y<3;y++)for(let z=0;z<3;z++)for(let x=0;x<3;x++)add({p:[(x-1)*1.05,2+y*1.18,(z-1)*1.05],r:.46,m:1,v:[0,0,0]});selected=world.bodies[13];}
 if(which==='rolling'){selected=add({p:[-4,.62,0],v:[5,0,0],r:.6,m:1.5});add({p:[-4,.62,2.4],v:[3,0,0],r:.6,m:1.5});}
 if(which==='torque'){selected=add({p:[0,6,0],r:.82,m:2});selected.impulse([3,0,0],[0,6.68,0]);add({p:[2,3,-2],r:.52,m:1});}
 world.buildTree();document.body.classList.toggle('player-mode',!!player);document.body.classList.remove('settings-open');$('settingsToggle').setAttribute('aria-expanded','false');$('settingsToggle').textContent='設定';$('playerHud').hidden=!player;resetCamera();$('description').textContent=descriptions[which];document.querySelectorAll('[data-preset]').forEach(e=>e.classList.toggle('sel',e.dataset.preset===which));requestAnimationFrame(()=>{const strip=document.querySelector('.presets'),active=strip.querySelector('.sel');if(active&&strip.scrollWidth>strip.clientWidth){strip.scrollLeft=Math.max(0,active.offsetLeft-strip.offsetLeft-(strip.clientWidth-active.offsetWidth)/2);}});sync();debug();metrics();
}
function setPaused(p){paused=p;if(p)clearInput();$('pause').textContent=p?'再生':'一時停止';$('state').textContent=p?'● PAUSED':'● RUNNING';acc=0;}
$('pause').onclick=()=>setPaused(!paused);$('step').onclick=()=>{setPaused(true);advance();sync();debug();metrics();};$('reset').onclick=()=>reset();document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{reset(b.dataset.preset);setPaused(false);});
for(const id of ['gravity','restitution','friction','speed']){const input=$(id),update=()=>{let n=Number(input.value);$(id+'Val').textContent=n.toFixed(id==='gravity'?1:2)+(id==='speed'?'×':id==='gravity'?' m/s²':'');if(id!=='speed')world[id]=n;};input.oninput=update;update();}
$('strike').onclick=()=>{if(selected){const b=selected;b.impulse([b.m*2.8,0,0],V.add(b.p,[0,b.r*.82,0]));sync();metrics();}};
$('spin').onclick=()=>{if(selected){selected.applyTorque([0,0,60]);if(paused){world.step();sync();debug();metrics();}}};
$('spawn').onclick=()=>{const i=serial++;const b=add({p:[Math.sin(i*2.4)*3,8+(i%3)*.8,Math.cos(i*2.4)*3],r:.43+.1*(i%3),m:1+(i%3)*.4});if(b){selected=b;world.buildTree();sync();debug();metrics();}};
function sync(){if(player){const dx=player.p[0]-controls.target.x,dz=player.p[2]-controls.target.z;controls.target.x+=dx*.13;controls.target.z+=dz*.13;camera.position.x+=dx*.13;camera.position.z+=dz*.13;}for(const b of world.bodies){const m=meshes.get(b.id);m.position.set(...b.p);m.quaternion.set(...b.q);}selectedRing.visible=!!selected;if(selected){selectedRing.position.set(selected.p[0],.023,selected.p[2]);selectedRing.scale.setScalar(selected.r);}}
function lines(obj,arr){obj.geometry.dispose();obj.geometry=new THREE.BufferGeometry();obj.geometry.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));}
function boxLine(arr,min,max){const a=Array.from({length:8},(_,i)=>min.map((x,j)=>i&(1<<j)?max[j]:x));for(let i=0;i<8;i++)for(let j=0;j<3;j++)if(!(i&(1<<j)))arr.push(...a[i],...a[i|(1<<j)]);}
function debug(){const t=[],n=[],v=[];if($('octree').checked&&world.tree){for(const node of world.tree.nodes())if(node.depth>0&&(node.items.length||node.children)){boxLine(t,node.bounds.min,node.bounds.max);}}if($('contacts').checked)for(const c of world.contacts){n.push(...c.point,...V.add(c.point,V.mul(c.n,.6)));}if($('velocity').checked)for(const b of world.bodies)v.push(...b.p,...V.add(b.p,V.mul(b.v,.25)));lines(treeLines,t);lines(normalLines,n);lines(velocityLines,v);}
for(const id of ['octree','contacts','velocity'])$(id).onchange=debug;
function metrics(){if(player){$('groundState').textContent=isGrounded(player,world)?'接地中':'空中';$('playerSpeed').textContent=V.len(player.v).toFixed(1)+' m/s';$('jump').classList.toggle('airborne',!isGrounded(player,world));}$('bodyCount').textContent=world.bodies.length;$('pairs').textContent=world.candidates;$('contactCount').textContent=world.contacts.length;$('nodeCount').textContent=world.tree?.nodes().length??0;$('energy').textContent='E = '+world.energy().toFixed(1)+' J';$('selected').textContent=selected?(selected===player?'PLAYER':'#'+(world.bodies.indexOf(selected)+1)):'—';$('vel').textContent=selected?V.len(selected.v).toFixed(2)+' m/s':'—';$('ang').textContent=selected?V.len(selected.w).toFixed(2)+' rad/s':'—';$('mass').textContent=selected?selected.m.toFixed(2)+' kg':'—';}
let down=[0,0];renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const r=renderer.domElement.getBoundingClientRect();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const hit=ray.intersectObjects([...meshes.values()])[0];if(hit){selected=hit.object.userData.body;sync();metrics();}});
// Independent keyboard and pointer input streams; multi-touch jump + move.
const keys=new Set(),padPointers=new Map(),jumpPointers=new Set();
const directions={up:[0,1],down:[0,-1],left:[-1,0],right:[1,0]};
const keyMap={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
const dpad=$('dpad'),jump=$('jump');
function vectorInput(){
 let x=0,z=0;for(const k of keys){const d=directions[keyMap[k]];if(d){x+=d[0];z+=d[1];}}
 for(const d of padPointers.values()){x+=d[0];z+=d[1];}
 return [Math.sign(x),Math.sign(z)];
}
function pressState(){const [x,z]=vectorInput();for(const button of dpad.querySelectorAll('button')){const [dx,dz]=directions[button.dataset.dir];button.classList.toggle('pressed',dx?dx===x:dz===z);}jump.classList.toggle('pressed',jumpPointers.size>0||keys.has('Space'));}
function clearInput(){keys.clear();padPointers.clear();jumpPointers.clear();motor?.clear();pressState();}
function playJump(){if(player&&!paused)motor.requestJump();}
window.addEventListener('keydown',e=>{
 if(!player||document.body.classList.contains('settings-open')||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable||e.code==='Space'&&e.target.matches?.('button:focus-visible'))return;
 if(!(e.code in keyMap)&&e.code!=='Space')return;e.preventDefault();if(paused)return;
 if(e.code==='Space'&&!e.repeat&&!keys.has('Space'))playJump();keys.add(e.code);pressState();
});
window.addEventListener('keyup',e=>{if(keys.delete(e.code)){e.preventDefault();pressState();}});
window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
function padVector(e){const r=dpad.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width/2),dz=-(e.clientY-r.top-r.height/2)/(r.height/2);return [Math.abs(dx)>.22?Math.sign(dx):0,Math.abs(dz)>.22?Math.sign(dz):0];}
dpad.addEventListener('pointerdown',e=>{if(e.button!==0||paused||!player)return;e.preventDefault();dpad.setPointerCapture(e.pointerId);padPointers.set(e.pointerId,padVector(e));pressState();});
dpad.addEventListener('pointermove',e=>{if(padPointers.has(e.pointerId)){padPointers.set(e.pointerId,padVector(e));pressState();}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])dpad.addEventListener(type,e=>{padPointers.delete(e.pointerId);pressState();});
jump.addEventListener('pointerdown',e=>{if(e.button!==0||paused||!player)return;e.preventDefault();jump.setPointerCapture(e.pointerId);jumpPointers.add(e.pointerId);playJump();pressState();});
for(const type of ['pointerup','pointercancel','lostpointercapture'])jump.addEventListener(type,e=>{jumpPointers.delete(e.pointerId);pressState();});
jump.addEventListener('click',e=>{if(e.detail===0)playJump();});
for(const b of dpad.querySelectorAll('button')){b.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();padPointers.set('key'+b.dataset.dir,directions[b.dataset.dir]);pressState();}});b.addEventListener('keyup',e=>{padPointers.delete('key'+b.dataset.dir);pressState();});b.addEventListener('blur',()=>{padPointers.delete('key'+b.dataset.dir);pressState();});}
$('touchToggle').onclick=()=>{const on=document.body.classList.toggle('force-touch');$('touchToggle').setAttribute('aria-pressed',String(on));if(!on)clearInput();};
$('settingsToggle').onclick=()=>{const on=document.body.classList.toggle('settings-open');$('settingsToggle').setAttribute('aria-expanded',String(on));$('settingsToggle').textContent=on?'閉じる':'設定';clearInput();};
document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',e=>{if(e.detail>0)b.blur();document.body.classList.remove('settings-open');$('settingsToggle').setAttribute('aria-expanded','false');$('settingsToggle').textContent='設定';}));
function advance(){const dt=1/240;if(motor){const f=camera.getWorldDirection(new THREE.Vector3()).toArray(),[x,z]=vectorInput();motor.step(world,dt,moveDirection(x,z,f));}world.step(dt);}
const resize=()=>{const w=$('scene').clientWidth,h=$('scene').clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}};new ResizeObserver(resize).observe($('scene'));resize();reset();
let last=performance.now(),lastDebug=0;function frame(now){requestAnimationFrame(frame);const elapsed=Math.min(.05,(now-last)/1000);last=now;if(!paused){acc+=elapsed*Number($('speed').value);let steps=0;while(acc>=1/240&&steps<20){advance();acc-=1/240;steps++;}if(steps===20)acc=0;sync();}if(now-lastDebug>80){debug();metrics();lastDebug=now;}controls.update();renderer.render(scene,camera);}requestAnimationFrame(frame);
