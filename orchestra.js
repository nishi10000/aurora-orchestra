// Measured fundamentals of the four isolated recordings, in Hz.
const tuning={cello:147.6,violin:884,flute:1181,harp:293.8}
const instrumentFiles={cello:'samples/cello.wav',violin:'samples/violin.wav',flute:'samples/flute.wav',harp:'samples/harp.wav'}
const sampleBytes=Object.entries(instrumentFiles).map(async ([name,url])=>{
 const r=await fetch(url)
 if(!r.ok)throw Error(name)
 return [name,await r.arrayBuffer()]
})
function createOrchestra(ac){
 const mix=ac.createGain(),hall=ac.createConvolver(),wet=ac.createGain()
 const compressor=ac.createDynamicsCompressor(),volume=ac.createGain()
 const impulse=ac.createBuffer(2,Math.round(ac.sampleRate*3.2),ac.sampleRate)
 let seed=7451
 for(let side=0;side<2;side++){
   const data=impulse.getChannelData(side)
   let prev=0
   for(let i=Math.round(.037*ac.sampleRate);i<data.length;i++){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     prev=.74*prev+.26*(seed/2147483648-1)
     data[i]=prev*Math.exp(-2.28*i/ac.sampleRate)
   }
 }
 hall.buffer=impulse;wet.gain.value=.29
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
     const attack=name==='harp'?.004:Math.min(duration*.22,name==='cello'?.13:.085)
     const release=start+duration*.43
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

// Voicings share common tones. A gesture chooses the chord, register and pacing.
// Events contain the actual notes so that a replay never recomposes a phrase.
const voicings=[
 [38,45,50,54,57,62,64,69,74,78,81],
 [35,42,47,50,54,59,62,66,69,74,78],
 [31,38,43,50,54,57,59,62,69,74,78],
 [33,40,45,50,52,57,59,64,69,74,76]
]
function compose(g,phrase){
 const {time,x,y,size,speed,circle,first}=g
 if(!first && time-phrase.since>2.3-speed*.84){
   const options=[[1,2,3],[2,0,3],[0,3,1],[0,1,2]][phrase.chord]
   phrase.chord=options[Math.min(2,Math.floor(x*3))]
   phrase.since=time
 }
 const c=voicings[phrase.chord],notes=[]
 const add=(...params)=>notes.push(params)
 const length=2.75-1.48*speed
 const strength=.58+.42*size
 const step=Math.min(9,Math.floor((1-y)*7.9+2))
 const high=step>=7
 const wide=first||(!circle&&size>.54&&time-phrase.lastWide>.85)
 if(wide)phrase.lastWide=time
 const pluck=c[Math.min(9,Math.max(3,step))]
 add('harp',pluck,.43*strength,1.92,0,(x-.5)*.88)
 if(!circle&&(wide||time-phrase.bass>1.95)){
   add('cello',c[0],.39*strength,3.5,.012,-.21)
   phrase.bass=time
 }
 if(wide){
   add('cello',c[1],.32*strength,2.75,.055,.19)
   add('violin',c[5],.76*strength,3.1,.046,-.32)
   add('violin',c[6]+.05,.43*strength,2.52,.095,.38)
 }
 if(circle){
   const order=circle>0?[3,4,5,6,7,8,9]:[9,8,7,6,5,4,3]
   order.forEach((i,j)=>add('harp',c[i],.51-j*.024,1.65,(j+1)*(.154-.063*speed),(j-3)*.16))
 }else if(high) add('flute',c[step],.415*strength,length,.018,.23)
 else if(step>=5) add('violin',c[step],.87*strength,length,.018,-.18)
 else add('cello',c[step],.41*strength,length,.018,-.28)
 return {...g,notes,chord:phrase.chord}
}
