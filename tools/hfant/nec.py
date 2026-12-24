import subprocess,re,os,tempfile,math
C=299.792458
def run(cards):
    with tempfile.TemporaryDirectory() as d:
        i=os.path.join(d,'a.nec');o=os.path.join(d,'a.out');open(i,'w').write('\n'.join(cards)+'\n')
        subprocess.run(['nec2c','-i',i,'-o',o],check=True,capture_output=True);return open(o).read()
def parse(txt):
    # input impedance
    z=None
    m=re.search(r'ANTENNA INPUT PARAMETERS.*?\n(?:.*\n){3}\s*\d+\s+\d+\s+(\S+)\s+(\S+)\s+\S+\s+\S+\s+(\S+)\s+(\S+)',txt)
    if m: z=(float(m.group(3)),float(m.group(4)))
    eff=None;m=re.search(r'EFFICIENCY\s*=\s*([\d.E+-]+)',txt)
    if m: eff=float(m.group(1))
    pat=[]
    sec=txt.split('RADIATION PATTERNS')[-1] if 'RADIATION PATTERNS' in txt else ''
    for line in sec.split('\n'):
        p=line.split()
        if len(p)>=5:
            try:
                th,ph,v,h,t=map(float,p[:5]);pat.append((th,ph,v,h,t))
            except: pass
    return z,eff,pat
GND={'avg':(13,0.005),'poor':(5,0.001),'good':(20,0.01),'avgapp':(22,0.003)}
def ground(g):
    if g=='free':return []
    if g=='perfect':return ['GN 1']
    er,s=GND[g];return [f'GN 2 0 0 0 {er} {s}']
