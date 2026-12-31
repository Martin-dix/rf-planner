/* RF coverage planner: the training scenarios (js/training.js runs and marks them). Positions are metres in the scenario's area
   (x east, y south from the north-west corner), times are hours from D. All names and equipment figures are made up.
   Each example solution is one good answer found on the real ground: check it again if a position, frequency or power changes. */

/* ---------- shared pieces ---------- */
const trStn=(id,name,role,at,r,more={})=>({id,name,role,at:Array.isArray(at[0])?at:[at],r,up:role==='hq'&&id===1?0:1,...more});
const trV=(net,sn='main',o={})=>[net,sn,o];
const trHQ=(net,o={})=>trV(net,'main',{h:10,om:1,omh:2.5,omg:0,...o});
const trRebroKit=net=>[trV(net,'main',{h:10}),trV(net,'alt',{h:10})];
const trRebroNote=(net,f)=>`2 VHF radios, on ${net} Main and Alt · 5 W · mast up to 10 m`;
const trNodeKit=[['tb4'],['tb4'],['tb4'],['tb4']];
const TR_PW='Radio power no higher than 5 W',TR_MH='Masts no higher than 10 m',TR_SPD='Drive at the planned speed or slower (30 km/h)';
// every unit on the net in each of the phases given
const trEach=(ks,net,ctl,ids,names)=>ks.map(k=>({k,net,ctl,ids,where:names?names[k]:''}));
// the rebros the trainee placed, plus any stations listed, are not fixed by DF
const trQuiet=(C,name,max,ks,ids=[])=>{const L=[...ids,...C.W.st.filter(s=>s.role==='rebro').map(s=>s.id)];return gGate(C,gHidden(C,name,max,ks.flatMap(k=>L.filter(id=>!C.lost(id,k)).map(id=>({id,k})))))};
const trBg=(id,o)=>({id,level:'bg',dfS:-104,rebros:2,...o});

/* ---------- battlegroup ---------- */
const TR_BG={main:38.5,alt:52.75};
const trDead=trBg('deadground',{name:'Dead ground',time:'15 min',grade:'Easy',line:'A company drops behind a hill and off the net. Site a rebro to bring it back.',assets:'2 rebros',
nets:[['BG cmd',TR_BG]],
st:[trStn(1,'BG HQ','hq',[24000,31000],[trHQ('BG cmd')]),trStn(2,'A Company','unit',[21000,26500],[trV('BG cmd','main',{h:3})]),
trStn(3,'B Company','unit',[[27000,27000],[27000,21000]],[trV('BG cmd','main',{h:3})]),trStn(4,'C Company','unit',[23000,25000],[trV('BG cmd','main',{h:3})])],
spare:{rebro:{n:2,r:trRebroKit('BG cmd'),note:trRebroNote('BG cmd')}},df:[[20000,8000],[34000,9000]],
phases:[['Occupy',0],['B Company moves up',1]],
situation:'B Company is moving up to a new position behind high ground. From there it cannot hear BG HQ. Two enemy DF sites are watching from the north.',
tasks:['Find why B Company drops off the net.','Site a rebro that reaches both BG HQ and B Company.','Put B Company on the sub-net the rebro passes to.'],
limits:[TR_MH,TR_PW,'BG HQ and the companies stay where they are'],
hint:'A rebro needs to see both ends. Look for high ground to one side, then set B Company’s radio to Alt. Try the Profile tool.',
marks:[['B Company back on the net',50],['A and C Company kept on the net',20],['Rebros not fixed by DF',20]],
mark(C){return[gGate(C,gLinks(C,'B Company back on the net',50,trEach([2],'BG cmd',1,[3],{2:'from its new position'}),'put a rebro where it can see both ends, and set B Company to Alt.')),
gGate(C,gLinks(C,'A and C Company kept on the net',20,trEach([2],'BG cmd',1,[2,4]),'leave them on Main.')),trQuiet(C,'Rebros not fixed by DF',20,[2])]},
example:{spare:[{role:'rebro',at:[30500,22600]}],sn:{3:{'BG cmd':'alt'}}}});

const trLoud=trBg('loudhq',{name:'Loud HQ',time:'15 min',grade:'Easy',line:'Enemy DF can fix your HQ. Make it quieter without losing the companies.',assets:'2 rebros · you may move BG HQ',
nets:[['BG cmd',TR_BG]],
st:[trStn(1,'BG HQ','hq',[25000,21000],[trHQ('BG cmd',{p:20})],{move:[1],note:'You can move it, and turn its power down.'}),trStn(2,'A Company','unit',[21000,23000],[trV('BG cmd','main',{h:3})]),
trStn(3,'B Company','unit',[25500,16500],[trV('BG cmd','main',{h:3})]),trStn(4,'C Company','unit',[29000,23500],[trV('BG cmd','main',{h:3})])],
spare:{rebro:{n:2,r:trRebroKit('BG cmd'),note:trRebroNote('BG cmd')}},df:[[19000,7000],[33000,8000]],
phases:[['Now',0]],
situation:'BG HQ is transmitting at 20 W on a hill-side both enemy DF sites can hear. They have a fix on it now.',
tasks:['Stop both DF sites hearing BG HQ.','Keep every company on the command net.'],
limits:['BG HQ may keep 20 W, but it need not',TR_MH+' (rebros)','Companies stay where they are'],
hint:'Less power and worse ground for the enemy both help. If a company drops off when the HQ goes quiet, a rebro can pick it up.',
marks:[['BG HQ not fixed by DF',45],['Every company still on the net',45]],
mark(C){return[gGate(C,gHidden(C,'BG HQ not fixed by DF',45,[{id:1,k:1}])),gGate(C,gLinks(C,'Every company still on the net',45,trEach([1],'BG cmd',1,[2,3,4]),'check each company still has a route once the HQ is quieter.'))]},
example:{move:{1:[29000,21000]},pow:{1:5}}});

