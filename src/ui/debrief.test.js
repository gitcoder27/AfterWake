import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
import {createRun} from '../sim/index.js';

// Exercise main.js itself while substituting the browser surfaces and transport.
// The room notifications have the same order as referee.js: final frame,
// ended state, then lobby after another seat sends ready. The callback wiring
// (not a second version of the controller) decides whether to keep the score.
test('the actual controller retains crew results and teaches an empty solo loop',async()=>{
  const f={callbacks:null,canSend:true,readyCalls:[],view:null,raf:null};
  const main=new URL('../main.js',import.meta.url).href;
  const stubs={
    './render/index.js':`export const createRenderer=(canvas,{onAvailability})=>{globalThis.fixture.graphics=onAvailability;return {backend:'fixture',draw(run,options){globalThis.fixture.markCatch=options.markCatch}}};`,
    './ui/index.js':`export const createUI=()=>({render(v){globalThis.fixture.view=v},clearContacts(){}});`,
    './audio/index.js':`export const createAudio=()=>({configure(){},event(){},update(){},unlock(){}});`,
    './net/index.js':`export const takeInvite=()=>null;export const canProbeRooms=()=>true;export const probeRooms=async()=>true;
      export const createRoomClient=callbacks=>{
        const f=globalThis.fixture;f.callbacks=callbacks;
        return {ready(value){f.readyCalls.push(value);return f.canSend},input(){},focus(){},leave(){},view(){return null}};
      };`
  };
  const hooks=registerHooks({resolve(specifier,context,next){
    if(context.parentURL===main&&Object.hasOwn(stubs,specifier))
      return {url:'data:text/javascript,'+encodeURIComponent(stubs[specifier]),shortCircuit:true};
    return next(specifier,context);
  }});
  const storage=new Map();
  const original=new Map();
  const install=(key,value)=>{
    original.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  };
  install('fixture',f);
  install('window',new EventTarget());
  install('document',Object.assign(new EventTarget(),{getElementById:()=>({}),documentElement:{classList:{toggle(){}}}}));
  install('location',{protocol:'http:',search:'?debug=1'});
  install('matchMedia',()=>({matches:false}));
  install('localStorage',{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)});
  install('crypto',{getRandomValues:array=>{array[0]=1;return array}});
  install('requestAnimationFrame',cb=>{f.raf=cb});
  let now=performance.now();
  const paint=()=>{f.raf(now+=200);return f.view;};
  const room=(phase,round=1)=>({phase,round,playerId:1,seats:[{id:0,ready:phase==='lobby'},{id:1,ready:false}]});
  const final=createRun({mode:'hook',playerCount:2});
  final.status='won';final.reason='survived';final.score=450;final.stats.best=3;
  const action=(type,value)=>window.dispatchEvent(new CustomEvent('aw:action',{detail:{type,value}}));
  const retry=()=>action('retry');
  const input=(code,down=true)=>action('input',{code,down});
  function playUntil(condition){
    for(let i=0;i<600;i++){if(condition(paint()))return;}
    assert.fail('Expected solo state was not reached');
  }
  try{
    await import(main);
    f.callbacks.onConnection('connected');
    f.callbacks.onState(room('running'));
    f.callbacks.onRun(final,1);
    f.callbacks.onState(room('ended'));
    assert.equal(paint().screen,'results');
    assert.equal(f.view.best,450);
    f.callbacks.onState(room('lobby'));
    assert.equal(paint().screen,'results');
    assert.equal(f.view.run.score,450);
    assert.equal(f.view.run.stats.best,3);
    assert.equal(f.view.room.phase,'lobby');
    f.canSend=false;retry();
    assert.equal(paint().screen,'results','Failed Ready send must not discard the summary');
    f.canSend=true;retry();
    assert.equal(paint().screen,'rooms');
    assert.equal(f.view.run,null);
    assert.deepEqual(f.readyCalls,[true,true]);
    f.callbacks.onRun(final,1); // duplicate final snapshot cannot reopen the dismissed result
    assert.equal(paint().screen,'rooms');
    f.callbacks.onState(room('running',2));
    assert.equal(paint().screen,'play');
    assert.equal(f.view.run,null);
    f.callbacks.onRun(final,1);
    f.callbacks.onState(room('ended',2));
    assert.equal(paint().screen,'results');
    f.callbacks.onState(null); // connection permanently closes after final snapshot
    assert.equal(paint().screen,'results');
    assert.equal(f.view.run.score,450);
    assert.equal(f.view.room,null);

    action('start','hook');
    playUntil(v=>v.run?.tick>=420);
    input('KeyD');input('KeyS');
    playUntil(v=>v.run?.stats?.seals>0);
    input('KeyD',false);input('KeyS',false);
    assert.equal(f.view.run.stats.shattered,0);
    assert.equal(f.view.guide.stage,'catch');
    assert.equal(f.markCatch,true);
    retry();
    input('KeyA');
    playUntil(v=>v.run?.stats?.shattered>0);
    assert.equal(f.view.guide,null);
    assert.equal(f.markCatch,false);
    assert.equal(storage.get('afterwake:v1:firstCatch'),'true');
    retry();
    playUntil(v=>v.run?.tick>5);
    assert.equal(f.view.guide,null);

    // The merged graphics lifecycle must clear the new input state when it
    // interrupts play. Restoration intentionally requires a new resume gesture.
    input('KeyA');paint();
    assert.equal(window.__AFTERWAKE__.inputMask,1);
    f.graphics(false);
    assert.equal(paint().screen,'pause');
    assert.equal(window.__AFTERWAKE__.inputMask,0);
    const frozen=f.view.run.tick;
    input('KeyD');action('resume');paint();
    assert.equal(f.view.screen,'pause');
    assert.equal(f.view.run.tick,frozen);
    f.graphics(true);
    assert.equal(paint().screen,'pause');
    assert.equal(f.view.run.tick,frozen);
    action('resume');
    assert.equal(paint().screen,'play');
    assert.ok(f.view.run.tick>frozen);
    assert.equal(window.__AFTERWAKE__.inputMask,0);
  }finally{
    hooks.deregister();
    for(const [key,descriptor] of original){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
