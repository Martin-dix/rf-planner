      PROGRAM VOAMAIN
      character*8 versn
      common /cversnc/ versn
      character*128 root_directory,run_directory,area_directory,
     +  area_inv_directory
      common /crundir/ root_directory,run_directory,area_directory,
     +  area_inv_directory
      COMMON / DATR /  WT(20), XT(20), NT, NPL, XNPL, TWDIV
      COMMON / FILES / LUI, LUO, LU2, LU5, LU6, LU15, LU16,
     1                 LU20, LU25, LU26, LU35
      COMMON / ONE /   IA(6), IB(6), IKIM(10,6), ESLCOF(5,55),
     1                 ESMCOF(7,61), ESUCOF(5,55), F2COF(13,76),
     2                 FM3COF(9,49), ERCOF(9,22)
      COMMON / TWO /   F2D(16,6,6), P(29,16,8), ABP(2,9), DUD(5,12,5),
     1                 FAM(14,12), SYS(9,16,6), PERR(9,4,6)
      common /Cround/ iround
      common /Careach/ areach
      character areach*1
      common /cmodel/ model
      character model*8
      common /clisting/ listing,formfeed
      character listing*1,formfeed*1
      common /c_S_to_I/ i_S_to_I
      logical iharris
      common /Charris/ iharris
      common /cdistance/ idistance,ndistance,ihr
      common /ctime/ ntime
      common /cCIRAF_TP/ nTP,idx_TP(911)
      COMMON / METSET / ITRUN, ITOUT, JTRUN(40), JTOUT(40)
      common /cQUIET/ iquiet
      common /Cprogress/ iarea_batch,alf_label
      character alf_label*80
      common /Ccancel_batch/ icancel_batch
      character*64 filein,fileout
      DIMENSION IIA (6), IIB (6)
      DATA IIA / 1,276,703,978,1966,2407 /
      DATA IIB / 5, 7, 5, 13, 9, 9 /
      F2D(1,1,1) = -1.
      DO 100 I = 1, 6
      IA (I) = IIA (I)
 100  IB (I) = IIB (I)
      NT = 20
      NPL = 1
      XNPL = NPL
      TWDIV = 1. / (2. ** NPL)
      i_S_to_I=0
      iarea_batch=0
      icancel_batch=0
      model='  VOACAP'
      nTP=0
      ntime=0
      ihr=1
      iquiet=1
      iround=0
      iharris=.false.
      root_directory='/v'
      run_directory='/v/run'
      area_directory='/v/areadata'
      area_inv_directory='/v/area_inv'
      listing=' '
      areach=' '
      formfeed=' '
      filein='in.dat'
      fileout='out.txt'
      call antcalc(filein,listing)
      open(LU5,file='/v/run/in.dat',STATUS='OLD')
      rewind(lu5)
      ndistance=1
      ntime=0
      open(LU6,file='/v/run/out.txt')
      open(LU15,file='/v/run/lu15_voa.tmp')
      open(LU35,file='/v/run/lu35_voa.tmp')
      REWIND LU15
      REWIND LU35
      VERSN='16.1207W'
      call set_magnetic_pole
      CALL HFMUFS(fileout,*950)
950   CLOSE(LU15)
      CLOSE(LU35)
      CLOSE(LU5)
      close(lu6)
      END
      SUBROUTINE set_magnetic_pole
c         This sets the location of the geomagnetic north pole
c         The default is (78.5N, 69.0W) = (78.5, -69.0)
      character*1 PATH_SEPARATOR
      parameter (PATH_SEPARATOR='/')
      integer MAX_AREA_MONTHS
      parameter (MAX_AREA_MONTHS=25)
      character*4 VOACAPL_VERSION
      parameter (VOACAPL_VERSION='Test')
      character*128 root_directory,run_directory,area_directory,
     +  area_inv_directory
      common /crundir/ root_directory,run_directory,area_directory,
     +  area_inv_directory
      common /Cnorth_pole/ g_magnetic_lat,g_magnetic_lon
c      common /crun_directory/ run_directory
c         character run_directory*50
      data lu/21/

      nch_run=lcount(run_directory,50)
c***********************************************************
c          read the user values from ..\run\north_pole.txt
      open(lu,file=run_directory(1:LNB(run_directory))//PATH_SEPARATOR//
     &'north_pole.txt',status='old',err=200)
      rewind(lu)
      read(lu,*,err=150) glat,glon
      close(lu)
      if(glat.lt.60. .or. glat.gt.90.) go to 200
      if(glon.lt.-180. .or. glon.gt.180.) go to 200
      go to 500     !  use these values
c***********************************************************
150   close(lu)
c          if user values do not exist,
c          read the default values from ..\database\north_pole.txt
200   open(lu,file=root_directory(1:LNB(root_directory))//'database'//PA
     &TH_SEPARATOR//'north_pole.txt',status='old',err=300)
      rewind(lu)
      read(lu,*,err=250) glat,glon
      close(lu)
      if(glat.lt.60. .or. glat.gt.90.) go to 300
      if(glon.lt.-180. .or. glon.gt.180.) go to 300
      go to 500     !  use these values
c***********************************************************
250   close(lu)
300   glat=78.5
      glon=-69.0
500   g_magnetic_lat=glat
      g_magnetic_lon=glon
ccc      open(lu,file=run_directory(1:nch_run)//'\pole.txt')
ccc      write(lu,1) g_magnetic_lat,g_magnetic_lon
ccc1     format('Magnetic North =',2f10.3)
ccc      close(lu)
      return
      end