const TR_CL=[36,36.5,40.5,48.75,61.25,72];
const trClashBg=trBg('clash',{name:'Frequency clash',time:'10 min',grade:'Easy',line:'Two nets at BG HQ are interfering. Move one without losing anyone.',assets:'The frequency list · no rebros needed',
nets:[['BG cmd',{main:36,alt:52.75}],['BG log',{main:36.5,alt:61.25}]],freqs:TR_CL,
st:[trStn(1,'BG HQ','hq',[24000,28000],[trHQ('BG cmd'),trHQ('BG log')]),trStn(2,'A Company','unit',[21000,24000],[trV('BG cmd','main',{h:3})]),
trStn(3,'B Company','unit',[25000,23500],[trV('BG cmd','main',{h:3})]),trStn(4,'C Company','unit',[27500,26000],[trV('BG cmd','main',{h:3})]),trStn(5,'Echelon','unit',[23500,32500],[trV('BG log','main',{h:3})])],
phases:[['Now',0]],
situation:'BG HQ runs the command net and the logistics net side by side. The operators report interference on both.',
tasks:['Find what clashes, in Problems after you submit or by checking the frequencies now.','Move one net so that nothing at BG HQ interferes.','Keep every station on its net.'],
limits:[`Use only your frequencies: ${TR_CL.join(', ')} MHz`,TR_PW,'Nobody moves'],
hint:'Radios on the same site need their frequencies well apart (at least 5%). Watch for harmonics too: twice one frequency is a bad choice for the other.',
marks:[['No frequency clashes',60],['Every station still on its net',30]],
mark(C){return[gClash(C,'No frequency clashes',60,[1],1),gGate(C,gLinks(C,'Every station still on its net',30,[{k:1,net:'BG cmd',ctl:1,ids:[2,3,4]},{k:1,net:'BG log',ctl:1,ids:[5]}],'check the station is on the same sub-net as BG HQ.'))]},
example:{freq:{'BG log':{main:48.75}}}});

const trSingle=trBg('single',{name:'Single point of failure',time:'20 min',grade:'Medium',line:'Every company hangs on one rebro. Give them a second way through.',assets:'1 more rebro · 1 already deployed',
nets:[['BG cmd',TR_BG]],
st:[trStn(1,'BG HQ','hq',[24000,36000],[trHQ('BG cmd')]),trStn(2,'A Company','unit',[20000,20000],[trV('BG cmd','alt',{h:3})]),
trStn(3,'B Company','unit',[25000,18000],[trV('BG cmd','alt',{h:3})]),trStn(4,'C Company','unit',[30000,20500],[trV('BG cmd','alt',{h:3})]),
trStn(5,'Rebro 1','rebro',[24500,27000],trRebroKit('BG cmd'))],
spare:{rebro:{n:1,r:trRebroKit('BG cmd'),note:trRebroNote('BG cmd')}},df:[[18000,7000],[32000,6000]],
phases:[['Now',0]],
situation:'All three companies reach BG HQ through Rebro 1. If it breaks down or is found, the battlegroup loses them all.',
tasks:['Keep every company on the net.','Make sure that losing either rebro cuts nobody off.'],
limits:[TR_MH,TR_PW,'BG HQ, the companies and Rebro 1 stay where they are'],
hint:'The second rebro has to do Rebro 1’s whole job on its own: it must see BG HQ and every company.',
marks:[['Every company on the net',25],['Losing one rebro cuts nobody off',55],['Your rebro not fixed by DF',10]],
mark(C){const mine=C.W.st.filter(s=>s.role==='rebro'&&s.id!==5).map(s=>({id:s.id,k:1}));return[gGate(C,gLinks(C,'Every company on the net',25,trEach([1],'BG cmd',1,[2,3,4]))),gGate(C,gSpare(C,'Losing one rebro cuts nobody off',55,trEach([1],'BG cmd',1,[2,3,4]))),gGate(C,gHidden(C,'Your rebro not fixed by DF',10,mine.length?mine:[{id:5,k:1,allow:-1}]))]},
example:{spare:[{role:'rebro',at:[22000,26000]}]}});

