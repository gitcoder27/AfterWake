import {move,forecast,sample,steering} from './movement.js';
import {dist2,contains,perimeterDistance2,personalSeal,stitch,distanceToEdge} from './geometry.js';
import {alive,opening,advanceFoes,advanceBoss} from './encounters.js';

const cards=[
  [{id:'echo',label:'Echo',description:'Your loop strikes twice.',default:true},
   {id:'fork',label:'Fork',description:'Catch 3. Reach farther.',default:false}],
  [{id:'quickfin',label:'Quickfin',description:'Catch 3. Dash sooner.',default:false},
   {id:'shell',label:'Shell',description:'Block one hit.',default:true}]
];

function rider(id,n) {
  const p={id,x:(id-(n-1)/2)*6,z:-16,heading:0,rx:0,rz:0,turn:0,held:0,speed:12,lip:0,
    connected:true,knocked:false,hull:3,maxHull:3,shell:false,ready:0,dashEnd:0,dashing:0,
    dashCooldown:0,safe:15,safeUntil:900,respawn:0,reviveAt:0,prevBits:0,
    offer:null,offerUntil:0,choice:null,upgrades:[],join:null};
  p.trail=[sample(p,0)];
  return p;
}
export function createRun({seed=1,playerCount=1,mode='slice'}={}) {
  if (!['slice','hook','vigil'].includes(mode)) mode='slice';
  const duration={slice:180,hook:75,vigil:360}[mode];
  const n=Math.min(4,Math.max(1,playerCount|0));
  const run={tick:0,time:0,duration,mode,seed:seed>>>0,score:0,status:'running',reason:null,
    players:Array.from({length:n},(_,id)=>rider(id,n)),enemies:[],events:[],boss:null,
    stats:{best:0,bestPolygon:[],shattered:0,seals:0,choruses:0,stitches:0},
    reserve:mode!=='hook',anchors:[],cutoffs:[],echoes:[],nextEnemy:0,eventSeq:0,
    firstCatch:null,returning:null,nextLure:0};
  opening(run);
  return run;
}
function emit(run,type,p,data={}) {
  run.events.push({id:++run.eventSeq,type,tick:run.tick,playerId:p?.id??0,x:p?.x??0,z:p?.z??0,...data});
}
function finish(run,reason) {
  if (run.status!=='running') return;
  run.reason=reason;
  run.status=(reason==='cleared'||reason==='survived')?'won':'lost';
  emit(run,'end',null,{reason,score:run.score});
}
function invalidate(run,p) {
  run.anchors=run.anchors.filter(q=>q.a!==p.id && q.b!==p.id);
  run.cutoffs=run.cutoffs.filter(q=>q.a!==p.id && q.b!==p.id);
  p.join=null;
}
export function setPlayerConnected(run,playerId,connected) {
  const p=run.players[playerId];
  if (!p || run.status!=='running') return false;
  if (p.connected===!!connected) return true;
  p.connected=!!connected;
  p.prevBits=0;p.held=0;
  invalidate(run,p);
  p.trail=[sample(p,run.tick)];
  return true;
}
export function chooseUpgrade(run,playerId,id) {
  const p=run.players[playerId];
  if (run.status!=='running' || !p?.offer?.some(c=>c.id===id)) return false;
  p.upgrades.push(id);
  p.choice=id;p.offer=null;
  if (id==='shell') p.shell=true;
  emit(run,'upgrade',p,{upgrade:id});
  return true;
}
function drafts(run) {
  const offer=run.tick===1200?0:run.tick===4920?1:-1;
  for (const p of run.players) {
    if (offer>=0) {
      p.offer=cards[offer].map(c=>({...c}));
      p.choice=null;p.offerUntil=run.time+5;
    }
    if (p.offer && run.time>=p.offerUntil) {
      chooseUpgrade(run,p.id,p.offer.find(c=>c.default).id);
    }
  }
}

