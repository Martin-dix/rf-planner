# Small source fixes f2c needs, applied after prep.py and wrap72.py (see build.sh).
import re,sys,os
d=sys.argv[1]
def edit(n,fn):
    p=os.path.join(d,n);s=open(p,encoding='latin-1').read();t=fn(s);assert t!=s,n;open(p,'w',encoding='latin-1').write(t)
# curmuf: a DIMENSION statement after DATA statements
def curmuf(s):
    return s.replace("      DATA FQDEL/0.1/, NFQ/ 4/\n      DATA AE/0.5/, A1/0.5/, A2/0.5/\n      DATA DZF/2000./,BEX/9.5/\nc>>>>>A.S.\n      DIMENSION LX(3)\n","      DIMENSION LX(3)\n      DATA FQDEL/0.1/, NFQ/ 4/\n      DATA AE/0.5/, A1/0.5/, A2/0.5/\n      DATA DZF/2000./,BEX/9.5/\nc>>>>>A.S.\n")
edit('curmuf.f',curmuf)
# settxr: a LOGICAL declaration after DATA
edit('settxr.f',lambda s:s.replace("      DATA LX/1,3,5/\n      LOGICAL FOUND\n","      LOGICAL FOUND\n      DATA LX/1,3,5/\n"))
