import {ShapeUtils,Vector2} from 'three';
import {TAU} from './horizon.js';
import {clamp} from './view.js';
import {COLORS,friendColor} from './actors.js';
const {ink,mint,amber,white,red}=COLORS;

export function wake(cam,g,p,tick,local) {
  const line=p.trail;
  if(!line || line.length<2 || p.knocked || p.connected===false)return;
  const base=local?mint:friendColor(p.id);
  const edge=local?white:0xf4ddff;
  const scale=(cam.menu?1.22:1)*(cam.contrast?1.23:1);
  const now=cam.menu?line.at(-1).tick:tick;
  const stride=cam.menu||!cam.low?1:2;
  let prev=null;
  function strip(a,b,c,d,color,alpha){g.quad(a,b,c,d,color,alpha);}
  for(let i=0;i<line.length;) {
    const k=line[i], past=line[Math.max(i-1,0)],next=line[Math.min(line.length-1,i+1)];
    const age=now-(k.tick??(now-line.length+i));
    const dx=next.x-past.x,dz=next.z-past.z;
    const size=scale*clamp((240-age)/17,.07,1)/Math.max(.0001,Math.hypot(dx,dz));
    const u=dz*size,v=-dx*size;
    const at=(w)=>[k.x+u*w,.022,k.z+v*w];
    const mature=age>=48, width=mature?.205:.128;
    const rim=width+.065;
    const row=[at(-.77),at(.77),at(-rim),at(rim),at(-width),at(width),at(-.076),at(.076),at(-.033),at(.033)];
    if(prev) {
      const band=(a,b,c,alpha)=>strip(prev[a],row[a],row[b],prev[b],c,alpha);
      if(!cam.low)band(0,1,base,.088);
      band(2,3,ink,.87);
      band(4,5,base,local?.97:.83);
      if(mature)band(6,7,ink,.76);
      else band(8,9,edge,.79);
      if(!local&&Math.floor((k.tick||i)/7)%2===0)band(5,3,edge,.94);
    }
    prev=row;
    if(i===line.length-1)break;
    i=Math.min(i+stride,line.length-1);
  }
  if(p.join && local) {
    const {x,z}=p.join, start=cam.reduced?0:cam.time*.95;
    g.arc(x,z,.85,.24,ink,.94);
    for(let j=0;j<2;j++){
      const a=start+j*Math.PI;
      g.arc(x,z,.85,.119,amber,1,a+.23,a+Math.PI-.23,16);
      const c=Math.cos(a),s=Math.sin(a);
      g.tri([x+.46*c,.03,z+.46*s],[x+.9*c-.17*s,.03,z+.9*s+.17*c],[x+.9*c+.17*s,.03,z+.9*s-.17*c],white);
    }
  }
}

export function anchors(run,g) {
  for(const {x,z,at,bt} of run.anchors||[]) {
    const remaining=clamp(1-(run.tick-Math.min(at,bt))/240,.01,1);
    g.arc(x,z,.95,.21,ink,.84);
    g.arc(x,z,.95,.113,amber,.95,-1.57,TAU*remaining-1.57,28);
    for(const s of [-1,1]) {
      g.line([x+s*.58,.03,z-.33],[x+s*.28,.03,z],.1,white);
      g.line([x+s*.28,.03,z],[x+s*.58,.03,z+.33],.1,white);
    }
  }
}

const point=p=>[p.x,.028,p.z];
function trace(g,ring,width,color,opacity){
  let prev=ring.at(-1);
  for(const q of ring) {g.line(prev,q,width,color,opacity);prev=q;}
}

