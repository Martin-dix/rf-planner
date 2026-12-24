/* Stand-ins for libf2c calls that have no meaning in WebAssembly: PAUSE, signals, system(), timers, temporary files. */
#include <stdio.h>
#include <stdlib.h>
typedef int integer; typedef int ftnlen; typedef float real;
int s_paus(char *s, ftnlen n){ fprintf(stderr,"PAUSE %.*s\n",(int)n,s); return 0; }
void sig_die(const char *s, int kill){ fprintf(stderr,"%s\n",s); exit(1); }
integer system_(char *s, ftnlen n){ return -1; }
integer signal_(integer *sig, void *proc){ return 0; }
real etime_(real *t){ t[0]=t[1]=0; return 0; }
real dtime_(real *t){ t[0]=t[1]=0; return 0; }
int abort_(void){ abort(); return 0; }
#ifdef __wasi__
FILE *tmpfile(void){ static int n=0; char b[64]; snprintf(b,sizeof b,"/v/run/_tmp%d",n++); return fopen(b,"w+"); }
#endif
