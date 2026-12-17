import {TAU} from './horizon.js';
import {clamp} from './view.js';

export const COLORS={ink:0x041424,glass:0x172947,mint:0x48efdb,white:0xeafff5,amber:0xffdb78,red:0xff805f};
const {ink,glass,mint,white,amber,red}=COLORS;
export const friendColor=id=>[0xb5aaff,0xeea7e2,0x9cc5ff,0xffce94][(id||0)%4];
const wave=(t,speed,phase)=>Math.sin(t*speed+phase);

// A tiny local modelling space: u is starboard, v height, w toward the bow.
// No sprite orientation changes when the camera parks or a rider turns back.
function at(entity,lift,bank=0,scale=1){
  const h=entity.heading||0, s=Math.sin(h), c=Math.cos(h), b=Math.sin(bank), k=Math.cos(bank);
  const {x,z}=entity;
  return (u,v,w)=>{
    const lateral=(u*k+v*b)*scale;
    return [x+c*lateral+s*w*scale,lift+(v*k-u*b)*scale,z-s*lateral+c*w*scale];
  };
}

// Thin, tapered beams in the actor's local plane. Used only on the rider.
function limb(batch,a,b,ra,rb,light,shade) {
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const ls=Math.max(.0001,Math.hypot(dx,dy,dz));
  const h=Math.hypot(dx,dz);
  const x=h>.00001?dz/h:1, z=h>.00001?-dx/h:0;
  const px=dy*z/ls, py=(dz*x-dx*z)/ls, pz=-dy*x/ls;
  function joint(p,r,k) {
    const u=r*Math.cos(k*TAU/5),v=r*Math.sin(k*TAU/5);
    return [p[0]+x*u+px*v,p[1]+py*v,p[2]+z*u+pz*v];
  }
  let a0=joint(a,ra,0),b0=joint(b,rb,0);
  for(let i=1;i<=5;i++){
    const a1=joint(a,ra,i), b1=joint(b,rb,i);
    batch.quad(a0,a1,b1,b0,i<3?light:shade);
    a0=a1;b0=b1;
  }
}

