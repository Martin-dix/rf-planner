import sys,re
src,dst=sys.argv[1],sys.argv[2]
s=open(src,encoding='latin-1').read()
s=re.sub(r'(?im)^\s+use\s+crun_directory\s*$','      character*128 root_directory,run_directory,area_directory,\n     +  area_inv_directory\n      common /crundir/ root_directory,run_directory,area_directory,\n     +  area_inv_directory',s)
s=re.sub(r'(?im)^\s+use\s+cversn\s*$','      character*8 versn\n      common /cversnc/ versn',s)
s=re.sub(r'(?im)^\s+use\s+voacapl_defs\s*$',"      character*1 PATH_SEPARATOR\n      parameter (PATH_SEPARATOR='/')\n      integer MAX_AREA_MONTHS\n      parameter (MAX_AREA_MONTHS=25)\n      character*4 VOACAPL_VERSION\n      parameter (VOACAPL_VERSION='Test')",s)
out=[];stack=[]
for l in s.split('\n'):
    t=l.strip()
    if t.startswith('#if'):
        if t.startswith('#ifndef'): on=True
        elif 'VERSION' in t: on=False
        else: on=not('WIN' in t)
        stack.append(on);continue
    if t.startswith('#else'): stack[-1]=not stack[-1];continue
    if t.startswith('#endif'): stack.pop();continue
    if all(stack): out.append(l)
s='\n'.join(out)
s=re.sub(r'(?i)\btrim\(\s*([a-z_][a-z0-9_]*)\s*\)',lambda m:f'{m.group(1)}(1:LNB({m.group(1)}))',s)
s=re.sub(r"(?i),\s*advance\s*=\s*'no'",'',s)
s=re.sub(r'(?i),\s*advance\s*=\s*"no"','',s)
open(dst,'w',encoding='latin-1').write(s)
