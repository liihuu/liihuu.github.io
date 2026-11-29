import { objects } from './studioObjects.js'

// Sculpt the seated developer in room units. Head details share a local frame
// so the hair and headphones all follow the gaze toward the chart.
export function buildDeveloper({tri,oval,tube,part=()=>{}}) {
  const px=-.68
  const tau=Math.PI*2
  const skin='#d69a77', cloth='#bc7356', denim='#465566'
  const unit=v=>{const length=Math.hypot(...v)||1;return v.map(n=>n/length)}
  const diff=(a,b)=>a.map((v,i)=>v-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

  function skinSurface(rows,color,motion=()=>0,materialUV=null) {
    const count=rows[0].length
    const normals=rows.map((row,j)=>row.map((_,i)=>{
      const around=diff(row[(i+1)%count],row[(i+count-1)%count])
      const along=diff(rows[Math.min(j+1,rows.length-1)][i],rows[Math.max(0,j-1)][i])
      return unit(cross(along,around))
    }))
    for(let j=1;j<rows.length;j++)for(let i=0;i<count;i++){
      const k=(i+1)%count
      for(const corners of [[[j-1,i],[j,k],[j-1,k]],[[j-1,i],[j,i],[j,k]]]){
        tri(corners.map(([r,c])=>rows[r][c]),color,corners.map(([r,c])=>normals[r][c]),materialUV && corners.map(()=>materialUV),corners.map(([r])=>motion(r)))
      }
    }
  }
  // Cross sections specify height, width radius, depth radius, and centre depth.
  function torso(sections,color,fold=0) {
    skinSurface(sections.map(([y,rx,rz,z],j)=>Array.from({length:40},(_,i)=>{
      const a=i*tau/40
      const wrinkle=fold*Math.sin(a*7+j*.36)*Math.cos(2*a+j*.18)
      return [px+(rx+wrinkle)*Math.cos(a),y,z+(rz+wrinkle)*Math.sin(a)]
    })),color)
  }
  // Interpolate the seated leg through hip, kneecap and calf. The cross
  // sections turn with the leg so folds stay on the inside of the bend.
  torso([[.785,.233,.145,.741],[.818,.280,.180,.745],[.86,.286,.190,.744],
    [.920,.261,.167,.735]],denim)
  for(const side of [-1,1]){
    const x=px+side*.208, knee=.055+side*.055, ankle=knee-.17
    const shin=t=>knee+(ankle-knee)*t
    const leg=[[.126,.868,.846,.135,.105],[.150,.886,.707,.168,.144],
      [.183,.879,.496,.162,.145],[.202,.850,.285,.149,.132],
      [.208,.804,knee+.025,.141,.122],[.208,.742,knee-.013,.129,.113],
      [.208,.647,shin(.28),.115,.099],[.205,.539,shin(.52),.120,.107],
      [.206,.415,shin(.76),.109,.095],[.208,.308,shin(.94),.098,.085],
      [.208,.248,ankle,.099,.086],[.208,.216,ankle,.094,.082]]
    const steps=5
    const path=Array.from({length:(leg.length-1)*steps+1},(_,j)=>{
      const i=Math.min(leg.length-2,Math.floor(j/steps)), t=j/steps-i
      return leg[i].map((a,k)=>{
        const b=leg[i+1][k], da=(b-leg[Math.max(0,i-1)][k])*.5
        const db=(leg[Math.min(i+2,leg.length-1)][k]-a)*.5
        return a+(b-a)*t*t*(3-2*t)+t*(1-t)*(da*(1-t)-db*t)
      })
    })
    const rows=path.map(([offset,y,z,w,h],j)=>{
      const tangent=unit(diff(path[Math.min(j+1,path.length-1)].slice(0,3),
        path[Math.max(0,j-1)].slice(0,3)))
      tangent[0]*=side
      const up=unit(cross(tangent,[1,0,0])), across=cross(up,tangent)
      return Array.from({length:40},(_,i)=>{
        const a=-i*tau/40, bend=j/steps+.27*Math.cos(a)*side
        const inside=Math.max(0,Math.sin(a))
        const crease=-.015*inside*Math.exp(-((bend-5.25)**2)/.13)
          +.009*inside*Math.exp(-((bend-5.72)**2)/.17)
          +.006*Math.cos(6*bend+.9*Math.cos(a))*Math.exp(-((bend-9.85)**2)/.64)
        return [px+side*offset,y,z].map((v,k)=>
          v+(w+crease)*Math.cos(a)*across[k]+(h+crease)*Math.sin(a)*up[k])
      })
    })
    skinSurface(rows,denim)
    const hem=rows.at(-1)
    const hemRing=(drop,scale)=>hem.map(([hx,hy,hz])=>[x+(hx-x)*scale,hy-drop,ankle+(hz-ankle)*scale])
    skinSurface([hem,hemRing(.005,1.015),hemRing(.020,1.01),hemRing(.022,.92)],'#404e5d')
    // Build the sole from a footprint with a broader ball and a narrow heel.
    // Toe spring and outward foot rotation are shared by every shoe panel.
    function shoePoint(lateral,height,forward) {
      const angle=side*.12
      return [x+lateral*Math.cos(angle)+forward*Math.sin(angle),height,
        ankle+lateral*Math.sin(angle)-forward*Math.cos(angle)]
    }
    function sole(a,h,scale){
      const f=Math.cos(a)
      const forward=.09+.249*f
      const ball=.5+.5*Math.sin(f*2.4)
      const lateral=scale*.139*(.83+.17*ball)*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.78
      return shoePoint(lateral,h+.022*Math.max(f,0)**3,forward*scale)
    }
    function welt(levels,color){
      skinSurface(levels.map(([h,scale])=>Array.from({length:48},(_,i)=>sole(i*tau/48,h,scale))),color)
    }
    welt([[.033,.97],[.038,1.013],[.052,1.015]],'#796856')
    welt([[.052,1.015],[.061,1.025],[.082,1.018],[.091,.986]],'#d8c9ab')
    // The quarter and toe overlay follow the same curved surface as the laces.
    const last=[[-.155,0,.091],[-.148,.050,.177],[-.132,.082,.200],
      [-.094,.103,.216],[-.054,.111,.222],[-.015,.113,.220],
      [.028,.114,.224],[.070,.116,.229],[.110,.119,.216],[.151,.126,.194],
      [.190,.130,.171],[.231,.123,.150],[.268,.112,.138],[.300,.088,.128],
      [.324,.059,.119],[.336,.023,.115],[.338,0,.111]]
    function upperHeight(f,lateral){
      const next=last.findIndex(row=>row[0]>=f)
      const [f1,w1,h1]=last[Math.max(0,next-1)], [f2,w2,h2]=last[next]
      const t=(f-f1)/(f2-f1||1), width=w1+t*(w2-w1), top=h1+t*(h2-h1)
      const base=.089+.022*Math.max(f/.338,0)**3
      return base+(top-base)*Math.max(0,1-(width?lateral/width:0)**2)**.40
    }
    function panel(sections,color){
      skinSurface(sections.map(([f,w])=>Array.from({length:40},(_,i)=>{
        const a=i*tau/40, lateral=w*Math.cos(a)
        const y=Math.sin(a)>0?upperHeight(f,lateral):.089+.022*Math.max(f/.338,0)**3
        const overlay=.018*Math.exp(-(((f+.054)/.045)**2))-.014*Math.exp(-(((f-.231)/.047)**2))
        return shoePoint(lateral,y,f+overlay*Math.cos(a)**2)
      })),color)
    }
    panel(last.slice(0,5),'#788679')
    panel(last.slice(4,12),'#e5d7bf')
    panel(last.slice(11),'#baa58b')
    // A tapered tongue and two low suede eyestays sit flush on the instep.
    function upperStrip(profile,color){
      const grid=profile.map(([f,l,r,lift])=>Array.from({length:9},(_,i)=>{
        const u=i/8, lateral=l+(r-l)*u
        return shoePoint(lateral,upperHeight(f,lateral)+lift+.0015*Math.sin(Math.PI*u),f)
      }))
      for(let j=1;j<grid.length;j++)for(let i=0;i<8;i++){
        const a=grid[j-1][i],b=grid[j-1][i+1],c=grid[j][i+1],d=grid[j][i]
        tri([a,b,c],color);tri([a,c,d],color)
      }
    }
    upperStrip([[.043,-.036,.036,.004],[.055,-.051,.051,.005],
      [.112,-.049,.049,.002],[.182,-.038,.038,.001]],'#c3ad91')
    for(const sign of [-1,1]){
      const strip=[[.041,.049,.089],[.083,.051,.094],[.132,.050,.083],[.183,.041,.058]]
      upperStrip(strip.map(([f,l,r])=>[f,sign>0?l:-r,sign>0?r:-l,.003]),'#ac9c86')
    }
    for(let j=0;j<3;j++)for(const sign of [-1,1]){
      const f=.072+j*.035
      const lace=Array.from({length:9},(_,i)=>{
        const t=i/8, lateral=sign*(.057-.112*t), forward=f+.032*t
        const lift=.005+(.004+(sign+1)*.002)*Math.sin(Math.PI*t)
        return shoePoint(lateral,upperHeight(forward,lateral)+lift,forward)
      })
      skinSurface(lace.map((p,i)=>{
        const tangent=unit(diff(lace[Math.min(i+1,lace.length-1)],lace[Math.max(i-1,0)]))
        const across=unit(cross([0,1,0],tangent)), up=cross(tangent,across)
        return Array.from({length:8},(_,k)=>p.map((v,axis)=>
          v+.0038*Math.cos(tau*k/8)*across[axis]-.0026*Math.sin(tau*k/8)*up[axis]))
      }),'#efe3ca')
    }

  }

  torso([[.829,.23,.18,.76],[.85,.293,.208,.75],[.89,.306,.221,.75],[.92,.31,.222,.75]],'#9a5b46')
  const shirtSections=[[.895,.304,.221,.75],[.925,.323,.236,.743],[.969,.335,.244,.736],[1.01,.321,.224,.735],
    [1.09,.313,.224,.715],[1.18,.315,.239,.68],[1.28,.341,.252,.653],
    [1.38,.366,.26,.621],[1.45,.385,.246,.594],[1.495,.362,.215,.572],
    [1.53,.295,.177,.564],[1.55,.166,.134,.546]]
  // Cut two armholes into the shirt. The sleeves reuse the boundary vertices,
  // including their averaged normals, so the shoulder is one cloth surface.
  const shirt=shirtSections.map(([y,rx,rz,z],j)=>Array.from({length:40},(_,i)=>{
    const a=i*tau/40, fold=.006*Math.sin(a*7+j*.36)*Math.cos(2*a+j*.18)
    return [px+(rx+fold)*Math.cos(a),y,z+(rz+fold)*Math.sin(a)]
  }))
  const shirtFaces=[], sleeveFaces=new Map(), normalSum=new Map()
  function addQuad(faces,normals,a,b,c,d){
    for(const points of [[a,b,c],[a,c,d]]){
      const normal=cross(diff(points[1],points[0]),diff(points[2],points[0]))
      for(const p of points){
        if(!normals.has(p))normals.set(p,[0,0,0])
        const sum=normals.get(p)
        for(let k=0;k<3;k++)sum[k]+=normal[k]
      }
      faces.push(points)
    }
  }
  const wrists=new Map()
  const bottom=6, top=10, half=4
  for(let j=0;j<shirt.length-1;j++)for(let i=0;i<40;i++){
    if(j>=bottom && j<top && (i+half)%20<2*half)continue
    const k=(i+1)%40
    addQuad(shirtFaces,normalSum,shirt[j][i],shirt[j+1][i],shirt[j+1][k],shirt[j][k])
  }
  for(const side of [-1,1]){
    const center=side===1?0:20
    const at=(j,i)=>shirt[j][(center+i+40)%40]
    const rim=[]
    for(let i=half;i> -half;i--)rim.push(at(bottom,i))
    for(let j=bottom;j<top;j++)rim.push(at(j,-half))
    for(let i=-half;i<half;i++)rim.push(at(top,i))
    for(let j=top;j>bottom;j--)rim.push(at(j,half))

    const wristX=px+.13+side*.26, wristZ=-.29+side*.025
    const handPoint=(lateral,y,z)=>{
      const lift=.063*Math.max(0,Math.min(1,(z+.225)/.24))
      return [wristX+side*lateral,y+lift-.065*lateral,wristZ+z]
    }
    function handRing(z,w,h,y,shift=0){
      return Array.from({length:rim.length},(_,j)=>{
        const a=side*tau*j/rim.length
        return handPoint(shift+w*Math.cos(a),y+h*Math.sin(a),z)
      })
    }
    const cuff=[
      handRing(.112,.074,.057,1.399),handRing(.078,.079,.060,1.402),
      handRing(.038,.077,.058,1.405),handRing(.014,.073,.053,1.405),
      handRing(.014,.055,.037,1.405)
    ]
    wrists.set(side,{handPoint,cuff})
    const elbow=px+side*.388
    const stations=[[px+side*.351,1.407,.566,.132,.137],
      [px+side*.372,1.376,.493,.124,.130],[elbow,1.332,.411,.120,.127],
      [elbow+side*.019,1.263,.307,.112,.114],[elbow+side*.025,1.233,.247,.116,.111],
      [elbow+side*.014,1.232,.184,.109,.107],[elbow,1.249,.127,.098,.097],
      [elbow-side*.013,1.264,.078,.104,.103],[(elbow+wristX)/2,1.377,-.049,.094,.083],
      [...handPoint(0,1.399,.112),.074,.057]]
    const rings=stations.map(([x,y,z,w,h],j)=>{
      // The last sleeve ring is the cuff's back edge in sleeve winding order.
      if(j===stations.length-1){
        const first=side===1?0:rim.length/2
        return rim.map((_,i)=>cuff[0][(first-i+rim.length)%rim.length])
      }
      const tangent=unit(diff(stations[Math.min(j+1,stations.length-1)].slice(0,3),
        stations[Math.max(j-1,0)].slice(0,3)))
      const up=unit(cross(tangent,[1,0,0])), across=cross(up,tangent)
      return rim.map((_,i)=>{
        const angle=i*tau/rim.length
        return [x,y,z].map((v,k)=>v+w*Math.cos(angle)*across[k]+h*Math.sin(angle)*up[k])
      })
    })
    // Match the sleeve's rotation to the armhole before bridging the rings.
    let start=0, best=Infinity
    for(let offset=0;offset<rim.length;offset++){
      const error=rim.reduce((sum,p,i)=>{
        const q=rings[0][(offset+i)%rim.length]
        return sum+(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2
      },0)
      if(error<best){best=error;start=offset}
    }
    const faces=[]
    let previous=rim
    for(const ring of rings){
      const next=rim.map((_,i)=>ring[(start+i)%rim.length])
      for(let i=0;i<rim.length;i++){
        const k=(i+1)%rim.length
        addQuad(faces,normalSum,previous[i],previous[k],next[k],next[i])
      }
      previous=next
    }
    sleeveFaces.set(side,faces)
  }
  for(const [p,n] of normalSum)normalSum.set(p,unit(n))
  function emitCloth(faces){
    for(const points of faces)tri(points,cloth,points.map(p=>normalSum.get(p)))
  }
  emitCloth(shirtFaces)
  // A folded hood drapes down the back, with two lips and a central seam.
  torso([[1.255,.033,.021,.899],[1.282,.116,.044,.901],[1.33,.189,.07,.886],
    [1.39,.23,.096,.85],[1.45,.246,.117,.795],[1.51,.251,.14,.729],[1.55,.216,.136,.68],
    [1.564,.166,.091,.655]],'#ad674f',.005)
  tube([px,1.276,.935],[px,1.36,.959],.005,.006,'#d28a68')
  tube([px,1.36,.959],[px,1.427,.929],.006,.005,'#d28a68')
  // Roll the collar inward around the base of the neck, higher at the nape.
  skinSurface([[1.53,.167,.114],[1.561,.167,.120],[1.578,.147,.111],
    [1.582,.130,.102],[1.576,.111,.089]].map(([y,rx,rz])=>
    Array.from({length:64},(_,i)=>{
      const a=tau*i/64
      return [px+rx*Math.cos(a),y+.009*Math.sin(a),.533+rz*Math.sin(a)]
    })), '#995a44')

  // Elliptical facial sections narrow at the jaw and flatten across the cheeks.
  const headOrigin=[px+.029,1.874,.456]
  const screen=objects.project
  const dx=screen.x-headOrigin[0], dz=screen.z-headOrigin[2]
  const distance=Math.hypot(dx,dz), rise=screen.y-headOrigin[1]
  const yaw=Math.atan2(dx,-dz)
  // The eye midpoint is above the rotation pivot in head space.
  const eyeHeight=.017
  const nod=Math.atan2(rise,distance)-Math.asin(eyeHeight/Math.hypot(rise,distance))
  function head([x,y,z]){
    const tiltedY=y*Math.cos(nod)-z*Math.sin(nod), tiltedZ=y*Math.sin(nod)+z*Math.cos(nod)
    return [headOrigin[0]+x*Math.cos(yaw)-tiltedZ*Math.sin(yaw),headOrigin[1]+tiltedY,headOrigin[2]+x*Math.sin(yaw)+tiltedZ*Math.cos(yaw)]
  }
  const chin=-.224, crown=.269
  function faceSection(y){
    const height=(y-chin)/(crown-chin)
    const radius=Math.sqrt(Math.max(0,4*height*(1-height)))
    const jaw=1-.25*(1-height)**2
    // Bring the chin forward and tuck the underside back toward the neck.
    const lower=1-height
    return [.230*radius*jaw,.213*radius,-.105*lower**4+.016*height]
  }
  // Continuous relief keeps the nose, sockets and cheeks joined in profile.
  function facialRelief(x,y){
    const bump=(cx,cy,w,h)=>Math.exp(-(((Math.abs(x)-cx)/w)**2+((y-cy)/h)**2))
    const nose=.023*bump(0,-.011,.029,.070)+.030*bump(0,-.043,.031,.022)
      +.009*bump(.025,-.054,.018,.012)
    const lips=.011*bump(0,-.103,.056,.012)+.013*bump(0,-.120,.050,.014)
    const chinPad=.021*bump(0,-.171,.079,.034)
    return nose+lips+chinPad+.014*bump(.119,-.043,.074,.060)
      +.009*bump(.069,.055,.067,.029)-.008*bump(.089,.017,.056,.034)
  }
  function faceDepth(x,y){
    const [rx,rz,z]=faceSection(y)
    const front=Math.sqrt(Math.max(0,1-(x/rx)**2))
    return z-front*(rz+facialRelief(x,y))
  }
  function facePoint(a,y){
    const [rx,rz,z]=faceSection(y), x=rx*Math.cos(a), depth=Math.sin(a)
    return head([x,y,z+rz*depth+Math.min(0,depth)*facialRelief(x,y)])
  }

  // One continuous surface runs from the collar under the chin and up behind
  // the ears. Each meridian joins the jaw at its own height and tangent.
  const neckSteps=24, faceSteps=56, columns=96
  const meridians=Array.from({length:columns},(_,i)=>{
    const a=tau*i/columns, side=Math.cos(a), back=Math.sin(a)
    const jawY=-.167+.051*back
    const jaw=facePoint(a,jawY), above=facePoint(a,jawY+.001)
    const base=[px+.145*side,1.547+.008*back,.538+.114*back]
    const inset=[px+.077*side,1.613+.006*back,.522+.067*back]
    const under=jaw.map((v,k)=>v-(above[k]-v)*18)
    const points=Array.from({length:neckSteps},(_,j)=>{
      const t=j/neckSteps, u=1-t
      return base.map((v,k)=>u**3*v+3*u*u*t*inset[k]+3*u*t*t*under[k]+t**3*jaw[k])
    })
    for(let j=0;j<=faceSteps;j++){
      const t=j/faceSteps
      points.push(facePoint(a,jawY+(crown-jawY)*Math.sin(t*Math.PI/2)))
    }
    return points
  })
  skinSurface(meridians[0].map((_,j)=>meridians.map(points=>points[j])),skin)

  // Sweep broad locks from an offset crown. Each tapered end returns into
  // the head at the neckline, closing the silhouette even from below.
  const hairRows=26, hairColumns=144
  const hairPoints=Array.from({length:hairRows+1},(_,j)=>{
    const t=j/hairRows
    return Array.from({length:hairColumns},(_,i)=>{
      const a=tau*i/hairColumns
      const fringe=Math.max(0,-Math.sin(a))
      const roots=8*a+1.25*Math.sin(2*a+.4)+.48*Math.sin(5*a)
      const flow=roots-1.8*t
      const lock=(1+Math.cos(flow))*.5
      const edge=.003-.113*Math.sin(a)+.043*fringe*Math.cos(a)
        -(.007+.015*fringe)*((1+Math.cos(roots))*.5)**2
        -.014*Math.cos(3*a-.6)
      const start=Math.asin((edge-.04)/.265)
      const latitude=start+(Math.PI/2-start)*t
      const ring=Math.cos(latitude)
      const sweep=a+.85*t+.20*Math.sin(a)*Math.sin(Math.PI*t)
      const relief=(.011*lock**2+.0025*Math.cos(2*flow+.4)+.004*Math.sin(3*a+.6))*ring
      const y=.04+.265*Math.sin(latitude)
      const [edgeX,edgeZ,centerZ]=faceSection(edge)
      const ramp=Math.min(1,t/.24)
      const blend=ramp*ramp*(3-2*ramp)
      const rx=(edgeX*.993/Math.cos(start))*(1-blend)+(.247+relief)*blend
      const rz=(edgeZ*.993/Math.cos(start))*(1-blend)+(.246+relief)*blend
      return head([rx*ring*Math.cos(sweep)-.025*t*t,y,
        centerZ*(1-blend)+.014*blend+rz*ring*Math.sin(sweep)+.01*t])
    })
  })
  skinSurface(hairPoints,'#463c38',undefined,[-2,-1])
  // Taper each feature into the skin and follow the curvature at the temples.
  function feature(x0,x1,profile,color,offset=.001){
    let previous
    for(let i=0;i<=16;i++){
      const t=i/16,x=x0+(x1-x0)*t
      const [y,upper,lower,lift]=profile(t)
      const section=[upper,0,-lower].map((dy,k)=>
        head([x,y+dy,faceDepth(x,y+dy)-offset-(k===1?lift:0)]))
      if(previous)for(let k=0;k<2;k++){
        tri([previous[k],section[k],section[k+1]],color)
        tri([previous[k],section[k+1],previous[k+1]],color)
      }
      previous=section
    }
  }
  const arch=t=>Math.sin(Math.PI*t)
  const smile=t=>-.112+.014*(2*t-1)**2
  feature(-.054,.054,t=>[smile(t),.002*arch(t),.0045*arch(t),.0018],'#975e4f')
  feature(-.043,.043,t=>[smile(.1+.8*t)-.006,.001*arch(t),.004*arch(t),.002],'#c88870')
  part('developerArms')
  for(const side of [-1,1]){
    const ear=head([side*.216,-.028,.012])
    oval(...ear,.039,.071,.047,'#bf8469')
    function paired(inner,outer,profile,color,offset){
      const left=side===1?inner:-outer, right=side===1?outer:-inner
      feature(left,right,t=>profile(side===1?t:1-t),color,offset)
    }
    const eyeLine=t=>.012+.005*t
    paired(.046,.139,t=>[eyeLine(t),.020*arch(t),.012*arch(t),.002],'#f2ddc5')
    paired(.068,.112,t=>[.016,.016*arch(t)**.54,.011*arch(t)**.54,.002],'#4b3830',.004)
    paired(.078,.101,t=>[.017,.012*arch(t)**.56,.009*arch(t)**.56,.001],'#312b29',.007)
    const glint=side*.089-.005
    feature(glint-.004,glint+.004,t=>[.022,.003*arch(t),.003*arch(t),0],'#f2e3ca',.010)
    paired(.045,.143,t=>[eyeLine(t)+.019*arch(t),.003*arch(t),.003*arch(t),.001],'#554035',.005)
    paired(.047,.146,t=>[.060+.013*arch(t)-.006*t,.006*arch(t),.007*(1-t)**.6,.002],'#62483a')
  }

  // The padded band follows the scalp, and meets each cup behind its cushion.
  const band=Array.from({length:49},(_,i)=>{
    const a=i*Math.PI/48, c=Math.cos(a), s=Math.sin(a)
    const x=.257*c-.021*s, y=.012+.294*s, z=.042-.013*s
    return Array.from({length:20},(_,j)=>{
      const b=tau*j/20, padding=.014*Math.cos(b)
      return head([x+padding*c,y+padding*s,z+.026*Math.sin(b)])
    })
  })
  skinSurface(band,'#435451')
  for(const side of [-1,1]){
    part('developerArms')
    // Keep the cushion inside the outer cup, in the same frame as its shells.
    const cushion=Array.from({length:17},(_,j)=>{
      const a=Math.PI*(j/16-.5), ring=Math.cos(a)
      return Array.from({length:32},(_,k)=>{
        const b=tau*k/32
        return head([side*.245+.055*ring*Math.cos(b),.002+.113*Math.sin(a),.028+.085*ring*Math.sin(b)])
      })
    })
    skinSurface(cushion,'#303e40')
    // A single rounded shell joins the cushion with no stacked end caps.
    const shellProfile=[[.260,0],[.263,.067],[.271,.090],[.281,.097],
      [.290,.096],[.301,.087],[.308,.066],[.311,.052]]
    const cupRing=([x,r,depth=r*.91])=>Array.from({length:40},(_,k)=>{
      const a=tau*k/40
      return head([side*x,r*Math.cos(a),.028-side*depth*Math.sin(a)])
    })
    const shell=shellProfile.map(cupRing)
    skinSurface(shell,'#4d615d')
    const inset=cupRing([.308,.047,.047])
    skinSurface([shell.at(-1),inset],'#435650')
    skinSurface([inset,cupRing([.309,.041,.041]),cupRing([.310,0])],'#61766d')

    part('typingHand',{side})
    const {handPoint,cuff}=wrists.get(side)
    emitCloth(sleeveFaces.get(side))
    skinSurface(cuff,'#a46047',j=>side*[.28,.30,.36,.40,.40][j])
    // The finger bases follow the knuckle arch, with a shorter little-finger
    // edge. Across the palm, the heel pads sit either side of a shallow hollow.
    const fingers=[
      {x:-.059,z:-.111,length:.114,w:.020,spread:-.009},
      {x:-.018,z:-.120,length:.124,w:.021,spread:-.002},
      {x:.023,z:-.113,length:.114,w:.019,spread:.005},
      {x:.060,z:-.096,length:.094,w:.016,spread:.010}
    ]
    const count=cuff[0].length*2, half=count/2, span=half/4
    const gauss=x=>Math.exp(-x*x)
    const stations=[[.014,.055,.037,1.405,0],[-.009,.066,.034,1.411,-.002],
      [-.031,.077,.032,1.417,-.004],[-.066,.084,.030,1.423,-.003],
      [-.086,.083,.027,1.427,-.001],[0,.081,.022,1.429,0]]
    const palmRows=stations.map(([z,w,h,y,shift],row)=>Array.from({length:count},(_,i)=>{
      if(row===0){
        const rim=cuff.at(-1), k=Math.floor(i/2)
        return i%2 ? rim[k].map((v,j)=>(v+rim[(k+1)%rim.length][j])/2) : rim[k]
      }
      const a=tau*i/count, u=Math.cos(a), v=side*Math.sin(a)
      const s=Math.min(i,count-i)/half, last=row===stations.length-1
      const spread=last?1:row===4?.50:row===3?.18:0
      const x=shift+w*(u*(1-spread)+(1-2*s)*spread)
      const knuckle=Math.sin(Math.PI*(s*4%1))
      const arch=-.094-.023*Math.sin(Math.PI*s)-.014*s+.009*(1-knuckle)**2
      const depth=last?arch:z+.010*spread*(1-knuckle)
      const pad=.009*gauss((x+.046)/.029)+.005*gauss((x-.053)/.022)-.006*gauss(x/.030)
      const dorsal=.005*knuckle*spread+.003*gauss((x+.012)/.048)
      const thickness=last ? .014*Math.abs(v)**.48+.007*knuckle : h*Math.abs(v)**.76
      return handPoint(x,y+Math.sign(v)*(thickness+Math.abs(v)*(v>0?dorsal:pad)),depth)
    }))
    const palmFaces=[], thumbFaces=[], handNormals=new Map(), flex=new Map()
    const inner=half-6, outer=half+6
    // Start the thumb at an opening in the palm. The proximal pad and web
    // share its boundary; flex increases toward the interphalangeal joint.
    const web=[]
    for(let i=outer;i>inner;i--)web.push(palmRows[1][i])
    for(let j=1;j<3;j++)web.push(palmRows[j][inner])
    for(let i=inner;i<outer;i++)web.push(palmRows[3][i])
    for(let j=3;j>1;j--)web.push(palmRows[j][outer])
    const rounded=web.map((p,i)=>p.map((v,k)=>
      .60*v+.20*(web[(i+web.length-1)%web.length][k]+web[(i+1)%web.length][k])))
    web.forEach((p,i)=>p.splice(0,3,...rounded[i]))
    for(let j=0;j<palmRows.length-1;j++)for(let i=0;i<count;i++){
      if(j>=1 && j<3 && i>=inner && i<outer)continue
      const k=(i+1)%count
      addQuad(palmFaces,handNormals,palmRows[j][i],palmRows[j+1][i],palmRows[j+1][k],palmRows[j][k])
    }
    const thumb=[[-.095,1.417,-.051,.031,.024,.07],
      [-.104,1.413,-.066,.026,.022,.19],[-.113,1.408,-.088,.022,.020,.39],
      [-.115,1.404,-.108,.020,.018,.65],[-.113,1.402,-.124,.018,.016,.86],
      [-.110,1.403,-.136,.012,.011,.97],[-.109,1.403,-.140,.003,.003,1]]
    const centers=thumb.map(([x,y,z])=>handPoint(x,y,z))
    const rootCenter=web[0].map((_,k)=>web.reduce((sum,p)=>sum+p[k],0)/web.length)
    let previous=web, phase
    for(let j=0;j<thumb.length;j++){
      const tangent=unit(diff(centers[Math.min(j+1,thumb.length-1)],j?centers[j-1]:rootCenter))
      const across=unit(cross([0,1,0],tangent)), up=cross(tangent,across)
      if(j===0){
        const corner=diff(web[0],rootCenter)
        const dot=v=>v.reduce((sum,n,k)=>sum+n*corner[k],0)
        phase=Math.atan2(dot(up)/thumb[j][4],dot(across)/thumb[j][3])
      }
      const ring=web.map((_,i)=>{
        const a=phase+i*tau/web.length
        const p=centers[j].map((v,k)=>v+thumb[j][3]*Math.cos(a)*across[k]+thumb[j][4]*Math.sin(a)*up[k])
        flex.set(p,thumb[j][5])
        return p
      })
      for(let i=0;i<web.length;i++){
        const k=(i+1)%web.length
        addQuad(thumbFaces,handNormals,previous[i],previous[k],ring[k],ring[i])
      }
      previous=ring
    }
    for(let k=1;k<previous.length-1;k++){
      const points=[previous[0],previous[k],previous[k+1]]
      thumbFaces.push(points)
    }
    const knuckles=palmRows.at(-1)
    const digits=fingers.map(({x,z,length,w,spread},finger)=>{
      const first=(3-finger)*span, end=first+span
      const root=knuckles.slice(first,end+1)
      for(let i=end;i>=first;i--){
        if(i!==0 && i!==half)root.push(knuckles[count-i])
      }
      const faces=[]
      let previous=root
      const point=(t,y)=>handPoint(x+spread*t,y,z-length*t)
      // Joint and pad radii vary along the two bent phalanges and fingertip.
      const sections=[[.13,1.432,1.04,.83],[.29,1.441,.98,.81],
        [.43,1.444,1,.83],[.55,1.440,.89,.74],[.71,1.429,.85,.72],
        [.83,1.420,.79,.69],[.92,1.416,.75,.66],[.97,1.414,.60,.52],
        [1,1.414,.16,.20]]
      for(const [t,y,width,height] of sections){
        const ring=root.map((_,i)=>{
          const a=tau*(i+(first===0?0:.5))/root.length
          const p=handPoint(x+spread*t+w*width*Math.cos(a),y+side*w*height*Math.sin(a),z-length*t)
          flex.set(p,t*t*(3-2*t))
          return p
        })
        for(let i=0;i<root.length;i++){
          const k=(i+1)%root.length
          addQuad(faces,handNormals,previous[i],ring[i],ring[k],previous[k])
        }
        previous=ring
      }
      for(let k=1;k<previous.length-1;k++)faces.push([previous[0],previous[k+1],previous[k]])
      return {faces,tip:point(1,1.414),nail:point(.85,1.432),width:w}
    })
    for(const [p,n] of handNormals)handNormals.set(p,unit(n))
    function emitHand(faces){
      for(const points of faces)tri(points,skin,points.map(p=>handNormals.get(p)),null,points.map(p=>flex.get(p)||0))
    }
    emitHand(palmFaces)
    digits.forEach(({faces,tip,nail,width},finger)=>{
      part('typingFinger',{side,finger,tip})
      emitHand(faces)
      oval(...nail,.49*width,.002,.012,'#d9a68b',.94,-.48)
    })
    part('typingFinger',{side,finger:4,tip:centers.at(-1)})
    emitHand(thumbFaces)
    oval(...handPoint(-.113,1.418,-.119),.012,.003,.014,'#dfac91',.85)

  }
}
