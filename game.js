const $=s=>document.querySelector(s),lake=$('#lake'),air=$('#air'),ctx=air.getContext('2d'),music=$('audio'),body=document.body
const lite=matchMedia('(pointer:coarse)').matches||innerWidth<650
const scene=makeScene(lake,lite), clamp=x=>Math.max(0,Math.min(1,x)),pi=Math.PI,sin=Math.sin
let W,H,S
function resize(){
 W=innerWidth;H=innerHeight;S=Math.min(W,H)
 const ratio=Math.min(devicePixelRatio,Math.sqrt((lite?750000:2000000)/(W*H)))
 lake.width=Math.round(W*ratio);lake.height=Math.round(H*ratio)
 air.width=W*ratio;air.height=H*ratio;ctx.scale(ratio,ratio)
}
resize();addEventListener('resize',resize)
let active=false,down=false,x=.51,y=.68,tx=x,ty=y,energy=0,glint=0,flash=0,lastHit=-1,lastMove=0,travel=0,wind=0
const dust=[],trail=[]
const stroke=[],bolts=[],meteors=[]
let lift=0,wave=2,swirl=0,spin=1,boltX=.5,nextBolt=0,nextLift=0,nextCircle=0
let chain=0,best=0,skyTime=0
function lightning(cx){
 boltX=cx;flash=1;bolts.length=0
 function branch(px,py,dx,dy,depth){
   if(!depth){bolts.push([px,py,px+dx,py+dy]);return}
   const x1=dx*.5+(Math.random()-.5)*dy*.61,y1=dy*.5
   branch(px,py,x1,y1,depth-1)
   branch(px+x1,py+y1,dx-x1,dy-y1,depth-1)
   if(depth===4)branch(px+x1,py+y1,(Math.random()-.5)*.12,.045,3)
 }
 branch(cx,.285,.09*(Math.random()-.5),.205,6)
}
function gesture(nx,ny,now){
 while(stroke.length && now-stroke[0].t>1300)stroke.shift()
 const prev=stroke.at(-1)
 if(prev && Math.hypot((prev.x-nx)*W,(prev.y-ny)*H)<S*.009)return
 stroke.push({x:nx,y:ny,t:now})
 const start=stroke.find(p=>now-p.t<235)
 const dy=ny-start.y
 if(Math.abs(dy)*H>Math.abs(nx-start.x)*W*1.35){
   if(dy>.205 && now>nextBolt){lightning(nx);nextBolt=now+1500}
   if(dy<-.17 && now>nextLift){lift=1;wave=0;nextLift=now+580}
 }
 if(now<nextCircle || stroke.length<7)return
 // A closed sweep needs both enclosed area and a small endpoint gap.
 let area=0,length=0
 for(let i=stroke.length-2;i>=0;i--){
   const p=stroke[i],q=stroke[i+1]
   area+=((p.x-nx)*(q.y-ny)-(p.y-ny)*(q.x-nx))*W*H/(S*S)
   length+=Math.hypot((p.x-q.x)*W,(p.y-q.y)*H)/S
   if(Math.abs(area)>.039 && Math.abs(area)>length*length*.085 &&
      Math.hypot((nx-p.x)*W,(ny-p.y)*H)<S*.09){
     swirl=1;spin=Math.sign(area);nextCircle=now+1250;stroke.length=0;break
   }
 }
}
function skyAccents(dt){
 if(flash>.015){
   ctx.save();ctx.globalAlpha=flash;ctx.shadowBlur=9;ctx.shadowColor='#a5c3ff'
   ctx.beginPath()
   for(const [x1,y1,x2,y2] of bolts){ctx.moveTo(x1*W,y1*H);ctx.lineTo(x2*W,y2*H)}
   ctx.strokeStyle='#dbe4ff';ctx.lineWidth=1.35;ctx.stroke();ctx.restore()
 }
 for(let i=meteors.length-1;i>=0;i--){
   const star=meteors[i];star.age+=dt
   if(star.age>1.6){meteors.splice(i,1);continue}
   if(star.age<0)continue
   const u=star.age/1.6,xx=(star.x-u*.39)*W,yy=(star.y+u*.27)*H
   const g=ctx.createLinearGradient(xx,yy,xx+.15*W,yy-.104*H)
   g.addColorStop(0,'#fffad9');g.addColorStop(1,'#bbeeff00')
   ctx.globalAlpha=sin(pi*u);line(xx,yy,xx+.15*W,yy-.104*H,1.3,g)
   glow(xx,yy,13,sin(pi*u))
 }
}