// Moonfoil: twin trailing blades, porcelain deck, hooded pilot, split silk
// streamer. The high-contrast main sail remains triangular even at distance.
export function rider(cam,ground,body,fx,p,local) {
  if(p.connected===false)return;
  const {x,z}=p;
  const color=local?(cam.contrast?0x99fff8:mint):friendColor(p.id);
  if(p.knocked) {
    const turn=-Math.PI*.5;
    ground.arc(x,z,1.56,.24,ink,.84);
    ground.arc(x,z,1.56,.14,amber,.95,turn,turn+TAU*clamp((p.respawn||0)/6,0,1),52);
    ground.arc(x,z,.95,.085,white,.88);
    ground.line([x-.54,.05,z],[x+.54,.05,z],.25,white);
    ground.line([x,.05,z-.54],[x,.05,z+.54],.25,white);
    return;
  }
  const t=cam.reduced?0:cam.time;
  const dash=p.dashing>0, ready=!p.dashCooldown;
  const trim=ready||dash?color:0x40748c;
  const accent=local?0xffad66:color;
  const bank=local?cam.bank:0;
  const hover=.29+.035*wave(t,5.2,1)+.022*wave(t,8.2,5);
  const m=at(p,hover,bank,cam.menu?1.15:1);
  const flat=at(p,.035);
  ground.halo(x,.002,z,2.35,2.35,ink,.91);
  ground.halo(x,.01,z,dash?3:1.77,dash?3.65:2.2,color,dash?.95:.53);
  // A mirrored, compressed keel grounds the glider in the water plane.
  ground.tri(flat(0,0,1.8),flat(-.89,0,-1.48),flat(.89,0,-1.48),ink,.48);
  if(!cam.menu && (p.safe>0 || p.shell || dash)) {
    const c=p.shell?amber:color;
    for(let i=0;i<5;i++) {
      const a=TAU*i/5+t*.45;
      ground.arc(x,z,1.65,.108,c,.74,a,a+.88,10);
    }
  }
  const nose=m(0,.09,1.81),spine=m(0,.26,.27),saddle=m(0,.16,-.72),keel=m(0,-.15,-1.07);
  for(const sign of [-1,1]){
    const pnt=(u,v,w)=>m(sign*u,v,w);
    const wing=pnt(.65,.015,-.86),tip=pnt(.74,.21,-1.56),front=pnt(.35,0,.6);
    const edge=pnt(.77,-.017,-.96),barb=pnt(.95,.033,-1.48),end=pnt(.28,.04,-1.09);
    body.tri(nose,front,spine,sign===1?white:0xc3ebed);
    body.tri(nose,front,keel,0x3e6683);
    body.tri(front,wing,spine,sign===1?0x98c8da:0xf1fffe);
    body.tri(front,wing,keel,0x234465);
    body.tri(front,barb,edge,accent);
    body.tri(front,edge,wing,trim);
    body.tri(wing,barb,tip,0x5f90a7);
    body.tri(wing,tip,end,white);
    body.tri(tip,pnt(.45,.05,-.54),end,trim);
    body.tri(wing,end,spine,0x43627b);
    body.tri(end,saddle,spine,glass);
    body.tri(saddle,end,keel,0x1b3956);
    body.tri(keel,end,tip,0x477b98);
    body.tri(wing,pnt(.48,.16,-.11),tip,white);
    body.tri(pnt(.42,.07,-.7),tip,pnt(.64,.38,-1.37),color);
    body.tri(pnt(.63,.27,-1.43),pnt(.52,.17,-.92),tip,white);
    body.tri(pnt(.34,.08,.52),pnt(.45,.076,.17),pnt(.16,.17,.87),accent);
    // Vent strips stay readable when the rider faces the camera.
    body.tri(pnt(.06,.21,.96),pnt(.15,.21,.69),pnt(.025,.15,1.59),color);
    const a=flat(.51*sign,.012,-1.17), b=flat(.95*sign,.015,-2.45);
    ground.tri(a,b,flat(.23*sign,0,-1.6),color,.64);
    ground.line(a,b,.075,white,.87);
    if(!cam.reduced){
      const count=cam.low?11:(cam.menu?61:24);
      for(let i=0;i<count;i++) {
        const s=(i*.618+t*(1.9+(i%7)*.142))%1;
        const r=(Math.sin(i*70+sign)*.5+.5);
        const u=sign*(.52+s*(.21+1.62*r));
        const w=-.85-s*((dash?4.5:2.6)+r);
        const drop=.04+Math.sin(s*Math.PI)*(r*.36+.12);
        const span=.011+r*.037;
        fx.tri(flat(u-span,drop,w),flat(u+span,drop,w),flat(u+sign*.06,drop-.03,w-.16-r*.11),i%3?white:color,(1-s)*.86);
      }
    }
  }
  body.tri(m(-.145,.16,.8),m(.145,.16,.8),nose,white);
  // Pilot, seated in a low sprint. Facets on the hood catch the sunset.
  const lean=bank*.75;
  const hip=m(0,.46,-.26), chest=m(lean,.87,.063);
  for(const sign of [-1,1]) {
    const knee=m(.29*sign,.39,.13),boot=m(.22*sign,.19,-.48);
    limb(body,hip,knee,.132,.098,0x325371,glass);
    limb(body,knee,boot,.105,.083,ink,0x263f62);
    const shoulder=m(lean+.205*sign,.846,.066);
    const elbow=m(lean+.36*sign,.625,.09);
    const grip=m(.254*sign,.464,.445);
    limb(body,shoulder,elbow,.12,.092,white,0x71a0b7);
    limb(body,elbow,grip,.086,.066,glass,0x335274);
    limb(body,grip,m(.13*sign,.46,.45),.072,.06,accent,ink);
  }
  limb(body,hip,chest,.18,.255,0x365479,glass);
  body.tri(m(lean-.19,.88,-.14),m(lean+.19,.88,-.14),m(0,.45,-.445),white);
  body.tri(m(lean-.11,.9,-.159),m(lean+.11,.9,-.159),m(0,.59,-.399),color);
  const hood=m(lean,1.303,.096),neck=m(lean,.898,.126);
  let prev,upper;
  for(let i=0;i<=9;i++) {
    const angle=i*TAU/9;
    const ux=Math.sin(angle),uz=Math.cos(angle);
    const p0=m(lean+.219*ux,.946,.104+.199*uz);
    const p1=m(lean+.204*ux,1.159,.115+.209*uz);
    if(i) {
      const lit=i<5;
      body.tri(upper,p1,hood,lit?0xfffae4:white);
      body.quad(prev,p0,p1,upper,Math.abs(i-5)>2?ink:lit?0x8facbf:0xb3dce0);
      body.tri(prev,p0,neck,glass);
    }
    prev=p0;upper=p1;
  }
  limb(body,m(lean,.913,.09),m(lean,.989,.106),.247,.242,accent,0xed734a);
  for(const sign of [-1,1]){
    let a=m(lean,.95,-.05), b=m(lean-.15,.99,-.04);
    for(let i=1;i<=9;i++) {
      const f=i/9, dx=lean-(cam.menu?.81:.29)*f+sign*.095*f+.137*f*wave(t,5,-f*6);
      const dz=-.15-f*(sign===1?1.73:1.24);
      const dy=.961-.32*f+.122*wave(t,7,-f*5)*f+.12*sign*f;
      const c=m(dx,dy,dz),d=m(dx-.19*(1-f),dy+.112*(1-f),dz);
      body.quad(a,b,d,c,sign===1?(i<5?accent:0xff8150):0xf26240);
      a=c;b=d;
    }
  }
  if(!cam.menu) {
    const a=flat(0,.02,2.34),b=flat(-.36,.02,1.86),c=flat(.36,.02,1.86);
    fx.tri(a,b,c,ink,.91);
    fx.tri(flat(0,.03,2.22),flat(-.24,.03,1.91),flat(.24,.03,1.91),white);
  }
}

