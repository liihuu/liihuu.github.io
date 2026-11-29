// Room units, with the front of the chair facing -Z.
export function buildChair({part,tri,tube,shell}){
  const x=-.68,z=.77,tau=2*Math.PI
  const frame='#39454c',fabric='#63748a',edge='#516176'
  const rounded=n=>Math.sign(n)*Math.abs(n)**.58

  // Sweep a rounded profile around the cushion and close its two faces.
  function upholstery(profile,point,color){
    const rows=profile.map(([r,h])=>Array.from({length:48},(_,i)=>{
      const a=tau*i/48
      return point(r*rounded(Math.cos(a)),r*rounded(Math.sin(a)),h)
    }))
    const normals=rows.map((ring,j)=>ring.map((_,i)=>{
      const along=rows[Math.min(j+1,rows.length-1)][i].map((v,k)=>v-rows[Math.max(0,j-1)][i][k])
      const around=ring[(i+1)%48].map((v,k)=>v-ring[(i+47)%48][k])
      const n=[along[1]*around[2]-along[2]*around[1],along[2]*around[0]-along[0]*around[2],along[0]*around[1]-along[1]*around[0]]
      const len=Math.hypot(...n)||1
      return n.map(v=>v/len)
    }))
    for(let j=1;j<rows.length;j++)for(let i=0;i<48;i++){
      const k=(i+1)%48
      for(const corners of [[[j-1,i],[j,i],[j,k]],[[j-1,i],[j,k],[j-1,k]]]){
        tri(corners.map(([r,c])=>rows[r][c]),color,corners.map(([r,c])=>normals[r][c]))
      }
    }
    for(const j of [0,rows.length-1]){
      const center=point(0,0,profile[j][1])
      for(let i=0;i<48;i++){
        const k=(i+1)%48
        tri(j===0?[center,rows[j][i],rows[j][k]]:[center,rows[j][k],rows[j][i]],color)
      }
    }
  }

  part('chairBase')
  tube([x,.162,z],[x,.41,z],.076,.065,frame)
  tube([x,.40,z],[x,.64,z],.043,.041,'#889398')
  for(let i=0;i<5;i++){
    const a=tau*i/5,c=Math.cos(a),s=Math.sin(a)
    const basePoint=(r,y,offset=0)=>[x+r*c-offset*s,y,z+r*s+offset*c]
    // Each tapered spoke ends at the swivel pin between a pair of wheels.
    const sections=[[.032,.225,.059,.036],[.145,.209,.053,.032],
      [.36,.170,.038,.026],[.471,.157,.029,.023]]
    const rings=sections.map(([r,y,w,h])=>Array.from({length:12},(_,k)=>{
      const b=tau*k/12
      return basePoint(r,y+h*rounded(Math.sin(b)),w*rounded(Math.cos(b)))
    }))
    for(let j=1;j<rings.length;j++)for(let k=0;k<12;k++){
      const n=(k+1)%12
      tri([rings[j-1][k],rings[j][k],rings[j][n]],frame)
      tri([rings[j-1][k],rings[j][n],rings[j-1][n]],frame)
    }
    tube(basePoint(.471,.166),basePoint(.471,.105),.026,.025,frame)
    for(const side of [-1,1]){
      tube(basePoint(.471,.092,side*.008),basePoint(.471,.092,side*.043),.061,.061,'#344045')
      tube(basePoint(.471,.092,side*.043),basePoint(.471,.092,side*.046),.033,.030,'#5c686c')
    }
  }

  part('chair')
  shell(x,z,[[.595,.24,.29,.065],[.627,.32,.38,.080],[.671,.35,.42,.085]],frame)
  const seat=(u,v,h)=>[x+.47*u,.735+h+.017*u*u-.015*Math.max(0,-v)**3,z-.035+.395*v]
  upholstery([[.18,-.072],[.87,-.070],[.95,-.052],[.98,-.026]],seat,frame)
  upholstery([[.94,-.038],[.99,-.018],[1,.014],[.983,.047],[.94,.068],
    [.83,.077],[.58,.077],[.25,.073]],seat,fabric)

  // The lumbar pad sits forward of the upper back. Both mount on the rear fork.
  function backPad(y,width,height,depth,color){
    const back=(u,v,h)=>[x+width*u*(1+.044*v),y-height*v,
      z+depth-.082*u*u-.048*v+h]
    upholstery([[.18,-.053],[.79,-.054],[.94,-.043],[1,-.018],
      [1,.012],[.96,.033],[.83,.040],[.47,.041],[.18,.041]],back,color)
  }
  backPad(1.067,.325,.095,.283,edge)
  backPad(1.342,.398,.194,.340,fabric)
  tube([x,.641,z+.11],[x,.79,z+.31],.053,.048,frame)
  tube([x,.78,z+.305],[x,1.09,z+.34],.048,.044,frame)
  for(const side of [-1,1]){
    tube([x,1.071,z+.34],[x+side*.203,1.283,z+.354],.040,.029,frame)
    tube([x+side*.203,1.283,z+.351],[x+side*.203,1.283,z+.367],.046,.043,'#48565e')
    tube([x+side*.33,.679,z+.036],[x+side*.418,.805,z+.056],.034,.030,frame)
    tube([x+side*.418,.794,z+.056],[x+side*.423,1.038,z+.028],.030,.025,frame)
    shell(x+side*.423,z-.052,[[1.022,.089,.293,.038],[1.038,.109,.336,.047],
      [1.063,.111,.343,.048],[1.075,.095,.321,.043]],'#4a555f')
  }
}
