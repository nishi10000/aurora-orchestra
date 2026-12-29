import {PlaneGeometry} from 'three'
import {ImprovedNoise} from 'three/examples/jsm/math/ImprovedNoise.js'

// Nested ridges rise beyond a flat, flooded basin. World units are kilometres.
export function mountains(lite){
 const noise=new ImprovedNoise(),n=lite?480:768
 const mesh=new PlaneGeometry(28,28,n,n)
 const pos=mesh.attributes.position
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getY(i),r=Math.hypot(x,z)
   const valley=.48+.52*Math.min(1,Math.abs(x)/3.5)
   let h=0,l=.36,gain=1
   for(let j=0;j<7;j++){
     const v=Math.max(0,1-Math.abs(noise.noise(x*l,3.14+j,z*l))*1.65)
     h+=v*v*gain
     gain*=.474;l*=2.07
   }
   const coast=3.2+noise.noise(x*.37,8,z*.37)*1.5
   const scale=Math.max(0,Math.min(1,(r-coast)/4.4))
   const height=scale*valley*(.15+h*.82)-.065
   pos.setXYZ(i,x,height,z)
 }
 // Thermal erosion. Each step transfers loose material to the steepest
 // neighbour above the angle of repose, conserving the total height.
 const delta=new Float32Array(pos.count), stride=n+1, talus=28/n*.84
 const offsets=[-1,1,-stride,stride]
 for(let k=0;k<5;k++){
   delta.fill(0)
   for(let j=1;j<n;j++)for(let i=1;i<n;i++){
     const idx=j*stride+i,h=pos.getY(idx)
     if(h<0)continue
     let drop=talus,to=idx
     for(let s=0;s<4;s++){
       const other=idx+offsets[s],diff=h-pos.getY(other)
       if(diff>drop){drop=diff;to=other}
     }
     const transfer=.2*(drop-talus)
     delta[idx]-=transfer;delta[to]+=transfer
   }
   for(let j=0;j<pos.count;j++)pos.setY(j,pos.getY(j)+delta[j])
 }
 mesh.computeVertexNormals()
 return mesh
}
