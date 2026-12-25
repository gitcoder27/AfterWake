import test from 'node:test';
import assert from 'node:assert/strict';
import {createControls,isControl} from './controls.js';
import {bindTouchControls} from './touch.js';
import {createRun,stepRun} from '../sim/index.js';

function fixture(t) {
  const root=new EventTarget(), windowTarget=new EventTarget(),
    documentTarget=new EventTarget(), orientation=new EventTarget();
  function event(target,type,props={}) {
    const ev=new Event(type,{cancelable:true});
    Object.defineProperties(ev,Object.fromEntries(Object.entries(props).map(([k,value])=>[k,{value}])));
    target.dispatchEvent(ev);
    return ev;
  }
  const controls=createControls(), changes=[], buttons=new Map();
  let allowed=true;
  function button(code,failCapture=false) {
    const captured=new Set(),classes=new Set();
    const el={dataset:{code},classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)},
      classes,captured,disabled:false,
      setPointerCapture(id){if(failCapture)throw new Error('capture unavailable');captured.add(id)},
      hasPointerCapture:id=>captured.has(id),
      releasePointerCapture(id){captured.delete(id);event(root,'lostpointercapture',{pointerId:id})},
      closest:()=>el};
    buttons.set(code,el);
    return el;
  }
  const binder=bindTouchControls(root,{
    windowTarget,documentTarget,orientation,enabled:()=>allowed,
    send(code,down,cancel){changes.push([code,down]);controls.set('touch',code,down,cancel)},
    reset(){controls.clearSource('touch')},
  });
  t.after(()=>binder.destroy());
  function down(id,el,extra={}) {
    return event(root,'pointerdown',{target:el,pointerId:id,pointerType:'touch',isPrimary:id===1,button:0,...extra});
  }
  function up(id,type='pointerup') {
    return event(type==='lostpointercapture'?root:windowTarget,type,{pointerId:id});
  }
  return {controls,changes,button,down,up,event,binder,root,windowTarget,documentTarget,orientation,allow:v=>allowed=v};
}

test('touch turn and quick second-finger dash survive the next simulation frame independently',t=>{
  const f=fixture(t), turn=f.button('KeyA'), dash=f.button('Space');
  assert.ok(f.down(1,turn).defaultPrevented);
  assert.ok(f.down(2,dash).defaultPrevented);
  assert.equal(f.controls.mask(),17);
  assert.ok(turn.classes.has('pressed')&&dash.classes.has('pressed'));
  f.up(2); // dashboard tap starts and ends before a simulation frame
  assert.equal(f.controls.mask(),17);
  assert.ok(turn.classes.has('pressed')&&!dash.classes.has('pressed'));
  const r=createRun();
  stepRun(r,[f.controls.mask()]);
  f.controls.consumeDash();
  assert.ok(r.players[0].dashCooldown>0);
  assert.ok(r.players[0].heading<0);
  assert.equal(f.controls.mask(),1);
  f.up(1);
  assert.equal(f.controls.mask(),0);
  assert.deepEqual(f.changes,[['KeyA',true],['Space',true],['Space',false],['KeyA',false]]);
});

test('last contact owns release, duplicate pointerdown ignored, and capture failure releases outside',t=>{
  const f=fixture(t), turn=f.button('KeyD',true), pace=f.button('KeyS');
  f.down(1,turn);f.down(2,turn);f.down(2,pace);f.down(3,pace);
  assert.equal(f.controls.mask(),10);
  assert.deepEqual(f.changes,[['KeyD',true],['KeyS',true]]);
  assert.ok(turn.classes.has('pressed'));
  f.up(1);
  assert.equal(f.controls.mask(),10);
  f.up(2,'pointercancel');
  assert.equal(f.controls.mask(),8);
  assert.ok(!turn.classes.has('pressed')&&pace.classes.has('pressed'));
  f.up(3,'lostpointercapture');
  assert.equal(f.controls.mask(),0);
  assert.deepEqual(f.changes,[['KeyD',true],['KeyS',true],['KeyD',false],['KeyS',false]]);
});

