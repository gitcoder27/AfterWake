import {createRun, stepRun, chooseUpgrade} from './sim/index.js';
import {createRenderer} from './render/index.js';
import {createUI} from './ui/index.js';
import {createCatchLesson,keepCrewDebrief} from './ui/onboarding.js';
import {createAudio} from './audio/index.js';
import {createRoomClient,canProbeRooms,probeRooms,takeInvite} from './net/index.js';
import {guardedScreen,playActive,createRoomProbe} from './game-lifecycle.js';
import {createControls,isControl} from './input/controls.js';

const canvas=document.getElementById('game-canvas');
const uiRoot=document.getElementById('game-ui');
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
const PREF='afterwake:v1:settings',BEST='afterwake:v1:best';
const LESSON='afterwake:v1:firstCatch';
const catchLesson=createCatchLesson({learned:read(LESSON,false)===true,onLearn:()=>write(LESSON,true)});
const defaults={sound:true,music:true,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,highContrast:false,quality:'auto'};
const stored=read(PREF,{});
const settings={...defaults,...Object.fromEntries(Object.entries(stored??{}).filter(([k,v])=>k in defaults&&(k==='quality'?['auto','low','high'].includes(v):typeof v==='boolean')))};
const storedBest=read(BEST,{});
const bests=storedBest&&typeof storedBest==='object'&&!Array.isArray(storedBest)?storedBest:{};
const controls=createControls();
const STEP=1/60;
const allowableModes=new Set(['hook','slice','vigil']);
let inviteToken=null;
try{inviteToken=takeInvite()||null}catch{}
const roomProbeable=canProbeRooms();
let screen=inviteToken?'rooms':'menu',run=null,playerId=0,chosenMode='slice',room=null,networkAvailable=roomProbeable?null:false;
let networkMessage='',lastEvent=null,screenBeforeSettings='menu',lastTick=performance.now(),drawCount=0;
let accumulator=0,lastUIAt=-1,lastUiSignature='',lastRoomInput=-1,lastRoomSend=0,lastRoomPhase='',suppressStepUntil=0,hasRecordedRun=false;
let isOnline=false,focusReturn=0;
let notificationUntil=0,dismissedRound=null;
let pendingEvents=[];
let seenEvents=new Set();
const seenOrder=[];
function resetEvents(){pendingEvents.length=0;lastEvent=null;seenEvents.clear();seenOrder.length=0;}
let lastDebug=0;
const debug=new URLSearchParams(location.search).get('debug')==='1';
const telemetry={frames:0,totalMs:0,maxMs:0,frameIntervals:[],lastFrame:performance.now()};
let graphicsAvailable=true, graphicsPause=false, connection='idle';
const roomProbe=createRoomProbe({supported:roomProbeable,probe:probeRooms,onChange(value){
  networkAvailable=value;if(value===null)notifyRoom('');lastUIAt=-1;
}});
const graphics=createRenderer(canvas,{onAvailability:graphicsChanged});
const audio=createAudio();
let rendererName=graphics.backend||'WebGL';
audio.configure(settings);
const ui=createUI(uiRoot);

const idSeed=()=>{try{return crypto.getRandomValues(new Uint32Array(1))[0]||1}catch{return (Math.random()*0xffffffff)>>>0||1}};
const demoTrail=Array.from({length:34},(_,i)=>({x:Math.sin(i*.14)*5.4+(33-i)*.12,z:(i-33)*.55,tick:i*6}));
const demoEnemies=Array.from({length:10},(_,i)=>{const th=i*2.39996;return {id:100+i,type:i%5===0?'needle':'skate',x:Math.cos(th)*(3+i*.66),z:5+i*1.43+Math.sin(th)*1.6,heading:th,phase:'swim'}});
const demo={mode:'hook',seed:2201,time:0,tick:0,status:'running',score:0,duration:75,players:[{id:0,x:demoTrail.at(-1).x,z:0,heading:.26,hull:3,maxHull:3,trail:demoTrail,knocked:false,connected:true,dashCooldown:0,offer:null}],enemies:demoEnemies};

