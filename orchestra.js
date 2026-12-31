// Measured fundamentals of the four isolated recordings, in Hz.
const tuning={cello:147.6,violin:884,flute:1181,harp:293.8,piano:294,ensemble:440,horn:293.7}
const instrumentFiles={cello:'samples/cello.wav',violin:'samples/violin.wav',flute:'samples/flute.wav',harp:'samples/harp.wav',piano:'samples/piano.wav',ensemble:'samples/ensemble.wav',horn:'samples/horn.wav'}
const sampleBytes=Object.entries(instrumentFiles).map(async ([name,url])=>{
 const r=await fetch(url)
 if(!r.ok)throw Error(name)
 return [name,await r.arrayBuffer()]
})
function createOrchestra(ac){
 const mix=ac.createGain(),hall=ac.createConvolver(),wet=ac.createGain()
 const compressor=ac.createDynamicsCompressor(),volume=ac.createGain()
 const impulse=ac.createBuffer(2,Math.round(ac.sampleRate*4.3),ac.sampleRate)
 let seed=7451
 for(let side=0;side<2;side++){
   const data=impulse.getChannelData(side)
   let prev=0
   for(let i=Math.round(.037*ac.sampleRate);i<data.length;i++){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     prev=.74*prev+.26*(seed/2147483648-1)
     data[i]=prev*Math.exp(-1.74*i/ac.sampleRate)
   }
 }
 hall.buffer=impulse;wet.gain.value=.38
 mix.connect(compressor);mix.connect(hall).connect(wet).connect(compressor)
 compressor.threshold.value=-16;compressor.ratio.value=4;compressor.knee.value=9
 compressor.connect(volume).connect(ac.destination)
 const voices=new Set(),bank={}
 const ready=Promise.all(sampleBytes.map(async item=>{
   const [name,bytes]=await item
   bank[name]=await ac.decodeAudioData(bytes.slice(0))
 }))
 function play(event,base){
   for(const [name,pitch,gain,length,delay,pan] of event.notes){
     const start=base+event.time+delay
     const src=ac.createBufferSource(),env=ac.createGain(),position=ac.createStereoPanner()
     src.buffer=bank[name]
     const rate=440*2**((pitch-69)/12)/tuning[name]
     src.playbackRate.value=rate
     const duration=Math.min(length,src.buffer.duration/rate-.015)
     const attack=['harp','piano'].includes(name)?.003:Math.min(duration*.27,name==='ensemble'?.47:name==='horn'?.29:.12)
     const release=start+duration*.46
     env.gain.setValueAtTime(0,start)
     env.gain.linearRampToValueAtTime(gain,start+attack)
     env.gain.linearRampToValueAtTime(gain*.86,release)
     env.gain.exponentialRampToValueAtTime(.0001,start+duration)
     position.pan.value=pan
     src.connect(env).connect(position).connect(mix)
     voices.add(src);src.onended=()=>voices.delete(src)
     src.start(start);src.stop(start+duration)
   }
 }
 function silence(){
   const t=ac.currentTime
   mix.gain.cancelScheduledValues(t);mix.gain.setTargetAtTime(.0001,t,.012)
   for(const src of voices)src.stop(t+.065)
   mix.gain.setValueAtTime(1,t+.075)
 }
 return {ready,play,silence,volume,voices}
}

// The chord is held across short clusters. Each tap can immediately answer
// the preceding one without building another bass section on top of it.
const harmony=[
 [38,45,50,54,57,62,64,66,69,74,78,81],
 [35,42,47,50,54,59,62,66,69,71,74,78],
 [31,38,43,50,54,57,59,62,66,69,71,74],
 [33,40,45,50,52,57,59,64,69,71,76,81]
]
const contours=[[4,5,7,8,9,8],[6,8,9,7,5,4],[5,4,6,8,7,9],[4,7,6,8,10,9]]
function compose(g,phrase){
 const {time,x,y,size,speed,circle,first,tap}=g
 const gap=time-phrase.last
 const full=first||time-phrase.since>1.82
 if(full){
   if(!first){
     const next=[[2,1,3],[2,3,0],[3,0,1],[0,1,0]][phrase.chord]
     phrase.chord=next[Math.min(2,Math.floor(x*3))]
   }
   phrase.since=time
   phrase.turn++
 }
 const variant=phrase.index++%4
 const c=harmony[phrase.chord],notes=[]
 const add=(...params)=>notes.push(params)
 const lead=Math.min(9,Math.floor(4+(1-y)*4.8))
 let melody=lead
 if(phrase.note===melody)melody+=variant%2?1:-1
 phrase.note=melody;phrase.last=time
 const touch=full?1:gap<.21?.55:gap<.44?.76:.92
 const pan=(x-.5)*.94
 const hue=[.14,.82,.38,.64][phrase.chord]*.62+(1-y)*.38
 // Initial hammer attack, with a soft upper octave.
 add('piano',c[melody],.70*touch,2.7,0,pan)
 add('harp',c[melody]+12,.16*touch,1.7,.022,-pan*.6)
 // Let the bass breathe between strokes without changing the viewpoint.
 if(y>.7 && !first && time-(phrase.bass??-10)>1.45){
   phrase.bass=time
   add('cello',c[0]-12,.39,3.6,.012,pan*.52)
   add('horn',c[1]-12,.22,3.1,.21,-pan*.6)
 }
 if(y<.33 && !full && gap>.25)add('violin',c[7],.32,2.25,.02,pan)
 if(!tap&&Math.abs(g.wind)>.16)add('harp',c[lead],.48*touch,2.1,0,pan)
 if(!tap&&y<.36)add('ensemble',c[lead],.28*touch,2.8,.035,pan)
 if(full){
   add('piano',c[0],.46,3.8,0,-.12)
   add('cello',c[0],.41,4.3,.024,-.18)
   add('cello',c[1],.29,3.9,.058,.23)
   add('horn',c[2],.31,4.0,.095,.24)
   add('ensemble',c[3],.34,4.2,.038,-.53)
   add('ensemble',c[4]+.035,.28,4.3,.125,.47)
   add('ensemble',c[5]-.036,.28,4.05,.19,.13)
   add('violin',c[7],.49,3.5,.24,-.33)
   add('flute',c[8],.20,2.1,.41,.34)
   add('flute',c[9],.18,2.3,1.16,.23)
   add('piano',c[7],.39,2.4,1.09,-pan*.65)
 }else if(gap>.32){
   const voice=y<.35?'flute':y>.69?'cello':'violin'
   add(voice,voice==='cello'?c[3]:c[melody],voice==='violin'?.56:.23,2.36-speed*.72,.035,pan*.7)
   if(size>.53||tap)add('ensemble',c[5],.21,2.41,.09,-pan)
 }
 if(full||circle||time-phrase.flourish>.72){
   phrase.flourish=time
   const pattern=circle?[3,4,5,6,7,8,9,10,11]:contours[(variant+phrase.turn-1)%4]
   const count=full||circle?pattern.length:3
   for(let i=0;i<count;i++){
     const j=circle<0?pattern.length-1-i:i
     const delay=.078+i*(circle?.09:full?.148:.119)
     add('harp',c[pattern[j]],(.41-.022*i)*touch,2.25,delay,(i/(count-1)-.5)*1.18)
   }
 }else if(gap>.19){
   add('harp',c[lead+1],.27*touch,1.5,.138,-pan)
 }
 return {...g,notes,chord:phrase.chord,full,variant,hue}
}
