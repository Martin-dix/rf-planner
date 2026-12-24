"""Builds js/hfant.js: HF antenna gains from NEC-2 (nec2c) over the planner's four land grounds.
For each antenna: the gain (dBi, averaged over azimuth) at elevation angles 5-90 degrees for each frequency (and height, where
the antenna has one), used for skywave; and for antennas that make a ground wave, the gain along the ground
(directivity on the horizon over perfect ground x radiation efficiency on the real ground, matching loss included).
Run: python3 tools/hfant/build.py  (needs nec2c). Generic antenna geometries only; no equipment data."""
import math,json,sys,os
sys.path.insert(0,os.path.dirname(__file__))
import models as M
from nec import run
GR=['wet','avg','med','dry'] # the planner's HF_LAND order
F=[2,3,4,5,6,8,10,13,17,22,30]
EL=[5,10,20,30,40,50,60,70,80,90]
Q=150 # matching (tuner/coil) quality factor for antennas that need one
RP='RP 0 18 5 1001 0 0 5 45'  # theta 0..85 (elev 90..5) step 5, phi 0..180 step 45
def avgpat(P):
    out=[]
    for e in EL:
        v=[P.get((e,ph)) for ph in (0,45,90,135,180)];v=[x for x in v if x is not None and x>-900]
        out.append(round(10*math.log10(sum(10**(x/10) for x in v)/len(v)),1) if v else -99)
    return out
def runp(W,ex,f,g,loads=()):
    o=run(M.deck(W,ex,f,g,loads,RP));return M.pat(o),M.zin(o)
def tuned(W,ex,f,g):
    """pattern with the feed reactance tuned out by a matching network of quality Q (its loss included)"""
    _,z=runp(W,ex,f,g);X=-z.imag;P,_=runp(W,ex,f,g,[(ex[0],ex[1],abs(X)/Q,X)]);return P,z
def gwgain(W,ex,f,g,front=0):
    """gain along the ground for the ground wave: horizon directivity over perfect ground times efficiency on the real ground"""
    c=M.deck(W,ex,f,g,(),'RP 0 1 5 1001 90 0 0 45');zr=M.zin(run(c))
    cp=[x if not x.startswith('GN 2') else 'GN 1' for x in c];op=run(cp);zp=M.zin(op);pp=M.pat(op)
    Rc=abs(zr.imag)/Q;eta=max(1e-5,zp.real/(zr.real+Rc))
    hz=[pp.get((0,ph)) for ph in (0,45,90,135,180)];hz=[x for x in hz if x is not None and x>-900]
    D=10*math.log10(sum(10**(x/10) for x in hz)/len(hz));fb=0
    if front: a,b=pp.get((0,front[0])),pp.get((0,front[1]));D=a if a is not None else D;fb=round((a-b),1) if a is not None and b is not None else 0
    return round(D+10*math.log10(eta),1),round(eta,4),fb
def whipW(L,tied=False,up=1.0):
    W,(x,y,z)=M.car()
    if not tied:W=[(1,1,x,y,z,x,y,z+.2,.01),(2,9,x,y,z+.2,x,y,z+.2+L,.005)]+W
    else:W=[(1,1,x,y,z,x,y,z+.2,.01),(2,3,x,y,z+.2,x,y,z+up,.005),(3,9,x,y,z+up,x+L-(up-.2),y,z+up,.005)]+W
    return W,(1,1)
def monoW(L,nr=8,rl=8,rh=.15):
    W=[(1,1,0,0,rh,0,0,rh+.3,.01),(2,15,0,0,rh+.3,0,0,rh+.3+L,.01)]
    for k in range(nr):a=2*math.pi*k/nr;W.append((10+k,5,0,0,rh,rl*math.cos(a),rl*math.sin(a),rh,.002))
    return W,(1,1)
def cp4(rh=.15,r=3):
    return [(10+k,5,0,0,rh,r*math.cos(2*math.pi*k/4+math.pi/4),r*math.sin(2*math.pi*k/4+math.pi/4),rh,.002) for k in range(4)]
def endfedW(f,hv,rh=.15):
    tot=.75*M.C/f;hz=max(.5,tot-hv);return [(1,1,0,0,rh,0,0,rh+.3,.01),(2,M.segs(hv,f,5),0,0,rh+.3,0,0,hv,.002),(3,M.segs(hz,f,7),0,0,hv,hz,0,hv,.002)]+cp4(rh),(1,1)
