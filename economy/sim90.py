# 90-Tage-Simulation Economy v2 (Thread "Economy neu denken", 04.12.2026)
# Ein Spieler, kein Markt (Handel ausgeklammert), Werte siehe CFG.
import random, sys
R=['C','R','E','L','M']; RI={r:i for i,r in enumerate(R)}
DROP_P=[.65,.25,.08,.018,.002]
T={'C':8,'R':6,'E':4,'L':3,'M':2}                       # Ladezeit h
KEY={'C':(.1,.3),'R':(.2,.6),'E':(.3,.9),'L':(.5,1.5),'M':(1,3)}  # % ganzer Key / Mining
FR={'C':(15,25),'R':(20,35),'E':(25,40),'L':(30,50),'M':(40,60)} # % Fragment / Mining (vor KF)
DUST={'C':10,'R':15,'E':25,'L':40,'M':60}               # Staub / Mining (±20 %)
LIFE_DAYS=30                                            # Lebensdauer in Tagen bei Grundtempo
BURN_DUST={'C':40,'R':120,'E':400,'L':1500,'M':6000}
BURN_FR={'C':0,'R':1,'E':2,'L':6,'M':20}
TOK={'C':1,'R':2,'E':5,'L':15,'M':60}; TOK_DROP=3
FRAG_KEY=8; KEY_DUST=150
SLOT_MODE='linear_cap'
def slot_cost(n):                                       # Staub fuer Platz n (ab 4)
    if SLOT_MODE=='linear_cap': return min(300*(n-3),3000)
    if SLOT_MODE=='quadrat': return 100*(n-3)**2
    if SLOT_MODE=='keys_steigend': return min(300*(n-3),3000)
def slot_keys(n): return (n-3) if SLOT_MODE=='keys_steigend' else 1
def passiv_cost(l): return PF*(50+3*l)                       # Stufe l
TEMPO=[200,500,1000,2000,4000]                          # je -5 % Ladezeit
START_SLOTS=3
SLOT_CAP=50
RECHARGE_KEY=None   # None = kein Key; 'E' = Key ab Epic; 'C' = immer
KF=1.0      # Faktor auf Key- und Fragment-Chancen
PF=1.0      # Faktor auf Passiv-Kosten
class P:
    def __init__(s,r):
        s.r=r; s.q=[random.random() for _ in range(5)]   # key,frag,staub,tempo,lager
        s.charges=LIFE_DAYS*24/T[r]
    def val(s): return RI[s.r]*10 + (.25*s.q[0]+.25*s.q[1]+.15*s.q[2]+.25*s.q[3]+.1*s.q[4])
def roll():
    x=random.random(); a=0
    for r,p in zip(R,DROP_P):
        a+=p
        if x<a: return r
    return 'C'
