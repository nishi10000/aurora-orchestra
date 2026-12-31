// Height profile of tidewater ice, evaluated only when the skyline cache changes.
const glacierShader=`
in vec2 v;
out vec4 color;
void main(){
 float h=.64-(1.-v.y*1.22);
 float x=(v.x-.5)*a.x;
 float angle=atan(x)+a.y;
 vec2 coast=vec2(sin(angle),cos(angle));
 float wall=smoothstep(.06,.71,abs(coast.x-.045)*max(1.,1.17/a.x));
 float crest=wall*(.19+.21*fbm(coast*4.))*(.83-.29*coast.x);
 // A detached slab on the right opens a channel to the distant peaks.
 float bearing=coast.x*max(1.,1.17/a.x);
 if(bearing>0.){
   float slab=smoothstep(.31,.40,bearing)*(1.-smoothstep(.56,.68,bearing));
   crest=crest*smoothstep(.66,.96,bearing)+slab*(.078+.27*(bearing-.34));
   wall=max(slab,smoothstep(.66,.96,bearing));
 }
 float y=h*inversesqrt(1.+x*x);
 vec2 p=vec2(sin(angle+.38)*1.2+cos(angle)*.27,y);
 p.x+=y*.19+.013*fbm(p*33.);
 float strata=fbm(p*vec2(28.,7.));
 float cuts=fbm(p*vec2(184.,22.)+strata*2.);
 float grain=fbm(p*340.);
 float edge=crest+.024*(fbm(coast*24.)-.5)+.006*(grain-.5);
 if(h<0.||y>edge||wall<.03)discard;
 float rim=smoothstep(edge-.009,edge,y+.009*(grain-.5));
 vec3 c=mix(vec3(.029,.091,.16),vec3(.38,.56,.74),smoothstep(.22,.87,strata*.48+cuts*.52));
 c*=.38+.5*grain+.37*smoothstep(.0,.21,y);
 c+=vec3(.17,.21,.25)*rim+vec3(.021,.054,.086)*exp(-y*37.);
 color=vec4(c,1.);
}`

