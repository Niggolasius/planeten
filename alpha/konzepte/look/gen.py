# Erzeugt Look-Varianten nach der 60/30/10-Regel aus k2v.tpl (Akzent nur auf Aktionen)
import json,os,re
os.chdir('/mnt/project-files/alpha/konzepte')
t=open('k2v.tpl').read()
RULE='''
/* 60/30/10: Akzent nur auf Aktionen */
.top:after{display:none}.top{background:var(--chrome)}
.logo{background:none;-webkit-text-fill-color:currentColor;color:var(--chrome-ink)}
.side{background:var(--side)}.main{background:var(--surf)}table{background:var(--surf)}
.nav.on{background:var(--sel);color:var(--ink);box-shadow:inset 2px 0 0 var(--ink)}
.fl.on{border-color:var(--ink2);color:var(--ink);background:var(--sel)}
th.s:after{color:var(--ink2)}
tr.sel td{background:var(--sel)}
tr.cur td{background:var(--cur);box-shadow:none}
tr.cur td:first-child{box-shadow:inset 2px 0 0 var(--ink)}
.cb.on{background:var(--ink);border-color:var(--ink)}.cb.on:after{border-color:var(--surf)}
.ch i{background:var(--pip)}.ch i.o{background:var(--off)}
.bulk{background:var(--surf2);color:var(--ink);border-top:1px solid var(--line)}
.bulk b{color:var(--ink)}.bulk .a{color:var(--ink2)}.bulk .d{color:var(--danger)}
.bulk .a.p{background:var(--acc);color:var(--on-acc);padding:4px 10px 4px 6px;border-radius:4px;font-weight:600}
.bulk .a.p kbd{background:transparent!important;border-color:color-mix(in srgb,var(--on-acc) 40%,transparent)!important;color:var(--on-acc)!important}
.bulk kbd{background:var(--surf)!important;border-color:var(--line)!important;color:var(--ink2)!important}
.b{box-shadow:none}.b.p{background:var(--acc);border-color:var(--acc);color:var(--on-acc);font-weight:600}
.insp .img{background:var(--stage)}
.status{background:var(--side)}
.toast{border-left-color:var(--ink2)}.toast u{color:var(--acc-text)}
.res b{color:var(--chrome-ink)}
'''
def html(v,extra=''):
    h=t.replace('/*@@VARS@@*/',':root{'+';'.join(f'--{a}:{b}' for a,b in v.items())+'}').replace('</style>',RULE+extra+'</style>',1)
    h=h.replace('<span class="a"><kbd>M</kbd>Mining</span>','<span class="a p"><kbd>M</kbd>In Mining</span>')
    return h.replace('src="img/','src="../img/')
