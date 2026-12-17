import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRun,stepRun,chooseUpgrade,setPlayerConnected} from './index.js';
import {ring,contains,personalSeal,stitch,dist2} from './geometry.js';
import {move,sample} from './movement.js';

const P=(x,z,tick=0)=>({x,z,tick});
function play(r,n,bits=0) {
  const events=[];
  for (let i=0;i<n && r.status==='running';i++) {
    stepRun(r,Array.isArray(bits)?bits:[bits]);
    events.push(...r.events);
  }
  return events;
}
function ray(r,x,z,charge=false) {
  const e={id:++r.nextEnemy,type:'needle',phase:charge?'charge':'warn',
    x,z,heading:0,owner:0,birth:0,chargeAt:charge?r.tick:r.tick+500,diveAt:r.tick+590};
  r.enemies.push(e);
  return e;
}
function ram(r,player=0) {
  const p=r.players[player];
  return ray(r,p.x,p.z-0.2,true);
}
function time(r,tick) {
  r.tick=tick;r.time=tick/60;
  for (const p of r.players) p.trail=[sample(p,tick)];
}

test('minimum area, perimeter inclusion, nonconvex pocket and overlapping rejection',()=>{
  const square=ring([P(0,0),P(4,0),P(4,4),P(0,4)]);
  assert.ok(square);
  assert.ok(contains(square,P(0,0)));
  assert.ok(contains(square,P(4,2)));
  assert.equal(contains(square,P(4+1/256,2)),false);
  assert.equal(ring([P(0,0),P(4,0),P(4,4),P(0,4-1/256)]),null);
  assert.equal(ring([P(0,0),P(10,10),P(0,10),P(10,0)]),null);
  assert.equal(ring([P(0,0),P(8,0),P(5,0),P(5,8),P(0,8)]),null);
  const bay=ring([P(0,0),P(8,0),P(8,8),P(4,3),P(0,8)]);
  assert.equal(contains(bay,P(4,5)),false);
  assert.ok(contains(bay,P(4,2)));
});

test('swept crossing, station age, 1m assist, exact vertex vs tangent',()=>{
  const arc=[P(-1,0),P(4,0,10),P(4,4,20),P(0,4,60)];
  assert.ok(personalSeal([...arc,P(0,-1,80)],false));
  assert.equal(personalSeal([...arc,P(0,-1,80)].map(v=>({...v,tick:v.tick/2})),false),null);
  assert.ok(personalSeal([...arc,P(0,1,80)]).assisted);
  assert.equal(personalSeal([...arc,P(0,1+1/256,80)]),null);
  const vertex=[...arc,P(0,0,80)];
  assert.equal(personalSeal(vertex),null);
  assert.equal(personalSeal([...vertex,P(0,1,81)]),null);
  assert.ok(personalSeal([...vertex,P(0,-1,81)],false));
});

test('three held turn radii, either direction, with cue and first catch, no double credit',()=>{
  for (const bits of [1,2,5,6,9,10]) {
    const r=createRun(),p=r.players[0];
    let cue=false;
    for (let t=1;t<=240 && !r.score;t++) {
      stepRun(r,[bits]);
      if (p.join) cue=true;
    }
    assert.ok(cue);
    assert.equal(r.score,450);
    assert.equal(r.stats.shattered,3);
    assert.equal(r.stats.choruses,1);
    assert.equal(r.stats.seals,1);
    assert.ok(p.trail.length<=2);
    assert.equal(p.safe,3);
    assert.equal(play(r,20,bits).some(e=>e.type==='seal'),false);
  }
});

test('unassisted 36 + 135 + 30 tick hook crosses once at either handedness',()=>{
  for (const bits of [1,2]) {
    const p=createRun().players[0],cuts=[];
    for (let t=1;t<=201;t++) {
      move(p,t>36 && t<=171?bits:0,t);
      const seal=personalSeal(p.trail,false);
      if (seal) cuts.push(seal);
    }
    assert.equal(cuts.length,1);
    assert.equal(cuts[0].cut.x,0);
    assert.ok(Math.abs(cuts[0].cut.z+14.53)<0.01);
  }
});