const trLoseRebro=trBg('loserebro',{name:'Lose a rebro partway through',time:'20 min',grade:'Medium',line:'One of your two rebros is lost. Keep every company on the net with the other.',assets:'1 rebro left once Rebro 1 is lost',
nets:[['BG cmd',TR_BG]],
st:[trStn(1,'BG HQ','hq',[24000,36000],[trHQ('BG cmd')],{move:[2],note:'You can move it once Rebro 1 is lost.'}),trStn(2,'A Company','unit',[19000,20000],[trV('BG cmd','alt',{h:3})]),
trStn(3,'B Company','unit',[25000,18000],[trV('BG cmd','alt',{h:3})]),trStn(4,'C Company','unit',[31000,20500],[trV('BG cmd','alt',{h:3})]),
trStn(5,'Rebro 1','rebro',[21000,27000],trRebroKit('BG cmd')),trStn(6,'Rebro 2','rebro',[29000,27500],trRebroKit('BG cmd'),{move:[2],note:'You can move it once Rebro 1 is lost.'})],
lost:{phase:2,ids:[5]},df:[[18000,7000],[32000,6000]],
phases:[['Both rebros working',0],['Rebro 1 is lost',2]],
situation:'The two rebros share the companies between them. At H+2 Rebro 1 is lost. Whatever you do has to be done with what is left.',
tasks:['Plan where Rebro 2 (and BG HQ, if it helps) goes when Rebro 1 is lost.','Keep every company on the net both before and after.'],
limits:[TR_MH,TR_PW,'Companies stay where they are',TR_SPD],
hint:'Choose the “Rebro 1 is lost” phase and look for one site that serves all three companies and still reaches back.',
marks:[['Every company on the net after the loss',60],['Still on the net before it',15],['Rebro 2 not fixed by DF',15]],
mark(C){return[gGate(C,gLinks(C,'Every company on the net after the loss',60,trEach([2],'BG cmd',1,[2,3,4],{2:'after the loss'}),'move Rebro 2 to where it can serve all three.')),
gGate(C,gLinks(C,'Still on the net before it',15,trEach([1],'BG cmd',1,[2,3,4],{1:'before the loss'}))),gGate(C,gHidden(C,'Rebro 2 not fixed by DF',15,[{id:6,k:2}]))]},
example:{move:{6:[24500,26500]}}});

const trMove=trBg('onmove',{name:'On the move',time:'25 min',grade:'Medium',line:'Keep comms through a three-phase advance.',assets:'2 rebros · you may move BG HQ',
nets:[['BG cmd',TR_BG]],
st:[trStn(1,'BG HQ','hq',[24000,40000],[trHQ('BG cmd')],{move:[2,3],note:'You can move it as the companies advance.'}),
trStn(2,'A Company','unit',[[21000,36000],[20000,29000],[20000,22000]],[trV('BG cmd','main',{h:3})]),
trStn(3,'B Company','unit',[[24000,35000],[25000,28000],[24000,21000]],[trV('BG cmd','main',{h:3})]),
trStn(4,'C Company','unit',[[25500,35000],[29000,30000],[29000,23000]],[trV('BG cmd','main',{h:3})])],
spare:{rebro:{n:2,r:trRebroKit('BG cmd'),note:trRebroNote('BG cmd')+' · can move each phase'}},df:[[18000,4000],[32000,5000]],
phases:[['Start line',0],['First objective',2],['Second objective',4]],
situation:'The companies advance in two bounds, about 7 km each. BG HQ cannot keep them on the net from where it starts.',
tasks:['Keep every company on the command net in all three phases.','Move BG HQ and the rebros up as needed.','Don’t let both DF sites hear BG HQ.'],
limits:[TR_MH,TR_PW,'Companies follow the plan you are given',TR_SPD],
hint:'Move forward a bound at a time: a rebro on high ground ahead of BG HQ covers the next position. Set the companies it serves to Alt.',
marks:[['Companies on the net up to the first objective',30],['Companies on the net at the second objective',35],['HQ and rebros not fixed by DF',25]],
mark(C){return[gGate(C,gLinks(C,'Companies on the net up to the first objective',30,trEach([1,2],'BG cmd',1,[2,3,4],{1:'on the start line',2:'at the first objective'}),'put a rebro or BG HQ further forward.')),
gGate(C,gLinks(C,'Companies on the net at the second objective',35,trEach([3],'BG cmd',1,[2,3,4],{3:'at the second objective'}),'move up again for this phase.')),trQuiet(C,'HQ and rebros not fixed by DF',25,[2,3],[1])]},
example:{move:{1:[[25000,36000],[24000,33000]]},spare:[{role:'rebro',at:[[26600,33100],[27600,26500],[21800,23500]]}],sn:{2:{'BG cmd':'alt'},3:{'BG cmd':'alt'},4:{'BG cmd':'alt'}}}});

