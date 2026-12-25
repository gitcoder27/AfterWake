import {paintSky,TAU} from './horizon.js';
import {Chase,Batch} from './view.js';
import {webGL} from './sea.js';
import {canvas2D} from './fallback.js';
import {ray,rider} from './actors.js';
import {anchors,Captures,catchMarker,indicators,wake} from './wake.js';

export function createRenderer(canvas,{onAvailability=()=>{}}={}) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'});
  const sky=paintSky(gl&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=8192?8192:4096);
  const cam=new Chase(), captures=new Captures();
  const ground=new Batch(30000),body=new Batch(8500),fx=new Batch(3500);
  let engine=gl?webGL(gl,sky):canvas2D(canvas,sky);
  let stop=false, lost=false;
  function suspend(event){
    event.preventDefault();
    if(stop||lost)return;
    lost=true;
    onAvailability(false);
  }
  function restore(){
    if(stop||!lost)return;
    // Do not tell the game restoration succeeded until its GPU resources exist.
    try{engine=webGL(gl,sky)}catch{return}
    lost=false;
    onAvailability(true);
  }
  canvas.addEventListener('webglcontextlost',suspend);
  canvas.addEventListener('webglcontextrestored',restore);
  let slow=0,fast=0,automaticLow=false,budget=1650000;
  function draw(run,options={}) {
    if(stop || lost || !run?.players?.length)return;
    const {dt=1/60,quality='auto',playerId=0,events=[]}=options;
    if(dt>.023){slow++;fast=0;}else if(dt<.019){fast++;slow=Math.max(0,slow-1);}
    // Fall back faster than we climb. The small floor is reserved for
    // sustained stalls, e.g. browsers running WebGL on a software rasterizer.
    if(slow>12){
      automaticLow=true;
      budget=budget>850000?850000:dt>.042?Math.max(300000,Math.floor(budget*.66)):budget;
      slow=0;
    }
    if(fast>240){
      budget=Math.min(1650000,Math.round(budget*1.45));
      automaticLow=budget<1650000;fast=0;
    }
    const player=run.players.find(p=>p.id===playerId) || run.players[0];
    const width=canvas.clientWidth||innerWidth, height=canvas.clientHeight||innerHeight;
    cam.low=!gl||quality==='low'||(quality==='auto'&&automaticLow);
    const pixels=!gl?850000:quality==='low'?650000:quality==='high'?2800000:budget;
    const ratio=Math.min(window.devicePixelRatio||1,Math.sqrt(pixels/(width*height)));
    const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    cam.update(player,run,options,w/h);
    ground.n=body.n=fx.n=0;
    captures.update(events,run,cam);
    captures.draw(cam,ground,fx);
    if(!cam.menu) {
      if(!gl)ground.arc(0,0,64,.48,0x88fff2,.7,0,TAU,140,.024);
      anchors(run,ground);
    }
    for(const p of run.players)wake(cam,ground,p,run.tick,p.id===player.id);
    for(const e of run.enemies||[]) {
      const [x,y,d]=cam.project(e.x,.33,e.z);
      if(e.phase!=='warn'&&e.phase!=='charge'&&(d<.2||Math.abs(x)>1.17+3/d||Math.abs(y)>1.17+3/d))continue;
      ray(cam,ground,body,fx,e);
    }
    if(run.boss&&run.boss.phase!=='rest')ray(cam,ground,body,fx,run.boss,true);
    // Keep teammates and the pilot legible when crossing a huge boss wing.
    body.pilot=run.boss?body.n:0;
    for(const p of run.players)rider(cam,ground,body,fx,p,p.id===player.id);
    if(!cam.menu&&options.markCatch)catchMarker(cam,fx,run.enemies||[],player);
    if(!cam.menu)indicators(cam,fx,run.enemies||[],player,run.boss);
    engine.paint(cam,ground,body,fx);
  }
  function dispose() {
    stop=true;
    canvas.removeEventListener('webglcontextlost',suspend);
    canvas.removeEventListener('webglcontextrestored',restore);
    engine.dispose();
    sky.width=1;sky.height=1;
  }
  return {draw,dispose,backend:gl?'WebGL 2':'Canvas 2D'};
}
