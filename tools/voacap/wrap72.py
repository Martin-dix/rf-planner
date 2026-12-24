import sys
for p in sys.argv[1:]:
    out=[]
    for line in open(p,encoding='latin-1').read().split('\n'):
        if line[:1] in ('c','C','*','!') or len(line)<=72 or line.startswith('#'):
            out.append(line);continue
        # strip trailing inline comment beyond col 72 if it is a ! comment outside quotes
        q=False;cut=None
        for i,ch in enumerate(line):
            if ch=="'": q=not q
            elif ch=='!' and not q and i>5: cut=i;break
        if cut is not None:
            line=line[:cut].rstrip()
            if len(line)<=72: out.append(line);continue
        out.append(line[:72]);rest=line[72:]
        while rest:
            out.append('     &'+rest[:66]);rest=rest[66:]
    open(p,'w',encoding='latin-1').write('\n'.join(out))