test('speed modes cancel, dash is 15 ticks with 144 tick edge cooldown, wake is bounded',()=>{
  const a=createRun(),b=createRun();
  play(a,60,15);play(b,60,0);
  assert.deepEqual(a.players[0].trail,b.players[0].trail);
  const r=createRun(),p=r.players[0];
  assert.equal(play(r,15,16).filter(e=>e.type==='dash').length,1);
  assert.equal(p.speed,22);
  assert.ok(Math.abs((p.z+16)-5.5)<1/256);
  assert.equal(play(r,129,16).filter(e=>e.type==='dash').length,0);
  assert.equal(p.speed,12);
  assert.equal(play(r,1,16).length,0);
  play(r,1,0);
  assert.equal(play(r,1,16)[0].type,'dash');
  play(r,210,0);
  assert.equal(p.trail.length,241);
  assert.equal(p.trail[0].tick,r.tick-240);
  const exact=createRun();
  play(exact,1,16);play(exact,143,0);
  assert.equal(play(exact,1,16)[0].type,'dash');
});

test('current contains outward bursts without teleporting or skipping a seam',()=>{
  for (const angle of [-80,-45,-5,0,5,45,80]) for (const bits of [0,5,6,9,10]) {
    for (const trigger of [1,10,16,24]) {
      const p=createRun().players[0];
      p.z=53;p.heading=angle*Math.PI/180;
      for (let t=1;t<120;t++) {
        const prev=P(p.x,p.z);
        move(p,bits|(t===trigger?16:0),t);
        assert.ok(Math.hypot(p.x,p.z)<65);
        assert.ok(dist2(p,prev)<0.4*0.4);
      }
    }
  }
});

test('Stitch needs two proper crossings with independently long live arcs and pays only once',()=>{
  const r=createRun({playerCount:2}),[a,b]=r.players;
  a.trail=[P(-2,0),P(2,0,10)];
  b.trail=[P(0,-2),P(0,2,10)];
  assert.equal(stitch(r,a,b),null);
  assert.equal(r.anchors.length,1);
  a.trail.push(P(6,0,40),P(6,6,80));
  b.trail.push(P(0,4,40),P(8,4,80));
  const q=stitch(r,a,b);
  assert.ok(q.stitch && contains(q.polygon,P(2,2)));
  assert.equal(q.playerId,1);
  assert.equal(stitch(r,a,b),null);
  assert.equal(r.anchors.length,0);
  assert.equal(a.trail.length,4);
  assert.equal(b.trail.length,4);
});

test('Stitch opening expires on either path and cannot bridge disconnects',()=>{
  const r=createRun({playerCount:2}),[a,b]=r.players;
  a.trail=[P(-2,0),P(2,0,10)];b.trail=[P(0,-2),P(0,2,10)];
  stitch(r,a,b);
  a.trail.shift();
  a.trail.push(P(6,0,40),P(6,6,80));
  b.trail.push(P(0,4,40),P(8,4,80));
  assert.equal(stitch(r,a,b),null);
  assert.equal(r.anchors.length,1);
  setPlayerConnected(r,0,false);
  assert.equal(r.anchors.length,0);
  setPlayerConnected(r,1,false);
  stepRun(r);
  assert.equal(r.tick,0);
  setPlayerConnected(r,1,true);
  assert.equal(b.trail.length,1);
});

test('direct capture outranks contact, Chorus and Fork have bounded, non-recursive splash',()=>{
  for (const fork of [false,true]) {
    const r=createRun(),p=r.players[0];
    if (fork) p.upgrades.push('fork');
    play(r,175,1);
    p.safeUntil=0;
    ray(r,-0.35,p.z-0.4,true);
    for (const x of [1,2,4,6]) ray(r,x,-16);
    const [event]=play(r,1,1);
    assert.equal(event.type,'seal');
    assert.equal(event.count,4);
    assert.equal(event.bonus,fork?3:2);
    assert.equal(r.score,fork?750:700);
    assert.equal(p.hull,3);
    assert.equal(new Set(event.targets.map(t=>t.id)).size,event.targets.length);
  }
});

test('Echo checks the original polygon exactly 54 ticks later; Quickfin only refunds live cooldown',()=>{
  const r=createRun(),p=r.players[0];
  p.upgrades=['echo','quickfin'];p.ready=255;
  play(r,176,1);
  assert.equal(p.ready,207);
  assert.equal(r.echoes.length,1);
  ray(r,-5,-16);
  play(r,53);
  assert.equal(r.score,450);
  assert.equal(play(r,1)[0].type,'echo');
  assert.equal(r.score,500);
  assert.equal(r.echoes.length,0);
});

