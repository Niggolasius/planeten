const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:800,height:600}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('C',m.text())});
await p.goto('file:///mnt/project-files/alpha/dist/planeten-alpha.html');await p.waitForTimeout(2500);
const url=await p.evaluate(async()=>{
  const THREE=Gfx.THREE; const W=2400,H=1350;
  const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); r.setSize(W,H); r.setPixelRatio(1);
  try{r.outputEncoding=THREE.sRGBEncoding;}catch(e){}
  const sc=new THREE.Scene(); const cam=new THREE.PerspectiveCamera(30,W/H,0.1,2000); cam.position.set(0,0,120); cam.lookAt(0,0,0);
  sc.add(new THREE.AmbientLight(0x6a6aa0,0.55)); const dl=new THREE.DirectionalLight(0xfff2e0,1.5); dl.position.set(-60,50,40); sc.add(dl);
  const rim=new THREE.DirectionalLight(0x8a5cff,0.8); rim.position.set(60,-20,-40); sc.add(rim);
  // Sterne
  const n=2600,pos=new Float32Array(n*3),col=new Float32Array(n*3); for(let i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*900;pos[i*3+1]=(Math.random()-.5)*520;pos[i*3+2]=-300-Math.random()*300;const c=.6+Math.random()*.4;const t=Math.random();col[i*3]=c*(t<.2?.8:1);col[i*3+1]=c*(t<.2?.85:.95);col[i*3+2]=c;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
  sc.add(new THREE.Points(g,new THREE.PointsMaterial({size:1.3,vertexColors:true,transparent:true,opacity:.9,sizeAttenuation:true})));
  const L=[{rarity:'legendary',seed:91234,x:-62,y:-30,z:-10,s:5.2},{rarity:'epic',seed:4471,x:58,y:22,z:-60,s:3.0},{rarity:'rare',seed:777,x:30,y:-34,z:-120,s:1.6},{rarity:'mythic',seed:20261,x:-30,y:30,z:-200,s:1.2},{rarity:'common',seed:31337,x:75,y:-28,z:-40,s:1.4}];
  for(const q of L){const it={id:'bg'+q.seed,t:'planet',rarity:q.rarity,seed:q.seed,kind:'planet'};
    try{const pl=await Gfx.build(it);Gfx.kit.updatePlanet&&Gfx.kit.updatePlanet(pl,2.0);pl.scale.setScalar(q.s);pl.position.set(q.x,q.y,q.z);pl.rotation.set(.3,q.seed%6,.1);sc.add(pl);}catch(e){console.error('build',e.message)}}
  r.render(sc,cam); return r.domElement.toDataURL('image/png');
});
fs.writeFileSync('bg.png',Buffer.from(url.split(',')[1],'base64'));await b.close();})();
