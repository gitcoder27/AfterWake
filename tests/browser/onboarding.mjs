// Run on the real production build and a temporary local room server.
// No simulation/score injection, clock replacement or external room access.
import assert from 'node:assert/strict';
import {online,options,withGame} from './harness.mjs';
const action=name=>`[data-action="${name}"]`;
const screen=(p,name)=>p.locator(`#game-ui[data-screen="${name}"]`).waitFor();
const until=(p,fn,arg,timeout=35000)=>p.waitForFunction(fn,arg,{timeout,polling:40});
const state=p=>p.evaluate(()=>window.__AFTERWAKE__);
const guide=p=>p.locator('[data-field="guide"]');

async function solo(open){
  const p=await open('Tutorial');
  await p.locator(action('prev-mode')).click();
  await p.locator(action('start')).click();
  await screen(p,'play');
  // Coast for seven simulated seconds, then carve tightly. The opening
  // school's location makes this first loop empty (independent of seed).
  await until(p,()=>window.__AFTERWAKE__?.run?.tick>=420);
  await p.keyboard.down('d');await p.keyboard.down('s');
  await until(p,()=>window.__AFTERWAKE__?.run?.stats?.seals>0);
  await p.keyboard.up('s');await p.keyboard.up('d');
  assert.equal((await state(p)).run.stats.shattered,0,'Expected a genuine empty loop');
  await guide(p).filter({hasText:'Keep them inside your wake.'}).waitFor();
  await p.keyboard.press('r');
  await p.keyboard.down('a');
  await until(p,()=>window.__AFTERWAKE__?.run?.stats?.shattered>0);
  await p.keyboard.up('a');
  await until(p,()=>!document.querySelector('[data-field="guide"]')?.textContent.includes('Keep them'));
  await p.keyboard.press('r');
  await until(p,()=>window.__AFTERWAKE__?.run?.tick>5&&window.__AFTERWAKE__?.run?.tick<100);
  assert.equal(await guide(p).textContent(),'','Learned opening lesson should not return');
  assert.equal(await p.evaluate(()=>localStorage.getItem('afterwake:v1:firstCatch')),'true');
  console.log('PASS empty loop, contextual cue, catch and non-repeating solo retry');
  await p.context().close();
}

async function crew(open){
  const host=await open('Host debrief');const guest=await open('Guest debrief');
  await host.locator(action('rooms')).click();await guest.locator(action('rooms')).click();
  await host.locator(action('host')).click();
  const invite=await host.locator('#host-invite').inputValue();
  await guest.locator('#join-invite').fill(invite);await guest.locator(action('join')).click();
  await until(host,()=>window.__AFTERWAKE__?.view.room?.seats?.length===2);
  await host.locator(action('prev-mode')).click(); // First tide (75s)
  await host.locator(action('ready')).click();await guest.locator(action('ready')).click();
  await host.locator(action('start-room')).click();
  await Promise.all([host,guest].map(p=>screen(p,'play')));
  // A real opening catch supplies a meaningful crew summary. Allow the
  // authoritative server to finish First tide naturally afterward.
  await host.keyboard.down('a');await guest.keyboard.down('d');
  await until(host,()=>window.__AFTERWAKE__?.run?.score>0);
  await host.keyboard.up('a');await guest.keyboard.up('d');
  await Promise.all([host,guest].map(p=>p.locator('#game-ui[data-screen="results"]').waitFor({timeout:125000})));
  const score=await guest.locator('.score-total').textContent();
  const bestLoop=await guest.locator('.loop-result').textContent();
  await host.locator(action('retry')).click();await screen(host,'rooms');
  await until(guest,()=>window.__AFTERWAKE__?.view.room?.phase==='lobby');
  await guest.locator('.waiting').filter({hasText:'Your crew is waiting'}).waitFor();
  assert.equal(await guest.locator('.score-total').textContent(),score);
  assert.equal(await guest.locator('.loop-result').textContent(),bestLoop);
  await guest.locator(action('retry')).click();await screen(guest,'rooms');
  await until(host,()=>window.__AFTERWAKE__?.view.room?.canStart===true);
  console.log('PASS guest reads final score after host readies; both can rematch');
  await host.context().close();await guest.context().close();
}

await withGame(async open=>{
  if(!options.coop)await solo(open);
  if(online&&!options.solo)await crew(open);
});