// Rings along the spine and paired appendages. Coordinates are in metres.
function whalePass(g,program,lite){
 const vertices=[],indices=[]
 function section(part,n,m){
   const start=vertices.length/3
   for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
     vertices.push(i/n,j/m*2*Math.PI,part)
     const k=start+i*(m+1)+j
     if(i*j)indices.push(k-m-2,k-1,k,k-m-2,k,k-m-1)
   }
 }
 section(0,238,104)
 for(const sign of [-1,1]){section(sign,72,24);section(sign*2,54,20)}
 section(3,24,16)
 const vao=g.createVertexArray()
 g.bindVertexArray(vao)
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
 g.bufferData(g.ARRAY_BUFFER,new Float32Array(vertices),g.STATIC_DRAW)
 g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,0,0)
 g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer())
 g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),g.STATIC_DRAW)
 g.bindVertexArray(null)
 const whale=program(`
 layout(location=0) in vec3 param;
 uniform vec4 camera;
 out vec3 pos,local;
 out vec2 mark;
 void main(){
   float u=param.x,v=param.y,id=param.z,s=sign(id),t=camera.x;
   float w=sin(v),h=cos(v),r=sqrt(max(0.,4.*u*(1.-u)));
   float x=13.*u,y,z;
   if(id==0.){
     float girth=(1.-exp(-u*12.))*(1.-smoothstep(.32,.99,u));
     float width=.23+1.15*girth+.21*(1.-smoothstep(.03,.26,u));
     y=w*width*sqrt(min(1.,u/.028));
     z=h*(.19+1.33*girth)*sqrt(min(1.,u/.04))*(.52+.48*smoothstep(.09,.36,u));
     float bumps=pow(max(0.,cos(u*148.)*cos(v*13.)),6.);
     z+=.041*bumps*smoothstep(.0,.02,u)*(1.-smoothstep(.17,.29,u))*max(0.,h);
   }else if(abs(id)==1.){
     x=3.75+2.35*u+.38*u*u+.51*w*r*(1.+.085*sin(46.*u));
     y=s*(.97+3.52*u);
     z=-.19+.15*h*r+u*(.67*sin(t*.86+s)-.42)+.31*sin(4.*u);
   }else if(abs(id)==2.){
     x=12.94+1.31*u*u+.71*w*r-.29*sin(u*3.);
     y=s*3.04*u;
     z=.14*h*r+.41*u*u;
   }else{
     x=8.35+.97*u+.37*w*r;y=.12*r*h;z=.73+.65*u;
   }
   local=vec3(x,y,z);mark=vec2(id,u);
   z+=.98*smoothstep(6.,13.,x)*sin(t*1.5-x*.43);
   float roll=.34+.22*sin(.71*t);
   vec2 side=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*vec2(y,z);
   float portrait=1.-smoothstep(.5,1.35,camera.z);
   float heading=.44+.92*portrait;
   vec2 xy=mat2(cos(heading),-sin(heading),sin(heading),cos(heading))*vec2(x+3.8-1.69*t,side.x)+vec2(0.,2.65);
   pos=vec3(xy,side.y-9.4-7.*portrait-.55*cos(.86*t));
   float pitch=camera.y,depth=pos.y*cos(pitch)-pos.z*sin(pitch);
   float up=pos.y*sin(pitch)+pos.z*cos(pitch);
   gl_Position=vec4(2.*pos.x/camera.z,2.*up-.28*depth,depth-.4,depth);
 }`,`
 in vec3 pos,local;
 in vec2 mark;
 out vec4 color;
 float grain(vec3 p){return sin(p.x+sin(p.y))*sin(p.y+sin(p.z))*cos(p.z+sin(p.x));}
 void main(){
   vec3 N=normalize(cross(dFdx(pos),dFdy(pos)));
   float light=max(0.,dot(N,normalize(vec3(-.37,.54,.76))));
   float fleck=grain(local*9.)+.53*grain(local*36.)+.33*grain(local*105.);
   float pale=abs(mark.x)==1.?smoothstep(.11,.48,mark.y+.16*fleck):0.;
   if(mark.x==0.){
     pale+=.54*(1.-smoothstep(-.64,-.31,local.z))*(1.-smoothstep(4.,7.,local.x));
     if(local.x<3.55)light*=.53+.47*smoothstep(.01,.067,abs(local.z+.11+.05*local.x));
     float eye=length(vec2(local.x-3.28,local.z-.02));
     light*=smoothstep(.05,.115,eye);
   }
   vec3 skin=mix(vec3(.042,.091,.136),vec3(.36,.55,.62),pale);
   skin*=.46+.64*light+.19*fleck;
   skin+=vec3(.16,.25,.29)*smoothstep(.95,1.45,fleck);
   skin+=vec3(.045,.083,.12)*pow(1.-abs(dot(N,normalize(pos))),3.);
   color=vec4(skin,1.);
 }`)
 const fb=g.createFramebuffer(),depth=g.createRenderbuffer(),tex=g.createTexture()
 g.activeTexture(g.TEXTURE3);g.bindTexture(g.TEXTURE_2D,tex)
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
 g.bindFramebuffer(g.FRAMEBUFFER,fb)
 g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)
 g.bindRenderbuffer(g.RENDERBUFFER,depth)
 g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,depth)
 let size=''
 return (W,H,t,pitch)=>{
   const w=W,h=H
   if(size!==w+'x'+h){
     size=w+'x'+h
     g.activeTexture(g.TEXTURE3);g.bindTexture(g.TEXTURE_2D,tex)
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
     g.bindRenderbuffer(g.RENDERBUFFER,depth)
     g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h)
   }
   if(t<0||t>14)return
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,w,h)
   g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
   g.enable(g.DEPTH_TEST);g.useProgram(whale);g.bindVertexArray(vao)
   g.uniform4f(g.getUniformLocation(whale,'camera'),t,pitch,W/H,0)
   g.drawElements(g.TRIANGLES,indices.length,g.UNSIGNED_SHORT,0)
   g.bindVertexArray(null);g.disable(g.DEPTH_TEST)
 }
}
