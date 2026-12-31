const $=s=>document.querySelector(s),lake=$('#lake'),air=$('#air'),ctx=air.getContext('2d'),body=document.body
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
const guide=$('#guide'),endButton=$('#end'),listen=$('#listen')
let ac,orchestra,ready=false,muted=false,starting=false,mode='idle'
let tape=[],phrase,origin=0,cursor=0,elapsed=0,previous=null
let timer,scheduled=0
const accents=[],waves=new Float32Array(16)
let hue=0,palette=0
function queueReplay(){
 const now=ac.currentTime-origin
 while(scheduled<tape.length&&tape[scheduled].time<=now+.45){
   const event=tape[scheduled++]
   if(event.time>=now-.09)orchestra.play(event,origin)
 }
}
let pitch=0,pass=-30,until=-1,dragY=0,manual=0
let down=false,exploring=false,yaw=0,dragX=null,pending=null
let x=.72,y=.805,tx=x,ty=y,lastMove=-10,energy=0,lift=0,wind=0
const smooth=(lo,hi,t)=>{const u=clamp((t-lo)/(hi-lo));return u*u*(3-2*u)}
const path=[]
function controls(){
 body.classList.toggle('play',mode!=='idle')
 endButton.hidden=mode==='idle'
 listen.hidden=mode!=='idle'||!tape.length
 $('#look').setAttribute('aria-pressed',exploring)
 body.classList.toggle('explore',exploring)
 $('#look').hidden=!scene||mode==='replay'
 $('footer span').textContent=tape.length?'タップで新しく演奏':'好きなところをタップして演奏'
}
function apply(event){
 if(event.encounter)pass=event.time
 if(event.dive)until=pass+8.9
 else if(event.y<.42)until=-1
 tx=event.x;ty=event.y
 lastMove=event.time
 if(event.full||event.tap||event.circle||!accents.length||event.time-accents[0].time>.38){
   accents.unshift(event)
   if(accents.length>4)accents.pop()
 }
 palette=event.hue
 energy=Math.min(1,energy+(event.full?.88:.36)+.24*event.size)
 lift=Math.max(lift,1-event.y)
 wind=event.wind
 if(event.circle)wind=event.circle
}
function conduct(nx,ny,size,speed,circle=0,tap=true){
 if(mode!=='live')return
 const time=Math.max(0,ac.currentTime-origin)
 if(tape.length&&time-tape.at(-1).time<(tap?.046:.095)&&!circle)return
 const event=compose({time,tap,x:nx,y:ny,size,speed,circle,wind:clamp(.5+nx-tx)*2-1,first:!tape.length},phrase)
 tape.push(event);orchestra.play(event,origin);apply(event)
}
async function start(nx,ny,replay=false,force=.62){
 if(starting||mode!=='idle')return
 starting=true
 try{
   if(!ac){
     ac=new AudioContext({latencyHint:'interactive'})
     orchestra=createOrchestra(ac)
   }
   await Promise.all([ac.resume(),orchestra.ready])
   orchestra.volume.gain.value=muted?0:1
   ready=true;mode=replay?'replay':'live'
   accents.length=0;response=breeze=exposure=updraft=hue=palette=0;cursor=elapsed=energy=wind=lift=0;lastMove=-10;previous=null;path.length=0
   pitch=manual=0;pass=-30;until=-1
   x=.72;y=.805;tx=x;ty=y;exploring=false
   origin=ac.currentTime+.018
   if(replay){
     scheduled=0;queueReplay();timer=setInterval(queueReplay,60)
   }else{
     tape=[];phrase={chord:0,since:-10,turn:0,index:0,last:-10,flourish:-10}
     conduct(nx,ny,force,.21)
     previous={x:nx,y:ny,t:ac.currentTime,distance:0}
   }
   controls()
 }catch(err){
   console.error(err);mode='idle';controls()
   $('footer span').textContent='音を読み込めません。再読み込みしてください'
 }finally{starting=false}
}
function finish(){
 if(mode==='idle')return
 clearInterval(timer)
 orchestra.silence()
 pitch=manual=0;until=-1;pass=-30
 mode='idle';down=false;pending=null;previous=null;exploring=false
 body.classList.remove('quiet')
 controls()
}
function motion(nx,ny){
 const now=ac.currentTime
 if(!previous||now-previous.t>.44){
   path.length=0;previous={x:nx,y:ny,t:now,distance:0}
   if(now-origin-lastMove>.55)conduct(nx,ny,.32,.2,0,false)
 }
 const step=Math.hypot((nx-previous.x)*W,(ny-previous.y)*H)/S
 if(step<.005)return
 const speed=clamp(step/Math.max(.012,now-previous.t)/2.45)
 const distance=previous.distance+step
 const velocity=.76*(previous.speed??speed)+.24*speed
 previous={x:nx,y:ny,t:now,distance,speed:velocity}
 path.push({x:nx,y:ny,t:now})
 while(path.length&&now-path[0].t>1.9)path.shift()
 let area=0,length=0,circle=0
 for(let i=path.length-2;i>=0;i--){
   const p=path[i],q=path[i+1]
   area+=((p.x-nx)*(q.y-ny)-(p.y-ny)*(q.x-nx))*W*H/(S*S)
   length+=Math.hypot((p.x-q.x)*W,(p.y-q.y)*H)/S
   if(Math.abs(area)>.033&&Math.abs(area)>length*length*.085&&Math.hypot((nx-p.x)*W,(ny-p.y)*H)<S*.087){
     circle=Math.sign(area);path.length=0;break
   }
 }
 const gap=now-origin-tape.at(-1).time
 if(circle||(distance>.32&&gap>.14)||(distance>.075&&gap>.54-.36*velocity)){
   conduct(nx,ny,clamp(distance*1.82),velocity,circle,false)
   previous.distance=0
 }
 tx=nx;ty=ny;lastMove=now-origin
}
endButton.onclick=finish
listen.onclick=()=>start(.5,.5,true)
$('#how').onclick=()=>{if(ready&&mode!=='idle')ac.suspend();guide.showModal()}
guide.onclose=()=>{if(ready&&mode!=='idle')ac.resume()}
guide.onclick=e=>{if(e.target===guide)guide.close()}
$('#sound').onclick=()=>{
 muted=!muted;body.classList.toggle('mute',muted)
 if(ready)orchestra.volume.gain.setTargetAtTime(muted?0:1,ac.currentTime,.015)
}
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():body.requestFullscreen()
if(!document.fullscreenEnabled)$('#full').hidden=true
$('#look').onclick=()=>{manual=pitch;exploring=!exploring;dragX=null;down=false;previous=null;controls()}
addEventListener('pointerdown',e=>{
 if(!e.isPrimary||guide.open||e.target.closest('nav,dialog')||mode==='replay')return
 document.activeElement?.blur()
 if(exploring){dragY=e.clientY;dragX=e.clientX;return}
 const nx=e.clientX/W,ny=e.clientY/H
 if(mode==='idle'&&e.pointerType!=='mouse'){pending={id:e.pointerId,x:nx,y:ny};return}
 down=true
 if(mode==='idle')start(nx,ny)
 else{
   conduct(nx,ny,.43,.27);path.length=0
   previous={x:nx,y:ny,t:ac.currentTime,distance:0}
 }
})
for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{
 if(!e.isPrimary)return
 down=false;dragX=null
 if(!pending||pending.id!==e.pointerId)return
 const p=pending;pending=null
 if(type==='pointerup'&&!guide.open&&!exploring)start(clamp(e.clientX/W),clamp(e.clientY/H),false,clamp(.58+Math.abs(p.y-e.clientY/H)))
})
addEventListener('pointermove',e=>{
 if(!e.isPrimary||guide.open||mode==='replay')return
 if(exploring){
   if(dragX!==null){manual=1.43*clamp(manual/1.43+(dragY-e.clientY)/H);dragY=e.clientY;yaw+=(dragX-e.clientX)*2.1/H;dragX=e.clientX}
   return
 }
 if(e.target.closest('nav,dialog')||mode!=='live'||!down)return
 motion(clamp(e.clientX/W),clamp(e.clientY/H))
})
addEventListener('keydown',e=>{
 if(guide.open||e.repeat||exploring)return
 if(e.code==='Escape')finish()
 if(e.code!=='Space'||e.target!==body)return
 e.preventDefault()
 if(mode==='idle')start(.53,.49)
 else if(mode==='live')conduct(tx,ty,.68,.38)
})
controls()
let last=performance.now(),response=0,breeze=0,exposure=0,updraft=0
// The trail belongs to the distant sky. No point light follows the baton.
function nightSky(){
 ctx.save()
 ctx.globalCompositeOperation='lighter'
 for(const e of accents){
   const age=elapsed-e.time
   if(!e.full)continue
   const count=e.first||e.circle?4:2
   for(let i=0;i<count;i++){
     const u=(age-.28-i*.38)/(.91+.1*i)
     if(u<0||u>1)continue
     const k=(e.variant*17+i*7)%11/11
     const side=e.x>.5?1:-1
     const X=(.35+.42*k+side*.26*(.45-u))*W
     const Y=(.036+.075*((i+e.variant)%3)+u*.19)*H
     const dx=side*S*.22,dy=-.081*S
     const grad=ctx.createLinearGradient(X,Y,X+dx,Y+dy)
     grad.addColorStop(0,'#fff7d6');grad.addColorStop(.18,'#8fc5e0a6');grad.addColorStop(1,'#609ce000')
     ctx.globalAlpha=Math.sin(pi*u)*.8
     ctx.strokeStyle=grad;ctx.lineWidth=i? .9:1.4
     ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X+dx,Y+dy);ctx.stroke()
     const head=ctx.createRadialGradient(X,Y,0,X,Y,8)
     head.addColorStop(0,'#ffffff');head.addColorStop(.18,'#d5eeff8a');head.addColorStop(1,'#8cbbff00')
     ctx.fillStyle=head;ctx.fillRect(X-8,Y-8,16,16)
   }
 }
 ctx.restore()
}