// Confirmed events carry actual world-space polygons. No convex hull or
// proximity estimate is ever substituted, even for a concave pocket.
export class Captures {
  constructor(){this.list=[];this.seen=new Set();}
  update(events,run,cam) {
    if(this.seed!==run.seed||this.tick>run.tick||cam.menu!==this.menu){
      this.list=[];this.seen.clear();
    }
    this.seed=run.seed;this.tick=run.tick;this.menu=cam.menu;
    for(const e of events){
      if(!['seal','echo','hit','dash','revive','lastLight','boss'].includes(e.type))continue;
      if(e.id!=null&&this.seen.has(e.id))continue;
      if(e.id!=null)this.seen.add(e.id);
      if(this.seen.size>192)this.seen.delete(this.seen.values().next().value);
      const item={event:e,t:run.time,life:e.type==='dash'?.26:e.polygon?.length?.685:.52};
      if(e.polygon?.length>=3) {
        const poly=e.polygon.slice(0,512);
        item.ring=poly.map(point);
        item.faces=ShapeUtils.triangulateShape(poly.map(v=>new Vector2(v.x,v.z)),[]);
        item.cx=poly.reduce((s,v)=>s+v.x,0)/poly.length;
        item.cz=poly.reduce((s,v)=>s+v.z,0)/poly.length;
        item.maxR=Math.max(...poly.map(v=>Math.hypot(v.x-item.cx,v.z-item.cz)))+1;
      }
      this.list.push(item);
    }
    if(this.list.length>16)this.list.splice(0,this.list.length-16);
  }
  draw(cam,g,fx) {
    let maskCount=0,shards=cam.low?60:148;
    for(let i=this.list.length-1;i>=0;i--){
      const item=this.list[i];
      const {event:e,t,life,ring,cx,cz,faces,maxR}=item;
      const elapsed=Math.max(0,cam.time-t),f=elapsed/life;
      if(f>1) {this.list.splice(i,1);continue;}
      const alpha=clamp((1-f)*2.85,0,1);
      if(ring) {
        const lit=e.count||e.boss;
        const color=lit?amber:e.stitch?0xc3aaff:mint;
        if(lit && maskCount++ < (cam.low?1:2)){
          const reach=cam.reduced?maxR:maxR*clamp((elapsed-.045)/.152,0,1);
          for(const [a,b,c] of faces) g.city(ring[a],ring[b],ring[c],cx,cz,reach,alpha*(cam.reduced?.47:.98));
        }
        trace(g,ring,lit?.62:.22,color,.18*alpha);
        trace(g,ring,lit?.21:.105,color,alpha);
        if(lit)trace(g,ring,.067,white,alpha);
        if(cam.reduced||!lit)continue;
        for(const p of e.targets||[]){
          if(p.bonus) {
            let near=ring[0],dist=Infinity;
            for(const v of ring) {
              const d=(v[0]-p.x)**2+(v[2]-p.z)**2;
              if(d<dist) {near=v;dist=d;}
            }
            g.line(near,point(p),.14,amber,alpha);
          }
          fx.halo(p.x,.14,p.z,2.49,2.49,amber,.75*alpha);
          const u=clamp((elapsed-.066)*1.88,0,1);
          for(let j=0;j<10&&shards>0;j++,shards--) {
            const a=j*2.4+(p.id||0)*.71;
            const c=Math.cos(a), s=Math.sin(a),r=.17+u*(1.8+.77*c);
            const x=p.x+c*r,z=p.z+s*r,h=.42+u*(1-u)*(4+j%4*1.5)-u*.3;
            const side=(1-u)*.29;
            fx.tri([x,h+side*1.4,z],[x-side*s,h-side,z+side*c],[x+side*(s+c),h+.02,z+side*(s-c)],j%3===0?white:j%3===1?amber:0xff8155,alpha);
          }
        }
      } else if(e.type!=='boss'||e.hit) {
        const color=e.type==='hit'?red:e.type==='dash'?mint:amber;
        g.arc(e.x,e.z,cam.reduced?1.55:.8+f*2.52,.19-f*.08,color,1-f,0,TAU,38);
        g.halo(e.x,.016,e.z,2.68,2.68,color,(1-f)*.44);
      }
    }
  }
}

// A quiet, static bracket on a nearby visible, non-attacking Skate. This
// changes neither ray motion nor any scoring/geometry on either renderer.
export function catchTarget(cam,enemies,player){
  let chosen=null,nearest=22*22;
  for(const e of enemies){
    if(e.type!=='skate'||e.phase!=='swim')continue;
    const dist=(e.x-player.x)**2+(e.z-player.z)**2;
    if(dist>=nearest)continue;
    const [x,y,d]=cam.project(e.x,.33,e.z);
    if(d<=.2||Math.abs(x)>.80||Math.abs(y)>.72)continue;
    chosen=e;nearest=dist;
  }
  return chosen;
}
export function catchMarker(cam,fx,enemies,player){
  const e=catchTarget(cam,enemies,player);
  if(!e)return;
  for(let i=0;i<4;i++){
    const a=i*TAU/4+.18;
    fx.arc(e.x,e.z,2.1,.27,ink,.95,a,a+1.08,12,.10);
    fx.arc(e.x,e.z,2.1,.13,white,1,a,a+1.08,12,.12);
  }
}

export function indicators(cam,fx,enemies,player,boss){
  const list=[];
  const collect=(e,isBoss)=>{
    const [x,y,d]=cam.project(e.x,.19,e.z);
    if(d>0&&Math.abs(x)<.95&&Math.abs(y)<.88)return;
    const u=x*Math.sign(d), v=y*Math.sign(d);
    const n=Math.max(Math.abs(u)/.89,Math.abs(v)/.77,.01);
    const dist=(e.x-player.x)**2+(e.z-player.z)**2;
    if(isBoss||dist<1050)list.push({x:u/n,y:v/n,dist:isBoss?-1:dist,color:isBoss?amber:red,isBoss});
  };
  for(const e of enemies) if(e.phase==='warn'||e.phase==='charge')collect(e,false);
  if(boss?.active)collect(boss,true);
  list.sort((a,b)=>a.dist-b.dist);
  const drawn=[];
  for(const item of list){
    const {x,y,color,isBoss}=item;
    if(drawn.some(q=>(x-q.x)**2+(y-q.y)**2<.025))continue;
    drawn.push(item);
    const ratio=cam.ty/cam.tx;
    const dir=Math.atan2(y*ratio,x);
    const u=Math.cos(dir),v=Math.sin(dir);
    const at=(a,b)=>[x+(u*a-v*b)*ratio,y+(v*a+u*b),0];
    fx.tri(at(.053,0),at(-.031,.043),at(-.031,-.043),ink,.95,3);
    fx.tri(at(.039,0),at(-.02,.026),at(-.02,-.026),color,1,3);
    if(isBoss)fx.tri(at(-.046,0),at(-.024,.021),at(-.024,-.021),white,1,3);
    if(drawn.length===3)break;
  }
}
