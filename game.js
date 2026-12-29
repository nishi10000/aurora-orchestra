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
let active=false,down=false,x=.72,y=.805,tx=x,ty=y,energy=0,flash=0,lastHit=-1,lastMove=0,travel=0,wind=0
const stroke=[],meteors=[]
let lift=0,boltX=.5,nextBolt=0,nextLift=0,nextCircle=0
let chain=0,best=0,skyTime=0
let lastDirected=-1
const chordTime=4,mainTime=5.5
const smooth=(lo,hi,t)=>{
 const u=clamp((t-lo)/(hi-lo))
 return u*u*(3-2*u)
}
function cueNow(){
 if(active && music.currentTime<chordTime-.28)music.currentTime=chordTime-.28
}
function gesture(nx,ny,now){
 while(stroke.length && now-stroke[0].t>1300)stroke.shift()
 const prev=stroke.at(-1)
 if(prev && Math.hypot((prev.x-nx)*W,(prev.y-ny)*H)<S*.009)return
 stroke.push({x:nx,y:ny,t:now})
 const start=stroke.find(p=>now-p.t<235)
 const dy=ny-start.y
 if(music.currentTime<chordTime){
   if(stroke.some(point=>point.y-ny>.12))cueNow()
   return
 }
 if(Math.abs(dy)*H>Math.abs(nx-start.x)*W*1.35){
   if(dy>.205 && now>nextBolt){boltX=.2+.6*Math.random();flash=.54;nextBolt=now+2600}
   if(dy<-.17 && now>nextLift){lift=1;nextLift=now+580}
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
     wind=Math.sign(area);nextCircle=now+1250;stroke.length=0;break
   }
 }
}
function skyAccents(dt){
 for(let i=meteors.length-1;i>=0;i--){
   const star=meteors[i];star.age+=dt
   if(star.age>1.6){meteors.splice(i,1);continue}
   if(star.age<0)continue
   const u=star.age/1.6,xx=(star.x-u*.39)*W,yy=(star.y+u*.27)*H
   const g=ctx.createLinearGradient(xx,yy,xx+.15*W,yy-.104*H)
   g.addColorStop(0,'#fffad9');g.addColorStop(1,'#bbeeff00')
   ctx.globalAlpha=sin(pi*u)*.58;line(xx,yy,xx+.15*W,yy-.104*H,1.3,g)
   ctx.globalAlpha=1
 }
}

