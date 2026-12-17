// The sea is flat: x,z are metres. Always test the actual swept movement,
// never a simplified renderer ribbon. All sample times are simulation ticks.
const EPS = 1e-8;
const cross = (u,v,w) => (v.x-u.x)*(w.z-u.z)-(v.z-u.z)*(w.x-u.x);
const sq = n => n*n;
export const dist2 = (a,b) => sq(a.x-b.x)+sq(a.z-b.z);
const clamp = n => Math.max(0,Math.min(1,n));
const mix = (a,b,t) => a+(b-a)*t;
const lerp = (a,b,t) => ({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)});
const snap = n => Math.round(n*256)/256;
const point = p => ({x:snap(p.x),z:snap(p.z)});
const inBounds = (p,a,b) => (p.x-a.x)*(p.x-b.x)<=EPS && (p.z-a.z)*(p.z-b.z)<=EPS;
function nearBoxes(a,b,c,d,gap) {
  return !(Math.max(a.x,b.x)+gap<Math.min(c.x,d.x) ||
    Math.max(c.x,d.x)+gap<Math.min(a.x,b.x) ||
    Math.max(a.z,b.z)+gap<Math.min(c.z,d.z) ||
    Math.max(c.z,d.z)+gap<Math.min(a.z,b.z));
}
function touches(a,b,c,d) {
  const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),y=cross(c,d,b);
  return (u*v<0 && w*y<0) || (Math.abs(u)<EPS && inBounds(c,a,b)) ||
    (Math.abs(v)<EPS && inBounds(d,a,b)) || (Math.abs(w)<EPS && inBounds(a,c,d)) ||
    (Math.abs(y)<EPS && inBounds(b,c,d));
}