function resetKeys(){
  controls.clear();ui.clearContacts();
  if(isOnline&&lastRoomInput!==0){net.input(0);lastRoomInput=0}
}
function go(where){
  const next=guardedScreen(where,{isOnline,run,graphicsAvailable});
  if(where==='play'&&!isOnline&&run?.status==='running')graphicsPause=next==='pause';
  where=next;
  if(screen!==where){resetKeys();screen=where;lastUIAt=-1;lastUiSignature=''}
}
function syncRoomFocus(){net.focus?.(graphicsAvailable&&!document.hidden)}
function graphicsChanged(available){
  graphicsAvailable=available;accumulator=0;resetKeys();
  const next=guardedScreen(screen,{isOnline,run,graphicsAvailable});
  if(next!==screen){graphicsPause=true;go(next)}
  syncRoomFocus();
  lastUIAt=-1;
}
function settingsChanged(){
  audio.configure(settings);write(PREF,settings);
  document.documentElement.classList.toggle('high-contrast',Boolean(settings.highContrast));
  document.documentElement.classList.toggle('reduce-motion',Boolean(settings.reducedMotion));
  lastUIAt=-1;
}
settingsChanged();
function bestKey(){return (isOnline?'crew:':'solo:')+(run?.mode??chosenMode)}
function scoreBest(){return Number(bests?.[bestKey()]??0)||0}
function recordBest(){
  if(hasRecordedRun||!run||run.status==='running')return;
  hasRecordedRun=true;
  if(Number.isFinite(run.score)&&run.score>scoreBest()){bests[bestKey()]=Math.floor(run.score);write(BEST,bests)}
}
function queueEvents(events){
  if(!Array.isArray(events)||!events.length)return;
  for(const e of events){
    if(!e||typeof e.type!=='string')continue;
    if(e.id!==undefined){
      if(seenEvents.has(e.id))continue;
      seenEvents.add(e.id);seenOrder.push(e.id);
      if(seenOrder.length>192)seenEvents.delete(seenOrder.shift());
    }
    catchLesson.observe(e,playerId);
    pendingEvents.push(e);
    if(e.type!=='dash'){
      lastEvent=e;notificationUntil=performance.now()+((e.type==='seal'||e.type==='boss')?1600:1100);
    }
    const local=e.playerId===undefined||e.playerId===playerId||Boolean(e.stitch);
    audio.event({...e,local,won:e.won??run?.status==='won'});
  }
  if(pendingEvents.length>96)pendingEvents.splice(0,pendingEvents.length-96);
}
const net=createRoomClient({
  onState(value){
    room=value??null;const next=value?.phase??'';
    if(value){
      roomProbe.markAvailable();
      playerId=value.playerId??playerId;
      if(next==='running'&&lastRoomPhase!=='running'){
        dismissedRound=null;hasRecordedRun=false;isOnline=true;run=null;resetEvents();go('play');
      }else if(next==='lobby'&&lastRoomPhase!=='lobby'&&!keepCrewDebrief({screen,run,isOnline})){isOnline=false;run=null;go('rooms')}
    }else if(isOnline&&!keepCrewDebrief({screen,run,isOnline})){
      isOnline=false;run=null;go('rooms');
    }
    lastRoomPhase=next;lastUIAt=-1;
  },
  onRun(snapshot,id){
    if(!snapshot||!Array.isArray(snapshot.players)||
      (snapshot.status!=='running'&&room&&dismissedRound===room.round))return;
    isOnline=true;playerId=Number.isInteger(id)?id:(room?.playerId??0);
    const blocked=Boolean(player()?.offer?.length||player()?.knocked);
    run=snapshot;
    if(!blocked&&(player()?.offer?.length||player()?.knocked))resetKeys();
    queueEvents(snapshot.events);
    if(snapshot.status!=='running'){recordBest();go('results')}
    else if(screen==='rooms')go('play');
  },
  onStatus(message){networkMessage=String(message??'');lastUIAt=-1},
  onConnection(value){
    connection=value;resetKeys();lastUIAt=-1;
  }
});
syncRoomFocus();

