// Mobile acceptance via Chromium's trusted touch input, not synthetic DOM
// events or writes to window.__AFTERWAKE__. This emulates an Android-size
// viewport; it is not a physical phone/hardware test.
import assert from 'node:assert/strict';
import {withGame,shot} from './harness.mjs';

const control = code => `button[data-code="${code}"]`;
async function until(page, f, arg=null, timeout=15000) {
  const result=await page.waitForFunction(f,arg,{timeout,polling:80});
  await result.dispose();
}
const state=page=>page.evaluate(()=>window.__AFTERWAKE__);
async function screen(page,name){await page.locator(`#game-ui[data-screen="${name}"]`).waitFor();}
async function point(page,selector,id) {
  const el=page.locator(selector);
  await el.waitFor();
  const rect=await el.boundingBox();
  assert.ok(rect,'Visible touch target: '+selector);
  return {x:Math.round(rect.x+rect.width/2),y:Math.round(rect.y+rect.height/2),id};
}
async function layout(page,width,height){
  await page.setViewportSize({width,height});
  await until(page,([w,h])=>{
    const boxes=[...document.querySelectorAll('.touch-pad button')].map(el=>el.getBoundingClientRect());
    const guide=document.querySelector('.guide')?.getBoundingClientRect();
    return boxes.length===5&&boxes.every(b=>b.width>=43.5&&b.height>=43.5&&b.left>=0&&b.right<=w+1&&b.top>=0&&b.bottom<=h+1)&&
      boxes.every((b,i)=>i===0||boxes[i-1].right<=b.left+1)&&
      (!guide?.height||guide.bottom<=boxes[0].top-3)&&document.documentElement.scrollWidth<=w+1;
  },[width,height]);
  await shot(page,`touch-${width}x${height}`);
}

await withGame(async open=>{
  const page=await open('Mobile touch',{viewport:{width:390,height:844},
    isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
  assert.equal(await page.evaluate(()=>matchMedia('(any-pointer: coarse)').matches),true);
  await page.locator('[data-action="prev-mode"]').tap();
  await page.locator('.mode-label').filter({hasText:'1:15'}).waitFor();
  await page.locator('[data-action="start"]').tap();
  await screen(page,'play');
  await until(page,()=>window.__AFTERWAKE__?.run?.tick>0);
  // Complete layout checks before relying on the contact's coordinates.
  await layout(page,320,568);
  await layout(page,844,390);
  await layout(page,390,844);

  const session=await page.context().newCDPSession(page);
  const touch=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  try {
    const left=await point(page,control('KeyA'),1);
    const dash=await point(page,control('Space'),2);
    // Give opening-circle test a fresh run after all layout measurements.
    await page.locator('[data-action="pause"]').tap();
    await screen(page,'pause');
    await page.locator('[data-action="retry"]').tap();
    await screen(page,'play');
    await touch('touchStart',[left]);
    await page.locator(control('KeyA')+'.pressed').waitFor();
    await until(page,()=>window.__AFTERWAKE__.inputMask===1);
    await until(page,()=>window.__AFTERWAKE__.run?.stats.seals>0,null,35000);
    const sealed=await state(page);
    assert.ok(sealed.run.score>=450 && sealed.run.stats.shattered>=3,
      'Holding one touch arrow should earn the first seal/catch');
    console.log('PASS phone touch produces first wake seal:',sealed.run.score,'points, renderer',sealed.renderer);

    // A second finger starts a dash while the first finger stays on steering.
    // Chromium creates pointer down/up for changed contacts in the active set.
    await touch('touchStart',[left,dash]);
    await page.locator(control('Space')+'.pressed').waitFor();
    await until(page,()=>window.__AFTERWAKE__.inputMask===17&&window.__AFTERWAKE__.run.players[0].dashCooldown>0);
    assert.equal(await page.locator('.touch-pad .pressed').count(),2);
    // Remove just the second contact from the current touch device's active set.
    await touch('touchMove',[{...left,x:left.x+1}]);
    await page.locator(control('Space')+'.pressed').waitFor({state:'detached'});
    await until(page,()=>window.__AFTERWAKE__.inputMask===1);
    assert.equal(await page.locator(control('KeyA')+'.pressed').count(),1);
    await touch('touchCancel');
    await page.locator('.touch-pad .pressed').waitFor({state:'detached'});
    await until(page,()=>window.__AFTERWAKE__.inputMask===0);
    console.log('PASS simultaneous turn/dash, independent release, cancel neutralizes input');

    // Rotation while a thumb is held must not resume the previous steering.
    await touch('touchStart',[left]);
    await page.locator(control('KeyA')+'.pressed').waitFor();
    await layout(page,844,390);
    await page.locator('.touch-pad .pressed').waitFor({state:'detached'});
    await until(page,()=>window.__AFTERWAKE__.inputMask===0);
    await touch('touchEnd');

    // Tap pause/resume through the actual HUD, and play again without sticky input.
    await page.locator('[data-action="pause"]').tap();
    await screen(page,'pause');
    await page.locator('[data-action="resume"]').tap();
    await screen(page,'play');
    await until(page,()=>window.__AFTERWAKE__.inputMask===0);
    const right=await point(page,control('KeyD'),3);
    await touch('touchStart',[right]);
    await until(page,()=>window.__AFTERWAKE__.inputMask===2);
    await touch('touchEnd');
    await until(page,()=>window.__AFTERWAKE__.inputMask===0);
    console.log('PASS phone layouts, rotation neutralizes held touch, tap pause/resume and new turn');
  } finally {
    await touch('touchCancel').catch(()=>{});
    await session.detach();
  }
  await page.context().close();
});
console.log('PASS mobile touch acceptance (Chromium emulation)');