// Return an actual simple ring, with no repeated closing vertex. Reject
// crossings, backtracking, coincident non-neighbours, and sub-16m² pockets.
export function ring(vertices) {
  const points=[];
  for (const v of vertices) {
    const p=point(v);
    if (!points.length || dist2(p,points.at(-1))>EPS) points.push(p);
  }
  if (points.length>1 && dist2(points[0],points.at(-1))<EPS) points.pop();
  let area=0;
  const n=points.length;
  if (n<3) return null;
  for (let i=0;i<n;i++) {
    const a=points[i],b=points[(i+1)%n],c=points[(i+2)%n];
    if (Math.abs(cross(a,b,c))<EPS && !inBounds(b,a,c)) return null;
    area+=a.x*b.z-b.x*a.z;
  }
  if (Math.abs(area)<32-EPS) return null;
  for (let i=0;i<n;i++) {
    const a=points[i],b=points[(i+1)%n];
    for (let j=i+2;j<n;j++) {
      if (i===0 && j===n-1) continue;
      const c=points[j],d=points[(j+1)%n];
      if (nearBoxes(a,b,c,d,0) && touches(a,b,c,d)) return null;
    }
  }
  return points;
}
export function contains(poly,p) {
  let inside=false;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[j],b=poly[i];
    if (Math.abs(cross(a,b,p))<EPS && inBounds(p,a,b)) return true;
    if ((a.z>p.z)!==(b.z>p.z) && p.x<a.x+(b.x-a.x)*(p.z-a.z)/(b.z-a.z)) inside=!inside;
  }
  return inside;
}
function projection(p,a,b) {
  return clamp(((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/(dist2(a,b)||1));
}
export function distanceToEdge(p,a,b) {
  return dist2(p,lerp(a,b,projection(p,a,b)));
}
export function perimeterDistance2(poly,p) {
  let nearest=Infinity;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    nearest=Math.min(nearest,distanceToEdge(p,poly[j],poly[i]));
  }
  return nearest;
}

// For an exact vertex, all four incident rays must alternate ownership.
// Defer a moving endpoint by one step to tell a crossing from a touch.
function alternate(o,a,b,c,d) {
  const rays=[a,b,c,d].map((p,i)=>({side:i>>1,dir:Math.atan2(p.z-o.z,p.x-o.x)}))
    .sort((a,b)=>a.dir-b.dir);
  for (let i=0;i<4;i++) {
    const r=rays[i],s=rays[(i+1)%4];
    if (r.side===s.side || Math.abs(Math.cos(r.dir-s.dir)-1)<EPS) return false;
  }
  return true;
}
function intersection(A,i,B,j) {
  const a=A[i-1],b=A[i],c=B[j-1],d=B[j];
  const den=(b.x-a.x)*(d.z-c.z)-(b.z-a.z)*(d.x-c.x);
  if (Math.abs(den)<EPS) return null;
  const s=cross(a,c,d)/den,t=-cross(a,b,c)/den;
  if (s<=EPS || t<=EPS || s>1+EPS || t>1+EPS) return null;
  const p=lerp(a,b,s);
  if (s>=1-EPS || t>=1-EPS) {
    const outA=s>=1-EPS?A[i+1]:b,outB=t>=1-EPS?B[j+1]:d;
    if (!outA || !outB || !alternate(p,a,outA,c,outB)) return null;
  }
  return {...point(p),at:mix(a.tick,b.tick,s),bt:mix(c.tick,d.tick,t),
    confirmed:Math.max(A[i+(s>=1-EPS?1:0)].tick,B[j+(t>=1-EPS?1:0)].tick)};
}
function nearest(a,b,c,d) {
  let best=null;
  for (const [s,t] of [[0,projection(a,c,d)],[1,projection(b,c,d)],
    [projection(c,a,b),0],[projection(d,a,b),1]]) {
    const head=lerp(a,b,s),tail=lerp(c,d,t),gap=dist2(head,tail);
    if (gap<=1+EPS && (!best || best.gap>gap)) {
      best={gap,head,tail,at:mix(a.tick,b.tick,s),bt:mix(c.tick,d.tick,t)};
    }
  }
  return best;
}
const between = (trail,from,to) => trail.filter(p=>p.tick>from+EPS && p.tick<to-EPS);

export function personalSeal(trail,assist=true) {
  const n=trail.length-1;
  if (n<2 || trail[n].tick-trail[0].tick<48) return null;
  const exact=[],near=[];
  let unconfirmed=false;
  for (let i=n;i>=n-1;i--) {
    const a=trail[i-1],b=trail[i];
    for (let j=1;j<i-1 && b.tick-trail[j-1].tick>=48-EPS;j++) {
      const c=trail[j-1],d=trail[j];
      if (!nearBoxes(a,b,c,d,assist?1:0)) continue;
      if (nearBoxes(a,b,c,d,0) && touches(a,b,c,d)) {
        const q=intersection(trail,i,trail,j);
        if (q && q.confirmed===trail[n].tick && q.at-q.bt>=48-EPS) {
          exact.push({...q,head:q,tail:q,gap:0});
        } else if (i===n && !(j===1 && Math.abs((b.turn??0)-(c.turn??0))>=300)) {
          unconfirmed=true;
        }
      }
      if (!assist || i!==n) continue;
      const dot=((b.x-a.x)*(d.x-c.x)+(b.z-a.z)*(d.z-c.z)) /
        (Math.sqrt(dist2(a,b)*dist2(c,d))||1);
      if (dot < -0.90630779 || (dot > 0.90630779 && Math.abs((b.turn??0)-(c.turn??0))<300)) continue;
      const q=nearest(a,b,c,d);
      if (q && q.at-q.bt>=48-EPS) near.push(q);
    }
  }
  const ordered=(a,b)=>a.gap-b.gap || a.at-b.at || b.bt-a.bt;
  const candidates=exact.sort(ordered);
  if (!unconfirmed) candidates.push(...near.sort(ordered));
  for (const q of candidates) {
    const polygon=ring([q.tail,...between(trail,q.bt,q.at),q.head]);
    if (polygon) return {polygon,cut:{...point(q.head),tick:q.at},assisted:!q.confirmed};
  }
  return null;
}

function firstCrossing(A,B,cut) {
  let first=null;
  const now=A.at(-1).tick;
  // At least one of the riders must have just crossed or left a vertex.
  for (let i=1;i<A.length;i++) {
    const j0=i>=A.length-2?1:Math.max(1,B.length-2);
    for (let j=j0;j<B.length;j++) {
      if (!nearBoxes(A[i-1],A[i],B[j-1],B[j],0)) continue;
      const q=intersection(A,i,B,j);
      if (!q || q.confirmed!==now || (cut && (q.at<=cut.at || q.bt<=cut.bt))) continue;
      if (!first || Math.max(q.at,q.bt)<Math.max(first.at,first.bt)) first=q;
    }
  }
  return first;
}

// A Stitch spends only this pair's opening, never either rider's trail.
// Call for a stable ascending pair after excluding any personal cuts.
export function stitch(run,a,b) {
  const A=a.trail,B=b.trail;
  const same=p=>p.a===a.id && p.b===b.id;
  const cut=run.cutoffs.find(same);
  if (cut?.locked) {
    if (dist2(a,cut)<=4 || dist2(b,cut)<=4) return null;
    cut.locked=false;
  }
  let p=run.anchors.find(same);
  if (p && (p.at<A[0].tick || p.bt<B[0].tick)) {
    run.anchors.splice(run.anchors.indexOf(p),1);
    p=null;
  }
  const q=firstCrossing(A,B,cut);
  if (!q) return null;
  q.a=a.id; q.b=b.id;
  if (!p) {
    run.anchors.push(q);
    return null;
  }
  if (q.at<=p.at || q.bt<=p.bt) return null;
  const i=run.anchors.indexOf(p);
  if (q.at-p.at>=48 && q.bt-p.bt>=48 && dist2(p,q)>4) {
    const polygon=ring([p,...between(A,p.at,q.at),q,...between(B,p.bt,q.bt).reverse()]);
    if (polygon) {
      run.anchors.splice(i,1);
      if (cut) run.cutoffs.splice(run.cutoffs.indexOf(cut),1);
      run.cutoffs.push({...q,locked:true});
      return {polygon,stitch:true,playerId:q.bt>q.at?b.id:a.id,
        partnerId:q.bt>q.at?a.id:b.id,cut:q};
    }
  }
  run.anchors[i]=q;
  return null;
}
