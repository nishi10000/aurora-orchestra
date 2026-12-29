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
   float fold=sin(15.*s-wave)+.42*sin(31.*s+wave)+.16*sin(68.*s-wave);
   float z=1.+s*.48+.15*sin(s*10.-wave)*s+.06*fold*s;
   float spread=1.-exp(-4.*s);
   float x=a.y+side*(s*1.18+.064*fold*spread)/z;
   float y=mix(a.z,.255+.087*sin(7.*s-wave)+.034*fold+.09*k,spread);
   if(k>1.5)y-=.41*spread;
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
   float rays=.28+.46*n(d*13.)+.41*n(d*75.)+.36*n(d*202.)+.24*n(d*481.);
   float v=h+.024*sin(d*9.-t*.41)+.009*sin(d*24.+t*.46);
   float hem=exp(-abs(v)*36.);
   float light=smoothstep(-.08,.045,v)*exp(-max(v,0.)*3.65);
   vec3 green=mix(vec3(.23,1.,.49),vec3(.09,.79,.85),.5+.5*sin(3.*d+.4*t));
   float crest=exp(-18.*abs(u*1.4-weather.x))*weather.y;
   green=mix(green,vec3(1.,.74,.43),crest*.82);
   vec3 col=mix(green,mix(vec3(.91,.24,.76),vec3(1.,.47,.57),.45*b.y),smoothstep(.115,.48,v+.11*sin(d*4.)));
   col=col*light*1.26+vec3(.57,.97,.53)*hem*(.52+.61*crest);
   float power=(.55+.45*n(d*2.))*mix(rays,rays*rays,.52);
   power*=smoothstep(u-.22,u+.02,b.x)*smoothstep(0.,.042,u+.022);
   power*=k==0.?1.:(k>1.5?.54*b.y:.26+.56*b.y);
   color=vec4(col*power*a.w*.73,1.);
 }`)
 const composite=program(`out vec2 uv;void main(){
 vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);uv=vec2(v.x,1.-v.y);}`,`
 in vec2 uv;uniform sampler2D sky,field;uniform vec2 view;out vec4 color;
 float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 float noise2(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),
              mix(rand(i+vec2(0,1)),rand(i+vec2(1)),f.x),f.y);
 }
 float cirrus(vec2 p){
   float n=0.;
   for(int i=0;i<5;i++){
     n+=noise2(p)*exp2(-float(i)-1.);
     p=mat2(1.87, .71,-.71,1.87)*p+vec2(2.,3.);
   }
   return smoothstep(.34,.76,n);
 }
 vec3 sampleLight(vec2 p){return texture(field,vec2(p.x,1.-p.y)).rgb;}
 void main(){
   vec2 p=uv;float t=a.x,w=p.y-.64;
   float q=sin(900.*w+sin(55.*p.x+8.*w)+t*1.8)+sin(w*511.+sin(24.*p.x-t)+t);
   vec2 cell=p*vec2(11.,1050.);
   float grain=mix(rand(floor(cell)),rand(floor(cell)+vec2(1.,0.)),smoothstep(0.,1.,fract(cell.x)));
   float ripple=(q*.004+(.5-grain)*.022)*(.58+.63*abs(weather.z)+.46*b.y);
   vec2 l=p;
   if(w>0.){
     float distortion=smoothstep(0.,.29,w);
     l=vec2(p.x+ripple*.74*distortion,.64-w+ripple*(.12+1.25*distortion));
   }
   vec4 world=texture(sky,vec2(l.x,1.-l.y));
   vec3 base=world.rgb;
   vec3 glow=sampleLight(l);
   vec3 haze=vec3(0.);
   for(int i=1;i<=${lite?3:6};i++){
     vec2 e=vec2(.002,.006)*float(i*i);
     haze+=sampleLight(l+e)+sampleLight(l-e)+sampleLight(l+vec2(-e.x,e.y))+sampleLight(l+vec2(e.x,-e.y));
   }
   glow+=haze*${lite?".037":".022"};
   glow*=1.-.94*world.a;
   if(w>0.){
     float fresnel=(.81-1.23*w)*(.88+.083*q+.21*(grain-.5));
     base=base*fresnel+vec3(.003,.013,.026);
     glow*=fresnel*.88;
   }
   base*=1.+vec3(.04,.23,.18)*a.w*(.5+b.y)*world.a;
   base+=world.a*base*sampleLight(vec2(l.x,.32))*.52;
   vec3 c=base+glow*(1.-base*.62);
   // Amber windows dotted along a single bay, mirrored by the lake.
   float bearing=atan((l.x-.5)*view.x)+view.y;
   if(abs(l.y-.633)<.12)for(int j=0;j<7;j++){
     float i=float(j),angle=bearing+.53+.08*sin(i*4.3);
     float dx=atan(sin(angle),cos(angle));
     float dy=l.y-.633+.004*sin(i*7.6);
     float d=length(vec2(dx,dy*(w>0.?.44:1.)));
     c+=vec3(1.,.49,.12)*(.97*exp(-d*560.)+.14*exp(-d*75.))*(w>0.?.6+.25*q:1.);
   }
   c*=1.-.66*dot(p-.5,p-.5);
   // Altitude mask leaves the peaks clear. Same cloud field in the lake.
   float altitude=l.y+.04*sin(l.x*8.+t*.09);
   float band=(1.-world.a)*smoothstep(.13,.38,altitude)*(1.-smoothstep(.44,.55,altitude));
   if(band>.001){
     vec2 pos=vec2(l.x*4.*b.z-t*.053-weather.z*.21,l.y*14.+.35*sin(l.x*4.+t*.11));
     float cloud=cirrus(pos)*band;
     float storm=b.w*exp(-19.*abs(l.x-weather.w));
     vec3 tint=vec3(.14,.205,.34)+haze*.024+vec3(.48,.51,.75)*storm;
     c=mix(c,tint,cloud*(.34+.24*abs(weather.z)+storm*.37)*(w>0.?.36:1.));
   }
   c+=vec3(.38,.47,.75)*b.w*exp(-9.*abs(l.x-weather.w)-6.*abs(l.y-.4));
   color=vec4(c,1.);
 }`)
 function texture(unit){
   g.activeTexture(g.TEXTURE0+unit);let x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x)
   for(let key of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,key,g.CLAMP_TO_EDGE)
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);return x
 }
 const sky=texture(0),field=texture(1),fb=g.createFramebuffer()
 const renderWorld=worldPass(g,program,lite)
 let W,H
 g.useProgram(composite);g.uniform1i(g.getUniformLocation(composite,'field'),1)
 g.blendFunc(g.ONE,g.ONE)
 return (time,x,y,power,spread,level,flash,wave,lift,wind,boltX,yaw,tipX,tipY,exploring)=>{

   if(W!==canvas.width||H!==canvas.height){
     W=canvas.width;H=canvas.height;g.viewport(0,0,W,H)
     g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,field)
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA,W,H,0,g.RGBA,g.UNSIGNED_BYTE,null)
     g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,field,0)
   }
   renderWorld(sky,W,H,yaw)
   function set(p){
     g.useProgram(p);g.uniform4f(g.getUniformLocation(p,'a'),time,x,y,power)
     g.uniform4f(g.getUniformLocation(p,'weather'),wave,lift,wind,boltX)
     g.uniform4f(g.getUniformLocation(p,'b'),spread,level,Math.min(1,W/H*.61),flash)
   }
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);set(curtain);g.uniform1f(g.getUniformLocation(curtain,"angle"),yaw)
   g.drawArraysInstanced(g.TRIANGLE_STRIP,0,2802,3)
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.disable(g.BLEND);set(composite);g.uniform2f(g.getUniformLocation(composite,"view"),W/H,yaw);g.drawArrays(g.TRIANGLES,0,3)
   if(!exploring){
     g.useProgram(baton);g.uniform4f(g.getUniformLocation(baton,'a'),tipX,tipY,W/H,power)
     g.drawArraysInstanced(g.TRIANGLE_STRIP,0,50,65)
   }
 }
}
