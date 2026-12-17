import {TAU, SUN} from './horizon.js';

export const clamp = (x,a,b)=>Math.max(a,Math.min(b,x));
const diff = (a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const ease=(value,target,k,dt)=>value+(target-value)*(1-Math.exp(-k*dt));

// The board banks in its own coordinate system. Camera yaw is allowed to
// lag, and parks entirely during a carve; it never feeds back to steering.
export class Chase {
  constructor(){this.reset();}
  reset(){
    this.yaw=null;
    this.turning=0; this.straight=0; this.carve=0; this.bank=0;
    this.lock=false; this.pitch=0; this.pull=0;
  }
  update(player,run,options,aspect) {
    const {menu=false,reducedMotion,highContrast,dt=1/60}=options;
    const reduced=Boolean(reducedMotion);
    const {x=0,z=0,heading=0}=player;
    const delta=clamp(dt,1/240,.075);
    if(this.menu!==menu || this.id!==player.id || run.tick<this.tick || this.seed!==run.seed) this.reset();
    this.id=player.id; this.tick=run.tick; this.seed=run.seed;
    this.time=Number.isFinite(run.time)?run.time:run.tick/60;
    this.contrast=Boolean(highContrast);this.reduced=reduced;this.menu=Boolean(menu);
    const tall=clamp((1.15-aspect)*1.5,0,1);
    this.ty=menu?.526:.56+.077*tall;
    this.tx=this.ty*aspect;
    if(menu) {
      // Set the sun behind the rider's shoulder, leave the left to the UI.
      this.yaw=SUN-Math.atan(this.tx*(.345-.12*tall))+(reduced?0:.017*Math.sin(this.time*.17));
      this.pitch=.129-.092*tall;
      this.bank=-.18;
      this.s=Math.sin(this.yaw);this.c=Math.cos(this.yaw);
      this.sp=Math.sin(this.pitch);this.cp=Math.cos(this.pitch);
      const depth=7.4+4.15*tall;
      const left=(.353-.21*tall)*depth*this.tx;
      const up=(-.395+.18*tall)*depth*this.ty;
      const f=this.cp*depth+this.sp*up;
      this.x=x-this.s*f-this.c*left;
      this.z=z-this.c*f+this.s*left;
      this.y=this.sp*depth-this.cp*up+.24;
      return;
    }
    const fresh=this.yaw===null;
    if(fresh){this.yaw=heading; this.prev=heading; this.stareX=x; this.stareZ=z;}
    const turn=diff(heading,this.prev);
    const steering=Math.abs(turn)>.0008 || player.speed && ((player.prevBits&3)===1||(player.prevBits&3)===2);
    if(steering){
      this.turning+=delta;this.straight=0;
      if(this.turning>.158)this.lock=true;
    } else {
      this.straight+=delta;
      if(this.straight>.07)this.turning=0;
      if(this.straight>.33)this.lock=false;
    }
    const maxYaw=(reduced?.91:1.56)*delta;
    if(!this.lock) this.yaw+=clamp(diff(heading,this.yaw)*(1-Math.exp(-delta*5)),-maxYaw,maxYaw);
    this.bank=ease(this.bank,clamp(turn/delta,-2.3,2.3)*.166,12,delta);
    this.prev=heading;
    // Remain high while realigning after a reversal, so "forward" never
    // takes the rider out of the near end of the view.
    const yawError=Math.abs(diff(heading,this.yaw));
    const framing=this.lock?1:clamp((yawError-.16)*.93,0,1);
    this.carve=ease(this.carve,framing,framing>this.carve?3.6:2.6,delta);
    const blend=reduced?1:this.carve;
    const radius=clamp((player.speed||12)/2.09,3,8);
    const bank=Math.sign(this.bank);
    const weight=blend*(reduced?.13:.48);
    const centerX=x+Math.cos(heading)*radius*weight*bank;
    const centerZ=z-Math.sin(heading)*radius*weight*bank;
    this.stareX=ease(this.stareX,centerX,5,delta);
    this.stareZ=ease(this.stareZ,centerZ,5,delta);
    const aimX=x+(this.stareX-x)*blend, aimZ=z+(this.stareZ-z)*blend;
    this.pitch=.298 + blend*.60 + tall*.082;
    const cameraY=(10.4+blend*8.3)*(1+tall*.21);
    this.s=Math.sin(this.yaw);this.c=Math.cos(this.yaw);
    this.sp=Math.sin(this.pitch);this.cp=Math.cos(this.pitch);
    const forward=cameraY/Math.tan(this.pitch+Math.atan(this.ty*(.277-.156*blend)));
    this.x=aimX-this.s*forward;
    this.y=cameraY;
    this.z=aimZ-this.c*forward;
  }
  project(x,y,z) {
    x-=this.x; y-=this.y; z-=this.z;
    const forward=this.s*x+this.c*z;
    const d=forward*this.cp-this.sp*y;
    return [(this.c*x-this.s*z)/(this.tx*d),(forward*this.sp+y*this.cp)/(this.ty*d),d];
  }
}

// One contiguous stream per depth layer. Hard ceilings bound memory, even
// through a 4-rider simultaneous capture. The last layer reserves the cues.
export class Batch {
  constructor(triangles){this.data=new Float32Array(triangles*30);this.n=0;}
  v(p,col,a,u=0,v=0,effect=0){
    let i=this.n; const data=this.data;
    data[i++]=p[0];data[i++]=p[1];data[i++]=p[2];
    data[i++]=((col>>16)&255)/255;data[i++]=((col>>8)&255)/255;
    data[i++]=(col&255)/255;data[i++]=a;
    data[i++]=u;data[i++]=v;data[i++]=effect;
    this.n=i;
  }
  tri(a,b,c,col,opacity=1,mode=0) {
    if(this.n+30>this.data.length)return;
    this.v(a,col,opacity,0,0,mode); this.v(b,col,opacity,0,0,mode); this.v(c,col,opacity,0,0,mode);
  }
  quad(a,b,c,d,col,opacity=1) {
    this.tri(a,b,c,col,opacity); this.tri(c,d,a,col,opacity);
  }
  city(a,b,c,x,z,radius,alpha) {
    if(this.n+30>this.data.length)return;
    for(const p of [a,b,c]) {
      this.v(p,0xffdb78,alpha,x,z,2);
      this.data[this.n-7]=radius;
    }
  }
  line(a,b,width,col,opacity=1){
    const dx=b[0]-a[0], dz=b[2]-a[2], k=.5*width/Math.max(.0001,Math.sqrt(dx*dx+dz*dz));
    const x=dz*k,z=-dx*k;
    this.quad([a[0]-x,a[1],a[2]-z],[a[0]+x,a[1],a[2]+z],
      [b[0]+x,b[1],b[2]+z],[b[0]-x,b[1],b[2]-z],col,opacity);
  }
  arc(x,z,r,w,col,a=1,start=0,end=TAU,n=30,y=.026) {
    const inner=r-w*.5,outer=r+w*.5;
    let prevA,prevB;
    for(let i=0;i<=n;i++){
      const t=start+(end-start)*i/n,u=Math.cos(t),v=Math.sin(t);
      const A=[x+u*inner,y,z+v*inner], B=[x+u*outer,y,z+v*outer];
      if(i)this.quad(prevA,prevB,B,A,col,a);
      prevA=A;prevB=B;
    }
  }
  halo(x,y,z,rx,rz,color,alpha){
    if(this.n+60>this.data.length)return;
    const a=[x-rx,y,z-rz], b=[x+rx,y,z-rz], c=[x+rx,y,z+rz], d=[x-rx,y,z+rz];
    this.v(a,color,alpha,-1,-1,1);this.v(b,color,alpha,1,-1,1);this.v(c,color,alpha,1,1,1);
    this.v(c,color,alpha,1,1,1);this.v(d,color,alpha,-1,1,1);this.v(a,color,alpha,-1,-1,1);
  }
}