DAYS=90
def sim(online_h, logins, days=None, seed=1):
    days=days or DAYS
    random.seed(seed)
    slots=[None]*START_SLOTS; tempo=[0]*START_SLOTS; spare=[]
    dust=frag=keys=tok=0; lvl=0
    st=dict(earned=0,spent=0,keys_made=0,keys_spare=0,burned=0,recharged=0,drops=0,tokdrops=0)
    gaps=[24/logins]*logins; nxt=0.0; log=[]
    def place(p):
        nonlocal spare
        for i,s in enumerate(slots):
            if s is None: slots[i]=p; return
        w=min(range(len(slots)),key=lambda i:slots[i].val())
        if p.val()>slots[w].val(): spare.append(slots[w]); slots[w]=p
        else: spare.append(p)
    def burn(p):
        nonlocal dust,frag,tok
        dust+=BURN_DUST[p.r]; frag+=BURN_FR[p.r]; tok+=TOK[p.r]; st['earned']+=BURN_DUST[p.r]; st['burned']+=1
    for day in range(days):
        # Drops (online-Zeit, Intervall 180-lvl min)
        iv=(180-lvl)/60; t=nxt
        while t<online_h:
            place(P(roll())); st['drops']+=1; t+=iv
        nxt=t-online_h
        # Mining
        for i,p in enumerate(slots):
            if p is None: continue
            Th=T[p.r]/(0.8+0.4*p.q[3])*(1-0.05*tempo[i]); lager=8+8*p.q[4]
            m=sum(min(g,lager)/Th for g in gaps); m=min(m,p.charges); p.charges-=m
            d=m*DUST[p.r]*(0.8+0.4*p.q[2]); dust+=d; st['earned']+=d
            kp=KF*(KEY[p.r][0]+(KEY[p.r][1]-KEY[p.r][0])*p.q[0])/100
            fp=KF*(FR[p.r][0]+(FR[p.r][1]-FR[p.r][0])*p.q[1])/100
            for _ in range(int(m)+(random.random()<m%1)):
                if random.random()<kp: keys+=1; st['keys_made']+=1
                if random.random()<fp: frag+=1
            if p.charges<=0:   # leer: aufladen mit 1 gleicher Rarity oder 5 der Stufe darunter (+ evtl. Key), sonst verbrennen
                needkey = RECHARGE_KEY is not None and RI[p.r]>=RI[RECHARGE_KEY]
                ok = (not needkey) or keys>=1
                fuel=[q for q in spare if q.r==p.r]
                low=[q for q in spare if RI[p.r]>0 and q.r==R[RI[p.r]-1]]
                if ok and fuel:
                    f=min(fuel,key=lambda q:q.val()); spare.remove(f)
                elif ok and len(low)>=5:
                    for f in sorted(low,key=lambda q:q.val())[:5]: spare.remove(f)
                    st['recharged5']=st.get('recharged5',0)+1
                else:
                    ok=False
                if ok:
                    p.charges=LIFE_DAYS*24/T[p.r]; st['recharged']+=1
                    if needkey: keys-=1; st['rkeys']=st.get('rkeys',0)+1
                else:
                    burn(p); slots[i]=None
        # Ersatzplaneten: 1 pro Rarity als Aufladefutter behalten, Rest verbrennen
        keep={}; nsp=[]
        active={s.r for s in slots if s}
        for q in sorted(spare,key=lambda q:-q.val()):
            lim = 5 if (RI[q.r]<4 and R[RI[q.r]+1] in active) else 1   # Futter fuer Stufe darueber
            if keep.get(q.r,0)<lim: keep[q.r]=keep.get(q.r,0)+1; nsp.append(q)
            else: burn(q)
        spare=nsp
        while tok>=TOK_DROP: tok-=TOK_DROP; place(P(roll())); st['tokdrops']+=1
        for i,s in enumerate(slots):
            if s is None and spare:
                b=max(spare,key=lambda q:q.val()); spare.remove(b); slots[i]=b
        # Staub ausgeben: Key bauen > neuer Platz > Passiv > Tempo
        while frag>=FRAG_KEY and dust>=KEY_DUST:
            frag-=FRAG_KEY; dust-=KEY_DUST; st['spent']+=KEY_DUST; keys+=1; st['keys_made']+=1
        while spare and len(slots)<SLOT_CAP and keys>=slot_keys(len(slots)+1) and dust>=slot_cost(len(slots)+1):
            c=slot_cost(len(slots)+1); dust-=c; st['spent']+=c; keys-=slot_keys(len(slots)); slots.append(None); tempo.append(0)
            if spare: b=max(spare,key=lambda q:q.val()); spare.remove(b); slots[-1]=b
        while lvl<120 and dust>=passiv_cost(lvl+1)*2:   # Reserve fuer Plaetze
            c=passiv_cost(lvl+1); dust-=c; st['spent']+=c; lvl+=1
        for _ in range(3):
            opts=[(TEMPO[tempo[i]],i) for i,s in enumerate(slots) if s and tempo[i]<5]
            if not opts: break
            c,i=min(opts, key=lambda x:(x[0],-RI[slots[x[1]].r]))
            if dust>=c*2: dust-=c; st['spent']+=c; tempo[i]+=1
        # Burn-Entscheidung: Ersatz, der nicht in einen Platz passt, wurde oben verbrannt
        if day+1 in (7,30,60,DAYS) if DAYS==90 else day+1 in (30,90,180,DAYS):
            rc=tuple(sum(1 for s in slots if s and s.r==r) for r in R)
            log.append((day+1,len(slots),rc,lvl,round(st['earned']),round(st['spent']),round(dust),st['keys_made'],keys,st['burned'],st['recharged'],st['drops'],st['tokdrops']))
    return log
if __name__=='__main__':
    TYPES={'Gelegenheit (3 h online, 2 Logins)':(3,2),'Normal (8 h, 3 Logins)':(8,3),'Viel (16 h, 5 Logins)':(16,5)}
    N=int(sys.argv[2]) if len(sys.argv)>2 else 200
    SLOT_MODE=sys.argv[1] if len(sys.argv)>1 else 'linear_cap'
    KF=float(sys.argv[3]) if len(sys.argv)>3 else 1.0
    PF=float(sys.argv[4]) if len(sys.argv)>4 else 1.0
    TOK_DROP=int(sys.argv[5]) if len(sys.argv)>5 else TOK_DROP
    DAYS=int(sys.argv[6]) if len(sys.argv)>6 else 90
    RECHARGE_KEY={'kein':None,'abE':'E','alle':'C'}[sys.argv[7] if len(sys.argv)>7 else 'kein']
    print('Key beim Aufladen:',RECHARGE_KEY)
    print('### Platz-Modus:',SLOT_MODE,'Key-Faktor',KF,'Passiv-Faktor',PF,'Tokens/Drop',TOK_DROP)
    for name,(h,l) in TYPES.items():
        print('==',name); print('Tag | Plätze | belegt C/R/E/L/M | Passiv | Staub verdient | ausgegeben | Abfluss | Keys gesamt | Keys übrig | Burns | Drops+Token')
        runs=[sim(h,l,seed=s) for s in range(N)]
        for k in range(4):
            rows=[r[k] for r in runs]; avg=lambda j: sum(x[j] for x in rows)/N
            rc='/'.join(f"{sum(x[2][i] for x in rows)/N:.1f}" for i in range(5))
            print(rows[0][0],'|',f"{avg(1):.1f}",'|',rc,'|',f"{avg(3):.0f}",'|',f"{avg(4):.0f}",'|',f"{avg(5):.0f}",'|',f"{100*avg(5)/avg(4):.0f}%",'|',f"{avg(7):.1f}",'|',f"{avg(8):.1f}",'|',f"{avg(9):.0f}",'|',f"{avg(11):.0f}+{avg(12):.0f}")