test('pointer cancellation discards a pending dash without dropping another contact or keyboard input',t=>{
  const f=fixture(t), turn=f.button('KeyD'), dash=f.button('Space');
  f.controls.set('keyboard','KeyS',true);
  f.down(1,turn);f.down(2,dash);
  f.up(2,'pointercancel');
  assert.equal(f.controls.mask(),10);
  f.down(3,dash);f.up(3);f.binder.clear(); // queued tap discarded on leaving play
  assert.equal(f.controls.mask(),8);
  assert.ok(!turn.classes.has('pressed')&&!dash.classes.has('pressed'));
  f.controls.clear();
  assert.equal(f.controls.mask(),0);
});

test('visibility, pagehide, orientation, blur and overlay clear releases pending and held controls',t=>{
  const f=fixture(t), turn=f.button('KeyA'), dash=f.button('Space');
  for(const signal of ['visibilitychange','pagehide','change','blur','screen']) {
    f.down(1,turn);f.down(2,dash);
    assert.equal(f.controls.mask(),17);
    if(signal==='visibilitychange'){
      f.documentTarget.hidden=false;f.event(f.documentTarget,signal);
      assert.equal(f.controls.mask(),17);
      f.documentTarget.hidden=true;f.event(f.documentTarget,signal);
    }else if(signal==='change')f.event(f.orientation,signal);
    else if(signal==='screen')f.binder.clear();
    else f.event(f.windowTarget,signal);
    assert.equal(f.controls.mask(),0,signal);
    assert.equal(turn.captured.size+dash.captured.size,0,signal);
    assert.ok(!turn.classes.has('pressed')&&!dash.classes.has('pressed'),signal);
    f.up(1);f.up(2); // late browser release must be harmless
    assert.equal(f.controls.mask(),0);
  }
  f.allow(false);
  assert.equal(f.down(4,turn).defaultPrevented,false);
  f.allow(true);turn.disabled=true;
  assert.equal(f.down(5,turn).defaultPrevented,false);
  turn.disabled=false;
  assert.equal(f.down(6,turn,{button:2}).defaultPrevented,false);
  assert.equal(f.controls.mask(),0);
  assert.ok(f.event(f.root,'contextmenu',{target:dash}).defaultPrevented);
  f.binder.destroy();
  f.down(7,turn);
  assert.equal(f.controls.mask(),0);
});

test('keyboard/touch share a mask without double dash edges or steering clobber',()=>{
  const c=createControls();
  assert.ok(isControl('ArrowLeft'));
  assert.ok(!isControl('KeyZ'));
  c.set('keyboard','ArrowLeft',true);c.set('touch','KeyA',true);
  c.set('keyboard','ArrowLeft',false);
  assert.equal(c.mask(),1);
  c.set('keyboard','Space',true);c.consumeDash();c.set('touch','Space',true);
  c.set('keyboard','Space',false);c.set('touch','Space',false);
  assert.equal(c.mask(),1);
  c.set('touch','Space',true);c.set('touch','Space',false);
  assert.equal(c.mask(),17);
  c.consumeDash();
  assert.equal(c.mask(),1);
  c.clear();
  assert.equal(c.mask(),0);
});

test('held touch arrow is sufficient for a real first wake seal in both directions',t=>{
  const f=fixture(t);
  for(const code of ['KeyA','KeyD']){
    const el=f.button(code),r=createRun({mode:'hook'});
    f.down(1,el);
    for(let i=0;i<240&&!r.score;i++){
      stepRun(r,[f.controls.mask()]);f.controls.consumeDash();
    }
    assert.ok(r.tick<240,'First seal within the opening four simulated seconds');
    assert.equal(r.stats.seals,1);
    assert.equal(r.stats.shattered,3);
    assert.equal(r.score,450);
    f.up(1);
    assert.equal(f.controls.mask(),0);
  }
});
