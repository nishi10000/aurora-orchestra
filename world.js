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
 // A thin, uneven shoreline of camera-facing spruce trees. Each silhouette is
 // evaluated once per view; plane depths sort the trees against the ridges.
 const forest=program(`
 out vec2 local;flat out float seed;flat out float bank;
 float rnd(float x){return fract(sin(x*43.91)*3411.7);}
 void main(){
   float id=float(gl_InstanceID)+1.;
   float theta=id*6.2831853/4900.+rnd(id)*.003;
   seed=rnd(id+500.);
   bank=pow(.5+.5*cos(theta*5.+2.66+.5*sin(theta*12.)),4.);
   float radius=3.0-.95*bank-.23*seed;
   float height=.014+(.042+.113*bank)*pow(seed,3.);
   float base=.015+.024*bank+.014*sin(theta*11.);
   vec2 corner=vec2((gl_VertexID==0)?-1.:gl_VertexID==1?1.:0.,gl_VertexID==2?1.:0.);
   local=corner;
   float x=radius*sin(theta-a.y)+corner.x*.195*height,z=radius*cos(theta-a.y);
   float y=mix(-.012,base+height,corner.y);
   gl_Position=vec4(x*2./a.x,2.*y-.28*z,z*.99-.35,z);
   gl_Position.y=(gl_Position.y+gl_Position.w)/1.22-gl_Position.w;
 }`,noise+`
 in vec2 local;flat in float seed;flat in float bank;out vec4 color;
 void main(){
   float y=local.y;
   float bark=hash(floor(gl_FragCoord.xy)+seed*8.);
   float branch=fract(y*(8.+4.*seed)+seed*11.+abs(local.x)*1.4+.45*bark);
   float width=(1.-y)*(.39+.48*(1.-branch)+.30*hash(floor(gl_FragCoord.xy)));
   if(abs(local.x)>width && y>.22)discard;
   vec3 c=vec3(.009,.026,.045)+vec3(.022,.049,.064)*(1.-seed);
   c+=vec3(.055,.091,.15)*max(0.,local.x)*bark*smoothstep(.41,.85,branch)*(.25+.75*seed);
   color=vec4(c,1.);
 }`)
 // Reuse the area below the horizon of the static cache for nearby snow rocks.
 // Screen-space bounds restrict intersections to the projected footprint.
 const shore=program(`
 out vec2 st;flat out float key;
 float rnd(float i){return fract(sin(i*49.73)*1601.37);}
 void main(){
   float id=float(gl_InstanceID);
   key=id+1.;
   float group=floor(id/12.);
   float i=mod(id,12.);
   float theta=(group<.5?-.661:group<1.5?.723:1.51*group-1.14)+.32*(rnd(id+43.)-.5);
   float ang=theta-a.y;
   float slope=tan(ang);
   float rad=(.073+.085*rnd(key*3.1))*(i<4.?1.:.54);
   float base=1.023-.059*rnd(key*7.)+.038*sin(theta*12.)+.032*i/12.;
   float h=rad*(.52+.32*rnd(key));
   vec2 corner=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
   float vertical=corner.y>0.?1.:-max(1.,(1.01-base)/h);
   vec2 uv=vec2(.5+(slope+corner.x*rad)/a.x,base-vertical*h);
   st=vec2(corner.x,vertical);
   gl_Position=vec4(uv.x*2.-1.,1.-2.*uv.y,cos(ang)<0.?2.:0.,1.);
   gl_Position.y=(gl_Position.y+gl_Position.w)/1.22-gl_Position.w;
 }`,noise+`
 in vec2 st;flat in float key;out vec4 color;
 void main(){
   vec2 q=st;
   q.y+=q.x*.28*sin(key*41.);
   q.y=max(-.36,q.y);
   vec2 point=q*2.1+key*7.;
   float rough=n(point)*.21+n(point*3.)*.082+n(point*15.)*.04;
   float d=pow(abs(q.x),2.16)+pow(abs(q.y),1.67);
   if(d>.58+rough)discard;
   float granite=fbm(point*6.);
   float z=sqrt(max(.0,.82+rough-d));
   vec3 N=normalize(vec3(q.x,q.y*1.36,z)+vec3(granite-.5,rough-.12,0.)*.78);
   float snow=smoothstep(.03,.15,N.y+.61*(granite-.5)+.16*sin(5.*q.x+key));
   float light=max(0.,dot(N,normalize(vec3(.62,.68,-.29))));
   vec3 rock=vec3(.032,.055,.085)*(.32+granite)*(1.+light);
   vec3 cap=mix(vec3(.084,.136,.23),vec3(.43,.58,.73),light)*(.66+.51*granite);
   vec3 c=mix(rock,cap,snow);
   color=vec4(c*smoothstep(-1.25,.04,st.y),1.);
 }`)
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
   g.bindVertexArray(null);setup(forest);g.drawArraysInstanced(g.TRIANGLES,0,3,4900);g.disable(g.DEPTH_TEST)
   setup(shore);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,60)
   g.bindFramebuffer(g.FRAMEBUFFER,null)
 }
}
