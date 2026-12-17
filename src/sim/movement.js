import {personalSeal} from './geometry.js';

const RAD=Math.PI/21600, SIZE=43200;
const sin=new Int16Array(SIZE);
for (let i=0;i<SIZE;i++) sin[i]=Math.round(32767*Math.sin(i*RAD));
const index = n => ((n%SIZE)+SIZE)%SIZE;
const TICK_SCALE=60*32767;
export function sample(p,tick) {
  return {x:p.x,z:p.z,tick,turn:p.turn};
}
export const steering = bits => ((bits>>1)&1)-(bits&1);
export const pace = bits => ((bits>>2)&1)-((bits>>3)&1);
export function move(p,bits,tick) {
  const steer=steering(bits),speed=pace(bits);
  const fire=!!((bits&16) && !(p.prevBits&16) && tick>=p.ready);
  if (fire) {p.ready=tick+144;p.dashEnd=tick+15;}
  p.prevBits=bits;
  const dash=tick<p.dashEnd;
  const v=dash?22:speed>0?16:speed<0?9:12;
  let delta=steer*(dash?240:240-speed*60);
  const h=Math.round(p.heading/RAD);
  const r2=p.x*p.x+p.z*p.z;
  if (r2>=53*53) {
    const dx=sin[index(h)]/32767,dz=sin[index(h+10800)]/32767;
    const radius=Math.sqrt(r2),outward=(dx*p.x+dz*p.z)/radius;
    if (outward>=-0.32) {
      if (!p.lip) {
        const side=dx*p.z-dz*p.x;
        p.lip=Math.abs(side)<0.15?(steer || 1):Math.sign(side);
      }
      // Latch one turn direction so opposing steering cannot make the
      // current flicker, even during an outward dash.
      if (radius>=56 || outward>0) {
        const weight=Math.min(1,(radius-53)/3);
        delta=2*Math.round((delta*(1-weight)+360*p.lip*weight)/2);
      }
    } else p.lip=0;
  } else p.lip=0;
  const mid=index(h+delta/2);
  p.rx+=v*256*sin[mid];
  p.rz+=v*256*sin[index(mid+10800)];
  const sx=Math.trunc(p.rx/TICK_SCALE),sz=Math.trunc(p.rz/TICK_SCALE);
  p.rx-=sx*TICK_SCALE;p.rz-=sz*TICK_SCALE;
  p.x+=sx/256;p.z+=sz/256;
  p.turn+=delta/120;
  p.heading=(index(h+delta+21600)-21600)*RAD;
  p.speed=v;
  p.dashing=Math.max(0,p.dashEnd-tick)/60;
  p.dashCooldown=Math.max(0,p.ready-tick)/60;
  p.trail.push(sample(p,tick));
  while (p.trail[0].tick<tick-240) p.trail.shift();
  return fire;
}

// This is advisory only. Simulate the same stroke without adding any live
// wake or awarding a catch. Re-evaluate on changed controls or every 4 ticks.
export function forecast(p,bits,tick) {
  const n=p.trail.length;
  if (n<25) return null;
  const projected={...p,trail:p.trail.slice()};
  for (let i=1;i<=27;i++) {
    move(projected,bits,tick+i);
    const seal=personalSeal(projected.trail);
    if (seal) return {x:seal.cut.x,z:seal.cut.z,tick:tick+i};
  }
  return null;
}
