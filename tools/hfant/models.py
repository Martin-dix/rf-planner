import re,math
from nec import run,C
GND={'wet':(30,.01),'avg':(22,.003),'med':(15,.001),'dry':(3,.0001)}
def zin(o):
    i=o.find('ANTENNA INPUT PARAMETERS')
    for line in o[i:].split('\n')[1:7]:
        p=line.split()
        if len(p)>=9:
            try:return complex(float(p[6]),float(p[7]))
            except:pass
    return None
def pat(o):
    sec=o.split('RADIATION PATTERNS')[-1];P={}
    for line in sec.split('\n'):
        p=line.split()
        if len(p)>=5:
            try:th,ph,v,h,t=map(float,p[:5]);P[(round(90-th),round(ph))]=t
            except:pass
    return P
def deck(wires,ex,f,g,loads=(),rp='RP 0 19 2 1001 0 0 5 90'):
    er,s=GND[g];c=['CE']
    for w in wires:c.append('GW %d %d %.4f %.4f %.4f %.4f %.4f %.4f %.4f'%w)
    c+=['GE 1',f'GN 2 0 0 0 {er} {s}']+[f'LD 4 {t} {sg} {sg} {R:.4f} {X:.4f}' for t,sg,R,X in loads]+[f'EX 0 {ex[0]} {ex[1]} 0 1 0',f'FR 0 1 0 0 {f} 0',rp,'EN'];return c
def solve(wires,ex,f,g,Q=None):
    """Run; if Q is given, tune out the reactance at the feed with a matching coil/capacitor of that Q (its loss included)."""
    o=run(deck(wires,ex,f,g));z=zin(o)
    if Q and z is not None:
        X=-z.imag;R=abs(X)/Q;o=run(deck(wires,ex,f,g,[(ex[0],ex[1],R,X)]));z2=zin(o)
        return pat(o),z,z2
    return pat(o),z,z
def segs(L,f,mn=3):
    return max(mn,int(math.ceil(L/(C/f)*40))|1)
def dipole(f,h,g,L=None):
    L=L or .475*C/f;n=segs(L,f,11);return solve([(1,n,-L/2,0,h,L/2,0,h,.001)],(1,n//2+1),f,g)
def droop(f,h,g,end=2.0):
    L=.475*C/f;a=L/2;e=min(end,h);dz=h-e;dx=math.sqrt(max(a*a-dz*dz,1e-6));n=segs(a,f,7)
    return solve([(1,n,-dx,0,e,0,0,h,.001),(2,n,0,0,h,dx,0,e,.001)],(1,n),f,g) # fed at the apex end of wire 1
def car(z0=.4,H=1.4,tag0=10):
    """a crude vehicle body: wire-grid roof and floor (4.5 x 1.8 m) joined by posts, with every crossing at a segment end"""
    X=[-2.25+.9*k for k in range(6)];Y=[-.9,0,.9];W=[];t=tag0
    for z in (z0,z0+H):
        for y in Y:t+=1;W.append((t,5,X[0],y,z,X[-1],y,z,.02))
        for x in X:t+=1;W.append((t,2,x,Y[0],z,x,Y[-1],z,.02))
    for x in (X[0],X[2],X[5]):
        for y in (Y[0],Y[2]):t+=1;W.append((t,2,x,y,z0,x,y,z0+H,.02))
    return W,(X[1],0,z0+H)
def whip(f,L,g,tied=False,Q=150):
    W,(x,y,z)=car();fz=z+.0
    if not tied:
        n=max(5,segs(L,f,5));W=[(1,1,x,y,z,x,y,z+.2,.01),(2,n,x,y,z+.2,x,y,z+.2+L,.005)]+W
    else: # tied back: a short upright, then lying back along the vehicle about 0.5 m above the roof
        n=max(5,segs(L,f,5));W=[(1,1,x,y,z,x,y,z+.2,.01),(2,3,x,y,z+.2,x,y,z+.6,.005),(3,n,x,y,z+.6,x+L-.4,y,z+.6,.005)]+W
    return solve(W,(1,1),f,g,Q)
def mono(f,L,g,nr=8,rl=8,rh=.15,Q=150):
    W=[(1,1,0,0,rh,0,0,rh+.3,.01),(2,segs(L,f,9),0,0,rh+.3,0,0,rh+.3+L,.01)]
    for k in range(nr):a=2*math.pi*k/nr;W.append((10+k,segs(rl,f,5),0,0,rh,rl*math.cos(a),rl*math.sin(a),rh,.002))
    return solve(W,(1,1),f,g,Q)
def endfed(f,hv,g,Q=150,rh=.15):
    lam=C/f;tot=.75*lam;hz=max(.5,tot-hv)
    W=[(1,1,0,0,rh,0,0,rh+.3,.01),(2,segs(hv,f,5),0,0,rh+.3,0,0,hv,.002),(3,segs(hz,f,7),0,0,hv,hz,0,hv,.002)]
    for k in range(4):a=2*math.pi*k/4+math.pi/4;W.append((10+k,5,0,0,rh,3*math.cos(a),3*math.sin(a),rh,.002))
    return solve(W,(1,1),f,g,Q)
def slope(f,top,g,L=20,Q=150,rh=.15):
    dx=math.sqrt(max(L*L-(top-1)**2,1));W=[(1,1,0,0,rh,0,0,1,.01),(2,segs(L,f,7),0,0,1,dx,0,top,.002)]
    for k in range(4):a=2*math.pi*k/4+math.pi/4;W.append((10+k,5,0,0,rh,3*math.cos(a),3*math.sin(a),rh,.002))
    return solve(W,(1,1),f,g,Q)
def t2fd(f,h,g,L=27,sp=.3,R=450):
    n=segs(L,f,21);W=[(1,n,-L/2,0,h,L/2,0,h,.001),(2,n,-L/2,0,h-sp,L/2,0,h-sp,.001),(3,1,-L/2,0,h,-L/2,0,h-sp,.001),(4,1,L/2,0,h,L/2,0,h-sp,.001)]
    o=run(deck(W,(1,n//2+1),f,g,[(2,n//2+1,R,0)]));return pat(o),zin(o),zin(o)
def eff_mono(builder,*a,Q=150,**k):
    """radiation efficiency of a vertical-type antenna: R_rad (lossless over perfect ground) / (R_in over the real ground + matching loss)"""
    import nec as N
    p,z,_=builder(*a,**k)
    g=a[2] if len(a)>2 else k.get('g')
    return p,z
