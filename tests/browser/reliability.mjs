// Regression checks through the production browser entry point. These
// deliberately induce recoverable graphics and transport interruptions.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {online, options, withGame} from './harness.mjs';

const screen=(page,name)=>page.locator('#game-ui[data-screen="'+name+'"]').waitFor();
const click=(page,action)=>page.locator('[data-action="'+action+'"]:not([disabled])').first().click();
const until=(page,fn,arg)=>page.waitForFunction(fn,arg,{timeout:15000,polling:80});
const run=page=>page.evaluate(()=>window.__AFTERWAKE__.run);

async function roomRetry(open){
  const page=await open('Room retry',{viewport:{width:640,height:460}});
  let probes=0;
  await page.route('**/healthz',route=>{
    if(++probes===1)return route.fulfill({status:200,contentType:'application/json',body:'{}'});
    return route.continue();
  });
  const token='a'.repeat(22),target=new URL(page.url());
  target.searchParams.set('retry-test','1');
  target.hash='crew='+token;
  await page.goto(target.href,{waitUntil:'domcontentloaded'});
  await screen(page,'rooms');
  await page.locator('[data-action="probe-rooms"]').waitFor();
  assert.equal(new URL(page.url()).hash,'');
  await click(page,'probe-rooms');
  await page.locator('#join-invite').waitFor();
  assert.equal(await page.locator('#join-invite').inputValue(),token);
  assert.equal(probes,2);
  console.log('PASS room probe fail then recover, in-memory invite retained');
  await page.context().close();
}

async function graphicsLoss(open){
  const page=await open('Graphics loss',{viewport:{width:640,height:460}});
  await click(page,'start');
  await screen(page,'play');
  await until(page,()=>window.__AFTERWAKE__?.run?.tick>15);
  const canLose=await page.evaluate(()=>{
    const gl=document.querySelector('#game-canvas').getContext('webgl2');
    const extension=gl?.getExtension('WEBGL_lose_context');
    if(!extension)return false;
    window.testLoseGraphics=extension;
    extension.loseContext();
    return true;
  });
  assert.equal(canLose,true,'WebGL loss extension required for this regression');
  await screen(page,'pause');
  await until(page,()=>window.__AFTERWAKE__?.view.graphicsAvailable===false);
  const frozen=await run(page);
  assert.match(await page.locator('.live-notice').innerText(),/Graphics interrupted/);
  assert.equal(await page.locator('[data-action=resume]').isDisabled(),true);
  // A keyboard shortcut must not bypass the disabled Resume.
  await page.keyboard.press('Escape');
  await sleep(700);
  const later=await run(page);
  assert.equal(later.tick,frozen.tick);
  assert.equal(later.score,frozen.score);
  assert.equal(later.players[0].hull,frozen.players[0].hull);
  await page.evaluate(()=>window.testLoseGraphics.restoreContext());
  await until(page,()=>window.__AFTERWAKE__?.view.graphicsAvailable===true);
  await page.locator('[data-action=resume]:not([disabled])').waitFor();
  assert.match(await page.locator('.live-notice').innerText(),/Graphics restored/);
  assert.equal((await run(page)).tick,frozen.tick);
  await click(page,'resume');
  await screen(page,'play');
  await until(page,t=>window.__AFTERWAKE__?.run?.tick>t+15,frozen.tick);
  console.log('PASS graphics loss freezes solo, restore requires explicit resume');
  await page.context().close();
}

async function returningSeat(open){
  const host=await open('Return host',{viewport:{width:640,height:460}});
  const guest=await open('Return guest',{viewport:{width:640,height:460}});
  const routes=[];
  let allowFrames=true;
  await guest.routeWebSocket('**/ws',client=>{
    const server=client.connectToServer();
    routes.push({client,server});
    server.onMessage(message=>{
      if(allowFrames||JSON.parse(message).type!=='frame')client.send(message);
    });
  });
  await click(host,'rooms');await click(host,'host');
  const invite=await host.locator('#host-invite').inputValue();
  await click(guest,'rooms');
  await guest.locator('#join-invite').fill(invite);
  await guest.locator('[data-action=join]').click();
  await until(host,()=>window.__AFTERWAKE__?.view.room?.seats.length===2);
  await click(host,'ready');await click(guest,'ready');
  await click(host,'start-room');
  await Promise.all([host,guest].map(p=>screen(p,'play')));
  await until(guest,()=>window.__AFTERWAKE__?.run?.tick>10);
  const before=await run(host);
  allowFrames=false;
  await routes[0].server.close({code:1012,reason:'Test connection interruption'});
  await routes[0].client.close({code:1012,reason:'Test connection interruption'}).catch(()=>{});
  await guest.locator('.live-notice').waitFor({state:'visible'});
  assert.match(await guest.locator('.live-notice').innerText(),/Returning to your seat/);
  await until(host,t=>window.__AFTERWAKE__?.run?.tick>t+30,before.tick);
  // A seat acknowledgement or state alone must not clear the notice.
  for(let i=0;i<20&&routes.length<2;i++)await sleep(50);
  assert.equal(routes.length,2);
  await sleep(250);
  assert.match(await guest.locator('.live-notice').innerText(),/Returning to your seat/);
  allowFrames=true;
  await guest.locator('.live-notice').waitFor({state:'hidden'});
  await until(guest,t=>window.__AFTERWAKE__?.run?.tick>t,before.tick);
  console.log('PASS guest reconnect notice persists until fresh authoritative frame; host continues');
  await guest.context().close();await host.context().close();
}

await withGame(async open=>{
  if(online&&!options.coop)await roomRetry(open);
  if(!options.coop&&!options.canvas)await graphicsLoss(open);
  if(online&&!options.solo)await returningSeat(open);
});