function newSolo(mode=chosenMode,reuse=false){
  if(!allowableModes.has(mode))mode='slice';
  net.leave();
  chosenMode=mode;room=null;isOnline=false;playerId=0;graphicsPause=false;
  const seed=reuse&&Number.isFinite(run?.seed)?run.seed:idSeed();
  catchLesson.startSolo();
  run=createRun({seed,mode,playerCount:1});
  resetKeys();
  accumulator=0;resetEvents();hasRecordedRun=false;
  suppressStepUntil=performance.now()+80;
  void audio.unlock();
  go('play');lastUIAt=-1;
}
function player(){
  return run?.players?.find(p=>p.id===playerId)??null;
}
function mask(){return controls.mask()}
function notifyRoom(message){networkMessage=message;lastUIAt=-1}
function prepareRooms(){
  // Re-entering an unavailable room or choosing Try again may recover.
  if(!room)return roomProbe.check();
}
function returnFromOverlay(){
  go(screenBeforeSettings==='play'&&run?.status==='running'?'play':screenBeforeSettings==='pause'&&run?.status==='running'?'pause':screenBeforeSettings==='rooms'?'rooms':'menu');
}
function choose(id){
  const rider=player();if(!rider?.offer?.length||!rider.offer.some(option=>option.id===id))return;
  if(isOnline)net.upgrade(id);
  else{chooseUpgrade(run,playerId,id);queueEvents(run.events);run.events=[]}
  suppressStepUntil=performance.now()+40;
  resetKeys();lastUIAt=-1;
}
async function copyInvite(value){
  if(typeof value!=='string'||!value)return;
  try{await navigator.clipboard.writeText(value);notifyRoom('Private invite copied.')}
  catch{notifyRoom('Copy the private invite from the field above.')}
}
async function fullscreen(){
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{ /* browsing context may not allow full screen */ }
  lastUIAt=-1;
}
function toggle(key){settings[key]=!settings[key];settingsChanged()}
function pause(){
  if(screen==='play')go('pause');
  else if(screen==='pause')go('play');
}
window.addEventListener('aw:action',({detail})=>{
  if(!detail)return;
  const {type,value}=detail;
  switch(type){
    case 'start': newSolo(value);break;
    case 'retry':
      if(isOnline){
        if(room){
          if(!net.ready(true)){notifyRoom('Still connecting. Try Ready again when you return to your seat.');break}
          dismissedRound=room.round;
        }
        run=null;isOnline=false;go('rooms');void prepareRooms();
      }else newSolo(run?.mode??chosenMode,true);
      break;
    case 'menu':
      net.leave();room=null;run=null;isOnline=false;resetEvents();go('menu');break;
    case 'pause': pause();break;
    case 'resume': if(run?.status==='running')go('play');break;
    case 'settings': if(screen!=='settings')screenBeforeSettings=screen;go('settings');break;
    case 'help': if(screen!=='help')screenBeforeSettings=screen;go('help');break;
    case 'back':
      if(screen==='help'||screen==='settings')returnFromOverlay();
      else if(screen==='pause')go('play');
      else if(screen==='rooms')window.dispatchEvent(new CustomEvent('aw:action',{detail:{type:'menu'}}));
      else go('menu');
      break;
    case 'change-setting':
      if(value?.key in defaults){
        const {key}=value;
        if(key==='quality'?['auto','low','high'].includes(value.value):typeof value.value==='boolean'){
          settings[key]=value.value;settingsChanged();if(key==='sound'&&settings.sound)void audio.unlock();
        }
      }break;
    case 'rooms': go('rooms');void prepareRooms();break;
    case 'probe-rooms': void prepareRooms();break;
    case 'host':
      if(location.protocol==='file:'){notifyRoom('Private rooms are unavailable from a downloaded file. Start the Afterwake server.');break}
      go('rooms');void audio.unlock();Promise.resolve(net.host()).catch(()=>notifyRoom('The private room server is unavailable.'));break;
    case 'join':
      if(location.protocol==='file:'){notifyRoom('Private rooms need the Afterwake server.');break}
      if(value||inviteToken){go('rooms');void audio.unlock();Promise.resolve(net.join(value||inviteToken)).catch(()=>notifyRoom('Could not join this private room.'))}
      break;
    case 'ready': net.ready(Boolean(value));break;
    case 'start-room': void audio.unlock();net.start(allowableModes.has(value)?value:'slice');break;
    case 'share': void copyInvite(value??room?.invite);break;
    case 'rotate': net.rotate?.();break;
    case 'lock': net.lock?.(Boolean(value));break;
    case 'kick': if(Number.isInteger(value))net.kick?.(value);break;
    case 'leave-room': net.leave();room=null;run=null;isOnline=false;go('rooms');break;
    case 'upgrade': choose(value);break;
    case 'fullscreen': void fullscreen();break;
    case 'input-reset': controls.clearSource('touch');break;
    case 'input':
      if(!isControl(value?.code))break;
      if(!value.down)controls.set('touch',value.code,false,value.cancel);
      else if(playActive({screen,run,isOnline,connection,graphicsAvailable})&&!player()?.offer?.length&&!player()?.knocked)
        controls.set('touch',value.code,true);
      break;
  }
});
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented)return;
  const editing=e.target instanceof HTMLElement&&(e.target.isContentEditable||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName));
  if(editing)return;
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Escape'&&!e.repeat){
    if(screen==='play'||screen==='pause'){e.preventDefault();pause()}
    else if(screen==='settings'||screen==='help'){e.preventDefault();returnFromOverlay()}
    return;
  }
  if(screen==='play'){
    if(e.code==='KeyP'&&!e.repeat){e.preventDefault();pause();return}
    if(e.code==='KeyR'&&!e.repeat&&!isOnline){e.preventDefault();newSolo(run?.mode??chosenMode,true);return}
    if(player()?.offer?.length){
      const pick=/^(?:Digit|Numpad)([123])$/.exec(e.code);
      if(pick&&!e.repeat){e.preventDefault();const option=player().offer[Number(pick[1])-1];if(option)choose(option.id);return}
      if(!isControl(e.code))return;
      e.preventDefault();return;
    }
    if(isControl(e.code)){
      e.preventDefault();
      if(playActive({screen,run,isOnline,connection,graphicsAvailable})&&!player()?.knocked&&
        (!e.repeat||controls.has('keyboard',e.code)))controls.set('keyboard',e.code,true);
      return;
    }
  }
  if(e.repeat)return;
  if(e.code==='KeyM'){e.preventDefault();toggle('sound');if(settings.sound)void audio.unlock()}
  if(e.code==='KeyF'){e.preventDefault();void fullscreen()}
  if(screen==='results'&&e.code==='KeyR'){e.preventDefault();window.dispatchEvent(new CustomEvent('aw:action',{detail:{type:'retry'}}))}
});
window.addEventListener('keyup',e=>{
  const was=controls.set('keyboard',e.code,false);
  if(was&&screen==='play')e.preventDefault();
});
window.addEventListener('pagehide',resetKeys);
window.addEventListener('blur',()=>{
  resetKeys();
  if(!isOnline&&screen==='play'&&run?.status==='running'){go('pause');focusReturn=performance.now()}
});
document.addEventListener('visibilitychange',()=>{
  resetKeys();
  if(document.hidden&&!isOnline&&screen==='play'&&run?.status==='running')go('pause');
  syncRoomFocus();
});
document.addEventListener('fullscreenchange',()=>{lastUIAt=-1});

