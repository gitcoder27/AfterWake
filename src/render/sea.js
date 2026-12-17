import {noiseTexture} from './horizon.js';

// The same perspective equations are used for the horizon, the polygonal
// models and the CPU projection (indicators and Canvas fallback).
const shared = `
precision highp float;
uniform vec3 eye;
uniform vec4 basis; // sin yaw, cos yaw, sin pitch, cos pitch
uniform vec2 lens; // horizontal + vertical tan half-angle
uniform float time;
uniform float calm;
uniform float contrast;
`;
const quadVS = `#version 300 es
out vec2 screen;
void main(){
  screen = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2. - 1.;
  gl_Position = vec4(screen,0.,1.);
}`;
const oceanFS = `#version 300 es
${shared}
in vec2 screen;
uniform sampler2D sky;
uniform sampler2D wind;
uniform float title;
uniform float detail;
out vec4 outColor;
const float tau = 6.283185307;
vec3 skyline(float angle, float altitude) {
  vec2 p = vec2(.5 + angle/tau, 1. - clamp(altitude * (8.0 / tau),0.,1.));
  return textureLod(sky,p,0.).rgb;
}
void main() {
  vec2 uv = screen*lens;
  float down = basis.z - basis.w*uv.y;
  float forward = basis.w + basis.z*uv.y;
  vec2 dir = basis.xy*forward + vec2(basis.y,-basis.x)*uv.x;
  float angle = atan(dir.x,dir.y);
  float norm = length(dir);
  vec3 c;
  if (down <= 0.) {
    c=skyline(angle,atan(-down,norm));
  } else {
    float d = eye.y/max(down,.0001);
    float dist=d*norm;
    vec2 p = eye.xz + dir*d;
    float farSea = 1. - smoothstep(24.,125.,dist);
    float altitude = atan(down,norm);
    float nearWater = smoothstep(.015,.63,altitude);
    float gain = mix(1.,.39,contrast);
    float speed = time*(1.-calm);
    vec2 drift = vec2(speed*.009, -speed*.018);
    float n = texture(wind,p*vec2(.036,.089)+drift).r-.5;
    float q = texture(wind,p*vec2(.115,.49)-drift.yx+n*.13).r-.5;
    float b = texture(wind,p*vec2(.009,.019)-drift*.2).r;
    float ripples = (n + .71*q) * smoothstep(0.,.039,altitude);
    float scatter = ripples * gain;
    float dx = angle - .277;
    vec3 ref=skyline(angle + scatter*.062,abs(altitude + scatter*(.16+altitude*.55)));
    // Warmth drops away well before the player's route.
    float column = 1. - smoothstep(.04,.205+altitude*.13,abs(dx+scatter*.24));
    float light = (1. - smoothstep(.01,.62,altitude))*column;
    float fresnel = (.88 - .82*smoothstep(-.05,.28,altitude))*gain;
    vec3 ink = mix(vec3(.043,.194,.295),vec3(.018,.076,.164),nearWater);
    ink += vec3(.018,.139,.155) * (b*.8 + .24 + ripples*1.25) * gain;
    ink += vec3(.026,.101,.106) * max(0.,q+1.12*n)*gain;
    c = mix(ink, ref*vec3(.98,.815,.83),fresnel);
    c += vec3(.8,.27,.105)*light*(.37+scatter*.45)*gain;
    float glint = smoothstep(.084,.155,ripples+(1.-nearWater)*.045);
    c += vec3(1.,.71,.38) * light * glint * .75 * gain;
    c += vec3(.16,.36,.36) * smoothstep(.196,.29,ripples) * farSea * gain;
    if(detail>.5) {
      float lace = texture(wind,p*vec2(.31,1.1)-drift*.7+n*.24).r;
      c += vec3(.055,.135,.15) * smoothstep(.51,.8,lace+q*.34+n*.45)*farSea*gain;
    }
    // A low-contrast submerged boulevard system shares the reveal's grid.
    vec2 city = mat2(.94868,-.31623,.31623,.94868)*p;
    vec2 lanes = abs(fract(city/vec2(7.2,5.4))-.5);
    c += vec3(.07,.29,.35)*(1.-smoothstep(.009,.026,min(lanes.x,lanes.y)))*.11*farSea;
    if(title<.5){
      float r=length(p);
      float band=smoothstep(52.5,58.,r)*(1.-smoothstep(64.,66.,r));
      float wave=fract(r*.37+speed*.64+n*.34);
      c += vec3(.021,.128,.147)*band;
      c += vec3(.14,.44,.45)*band*smoothstep(.77,1.,wave)*(.4+q);
      c += vec3(.11,.37,.43)*(1.-smoothstep(.01,.21,abs(r-64.8)));
    }
  }
  c *= 1.-dot(screen,screen)*.09;
  outColor=vec4(c,1.);
}`;
const modelVS = `#version 300 es
${shared}
layout(location=0) in vec3 pos;
layout(location=1) in vec4 tint;
layout(location=2) in vec3 effect;
out vec4 color;
out vec3 shape;
out vec2 world;
void main() {
  vec3 p=pos-eye;
  float z=dot(p.xz,basis.xy);
  float d=basis.w*z-basis.z*p.y;
  vec2 s=vec2(basis.y*p.x-basis.x*p.z, basis.z*z+basis.w*p.y)/lens;
  gl_Position = vec4(s,d*1.0005-.159,d);
  if(effect.z>2.5) gl_Position=vec4(pos.xy,0.,1.);
  color=tint;
  shape=effect;
  world=pos.xz;
}`;
const modelFS = `#version 300 es
${shared}
in vec4 color;
in vec3 shape;
in vec2 world;
out vec4 outColor;
void main(){
  vec4 c=color;
  if(shape.z>.5 && shape.z<1.5) {
    float v=clamp(1.-length(shape.xy),0.,1.);
    c.a*=v*v;
  } else if(shape.z>1.5 && shape.z<2.5) {
    // The window is real triangulated loop geometry. Both arterial and roof
    // coordinates are in basin space, so revisiting a block reveals it again.
    vec2 p=mat2(.94868,-.31623,.31623,.94868)*world;
    vec2 blocks = p / vec2(1.8,1.35);
    vec2 streets = abs(fract(blocks)-.5);
    vec2 lanes = abs(fract(blocks*.25)-.5);
    float aven = 1.-smoothstep(.014,.028,min(lanes.x,lanes.y));
    float street = 1.-smoothstep(.018,.055,min(streets.x,streets.y));
    float h = fract(sin(dot(floor(blocks+.5),vec2(3.7,94.1)))*1538.91);
    float wall = min(streets.x,streets.y);
    float roof = smoothstep(.08,.12,wall);
    float window = (1.-smoothstep(.07,.11,abs(wall-.135)))*step(.6,fract((blocks.x+blocks.y)*5.));
    float radial = abs(fract(length(world)*.24)-.5);
    float road=max(aven,1.-smoothstep(.014,.025,radial));
    vec3 base = mix(vec3(.035,.16,.213),vec3(.05,.5,.53),h*roof);
    base += vec3(.54,.52,.27)*window;
    base = mix(base,vec3(.99,.6,.215),street*.77);
    base = mix(base,vec3(1.,.91,.56),road);
    float dist=distance(world,shape.xy);
    c.rgb=base+vec3(.31,.17,.006)*exp(-1.6*abs(dist-color.r));
    c.a*=smoothstep(-.8,0.,color.r-dist);
  }
  outColor=c;
}`;