test('grace, batch damage, 75-tick safety, dash invulnerability and shell absorption',()=>{
  const r=createRun();
  time(r,898);
  const p=r.players[0];
  ram(r);play(r,1);
  assert.equal(p.hull,3);
  ram(r);ram(r);play(r,1);
  assert.equal(p.hull,2);
  assert.equal(p.safe,1.25);
  play(r,73);ram(r);play(r,1);
  assert.equal(p.hull,2);
  ram(r);play(r,1);
  assert.equal(p.hull,1);
  p.safeUntil=0;p.shell=true;
  ram(r);play(r,1,16);
  assert.ok(p.shell);
  play(r,14);
  ram(r);play(r,1);
  assert.equal(p.hull,1);
  assert.equal(p.shell,false);
});

test('Last Light returns one rider after 90 ticks; next wipe ends the run',()=>{
  const r=createRun(),p=r.players[0];
  p.hull=1;p.safeUntil=0;ram(r);play(r,1);
  assert.ok(p.knocked);
  assert.equal(r.reserve,false);
  play(r,89);
  assert.ok(p.knocked);
  play(r,1);
  assert.equal(p.hull,2);
  assert.equal(p.knocked,false);
  assert.equal(p.safe,1.25);
  p.hull=1;p.safeUntil=0;ram(r);play(r,1);
  assert.equal(r.status,'lost');
  assert.equal(r.reason,'hull');
});

test('co-op rescue is a free direct loop; one down does not count as a wipe',()=>{
  const r=createRun({playerCount:2}),[a,b]=r.players;
  r.enemies=[];
  b.x=a.x-5;b.hull=1;b.safeUntil=0;ram(r,1);play(r,1,[1,0]);
  assert.equal(b.knocked,true);
  assert.equal(r.reserve,true);
  const events=play(r,175,[1,0]);
  assert.ok(events.some(e=>e.type==='revive'));
  assert.equal(b.hull,2);
  assert.equal(r.score,0);
});

test('timed drafts default safely; choosing one option is final',()=>{
  const r=createRun(),p=r.players[0];
  time(r,1199);play(r,1);
  assert.equal(p.offer[0].id,'echo');
  assert.equal(chooseUpgrade(r,0,'quickfin'),false);
  assert.ok(chooseUpgrade(r,0,'fork'));
  assert.equal(p.offer,null);
  assert.equal(chooseUpgrade(r,0,'echo'),false);
  time(r,4919);play(r,301);
  assert.deepEqual(p.upgrades,['fork','shell']);
  assert.ok(p.shell);
});

test('same-seed four-player accepted-input tape survives JSON round-trip and restart',()=>{
  const opts={seed:915371,playerCount:4};
  const a=createRun(opts);
  let b=createRun(opts);
  const tape=[];
  for (let t=0;t<920;t++) {
    const bits=[t%360<180?1:2,5,t%181===0?17:1,0];
    stepRun(a,bits);stepRun(b,bits);
    if (t===400) b=JSON.parse(JSON.stringify(b));
    if (a.events.length || b.events.length || t%60===0) {
      assert.equal(JSON.stringify(a),JSON.stringify(b));
      tape.push(...a.events);
    }
  }
  assert.ok(tape.length>=4);
  assert.deepEqual(createRun(opts),createRun(opts));
  assert.equal(createRun(opts).score,0);
});

test('Hook: no catch is a loss, not a free idle clear; switching sides earns a second catch',()=>{
  const idle=createRun({mode:'hook',seed:915371});
  play(idle,4500);
  assert.equal(idle.reason,'empty');
  const r=createRun({mode:'hook',seed:915371});
  play(r,180,1);play(r,180,2);
  assert.ok(r.stats.shattered>=5);
  play(r,4140,1);
  assert.equal(r.status,'won');
});

test('Bellkeeper: win from unmodified control input, one hit per pass, fail early when unwinnable',()=>{
  const r=createRun({seed:1});
  for (let i=0;i<40;i++) play(r,180,i%2?2:1);
  const before=r.score;
  for (const bits of [1,2,1]) {
    play(r,82);
    const hits=play(r,638,bits).filter(e=>e.type==='seal' && e.boss);
    assert.equal(hits.length,1);
  }
  assert.equal(r.status,'won');
  assert.equal(r.reason,'cleared');
  assert.equal(r.boss.hits,3);
  assert.ok(r.score-before>=1500);
  const miss=createRun();time(miss,7199);play(miss,3600,1);
  assert.equal(miss.reason,'bells');
  assert.equal(miss.time,154);
});

test('Vigil spawns a Shepherd and separates its wings in the extended round',()=>{
  const r=createRun({mode:'vigil'});
  time(r,6899);play(r,1);
  assert.equal(r.enemies.filter(e=>e.type==='shepherd').length,1);
  play(r,90);
  assert.equal(r.enemies.filter(e=>e.forked).length,6);
  assert.equal(r.duration,360);
});