/* ---------- brigade ---------- */
const TR_BC={main:46.25,alt:49.75};
// Main HQ step-up
const trStep={id:'stepup',name:'Main HQ step-up',level:'bde',time:'30 min',grade:'Medium',line:'Move Main while Alternate holds command, without DF fixing either HQ.',assets:'Bde Alternate · 8 rebros · 6 trunk nodes',
nets:[['Bde cmd',TR_BC]],alt:[1,100],by:4,apart:5000,
st:[trStn(1,'Bde Main','hq',[26000,35000],[trHQ('Bde cmd')],{move:[3],note:'You can move it in “Main moves”.'}),trStn(2,'Bde Rear','hq',[21000,42600],[trHQ('Bde cmd',{h:8})]),
trStn(3,'BG1 HQ','hq',[[25000,24000],[25200,13500]],[trHQ('Bde cmd',{h:8})]),trStn(4,'BG2 HQ','hq',[[19000,25500],[18400,16300]],[trHQ('Bde cmd',{h:8})]),trStn(5,'BG3 HQ','hq',[[32000,24500],[32800,14500]],[trHQ('Bde cmd',{h:8})]),
trStn(100,'Bde Alternate','hq',[22500,43500],[trHQ('Bde cmd')],{asset:true,move:[2,3],note:'Starts near Bde Rear. Drives to its site at 30 km/h, then 30 min to set up.'})],
spare:{rebro:{n:8,r:trRebroKit('Bde cmd'),note:trRebroNote('Bde cmd')},trunk:{n:6,r:trNodeKit,note:'Not marked in this scenario'}},df:[[17500,4900],[31700,7500]],
phases:[['Main in command',1],['Alternate moves up',1+40/60],['Main moves',2]],
situation:'The battlegroups are moving up. From their next positions, Bde Main is too far back to reach BG1. Two enemy DF sites are watching from the north.',
tasks:['Site Bde Alternate, so it can take command.','Choose a new site for Bde Main.','Time the move so that one of the two HQs is always on the air.'],
limits:[TR_MH,TR_PW,'Alternate and the new Main site at least 5 km apart','Main back on the air by D 0400Z',TR_SPD],
hint:'One DF site gives the enemy a bearing. Two give them a fix. Look for ground that hides an HQ from at least one of them. A rebro lets an HQ sit further back.',
marks:[['Every HQ linked from both Alternate and the new Main',40],['Neither HQ heard by both DF sites',30],['One of the two always on the air',20]],
mark(C){const HQ=[2,3,4,5],alt=C.byS(100),moved=C.moved(1,3),N='Bde cmd',rb='check the HQ is on the right sub-net, or move a rebro or the HQ to better ground.';
const links=gLinks(C,this.marks[0][0],40,[...(alt?[{k:2,net:N,ctl:100,ids:HQ,where:'from Alternate'}]:[]),...(moved?[{k:3,net:N,ctl:1,ids:HQ,where:'from the new Main site'}]:[])],rb);
if(!alt||!moved){links.got=Math.floor(links.got/2);if(!alt)links.notes.unshift(trNote('bad','Bde Alternate was not placed','Nothing could take command while Main moved.','place it from Assets before you submit.'));if(!moved)links.notes.unshift(trNote('bad','Bde Main was not moved','It is still at its first site, too far back for the next phase.','set its new site from Assets.'))}
const hid=gHidden(C,this.marks[1][0],30,[...(alt?[{id:100,k:2}]:[]),...(moved?[{id:1,k:3}]:[])]);if(!alt||!moved)hid.got=Math.floor(hid.got/2);
const h={n:this.marks[2][0],max:20,got:0,notes:[]};
if(alt&&moved){const g=trGaps(C,t=>trStill(C.byS(1),t)||(t>=pbSched(C.byS(100),1).end&&trStill(C.byS(100),t)),1);h.got=g.gap===0?20:g.gap<=15?10:0;
h.notes.push(g.gap?trNote('bad',`No HQ was on the air for ${g.gap} minutes`,`From ${pbFmt(g.from)}.`,'keep Main on the air until Alternate has arrived and put its mast up.'):trNote('good','An HQ was on the air throughout'))}
return[links,hid,h]},
limit(C){const alt=C.byS(100),moved=C.moved(1,3);if(!alt||!moved)return[{ok:false,t:'The move was not made',n:'place Alternate and give Main a new site.'}];
const m=C.byS(1),back=Math.max(...[1,2].map(i=>{const c=pbSched(m,i);return c?c.end:0})),d=Math.hypot(m.pos[3][0]-alt.pos[2][0],m.pos[3][1]-alt.pos[2][1]);
return[{ok:d>=this.apart,t:'Alternate and Main are too close',d:`${km(d)} apart; the limit is 5 km.`,n:'keep them apart so one strike cannot take both.'},{ok:back-pbD()<=this.by*3600e3+59e3,t:'Main was back on the air too late',d:`It was ready at ${pbFmt(back)}; the limit is D 0400Z.`,n:'leave sooner, or choose a site with a shorter drive.'}]},
example:{asset:{100:[22000,29000]},move:{1:[27000,33000]},spare:[{role:'rebro',at:[24800,17200]}],sn:{3:{'Bde cmd':'alt'},4:{'Bde cmd':'alt'}},dep:{1:{3:2*3600e3+55*60e3}}}};

