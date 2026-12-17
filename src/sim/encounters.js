import {steering,pace,move} from './movement.js';

export const alive = p=>p.connected && !p.knocked;
const TAU=Math.PI*2;
const face = (e,x,z) => Math.atan2(x-e.x,z-e.z);
function glide(e,x,z,speed) {
  e.heading=face(e,x,z);
  const d=Math.min(speed/60,Math.hypot(x-e.x,z-e.z));
  e.x+=Math.sin(e.heading)*d;
  e.z+=Math.cos(e.heading)*d;
}
function foe(run,type,x,z,owner,phase='swim') {
  const e={id:++run.nextEnemy,x,z,heading:Math.PI,type,phase,owner,birth:run.tick,remaining:0};
  run.enemies.push(e);
  return e;
}

export function opening(run) {
  const n=run.players.length,total=Math.round(3*(1+(n-1)*0.6));
  for (const p of run.players) {
    const count=Math.floor(total/n)+(p.id<total%n?1:0);
    for (let i=0;i<count;i++) {
      const e=foe(run,'skate',p.x+(i-1)*2,p.z+6+(i%2)*1.2,p.id);
      e.tutor=true;
      e.slot=i;
    }
  }
}

function teach(run,e) {
  const p=run.players[e.owner];
  const side=steering(p.prevBits);
  if (!e.target && Math.abs(p.held)>=11) {
    const speed=pace(p.prevBits);
    const r=(speed>0?16:speed<0?9:12)/(120-speed*30)*180/Math.PI;
    e.target={x:p.x+side*r*Math.cos(p.heading),z:p.z-side*r*Math.sin(p.heading)};
  }
  const theta=TAU*e.slot/3+run.time*0.38;
  if (e.target) {
    glide(e,e.target.x+1.05*Math.sin(theta),e.target.z+1.05*Math.cos(theta),9);
  } else {
    glide(e,p.x+(e.slot-1)*2,p.z+6+Math.cos(theta),18);
  }
  e.remaining=Math.max(0,12-run.time);
}
const LIMIT=96;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const units=(heading)=>({x:Math.sin(heading),z:Math.cos(heading)});
function offset(p,heading,forward,right=0) {
  const f=units(heading);
  return {x:p.x+forward*f.x+right*f.z,z:p.z+forward*f.z-right*f.x};
}
function bound(p,r) {
  const s=Math.max(1,Math.hypot(p.x,p.z)/r);
  return {x:p.x/s,z:p.z/s};
}
// Locations are decided once, never steered after a school has appeared.
function avenue(p,side,distance) {
  let h=p.heading;
  for (let i=0;i<12;i++) {
    const center=offset(p,h,distance,side*4.7);
    if (center.x*center.x+center.z*center.z<52*52) break;
    const right=p.x*Math.cos(h)-p.z*Math.sin(h);
    h+=(p.lip || (right>0?-1:1))*Math.PI/12;
  }
  return h;
}
function assign(run) {
  const players=run.players.filter(alive);
  return players[run.nextLure++%players.length];
}
function direction(run) {
  // Separate deterministic permutations, independent of camera or order of
  // unrelated effects. Always use the same sign on matched retries.
  return (Math.imul(run.seed^run.seed>>>16,0x9e3779b9)>>>31)?-1:1;
}
function pocket(run,p,n,side,options={}) {
  const distance=options.distance??(16+((run.seed+run.nextEnemy)%5));
  const h=options.heading??avenue(p,side,distance);
  const center=options.center??offset(p,h,distance,4.7*side);
  const leader=options.shepherd && run.enemies.length<LIMIT-1?
    foe(run,'shepherd',center.x,center.z,p.id,'split'):null;
  if (leader) {
    leader.heading=h+Math.PI;leader.trigger=run.tick+90;
    leader.lane=side;leader.remaining=1.5;
  }
  const group=run.nextEnemy+1;
  for (let k=0;k<n && run.enemies.length<LIMIT-1;k++) {
    const count=leader?3:n,slot=leader?k%3:k;
    const stagger=slot-(count-1)/2;
    const wing=leader?(k<3?-1:1):side;
    const pos=bound(offset(center,h,stagger*2.2,wing*(9+(k%2))),62);
    const e=foe(run,'skate',pos.x,pos.z,p.id);
    e.school=group;e.lane=wing;e.axis=h;e.heading=h-Math.PI*wing/2;
    e.shepherd=leader?.id??null;
    e.startX=e.x;e.startZ=e.z;
    const goal=offset(center,h,stagger*1.35,(slot%2)*1.15*wing);
    e.cx=goal.x;e.cz=goal.z;
    e.cohere=84+(options.delay??0);
    e.warnAt=e.cohere+133;
    e.remaining=e.warnAt/60;
  }
}
function batch(run,n,side,pattern='single') {
  const riders=run.players.filter(alive);
  if (!riders.length) return;
  const p=assign(run),h=avenue(p,side,17);
  if (pattern==='cross') {
    for (const sign of [side,-side]) {
      pocket(run,p,3,sign,{center:offset(p,h,17,sign*3.5),heading:h});
    }
  } else if (pattern==='sisters') {
    const center=offset(p,h,17,side*5);
    pocket(run,p,3,side,{center,heading:h});
    pocket(run,p,2,side,{center,heading:h,delay:90});
  } else {
    pocket(run,p,n,side,{shepherd:pattern==='split'});
  }
  let extras=Math.round(n*0.6*(riders.length-1));
  while (extras>0) {
    const count=extras===4?2:Math.min(3,extras);
    side*=-1;
    pocket(run,assign(run),count,side);
    extras-=count;
  }
}

