import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createCatchLesson,keepCrewDebrief} from './onboarding.js';
import {catchTarget,catchMarker} from '../render/wake.js';

const local={id:0};
const active={time:3,status:'running'};
const seal=(playerId,count,extra={})=>({type:'seal',playerId,count,...extra});

test('teach only the first solo opening; guide the learner through the next catch',()=>{
  let completions=0;
  const lesson=createCatchLesson({onLearn:()=>completions++});
  lesson.startSolo();
  assert.equal(lesson.guide(active,local,false).stage,'turn');
  assert.equal(lesson.guide({...active,time:6},local,false).stage,'seal');
  lesson.startSolo();
  assert.equal(lesson.guide(active,local,false),null);
  lesson.observe(seal(0,0),0);
  assert.equal(lesson.guide({...active,time:30},local,false).stage,'catch');
  lesson.startSolo();
  assert.equal(lesson.guide(active,local,false).stage,'catch');
  assert.equal(lesson.guide(active,{...local,offer:[{}]},false),null);
  lesson.observe(seal(0,1),0);
  assert.equal(lesson.guide(active,local,false),null);
  lesson.startSolo();lesson.observe(seal(0,0),0);
  assert.equal(lesson.guide(active,local,false),null);
  assert.equal(completions,1);
  const reopened=createCatchLesson({learned:true});
  reopened.startSolo();assert.equal(reopened.guide(active,local,false),null);
});

test('crew tutorial listens only to local catches or a successful shared Stitch',()=>{
  const lesson=createCatchLesson();
  lesson.observe(seal(1,0),0);
  assert.equal(lesson.guide(active,local,true),null);
  lesson.observe(seal(0,0,{boss:true}),0);
  lesson.observe(seal(0,0,{stitch:true}),0);
  assert.equal(lesson.guide(active,local,true),null);
  lesson.observe(seal(0,0),0);
  lesson.observe(seal(1,3),0);
  assert.equal(lesson.guide(active,local,true).stage,'catch');
  lesson.observe(seal(1,2,{stitch:true,partnerId:0}),0);
  assert.equal(lesson.guide(active,local,true),null);
});

test('static marker picks one nearby visible, non-attacking Skate',()=>{
  const camera={project:(x,y,z)=>[x/10,z/10,1]};
  const p={x:0,z:0};
  const ray=(id,x,z,extra={})=>({id,x,z,type:'skate',phase:'swim',...extra});
  const good=ray(4,4,3);
  const candidates=[ray(1,1,1,{phase:'warn'}),ray(2,2,1,{type:'needle'}),ray(3,0,9),good,ray(5,7,6)];
  assert.equal(catchTarget(camera,candidates,p),good);
  const arcs=[];
  catchMarker(camera,{arc:(...args)=>arcs.push(args)},candidates,p);
  assert.equal(arcs.length,8);
  assert.ok(arcs.every(([x,z])=>x===good.x&&z===good.z));
  assert.equal(catchTarget(camera,candidates,{x:40,z:40}),null);
});

test('only an unacknowledged online result is retained across a lobby update',()=>{
  const ended={status:'won',score:450};
  assert.equal(keepCrewDebrief({screen:'results',run:ended,isOnline:true}),true);
  for (const state of [{screen:'rooms'}, {run:active}, {isOnline:false}])
    assert.ok(!keepCrewDebrief({screen:'results',run:ended,isOnline:true,...state}));
});