def slopeW(f,top,rh=.15):
    dx=top-1  # sloping at about 45 degrees from the coupler near the ground up to the mast top
    L=math.hypot(dx,top-1);return [(1,1,0,0,rh,0,0,1,.01),(2,M.segs(L,f,7),0,0,1,dx,0,top,.002)]+cp4(rh),(1,1)  # coupler at x=0, wire rises towards +x
def dipW(f,h):
    L=.475*M.C/f;n=M.segs(L,f,11);return [(1,n,-L/2,0,h,L/2,0,h,.001)],(1,n//2+1)
def droopW(f,h,end=2.0):
    L=.475*M.C/f;a=L/2;e=min(end,h-.5);dz=h-e;dx=math.sqrt(max(a*a-dz*dz,1e-6));n=M.segs(a,f,7)
    return [(1,n,0,0,h,-dx,0,e,.001),(2,n,0,0,h,dx,0,e,.001)],(1,1)
def bbW(f,h,L=40,sp=.3):
    n=M.segs(L,f,21);n=n if n%2 else n+1
    return [(1,n,-L/2,0,h,L/2,0,h,.001),(2,n,-L/2,0,h-sp,L/2,0,h-sp,.001),(3,1,-L/2,0,h,-L/2,0,h-sp,.001),(4,1,L/2,0,h,L/2,0,h-sp,.001)],(1,n//2+1),(2,n//2+1)
OUT={'F':F,'EL':EL,'Q':Q,'ant':{}}
def prog(*a):print(*a,file=sys.stderr,flush=True)
# dipoles: pattern by height (no matching loss: resonant); droopy fed at the apex
for nm,H,fn in [('dip',[2,3,4,6,8,10,12,15,20],dipW),('droop',[5,6,8,10,12],droopW)]:
    T={'H':H,'sky':{}};prog(nm)
    for g in GR:T['sky'][g]=[[avgpat(runp(*fn(f,h),f,g)[0]) for h in H] for f in F]
    OUT['ant'][nm]=T
# terminated broadband dipole: 40 m folded dipole with a 450 ohm terminating resistor, fed through a broadband transformer
T={'H':[6,8,10,12],'sky':{}};prog('bb')
for g in GR:
    rows=[]
    for f in F:
        r=[]
        for h in T['H']:
            W,ex,ld=bbW(f,h);P,_=runp(W,ex,f,g,[(ld[0],ld[1],450,0)]);r.append(avgpat(P))
        rows.append(r)
    T['sky'][g]=rows
OUT['ant']['bb']=T
# vehicle whips (upright and tied back) and the 12 m cosite: no height; matching loss included
for nm,W in [('w2',whipW(2)),('w4',whipW(4)),('w2t',whipW(2,True)),('w4t',whipW(4,True)),('w37',monoW(12))]:
    T={'sky':{},'gw':{},'eta':{}};prog(nm)
    for g in GR:
        T['sky'][g]=[avgpat(tuned(*W,f,g)[0]) for f in F];G=[gwgain(*W,f,g) for f in F];T['gw'][g]=[x[0] for x in G];T['eta'][g]=[x[1] for x in G]
    OUT['ant'][nm]=T
# 3/4-wave end-fed and sloping wire: by height of the vertical part / top of the wire
for nm,H,fn,fr in [('ef',[4,6,8,10],endfedW,0),('sl',[6,8,10,12],slopeW,1)]:
    T={'H':H,'sky':{},'gw':{},'fb':{},'eta':{}};prog(nm)
    for g in GR:
        P=[[tuned(*fn(f,h),f,g)[0] for h in H] for f in F];T['sky'][g]=[[avgpat(x) for x in r] for r in P]
        G=[[gwgain(*fn(f,h),f,g) for h in H] for f in F];T['gw'][g]=[[x[0] for x in r] for r in G];T['eta'][g]=[[x[1] for x in r] for r in G]
        # sloping wire: how much more it gives low down towards the coupler end (phi 180) than away from it (phi 0)
        if fr:T['fb'][g]=[[round(x[(10,180)]-x[(10,0)],1) for x in r] for r in P]
    OUT['ant'][nm]=T
src='/* HF antenna gains computed with NEC-2 (nec2c) by tools/hfant/build.py: generic antenna geometries over the planner\'s four land grounds.\n   Do not edit by hand. sky: dBi averaged over azimuth at EL elevations, by frequency F (and height H where the antenna has one).\n   gw: gain along the ground for the ground wave (horizon directivity over perfect ground x efficiency on the real ground). fb: front/back on the ground (sloping wire). */\nconst HF_NEC='+json.dumps(OUT,separators=(',',':'))+';\n'
open(os.path.join(os.path.dirname(__file__),'..','..','js','hfant.js'),'w').write(src);prog('done',len(src))
