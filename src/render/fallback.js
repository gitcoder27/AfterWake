import {TAU,SUN,random} from './horizon.js';

// The no-GPU path projects the very same actor, tell and wake triangles.
// The water is a painted, lower-detail approximation; no game state changes.
export function canvas2D(canvas,sky) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const rng=random(433), ripples=Array.from({length:540},()=>[rng(),rng(),rng(),rng()]);
  const lut=new Map();
  function hex(n){
    if(!lut.has(n))lut.set(n,'#'+n.toString(16).padStart(6,'0'));
    return lut.get(n);
  }
  function backdrop(cam,w,h) {
    const horizon=h*.5*(1-cam.sp/(cam.cp*cam.ty));
    const pixels=h*.5/(cam.ty*cam.cp);
    const center=w*.5-Math.atan2(cam.s,cam.c)*pixels;
    const sw=TAU*pixels,sh=sw/8;
    ctx.fillStyle='#0e2035';ctx.fillRect(0,0,w,h);
    if(horizon>0) {
      for(let i=-1;i<=1;i++){
        const x=center+sw*(i-.5);
        ctx.drawImage(sky,x,horizon-sh,sw,sh);
      }
    }
    const grad=ctx.createLinearGradient(0,Math.max(0,horizon),0,h);
    grad.addColorStop(0,horizon>0?'#98747d':'#164358');
    grad.addColorStop(.18,'#18516a'); grad.addColorStop(.67,'#0c344d'); grad.addColorStop(1,'#071e35');
    ctx.fillStyle=grad;ctx.fillRect(0,horizon,w,h-horizon);
    const time=cam.reduced?0:cam.time;
    if(horizon>0) {
      ctx.save();
      ctx.translate(0,horizon);ctx.scale(1,-1);
      const depth=h*.31, strips=68;
      for(let j=0;j<strips;j++){
        const u=j/strips,dy=depth/strips;
        const offset=Math.sin(time*2.5+j*j)*u*27;
        ctx.globalAlpha=.75*(1-u)*(1-u);
        const row=sky.height*dy/(sh*.81);
        for(let i=-1;i<=1;i++){
          const left=center+sw*(i-.5)+offset;
          if(left>w||left+sw<0)continue;
          ctx.drawImage(sky,0,sky.height-(j+1)*row,sky.width,row,left,-(j+1)*dy,sw,dy+.4);
        }
      }
      ctx.restore();
    }
    const sun=(SUN-cam.yaw+1.5*TAU)%TAU-.5*TAU;
    const sunX=w*.5+sun*pixels;
    for(const [u,v,j,k] of ripples) {
      const x=((u+cam.x*.011+time*.003)%1+1)%1*w;
      const f=((v+cam.z*.012+time*.014)%1+1)%1;
      const y=Math.max(horizon,0)+(h-Math.max(0,horizon))*f*f;
      const hot=horizon>0&&Math.abs(x-sunX)<h*(.095+j*.092)&&f<.7;
      ctx.fillStyle=hot?'#ffd496':'#9ffff3';
      ctx.globalAlpha=hot?.28+j*.52:.012+j*.154;
      ctx.fillRect(x,y,h*(.005+.075*k),.62+f*j*1.75);
    }
    ctx.globalAlpha=1;
  }
  function paint(cam,ground,body,fx) {
    const w=canvas.width,h=canvas.height;
    backdrop(cam,w,h);
    function drawLayer(batch,depth) {
      const d=batch.data;
      const tris=[];
      let windowPath=null,windowAlpha=0,x0=64,x1=-64,z0=64,z1=-64;
      // Group adjacent triangulated faces under one city clip. Project
      // streets from world positions so a second visit shows the same blocks.
      function streets(){
        if(!windowPath)return;
        ctx.save();ctx.clip(windowPath);ctx.globalAlpha=windowAlpha;
        ctx.fillStyle='#08495d';ctx.fillRect(0,0,w,h);
        for(let axis=0;axis<2;axis++) {
          const first=Math.floor(axis?x0:z0)-1,last=Math.ceil(axis?x1:z1);
          const from=Math.floor(axis?z0:x0)-1,to=Math.ceil(axis?z1:x1)+1;
          for(let i=first;i<=last;i++){
            const at=(j)=>{
              const u=(axis?i+.5:j)*1.8, v=(axis?j:i+.5)*1.35;
              const [x,y,d]=cam.project(.94868*u-.31623*v,.03,.31623*u+.94868*v);
              return d>.1?[(x+1)*w*.5,(1-y)*h*.5]:null;
            };
            const path=new Path2D();let started=false;
            for(let j=from;j<=to;j++){
              const q=at(j);
              if(!q || Math.abs(q[0])>w*3 || Math.abs(q[1])>h*3)continue;
              if(started)path.lineTo(...q);else path.moveTo(...q);
              started=true;
            }
            const artery=(i+2)%4===0;
            ctx.strokeStyle=artery?'#ffe78e':'#ed9a5f';
            ctx.lineWidth=artery?3.2:1.3;ctx.stroke(path);
            ctx.strokeStyle='#b9ede0';ctx.lineWidth=.9;
            ctx.setLineDash([2,4]);ctx.translate(4,4);ctx.stroke(path);ctx.translate(-4,-4);ctx.setLineDash([]);
          }
        }
        ctx.restore();windowPath=null;x0=z0=64;x1=z1=-64;
      }
      for(let i=0;i<batch.n;i+=30) {
        const mode=d[i+9];
        if(windowPath && mode!==2)streets();
        function vertex(j){
          const [x,y,z]=mode>2.5?[d[j],d[j+1],1]:cam.project(d[j],d[j+1],d[j+2]);
          return [(x+1)*w*.5,(1-y)*h*.5,z];
        }
        const a=vertex(i),b=vertex(i+10),c=vertex(i+20);
        if(Math.min(a[2],b[2],c[2])<.02||
          Math.max(a[0],b[0],c[0])<0||Math.min(a[0],b[0],c[0])>w||
          Math.max(a[1],b[1],c[1])<0||Math.min(a[1],b[1],c[1])>h)continue;
        if(mode===2){
          windowPath??=new Path2D();windowAlpha=d[i+6];
          for(let j=i;j<i+30;j+=10){
            const u=(.94868*d[j]+.31623*d[j+2])/1.8;
            const v=(-.31623*d[j]+.94868*d[j+2])/1.35;
            x0=Math.min(x0,u);x1=Math.max(x1,u);z0=Math.min(z0,v);z1=Math.max(z1,v);
          }
          windowPath.moveTo(a[0],a[1]);windowPath.lineTo(b[0],b[1]);windowPath.lineTo(c[0],c[1]);windowPath.closePath();
          continue;
        }
        const color=Math.round(255*d[i+3])*65536+Math.round(255*d[i+4])*256+Math.round(255*d[i+5]);
        const record={a,b,c,alpha:d[i+6],color:hex(color),mode,z:a[2]+b[2]+c[2]};
        if(depth)tris.push(record);else draw(record);
      }
      streets();
      if(depth) {
        tris.sort((a,b)=>b.z-a.z);
        for(const item of tris)draw(item);
      }
    }
    function draw({a,b,c,mode,color,alpha}) {
      if(mode===1) {
        // Pairs of halo triangles share the diagonal corners.
        if(a[0]>c[0])return;
        const x=(a[0]+c[0])*.5,y=(a[1]+c[1])*.5,r=Math.max(.1,Math.hypot(a[0]-c[0],a[1]-c[1])*.45);
        const glow=ctx.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,color);glow.addColorStop(1,color+'00');
        ctx.fillStyle=glow;ctx.globalAlpha=alpha*.69;
        ctx.fillRect(x-r,y-r,r*2,r*2);return;
      }
      ctx.globalAlpha=alpha;
      ctx.fillStyle=color;
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.fill();
    }
    drawLayer(ground,false);drawLayer(body,true);drawLayer(fx,false);
    ctx.globalAlpha=1;
  }
  return {paint,dispose(){}};
}
