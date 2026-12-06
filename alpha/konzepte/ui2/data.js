// Beispiel-Spielstand (Economy v3) für alle UI-Konzepte
const RC={common:"#b8c0cc",rare:"#4da3ff",epic:"#b05cff",legendary:"#ffb02e",mythic:"#ff3d6e"};
const RL={common:"Common",rare:"Rare",epic:"Epic",legendary:"Legendary",mythic:"Mythic"};
const RATE={common:1,rare:2,epic:4,legendary:10,mythic:25};
const S={staub:1284,keys:1,signal:{wait:1,next:"23:41"},
 slots:[
  {img:"img/c4.png",rar:"legendary",ser:"00509",lvl:4,ch:6},
  {img:"img/c1.png",rar:"epic",ser:"02258",lvl:3,ch:10},
  {img:"img/c3.png",rar:"rare",ser:"07053",lvl:2,ch:3},
  {img:"img/c8.png",rar:"common",ser:"18343",lvl:1,ch:8},
  {locked:true,cost:1},{locked:true,cost:1}],
 chests:{common:14,rare:6,epic:2,legendary:1,mythic:0},
 planets:[{img:"img/c0.png",rar:"common",ser:"18345"},{img:"img/c2.png",rar:"common",ser:"18344"},{img:"img/c6.png",rar:"rare",ser:"07052"},{img:"img/c7.png",rar:"epic",ser:"02257"}]};
const rate=s=>RATE[s.rar]*(1+.25*(s.lvl-1));
const fmt=n=>n.toLocaleString("de-DE");