// Predict a cut across the current line once. A player can always change
// course after the telegraph; an attack never homes during a warning.
function lead(p,seconds) {
  const v=p.speed,rate=steering(p.prevBits)*(120-30*pace(p.prevBits))*Math.PI/180;
  if (!rate) return offset(p,p.heading,v*seconds);
  const center=offset(p,p.heading,0,v/rate);
  return offset(center,p.heading+rate*seconds,0,-v/rate);
}
function needle(run,side,bell=false) {
  if (run.enemies.length>=LIMIT-1 || run.enemies.some(e=>e.type==='needle')) return;
  const p=assign(run);
  if (!p) return;
  let center=lead(p,1.875);
  if (Math.hypot(center.x,center.z)>52) {
    // A stationary input can otherwise surf the current forever without
    // meeting a lane. Forecast the same lip bend, then lock the lane.
    const ghost={...p,trail:p.trail.slice()};
    for (let n=1;n<=112;n++) move(ghost,p.prevBits,run.tick+n);
    center={x:ghost.x,z:ghost.z};
  }
  if (bell && run.boss) {
    center=offset(run.boss,run.boss.heading,2,side*9);
    if (Math.hypot(center.x,center.z)>53) return;
  }
  const h=bell?run.boss.heading:
    Math.hypot(center.x,center.z)>45?Math.atan2(center.x,center.z)+side*Math.PI/2:
    p.heading+side*Math.PI/2;
  const start=offset(center,h,-15),end=offset(center,h,15);
  if (Math.max(Math.hypot(start.x,start.z),Math.hypot(end.x,end.z))>62) return;
  const e=foe(run,'needle',start.x,start.z,p.id,'warn');
  e.heading=h;e.chargeAt=run.tick+75;e.diveAt=e.chargeAt+75;e.remaining=1.25;
}

// These small schools cut across the exit, between the larger authored
// encounters. Their route is fixed at birth, rewarding a change of direction
// without homing into the same pocket as a player holding one key.
const returns=[4,11,17,29,36,44,52,58,63,69,78,91,100,109];
function returningSchool(run,side) {
  const players=run.players.filter(alive);
  if (!players.length) return;
  const p=assign(run),h=avenue(p,side,5);
  const center=offset(p,h,4.6,side*5.5);
  pocket(run,p,2,side,{center,heading:h});
  for (let i=1;i<players.length;i++) {
    const other=assign(run);
    pocket(run,other,i%2?1:2,-side,{distance:5.7});
  }
}

function schedule(run) {
  const t=run.time,s=direction(run);
  const index=returns.indexOf(t);
  if (index!==-1 && (t!==4 || run.firstCatch!==null)) {
    returningSchool(run,t===4?-Math.sign(run.players[0].turn||-s):index%2?s:-s);
  }
  if (t===7 || t===14) batch(run,t===7?3:4,t===7?s:-s);
  if (t===25 || t===33) batch(run,5,t===25?s:-s,'sisters');
  if (t===40 || t===49) batch(run,6,t===40?-s:s,'cross');
  if (t===55) batch(run,3,s);
  if (t===61 || t===75) needle(run,t===61?s:-s);
  if (t===65 || t===73) batch(run,4,t===65?s:-s);
  if (t===87 || t===96 || t===105) {
    const sign=t===96?-s:s;
    if (sign<0) batch(run,5,sign,'sisters');
    else batch(run,6,sign,'cross');
  }
  if (t===90 || t===99 || t===108) needle(run,s);
  if (run.mode!=='vigil' || t<115 || t>=295) return;
  if (t<175) {
    const slot=(t-115)%20;
    if (slot===0) batch(run,6,t===135?-s:s,'split');
    if (slot===9) batch(run,3,-s);
    if (slot===5 || slot===14) returningSchool(run,slot===5?s:-s);
  } else {
    const slot=(t-175)%15,beat=Math.floor((t-175)/15);
    if (slot===0) {
      if (t>=235 && !(beat%2)) batch(run,6,s,'split');
      else if (beat%2) batch(run,6,-s,'cross');
      else batch(run,5,s,'sisters');
    }
    if (slot===5 && t<235) batch(run,2,beat%2?s:-s);
    if (slot===10) returningSchool(run,beat%2?s:-s);
    if (slot===5 && t>=235) needle(run,-s);
  }
}

