// Perspective ribbon field. A second pass samples the same field below the shoreline.
function makeScene(canvas,lite){
 const g=canvas.getContext('webgl2',{alpha:true,antialias:false})
 if(!g)return null
 function program(v,f){
   let p=g.createProgram()
   for(let [type,src] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
     let s=g.createShader(type);g.shaderSource(s,'#version 300 es\nprecision highp float;\nuniform vec4 a,b,weather,cue;uniform vec4 waves[4];\n'+src)
     g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
     g.attachShader(p,s)
   }
   g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
   return p
 }
 // Revolve a tapered shaft and pommel around the aiming axis.
 const baton=program(`
 out vec3 normal;
 out float lengthwise;
 void main(){
   float s=float(gl_InstanceID);
   float u=float(gl_VertexID%2);
   float theta=float(gl_VertexID/2)*6.2831853/24.;
   float aspect=a.z;
   vec2 dir=normalize(vec2(max(.28*min(1.,aspect),(.94-a.x)*aspect),1.04-a.y));
   vec2 side=vec2(-dir.y,dir.x);
   float stem=.41*min(1.,aspect);
   float d=s<.5?stem*u:stem+(s-1.+u)*.05;
   float radius=s<.5?mix(.00096,.0027,u):.0085+.0018*sin(min(1.,(d-stem)*4.)*3.14159);
   float z=1./(1.+d*.77);
   vec2 p=vec2(a.x,a.y)+vec2(1./aspect,1.)*(dir*d+side*cos(theta)*radius/z);
   gl_Position=vec4((2.*p.x-1.)*z,(1.-2.*p.y)*z,.001*sin(theta)*z,z);
   normal=vec3(side*cos(theta),sin(theta));lengthwise=d-stem;
 }`,`
 in vec3 normal;in float lengthwise;out vec4 color;
 void main(){
   if(normal.z<0.)discard;
   vec3 N=normalize(normal);
   float d=lengthwise;
   vec3 pigment=d<0.?vec3(.54,.57,.59):vec3(.049,.042,.036);
   float key=max(0.,dot(N,normalize(vec3(.3,-.7,.63))));
   vec3 c=pigment*(.19+key*.69)+pow(key,24.)*vec3(.056,.072,.084);
   c+=vec3(.01,.05,.04)*max(0.,-N.y)*a.w;
   color=vec4(c,1.);
 }`)
 // Each sheet wraps around the lake. Altitude is nearly constant; changing
 // distance, perspective and overlapping folds create the moving lower edge.
 const curtain=program(`
 uniform vec2 view;
 out vec3 uv;
 out float incidence;
 out vec3 radiance;
 vec2 sheet(float u,float t,float k){
   float current=.011*t+.046*sin(.17*t+2.*u)+.022*sin(.26*t-3.*u);
   float drift=u+current*(k<.5?1.:-.62)+.29*k;
   float bend=sin(5.*drift+.33*sin(3.*u+.081*t));
   float pleat=sin(12.*drift+.86*bend+.28*sin(.14*t));
   float curl=sin(29.*drift+1.5*pleat-.065*t);
   float depth=3.85+1.38*k+1.02*sin(3.*u+.051*t+1.42*k-.53)
      +.51*bend+.26*pleat+.077*curl+.028*sin(74.*drift+.83*curl);
   float bearing=u+.074*bend+.042*pleat+.010*curl;
   return depth*vec2(sin(bearing),cos(bearing));
 }
 void main(){
   float k=float(gl_InstanceID);
   float u=(float(gl_VertexID/2)/4096.-.5)*6.283185307;
   float h=float(gl_VertexID%2)*2.44-.24;
   float t=a.x;
   vec2 axis=sheet(u,t,k);
   vec2 tangent=sheet(u+.0006,t,k)-axis;
   incidence=abs(dot(normalize(tangent),normalize(vec2(axis.y,-axis.x))));
   vec2 point=axis+vec2(.18,-.085)*h;
   vec2 eye=mat2(cos(view.y),sin(view.y),-sin(view.y),cos(view.y))*point;
   float z=eye.y;
   // Sweep the onset across the lake, then unfurl the upper part of each layer.
   float side=clamp(.5+eye.x/max(.1,z)/view.x,0.,1.);
   float age=cue.x-side*.46-k*.12;
   // A moving crest for each phrase. Multiple taps blend instead of flashing.
   radiance=vec3(0.);
   for(int i=0;i<4;i++){
     vec4 hit=waves[i];
     float life=hit.x;
     float dx=side-hit.y;
     float centre=life-abs(dx)*1.24-.12*k;
     float strength=hit.w*exp(-max(0.,centre)*1.18)*smoothstep(-.21,.24,centre);
     // Local response precedes the widening wave along the curtain.
     float width=.078+.145*min(life,1.);
     float bloom=hit.w*exp(-dx*dx/(width*width)-life*2.9)*smoothstep(-.035,.055,life);
     radiance+=(strength+.94*bloom)*vec3(1.,hit.z,cos(8.*dx-3.*life));
   }
   radiance/=1.+.58*radiance.x;
   float open=smoothstep(-.18,1.37,age);
   float height=(1.+.032*sin(7.*u+.12*t+k))*mix(.39,1.,open)
     +h*mix(.13,1.,smoothstep(-.14,1.72,age));
   height+=.31*radiance.x+.21*radiance.z+.17*cue.z*smoothstep(.0,1.6,age);
   gl_Position=vec4(2.*eye.x/view.x,2.*height-.28*z,z*.95-.5,z);
   gl_Position.y=(gl_Position.y+gl_Position.w)/1.22-gl_Position.w;
   uv=vec3(u,h,k);
 }`,`
 in vec3 uv;in float incidence;in vec3 radiance;out vec4 color;
 // Circular noise lattice keeps the view continuous through north.
 float hash(float p){
   vec3 v=fract(vec3(p)*vec3(.1031,.1030,.0973));
   v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
 }
 float noise(float s,float cells){
   float q=s*cells;
   float f=fract(q),i=floor(q);
   return mix(hash(mod(i,cells)),hash(mod(i+1.,cells)),f*f*(3.-2.*f));
 }
 void main(){
   float u=uv.x,h=uv.y,k=uv.z,t=a.x;
   float flow=u+(k<.5?.013:-.009)*t+.021*sin(8.*u+.11*t)+.39*k+.023*sin(.28*t+3.*u);
   flow+=.011*radiance.z;
   float s=(flow+.006*sin(25.*flow-.22*t))*.15915494;
   float arc=noise(s-.0013*t,11.);
   float cluster=noise(s+.00052*t,53.);
   float detail=noise(s,176.);
   // Integrate narrow strands over their pixel footprint before sampling the bloom.
   float bands=mix(noise(s,586.),.5,smoothstep(.16,.76,fwidth(s)*586.));
   float threads=.59+.32*detail+.17*bands;
   float v=h+.028*(cluster-.5)+.006*(detail-.5);
   float edge=smoothstep(-.095,.095,v);
   float height=max(0.,v);
   float rays=edge*exp(-height*(2.21-.88*cluster-.54*arc));
   float veil=exp(-abs(v-.045)*6.8);
   float activity=.18+.66*arc+.38*cluster;
   float foldLight=.5+.5*cos(3.*u-.11*t+.7*sin(4.*u+.093*t));
   activity*=.66+.73*foldLight;
   float surge=pow(max(0.,.5+.5*sin(5.*u+.64*t+.74*sin(3.*u-.2*t))),3.);
   activity*=.76+(.28+b.y*.48+weather.y*.42)*surge;
   vec3 oxygen=mix(vec3(.32,.92,.53),vec3(.11,.78,.54),arc);
   float hue=clamp(weather.x*.72+.31*radiance.y,0.,1.);
   oxygen=mix(oxygen,vec3(.11,.69,.97),smoothstep(.14,.86,hue)*.87);
   vec3 red=mix(vec3(.92,.29,.43),vec3(.49,.27,.97),hue);
   red+=vec3(.16,.055,.09)*radiance.x;
   activity*=1.+.62*radiance.x;
   vec3 tint=mix(oxygen,red,smoothstep(.28,1.01,v+.23*cluster+.11*radiance.x));
   vec3 c=tint*rays*threads+mix(vec3(.38,.60,.36),vec3(.39,.68,.82),hue)*veil*.50;
   c+=vec3(.26,.082,.20)*exp(-abs(v+.015)*24.)*cluster;
   float age=cue.x-.46*gl_FragCoord.x/cue.w-.12*k;
   float reveal=smoothstep(-.14,.26,age);
   float front=exp(-2.1*abs(age-.39));
   c*=reveal*(1.+.56*front)*(1.-smoothstep(1.38,2.18,h));
   float weight=k<.5?1.:(k<1.5?.39:.21);
   float softness=.66+.34*smoothstep(.04,.48,incidence);
   color=vec4(c*activity*weight*softness*a.w*.31,1.);
 }`)
 const composite=program(`out vec2 uv;void main(){
 vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);uv=vec2(v.x,1.-v.y);}`,`
 in vec2 uv;uniform sampler2D sky,field,mist,deep;
 uniform vec2 dive;
 float rand2(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 float bubbles(vec2 q){
   vec2 cell=floor(q);
   float r=rand2(cell);
   float d=length(fract(q)-.25-.5*vec2(rand2(cell+4.),rand2(cell-3.)));
   return smoothstep(.86,1.,r)*exp(-abs(d-.036)*61.);
 }
 float seam(vec2 q){
   float x=q.x+.16*sin(q.y*2.)+.038*sin(q.y*8.)+.009*sin(q.y*29.)+.002*sin(q.y*119.);
   float d=abs(fract(x*.28)-.5);
   return exp(-d/max(.00042,fwidth(x)*.18));
 }
 uniform vec2 view;out vec4 color;
 // Finite-depth capillary wave train plus an expanding impulse at the conductor's cue.
 vec2 lakeSlope(vec2 p,float t){
   vec2 q=vec2((p.x-.5)*view.x,1.)/(.055+p.y-.64);
   float freq=1.65;
   vec2 dir=normalize(vec2(.19+weather.z*.32,1.)),slope=vec2(0.);
   float amplitude=.55;
   for(int i=0;i<${lite?5:8};i++){
     float k=freq*dot(dir,q)-t*sqrt(2.8*freq+.0008*freq*freq*freq);
     slope+=dir*amplitude*cos(k);
     q+=dir*.035*sin(k);
     dir=mat2(.42,.908,-.908,.42)*dir;
     freq*=1.72;amplitude*=.78;
   }
   return slope;
 }
 vec3 sampleLight(vec2 p,float level){
   return textureLod(field,vec2(p.x,(1.-p.y)/1.22),level).rgb*4.;
 }
 // Soft shoulder for super-white light and saturated reflections.
 vec3 grade(vec3 c){
   float peak=max(c.r,max(c.g,c.b));
   c/=1.+.25*max(0.,peak-1.);
   vec3 over=max(c-.55,vec3(0.));
   c=min(c,vec3(.55))+.45*(1.-exp(-over/.45));
   return max(vec3(0.),(c-.055)*1.045+.055);
 }
 void main(){
   // Reproject a pitched viewing ray into the overscan above the cached skyline.
   float tilt=.107*cue.z-dive.x;
   float focal=1.+.111*cue.z;
   float vy=.64-uv.y, depth=focal*cos(tilt)-vy*sin(tilt);
   vec3 ray=normalize(vec3((uv.x-.5)*view.x,depth,vy*cos(tilt)+focal*sin(tilt)));
   float incidence=max(0.,-ray.z);
   vec2 q=ray.xy/max(.06,incidence)*1.65;
   float w=clamp(-ray.z/max(.001,ray.y),-.85,.81);
   vec2 p=vec2(.5+(uv.x-.5)/max(.7,depth),.64+w);
   float t=a.x;
   vec2 l=p;
   float glint=0.;
   if(w>0.){
     vec2 slope=lakeSlope(p,t);
     float amp=(1.-smoothstep(.07,.29,w))*(.0046+.0033*abs(weather.z)+.001*b.y)*(1.-.93*cue.y);
     float capillary=sin(w*1300.+8.*slope.x+t*1.8)+.52*sin(w*2133.+17.*p.x-t);
     l.y=.64-w+amp*(slope.y*(.17+5.5*w)+capillary*w*2.9);
     l.x+=amp*slope.x*(.15+2.1*w)/view.x;
     glint=clamp(slope.y,-1.,1.);
   }
   vec4 world=texture(sky,vec2(l.x,(1.-l.y)/1.22));
   vec4 air=texture(mist,vec2(l.x,(1.-l.y)/1.22));
   float lit=smoothstep(-.03,1.6,cue.x);
   float preglow=smoothstep(-2.15,-.04,cue.x)*(1.-smoothstep(.2,1.8,cue.x));
   float ridge=exp(-15.*abs(l.y-.519)-4.*abs(l.x-.34));
   vec3 base=world.rgb*mix(vec3(.58,.6,.67),vec3(1.),lit);
   base+=vec3(.037,.26,.125)*preglow*ridge*(1.-.88*world.a);
   vec3 core=mix(sampleLight(l,.62),sampleLight(l,1.68),.39);
   vec3 haze=sampleLight(l,3.)*.29+sampleLight(l,5.)*.32+sampleLight(l,7.)*.31;
   vec3 glow=core*.94+haze*.65;
   float skyMask=1.-world.a;
   base+=world.a*base*(sampleLight(vec2(l.x,.29),5.)*.49+vec3(.015,.075,.046)*a.w);
   base+=world.a*base*cue.z*vec3(.09,.63,.28);
   // Fade stars behind bright sheets instead of adding both at full intensity.
   float veil=smoothstep(.085,.55,glow.g)*skyMask;
   vec3 c=base*(1.-.48*veil)+glow*(1.-base*.42)*skyMask;
   // Low fog over the far shore softens tree silhouettes and their reflections.
   float fog=exp(-abs(.635-l.y)*61.)*(.6+.24*sin(21.*l.x+t*.06)+.16*sin(9.*l.x-t*.043));
   c+=fog*(vec3(.035,.058,.073)+haze*.08);
   c=mix(c,c*(1.-air.a)+air.rgb+air.a*haze*.44,skyMask);
   c+=vec3(.38,.47,.75)*b.w*exp(-9.*abs(l.x-weather.w)-6.*abs(l.y-.4));
   if(w>0.){
     float nearIce=smoothstep(.09,.32,incidence);
     float angle=smoothstep(.31,.72,incidence);
     vec3 abyss=mix(vec3(.003,.026,.054),vec3(.012,.104,.127),.45+.24*sin(q.x*1.7+t*.16)+.17*sin(q.y*2.4));
     if(dive.y>=0.&&dive.y<14.){
       vec4 animal=texture(deep,vec2(uv.x,1.-uv.y)+.00067*sin(q*54.));
       float visible=smoothstep(.1,1.8,dive.y)*(1.-smoothstep(10.,14.,dive.y));
       abyss+=animal.rgb*visible;
       // A faint shadow at grazing angles can be missed entirely.
       vec2 trail=vec2((uv.x-.5)*view.x+.27*(dive.y-5.),uv.y-.98);
       trail.y-=.22*trail.x;
       c*=1.-.23*visible*exp(-4.*trail.x*trail.x-102.*trail.y*trail.y);
     }
     vec2 reflected=vec2(.5+.32*sin(q.x*.65),.27+.17*sin(q.y*.91+q.x*.4));
     vec3 sheen=sampleLight(reflected,2.)*.28+sampleLight(reflected,5.)*.15;
     c=mix(c*(.85-.68*incidence+.07*glint),sheen,angle)+abyss*nearIce;
     if(nearIce>0.){
       float fissures=seam(q+vec2(.3,1.))+.63*seam(mat2(.51,.86,-.86,.51)*q-1.);
       float glimmer=exp(-2.4*max(0.,waves[0].x))*waves[0].w*exp(-6.*abs(uv.x-waves[0].y));
       float gas=bubbles(q*12.)+.72*bubbles(q*23.+3.);
       c+=vec3(.52,.76,.87)*nearIce*(.25+.19*a.w)*(.58*fissures+gas*(1.+5.*glimmer));
     }
   }
   c*=1.-.66*dot(uv-.5,uv-.5);
   color=vec4(grade(c),1.);
 }`)
 function texture(unit){
   g.activeTexture(g.TEXTURE0+unit);let x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x)
   for(let key of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,key,g.CLAMP_TO_EDGE)
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);return x
 }
 const sky=texture(0),field=texture(1),fb=g.createFramebuffer()
 const renderAir=atmosphere(g,program,lite)
 const hdr=!!g.getExtension('EXT_color_buffer_float')
 const swim=whalePass(g,program,lite)
 const renderWorld=worldPass(g,program,lite)
 let W,H
 g.useProgram(composite);g.uniform1i(g.getUniformLocation(composite,'field'),1);g.uniform1i(g.getUniformLocation(composite,'mist'),2)
 g.uniform1i(g.getUniformLocation(composite,'deep'),3)
 g.blendFunc(g.ONE,g.ONE)
 return (time,power,level,flash,lift,wind,boltX,yaw,tipX,tipY,exploring,age,calm,tilt,waves,hue,pitch,passage)=>{

   if(W!==canvas.width||H!==canvas.height){
     W=canvas.width;H=canvas.height;g.viewport(0,0,W,H)
     g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,field)
     g.texImage2D(g.TEXTURE_2D,0,hdr?g.RGBA16F:g.RGBA8,W,Math.ceil(H*1.22),0,g.RGBA,hdr?g.HALF_FLOAT:g.UNSIGNED_BYTE,null)
     g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
     g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,field,0)
   }
   swim(W,H,passage,pitch-.107*tilt)
   renderWorld(sky,W,H,yaw)
   function set(p){
     g.useProgram(p)
     g.uniform4f(g.getUniformLocation(p,'cue'),age,calm,tilt,W)
     g.uniform4f(g.getUniformLocation(p,'a'),time,0,0,power)
     g.uniform4f(g.getUniformLocation(p,'weather'),hue,lift,wind,boltX)
     g.uniform4f(g.getUniformLocation(p,'b'),1,level,Math.min(1,W/H*.61),flash)
   }
   renderAir(W,H,set,yaw)
   g.viewport(0,0,W,Math.ceil(H*1.22))
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);set(curtain);g.uniform4fv(g.getUniformLocation(curtain,'waves[0]'),waves);g.uniform2f(g.getUniformLocation(curtain,"view"),W/H,yaw)
   g.drawArraysInstanced(g.TRIANGLE_STRIP,0,8194,3)
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.disable(g.BLEND)
   g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,field);g.generateMipmap(g.TEXTURE_2D)
   g.viewport(0,0,W,H);set(composite);g.uniform4fv(g.getUniformLocation(composite,"waves[0]"),waves);g.uniform2f(g.getUniformLocation(composite,"dive"),pitch,passage);g.uniform2f(g.getUniformLocation(composite,"view"),W/H,yaw);g.drawArrays(g.TRIANGLES,0,3)
   if(!exploring){
     g.useProgram(baton);g.uniform4f(g.getUniformLocation(baton,'a'),tipX,tipY,W/H,power)
     g.drawArraysInstanced(g.TRIANGLE_STRIP,0,50,65)
   }
 }
}
