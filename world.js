// Cache the visible hemisphere in GPU memory. RGB = night colours, alpha = terrain mask.
function worldPass(g,program,lite){
 const mesh=Alpine.mountains(lite)
 const vao=g.createVertexArray()
 g.bindVertexArray(vao)
 for(const [slot,attr] of [mesh.attributes.position,mesh.attributes.normal].entries()){
   g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
   g.bufferData(g.ARRAY_BUFFER,attr.array,g.STATIC_DRAW)
   g.enableVertexAttribArray(slot);g.vertexAttribPointer(slot,3,g.FLOAT,false,0,0)
 }
 const count=mesh.index.count
 g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer())
 g.bufferData(g.ELEMENT_ARRAY_BUFFER,mesh.index.array,g.STATIC_DRAW)
 g.bindVertexArray(null)
 const noise=`
 float hash(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 float n(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float fbm(vec2 p){
   float c=0.,a=.5;
   for(int i=0;i<7;i++){c+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.4;a*=.52;}
   return c;
 }`
 const sky=program(`
 out vec2 v;
 void main(){
   vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   gl_Position=vec4(p*2.-1.,0.,1.);v=p;
 }`,noise+`
 in vec2 v;out vec4 color;
 float stars(vec2 p,float scale,float threshold){
   vec2 u=p*scale;
   vec2 cell=floor(u);
   float k=hash(cell);
   vec2 f=fract(u)-.18-.64*vec2(hash(cell+7.),hash(cell-7.));
   float d=length(f)/max(length(fwidth(p))*scale*.47,.008);
   return step(threshold,k)*(.23+.77*hash(cell+5.))*(exp(-d*d*1.6)+.13*exp(-d*.8));
 }
 void main(){
   vec2 screen=vec2((v.x-.5)*a.x,v.y*1.22-.36);
   float lon=atan(screen.x)+a.y;
   vec2 p=vec2(lon,atan(screen.y,length(vec2(1.,screen.x))));
   float h=max(0.,p.y);
   vec3 c=vec3(.008,.023,.066)+vec3(.12,.255,.365)*exp(-h*5.8);
   float band=exp(-11.*abs(.8*p.y-.32-.38*sin(2.*lon)+.10*fbm(p*9.)));
   float mist=fbm(p*16.);
   c+=band*vec3(.12,.16,.23)*mist*mist*2.5;
   c+=vec3(.085,.095,.16)*smoothstep(.51,.85,fbm(p*vec2(4.,13.)));
   float star=stars(p,80.,.89)+stars(p,155.,.95)*.54+stars(p,235.,.977)*(.18+.55*band);
   c+=star*.68*mix(vec3(.72,.83,1.),vec3(1.,.82,.59),hash(floor(p*80.)))*smoothstep(.02,.23,h);
   vec2 delta=vec2(atan(sin(lon-.54),cos(lon-.54)),p.y-.325);
   float d=length(delta*vec2(1.05,1.));
   c+=vec3(.45,.67,1.)*(.29*exp(-d*22.)+.48*exp(-d*75.));
   float moon=(1.-smoothstep(.010,.011,d))*(.65+.35*fbm(delta*320.));
   c+=vec3(.94,.97,1.)*moon;
   color=vec4(c,0.);
 }`)
 const land=program(`
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 out vec3 P,N;
 void main(){
   P=position;N=normal;
   vec2 p=mat2(cos(a.y),-sin(a.y),sin(a.y),cos(a.y))*position.xz;
   float z=-p.y;
   gl_Position=vec4(p.x*2./a.x,position.y*2.-.28*z,z*.99-.35,z);
   gl_Position.y=(gl_Position.y+gl_Position.w)/1.22-gl_Position.w;
 }`,noise+`
 in vec3 P,N;out vec4 color;
 void main(){
   if(P.y<0.)discard;
   vec3 face=normalize(cross(dFdx(P),dFdy(P)));
   if(face.y<0.)face=-face;
   vec3 normal=normalize(mix(N.y<0.?-N:N,face,.33));
   float r=length(P.xz);
   vec2 uv=vec2(P.x+P.z*.64,P.y*.89+P.z*.32);
   float crags=fbm(uv*51.);
   float gullies=fbm(vec2(uv.x*21.,uv.y*6.)+.8*crags);
   float windward=dot(normal.xz,vec2(.69,-.3));
   float snow=smoothstep(.53,.74,normal.y+.42*(crags-.55)+.54*(gullies-.45)+.26*(P.y-.72)-.13*windward);
   float light=clamp(dot(normal,normalize(vec3(.84,.39,-.37)))+.24,0.,1.);
   vec3 ice=mix(vec3(.14,.20,.30),vec3(.64,.76,.95),light*light);
   vec3 rock=mix(vec3(.018,.035,.073),vec3(.13,.21,.30),light*crags);
   vec3 c=mix(rock,ice,snow*smoothstep(.13,.61,P.y))*(.53+.84*crags);
   float fog=smoothstep(3.,14.,r);
   c=mix(c,vec3(.15,.25,.38),fog*.90);
   color=vec4(c,1.);
 }`)
 const glacier=program(`
 out vec2 v;
 void main(){
   v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   gl_Position=vec4(v*2.-1.,0.,1.);
 }`,noise+glacierShader)
 const fb=g.createFramebuffer(),depth=g.createRenderbuffer()
 let w=0,h=0,yaw
 return function render(texture,W,H,angle){
   if(w===W && h===Math.ceil(H*1.22) && yaw===angle)return
   const aspect=W/H
   H=Math.ceil(H*1.22);g.viewport(0,0,W,H)
   g.bindFramebuffer(g.FRAMEBUFFER,fb)
   if(w!==W||h!==H){
     w=W;h=H
     g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,texture)
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA,W,H,0,g.RGBA,g.UNSIGNED_BYTE,null)
     g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,texture,0)
     g.bindRenderbuffer(g.RENDERBUFFER,depth)
     g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,W,H)
     g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,depth)
   }
   yaw=angle
   function setup(p){g.useProgram(p);g.uniform4f(g.getUniformLocation(p,'a'),aspect,yaw,0,0)}
   g.disable(g.BLEND);g.clear(g.DEPTH_BUFFER_BIT)
   setup(sky);g.drawArrays(g.TRIANGLES,0,3)
   g.enable(g.DEPTH_TEST);setup(land);g.bindVertexArray(vao)
   g.drawElements(g.TRIANGLES,count,g.UNSIGNED_INT,0)
   g.bindVertexArray(null);g.disable(g.DEPTH_TEST)
   setup(glacier);g.drawArrays(g.TRIANGLES,0,3)
   g.bindFramebuffer(g.FRAMEBUFFER,null)
 }
}
