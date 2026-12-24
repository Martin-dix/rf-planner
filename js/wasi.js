/* RF coverage planner: a small WebAssembly system interface (WASI preview 1) with files held in memory, enough to run the HF
   skywave program (voacap.wasm) in the browser or a worker. Nothing here touches the network or the disk. */
// files: a Map of path → Uint8Array (read-only inputs). Files the program writes are kept in out (path → Uint8Array).
function wasiRun(mod,files,args){const out=new Map(),fds=new Map(),enc=new TextEncoder(),dec=new TextDecoder();let mem=null,stdout='';
const M=()=>new DataView(mem.buffer),U=()=>new Uint8Array(mem.buffer),str=(p,l)=>dec.decode(U().slice(p,p+l));
// fd 3 is the preopened directory '/v'
fds.set(3,{dir:'/v'});let next=4;
const norm=p=>{const a=[];for(const s of p.split('/')){if(!s||s==='.')continue;if(s==='..')a.pop();else a.push(s)}return '/'+a.join('/')};
const grow=(f,n)=>{if(f.data.length>=n)return;const b=new Uint8Array(Math.max(n,f.data.length*2,256));b.set(f.data.subarray(0,f.size));f.data=b};
class Exit{constructor(c){this.code=c}}
const E={SUCCESS:0,BADF:8,NOENT:44,INVAL:28,NOTDIR:54};
const imp={
args_sizes_get(pc,ps){const a=args||['voa'];M().setUint32(pc,a.length,true);M().setUint32(ps,a.reduce((s,x)=>s+enc.encode(x).length+1,0),true);return 0},
args_get(pv,pb){const a=args||['voa'];let o=pb;a.forEach((x,i)=>{M().setUint32(pv+4*i,o,true);const b=enc.encode(x);U().set(b,o);U()[o+b.length]=0;o+=b.length+1});return 0},
environ_sizes_get(pc,ps){M().setUint32(pc,0,true);M().setUint32(ps,0,true);return 0},environ_get(){return 0},
clock_time_get(id,prec,pt){M().setBigUint64(pt,BigInt(Date.now())*1000000n,true);return 0},clock_res_get(id,p){M().setBigUint64(p,1000n,true);return 0},
random_get(p,l){const b=U();for(let i=0;i<l;i++)b[p+i]=(Math.random()*256)|0;return 0},
proc_exit(c){throw new Exit(c)},sched_yield(){return 0},
fd_prestat_get(fd,p){if(fd!==3)return E.BADF;M().setUint8(p,0);M().setUint32(p+4,2,true);return 0},
fd_prestat_dir_name(fd,p,l){if(fd!==3)return E.BADF;U().set(enc.encode('/v').subarray(0,l),p);return 0},
fd_fdstat_get(fd,p){const d=M();d.setUint8(p,fd<=2?2:fds.get(fd)&&fds.get(fd).dir?3:4);d.setUint16(p+2,0,true);d.setBigUint64(p+8,0xffffffffn,true);d.setBigUint64(p+16,0xffffffffn,true);return fd<=2||fds.has(fd)?0:E.BADF},
fd_fdstat_set_flags(){return 0},
path_open(dfd,dfl,pp,pl,oflags,rb,ri,fdfl,pfd){const path=norm((fds.get(dfd)||{dir:'/v'}).dir+'/'+str(pp,pl));
const creat=oflags&1,dir=oflags&2,excl=oflags&4,trunc=oflags&8;
if(dir){if(![...files.keys(),...out.keys()].some(k=>k.startsWith(path+'/'))&&path!=='/v'&&path!=='/v/run')return E.NOENT;const fd=next++;fds.set(fd,{dir:path});M().setUint32(pfd,fd,true);return 0}
let f;if(out.has(path)){const d=out.get(path);f={path,data:d,size:d.length,pos:0,w:true}}else if(files.has(path)){const d=files.get(path);f={path,data:d,size:d.length,pos:0,ro:true}}
else if(creat){f={path,data:new Uint8Array(256),size:0,pos:0,w:true}}else return E.NOENT;
if(excl&&creat&&(out.has(path)||files.has(path)))return 20;
if(trunc||(creat&&!out.has(path)&&!files.has(path))){f={path,data:new Uint8Array(256),size:0,pos:0,w:true}}
if(f.w)out.set(path,f.data.subarray(0,f.size));if(fdfl&1)f.pos=f.size;const fd=next++;fds.set(fd,f);M().setUint32(pfd,fd,true);return 0},
fd_close(fd){const f=fds.get(fd);if(f&&f.w)out.set(f.path,f.data.slice(0,f.size));fds.delete(fd);return 0},
fd_read(fd,iov,n,pr){const f=fds.get(fd);if(!f||f.dir)return fd===0?(M().setUint32(pr,0,true),0):E.BADF;let t=0;const d=M();
for(let i=0;i<n;i++){const p=d.getUint32(iov+8*i,true),l=d.getUint32(iov+8*i+4,true),k=Math.max(0,Math.min(l,f.size-f.pos));U().set(f.data.subarray(f.pos,f.pos+k),p);f.pos+=k;t+=k;if(k<l)break}d.setUint32(pr,t,true);return 0},
fd_pread(fd,iov,n,off,pr){const f=fds.get(fd);if(!f)return E.BADF;const sv=f.pos;f.pos=Number(off);const r=imp.fd_read(fd,iov,n,pr);f.pos=sv;return r},
fd_write(fd,iov,n,pw){const d=M();let t=0;if(fd===1||fd===2){for(let i=0;i<n;i++){const p=d.getUint32(iov+8*i,true),l=d.getUint32(iov+8*i+4,true);stdout+=dec.decode(U().slice(p,p+l));t+=l}d.setUint32(pw,t,true);return 0}
const f=fds.get(fd);if(!f||f.dir)return E.BADF;if(f.ro){f.data=f.data.slice();f.ro=false;f.w=true}
for(let i=0;i<n;i++){const p=d.getUint32(iov+8*i,true),l=d.getUint32(iov+8*i+4,true);grow(f,f.pos+l);f.data.set(U().subarray(p,p+l),f.pos);f.pos+=l;if(f.pos>f.size)f.size=f.pos;t+=l}
out.set(f.path,f.data.subarray(0,f.size));d.setUint32(pw,t,true);return 0},
fd_pwrite(fd,iov,n,off,pw){const f=fds.get(fd);if(!f)return E.BADF;const sv=f.pos;f.pos=Number(off);const r=imp.fd_write(fd,iov,n,pw);f.pos=sv;return r},
fd_seek(fd,off,wh,pn){const f=fds.get(fd);if(!f||f.dir)return fd<=2?(M().setBigUint64(pn,0n,true),0):E.BADF;const o=Number(off);f.pos=wh===0?o:wh===1?f.pos+o:f.size+o;if(f.pos<0)f.pos=0;M().setBigUint64(pn,BigInt(f.pos),true);return 0},
fd_tell(fd,p){const f=fds.get(fd);if(!f)return E.BADF;M().setBigUint64(p,BigInt(f.pos),true);return 0},
fd_filestat_get(fd,p){const f=fds.get(fd),d=M();for(let i=0;i<64;i+=8)d.setBigUint64(p+i,0n,true);if(fd<=2){d.setUint8(p+16,2);return 0}if(!f)return E.BADF;d.setUint8(p+16,f.dir?3:4);if(!f.dir)d.setBigUint64(p+32,BigInt(f.size),true);return 0},
fd_filestat_set_size(fd,sz){const f=fds.get(fd);if(!f)return E.BADF;const n=Number(sz);grow(f,n);f.size=n;return 0},
path_filestat_get(dfd,fl,pp,pl,p){const path=norm((fds.get(dfd)||{dir:'/v'}).dir+'/'+str(pp,pl)),d=M();for(let i=0;i<64;i+=8)d.setBigUint64(p+i,0n,true);
const f=out.get(path)||files.get(path);if(f){d.setUint8(p+16,4);d.setBigUint64(p+32,BigInt(f.length),true);return 0}
if([...files.keys(),...out.keys()].some(k=>k.startsWith(path+'/'))||path==='/v'||path==='/v/run'){d.setUint8(p+16,3);return 0}return E.NOENT},
path_unlink_file(dfd,pp,pl){out.delete(norm((fds.get(dfd)||{dir:'/v'}).dir+'/'+str(pp,pl)));return 0},
path_remove_directory(){return 0},path_create_directory(){return 0},path_rename(){return 0},
fd_readdir(fd,b,l,c,pu){M().setUint32(pu,0,true);return 0},fd_sync(){return 0},fd_datasync(){return 0},fd_advise(){return 0},fd_allocate(){return 0},
poll_oneoff(){return 0},sock_accept(){return 52},sock_recv(){return 52},sock_send(){return 52},sock_shutdown(){return 52}};
for(const i of WebAssembly.Module.imports(mod))if(i.module==='wasi_snapshot_preview1'&&!imp[i.name])imp[i.name]=()=>52;
const inst=new WebAssembly.Instance(mod,{wasi_snapshot_preview1:imp});mem=inst.exports.memory;let code=0;
try{inst.exports._start()}catch(e){if(e instanceof Exit)code=e.code;else throw e}
return{out,stdout,code}}