function revive(run,p) {
  p.knocked=false;p.hull=2;p.respawn=0;p.reviveAt=0;
  p.safeUntil=run.tick+75;p.safe=1.25;p.prevBits=0;p.dashing=0;p.dashEnd=0;
  p.trail=[sample(p,run.tick)];
  invalidate(run,p);
  emit(run,'revive',p);
}
function recover(run) {
  const team=run.players.filter(p=>p.connected);
  if (run.returning!==null && !run.players[run.returning].connected) {
    run.returning=team.find(p=>p.knocked)?.id??null;
  }
  if (run.returning!==null && run.players[run.returning].reviveAt<=run.tick) {
    revive(run,run.players[run.returning]);
    run.returning=null;
  }
  for (const p of team) {
    if (p.knocked) {
      if (run.returning!==null && p.id!==run.returning) p.reviveAt++;
      p.respawn=Math.max(0,(p.reviveAt-run.tick)/60);
      if (!p.respawn && team.some(alive)) revive(run,p);
    }
  }
}
function checkWipe(run) {
  if (run.returning!==null || run.players.some(alive)) return;
  if (!run.reserve) return finish(run,'hull');
  const down=run.players.filter(p=>p.connected).sort((a,b)=>b.reviveAt-a.reviveAt || a.id-b.id)[0];
  if (!down) return;
  run.reserve=false;run.returning=down.id;down.reviveAt=run.tick+90;down.respawn=1.5;
  run.enemies=[];
  emit(run,'lastLight',down);
}

function findSeals(run,players,inputs) {
  const seals=[],paired=[];
  for (const p of players) {
    const bits=(inputs[p.id]||0)&31,prev=p.prevBits;
    p.prevX=p.x;p.prevZ=p.z;
    const side=steering(bits);
    p.held=side===0?0:Math.sign(p.held)===side?p.held+side:side;
    if (move(p,bits,run.tick)) emit(run,'dash',p);
    const q=personalSeal(p.trail);
    if (q) {
      seals.push({...q,playerId:p.id,stitch:false});
      invalidate(run,p);
      p.trail=[{...q.cut,turn:p.turn}];
      if (q.cut.tick<run.tick && dist2(p,q.cut)>0) p.trail.push(sample(p,run.tick));
    } else {
      if ((run.tick+p.id)%4===0 || prev!==bits || p.join?.tick<=run.tick) {
        p.join=forecast(p,bits,run.tick);
      }
      paired.push(p);
    }
  }
  for (let i=0;i<paired.length;i++) for (let j=i+1;j<paired.length;j++) {
    const q=stitch(run,paired[i],paired[j]);
    if (q) seals.push(q);
  }
  return seals;
}

