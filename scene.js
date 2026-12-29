// Perspective ribbon field. A second pass samples the same field below the shoreline.
function makeScene(canvas,lite){
 const g=canvas.getContext('webgl2',{alpha:true,antialias:false})
 if(!g)return null
 function program(v,f){
   let p=g.createProgram()
   for(let [type,src] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
     let s=g.createShader(type);g.shaderSource(s,'#version 300 es\nprecision highp float;\nuniform vec4 a,b,weather;\n'+src)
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
   float stem=.5*min(1.,aspect);
   float d=s<.5?stem*u:stem+(s-1.+u)*.05;
   float radius=s<.5?mix(.00087,.0046,u):.0105+.0025*sin(min(1.,(d-stem)*4.)*3.14159);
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
   bool gold=d>=0.&&(d<.009||abs(d-.017)<.0016||abs(d-.05)<.002||abs(d-.12)<.004);
   vec3 pigment=d<0.?vec3(.96,.82,.61):gold?vec3(.95,.59,.2):vec3(.048,.063,.095);
   float key=max(0.,dot(N,normalize(vec3(.3,-.7,.63))));
   vec3 tint=vec3(.12,.67,.59)*a.w*max(0.,-N.y);
   vec3 c=pigment*(.35+key*.66+tint)+pow(key,22.)*vec3(.52,.46,.32);
   c+=pow(1.-N.z,3.)*vec3(.18,.36,.46);
   color=vec4(c,1.);
 }`)
 const curtain=program(`
 uniform float angle;
 out vec3 uv;
 void main(){
   float t=a.x, k=float(gl_InstanceID), side=k==1.?1.:-1.;
   float u=float(gl_VertexID/2)/1400., h=float(gl_VertexID%2)*1.22-.12;
   float s=u*1.4, wave=t*.35+4.*k+weather.z*.48+angle*3.;
   float fold=sin(12.*s-wave)+.52*sin(21.*s+wave)+.13*sin(53.*s-wave);
   float z=1.+s*.48+.15*sin(s*10.-wave)*s+.06*fold*s;
   float spread=1.-exp(-4.*s);
   float x=a.y+side*(s*1.31+.046*fold*spread)/z;
   float y=mix(a.z,.205+.108*sin(7.*s-wave)+.033*fold+.147*k,spread);
   if(k>1.5)y-=.414*spread;
   y+=.023*spread*sin(19.*s+wave);
   float crest=exp(-22.*abs(s-weather.x));
   y-=.083*crest*weather.y;
   float height=(1.+.55*crest*weather.y)*(.11+.81*spread)*(.98+.19*sin(12.*s+wave))/z;
   x+=h*height*(.49-x)*.57+.07*weather.z;
   y-=height*h;
   gl_Position=vec4((x*2.-1.)*z,(1.-y*2.)*z,0.,z);
   uv=vec3(u,h,k);
 }`,`
 in vec3 uv;out vec4 color;
 float hash(float x){return fract(sin(mod(x,8192.)*45.928)*3561.79);}
 float n(float x){float f=fract(x);return mix(hash(floor(x)),hash(floor(x)+1.),f*f*(3.-2.*f));}
 void main(){
   float u=uv.x,h=uv.y,k=uv.z,t=a.x;
   float d=u*8.+.14*sin(u*23.+t*.35)+.056*t+4.*k;
   float width=fwidth(d);
   float rays=.29+.45*n(d*13.)+.42*mix(n(d*75.),.5,smoothstep(.45,1.5,width*75.))
        +.37*mix(n(d*202.),.5,smoothstep(.6,2.,width*202.))+.22*n(d*42.);
   float v=h+.014*sin(d*9.-t*.41)+.009*sin(d*24.+t*.46);
   float hem=exp(-abs(v)*47.);
   float light=smoothstep(-.052,.038,v)*exp(-max(v,0.)*3.12);
   vec3 green=mix(vec3(.36,1.,.49),vec3(.075,.78,.66),.5+.5*sin(3.*d+.4*t));
   float crest=exp(-18.*abs(u*1.4-weather.x))*weather.y;
   green=mix(green,vec3(1.,.74,.43),crest*.82);
   vec3 col=mix(green,mix(vec3(.79,.27,.86),vec3(1.,.47,.57),.45*b.y),smoothstep(.105,.47,v+.085*sin(d*4.)));
   col=col*light*1.26+vec3(.57,.97,.53)*hem*(.52+.61*crest);
   float power=(.47+.58*n(d*2.))*mix(rays,rays*rays,.52);
   power*=smoothstep(u-.22,u+.02,b.x)*smoothstep(0.,.042,u+.022);
   power*=k==0.?1.:(k>1.5?.54*b.y:.26+.56*b.y);
   color=vec4(col*power*a.w*.175,1.);
 }`)
 const composite=program(`out vec2 uv;void main(){
 vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);uv=vec2(v.x,1.-v.y);}`,`
 in vec2 uv;uniform sampler2D sky,field,mist;uniform vec2 view;out vec4 color;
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
   vec2 radial=(p-vec2(.5,.737))*vec2(view.x,6.5);
   float r=length(radial);
   float crest=sin(89.*r-8.38*t)*exp(-6.*r);
   slope+=radial/(r+.015)*crest*b.y*1.45;
   return slope;
 }
 vec3 sampleLight(vec2 p,float level){
   return textureLod(field,vec2(p.x,1.-p.y),level).rgb*4.;
 }
 // Soft shoulder for super-white light and saturated reflections.
 vec3 grade(vec3 c){
   vec3 over=max(c-.55,vec3(0.));
   c=min(c,vec3(.55))+.45*(1.-exp(-over/.45));
   return max(vec3(0.),(c-.055)*1.045+.055);
 }
 void main(){
   vec2 p=uv;float t=a.x,w=p.y-.64;
   vec2 l=p;
   float glint=0.;
   if(w>0.){
     vec2 slope=lakeSlope(p,t);
     float amp=(.005+.008*abs(weather.z)+.005*b.y+.004*weather.y);
     float capillary=sin(w*1300.+8.*slope.x+t*1.8)+.52*sin(w*2133.+17.*p.x-t);
     l.y=.64-w+amp*(slope.y*(.17+5.5*w)+capillary*w*2.9);
     l.x+=amp*slope.x*(.15+2.1*w)/view.x;
     glint=clamp(slope.y,-1.,1.);
   }
   vec4 world=texture(sky,vec2(l.x,1.-l.y));
   vec4 air=texture(mist,vec2(l.x,1.-l.y));
   vec3 base=world.rgb;
   vec3 core=sampleLight(l,0.);
   vec3 haze=sampleLight(l,3.)*.29+sampleLight(l,5.)*.32+sampleLight(l,7.)*.31;
   vec3 glow=core+haze;
   float skyMask=1.-world.a;
   base+=world.a*base*(sampleLight(vec2(l.x,.29),5.)*.94+vec3(.025,.17,.14)*a.w);
   vec3 c=base+glow*(1.-base*.78)*skyMask;
   c=mix(c,c*(1.-air.a)+air.rgb+air.a*haze*.44,skyMask);
   c+=vec3(.38,.47,.75)*b.w*exp(-9.*abs(l.x-weather.w)-6.*abs(l.y-.4));
   if(w>0.){
     float fresnel=.87-1.12*w+.13*glint;
     c=c*fresnel+vec3(.002,.014,.024);
     c+=vec3(.009,.035,.043)*smoothstep(.64,1.,glint);
   }
   // Amber windows dotted along a single bay, mirrored by the lake.
   float bearing=atan((l.x-.5)*view.x)+view.y;
   if(abs(l.y-.633)<.12)for(int j=0;j<7;j++){
     float i=float(j),angle=bearing+.53+.08*sin(i*4.3);
     float dx=atan(sin(angle),cos(angle));
     float dy=l.y-.633+.004*sin(i*7.6);
     float d=length(vec2(dx,dy*(w>0.?.44:1.)));
     c+=vec3(1.,.49,.12)*(.97*exp(-d*560.)+.14*exp(-d*75.))*(w>0.?.68+.27*glint:1.);
   }
   c*=1.-.66*dot(p-.5,p-.5);
   if(p.y>.70){
     vec4 rock=texture(sky,vec2(p.x,1.-p.y));
     c=mix(c,rock.rgb*(1.+.82*sampleLight(vec2(l.x,.22),6.)),rock.a);
   }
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
 const renderWorld=worldPass(g,program,lite)
 let W,H
 g.useProgram(composite);g.uniform1i(g.getUniformLocation(composite,'field'),1);g.uniform1i(g.getUniformLocation(composite,'mist'),2)
 g.blendFunc(g.ONE,g.ONE)
 return (time,x,y,power,spread,level,flash,wave,lift,wind,boltX,yaw,tipX,tipY,exploring)=>{

   if(W!==canvas.width||H!==canvas.height){
     W=canvas.width;H=canvas.height;g.viewport(0,0,W,H)
     g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,field)
     g.texImage2D(g.TEXTURE_2D,0,hdr?g.RGBA16F:g.RGBA8,W,H,0,g.RGBA,hdr?g.HALF_FLOAT:g.UNSIGNED_BYTE,null)
     g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
     g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,field,0)
   }
   renderWorld(sky,W,H,yaw)
   function set(p){
     g.useProgram(p);g.uniform4f(g.getUniformLocation(p,'a'),time,x,y,power)
     g.uniform4f(g.getUniformLocation(p,'weather'),wave,lift,wind,boltX)
     g.uniform4f(g.getUniformLocation(p,'b'),spread,level,Math.min(1,W/H*.61),flash)
   }
   renderAir(W,H,set,yaw)
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);set(curtain);g.uniform1f(g.getUniformLocation(curtain,"angle"),yaw)
   g.drawArraysInstanced(g.TRIANGLE_STRIP,0,2802,3)
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.disable(g.BLEND)
   g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,field);g.generateMipmap(g.TEXTURE_2D)
   set(composite);g.uniform2f(g.getUniformLocation(composite,"view"),W/H,yaw);g.drawArrays(g.TRIANGLES,0,3)
   if(!exploring){
     g.useProgram(baton);g.uniform4f(g.getUniformLocation(baton,'a'),tipX,tipY,W/H,power)
     g.drawArraysInstanced(g.TRIANGLE_STRIP,0,50,65)
   }
 }
}
