// Progression bot: plays a fresh game with a sensible "build when affordable" policy and records the day each milestone lands.
// Usage (needs Node, no browser): node tools/prog_bot.js <engine.js> <days> <seeds> [legacy|backalley]
const path=require('path');const G=require(path.resolve(process.argv[2]||'engine.js'));
const DAYS=+process.argv[3]||220,SEEDS=+process.argv[4]||5,ROUTE=process.argv[5]||'legacy';
const RESERVE=250;
function runOne(seed){
 const s=G.newGame(seed);G.chooseStartup(s,'standard','original');
 const ms={};const mark=(k,label)=>{if(!(k in ms))ms[k]={day:s.day,label,cash:Math.round(s.cash)};};
 const cashLog=[],mix=[];
 for(let d=0;d<DAYS;d++){
  s.eventQueue=[];if(s.pendingPartyRequest)try{G.respondPartyRequest(s,true);}catch(e){}
  // keep the place running
  for(const id of Object.keys(s.outages||{}))G.repairOutage(s,id);
  if(s.parts<3&&s.cash>200)G.buyParts(s);
  for(const l of s.lanes)if(l.condition<55&&s.parts>0)G.serviceLane(s,l.id);
  for(const role of ['snack','bar','proshop'])if(G.neededStaff(s,role)>G.countStaff(s,role)&&s.cash>300)G.hireEmployee(s,role);
  if(s.built.automation&&!G.countStaff(s,'stocker')&&s.cash>400)G.hireEmployee(s,'stocker');
  if(!s.built.automation||!G.countStaff(s,'stocker')){
   for(const it of ['soda','popcorn','fries','pretzel','hotdog','burger','icecream','cheeseburger','pizza','nachos'])if(G.snackUnlocked(s,it)&&(s.snackStock[it]||0)<6&&s.cash>150)G.restockSnack(s,it);
   for(const it of ['beer','wine','cider','margarita','mocktail','oldfashioned'])if(G.drinkUnlocked(s,it)&&(s.barStockById[it]||0)<5&&s.cash>150)G.restockDrink(s,it);
  }
  // story route
  if(s.campaignStory?.path==='undecided'&&G.campaignReady(s)){G.chooseCampaign(s,ROUTE);mark('route','Story route chosen');}
  // growth: one big purchase decision per day, in priority order
  const can=c=>s.cash-c>=RESERVE;
  const tryDo=(cond,cost,fn,key,label)=>{if(cond&&can(cost)){const r=fn();if(r&&r.ok!==false){if(key)mark(key,label);return true;}}return false;};
  const order=[
   ()=>tryDo(G.lanes(s)+G.pendingLanes(s)<Math.min(2,G.laneCapacity(s)),G.nextLaneCost(s),()=>G.buyLane(s),null),
   ()=>tryDo(!s.built.snack&&!G.isBuilding(s,'snack'),235,()=>G.build(s,'snack'),'b_snack','Snack Counter built'),
   ()=>tryDo(G.lanes(s)+G.pendingLanes(s)<Math.min(3,G.laneCapacity(s)),G.nextLaneCost(s),()=>G.buyLane(s),null),
   ()=>tryDo(!s.built.bar&&!G.isBuilding(s,'bar'),410,()=>G.build(s,'bar'),'b_bar','Bar built'),
   ()=>tryDo(!s.built.staff&&!G.isBuilding(s,'staff')&&G.lanes(s)>=3,510,()=>G.build(s,'staff'),'b_tech','Lane Technician'),
   ()=>tryDo(G.lanes(s)+G.pendingLanes(s)<Math.min(4,G.laneCapacity(s)),G.nextLaneCost(s),()=>G.buyLane(s),null),
   ()=>tryDo(!s.built.arcade&&!G.isBuilding(s,'arcade'),680,()=>G.build(s,'arcade'),'b_arcade','Arcade built'),
   ()=>tryDo(s.benches<2,G.benchCost?G.benchCost(s):100,()=>G.buyBench(s),null),
   ()=>tryDo(!s.fixtures.restrooms,230,()=>G.buyFixture(s,'restrooms'),null),
   ()=>tryDo(G.lanes(s)+G.pendingLanes(s)<G.laneCapacity(s),G.nextLaneCost(s),()=>G.buyLane(s),null),
   ()=>tryDo(!s.built.proshop&&!G.isBuilding(s,'proshop'),(G.getUpgrade('proshop')||{}).cost||1250,()=>G.build(s,'proshop'),'b_proshop','Pro Shop built'),
   ()=>tryDo(!s.built.automation&&!G.isBuilding(s,'automation'),360,()=>G.build(s,'automation'),'b_auto','Stockroom shelves'),
   ...['snack','bar','arcade','proshop'].map(id=>()=>tryDo(s.built[id]&&s.roomTiers[id]!==2&&!s.construction.some(j=>j.kind==='roomExpand'&&j.id===id)&&(s.roomVisits[id]||0)>=24,G.expansionCost(id),()=>G.expandRoom(s,id),'x_'+id,id+' expanded')),
   ...['snack','bar','arcade','proshop'].map(id=>()=>tryDo(s.built[id]&&!s.roomDetails[id],400,()=>G.buyRoomDetail(s,id),'d_'+id,id+' custom detail')),
   ()=>tryDo(!s.built.coaching&&!G.isBuilding(s,'coaching')&&s.built.proshop,1400,()=>G.build(s,'coaching'),'b_coach','Coaching Corner'),
   ()=>tryDo(!s.built.lights&&!G.isBuilding(s,'lights')&&s.built.arcade,1350,()=>G.build(s,'lights'),'b_lights','Cosmic Bowling'),
   ()=>tryDo(G.lanes(s)>=6&&!s.league.active,200,()=>G.startLeague(s),'league','Weekly league started'),
   ()=>{for(const m of ['crane','invaders','hockey','racer'])if(G.machineUnlocked(s,m)&&!s.arcadeMachines[m]&&tryDo(true,500,()=>G.buyMachine(s,m),'m_'+m,'Machine: '+m))return true;return false;},
   ()=>{if(!G.masteryInfo){for(const dep of ['lanes','snack','bar','arcade','proshop','comfort','style'])for(const e of G.equipmentFor(s,dep))if(e.unlocked&&!e.owned&&tryDo(true,e.cost,()=>G.buyDepartmentEquipment(s,dep,e.star),`e_${dep}_${e.star}`,`${dep} equipment ${e.star}★`))return true;return false;}
     const opts=['lanes','snack','bar','arcade','proshop','comfort','style'].map(d=>G.masteryInfo(s,d)).filter(m=>m.cost&&m.level<m.cap).sort((a,b)=>a.cost-b.cost);
     for(const m of opts)if(m.cost<=Math.max(300,s.cash*.3)&&tryDo(true,m.cost,()=>G.buyMastery(s,m.id,1),null)){ if(m.level+1>=5&&(m.level+1)%5===0)mark(`mast_${m.id}_${m.level+1}`,`${m.id} mastery ${m.level+1}`);return true;}return false;},
   ()=>{if(!G.LANDMARKS)return false;for(const L of G.LANDMARKS){const st=G.landmarkStatus(s,L.id);if(st.ready&&tryDo(true,L.cost,()=>G.buildLandmark(s,L.id),'lm_'+L.id,'Landmark: '+L.name))return true;}return false;},
   ()=>{for(const k of ['return','wood','scoring']){const b=G.bulkLaneCost(s,k);if(b.count&&tryDo(true,b.cost,()=>G.upgradeAllLanes(s,k),'k_'+k,'Lane kit: '+k))return true;}return false;},
   ()=>{for(const f of ['tv','ballracks','lockers','wallart','neon'])if(!s.fixtures[f]&&tryDo(true,250,()=>G.buyFixture(s,f),null))return true;return false;},
   ()=>tryDo(s.benches<3,150,()=>G.buyBench(s),null),
   ()=>tryDo(G.lanes(s)+G.pendingLanes(s)>=G.laneCapacity(s)&&G.expansionStage(s)<5&&!s.construction.some(j=>j.kind==='land'),G.nextExpansionCost(s),()=>G.buyLand(s),'wing'+(G.expansionStage(s)+1),'Wing '+(G.expansionStage(s)+1)+' bought'),
   ()=>{for(const a of ['billiards','partyroom','bocce','karaoke','minigolf','stage','lasertag','banquet','restaurant']){const u=G.getUpgrade(a);if(G.canBuild(s,a)&&tryDo(true,u.cost,()=>G.build(s,a),'a_'+a,u.title+' built'))return true;}return false;}
  ];
  for(let k=0;k<3;k++)for(const step of order)if(step())break;
  // bowlers
  if(!s.teamStory.leoJoined)G.maybeRecruitLeo&&G.maybeRecruitLeo(s);
  if(s.cash>2500)for(const b of s.bowlers){const st=['aim','spare','power','focus'].sort((x,y)=>b[x]-b[y])[0];G.train(s,b.id,st);}
  if(s.built.proshop)for(const b of s.bowlers)if(!b.ball&&s.cash>600)G.fitBall(s,b.id);
  if(s.campaignStory?.path==='legacy'&&s.league.active&&G.CITY_DISTRICTS)for(const d of G.CITY_DISTRICTS){if(s.cityLeagues?.[d.id]?.champion||!G.legacyDistrictReady(s,d.id))continue;const st=s.cityLeagues?.[d.id];const q=st&&st.matches.length>=3&&st.matches.filter(m=>m.won).length>=2;const r=q?G.legacyDistrictFinal(s,d.id):G.legacyLeague(s,d.id);if(r.ok&&r.won)mark('title_'+d.id,'District title: '+d.id);break;}
  for(const t of ['national','regional','county','local']){if(G.tournament(s,t).ok){mark('t_'+t,'Entered '+t);break;}}
  let r;do{r=G.tickHour(s);}while(!r.dayEnded);
  {const t=s.today;mix.push({day:s.day,lane:t.laneIncome+t.shoeIncome,league:t.leagueIncome||0,snack:t.snackIncome,bar:t.barIncome,other:t.otherIncome+(t.partyIncome||0),arrivals:t.arrivals,left:t.left,expenses:t.expenses,attr:t.attractionIncome||0,pressure:s.rival?.pressure||0});}
  const lv=G.venueLevel(s);mark('lv'+lv,'Venue level '+lv);
  mark('lanes'+G.lanes(s),G.lanes(s)+' lanes');
  const st=G.alleyStars(s);mark('stars'+st,st+' alley stars');
  for(const it of ['hotdog','pizza','nachos','pretzel','icecream','burger','cheeseburger'])if(G.snackUnlocked(s,it))mark('u_'+it,'Menu: '+it);
  for(const it of ['cider','margarita','mocktail','oldfashioned'])if(G.drinkUnlocked(s,it))mark('u_'+it,'Drink: '+it);
  const dr=G.departmentRatings(s);for(const [k,v] of Object.entries(dr))mark(`ds_${k}_${v.stars}`,`${k} ${v.stars}★`);
  if(s.campaignStory?.victory)mark('victory','Campaign ending');
  for(const t of ['local','county','regional','national'])if((s.tournamentWins[t]||0)>0)mark('w_'+t,'Won '+t);
  mark('avg'+Math.floor(G.teamAvg(s)/20)*20,'Team average '+Math.floor(G.teamAvg(s)/20)*20+'+');
  {const al=G.legacyAllies?G.legacyAllies(s).total:(s.rival.community||0);mark('allies'+al,'Legacy allies '+al);}
  if(G.masteryLevel){const tot=['lanes','snack','bar','arcade','proshop','comfort','style'].reduce((n,d)=>n+G.masteryLevel(s,d),0);for(const q of [25,50,100,150,175])if(tot>=q)mark('mtot'+q,'Total mastery '+q);}
  if(d%10===9)cashLog.push({day:s.day,cash:Math.round(s.cash),net:Math.round(s.today.net||0),income:Math.round(s.today.income||0),lanes:G.lanes(s),level:lv,rep:Math.round(s.rep),stage:G.expansionStage(s)});
  G.startNextDay(s);
 }
 return {ms,cashLog,mix,end:{day:s.day,cash:Math.round(s.cash),lanes:G.lanes(s),level:G.venueLevel(s),stage:G.expansionStage(s),rep:Math.round(s.rep),served:s.totalServed}};
}
const runs=[];for(let k=0;k<SEEDS;k++)runs.push(runOne(1000+k*7919));
const keys=new Set();runs.forEach(r=>Object.keys(r.ms).forEach(k=>keys.add(k)));
const rows=[...keys].map(k=>{const ds=runs.map(r=>r.ms[k]?.day).filter(x=>x!=null).sort((a,b)=>a-b);return {k,label:runs.find(r=>r.ms[k]).ms[k].label,median:ds[Math.floor(ds.length/2)],min:ds[0],max:ds.at(-1),n:ds.length};}).sort((a,b)=>a.median-b.median);
const win=(a,b)=>{const keys=['lane','league','snack','bar','other','attr','arrivals','left','expenses','pressure'];const o={};for(const k of keys){const v=runs.flatMap(r=>r.mix.filter(m=>m.day>=a&&m.day<=b).map(m=>m[k]||0));o[k]=Math.round(v.reduce((x,y)=>x+y,0)/Math.max(1,v.length));}return o;};
const series=[];for(let a=1;a<=DAYS-9;a+=10){const b=a+9;const v=runs.flatMap(r=>r.mix.filter(m=>m.day>=a&&m.day<=b));const inc=v.reduce((x,m)=>x+m.lane+m.league+m.snack+m.bar+m.other,0)/Math.max(1,v.length);const arr=v.reduce((x,m)=>x+m.arrivals,0)/Math.max(1,v.length);const ln=runs.map(r=>(r.cashLog.find(c=>c.day>=b)||{}).lanes||0);series.push({days:a+'-'+b,end:b,income:Math.round(inc),arrivals:Math.round(arr*10)/10,lanes:Math.round(ln.reduce((x,y)=>x+y,0)/ln.length)});}
console.log(JSON.stringify({series,rows,cash:runs.map(r=>r.cashLog),end:runs.map(r=>r.end),mix:{d1_10:win(1,10),d11_20:win(11,20),d21_30:win(21,30),d41_50:win(41,50),d81_90:win(81,90),d141_150:win(141,150),d191_200:win(191,200)}}));
