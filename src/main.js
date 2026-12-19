import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {World,V} from './physics.js';
const $=id=>document.getElementById(id);
const world=new World(), colors=[0x37b6ca,0xf0b76a,0xb99bf1,0x76d7a3,0xf181a3,0x7a9ff5];
const scene=new THREE.Scene();scene.background=new THREE.Color(0x101c2b);scene.fog=new THREE.Fog(0x101c2b,32,65);
const camera=new THREE.PerspectiveCamera(46,1,.1,110);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){$('error').hidden=false;$('error').textContent='WebGLを初期化できません。WebGL 2対応ブラウザが必要です。';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;$('scene').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.49;controls.minDistance=7;controls.maxDistance=50;
function resetCamera(){camera.position.set(16,12,20);controls.target.set(0,2,0);controls.update();}$('camera').onclick=resetCamera;resetCamera();
scene.add(new THREE.HemisphereLight(0xd6ebff,0x283950,2.1));const light=new THREE.DirectionalLight(0xffe1c0,3.4);light.position.set(-6,14,7);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.5,far:35});light.shadow.normalBias=.025;scene.add(light);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.MeshStandardMaterial({color:0x243449,roughness:.8,metalness:.13}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(14,14,0x7197ac,0x3b526a);grid.position.y=.012;scene.add(grid);
const border=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(14,.2,14)),new THREE.LineBasicMaterial({color:0x5a8395}));border.position.y=.1;scene.add(border);
const meshes=new Map(), geom=new THREE.SphereGeometry(1,32,24);
const texture=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,512,256);ctx.fillStyle='#334459';for(let x=0;x<512;x+=128)ctx.fillRect(x,0,16,256);ctx.fillRect(0,116,512,12);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
const selectedRing=new THREE.Mesh(new THREE.RingGeometry(1.04,1.13,64),new THREE.MeshBasicMaterial({color:0x68f5df,side:THREE.DoubleSide,transparent:true,opacity:.9}));selectedRing.rotation.x=-Math.PI/2;scene.add(selectedRing);
const treeLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x64c8db,transparent:true,opacity:.22,depthWrite:false}));
const normalLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xfca0c7}));const velocityLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xf4d27f}));scene.add(treeLines,normalLines,velocityLines);
let selected=null,preset='collision',paused=false,acc=0,serial=0;
function add(opts={}){if(world.bodies.length>=80)return null;const b=world.add({color:colors[world.bodies.length%colors.length],...opts});const m=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({map:texture,color:b.color,roughness:.32,metalness:.12}));m.scale.setScalar(b.r);m.castShadow=true;m.receiveShadow=true;m.userData.body=b;scene.add(m);meshes.set(b.id,m);return b;}
const descriptions={collision:'異なる方向から球が衝突。摩擦により角運動量が生じる経過を観察。',pile:'多数の球が落下し、床と互いの接触で押し出される様子を確認。',rolling:'初期角速度ゼロの球に床摩擦が働き、滑りから転がりへ変化。',torque:'空中の球に偏心インパルスを与えると、並進と回転が同時に生じる。'};
function reset(which=preset){preset=which;for(const m of meshes.values()){scene.remove(m);m.material.dispose();}meshes.clear();world.bodies=[];world.contacts=[];world.candidates=0;world.steps=0;acc=0;selected=null;serial=0;
 if(which==='collision'){selected=add({p:[-4,1.1,-.35],v:[5.5,0,0],r:.66,m:1.6});add({p:[2.8,1.1,.25],v:[-2.5,0,0],r:.7,m:1.9});for(let i=0;i<8;i++)add({p:[(i%4-1.5)*2.4,1.5+Math.floor(i/4)*2,-4.5],r:.42,m:.8});}
 if(which==='pile'){for(let y=0;y<3;y++)for(let z=0;z<3;z++)for(let x=0;x<3;x++)add({p:[(x-1)*1.05,2+y*1.18,(z-1)*1.05],r:.46,m:1,v:[0,0,0]});selected=world.bodies[13];}
 if(which==='rolling'){selected=add({p:[-4,.62,0],v:[5,0,0],r:.6,m:1.5});add({p:[-4,.62,2.4],v:[3,0,0],r:.6,m:1.5});}
 if(which==='torque'){selected=add({p:[0,6,0],r:.82,m:2});selected.impulse([3,0,0],[0,6.68,0]);add({p:[2,3,-2],r:.52,m:1});}
 world.buildTree();$('description').textContent=descriptions[which];document.querySelectorAll('[data-preset]').forEach(e=>e.classList.toggle('sel',e.dataset.preset===which));sync();debug();metrics();
}
function setPaused(p){paused=p;$('pause').textContent=p?'再生':'一時停止';$('state').textContent=p?'● PAUSED':'● RUNNING';acc=0;}
$('pause').onclick=()=>setPaused(!paused);$('step').onclick=()=>{setPaused(true);world.step();sync();debug();metrics();};$('reset').onclick=()=>reset();document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{reset(b.dataset.preset);setPaused(false);});
for(const id of ['gravity','restitution','friction','speed']){const input=$(id),update=()=>{let n=Number(input.value);$(id+'Val').textContent=n.toFixed(id==='gravity'?1:2)+(id==='speed'?'×':id==='gravity'?' m/s²':'');if(id!=='speed')world[id]=n;};input.oninput=update;update();}
$('strike').onclick=()=>{if(selected){const b=selected;b.impulse([b.m*2.8,0,0],V.add(b.p,[0,b.r*.82,0]));sync();metrics();}};
$('spin').onclick=()=>{if(selected){selected.applyTorque([0,0,60]);if(paused){world.step();sync();debug();metrics();}}};
$('spawn').onclick=()=>{const i=serial++;const b=add({p:[Math.sin(i*2.4)*3,8+(i%3)*.8,Math.cos(i*2.4)*3],r:.43+.1*(i%3),m:1+(i%3)*.4});if(b){selected=b;world.buildTree();sync();debug();metrics();}};
function sync(){for(const b of world.bodies){const m=meshes.get(b.id);m.position.set(...b.p);m.quaternion.set(...b.q);}selectedRing.visible=!!selected;if(selected){selectedRing.position.set(selected.p[0],.023,selected.p[2]);selectedRing.scale.setScalar(selected.r);}}
function lines(obj,arr){obj.geometry.dispose();obj.geometry=new THREE.BufferGeometry();obj.geometry.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));}
function boxLine(arr,min,max){const a=Array.from({length:8},(_,i)=>min.map((x,j)=>i&(1<<j)?max[j]:x));for(let i=0;i<8;i++)for(let j=0;j<3;j++)if(!(i&(1<<j)))arr.push(...a[i],...a[i|(1<<j)]);}
function debug(){const t=[],n=[],v=[];if($('octree').checked&&world.tree){for(const node of world.tree.nodes())if(node.depth>0&&(node.items.length||node.children)){boxLine(t,node.bounds.min,node.bounds.max);}}if($('contacts').checked)for(const c of world.contacts){n.push(...c.point,...V.add(c.point,V.mul(c.n,.6)));}if($('velocity').checked)for(const b of world.bodies)v.push(...b.p,...V.add(b.p,V.mul(b.v,.25)));lines(treeLines,t);lines(normalLines,n);lines(velocityLines,v);}
for(const id of ['octree','contacts','velocity'])$(id).onchange=debug;
function metrics(){$('bodyCount').textContent=world.bodies.length;$('pairs').textContent=world.candidates;$('contactCount').textContent=world.contacts.length;$('nodeCount').textContent=world.tree?.nodes().length??0;$('energy').textContent='E = '+world.energy().toFixed(1)+' J';$('selected').textContent=selected?'#'+(world.bodies.indexOf(selected)+1):'—';$('vel').textContent=selected?V.len(selected.v).toFixed(2)+' m/s':'—';$('ang').textContent=selected?V.len(selected.w).toFixed(2)+' rad/s':'—';$('mass').textContent=selected?selected.m.toFixed(2)+' kg':'—';}
let down=[0,0];renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const r=renderer.domElement.getBoundingClientRect();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const hit=ray.intersectObjects([...meshes.values()])[0];if(hit){selected=hit.object.userData.body;sync();metrics();}});
const resize=()=>{const w=$('scene').clientWidth,h=$('scene').clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}};new ResizeObserver(resize).observe($('scene'));resize();reset();
let last=performance.now(),lastDebug=0;function frame(now){requestAnimationFrame(frame);const elapsed=Math.min(.05,(now-last)/1000);last=now;if(!paused){acc+=elapsed*Number($('speed').value);let steps=0;while(acc>=1/240&&steps<20){world.step();acc-=1/240;steps++;}if(steps===20)acc=0;sync();}if(now-lastDebug>80){debug();metrics();lastDebug=now;}controls.update();renderer.render(scene,camera);}requestAnimationFrame(frame);