const trHqU=(id,name,at)=>trStn(id,name,'hq',at,[trHQ('Bde cmd',{h:8})]);
const trAdvance={id:'contact',name:'Advance to contact',level:'bde',time:'40 min',grade:'Medium',line:'Keep three battlegroups on the command net through a three-phase advance.',assets:'8 rebros, 3 already committed · you may move Bde Main',
nets:[['Bde cmd',TR_BC]],
st:[trStn(1,'Bde Main','hq',[25000,43000],[trHQ('Bde cmd')],{move:[2,3],note:'You can move it as the advance goes on.'}),
trHqU(3,'BG1 HQ',[[19000,36000],[17000,22000],[16000,8000]]),trHqU(4,'BG2 HQ',[[25000,35000],[25500,20000],[24000,6000]]),trHqU(5,'BG3 HQ',[[31000,36500],[33000,24000],[34000,9000]]),
...[[20000,39000],[25500,38500],[30500,39500]].map((p,i)=>trStn(10+i,`Rebro ${i+1}`,'rebro',p,trRebroKit('Bde cmd'),{note:'Committed: stays where it is.'}))],
spare:{rebro:{n:5,r:trRebroKit('Bde cmd'),note:trRebroNote('Bde cmd')+' · can move each phase'}},df:[[15000,1500],[35000,2000]],
phases:[['Line of departure',0],['Phase line 1',2],['Objective',4]],
situation:'Three battlegroups advance about 30 km in two bounds. Three of your eight rebros are already committed behind the line of departure. The other five are yours to place.',
tasks:['Keep every battlegroup on Bde cmd in all three phases.','Choose where the spare rebros go, and move them forward with the advance.','Keep DF from fixing Bde Main or your rebros.'],
limits:[TR_MH,TR_PW,'Battlegroups follow the plan you are given','The committed rebros stay where they are',TR_SPD],
hint:'High ground on the flanks often serves two battlegroups at once. A rebro in the middle that only one DF site hears is safer than one on the skyline.',
marks:[['Battlegroups on the net up to phase line 1',30],['Battlegroups on the net at the objective',35],['Bde Main and your rebros not fixed by DF',25]],
mark(C){return[gGate(C,gLinks(C,this.marks[0][0],30,trEach([1,2],'Bde cmd',1,[3,4,5],{1:'at the line of departure',2:'at phase line 1'}),'put rebros forward of the battlegroups’ start, and set those they serve to Alt.')),
gGate(C,gLinks(C,this.marks[1][0],35,trEach([3],'Bde cmd',1,[3,4,5],{3:'at the objective'}),'move your rebros up again for this phase.')),
gGate(C,gHidden(C,this.marks[2][0],25,[2,3].flatMap(k=>[1,...C.W.st.filter(s=>s.role==='rebro'&&!C.S.st.some(d=>d.id===s.id)).map(s=>s.id)].map(id=>({id,k})))))]},
example:{move:{1:[[25000,30000],[28000,36000]]},spare:[{role:'rebro',at:[[37600,6800],[12200,36200],[35400,12600]]}],sn:{4:{'Bde cmd':'alt'}}}};

const trRiver={id:'river',name:'River crossing',level:'bde',time:'40 min',grade:'Hard',line:'Both banks need comms through a crossing that an enemy jammer covers.',assets:'8 rebros · 2 satcom bearers',
nets:[['Bde cmd',TR_BC]],bearers:2,
st:[trStn(1,'Bde Main','hq',[13000,27000],[trHQ('Bde cmd')]),trHqU(3,'BG1 HQ',[21000,21000]),
trHqU(4,'BG2 HQ',[[20000,27000],[27000,27000],[36000,26000]]),trHqU(5,'BG3 HQ',[[20000,31000],[22000,30000],[34000,32000]])],
spare:{rebro:{n:8,r:trRebroKit('Bde cmd'),note:trRebroNote('Bde cmd')+' · can move each phase'}},df:[[42000,14000],[43000,38000]],jam:[{at:[34000,27000],p:5,from:2}],
phases:[['Approach',0],['Crossing',2],['Far bank',4]],
situation:'The brigade crosses a river from west to east. From H+2 an enemy jammer on the far bank covers the crossing. Changing frequency does not shake it off.',
tasks:['Keep all three battlegroups on Bde cmd from the approach to the far bank.','Work out what still holds under jamming, and give the rest another way: a route round the jammer, or satcom.','Remember a satcom bearer only works at the halt.'],
limits:[TR_MH,TR_PW,'Battlegroups follow the plan you are given','2 satcom bearers',TR_SPD],
hint:'Jamming hurts the radio that is receiving. A rebro nearer the unit and further from the jammer helps. So does satcom at Bde Main and at the battlegroup over the river.',
marks:[['On the net throughout the operation',55],['Every battlegroup on the net at the crossing',20],['Rebros not fixed by DF',15]],
mark(C){return[gGate(C,gCover(C,this.marks[0][0],55,[{net:'Bde cmd',ctl:1,ids:[3,4,5],name:'Every battlegroup'}],'find another route for that unit, or stagger moves so a satcom bearer is up.')),
gGate(C,gLinks(C,this.marks[1][0],20,trEach([2],'Bde cmd',1,[3,4,5],{2:'at the crossing'}),'get a rebro close to them, on the near side of the jammer.')),trQuiet(C,this.marks[2][0],15,[2,3])]},
example:{sc:[4,5],spare:[{role:'rebro',at:[[20200,19200],[14400,28800],[28000,30400]]},{role:'rebro',at:[[18000,31400],[25200,36800],[33200,31200]]},{role:'rebro',at:[[32800,29400],[29200,34800],[14800,36600]]},{role:'rebro',at:[[30000,17200],[21800,20400],[14200,31600]]}],sn:{4:{'Bde cmd':'alt'},5:{'Bde cmd':'alt'}}}};