const target=(e,bonus)=>({id:e.id,x:e.x,z:e.z,bonus});
function catches(run,seals) {
  const claimed=new Set(),stats=run.stats;
  for (const q of seals) {
    q.targets=[];
    for (const e of run.enemies) if (!claimed.has(e.id) && contains(q.polygon,e)) {
      claimed.add(e.id);q.targets.push(target(e,false));
    }
    q.count=q.targets.length;
    q.boss=false;
    if (run.boss?.active && contains(q.polygon,run.boss)) {
      run.boss.hit=true;run.boss.active=false;run.boss.hits++;
      q.boss=true;
    }
    for (const p of run.players) if (p.connected && p.knocked && contains(q.polygon,p)) revive(run,p);
  }
  for (const q of seals) {
    const p=run.players[q.playerId],chorus=q.count>=3;
    if (q.count && run.firstCatch===null) {
      run.firstCatch=run.time;
      for (const r of run.players) if (r.safeUntil===900) r.safeUntil=Math.min(900,run.tick+180);
    }
    stats.seals++;
    if (q.stitch) stats.stitches++;
    if (q.count>stats.best) {stats.best=q.count;stats.bestPolygon=q.polygon;}
    if (chorus) {
      stats.choruses++;
      const fork=p.upgrades.includes('fork');
      const nearby=run.enemies.filter(e=>!claimed.has(e.id))
        .map(e=>({e,d:perimeterDistance2(q.polygon,e)}))
        .filter(t=>t.d<=(fork?25:9))
        .sort((a,b)=>a.d-b.d || a.e.id-b.e.id).slice(0,fork?3:2);
      for (const {e} of nearby) {
        claimed.add(e.id);q.targets.push(target(e,true));
      }
      if (p.upgrades.includes('quickfin') && p.ready>run.tick) {
        p.ready=Math.max(run.tick,p.ready-48);
        p.dashCooldown=(p.ready-run.tick)/60;
      }
    }
    if (q.count && p.upgrades.includes('echo') && !run.echoes.some(e=>e.id===p.id)) {
      run.echoes.push({id:p.id,polygon:q.polygon,tick:run.tick+54});
    }
    const bonus=q.targets.length-q.count,score=q.count*(chorus?150:100)+bonus*50+(q.boss?500:0);
    run.score+=score;
    emit(run,'seal',p,{x:q.cut.x,z:q.cut.z,polygon:q.polygon,count:q.count,bonus,score,
      targets:q.targets,chorus,boss:q.boss,stitch:q.stitch,partnerId:q.partnerId??null,assisted:!!q.assisted});
    if (q.boss) emit(run,'boss',p,{x:run.boss.x,z:run.boss.z,hit:true,hits:run.boss.hits});
  }
  for (const pulse of run.echoes) if (pulse.tick===run.tick) {
    const targets=[];
    for (const e of run.enemies) if (!claimed.has(e.id) && contains(pulse.polygon,e)) {
      claimed.add(e.id);targets.push(target(e,true));
    }
    const score=targets.length*50;
    run.score+=score;
    emit(run,'echo',run.players[pulse.id],{...pulse.polygon[0],polygon:pulse.polygon,targets,score,count:targets.length});
  }
  if (run.echoes.length) run.echoes=run.echoes.filter(e=>e.tick>run.tick);
  if (claimed.size) {
    stats.shattered+=claimed.size;
    run.enemies=run.enemies.filter(e=>!claimed.has(e.id));
  }
}

function damage(run,players) {
  for (const p of players) {
    p.safe=Math.max(0,(p.safeUntil-run.tick)/60);
    if (p.safe>0 || p.dashing>0) continue;
    for (const e of run.enemies) {
      if (e.phase!=='charge') continue;
      const d=distanceToEdge({x:0,z:0},
        {x:p.prevX-e.prevX,z:p.prevZ-e.prevZ},{x:p.x-e.x,z:p.z-e.z});
      if (d>0.8*0.8) continue;
      const blocked=p.shell;
      if (blocked) p.shell=false;
      else p.hull--;
      p.safeUntil=run.tick+75;p.safe=1.25;
      if (p.hull<=0) {
        p.knocked=true;p.reviveAt=run.tick+360;p.respawn=6;
        invalidate(run,p);
        p.trail=[sample(p,run.tick)];
      }
      emit(run,'hit',p,{blocked,source:e.type,enemyId:e.id,knocked:p.knocked,hull:p.hull});
      break;
    }
  }
  checkWipe(run);
}

export function stepRun(run,inputs=[]) {
  run.events=[];
  if (run.status!=='running' || !run.players.some(p=>p.connected)) return run;
  run.tick++;run.time=run.tick/60;
  drafts(run);
  recover(run);
  const players=run.players.filter(alive);
  const seals=findSeals(run,players,inputs);
  advanceFoes(run,emit);
  advanceBoss(run,emit);
  catches(run,seals);
  if (run.boss?.hits>=3) finish(run,'cleared');
  if (run.boss?.exhausted) finish(run,'bells');
  if (run.status==='running') damage(run,players);
  if (run.time>=run.duration) {
    finish(run,run.mode==='hook'?(run.firstCatch===null?'empty':'survived'):'bells');
  }
  return run;
}