function swim(run,e) {
  const age=run.tick-e.birth;
  if (e.type==='shepherd') {
    e.remaining=Math.max(0,(e.trigger-run.tick)/60);
    if (run.tick===e.trigger) {
      e.phase='swim';
      for (const ray of run.enemies) if (ray.shepherd===e.id) ray.forked=true;
    }
    if (age>90) {
      e.x+=Math.sin(e.heading)/40;e.z+=Math.cos(e.heading)/40;
    }
    return age<330;
  }
  if (e.phase==='swim') {
    if (age>=e.warnAt) {
      const p=run.players[e.owner];
      if (!alive(p) || Math.hypot(e.x-p.x,e.z-p.z)>27 || Math.hypot(e.x,e.z)>53) return false;
      const aim=lead(p,1.65);
      e.heading=face(e,aim.x,aim.z);
      e.phase='warn';e.chargeAt=run.tick+60;e.diveAt=e.chargeAt+60;
    } else {
      const u=clamp((age-e.cohere+84)/84,0,1);
      const packed=clamp((age-e.cohere)/120,0,1);
      const span=e.forked?3.5*packed:0;
      const drift=-(packed*2.2)+span;
      const to=offset({x:e.cx,z:e.cz},e.axis,0.8*Math.sin(age/29),e.lane*drift);
      const x=e.startX+(to.x-e.startX)*u,z=e.startZ+(to.z-e.startZ)*u;
      if (x!==e.x || z!==e.z) e.heading=face(e,x,z);
      e.x=x;e.z=z;
      e.remaining=(e.warnAt-age)/60;
      return true;
    }
  }
  if (run.tick>=e.diveAt) return false;
  if (run.tick<e.chargeAt) {
    e.remaining=(e.chargeAt-run.tick)/60;
  } else {
    e.phase='charge';
    e.remaining=(e.diveAt-run.tick)/60;
    const step=(e.type==='needle'?24:11)/60;
    e.x+=Math.sin(e.heading)*step;e.z+=Math.cos(e.heading)*step;
  }
  return true;
}
export function advanceFoes(run,emit) {
  const t=run.time;
  if (t===20 || t===82 || (run.mode!=='hook' && t===run.duration-65)) run.enemies=[];
  if (run.returning!==null) return;
  if (run.tick%60===0) schedule(run);
  const survivors=[];
  for (const e of run.enemies) {
    e.prevX=e.x;e.prevZ=e.z;
    if (e.tutor) {
      if (t>=12 || (t>=7 && !e.target)) continue;
      teach(run,e);
    } else {
      if (!swim(run,e)) continue;
      if (e.phase==='warn' && (e.type==='needle'?e.birth===run.tick:e.id===e.school && e.chargeAt===run.tick+60)) {
        emit(run,'warning',run.players[e.owner],{x:e.x,z:e.z,source:e.type});
      }
    }
    survivors.push(e);
  }
  run.enemies=survivors;
}

export function advanceBoss(run,emit) {
  const age=run.tick-(run.duration-60)*60;
  if (run.mode==='hook' || age<0 || age>=3600) return;
  const slot=age%720,pass=Math.floor(age/720)+1;
  if (slot===0) {
    const hits=run.boss?.hits??0,side=(pass%2?1:-1)*direction(run);
    const live=run.players.filter(alive);
    const p=live[(pass-1)%live.length]??run.players.find(p=>p.connected);
    const h=avenue(p,side,16);
    const center=bound(offset(p,h,16,side*4.6),51);
    let heading=h+(hits===0?0.3:hits===1?0.7:1.1)*side;
    if (center.x*Math.sin(heading)+center.z*Math.cos(heading)>0) heading+=Math.PI;
    run.boss={x:center.x,z:center.z,heading,pass,hits,active:false,hit:false,remaining:2,
      phase:'approach',side};
    emit(run,'boss',p,{...center,pass,hits,hit:false});
    if (hits===1) batch(run,3,-side);
  }
  const b=run.boss;
  if (slot===240 && b.hits===2 && !b.hit) needle(run,-b.side,true);
  b.active=!b.hit && slot>=120 && slot<600;
  b.phase=slot<120?'approach':b.active?'active':'rest';
  b.remaining=((slot<120?120:b.active?600:720)-slot)/60;
  if (b.active) {
    const speed=[0.6,1.1,1.5][b.hits];
    if (b.hits===2) b.heading+=b.side*0.002;
    const pt=bound(offset(b,b.heading,speed/60),53);
    b.x=pt.x;b.z=pt.z;
  }
  if (b.hit && !b.encore && slot<480) {
    b.encore=true;batch(run,3,-b.side);
  }
  if (slot>=600 && b.hits+5-pass<3) b.exhausted=true;
}