const TR_RF=[41,41.5,46.25,49.75,53.5,58,66,82];
const trRelief={id:'relief',name:'Relief in place',level:'bde',time:'45 min',grade:'Hard',line:'Two brigades share the same ground. Clear the frequency clashes without dropping anyone.',assets:'The frequency list · 4 rebros',
nets:[['1 Bde cmd',{main:41,alt:46.25}],['2 Bde cmd',{main:41,alt:46.25}]],freqs:TR_RF,
st:[trStn(1,'1 Bde Main','hq',[23000,35000],[trHQ('1 Bde cmd')]),trStn(3,'1st BG HQ','hq',[[19000,23000],[19000,23000],[16000,40000]],[trHQ('1 Bde cmd',{h:8})]),trStn(4,'2nd BG HQ','hq',[[28000,22000],[28000,22000],[31000,41000]],[trHQ('1 Bde cmd',{h:8})]),
trStn(21,'2 Bde Main','hq',[[30000,44000],[26000,34000],[26000,34000]],[trHQ('2 Bde cmd')]),trStn(23,'3rd BG HQ','hq',[[27000,45000],[20000,24000],[19000,23000]],[trHQ('2 Bde cmd',{h:8})]),trStn(24,'4th BG HQ','hq',[[33000,45000],[29000,23000],[28000,22000]],[trHQ('2 Bde cmd',{h:8})])],
spare:{rebro:{n:4,r:trRebroKit('1 Bde cmd'),note:'2 VHF radios · 5 W · mast up to 10 m · open it to put it on the other brigade’s net'}},df:[[18000,6000],[33000,7000]],
phases:[['1 Bde holds',0],['2 Bde arrives',2],['1 Bde leaves',5]],
situation:'2 Brigade is taking over from 1 Brigade. For some hours both are on the same ground, and 2 Brigade has arrived with the same frequencies.',
tasks:['Give each brigade frequencies that do not clash, from your list.','Keep 1 Brigade on its net until it has gone, and 2 Brigade on its net as it arrives.','Add rebros where the ground needs them.'],
limits:[`Use only your frequencies: ${TR_RF.join(', ')} MHz`,TR_MH,TR_PW,'Both brigades follow the plan you are given',TR_SPD],
hint:'Change one brigade, not both. Keep its main and alt well apart from the other brigade’s, and check for harmonics (twice 41 is 82).',
marks:[['No frequency clashes while both are there',40],['1 Brigade kept on its net',25],['2 Brigade on its net as it takes over',25]],
mark(C){return[gClash(C,this.marks[0][0],40,[1,2,3],1),
gGate(C,gLinks(C,this.marks[1][0],25,trEach([1,2],'1 Bde cmd',1,[3,4],{1:'before the relief',2:'during the relief'}),'keep its stations on matching sub-nets.')),
gGate(C,gLinks(C,this.marks[2][0],25,trEach([2,3],'2 Bde cmd',21,[23,24],{2:'during the relief',3:'after the relief'}),'keep its stations on matching sub-nets, and add a rebro if a unit is out of reach.'))]},
example:{freq:{'2 Bde cmd':{main:53.5,alt:58}}}};

/* ---------- division: a 200 km area of the Midlands, trunk links on Band IV ---------- */
const TR_TRF=[4420,4450,4480,4510,4540,4570,4600,4640,4680,4720,4760,4800,4840,4880,4920,4960];
const TR_DC={main:44.5,alt:57.5};
const trDiv=(id,o)=>({id,level:'div',km:200,area:{lat:52,lon:-1.6,name:'Midlands'},dfS:-104,trf:TR_TRF,...o});
// a headquarters with n trunk radios, and a VHF radio if it is given a net to be on
const trHub=(id,name,at,n=2,more={},net='')=>trStn(id,name,'hq',at,[...(net?[trHQ(net)]:[]),...trNodeKit.slice(0,n)],more);
const trNode=(id,name,at,more={})=>trStn(id,name,'trunk',at,trNodeKit,more);
const TR_NODE_NOTE='4 Band IV trunk radios · 15 m mast';
const TR_TL=['Masts no higher than 20 m (trunk)','Trunk frequencies keep the separation rules (Trunk › Assign frequencies)'];

