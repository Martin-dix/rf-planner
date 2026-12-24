#!/bin/sh
# Rebuilds vendor/voacap/voacap.wasm from the VOACAP source (voacapl by J. A. Watson, NTIA/ITS VOACAP).
# Needs: git, python3, f2c, gcc, clang with the wasm32-wasi target, wasi-libc. Run from this folder.
# The translation is checked against the compiled Fortran (gfortran) by tests/voacap.test.mjs's fixtures.
set -e
W=$(mktemp -d); HERE=$(pwd)
git clone -q https://github.com/jawatson/voacapl.git $W/voacapl && (cd $W/voacapl && git checkout -q c12a98b348c39f36f2659b8b3aa97b86284c8a1d)
git clone -q https://github.com/albertony/libf2c.git $W/libf2c
mkdir $W/f $W/o
S=$W/voacapl/src
for f in $S/voacapw/*.for $S/voa_lib/*.for $S/hfmufesw/*.for $S/wp10dwin/*.for; do python3 prep.py $f $W/f/$(basename $f .for).f; done
for f in $S/voacapw/*.hdr; do python3 prep.py $f $W/f/$(basename $f); done
cp voamain.f lnb.f $W/f/
python3 wrap72.py $W/f/*.f $W/f/*.hdr
python3 fixups.py $W/f
# the files the Linux build uses, less the original main program (replaced by voamain.f) and the area-map writer
list(){ sed -n "/$2/,/^\$/p" $1 | tr -s ' \\\t\n' ' ' | sed "s/$2 = //" | tr ' ' '\n' | grep '\.for$' | sed 's/\.for$//'; }
U="$(list $S/voacapw/Makefile.am voacapl_SOURCES | grep -v '^voacapw$\|^areamap$') $(list $S/voa_lib/Makefile.am libvoa_a_SOURCES) $(ls $S/hfmufesw/*.for | xargs -n1 basename | sed 's/\.for$//') $(list $S/wp10dwin/Makefile.am libwp10dwin_a_SOURCES | grep -v '^invcon$') voamain lnb"
echo "work: $W"; cd $W/f; mkdir p; for n in $U; do f2c -w -a -A -E -R -d. $n.f >/dev/null 2>&1; f2c -w -a -A -R -dp $n.f >/dev/null 2>&1; done
# libf2c: our own main, 4-byte record markers (as gfortran), and int returns where f2c expects them
L=$W/libf2c/src; cp /usr/include/f2c.h $L/f2c.h; mv $L/math.h $L/math_h_unused
sed -i 's/typedef long uiolen;/typedef int uiolen;/' $L/fio.h
for n in s_copy s_cat getarg_; do sed -i 's/^\(\s*\)VOID\b/\1int/; s/\bVOID \([a-z_]*(\)/int \1/g' $L/$n.c; sed -i 's/\bvoid\(\s\+\)'$n'\b/int\1'$n'/g' $L/*.c $L/*.h; done
(cd $L && gcc -w -o arithchk -DNO_FPINIT arithchk.c -lm && ./arithchk > arith.h)
LO=$(sed -n '/^MISC =/,/^OFILES/p' $L/makefile.u | grep -o '[a-z0-9_]*\.o' | grep -v '^main.o$\|^uninit.o$\|^pow_qq\|^qbit\|^ftell64\|^signal_\|^system_\|^sig_die\|^s_paus\|^etime_\|^dtime_\|^abort_' | sort -u)
# storage for COMMON blocks: sizes from a native build with merged commons
for n in $U; do echo $n.c; done > srcs.txt
cp $HERE/cmain.c .
mkdir nat; for o in $LO; do gcc -c -O2 -w -D_LARGEFILE64_SOURCE -I$L $L/${o%.o}.c -o nat/l_$o; done
(cd p && gcc -O2 -w -fcommon -I$L -o ../voa_native $(cat ../srcs.txt) ../cmain.c $HERE/stubs.c ../nat/l_*.o -lm)
gcc -c -O0 -w -I$L blkdat.c -o nat/bd.o; nm nat/bd.o | awk '$2~/[BDCbd]/{print $3}' > bd.txt
nm -S voa_native | awk '($3=="B"||$3=="C") && $4 ~ /_$/ {print $4, $2}' | grep -v -w -f bd.txt | while read n h; do echo "char $n[$((0x$h))] __attribute__((aligned(16)));"; done > commons.c
T="clang --target=wasm32-wasi -isystem /usr/include/wasm32-wasi -O2 -w"
for o in $LO; do $T -c -I$L -DNO_ONEXIT -DNON_UNIX_STDIO $L/${o%.o}.c -o $W/o/l_$o; done
for c in $(cat srcs.txt) cmain.c commons.c; do $T -c -I$L $c -o $W/o/v_${c%.c}.o; done
$T -c $HERE/stubs.c -o $W/o/x_stubs.o
clang --target=wasm32-wasi -O2 -L/usr/lib/wasm32-wasi /usr/lib/wasm32-wasi/crt1-command.o -nostartfiles $W/o/*.o -lc -lm -o $HERE/../../vendor/voacap/voacap.wasm
echo "built vendor/voacap/voacap.wasm"
