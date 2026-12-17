// Production-build acceptance checks. All interactions are ordinary keyboard
// input. ?debug=1 is only read: no clock replacement, score or state injection.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {online, options, sampleFrames, shot, withGame} from './harness.mjs';

async function until(page, condition, arg, timeout=15000) {
  const result = await page.waitForFunction(condition,arg,{timeout,polling:80});
  await result.dispose();
}
const screen = (page,name) => page.locator(`#game-ui[data-screen="${name}"]`).waitFor();
const state = page => page.evaluate(() => {
  const {view,run,frameCount,renderer} = window.__AFTERWAKE__;
  return {view,run,frameCount,renderer};
});
const action = name => `[data-action="${name}"]:not([disabled])`;

async function tabTo(page,selector) {
  await page.locator(selector).first().waitFor();
  for (let i=0; i<20; i++) {
    if (await page.evaluate(s => document.activeElement?.matches(s), selector)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail('Unreachable from keyboard: '+selector);
}

async function activate(page,name) {
  await tabTo(page,action(name));
  await page.keyboard.press('Enter');
}

async function checkViewport(page,width,height) {
  await page.setViewportSize({width,height});
  await until(page, () => {
    const action = document.querySelector('[data-action="start"]')?.getBoundingClientRect();
    const canvas = document.querySelector('#game-canvas')?.getBoundingClientRect();
    return action?.width>0 && action.left>=-1 && action.right<=innerWidth+1 &&
      action.top>=-1 && action.bottom<=innerHeight+1 && canvas?.width>=innerWidth-1 &&
      canvas.height>=innerHeight-1 && document.documentElement.scrollWidth<=innerWidth+1;
  });
  await shot(page,'menu-'+width);
}

async function preferences(open) {
  const page = await open('Accessibility',{reducedMotion:'reduce'});
  await until(page, () => window.__AFTERWAKE__?.view.settings?.reducedMotion);
  assert.ok(await page.locator('html.reduce-motion').count());
  await checkViewport(page,1366,768);
  await checkViewport(page,390,844);
  await checkViewport(page,960,540);
  await activate(page,'help');
  await screen(page,'help');
  await shot(page,'help');
  await page.keyboard.press('Escape');
  await screen(page,'menu');
  await activate(page,'settings');
  await screen(page,'settings');
  await shot(page,'settings');
  await tabTo(page,'[data-key="highContrast"]');
  await page.keyboard.press('Enter');
  await until(page, () => document.documentElement.classList.contains('high-contrast'));
  await tabTo(page,'[data-key="quality"]');
  await page.keyboard.press('ArrowLeft');
  await until(page, () => window.__AFTERWAKE__.view.settings.quality==='low');
  await page.keyboard.press('Escape');
  await screen(page,'menu');
  await page.keyboard.press('m');
  await until(page, () => window.__AFTERWAKE__?.view.settings?.sound === false);
  await page.reload({waitUntil:'domcontentloaded'});
  await until(page, () => window.__AFTERWAKE__?.view.settings?.sound === false);
  const saved = (await state(page)).view.settings;
  assert.ok(saved.reducedMotion && saved.highContrast && saved.quality==='low');
  if (!online) {
    await activate(page,'rooms');
    await screen(page,'rooms');
    await until(page, () => window.__AFTERWAKE__.view.networkAvailable === false);
    await shot(page,'offline-rooms');
  }
  console.log('PASS reduced motion, keyboard help/settings, mute persistence and menu viewports');
  await page.context().close();
}

async function solo(open) {
  const page = await open('Solo');
  const key = page.keyboard;
  await until(page, () => window.__AFTERWAKE__?.view.mode==='slice');
  await tabTo(page,action('start'));
  await key.press('ArrowLeft');
  await page.locator('.mode-label').filter({hasText:'1:15'}).waitFor();
  await page.context().setOffline(true);
  await key.press('Enter');
  await key.down('a');
  await screen(page,'play');
  await until(page, () => window.__AFTERWAKE__.run?.tick>=55);
  await shot(page,'carve');
  await until(page, () => window.__AFTERWAKE__.run?.stats?.seals>0, null,35000);
  const first = await state(page);
  if (options.canvas) assert.equal(first.renderer,'Canvas 2D');
  assert.equal(first.run.duration,75);
  assert.ok(first.run.time<5,'First seal in under 5 simulated seconds');
  assert.ok(first.run.score>=450 && first.run.stats.shattered>=3 && first.run.stats.choruses>0,
    'The opening circle should enclose a real flock and award a Chorus');
  console.log('PASS held A:',{
    renderer:first.renderer, seed:first.run.seed, tick:first.run.tick,
    score:first.run.score, shattered:first.run.stats.shattered,
  });
  await page.locator('[data-field="points"]').filter({hasText:first.run.score.toLocaleString('en-US')}).waitFor();
  await shot(page,'first-seal');
  const timing = await sampleFrames(page);
  assert.ok(timing.intervals > 1 && timing.canvases.length && timing.tickDelta>0);
  console.log('Live game RAF (diagnostic only):',timing);
  await until(page, () => window.__AFTERWAKE__.run?.stats?.seals>=2,null,35000);

  await key.press('Escape');
  await screen(page,'pause');
  await until(page, () => window.__AFTERWAKE__.view.screen==='pause');
  const paused = await state(page);
  await key.up('a');
  await shot(page,'paused');
  await sleep(500);
  assert.equal((await state(page)).run.tick,paused.run.tick,'Paused simulation advanced');
  await key.press('Escape');
  await screen(page,'play');
  await key.down('a');

  await until(page, () => window.__AFTERWAKE__.run?.players[0]?.offer?.length>=2,null,110000);
  await key.up('a');
  const offer = (await state(page)).run.players[0].offer;
  assert.deepEqual(offer.map(o=>o.id),['echo','fork']);
  await page.locator('[data-action="upgrade"][data-id="fork"]').waitFor();
  await shot(page,'upgrade');
  await key.press('2');
  await key.down('d');
  await until(page, () => {
    const run=window.__AFTERWAKE__.run;
    return run.time>20.5 && run.players[0].upgrades.includes('fork');
  });
  await key.press('Space');
  await until(page, () => window.__AFTERWAKE__.run.players[0].dashCooldown>0);
  await key.up('d');
  console.log('PASS second seal, pause/resume, choice 2 (Fork), resumed clock and dash');

  if (options.finish) {
    await until(page, () => window.__AFTERWAKE__.view.screen==='results',null,320000);
    await screen(page,'results');
    await shot(page,'results');
    const ended = await state(page);
    assert.notEqual(ended.run.status,'running');
    assert.ok(ended.view.best>=ended.run.score);
    console.log('PASS natural result',ended.run.status,ended.run.score,'points');
    await key.press('Enter');
  } else await key.press('r');
  await screen(page,'play');
  await key.down('ArrowRight');
  await until(page, () => window.__AFTERWAKE__.run?.time<2 && window.__AFTERWAKE__.run?.time>0);
  const retry = await state(page);
  assert.equal(retry.run.seed,first.run.seed);
  assert.equal(retry.run.score,0);
  assert.deepEqual(retry.run.players[0].upgrades,[]);
  await until(page, () => window.__AFTERWAKE__.run?.score>=450,null,35000);
  await key.up('ArrowRight');
  console.log('PASS same-seed restart and independent ArrowRight score');
  await page.context().close();
}

async function crew(open) {
  const host = await open('Host');
  const guest = await open('Guest');
  await Promise.all([host,guest].map(async page => {
    await activate(page,'rooms');
    await screen(page,'rooms');
    await until(page, () => window.__AFTERWAKE__?.view.networkAvailable===true);
  }));
  await activate(host,'host');
  const invite = await host.locator('#host-invite').inputValue();
  assert.ok(invite.length>=22,'Expected an invite from the local room server');
  await tabTo(guest,'#join-invite');
  await guest.keyboard.insertText(invite);
  await guest.keyboard.press('Enter');
  const pages = [host,guest];
  const seats = Number(options.seats || 2);
  // Additional riders open a genuine invitation. The link must not auto-join.
  for (let i=2; i<seats; i++) {
    const rider = await open('Guest '+i,{},invite);
    const input = rider.locator('#join-invite');
    await input.waitFor();
    assert.equal(new URL(rider.url()).hash,'');
    assert.ok(invite.endsWith(await input.inputValue()));
    await activate(rider,'join');
    pages.push(rider);
  }
  const all = callback => Promise.all(pages.map(callback));
  await all(page => until(page, n => window.__AFTERWAKE__.view.room?.seats?.length===n,seats));
  await shot(host,'lobby');
  await activate(host,'ready');
  await until(host, () => window.__AFTERWAKE__.view.room.seats.some(s => s.host && s.ready));
  for (const rider of pages.slice(1)) await activate(rider,'ready');
  await until(host, () => window.__AFTERWAKE__.view.room?.canStart);
  await activate(host,'start-room');
  await all(async (page,i) => {
    await screen(page,'play');
    const key = i%2 ? 'd' : 'a';
    await page.keyboard.down(key);
    await until(page, n => window.__AFTERWAKE__.run?.players?.length===n &&
      window.__AFTERWAKE__.run?.score>0,seats,25000);
    await page.keyboard.up(key);
  });
  await sleep(650);
  const samples = await all(state);
  const [{run}] = samples;
  assert.equal(new Set(samples.map(s=>s.view.room.playerId)).size,seats);
  for (const snapshot of samples) {
    assert.equal(snapshot.run.seed,run.seed);
    assert.equal(snapshot.run.score,run.score);
    assert.ok(snapshot.run.players.every(p=>p.connected && p.trail>0));
  }
  console.log('PASS private room:',seats,'seats, one seed, shared live score',run.score);
  await shot(host,'crew');
  await all(page=>page.context().close());
}

await withGame(async open => {
  if (!options.coop) {
    await preferences(open);
    await solo(open);
  }
  if (online && !options.solo) await crew(open);
});
console.log('PASS browser acceptance');
