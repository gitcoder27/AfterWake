// A single, seamless cylindrical matte. The ocean samples the *same* painted
// horizon upside down: silhouettes and their glints never travel separately.
export const TAU = Math.PI * 2;
export const SUN = .277, ELEVATION = .127;
export function random(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
}
function surface(w, h) {
  const s = document.createElement('canvas');
  s.width = w; s.height = h;
  return s;
}

export function paintSky(resolution = 8192) {
  const sky = surface(resolution, resolution / 8);
  const ctx = sky.getContext('2d', {alpha: false});
  const W = 8192, H = W / 8, r = random(9311);
  const sunX = W * .5 + W * SUN / TAU, sunY = H - ELEVATION * W / TAU;
  const radius = 125;
  ctx.scale(resolution / W, resolution / W);
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function line(x1, y1, x2, y2, color, w = 1) {
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  }
  function path(points, fill) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }
  function disk(x, y, size, color, thickness=0) {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    if (thickness) {
      ctx.lineWidth = thickness; ctx.strokeStyle = color; ctx.stroke();
    } else {
      ctx.fillStyle = color; ctx.fill();
    }
  }
  function gradient(top, bottom, ...stops) {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    for (const [t, color] of stops) g.addColorStop(t, color);
    return g;
  }
  function glow(x,y,size,...stops) {
    const g = ctx.createRadialGradient(x,y,0,x,y,size);
    for (const [t,color] of stops) g.addColorStop(t,color);
    rect(x-size,y-size,size*2,size*2,g);
  }
  rect(0,0,W,H,gradient(0,H,[0,'#050f25'],[.32,'#10294b'],[.58,'#27436a'],
    [.74,'#596792'],[.87,'#ae859d'],[.965,'#df9a8e'],[1,'#ffbe85']));
  glow(sunX,sunY,1130,[0,'#ffbf6f'],[.25,'#ff9367de'],[.55,'#ff88654a'],[1,'#ff705300']);
  glow(sunX,sunY,365,[0,'#fff3af'],[.43,'#ffcf77cc'],[1,'#ff9e6d00']);

  // Faraway stars and striated banks of high cloud.
  for (let i=0;i<620;i++) {
    const x = W*r(), y = 842*r(), a = r();
    disk(x,y,.35 + 1.4*a,'rgba(255,239,208,'+(a*.65)+')');
    if (a>.93 && y>400) {
      line(x-4,y,x+4,y,'#fff8cb90'); line(x,y-7,x,y+7,'#fffece90');
    }
  }
  for (let i=0;i<200;i++) {
    const x=r()*W, y=300+r()*605, w=50+r()*490, h=1+r()*32;
    const c=(y<635?'#faa7a416':'#fcbaa332');
    path([[x-w,y+h],[x+w*.45,y-h],[x+w*.2,y-h*.32],[x+w,y-h*.65],[x+w*.42,y],[x-w*.24,y+h*.9]],c);
  }
  for (let i=0;i<58;i++) {
    const x = r()*W, y = 510+r()*445, w=120+r()*390;
    if (Math.abs(x-sunX)<360) continue;
    ctx.save(); ctx.translate(x,y); ctx.scale(w/330,.45+r()*.9);
    const cloud=[[-330,0],[-103,-10],[-84,-15],[-31,-17],[15,-37],[129,-42],[36,-27],[280,-35],[97,-18],[194,-19],[40,-9],[180,-8],[140,-6]];
    path(cloud, '#69417026'); line(-320,1,70,-6,'#ffc79170',1.3);
    rect(-190,5,100+r()*180,1.4,'#ffb28970');
    ctx.restore();
  }

  // The day-star has engraved arcs and a ragged lower rim at the waterline.
  disk(sunX,sunY,radius+12,'#ffedad90',1.4);
  disk(sunX,sunY,radius+17,'#ffe7b375',.9);
  disk(sunX,sunY,radius+60,'#ffd69465',1.2);
  disk(sunX,sunY,radius+2,'#ffe697ca');
  disk(sunX,sunY,radius,gradient(sunY-radius,sunY+radius,[0,'#fffdea'],[.62,'#fff2af'],[1,'#ffd78b']));
  for (let i=0;i<8;i++) {
    const y=sunY+58+i*8;
    rect(sunX-175-r()*100,y,370+r()*125,1+r()*3+i*.2,'#ffad7277');
  }
  for (const [dx,dy,w] of [[-310,-49,255],[74,-72,328],[-245,31,212],[33,44,320],[-264,68,341]]) {
    const x = sunX+dx, y = sunY+dy;
    path([[x,y],[x+.46*w,y-7],[x+.52*w,y-4],[x+w*.92,y-6],[x+w*.69,y-4],[x+w,y-1],[x+w*.26,y+2]],'#ffcb8abf');
    rect(x-w*.2,y+5,w,1.5,'#ffd396c0');
  }

  // Overlapping broken cliffs in the irradiated haze.
  for (let layer=0; layer<3; layer++) {
    let prev=H-64;
    const color = ['#86608366','#79577996','#41466c9c'][layer];
    for (let x=0;x<W;) {
      const step = r()*98+18, d = Math.min(1,Math.abs(x-sunX)/750);
      const height=18 + (d*.92+.08) * (80+50*Math.sin(x*.012+layer)+r()*62) * (1-.22*layer);
      const y=H-height;
      path([[x,H],[x,prev],[x+step,y],[x+step,H]],color);
      prev=y; x+=step;
    }
  }

  // Bellwater: long aqueducts with pointed arches and terrace roofs, chimney
  // clusters, clock needles. No free-floating window lights in the play field.
  function bridge(x,y,w,n,color) {
    for(let i=0;i<n;i++){
      const a=x+i*w;
      ctx.fillStyle=color;
      ctx.beginPath(); ctx.moveTo(a,y); ctx.lineTo(a+w,y); ctx.lineTo(a+w,H);
      ctx.lineTo(a+w-4,H); ctx.lineTo(a+w-4,y+w*.72);
      ctx.quadraticCurveTo(a+w-5,y+w*.3,a+w*.5,y+7);
      ctx.quadraticCurveTo(a+5,y+w*.3,a+4,y+w*.72);
      ctx.lineTo(a+4,H);ctx.lineTo(a,H);ctx.fill();
      rect(a,y-1,w,2,'#ffba8170'); rect(a-1,y-4,4,4,color);
    }
  }
  function building(x, base, w, h, color, lights) {
    const y=base-h, mid=x+w*.5;
    rect(x,y,w,h,color);
    rect(x+w*.16,y-h*.1,w*.68,h*.11,color);
    if(h>58){
      const tip=y-12-r()*h*.28;
      path([[x+w*.15,y-h*.1],[mid,tip],[x+w*.85,y-h*.1]],color);
      line(mid,tip+1,mid,tip-5-r()*22,color,1.5);
      if(w>18) {
        rect(x-1,y+4,w+2,2,color);
        rect(x-1,y+3,w+2,1.2,'#ffc48773');
      }
    }
    rect(x<sunX?x+w-1:x,y,1,h,'#ffba7982');
    if(lights && w>8) {
      for(let j=5;j<h-7;j+=9) for(let i=3;i<w-3;i+=6){
        if(r()<.49) rect(x+i,y+j,1.6,r()*3+1, r()<.4?'#ffca92d1':'#ffb48479');
      }
    }
  }
  for(let i=0;i<2;i++) {
    for(let x=0;x<W;) {
      const d=Math.min(1,Math.abs(x-sunX)/350), w=4+r()*28;
      const h=(.19+.81*d)*(9+r()**2*90)*(1-.36*i);
      building(x,H,w,h,i?'#414164':'#905c74',i===1); x+=w*.72+r()*12;
    }
  }
  bridge(sunX-684,H-86,56,9,'#393755');
  bridge(sunX-114,H-40,45,11,'#524460');
  bridge(sunX+434,H-107,66,10,'#2a314f');
  for (let j=0; j<16; j++) {
    const x=j*W/16 + r()*320;
    if(Math.abs(x-sunX)<700)continue;
    bridge(x,H-69,45,7,'#272c50');
  }
  for(let x=0;x<W;) {
    const h=4+r()*15 + Math.max(0, Math.sin(x*.017)*r()**1.5*92) * Math.min(1,Math.abs(x-sunX)/380);
    const w=6+r()*39;
    building(x,H,w,h,'#222b47',true); x+=w+r()*39;
  }
  // Clock spire. The off-centre dial counterbalances the much larger sun.
  function spire(x, scale, dir = 1) {
    const rock='#1d2540', side='#333254', gold='#ffca83', lit='#ffd986';
    ctx.save(); ctx.translate(x,H); ctx.scale(dir*scale,scale);
    for(const m of [-1,1]){
      ctx.save(); ctx.scale(m,1);
      path([[36,-123],[65,-57],[81,-47],[89,0],[28,0]], rock);
      rect(60,-73,8,74,rock); rect(63,-115,2,48,rock);
      rect(41,-82,5,70,side);
      rect(47,-76,3,70,'#f5916b');
      ctx.restore();
    }
    path([[-48,0],[-35,-236],[35,-236],[48,0]],rock);
    path([[-34,-234],[-15,-221],[-23,0],[-45,0]],side);
    rect(-42,-218,84,8,rock); rect(-44,-148,88,7,rock);
    rect(-46,-140,92,1.5,gold); rect(-40,-215,80,1.3,gold);
    for (const s of [-1,1]){
      rect(s*33-4,-222,8,137,rock);
      rect(s*36-2,-248,4,32,rock);
      rect(s*36,-276,1.4,56,rock);
      rect(s*37.5,-224,1.1,140,'#ffa77999');
      rect(s*23-1,-136,3,94,'#f1a169aa');
    }
    rect(-26,-249,52,28,rock);
    path([[-31,-247],[0,-338],[31,-247]],rock);
    path([[-17,-247],[0,-334],[3,-247]],side);
    rect(-1,-367,2,40,rock);
    disk(0,-362,3,gold);
    disk(0,-300,22,'#ffe09c',1.8);
    line(-5,-338,5,-338,lit,2);
    for(let i=0;i<6;i++)rect(-19+i*7,-241,2,11,gold);
    for(let i=0;i<5;i++)rect(-14+i*7,-115,2,68,'#e08d6ead');
    for (const [y,w] of [[-250,65],[-228,80],[-134,76],[-89,90],[-53,98],[-39,105]]) {
      rect(-w*.5,y,w,4,rock); rect(-w*.5,y,w,1,'#ecad78');
    }
    glow(0,-182,67,[0,'#ff9951af'],[.55,'#ff995157'],[1,'#ff934600']);
    disk(0,-182,30,gold,1);
    disk(0,-182,26,lit,1.5);
    disk(0,-182,23,'#ffdf92');
    disk(0,-182,19,'#472f48');
    for(let i=0;i<12;i++){
      ctx.save();ctx.translate(0,-182);ctx.rotate(i*TAU/12);
      rect(-1,-22,2,6,rock);rect(-.7,-17,1.4,3,lit);ctx.restore();
    }
    line(0,-182,-11,-190,lit,2.6); line(0,-182,8,-196,lit,2);
    disk(0,-182,3,lit);
    ctx.restore();
  }
  spire(sunX+241,.84);
  spire(sunX-428,.52,-1);
  spire(sunX-1380,.69);
  spire(sunX+2830,.85);
  spire(sunX-3040,.91,-1);
  // A few nearly still silhouettes for scale.
  for(let i=0;i<18;i++){
    const x=sunX-356+i*17+r()*82, y=sunY-45-r()*46+Math.sin(i*.49)*29, w=2+r()*6;
    path([[x-w,y-w*.45],[x-w*.3,y-w*.3],[x,y],[x+w*.5,y-w*.57],[x+w,y-w*.6],[x,y+w*.33]],'#513d55');
  }
  rect(0,H-4,W,4,'#222c47');
  return sky;
}

// Packed, tileable waves. Smooth noise is generated once, never per pixel on
// the CPU. The shader uses a second, wind-stretched octave for fine glints.
export function noiseTexture() {
  const N = 256, rng = random(7612), data = new Uint8Array(N*N);
  for (let size=8;size<=128;size*=2) {
    const cells=Float32Array.from({length:size*size},rng);
    const amp = 114 * Math.pow(.59,Math.log2(size/8));
    const sample=(x,y)=>cells[(x%size)+(y%size)*size];
    for(let j=0;j<N;j++)for(let i=0;i<N;i++) {
      const x=i/N*size, y=j/N*size, ix=Math.floor(x),iy=Math.floor(y);
      const u=x-ix, v=y-iy, t=u*u*(3-2*u), k=v*v*(3-2*v);
      const a=sample(ix,iy)*(1-t)+sample(ix+1,iy)*t;
      const b=sample(ix,iy+1)*(1-t)+sample(ix+1,iy+1)*t;
      data[j*N+i] += amp*(a*(1-k)+b*k);
    }
  }
  return data;
}
