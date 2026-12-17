// Local-only Playwright harness. Does not use a developer's running server or profile.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {access, mkdir} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {chromium} from 'playwright-core';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = fileURLToPath(new URL('artifacts/', import.meta.url));
const host = '127.0.0.1';
const port = Number(process.env.AW_PORT || 44751);
const origin = `http://${host}:${port}`;
export const {values: options} = parseArgs({options: {
  capture:{type:'boolean'}, finish:{type:'boolean'}, static:{type:'boolean'}, file:{type:'string'},
  solo:{type:'boolean'}, coop:{type:'boolean'}, canvas:{type:'boolean'}, seats:{type:'string'},
}});
assert.ok(['2','3','4'].includes(options.seats??'2'), 'Use 2, 3 or 4 for --seats');
assert.ok(!(options.file && options.static), 'Use either --file or --static');
assert.ok(!(options.coop || options.seats) || !(options.solo || options.file || options.static),
  '--coop requires the private room server');
export const online = !options.file && !options.static;
const entry = new URL(options.file ? pathToFileURL(resolve(options.file)) : origin);
entry.searchParams.set('debug','1');

async function serve() {
  if (options.file) {
    await access(fileURLToPath(entry));
    return () => {};
  }
  // Fail fast on a port collision rather than touching someone else's room.
  const probe = createServer();
  probe.listen(port,host);
  await once(probe,'listening');
  await new Promise(done => probe.close(done));
  await access(resolve(root,'dist/index.html')).catch(() => assert.fail('Run npm run build first'));
  if (options.static) {
    const {preview} = await import('vite');
    const server = await preview({root, preview:{host,port,strictPort:true,open:false}});
    return () => server.close();
  }

  const child = spawn(process.execPath, ['server/index.js'], {
    cwd:root, env:{...process.env,HOST:host,PORT:String(port),PUBLIC_ORIGIN:''}, stdio:'inherit',
  });
  const stop = () => { if (child.exitCode === null) child.kill(); };
  process.on('exit',stop);
  try {
    for (let i=0; i<100; i++) {
      if (child.exitCode !== null) break;
      const status = await fetch(origin+'/healthz',{signal:AbortSignal.timeout(500)})
        .then(r => r.ok && r.json()).catch(() => null);
      if (status?.afterwake) return stop;
      await sleep(100);
    }
    assert.fail('The local room service did not start');
  } catch (e) {
    stop();
    throw e;
  }
}

export async function shot(page, name) {
  if (!options.capture) return;
  await mkdir(out,{recursive:true});
  await page.screenshot({path:resolve(out,name+'.png'), timeout:45000});
}

// RAF intervals are browser scheduling samples, not a physical display/GPU benchmark.
export async function sampleFrames(page, duration = 3000) {
  return page.evaluate(ms => new Promise((resolve,reject) => {
    const samples = [];
    const startTick = window.__AFTERWAKE__?.run?.tick ?? 0;
    const timer = setTimeout(() => reject(new Error('Live view stopped drawing')),ms+12000);
    let start, previous;
    function frame(t) {
      if (start == null) start = t;
      if (previous != null) samples.push(t - previous);
      previous = t;
      if (t-start < ms) return requestAnimationFrame(frame);
      clearTimeout(timer);
      samples.sort((a,b) => a-b);
      const p = pct => Number(samples[Math.ceil(samples.length*pct)-1].toFixed(2));
      resolve({
        intervals:samples.length, wallMs:Math.round(t-start), medianMs:p(.5), p95Ms:p(.95),
        viewport:[innerWidth,innerHeight],
        tickDelta:window.__AFTERWAKE__.run.tick-startTick,
        canvases:[...document.querySelectorAll('canvas')].filter(c => c.clientWidth)
          .map(c => [c.width,c.height]),
      });
    }
    requestAnimationFrame(frame);
  }),duration);
}

export async function withGame(test) {
  const stop = await serve();
  let browser;
  const errors = [];
  try {
    const software = process.env.AW_SWIFTSHADER === '1';
    browser = await chromium.launch({
      executablePath:process.env.BROWSER_PATH || undefined,
      headless:true,
      args:options.canvas?['--disable-webgl']:software ? ['--use-gl=angle','--use-angle=swiftshader','--enable-webgl',
        '--ignore-gpu-blocklist','--enable-unsafe-swiftshader'] : [],
    });
    const probe = await browser.newPage();
    console.log('Browser:',browser.version(),'GPU:',await probe.evaluate(() => {
      const gl=document.createElement('canvas').getContext('webgl2');
      const info=gl?.getExtension('WEBGL_debug_renderer_info');
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
        : gl ? gl.getParameter(gl.RENDERER) : 'WebGL2 unavailable';
    }));
    await probe.close();

    async function open(label, config = {}, invite) {
      const context = await browser.newContext({
        viewport:{width:960,height:540},offline:Boolean(options.file), ...config,
      });
      await context.route(/^https?:/, route => {
        if (!options.file && new URL(route.request().url()).origin === origin) return route.continue();
        errors.push(`${label}: non-local request`);
        return route.abort();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', err => errors.push(`${label}: ${err.stack || err}`));
      page.on('console', msg => {
        if (msg.type() === 'error') errors.push(`${label}: ${msg.text()}`);
      });
      page.on('crash', () => errors.push(`${label}: crashed`));
      page.on('websocket', ws => {
        if (!online || new URL(ws.url()).host !== new URL(origin).host)
          errors.push(`${label}: unexpected socket`);
      });
      const start = Date.now();
      const target = new URL(invite || entry);
      if (invite) {
        assert.ok(online && target.origin===origin,'Unexpected invite origin');
        target.searchParams.set('debug','1');
      }
      await page.goto(target.href,{waitUntil:'domcontentloaded'});
      const screen = invite ? 'rooms' : 'menu';
      await page.locator('#game-ui[data-screen='+screen+']').waitFor();
      console.log(label,screen,'loaded in',Date.now()-start,'ms');
      return page;
    }
    await test(open);
    assert.deepEqual(errors, [], 'No script, renderer or network errors expected');
  } catch (e) {
    for (const context of browser?.contexts() || []) {
      for (const page of context.pages()) {
        if (page.isClosed()) continue;
        const text = await page.locator('body').innerText({timeout:3000}).catch(() => '');
        console.error('Last screen:',text.slice(0,800));
        await shot(page,'failure-'+browser.contexts().indexOf(context)).catch(()=>{});
      }
    }
    if (errors.length) console.error(errors.slice(0,4));
    throw e;
  } finally {
    await browser?.close();
    await stop();
  }
}