// Opaque, folded wings with a dark leading edge and one bright heart. Models
// use a small fixed face count; the shadow and warning are separate layers.
export function ray(cam,ground,body,fx,e,isBoss=false) {
  const {x,z}=e;
  const t=cam.reduced?0:cam.time;
  const needle=e.type==='needle',shepherd=e.type==='shepherd', boss=isBoss||e.type==='boss';
  const seed=typeof e.id==='number'?e.id:Math.round(x*3+z*9);
  const phase=t*(boss?1.72:3.61)+seed*2.63;
  const flap=(cam.reduced?0:Math.sin(phase))*(boss?.19:.25);
  const scale=boss?3.25:shepherd?1.45:needle?1.07:cam.menu?1.1:1;
  const hover=boss?1.76:.49+.118*Math.sin(phase+.79);
  const m=at(e,hover,boss?0:.08*Math.sin(phase*.42),scale);
  const flat=at(e,.032);
  const lead=needle?1.55:boss?1.07:.93;
  const span=needle?.6:boss?1.55:shepherd?1.4:1.12;
  const back=needle?-.91:shepherd?-.81:-.71;
  const tone=boss?amber:needle?0xff9466:shepherd?0xffb45c:0xff745b;
  const top=boss?0x234468:needle?0x942c5b:shepherd?0x72517e:0x824363;
  const edge=boss?0x93ebfe:needle?0xffbe77:0xff9881;
  ground.halo(x,.012,z,span*scale*1.5,1.54*scale,0x020618,.83);
  ground.tri(flat(0,0,.88*scale),flat(-span*scale,0,-.56*scale),flat(span*scale,0,-.56*scale),ink,.42);
  if(!boss) {
    ground.halo(x,.016,z,.88,.87,tone,.59);
    ground.arc(x,z,.32,.076,tone,.94,0,TAU,11);
  }
  if(e.phase==='warn'||e.phase==='charge') {
    const length=e.phase==='charge'?Math.max(.2,(needle?24:11)*(e.remaining||0)):(needle?30:11);
    const f=e.phase==='charge'?1:clamp(1-(e.remaining||0)/1.3,.06,1);
    const w=needle?.97:.75;
    ground.line(flat(0,0,0),flat(0,0,length),w*2,tone,.116+.12*f);
    for(let j=0;j<length;j+=1.85) for(const sign of [-1,1]) {
      ground.line(flat(sign*w,0,j),flat(sign*w,0,Math.min(length,j+1.04)),.096,tone,.94);
      ground.tri(flat(sign*w,0,j),flat(sign*w*.5,0,j+.42),flat(sign*w,0,j+.75),tone,.85);
    }
    ground.line(flat(0,0,0),flat(0,0,length*f),.118,0xffd393,.96);
  }
  const nose=m(0,.048,lead), peak=m(0,.308,-.036),tail=m(0,.021,back), belly=m(0,-.112,.13);
  for(const sign of [-1,1]) {
    const p=(u,v,w)=>m(sign*u,v,w);
    const knuckle=p(span*.46,.208+flap*.31,.284);
    const tip=p(span,.06+flap,needle?-.62:-.411);
    const hook=p(span*.49,.084+flap*.32,back);
    const inside=p(.164,.085,back*.49);
    const joint=p(.279,.064,.022);
    body.tri(nose,peak,knuckle,sign===1?edge:tone);
    body.tri(peak,joint,knuckle,sign===1?0x6d4d78:top);
    body.tri(knuckle,joint,tip,top);
    body.tri(joint,hook,tip,0x302947);
    body.tri(knuckle,nose,belly,glass);
    body.tri(inside,joint,peak,sign===1?0x463359:0x5c4367);
    body.tri(inside,hook,joint,0x272240);
    body.tri(inside,tail,peak,tone);
    body.tri(peak,inside,belly,glass);
    body.tri(p(span*.44,.216+flap*.31,.304),tip,p(span*.51,.185+flap*.28,.104),tone);
    body.tri(p(span*.78,.079+flap*.81,-.302),tip,hook,edge);
    if(shepherd||boss) {
      const spur=p(span*.76,.125+flap*.47,-1.04);
      body.tri(hook,tip,spur,glass);
      body.tri(inside,hook,spur,tone);
      body.tri(nose,knuckle,p(.39,.33,.258),edge);
    }
    const thread=p((needle?.34:.096)+.087*Math.sin(phase),.21+.108*Math.sin(phase+.8),-1.54);
    body.tri(inside,tail,thread,sign===1?edge:top);
    body.tri(p(.098,.28,.123),nose,peak,ink);
  }
  body.tri(m(0,.354,.33),m(-.101,.338,-.045),m(.101,.338,-.045),0xffecac);
  if(boss) {
    const color=e.active?amber:0xb3a8d1;
    fx.arc(x,z,1.71,.265,ink,.97,0,TAU,46,.01);
    fx.arc(x,z,1.71,.11,color,e.active?1:.58,0,TAU,46,.01);
    fx.arc(x,z,1.28,.085,color,.94,0,TAU,40,.01);
    fx.halo(x,.04,z,1.74,1.74,amber,e.active?.99:.32);
    fx.tri(flat(0,.03,.67),flat(-.45,.03,-.12),flat(.45,.03,-.12),color);
    fx.tri(flat(0,.03,-.67),flat(-.45,.03,-.12),flat(.45,.03,-.12),white);
    for(let i=0;i<3;i++){
      const start=i*TAU/3;
      fx.arc(x,z,2.13,.147,i<e.hits?white:color,.95,start+.07,start+TAU/3-.07,20,.01);
    }
  }
}
