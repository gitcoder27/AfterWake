import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout as sleep} from 'node:timers/promises';
import {createRun,stepRun} from '../src/sim/index.js';
import {createRoomClient,canProbeRooms,probeRooms} from '../src/net/index.js';
import {encodeFrame,decodeFrame,PROTOCOL} from '../src/net/protocol.js';
import {bellFeedback,incomingWarning} from '../src/ui/cues.js';
import {createRoomProbe,guardedScreen,playActive,liveNotice} from '../src/game-lifecycle.js';

test('a boss entrance is not a scored hit', () => {
  const r=createRun();
  // Stage a pass exactly as the simulation does after 120 seconds.
  r.tick=(r.duration-60)*60-1;
  r.time=r.tick/60;
  const before=r.score;
  stepRun(r,[0]);
  const arrival=r.events.find(e=>e.type==='boss');
  assert.ok(arrival);
  assert.equal(arrival.hit,false);
  assert.equal(r.score,before);
  assert.equal(bellFeedback(arrival),'');
  assert.equal(bellFeedback({...arrival,hit:true}),'Bell struck  +500');
});

test('snapshot round trip retains danger ownership including rider 0', () => {
  const run=createRun({playerCount:2,seed:1});
  // The opening ray school has a real rider assignment in the simulation.
  const first=run.enemies.find(e=>e.owner===0);
  const second=run.enemies.find(e=>e.owner===1);
  first.phase='warn';
  const decoded=decodeFrame(JSON.parse(encodeFrame(run,[],1,[0,0])));
  assert.equal(incomingWarning(decoded.enemies,0)?.id,first.id);
  assert.equal(incomingWarning(decoded.enemies,1),undefined);
  second.phase='warn';
  const both=decodeFrame(JSON.parse(encodeFrame(run,[],1,[0,0])));
  assert.equal(incomingWarning(both.enemies,1)?.id,second.id);
});

test('room retry is unavailable for offline standalone delivery', async t => {
  const originalLocation=globalThis.location,originalFetch=globalThis.fetch;
  globalThis.location=new URL('file:///Afterwake.html');
  let probes=0;
  globalThis.fetch=async()=>{probes++;throw Error('Standalone must not probe')};
  t.after(()=>{
    if(originalLocation===undefined)delete globalThis.location;
    else globalThis.location=originalLocation;
    globalThis.fetch=originalFetch;
  });
  assert.equal(canProbeRooms(),false);
  assert.equal(await probeRooms(),false);
  assert.equal(probes,0);
});

test('return stays in reconnecting state until a fresh frame, then reports refusal clearly', async t=>{
  const originalWs=globalThis.WebSocket, originalLocation=globalThis.location;
  const sockets=[], transitions=[], statuses=[];
  let latestState,latestRun;
  globalThis.location=new URL('http://127.0.0.1/');
  globalThis.WebSocket=class {
    constructor(){this.readyState=1;this.bufferedAmount=0;this.sent=[];sockets.push(this)}
    send(data){this.sent.push(JSON.parse(data))}
    close(){this.readyState=3}
    receive(message){this.onmessage({data:JSON.stringify(message)})}
    drop(){this.readyState=3;this.onclose({code:1006})}
  };
  const net=createRoomClient({
    onState:r=>latestState=r,onRun:r=>latestRun=r,
    onConnection:value=>transitions.push(value),onStatus:value=>statuses.push(value)
  });
  t.after(()=>{
    net.leave();globalThis.WebSocket=originalWs;
    if(originalLocation===undefined)delete globalThis.location;
    else globalThis.location=originalLocation;
  });
  const state=phase=>({type:'state',room:{phase,round:1,seatId:0,playerId:0,seats:[{id:0,connected:true}]}});
  const seat=()=>({type:'seat',v:PROTOCOL,resume:'a'.repeat(22)});
  const run=createRun({seed:5,playerCount:2});
  const frame=()=>JSON.parse(encodeFrame(run,[],1,[0,0]));
  net.host();
  const first=sockets[0];
  first.onopen();first.receive(seat());first.receive(state('lobby'));
  assert.deepEqual(transitions,['connecting','connected']);
  first.receive(state('running'));first.receive(frame());
  first.drop();
  assert.equal(transitions.at(-1),'reconnecting');
  assert.match(statuses.at(-1),/Returning to your seat/);
  assert.equal(net.view(performance.now()+1000).tick,latestRun.tick);
  for(let i=0;i<30&&sockets.length<2;i++)await sleep(50);
  assert.equal(sockets.length,2);
  const second=sockets[1];
  second.onopen();second.receive(seat());second.receive(state('running'));
  assert.equal(transitions.at(-1),'reconnecting');
  assert.match(statuses.at(-1),/Returning to your seat/);
  net.input(2);
  assert.equal(second.sent.some(m=>m.type==='input'),false);
  stepRun(run,[0,0]);second.receive(frame());
  assert.equal(latestRun.tick,run.tick);
  assert.equal(transitions.at(-1),'connected');
  assert.equal(statuses.at(-1),'');
  net.input(2);
  assert.ok(second.sent.some(m=>m.type==='input'));
  second.drop();
  for(let i=0;i<30&&sockets.length<3;i++)await sleep(50);
  assert.equal(sockets.length,3);
  sockets[2].receive({type:'refused',message:'Your seat expired. Join the next lobby.'});
  assert.equal(latestState,null);
  assert.equal(transitions.at(-1),'idle');
  assert.match(statuses.at(-1),/seat expired/);
});

test('availability recovers in the same page and never duplicates a live probe', async ()=>{
  let calls=0;
  const changes=[];
  const probe=createRoomProbe({supported:true,probe:async()=>++calls===2,onChange:v=>changes.push(v)});
  assert.equal(probe.value,null);
  await Promise.all([probe.check(),probe.check()]);
  assert.equal(calls,1);
  assert.equal(probe.value,false);
  await probe.check();
  assert.equal(probe.value,true);
  await probe.check();
  assert.equal(calls,2);
  assert.deepEqual(changes,[false,null,true]);
  let resolve;
  const race=createRoomProbe({supported:true,probe:()=>new Promise(ok=>resolve=ok)});
  const pending=race.check();
  race.markAvailable();
  resolve(false);await pending;
  assert.equal(race.value,true);
});

test('graphics interruption pauses solo, does not dismiss overlays or pause the room', ()=>{
  const run=createRun(),view={screen:'play',run,isOnline:false,graphicsAvailable:false,graphicsPause:true,connection:'idle'};
  assert.equal(guardedScreen('play',view),'pause');
  assert.equal(guardedScreen('settings',view),'settings');
  assert.equal(guardedScreen('pause',view),'pause');
  assert.equal(playActive(view),false);
  assert.match(liveNotice(view),/solo run is paused/);
  view.screen='pause';view.graphicsAvailable=true;
  assert.equal(playActive(view),false);
  assert.match(liveNotice(view),/Resume when/);
  assert.equal(guardedScreen('play',view),'play');
  view.screen='play';
  assert.equal(playActive(view),true);
  view.isOnline=true;view.graphicsAvailable=false;view.connection='connected';
  assert.equal(guardedScreen('play',view),'play');
  assert.equal(playActive(view),false);
  assert.match(liveNotice(view),/room is still live/);
  view.graphicsAvailable=true;view.connection='reconnecting';
  assert.equal(playActive(view),false);
  assert.match(liveNotice(view),/Returning to your seat/);
  view.connection='connected';
  assert.equal(playActive(view),true);
  assert.equal(liveNotice(view),'');
});
