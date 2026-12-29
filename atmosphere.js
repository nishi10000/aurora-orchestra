// Low-resolution sky pass. A periodic volume keeps the cost of each ray step bounded.
function atmosphere(g,program,lite){
 const size=64, voxels=new Uint8Array(size**3)
 let state=3157
 for(let i=0;i<voxels.length;i++){
   state=(Math.imul(state,1664525)+1013904223)>>>0
   voxels[i]=state>>>24
 }
 g.activeTexture(g.TEXTURE3)
 g.bindTexture(g.TEXTURE_3D,g.createTexture())
 g.texImage3D(g.TEXTURE_3D,0,g.R8,size,size,size,0,g.RED,g.UNSIGNED_BYTE,voxels)
 g.texParameteri(g.TEXTURE_3D,g.TEXTURE_MIN_FILTER,g.LINEAR)
 const pass=program(`
 out vec2 p;
 void main(){
   vec2 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   gl_Position=vec4(uv*2.-1.,0.,1.);
   p=vec2(uv.x,1.-uv.y*1.22);
 }`,`
 uniform highp sampler3D volume;
 uniform vec2 view;
 in vec2 p;out vec4 color;
 float noise(vec3 q){return texture(volume,q/64.).r;}
 float mass(vec3 q){
   return .55*noise(q)+.29*noise(2.17*q)+.16*noise(4.55*q);
 }
 void main(){
   float jitter=.35+.30*noise(vec3(gl_FragCoord.xy,.5));
   float lateral=(p.x-.5)*view.x;
   float azimuth=view.y+atan(lateral);
   vec3 ray=normalize(vec3(sin(azimuth),(.64-p.y)/length(vec2(1.,lateral)),cos(azimuth)));
   float t=a.x*.08;
   vec3 light=vec3(0.);
   float cover=0.;
   if(p.y<.61){
     // Integrate vertical emission along the line of sight through rippling sheets.
     const int steps=${lite?10:20};
     for(int i=0;i<steps;i++){
       float d=1.25+(float(i)+jitter)*3.6/float(steps);
       vec3 q=ray*d;
       float altitude=q.y-.54;
       float fold=.58*sin(q.x*2.8+t)+.22*sin(q.x*6.7-t+q.z)+.31*sin(q.z*2.+t);
       float offset=q.z+.33*q.x+fold+.3*noise(vec3(q.xz*3.,t));
       float density=exp(-9.*abs(abs(offset)-2.65));
       float energy=smoothstep(-.06,.1,altitude)*exp(-max(0.,altitude)*2.6);
       vec3 tint=mix(vec3(.14,.63,.41),vec3(.47,.13,.22),smoothstep(.02,.55,altitude));
       light+=tint*energy*density*(.35+noise(vec3(q.xz*12.,t)))*5.5/float(steps);
     }
     light*=.37*a.w*smoothstep(.25,2.1,cue.x);
     // Cloud extinction from front to back, lit by moonlight and the aurora.
     if(p.y>.16){
       const int samples=${lite?5:10};
       float band=smoothstep(.16,.4,p.y)*(1.-smoothstep(.47,.59,p.y));
       float storm=b.w*exp(-16.*abs(p.x-weather.w));
       for(int i=0;i<samples;i++){
         float f=(float(i)+jitter)/float(samples);
         vec3 q=ray*(1.2+f*3.2);
         vec3 point=q*vec3(1.7,4.1,1.7)+vec3(t*.44+weather.z*.035,0.,7.);
         float density=mass(point)-.50-.58*abs(q.y-.62);
         float opacity=smoothstep(-.035,.23,density)*band*(1.-cover)*3.1/float(samples);
         float edge=clamp(.5+2.8*(density+.5-noise(point+vec3(.22,.33,.16))),.05,1.);
         vec3 tint=mix(vec3(.026,.048,.097),vec3(.20,.26,.36),edge);
         tint+=vec3(.014,.077,.058)*a.w+vec3(.37,.49,.87)*storm;
         light+=opacity*tint;
         cover+=opacity;
       }
     }
   }
   color=vec4(light,cover);
 }`)
 const fb=g.createFramebuffer(),tex=g.createTexture()
 g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,tex)
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
 for(const key of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,key,g.CLAMP_TO_EDGE)
 g.useProgram(pass);g.uniform1i(g.getUniformLocation(pass,'volume'),3)
 let w,h
 return (W,H,set,yaw)=>{
   g.bindFramebuffer(g.FRAMEBUFFER,fb)
   const scale=lite?.24:.36
   if(w!==Math.ceil(W*scale)||h!==Math.ceil(H*scale*1.22)){
     w=Math.ceil(W*scale);h=Math.ceil(H*scale*1.22)
     g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,tex)
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
     g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)
   }
   g.viewport(0,0,w,h);set(pass)
   g.uniform2f(g.getUniformLocation(pass,'view'),W/H,yaw)
   g.drawArrays(g.TRIANGLES,0,3);g.viewport(0,0,W,H)
 }
}