function getGuide(p){
  return screen==='play'?catchLesson.guide(run,p,isOnline):null;
}
function view(now){
  const p=player();return {screen,run,playerId,settings,room,isOnline,
    mode:chosenMode,networkAvailable,networkMessage,roomProbeable,connection,graphicsAvailable,graphicsPause,inviteToken,best:scoreBest(),bests:{hook:Number(bests['solo:hook']??0),slice:Number(bests['solo:slice']??0),vigil:Number(bests['solo:vigil']??0)},renderer:rendererName,
    lastEvent:now<notificationUntil?lastEvent:null,guide:getGuide(p),fullscreen:Boolean(document.fullscreenElement),
    pausedByBlur:now-focusReturn<3000&&focusReturn>0
  };
}
let lastAudioHeading=0;
function frame(now){
  const interval=now-lastTick;lastTick=now;
  const dt=Math.max(0,Math.min(.08,interval*.001));
  telemetry.frames++;telemetry.totalMs+=interval;telemetry.maxMs=Math.max(telemetry.maxMs,interval);
  if(debug){telemetry.frameIntervals.push(interval);if(telemetry.frameIntervals.length>900)telemetry.frameIntervals.shift()}
  const currentPlayer=player();
  const active=playActive({screen,run,isOnline,connection,graphicsAvailable});
  if(active&&isOnline){
    const m=currentPlayer?.offer?.length||currentPlayer?.knocked?0:mask();
    if(m!==lastRoomInput||now-lastRoomSend>=80){net.input(m);lastRoomInput=m;lastRoomSend=now}
    controls.consumeDash();
  }else if(active&&currentPlayer&&!isOnline&&!currentPlayer.offer?.length&&now>=suppressStepUntil){
    accumulator=Math.min(.125,accumulator+dt);
    let steps=0;
    while(accumulator>=STEP&&steps++<7){
      const input=mask(),wasKnocked=Boolean(player()?.knocked);
      stepRun(run,[input]);controls.consumeDash();accumulator-=STEP;
      if(!wasKnocked&&player()?.knocked)resetKeys();
      queueEvents(run.events);
      if(run.status!=='running'){
        recordBest();go('results');accumulator=0;break;
      }
      if(player()?.offer?.length){accumulator=0;resetKeys();break}
    }
  }else accumulator=0;

  const events=pendingEvents.splice(0);
  const menu=!run||screen==='menu'||screen==='rooms';
  if(menu){
    demo.time=now*.001;
    const drift=Math.sin(now*.00025)*.16;
    demo.players[0].heading=-.18+drift;
    for(let i=0;i<demoEnemies.length;i++)demoEnemies[i].heading=(i*2.39996)+now*.00024;
  }
  const displayed=menu?demo:(isOnline?net.view?.(now)??run:run);
  graphics.draw(displayed,{playerId:menu?0:playerId,dt,menu,reducedMotion:settings.reducedMotion,quality:settings.quality,highContrast:settings.highContrast,events,markCatch:getGuide(player())?.stage==='catch'});
  drawCount++;
  const p=player();
  let pressure=0,warning=false;
  if(p&&run?.enemies)for(const e of run.enemies){const d=(p.x-e.x)**2+(p.z-e.z)**2;if(d<225){pressure+=1-Math.sqrt(d)/15;if(e.phase==='warn')warning=true}}
  const turning=mask();const speed=Number(p?.speed)||(p?.dashing?22:(turning&4)?16:(turning&8)?9:12);
  audio.update({speed,turn:Boolean(turning&2)-Boolean(turning&1),dashing:Boolean(p?.dashing),pressure:Math.min(1,pressure*.3),
    active:Boolean(active),paused:screen==='pause'||screen==='settings'||screen==='help',draft:Boolean(p?.offer?.length),tick:run?.tick,warning,heading:p?.heading??lastAudioHeading,bossActive:Boolean(run?.boss?.active)});
  lastAudioHeading=p?.heading??lastAudioHeading;
  const signature=screen+'|'+Boolean(p?.offer?.length)+'|'+String(room?.phase)+'|'+Math.floor(run?.time??0);
  if(signature!==lastUiSignature||now-lastUIAt>=100){
    lastUiSignature=signature;lastUIAt=now;ui.render(view(now));
  }
  if(debug&&now-lastDebug>150){
    lastDebug=now;
    const d=view(now);
    window.__AFTERWAKE__=Object.freeze({
      view:structuredClone({screen:d.screen,mode:d.mode,best:d.best,settings:d.settings,networkAvailable:d.networkAvailable,networkMessage:d.networkMessage,connection:d.connection,graphicsAvailable:d.graphicsAvailable,room:d.room?{phase:d.room.phase,playerId:d.room.playerId,seats:d.room.seats,canStart:d.room.canStart}:null}),
      frameCount:drawCount,renderer:rendererName,inputMask:controls.mask(),stats:structuredClone(telemetry),
      run:run?structuredClone({tick:run.tick,time:run.time,duration:run.duration,seed:run.seed,status:run.status,score:run.score,stats:run.stats,players:run.players.map(v=>({id:v.id,x:v.x,z:v.z,heading:v.heading,hull:v.hull,trail:v.trail?.length,dashCooldown:v.dashCooldown,offer:v.offer,connected:v.connected,upgrades:v.upgrades})),boss:run.boss}):null
    });
  }
  requestAnimationFrame(frame);
}
ui.render(view(performance.now()));
if(inviteToken&&screen==='rooms')void prepareRooms();
requestAnimationFrame(frame);