function draw(now){
 const dt=Math.max(0,Math.min(.18,(now-last)/1000));last=now
 if(guide.open){requestAnimationFrame(draw);return}
 const active=mode!=='idle'
 if(active)elapsed=Math.max(0,ac.currentTime-origin)
 if(mode==='replay'){
   while(cursor<tape.length&&tape[cursor].time<=elapsed)apply(tape[cursor++])
   if(elapsed>tape.at(-1).time+5.5&&elapsed>until+1.3)finish()
 }
 const ease=rate=>1-Math.exp(-dt*rate)
 energy*=Math.exp(-dt*.53);lift*=Math.exp(-dt*1.05);wind*=Math.exp(-dt*.95)
 response+=(energy-response)*ease(3.25)
 updraft+=(lift-updraft)*ease(2.6)
 breeze+=(wind-breeze)*ease(1.65)
 hue+=(palette-hue)*ease(1.6)
 waves.fill(0)
 accents.forEach((e,i)=>{
   const age=elapsed-e.time
   waves.set([age,e.x,e.hue,(e.full?1.06:.53)*(1-smooth(2.1,4.1,age))],4*i)
 })
 const idle=elapsed-lastMove>.92
 body.classList.toggle('quiet',active&&idle)
 const rest=mode==='idle'||idle||(!down&&elapsed-lastMove>.45)
 const follow=ease(rest?2.75:15)
 x+=((mode==='idle'?.72:rest?.78:tx)-x)*follow
 y+=((mode==='idle'?.805:rest?1.09:ty)-y)*follow
 const age=active?elapsed:-4
 const passage=elapsed-pass
 const target=exploring?manual:active&&elapsed<until?1.39*smooth(.19,1.84,passage):0
 pitch+=(target-pitch)*ease(2.95)
 const tilt=(1-smooth(0,.6,pitch))*(.82*smooth(.12,3.7,age)*(1-smooth(4,8.5,age))+.16*response)
 const opening=smooth(0,.3,age)*(1-smooth(.55,3.55,age))
 exposure+=((active?.62+.79*response+.20*updraft:0)-exposure)*ease(2.5)
 const power=active?exposure+.51*opening:0
 if(scene)scene(elapsed,power,response,0,updraft,breeze,.5,yaw,x,y,exploring||y>1.02,age,1-response,tilt,waves,hue,pitch,passage)
 ctx.clearRect(0,0,W,H)
 if(active&&!exploring&&pitch<.09)nightSky()
 if(!scene&&active){
   ctx.globalAlpha=clamp(power)
   for(let i=0;i<360;i++){
     const u=i/360,v=.32+.061*sin(6*u+elapsed*.09)+.026*sin(13*u+elapsed*.14)
     const g=ctx.createLinearGradient(0,v*H,0,0)
     g.addColorStop(0,'#66b39788');g.addColorStop(1,'#58528d00')
     ctx.fillStyle=g;ctx.fillRect(u*W,0,W/360+1,v*H)
   }
   ctx.globalAlpha=1
 }
 requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
