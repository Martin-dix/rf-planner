      INTEGER FUNCTION LNB(S)
      CHARACTER*(*) S
      DO 10 I=LEN(S),1,-1
      IF(S(I:I).NE.' ') GO TO 20
10    CONTINUE
      I=1
20    LNB=I
      RETURN
      END