const trNetwork=trDiv('trunknet',{name:'Build the trunk network',time:'45 min',grade:'Medium',line:'Connect Div Main, Div Rear and three brigades so no one node can cut a brigade off.',assets:'8 trunk nodes',
nets:[],
st:[trHub(1,'Div Main',[100000,125000],3),trHub(2,'Div Rear',[97000,153000]),trHub(3,'1 Bde HQ',[68000,95000]),trHub(4,'2 Bde HQ',[102000,82000]),trHub(5,'3 Bde HQ',[138000,95000])],
spare:{trunk:{n:8,r:trNodeKit,note:TR_NODE_NOTE}},
phases:[['Deploy',0]],
situation:'The division has deployed over 80 km. Nothing is connected yet. You have eight trunk nodes.',
tasks:['Connect Div Main to Div Rear and all three brigades over the trunk network.','Make sure losing any one node or HQ cuts no brigade off.','Give the links frequencies.'],
limits:[...TR_TL,'HQs stay where they are'],
hint:'Think of a ring rather than spokes: each brigade needs two ways home that go through different nodes. High ground makes long links.',
marks:[['Trunk paths from Div Main to everyone',35],['No single node cuts anyone off',35],['Trunk frequencies assigned properly',20]],
mark(C){const P=[[1,2],[1,3],[1,4],[1,5]];return[gTrunk(C,this.marks[0][0],35,[1],P,'check each link in the chain: a relay on higher ground may be needed.'),gTrunkSpare(C,this.marks[1][0],35,1,P),gTrunkFreq(C,this.marks[2][0],20)]},
example:{spare:[[79000,148500],[65500,118500],[37000,105800],[91000,90800],[105300,100500],[105300,105000],[92500,113300]].map(at=>({role:'trunk',at})),links:[[1,200],[200,201],[201,3],[3,202],[202,203],[203,4],[4,204],[204,5],[5,205],[205,2],[2,206],[206,1]]}});

const trDeep=trDiv('deep',{name:'Deep advance',time:'45 min',grade:'Hard',line:'The lead brigade outruns the trunk network. Bridge the gap with satcom and leapfrogging nodes.',assets:'8 trunk nodes · 3 satcom bearers · Bde Tac',
nets:[['Div cmd',TR_DC]],bearers:3,scAt:[1,6,7],
st:[trHub(1,'Div Main',[100000,150000],2,{},'Div cmd'),trHub(3,'1 Bde HQ',[75000,135000]),trHub(4,'2 Bde HQ',[130000,135000]),
trStn(6,'Lead Bde Main','hq',[[100000,120000],[100000,55000],[100000,55000]],[trHQ('Div cmd'),['tb4'],['tb4']]),
trStn(7,'Lead Bde Tac','hq',[[101000,121000],[103000,60000],[103000,60000]],[trHQ('Div cmd')])],
spare:{trunk:{n:8,r:trNodeKit,note:TR_NODE_NOTE+' · can move each phase'}},
phases:[['Start',0],['Advance',2],['Consolidate',7]],
situation:'At H+2 the lead brigade drives 65 km north, far beyond Div Main’s radios. It has a Tac HQ as well as its Main.',
tasks:['Keep the lead brigade (Main or Tac) on Div cmd the whole way, using satcom at the halt.','Stagger the two moves so one of them is always halted.','Leapfrog trunk nodes so the brigade is back on the trunk network when it consolidates.'],
limits:[...TR_TL,'Both HQs drive the route given, at 30 km/h or slower','3 satcom bearers'],
hint:'Fit satcom to Div Main, the brigade Main and the Tac. Then, in the Advance phase, open the Main and set Depart after the Tac has arrived.',
marks:[['Lead brigade on Div cmd throughout',40],['Lead brigade back on the trunk at the end',30],['Other brigades kept on the trunk',20]],
mark(C){return[gGate(C,gCover(C,this.marks[0][0],40,[{net:'Div cmd',ctl:1,ids:[6,7],any:true,name:'The lead brigade'}],'have one of its HQs halted with satcom while the other drives.')),
gGate(C,gTrunk(C,this.marks[1][0],30,[3],[[1,6]],'put nodes along the route for the last phase.',{3:'when consolidated'})),
gGate(C,gTrunk(C,this.marks[2][0],20,[1,3],[[1,3],[1,4]],'link each brigade to Div Main, directly or through a node.',{1:'at the start',3:'at the end'}))]},
example:{sc:[1,6,7],dep:{6:{2:4.75*3600e3}},spare:[[94300,151000],[120500,130800],[80800,100000]].map(at=>({role:'trunk',at})),links:[[1,200],[200,3],[200,201],[201,4],[200,202],[202,6]]}});

