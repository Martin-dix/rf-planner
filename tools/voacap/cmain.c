#include "f2c.h"
extern int MAIN__(void);
extern void f_init(void), f_exit(void);
int xargc; char **xargv;
int main(int argc,char**argv){xargc=argc;xargv=argv;f_init();MAIN__();f_exit();return 0;}