export function webGL(gl, sky) {
  const programs=[], textures=[];
  function program(vs,fs){
    const p=gl.createProgram();
    programs.push(p);
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source); gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader); gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const loc=Object.fromEntries(['eye','basis','lens','time','calm','contrast','sky','wind','title','detail'].map(name=>[name,gl.getUniformLocation(p,name)]));
    return {p,loc};
  }
  const scene=program(quadVS,oceanFS), model=program(modelVS,modelFS);
  for(const i of [0,1]){
    const tex=gl.createTexture();
    textures.push(tex);
    gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    if(i) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noiseTexture());
      gl.generateMipmap(gl.TEXTURE_2D);
    } else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sky);
  }
  const vbo=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for (const [attr,size,start] of [[0,3,0],[1,4,12],[2,3,28]]) {
    gl.vertexAttribPointer(attr,size,gl.FLOAT,false,40,start);
    gl.enableVertexAttribArray(attr);
  }
  const setup=({p,loc},cam)=>{
    gl.useProgram(p);
    gl.uniform3f(loc.eye,cam.x,cam.y,cam.z);
    gl.uniform4f(loc.basis,cam.s,cam.c,cam.sp,cam.cp);
    gl.uniform2f(loc.lens,cam.tx,cam.ty);
    gl.uniform1f(loc.time,cam.time);
    gl.uniform1f(loc.calm,+cam.reduced);
    gl.uniform1f(loc.contrast,+cam.contrast);
    gl.uniform1f(loc.title,+cam.menu);
    gl.uniform1f(loc.detail,+!cam.low);
  };
  function draw(b,offset=0,count=b.n){
    if(!count)return;
    gl.bufferData(gl.ARRAY_BUFFER,b.data,gl.STREAM_DRAW,offset,count);
    gl.drawArrays(gl.TRIANGLES,0,count/10);
  }
  return {
    paint(cam,ground,body,effects) {
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      setup(scene,cam);
      gl.uniform1i(scene.loc.sky,0); gl.uniform1i(scene.loc.wind,1);
      gl.drawArrays(gl.TRIANGLES,0,3);
      setup(model,cam);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      draw(ground);
      gl.enable(gl.DEPTH_TEST);
      if(body.pilot){
        draw(body,0,body.pilot);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        draw(body,body.pilot,body.n-body.pilot);
      } else draw(body);
      gl.disable(gl.DEPTH_TEST);
      draw(effects);
    },
    dispose() {
      for(const p of programs) gl.deleteProgram(p);
      for(const t of textures) gl.deleteTexture(t);
      gl.deleteBuffer(vbo);
    }
  };
}