function hit(){

 if(music.currentTime<chordTime)return
 const beat=(music.currentTime-chordTime)/.75,n=Math.round(beat)
 if(n===lastHit||Math.abs(beat-n)>.25)return
 chain=n-lastHit<=2?chain+1:1;best=Math.max(best,chain)
 if(chain%3===0){
   meteors.push({age:-.25,x:.55+Math.random()*.48,y:Math.random()*.15})
 }
 lastHit=n;energy=Math.min(1,energy+.21)
}
function begin(){
 if(!active){
   $('small').textContent='I　 ──　 AWAKENING'
   music.currentTime=0;lastDirected=-1;skyTime=0;active=true;body.classList.add('play')
   chain=best=0;energy=exposure=response=updraft=breeze=0;lastHit=-1;nextLift=nextBolt=nextCircle=0;
   wind=flash=lift=0;meteors.length=stroke.length=0;lastMove=performance.now();tx=.59;ty=.61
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
 if(active){lastDirected=music.currentTime;tx=e.clientX/W;ty=e.clientY/H;lastMove=performance.now()}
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
   if(start.y-e.clientY>.12*S){cueNow();lift=1}
 }
})
addEventListener('pointermove',e=>{
 if(pendingStart && pendingStart.id===e.pointerId){
   pendingStart.rise=clamp((pendingStart.y-e.clientY)/(.36*S))
   return
 }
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
 lastDirected=music.currentTime
 if(lastMove && now-lastMove<120){
   travel+=Math.hypot(nx-tx,ny-ty)
   wind=Math.max(-1,Math.min(1,wind+(nx-tx)*3))

   if(travel>.105){hit();travel=0}
 }
 lastMove=performance.now();tx=nx;ty=ny
})
addEventListener('keydown',e=>{if(!exploring&&!help.open&&e.code==='Space'&&!e.repeat&&e.target===body){e.preventDefault();begin()}})
const flakes=Array.from({length:58},()=>[Math.random(),Math.random(),Math.random()])
function line(X,Y,U,V,size,color){
 ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(U,V);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke()
}
let last=performance.now(),response=0,updraft=0,breeze=0,exposure=0
function draw(now){
 const dt=Math.max(0,Math.min(.25,(now-last)/1000));last=now
 const score=active?music.currentTime:0
 const m=Math.max(0,score-mainTime)
 const age=score-chordTime
 const calm=smooth(.7,3.4,score)*(1-smooth(4.25,8.25,score))
 const tilt=smooth(4.06,7.85,score)*(1-smooth(8.1,13.8,score))
 const endFade=1-smooth(44,48,m)
 const ease=rate=>1-Math.exp(-rate*dt)
 const peak=clamp((m-26)/10)*clamp((46-m)/6)
 const swell=clamp(m/4)*clamp((48-m)/5)
 // The sky keeps its own clock. Conducting affects emission, never the shape.
 if(active&&!help.open)skyTime=score
 if(!active)skyTime+=dt*.52
 energy*=Math.exp(-dt*.27);lift*=Math.exp(-dt*.84)
 flash*=Math.exp(-dt*4.5);wind*=Math.exp(-dt*.75)
 response+=(energy-response)*ease(2.3)
 updraft+=(lift-updraft)*ease(1.7)
 breeze+=(wind-breeze)*ease(1.25)
 const target=.84+.09*swell+.32*peak+.36*response+.24*updraft
 const opening=1.07*smooth(-.13,.38,age)*(1-smooth(.69,4.9,age))
 exposure+=(target-exposure)*ease(1.42)
 const idle=now-lastMove>1550&&!down
 body.classList.toggle('quiet',active&&(idle||score<8))
 // A tap conducts the pickup automatically. A real upstroke can cue the chord early.
 const rest=idle||!active
 const pickup=smooth(1.3,3.7,score)
 const downstage=smooth(4.5,6.7,score)
 const reach=pendingStart?.rise||0
 const readyX=.72-.125*pickup-.09*reach
 const readyY=.805-.22*pickup-.27*reach
 const contact=smooth(3.65,4.03,score)
 const openingX=readyX-.102*contact+.25*downstage
 const openingY=readyY-.292*contact+.81*downstage
 const scripted=score<4.35||(lastDirected<4.15&&score<6.9)
 const follow=ease(scripted?17:rest?2.6:14)
 x+=((scripted?openingX:rest?.78:tx)-x)*follow
 y+=((scripted?openingY:rest?1.09:ty)-y)*follow
 const power=active?(exposure+opening)*smooth(-.16,.12,age)*endFade:0
 if(scene)scene(skyTime,power,response,flash,updraft,breeze,boltX,yaw,x,y,exploring||y>1.02,age,calm,tilt)
 ctx.clearRect(0,0,W,H)
 if(exploring){requestAnimationFrame(draw);return}
 ctx.globalCompositeOperation='lighter'
 if(!scene){
   ctx.globalAlpha=clamp(power)
   for(let i=0;i<450;i++){
     const u=i/450,v=.32+.061*sin(6*u+skyTime*.09)+.026*sin(13*u+skyTime*.14)
     const g=ctx.createLinearGradient(0,v*H,0,0)
     g.addColorStop(0,'#66b39788');g.addColorStop(1,'#58528d00')
     line(u*W,v*H,(u-.04)*W,0,W/450,g)
   }
   ctx.globalAlpha=1
   line(x*W,y*H,W*.93,H,2,'#89939b')
 }
 skyAccents(dt)
 for(const f of flakes){
   f[0]=(f[0]+1+dt*(breeze*.15+.008)*f[2])%1
   f[1]=(f[1]+dt*(.008+.049*f[2])*(1-.9*calm))%1
   ctx.fillStyle='rgba(195,213,224,'+(.03+.14*f[2]+.13*Math.abs(breeze))+')'
   ctx.beginPath();ctx.arc(f[0]*W+8*sin(skyTime+f[1]*9),f[1]*H,.22+f[2]**4*1.1,0,pi*2);ctx.fill()
 }
 requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