const trLoseNode=trDiv('losenode',{name:'Lose a node mid-operation',time:'40 min',grade:'Medium',line:'A key trunk node is destroyed. Restore comms with what is left.',assets:'7 trunk nodes left after the loss · 3 deployed, 4 spare',
nets:[],
st:[trHub(1,'Div Main',[100000,125000],3),trHub(2,'Div Rear',[97000,153000]),trHub(3,'1 Bde HQ',[68000,95000]),trHub(4,'2 Bde HQ',[102000,82000]),trHub(5,'3 Bde HQ',[138000,95000]),
trNode(11,'Node A',[105300,105000]),trNode(12,'Node B',[37000,105800]),trNode(13,'Node C',[91000,90800]),trNode(14,'Node D',[100000,104300])],
links:[[1,2],[2,11],[11,5],[5,14],[14,4],[4,13],[13,12],[12,3]],
spare:{trunk:{n:4,r:trNodeKit,note:TR_NODE_NOTE}},lost:{phase:2,ids:[11]},
phases:[['Network up',0],['Node A destroyed',3]],
situation:'The network runs through Node A. At H+3 it is destroyed, taking three links with it.',
tasks:['Restore trunk paths from Div Main to all three brigades.','Use spare nodes and new links round the gap.','Give the new links frequencies.'],
limits:[...TR_TL,'HQs and the surviving nodes stay where they are'],
hint:'Nodes B, C and D are still up and linked. You only need to join that chain back to Div Main from the other end.',
marks:[['Trunk paths restored after the loss',55],['Still connected before it',15],['Trunk frequencies assigned properly',20]],
mark(C){const P=[[1,3],[1,4],[1,5]];return[gGate(C,gTrunk(C,this.marks[0][0],55,[2],P,'link round the gap, through a spare node on high ground.',{2:'after the loss'})),gGate(C,gTrunk(C,this.marks[1][0],15,[1],P,'don’t break the links that worked.',{1:'before the loss'})),gGate(C,gTrunkFreq(C,this.marks[2][0],20))]},
example:{spare:[{role:'trunk',at:[72300,108800]}],links:[[1,200],[200,3]]}});

const TR_RES=[44.5,46,50.25,57.5,63,68.75];
const trReserve=trDiv('reserve',{name:'Commit the reserve',time:'50 min',grade:'Hard',line:'Bring the hidden brigade in late without giving it away to DF early.',assets:'8 trunk nodes · the reserve’s hide and power · the frequency list',
nets:[['2 Bde cmd',{main:44.5,alt:57.5}],['Res Bde cmd',{main:44.5,alt:57.5}]],freqs:TR_RES,dfS:-116,
st:[trHub(1,'Div Main',[100000,130000],3),trHub(3,'1 Bde HQ',[80000,95000]),trHub(4,'2 Bde HQ',[120000,95000],2,{},'2 Bde cmd'),trStn(5,'2 Bde BG HQ','hq',[121500,92500],[trHQ('2 Bde cmd')]),
trStn(8,'Res Bde HQ','hq',[[125000,105000],[125000,105000],[140000,85000]],[trHQ('Res Bde cmd',{p:20}),['tb4'],['tb4']],{move:[1,2],note:'Choose its hide and its power. It goes forward in “Commit”.'}),
trStn(9,'Res BG HQ','hq',[[127000,107000],[127000,107000],[143000,80000]],[trHQ('Res Bde cmd',{p:20})],{move:[1,2],note:'Choose its hide and its power.'})],
spare:{trunk:{n:8,r:trNodeKit,note:TR_NODE_NOTE}},df:[[115000,76500],[121000,81000]],
phases:[['Reserve waits',0],['Battle joined',3],['Commit',6]],
situation:'The reserve brigade waits behind the right flank. Enemy DF sites are listening. At H+6 it is committed forward.',
tasks:['Keep the reserve silent to DF until it is committed: no site should hear it in the first two phases.','Give its net frequencies of its own from your list.','Have it on the trunk network, and its battlegroup on its net, when it goes in.'],
limits:[`Use only your frequencies: ${TR_RES.join(', ')} MHz`,...TR_TL,TR_SPD],
hint:'20 W is far more than the reserve needs to talk across its own hide. Trunk links are narrow beams that DF here does not intercept.',
marks:[['Reserve not heard before it is committed',35],['Reserve on the trunk network when committed',25],['Reserve battlegroup on its net when committed',15],['No frequency clashes',15]],
mark(C){return[gGate(C,gHidden(C,this.marks[0][0],35,[1,2].flatMap(k=>[8,9].map(id=>({id,k,allow:0,where:k===1?'while waiting':'during the battle'}))))),
gGate(C,gTrunk(C,this.marks[1][0],25,[3],[[1,8]],'place nodes so the trunk reaches its forward position.',{3:'when committed'})),
gGate(C,gLinks(C,this.marks[2][0],15,trEach([3],'Res Bde cmd',8,[9],{3:'when committed'}),'give it enough power to reach forward.')),gGate(C,gClash(C,this.marks[3][0],15,[1,2,3],1))]},
example:{freq:{'Res Bde cmd':{main:50.25,alt:63}},pow:{8:1,9:1},move:{8:[124000,109000],9:[126000,111000]},spare:[[128800,127500],[152800,87000]].map(at=>({role:'trunk',at})),links:[[1,200],[200,201],[201,8]]}});

const TR_LIST=[trDead,trLoud,trClashBg,trSingle,trLoseRebro,trMove,trStep,trAdvance,trRiver,trRelief,trNetwork,trDeep,trLoseNode,trReserve];