function hit(){

 const beat=music.currentTime/.75,n=Math.round(beat)
 if(n===lastHit||Math.abs(beat-n)>.25)return
 chain=n-lastHit<=2?chain+1:1;best=Math.max(best,chain)
 if(chain%3===0){
   for(let i=0;i<Math.min(4,chain/3);i++)
     meteors.push({age:-i*.23,x:.55+Math.random()*.48,y:Math.random()*.15})
 }
 lastHit=n;energy=Math.min(1,energy+.21);glint=1
 for(let i=0;i<36;i++) dust.push([x*W,y*H,Math.random()*180-90,-Math.random()*170,1])
}
function begin(){
 if(!active){
   $('small').textContent='I　 ──　 AWAKENING'
   music.currentTime=0;active=true;body.classList.add('play')
   chain=best=0;energy=0;lastHit=-1;nextLift=nextBolt=nextCircle=0;
   wave=2;swirl=wind=flash=lift=0;meteors.length=stroke.length=0;lastMove=performance.now();tx=.57;ty=.46
   music.play().catch(()=>{finish();$('footer span').textContent='音声を再生できません。タップして再試行'})
 }
 hit()
}
function finish(){
 active=false;body.classList.remove('play','quiet');tx=.51;ty=.68
 $('footer span').textContent='もう一度、タクトを振る'
 $('small').textContent=best>=3?'I　 ──　 '+best+' 連続共鳴':'I　 ──　 AWAKENING'
}
music.onended=finish
const help=$('#guide')
$('#how').onclick=()=>{if(active)music.pause();help.showModal()}
help.onclose=()=>{if(active)music.play().catch(finish)}
help.onclick=e=>{if(e.target===help)help.close()}
$('#sound').onclick=()=>{music.muted=!music.muted;body.classList.toggle('mute',music.muted)}
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():body.requestFullscreen()
if(!document.fullscreenEnabled)$('#full').hidden=true
if(!scene)$('#look').hidden=true
let exploring=false,yaw=0,dragX=null,pendingStart=null
$('#look').onclick=()=>{
 exploring=!exploring;dragX=null;down=false
 body.classList.toggle('explore',exploring)
 $('#look').setAttribute('aria-pressed',exploring)
}
addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.target.closest('nav,dialog'))return
 if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
 if(exploring){dragX=e.clientX;return}
 // Non-mouse input grants media activation on release.
 if(!active && e.pointerType!=='mouse'){
   pendingStart={id:e.pointerId,x:e.clientX,y:e.clientY}
   return
 }
 if(active){tx=e.clientX/W;ty=e.clientY/H;lastMove=performance.now()}
 down=true;travel=0;begin()
 stroke.length=0;gesture(e.clientX/W,e.clientY/H,performance.now())
})
for(let event of ['pointerup','pointercancel'])addEventListener(event,e=>{
 if(!e.isPrimary)return
 down=false;dragX=null
 if(!pendingStart||pendingStart.id!==e.pointerId)return
 const start=pendingStart
 pendingStart=null
 if(event==='pointercancel'||exploring||active||help.open)return
 begin()
 if(Math.hypot(start.x-e.clientX,start.y-e.clientY)>.06*S){
   tx=clamp(e.clientX/W);ty=clamp(e.clientY/H)
   if(start.y-e.clientY>.12*S){lift=1;wave=0}
 }
})
addEventListener('pointermove',e=>{
 if(exploring){
   if(dragX!==null){yaw+=(dragX-e.clientX)*2.1/H;dragX=e.clientX}
   return
 }
 if(help.open||!active||(!down&&e.pointerType!=='mouse'))return
 const nx=e.clientX/W,ny=e.clientY/H
 const now=performance.now()
 if(now-lastMove>=235){
   const previous=stroke.at(-1)
   stroke.length=0
   if(previous && e.pointerType==='mouse')stroke.push({...previous,t:now-15})
 }
 gesture(nx,ny,now)
 if(lastMove && now-lastMove<120){
   travel+=Math.hypot(nx-tx,ny-ty)
   wind=Math.max(-1,Math.min(1,wind+(nx-tx)*3))

   if(travel>.105){hit();travel=0}
 }
 lastMove=performance.now();tx=nx;ty=ny
})
addEventListener('keydown',e=>{if(!exploring&&!help.open&&e.code==='Space'&&!e.repeat&&e.target===body){e.preventDefault();begin()}})
const flakes=Array.from({length:185},()=>[Math.random(),Math.random(),Math.random()])
function glow(X,Y,r,alpha){
 let g=ctx.createRadialGradient(X,Y,0,X,Y,r)
 g.addColorStop(0,'#fffde1');g.addColorStop(.08,'#ffd789dd');g.addColorStop(.3,'#ffc87155');g.addColorStop(1,'#ffa35200')
 ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(X-r,Y-r,r*2,r*2);ctx.globalAlpha=1
}
function line(X,Y,U,V,size,color){
 ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(U,V);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke()
}
let last=performance.now()
function draw(now){
 let dt=Math.min(.08,(now-last)/1000);last=now
 let t=now*.001,m=active?music.currentTime:0,phase=m/.75%1,pulse=active?Math.pow(1-phase,4):.25+.24*sin(t*3)
 const rise=clamp((m-.13)/2.25),peak=clamp((m-30)/6)*clamp((46-m)/6)
 energy*=Math.exp(-dt*.16);glint*=Math.exp(-dt*3);flash*=Math.exp(-dt*6);wind*=Math.exp(-dt*1.3)
 lift*=Math.exp(-dt*.82);wave+=dt*.65;swirl*=Math.exp(-dt*.69)
 skyTime+=dt*(1+Math.abs(wind)*1.35)
 const idle=now-lastMove>1450 && !down
 body.classList.toggle('quiet',idle&&active)
 const ease=1-Math.exp(-dt*(idle?2:12))
 x+=((idle&&active?.55+.105*sin(t*.74):tx)-x)*ease
 y+=((idle&&active?.46+.049*sin(t):ty)-y)*ease
 let X=x*W,Y=y*H,ax=.5*W,ay=.737*H
 let power=(.92+.31*energy+.28*glint+.39*peak+.115*pulse)*clamp((48-m)/4)
 let rootX=.5+(x-.5)*.86,rootY=.59* (1-rise)+rise*(.19+.55*y)
 rootY=Math.min(rootY,.58-.115*rise)
 if(scene)scene(skyTime,active?rootX:.6,active?rootY:.47,active?power*(.09+.91*clamp(m/.85)):.18,active?rise:1,energy+peak*.45,flash,wave,lift,wind,boltX,yaw,x,y,exploring)
 ctx.clearRect(0,0,W,H)
 if(exploring){trail.length=0;requestAnimationFrame(draw);return}
 ctx.lineWidth=1;ctx.globalCompositeOperation='lighter'
 skyAccents(dt)
 // Lake pulses and the filament bundle drawn up from the water
 for(let i=0;i<5;i++){
   let f=(i+(active?phase:t*.55%1))/5,r=(.025+.22*f)*S
   ctx.strokeStyle='rgba(255,225,163,'+((1-f)*(.48+pulse*.45))+')'
   ctx.beginPath();ctx.ellipse(ax,ay,r,r*.092,0,0,2*pi);ctx.stroke()
 }
 ctx.save();ctx.translate(ax,ay);ctx.scale(1,.12);glow(0,0,S*.24,.48+pulse*.5);ctx.restore()
 if(active){
   let radius=S*(.013+.092*(1-phase))
   ctx.lineWidth=1.25;ctx.beginPath();ctx.ellipse(ax,ay,radius,radius*.17,0,0,2*pi)
   ctx.strokeStyle='rgba(255,239,178,'+phase+')';ctx.stroke()
 }
 let endX=active?rootX*W:X,endY=active?rootY*H:Y
 if(active)glow(endX,endY,S*.09,.55)
 for(let i=-21;i<=21;i++){
   let d=S*i*.00155
   ctx.strokeStyle='rgba(197,255,215,'+((active?.18:.09)*(.7+.45*sin(i*3+t)))+')';ctx.lineWidth=1
   ctx.beginPath();ctx.moveTo(ax+d,ay)
   ctx.bezierCurveTo(ax+d+S*(.14+.04*sin(i*13+t)),ay-S*.04,endX-S*.13+d*.8+S*.023*sin(i*4-t),endY+S*.08,endX+d*.22,endY)
   if(active)ctx.quadraticCurveTo((X+endX)/2+d,(Y+endY)/2,X,Y)
   ctx.stroke()
 }
 if(!scene){
   for(let i=0;i<500;i++){
     let v=i/500,u=W*v,h=endY*(1-.6*Math.abs(v-rootX))+.04*H*sin(11*v+t)
     let grad=ctx.createLinearGradient(u,h,u,0);grad.addColorStop(0,'#94fbc3ac');grad.addColorStop(1,'#ac6dff00')
     line(u,h,u+(ax-u)*.4,0,1.6,grad)
   }
 }
 for(let f of flakes){
   if(swirl>.02){
     const dx=(f[0]-.5)*W,dy=(f[1]-.44)*H
     const angle=dt*swirl*spin*(1.7+3*f[2])*clamp(1-Math.hypot(dx,dy)/(.78*S))
     f[0]=.5+(dx*Math.cos(angle)-dy*sin(angle))/W
     f[1]=.44+(dy*Math.cos(angle)+dx*sin(angle))/H
   }
   f[0]=(f[0]+1+dt*(wind*.26+.01)*f[2])%1;f[1]=(1+f[1]+dt*(.01+.055*f[2]))%1
   ctx.fillStyle='rgba(218,246,255,'+(.13+.42*f[2]+.42*swirl)+')'
   ctx.beginPath();ctx.arc(f[0]*W+12*sin(t+f[1]*9),f[1]*H,.25+f[2]**4*1.5+swirl*1.2,0,pi*2);ctx.fill()
 }
 for(let i=dust.length-1;i>=0;i--){
   let p=dust[i];p[0]+=p[2]*dt;p[1]+=p[3]*dt;p[3]+=100*dt;p[4]-=dt
   if(p[4]<=0)dust.splice(i,1);else glow(p[0],p[1],4,p[4])
 }
 trail.push([X,Y,now]);while(now-trail[0][2]>260)trail.shift()
 for(let i=1;i<trail.length;i++)line(...trail[i-1].slice(0,2),...trail[i].slice(0,2),2,'rgba(255,222,166,'+(.55*i/trail.length)+')')
 ctx.globalCompositeOperation='source-over'
 if(!scene){
 // Ivory baton with a turned handle, pivoting around the tip.
 ctx.save();ctx.translate(X,Y);ctx.rotate(Math.atan2(H*1.04-Y,Math.max(S*.28,W*.94-X)))
 const length=Math.hypot(W,H)*1.2,grip=Math.min(length,S*.51)
 ctx.shadowColor='#020815';ctx.shadowBlur=5
 ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(grip,-2.6);ctx.lineTo(grip,2.6);ctx.fillStyle='#ffe7bf';ctx.fill()
 line(grip,0,length+S*.24,0,12,'#0d1825');line(grip,0,length+S*.24,0,3,'#394252')
 for(let p of [0,6,9,28])line(grip+p,-6,grip+p,6,2,'#d5af73')
 ctx.restore()}
 ctx.globalCompositeOperation='lighter'
 glow(X,Y,S*(.054+.042*glint+.012*pulse),1)
 ctx.fillStyle='white';ctx.beginPath();ctx.arc(X,Y,2.8,0,2*pi);ctx.fill()
 requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