D={'ok':'#3ccf8e','warn':'#e0a948','danger':'#ff6b5e','danger-l':'#ff8a7a','m-bg':'#262a22','m-ink':'#c9d6a8','h-bg':'#1f2633','h-ink':'#a9bcd8','off':'#2a2d33'}
L={'ok':'#2b8a5a','warn':'#9a5c00','danger':'#c0392b','danger-l':'#c0392b','m-bg':'#eef0e6','m-ink':'#4f5a2e','h-bg':'#e8edf5','h-ink':'#2f4a75','off':'#dedcd6'}
P=[
('1','Graphit','Fast schwarz, ruhige Grautöne. Cyan nur auf Knöpfen. Am nächsten an deinen Beispielbildern.',
 {**D,'bg':'#0c0d0f','side':'#0c0d0f','chrome':'#0c0d0f','chrome-2':'#16181b','chrome-line':'#22252a','chrome-ink':'#e8e9ec','chrome-mute':'#6f737c','surf':'#121316','surf2':'#17191c','sel':'#1c1f23','cur':'#202328','line':'#24272c','line2':'#1a1c20','ink':'#eceef1','ink2':'#a6aab3','mute':'#6f737c','cb':'#4a4e57','tag':'#1c1f23','pip':'#8b909a','stage':'#0a0b0d','acc':'#22c3ee','on-acc':'#04141a','acc-text':'#5fd6f5'},''),
('2','Tinte','Kühles Blaugrau, etwas heller als Graphit. Violett als Aktionsfarbe wie in Bild 4.',
 {**D,'bg':'#111318','side':'#111318','chrome':'#111318','chrome-2':'#1a1d24','chrome-line':'#262a33','chrome-ink':'#e6e8ee','chrome-mute':'#717789','surf':'#161920','surf2':'#1b1e26','sel':'#21252e','cur':'#252a34','line':'#282c36','line2':'#1e212a','ink':'#e9ebf1','ink2':'#a4a9b6','mute':'#717789','cb':'#4b5060','tag':'#21252e','pip':'#8d93a3','stage':'#0d0f13','acc':'#8b7cff','on-acc':'#fff','acc-text':'#a99eff'},'.b,.fl,.bulk .a.p{border-radius:6px}'),
('3','Papier','Hell und warm, fast schwarze Schrift. Orange nur auf Aktionen. Liest sich wie ein gedrucktes Logbuch.',
 {**L,'bg':'#f4f1ea','side':'#efebe2','chrome':'#f4f1ea','chrome-2':'#fffdf8','chrome-line':'#d9d3c6','chrome-ink':'#1b1a17','chrome-mute':'#8a857a','surf':'#fbf9f4','surf2':'#f4f1ea','sel':'#ebe6db','cur':'#e5dfd2','line':'#ddd7ca','line2':'#ebe6dc','ink':'#1b1a17','ink2':'#55524b','mute':'#8a857a','cb':'#a39d90','tag':'#ebe6db','pip':'#6d685e','stage':'#e9e4d9','acc':'#e8613a','on-acc':'#fff','acc-text':'#c4471f'},'.top{border-bottom:1px solid var(--line)}'),
('4','Kontrast','Reines Schwarz, Flächen nur durch Linien getrennt, Limette als einzige Farbe. Sehr klar, sehr hart.',
 {**D,'bg':'#000','side':'#000','chrome':'#000','chrome-2':'#0b0b0b','chrome-line':'#2a2a2a','chrome-ink':'#f2f2f2','chrome-mute':'#7a7a7a','surf':'#000','surf2':'#0a0a0a','sel':'#141414','cur':'#1a1a1a','line':'#2c2c2c','line2':'#1a1a1a','ink':'#f4f4f4','ink2':'#a8a8a8','mute':'#727272','cb':'#555','tag':'#141414','pip':'#9a9a9a','stage':'#050505','acc':'#c6f432','on-acc':'#111400','acc-text':'#c6f432'},'.bar h1,.insp h2{font-family:"IBM Plex Mono";letter-spacing:-.01em}.b,.fl,.bulk .a.p,.job{border-radius:2px}'),
('5','Schiefer','Hell und kühl, graublau. Kobaltblau als Aktionsfarbe. Sachlich, gut für lange Sitzungen am Tag.',
 {**L,'bg':'#eef0f3','side':'#e7eaee','chrome':'#e7eaee','chrome-2':'#fff','chrome-line':'#d3d8df','chrome-ink':'#171a1f','chrome-mute':'#7b828e','surf':'#fafbfc','surf2':'#f1f3f6','sel':'#e6eaf0','cur':'#dde3eb','line':'#d6dbe2','line2':'#e8ebef','ink':'#171a1f','ink2':'#4d5461','mute':'#7b828e','cb':'#9aa1ad','tag':'#e6eaf0','pip':'#5f6673','stage':'#e3e7ec','acc':'#2448d8','on-acc':'#fff','acc-text':'#1f3fc0'},'.top{border-bottom:1px solid var(--line)}'),
('6','Weltraum','Tiefes Marineblau mit feinem Sternenrauschen nur im Hintergrund. Bernstein auf Aktionen. Spielerischer, aber ruhig.',
 {**D,'bg':'#080c16','side':'#0a0f1b','chrome':'#070a13','chrome-2':'#111829','chrome-line':'#1c2438','chrome-ink':'#dfe6f3','chrome-mute':'#6c7894','surf':'#0d1322','surf2':'#111829','sel':'#162036','cur':'#1a253d','line':'#1d2640','line2':'#141c30','ink':'#e3e9f5','ink2':'#a3afc6','mute':'#6c7894','cb':'#45506a','tag':'#162036','pip':'#8794ad','stage':'#060a14','acc':'#ffb000','on-acc':'#1a1000','acc-text':'#ffc53d'},
 '.side{background:radial-gradient(1px 1px at 20px 30px,#ffffff30 50%,transparent 51%),radial-gradient(1px 1px at 120px 210px,#ffffff25 50%,transparent 51%),radial-gradient(1px 1px at 70px 420px,#ffffff30 50%,transparent 51%),radial-gradient(1px 1px at 160px 600px,#ffffff20 50%,transparent 51%),var(--side)}.insp .img{background:radial-gradient(60% 60% at 50% 45%,#16223d,#060a14 75%)}'),
]
os.makedirs('look',exist_ok=True);out=[]
for k,n,d,v,x in P:
    f=f'look/l{k}.html';open(f,'w').write(html(v,x));out.append(dict(k=k,n=n,d=d,f=f,acc=v['acc'],bg=v['bg'],surf=v['surf']))
json.dump(out,open('look/list.json','w'),ensure_ascii=False);print(len(out))
