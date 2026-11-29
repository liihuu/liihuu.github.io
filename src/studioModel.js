import { buildFloorObjects } from './floorObjects'
import { keyboardKeys } from './keyboardLayout'
import { buildChair } from './studioChair'
import { buildDeveloper } from './developerFigure'
import { buildTaskLamp } from './taskLamp'
import { drinkSurface, objects } from './studioObjects'

// Coordinates are in room units. Y is up and the two open walls face +X and +Z.
const TAU = 2 * Math.PI
const sub = (a,b) => a.map((v,i) => v-b[i])
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
const unit = v => v.map(n => n/(Math.hypot(...v)||1))
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255)

export const clockCenter=[-.34,3.48,-2.17]

export function studioModel (parts=[]) {
  const vertices = []
  function part(kind,details){
    if(parts.length)parts[parts.length-1].end=vertices.length
    parts.push({kind,start:vertices.length,end:vertices.length,...details})
  }
  const colors = new Map()
  function tri (points, color, normals, uvs, movement = [0,0,0]) {
    if (!colors.has(color)) colors.set(color,rgb(color))
    const flat = normals ? null : unit(cross(sub(points[1],points[0]),sub(points[2],points[0])))
    points.forEach((p,i) => vertices.push(...p,...(normals?.[i] || flat),...colors.get(color),...(uvs?.[i] || [-1,-1]),movement[i]))
  }
  function quad (a,b,c,d,color,uv) {
    tri([a,b,c],color,null,uv && [uv[0],uv[1],uv[2]])
    tri([a,c,d],color,null,uv && [uv[0],uv[2],uv[3]])
  }
  function box (x,y,z,w,h,d,color,uv) {
    const points = Array.from({length:8},(_,i) => [x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2])
    for (const face of [[4,5,7,6],[1,0,2,3],[5,1,3,7],[0,4,6,2],[6,7,3,2],[0,1,5,4]]) {
      quad(...face.map(i=>points[i]),color,uv)
    }
  }
  // Horizontal rounded sections can taper independently: useful for moulded
  // shells, keycaps and garments with a distinct waist and shoulders.
  function shell(x,z,sections,color,topRegion) {
    let previous
    for(const [y,w,d,r,shift=0] of sections){
      const ring=[]
      for(let corner=0;corner<4;corner++){
        const cx=(corner===0 || corner===3 ? 1 : -1)*(w/2-r)
        const cz=(corner<2 ? 1 : -1)*(d/2-r)
        for(let k=0;k<=4;k++){
          const angle=(corner+k/4)*Math.PI/2
          ring.push([x+cx+r*Math.cos(angle),y,z+shift+cz+r*Math.sin(angle)])
        }
      }
      if(previous)ring.forEach((point,i)=>{
        const j=(i+1)%ring.length
        quad(previous[i],point,ring[j],previous[j],color)
      })
      previous=ring
    }
    const [,width,depth]=sections.at(-1)
    for(let i=1;i<previous.length-1;i++){
      const points=[previous[0],previous[i+1],previous[i]]
      const coords=topRegion && points.map(([px,,pz])=>[
        (topRegion[0]+((px-x)/width+.5)*topRegion[2])/2048,
        (topRegion[1]+((pz-z)/depth+.5)*topRegion[3])/2048
      ])
      tri(points,color,null,coords)
    }
  }
  function oval (x,y,z,rx,ry,rz,color,motion=0,tilt=0) {
    const rotate = ([a,b,c]) => [a,b*Math.cos(tilt)-c*Math.sin(tilt),b*Math.sin(tilt)+c*Math.cos(tilt)]
    function point(i,j) {
      const phi = TAU*i/18, lat = Math.PI*(j/12-.5)
      const n = [Math.cos(phi)*Math.cos(lat),Math.sin(lat),Math.sin(phi)*Math.cos(lat)]
      const off = rotate([rx*n[0],ry*n[1],rz*n[2]])
      return [[x+off[0],y+off[1],z+off[2]],unit(rotate([n[0]/rx,n[1]/ry,n[2]/rz]))]
    }
    const rings=Array.from({length:13},(_,j)=>Array.from({length:19},(_,i)=>point(i,j)))
    for(let j=0;j<12;j++) for(let i=0;i<18;i++) {
      const a=rings[j][i],b=rings[j][i+1],c=rings[j+1][i+1],d=rings[j+1][i]
      for(const face of [[a,b,c],[a,c,d]]) tri(face.map(v=>v[0]),color,face.map(v=>v[1]),null,[motion,motion,motion])
    }
  }
  function tube (a,b,r1,r2,color,moveA=0,moveB=0) {
    const axis=unit(sub(b,a)), u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])), v=cross(axis,u)
    function rim(p,r,i) {
      const theta=i*TAU/18
      const n=u.map((val,k)=>val*Math.cos(theta)+v[k]*Math.sin(theta))
      return [p.map((val,k)=>val+r*n[k]),n]
    }
    for(let i=0;i<18;i++){
      const lo=rim(a,r1,i), hi=rim(b,r2,i), nextLo=rim(a,r1,i+1), nextHi=rim(b,r2,i+1)
      tri([lo[0],nextLo[0],hi[0]],color,[lo[1],nextLo[1],hi[1]],null,[moveA,moveA,moveB])
      tri([hi[0],nextLo[0],nextHi[0]],color,[hi[1],nextLo[1],nextHi[1]],null,[moveB,moveA,moveB])
      tri([b,hi[0],nextHi[0]],color,[axis,axis,axis],null,[moveB,moveB,moveB])
      const neg=axis.map(n=>-n)
      tri([a,nextLo[0],lo[0]],color,[neg,neg,neg],null,[moveA,moveA,moveA])
    }
  }
  const uv = (x,y,w,h) => [[x,y+h],[x+w,y+h],[x+w,y],[x,y]].map(p=>p.map(n=>n/2048))
  const wood='#bb8157', edge='#98613f', baseboard='#bcb7aa', charcoal='#313d43', cream='#f0dbc1'
  const keyboardCase='#babdb9'
  // Continue the floor and walls past the camera so the viewport is inside the room.
  // At minimum pitch, the bottom corners can meet the floor over 50 units away.
  const roomEnd=80, wallHeight=40
  for (let x=-3; x<roomEnd; x+=6) for (let z=-2.25; z<roomEnd; z+=4.5) {
    quad([x,.03,z+4.5],[x+6,.03,z+4.5],[x+6,.03,z],[x,.03,z],'#ffffff',uv(32,684,960,768))
  }
  // Negative UVs select untextured materials. The second component selects the neutral lighting for wall finishes.
  const plasterColor='#d7d4c9'
  const wallFinishUV=Array(4).fill([-1,-2])
  box((roomEnd-3.1)/2,wallHeight/2,-2.28,roomEnd+3.1,wallHeight,.13,plasterColor,wallFinishUV)
  // Build the side wall around the opening so the glass can sit inside the reveal.
  function sideWall(bottom,top,left,right){
    box(-3.04,(bottom+top)/2,(left+right)/2,.13,top-bottom,right-left,plasterColor,wallFinishUV)
  }
  sideWall(0,wallHeight,-2.5,-1.46)
  sideWall(0,wallHeight,1.30,roomEnd)
  sideWall(0,1.08,-1.46,1.30)
  sideWall(3.16,wallHeight,-1.46,1.30)
  // Sweep one profile around the inside corner. Both runs share their mitre vertices.
  const wallX=-3.04+.13/2, wallZ=-2.28+.13/2
  const trimProfile=[[.03,.075],[.24,.075],[.255,.06],[.255,0]]
  for(let i=1;i<trimProfile.length;i++){
    const [low,depth]=trimProfile[i-1], [high,nextDepth]=trimProfile[i]
    const corner=[wallX+depth,low,wallZ+depth]
    const nextCorner=[wallX+nextDepth,high,wallZ+nextDepth]
    quad(corner,[roomEnd,low,corner[2]],[roomEnd,high,nextCorner[2]],nextCorner,baseboard,wallFinishUV)
    quad([corner[0],low,roomEnd],corner,nextCorner,[nextCorner[0],high,roomEnd],baseboard,wallFinishUV)
  }

  function surface(key, texture) {
    const {x,y,z,width,height}=objects[key]
    const l=x-width/2, r=x+width/2, top=y+height/2, bottom=y-height/2
    quad([l,bottom,z],[r,bottom,z],[r,top,z],[l,top,z],'#ffffff',uv(...texture))
  }
  part('window')
  const aluminum='#b1b0ab', pullFinish='#696b68', frameWidth=.068
  const glassX=-3.075, frontX=wallX+.014, frameX=(glassX+frontX)/2
  const left=-1.46, right=1.30, bottom=1.08, top=3.16
  quad([glassX,bottom,right],[glassX,bottom,left],[glassX,top,left],[glassX,top,right],'#ffffff',uv(1080,0,940,640))
  const bevel=.012, flatWidth=frameWidth-bevel
  for(const z of [left+flatWidth/2,right-flatWidth/2]){
    box(frameX,(bottom+top)/2,z,frontX-glassX,top-bottom,flatWidth,aluminum)
  }
  for(const y of [bottom+flatWidth/2,top-flatWidth/2]){
    box(frameX,y,(left+right)/2,frontX-glassX,flatWidth,right-left-2*flatWidth,aluminum)
  }
  // A continuous chamfer catches light along the inside edge of the frame.
  function frameCorners(x,inset){
    return [[x,bottom+inset,right-inset],[x,bottom+inset,left+inset],
      [x,top-inset,left+inset],[x,top-inset,right-inset]]
  }
  const faceEdge=frameCorners(frontX,flatWidth), trackEdge=frameCorners(frontX-bevel,frameWidth)
  const recessEdge=frameCorners(glassX,frameWidth)
  for(let i=0;i<4;i++){
    const next=(i+1)%4
    quad(faceEdge[i],faceEdge[next],trackEdge[next],trackEdge[i],'#bcbcb7')
    quad(trackEdge[i],trackEdge[next],recessEdge[next],recessEdge[i],aluminum)
  }
  const innerLeft=left+frameWidth, innerRight=right-frameWidth
  const meetingZ=(left+right)/2, sashWidth=.056
  const lowerTrack=bottom+frameWidth, upperTrack=top-frameWidth
  const trackInset=.012
  // The exposed track and horizontal sash together match the width of a stile.
  const railWidth=sashWidth-trackInset
  const sashDepth=.034, sealDepth=.005
  const frontSashX=frontX-.022, rearSashX=frontSashX-sashDepth-sealDepth
  for(const x of [rearSashX,frontSashX]){
    for(const y of [lowerTrack,upperTrack]){
      box(x,y,meetingZ,.032,2*trackInset,innerRight-innerLeft,'#797c79')
    }
  }
  function slidingSash(x,start,end,color){
    const low=lowerTrack+trackInset, high=upperTrack-trackInset
    for(const z of [start+sashWidth/2,end-sashWidth/2]){
      box(x,(low+high)/2,z,sashDepth,high-low,sashWidth,color)
    }
    for(const y of [low+railWidth/2,high-railWidth/2]){
      box(x,y,(start+end)/2,sashDepth,railWidth,end-start-2*sashWidth,color)
    }
  }
  const jambInset=.006, sashStart=meetingZ-sashWidth/2
  slidingSash(rearSashX,innerLeft-jambInset,meetingZ+sashWidth/2,'#979a96')
  // A continuous seal bridges the two meeting stiles when the sash is shut.
  box((frontSashX+rearSashX)/2,(bottom+top)/2,meetingZ,sealDepth,
    upperTrack-lowerTrack-2*trackInset,sashWidth-.004,'#666963')
  part('windowSash',{travel:innerLeft-jambInset-sashStart})
  slidingSash(frontSashX,sashStart,innerRight+jambInset,'#c0c1bc')

  // The pull stands clear of the room-side meeting stile for finger clearance.
  const pullZ=sashStart+sashWidth/2, pullY=2.04
  for(const y of [pullY-.088,pullY+.088]){
    box(frontSashX+.041,y,pullZ,.050,.028,.035,pullFinish)
  }
  shell(frontSashX+.070,pullZ,[
    [pullY-.104,.019,.029,.008],[pullY-.098,.029,.039,.012],
    [pullY+.098,.029,.039,.012],[pullY+.104,.019,.029,.008]
  ],pullFinish)

  part('clock')
  const [clockX,clockY,clockZ]=clockCenter
  oval(clockX,clockY,clockZ,.30,.30,.035,'#415751')
  oval(clockX,clockY,clockZ+.018,.258,.258,.024,'#f1e9d8')
  for(let i=0;i<60;i++){
    const angle=i*TAU/60, hour=i%5===0
    const length=i%15===0?.035:hour?.025:.011
    const halfWidth=hour?.0045:.0018
    const point=(r,w)=>[clockX+r*Math.sin(angle)+w*Math.cos(angle),
      clockY+r*Math.cos(angle)-w*Math.sin(angle),clockZ+.045]
    quad(point(.231,-halfWidth),point(.231-length,-halfWidth),
      point(.231-length,halfWidth),point(.231,halfWidth),hour?'#505d56':'#948e7f')
  }

  part('shelf')
  // Shelves, books and a trailing houseplant furnish the back wall.
  box(1.71,2.60,-1.99,1.95,.09,.45,wood)
  for(const x of [1.06,2.37]) box(x,2.49,-2.1,.08,.22,.13,edge)
  const bookRed='#b85b42'
  const spines=[bookRed,'#e5b871','#425e62','#f0d5a9','#658e84']
  spines.forEach((color,i)=>{
    part('book',{note:i})
    const h=.34+.11*Math.sin(i*1.8)
    const x=1.02+i*.14
    box(x,2.65+h/2,-2.0,.099,h-.018,.218,'#dfcfaf')
    for(const offset of [-.053,.053])box(x+offset,2.65+h/2,-2,.012,h,.24,color)
    box(x,2.65+h/2,-1.885,.116,h,.018,color)
    box(1.02+i*.14,2.71,-1.877,.08,.014,.012,cream)
  })
  function planter(x,y,z,r,h,color){
    tube([x,y,z],[x,y+.94*h,z],r*.76,r,color)
    const soilY=y+h*.94+.001
    tube([x,soilY,z],[x,soilY+.002,z],r*.91,r*.91,'#504336')
    for(let i=0;i<32;i++){
      const at=(k,radius,height)=>[x+radius*Math.cos(k*TAU/32),height,z+radius*Math.sin(k*TAU/32)]
      const lip=[[r,y+.94*h],[r*1.015,y+h],[r*.90,y+h],[r*.90,soilY]]
      for(let j=1;j<lip.length;j++){
        quad(at(i,...lip[j-1]),at(i,...lip[j]),at(i+1,...lip[j]),at(i+1,...lip[j-1]),color)
      }
    }
    return soilY+.003
  }
  // Shape each blade around a curved midrib, with cupped sides and a turned tip.
  function leaf(base,angle,length,width,rise,droop,tilt,color){
    const dx=Math.cos(angle),dz=Math.sin(angle)
    let previous
    for(let j=0;j<=10;j++){
      const t=j/10
      const half=width*Math.sin(Math.PI*t)**.78*(1.18-.45*t)
      const bend=.13*length*t*t
      const mid=[base[0]+dx*length*t-dz*bend,base[1]+rise*t-droop*t*t,
        base[2]+dz*length*t+dx*bend]
      const row=[-1,-.45,0,.45,1].map(u=>[mid[0]-dz*half*u,
        mid[1]+half*(u*tilt-.26*u*u),mid[2]+dx*half*u])
      if(previous)for(let k=0;k<4;k++)quad(previous[k],previous[k+1],row[k+1],row[k],color)
      previous=row
    }
  }

  // Pothos vines rest on the front lip before hanging down past the shelf.
  part('pot')
  const shelfSoil=planter(2.17,2.65,-1.98,.155,.22,'#b9bba4')
  const vineGreens=['#708b53','#527447','#80935c','#5e804e']
  part('leaves')
  for(let i=0;i<8;i++){
    const a=i*2.4, height=.07+.045*Math.sin(i*1.8)
    const root=[2.17+.035*Math.cos(a),shelfSoil,-1.98+.035*Math.sin(a)]
    const petiole=[root[0]+.042*Math.cos(a),root[1]+height,root[2]+.042*Math.sin(a)]
    tube(root,petiole,.005,.003,'#66804e')
    leaf(petiole,a,.117,.054,.052,.079,.35*Math.cos(a),vineGreens[i%4])
  }
  for(let v=0;v<4;v++){
    const direction=[.7,2.15,1.38,-.35][v]
    const count=[9,7,5,4][v]
    let node=[2.17,shelfSoil,-1.98]
    for(let j=1;j<=count;j++){
      const reach=.092*Math.min(j,3)+.017*Math.max(0,j-3)
      const next=[2.17+Math.cos(direction)*reach+.019*Math.sin(j*.81+v),
        shelfSoil+.068*Math.sin(Math.min(j,3)*Math.PI/3)-.063*Math.max(0,j-3),
        -1.98+Math.sin(direction)*reach]
      tube(node,next,.006,.005,'#66804e')
      const angle=direction+(j%2?1:-1)*(.76+.14*Math.sin(j+v))
      const size=1-.042*j
      leaf(next,angle,.128*size,.059*size,.055,.115*size,.38*Math.sin(j+v),vineGreens[(j+v)%4])
      node=next
    }
  }

  part('desk')
  // A broad wooden desk, trestles, drawer cabinet, keyboard and mug.
  shell(.12,-.98,[[1.145,4.70,1.69,.075],[1.17,4.75,1.74,.08],[1.28,4.75,1.74,.08],[1.295,4.72,1.71,.07]],wood)
  quad([-2.20,1.296,-.16],[2.44,1.296,-.16],[2.44,1.296,-1.80],[-2.20,1.296,-1.80],'#ffffff',uv(0,1480,1000,480))
  shell(-.02,-.57,[[1.298,2.57,.83,.08],[1.306,2.56,.82,.08]],'#435458',[1080,710,896,287])
  box(.12,1.14,-.98,4.65,.06,1.65,edge)
  for(const z of [-1.66,-.32]) box(-1.97,.58,z,.15,1.15,.15,charcoal)
  for(const x of [1.415,2.225])box(x,.59,-.98,.04,1.14,1.34,'#ad9f8c')
  box(1.82,.59,-1.63,.78,1.14,.04,'#816f5f')
  box(1.82,.073,-.98,.81,.106,1.34,'#ad9f8c')
  // Fixed dividers back the reveals between drawer fronts right up to their rear face.
  for(let i=0;i<2;i++)box(1.82,.45+i*.34,-.98,.78,.046,1.34,'#816f5f')
  for(let i=0;i<3;i++){
    part('drawer')
    const trayY=.26+i*.34
    const floor=trayY-.025
    box(1.82,floor-.015,-.82,.72,.03,1.04,'#987e64')
    for(const side of [-1,1])box(1.82+side*.35,floor+.034,-.82,.023,.068,1.04,'#93775d')
    box(1.82,floor+.034,-1.33,.68,.068,.02,'#93775d')
    if(i===2){
      // Clothbound notebook, page edges, elastic closure and a sharpened pencil.
      box(1.68,floor+.04,-.89,.31,.08,.42,'#476e67')
      box(1.686,floor+.04,-.886,.302,.054,.416,'#e4d8bd')
      box(1.78,floor+.081,-.89,.024,.006,.42,'#283e3d')
      tube([1.91,floor+.018,-.69],[1.99,floor+.018,-1.04],.018,.018,'#ce9745')
      tube([1.99,floor+.018,-1.04],[2.0,floor+.018,-1.08],.018,.003,'#d5b48a')
    }else if(i===1){
      // Coiled charging cable with a plug and a separate USB stick.
      const cablePoint=t=>[1.70+.132*Math.cos(t),floor+.015+.003*t, -.91+.116*Math.sin(t)]
      for(let j=0;j<24;j++)tube(cablePoint(j*TAU/16),cablePoint((j+1)*TAU/16),.012,.012,'#e2ddce')
      const end=cablePoint(1.5*TAU)
      tube(end,[1.58,end[1],-.72],.012,.012,'#e2ddce')
      box(1.58,end[1],-.70,.052,.033,.063,'#c4c7bd')
      box(1.97,floor+.029,-.90,.099,.058,.20,'#ad6349')
      box(1.97,floor+.029,-1.025,.077,.026,.05,'#b1b7b3')
    }else{
      // A small driver and three spare batteries with exposed positive terminals.
      tube([1.58,floor+.04,-.71],[1.64,floor+.04,-.91],.04,.032,'#b96d42')
      tube([1.64,floor+.04,-.91],[1.70,floor+.04,-1.11],.013,.01,'#b5bdba')
      for(const x of [1.84,1.92,2.0]){
        tube([x,floor+.032,-.78],[x,floor+.032,-.94],.032,.032,'#475b61')
        tube([x,floor+.032,-.94],[x,floor+.032,-.985],.032,.032,'#c79862')
        tube([x,floor+.032,-.985],[x,floor+.032,-.996],.016,.016,'#c6cbc3')
      }
    }
    box(1.82,.28+i*.34,-.285,.79,.31,.05,'#d9d1bf')
    const pullY=.34+i*.34
    for(const x of [1.71,1.93])
      box(x,pullY,-.241,.025,.029,.043,'#424b49')
    shell(1.82,-.212,[[pullY-.017,.258,.028,.009],
      [pullY-.012,.266,.037,.012],[pullY+.011,.266,.037,.012],
      [pullY+.016,.258,.028,.009]],charcoal)
  }
  part('project')
  // A bent sheet of aluminum sweeps from the broad foot to the rear hinge.
  shell(.05,-1.42,[[1.297,.66,.46,.035],[1.313,.68,.47,.036],
    [1.323,.66,.45,.031],[1.33,.43,.097,.022,-.161],
    [1.36,.40,.069,.019,-.176],[1.42,.37,.053,.015,-.17],
    [1.730,.29,.054,.015,-.025],[1.810,.30,.065,.018,.025]],'#b5b9b7')
  // Offset the glass outline in its own plane, including around each corner.
  const rimWidth=.043, glassRadius=.036
  const panelY=(1.520+2.879)/2
  const monitorCase='#dedede'
  const glass=[],outerEdge=[],rearLip=[],panelBack=[]
  for(let corner=0;corner<4;corner++){
    const cx=objects.project.x+(corner===0 || corner===3?1:-1)*(objects.project.width/2+.049-glassRadius)
    const cy=panelY+(corner<2?1:-1)*((2.879-1.520)/2-glassRadius)
    for(let segment=0;segment<=8;segment++){
      const angle=(corner+segment/8)*Math.PI/2
      const point=(r,z)=>[cx+r*Math.cos(angle),cy+r*Math.sin(angle),z]
      glass.push(point(glassRadius,-1.321))
      outerEdge.push(point(glassRadius+rimWidth,-1.321))
      rearLip.push(point(glassRadius+rimWidth-.005,-1.353))
      panelBack.push(point(glassRadius+rimWidth-.026,-1.391))
    }
  }
  for(let i=0;i<glass.length;i++){
    const j=(i+1)%glass.length
    tri([[.05,panelY,-1.321],glass[i],glass[j]],'#171b1d')
    quad(glass[i],outerEdge[i],outerEdge[j],glass[j],monitorCase)
    quad(outerEdge[i],rearLip[i],rearLip[j],outerEdge[j],monitorCase)
    quad(rearLip[i],panelBack[i],panelBack[j],rearLip[j],monitorCase)
    tri([[.05,panelY,-1.391],panelBack[j],panelBack[i]],monitorCase)
  }
  tube([.05,2.848,-1.322],[.05,2.848,-1.317],.012,.011,'#40494e')
  surface('project',[0,0,1024,440])
  part('monitorSwitch')
  const power=objects.monitorSwitch
  tube([power.x,power.y,-1.321],[power.x,power.y,power.z],.018,.017,'#59605f')
  tube([power.x,power.y,power.z],[power.x,power.y,power.z+.002],.014,.014,'#989f9c')
  part('portrait')
  const portrait=objects.portrait
  const rim=.0136
  const halfW=portrait.width/2+rim,halfH=portrait.height/2+rim
  const framePoint=(x,y,depth=0)=>[portrait.x+x,portrait.y+y,portrait.z-y*portrait.rake-depth]
  const corners=[[-halfW,-halfH],[halfW,-halfH],[halfW,halfH],[-halfW,halfH]]
  const front=corners.map(([x,y])=>framePoint(x,y,.0016))
  const back=corners.map(([x,y])=>framePoint(x,y,.0232))
  quad(...front,'#ad8864')
  quad(...back.slice().reverse(),'#725940')
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    quad(front[i],back[i],back[j],front[j],'#8d7056')
  }
  quad(...corners.map(([x,y])=>framePoint(x-Math.sign(x)*rim,y-Math.sign(y)*rim)),
    '#ffffff',uv(1070,1500,340,400))
  // A hinged rear stay and the lower rail form a stable triangle on the desktop.
  for(const dx of [-.0448,.0448]){
    tube(framePoint(dx,.052,.0232),[portrait.x+dx,1.3024,portrait.z-.1312],.0064,.0064,'#847561')
  }
  tube([portrait.x-.0448,1.3024,portrait.z-.1312],[portrait.x+.0448,1.3024,portrait.z-.1312],.0064,.0064,'#847561')

  part('handheld')
  const handheld=objects.handheld
  const consoleScale=handheld.width/.66
  const depth=handheld.height/consoleScale
  const consoleStart=vertices.length
  // The bottom casting rolls under the lip. A narrow gasket separates the halves.
  shell(0,0,[[-.046,.606,depth-.038,.042],[-.037,.646,depth-.012,.052],
    [-.023,.66,depth,.055]],bookRed)
  shell(0,0,[[-.023,.66,depth,.055],[-.019,.657,depth-.003,.054]],'#342f36')
  shell(0,0,[[-.019,.658,depth-.002,.054],[-.009,.66,depth,.055],
    [.002,.652,depth-.008,.052],[.008,.634,depth-.024,.047]],bookRed)

  // Smoked cover glass, a printed mask, and a reflective LCD under the glass.
  shell(0,-.012,[[.0082,.381,.239,.029],[.012,.373,.231,.026]],'#5a4a50')
  shell(0,-.012,[[.012,.373,.231,.026],[.014,.368,.226,.024]],
    '#303a35',[1474,1514,360,220])

  // Set the rubber rocker and crowned action buttons into dark sockets.
  tube([-.244,.008,0],[-.244,.010,0],.061,.059,'#805f68')
  tube([-.244,.010,0],[-.244,.012,0],.052,.052,'#565953')
  for(const [w,d] of [[.101,.033],[.033,.101]]){
    shell(-.244,0,[[.012,w,d,.006],[.020,w,d,.006],
      [.024,w-.006,d-.006,.005]],'#363e3b')
  }
  for(const [x,z] of [[.217,.022],[.273,-.027]]){
    tube([x,.008,z],[x,.011,z],.030,.029,'#72575f')
    tube([x,.011,z],[x,.018,z],.024,.024,'#ac9c85')
    tube([x,.018,z],[x,.024,z],.024,.021,'#ede0c9')
  }
  for(const x of [-.033,.033]){
    shell(x,.125,[[.008,.041,.014,.006],[.011,.038,.012,.005]],'#584a51')
  }
  for(let i=0;i<4;i++){
    shell(.214+.015*i,.085,[[.0082,.007,.028,.003]],'#5d4953')
  }
  // Charging port on the near edge, visible at a low viewing angle.
  box(.008,-.022,depth/2,.064,.015,.002,'#424943')
  box(.008,-.023,depth/2+.0015,.042,.003,.002,'#989989')
  for(let i=consoleStart;i<vertices.length;i+=12){
    vertices[i]=handheld.x+vertices[i]*consoleScale
    vertices[i+1]=handheld.y+vertices[i+1]*consoleScale
    vertices[i+2]=handheld.z+vertices[i+2]*consoleScale
  }

  part('keyboard')
  const pitch=.096,keyboardLeft=-1.18
  const center=keyboardLeft+9.2*pitch, keyTop=1.363
  shell(center,-.545,[[1.306,1.79,.616,.035],[1.313,1.827,.642,.042],
    [1.329,1.827,.642,.042],[1.335,1.815,.630,.039]],keyboardCase)
  for(const {row,column,width,color,label,atlasX,atlasY} of keyboardKeys){
    const x=keyboardLeft+(column+width/2)*pitch
    const z=-.797+row*pitch+(row>0?.024:0)
    part('key',{label,x,y:keyTop,z})
    const base=width*pitch-.009,top=base-.006
    shell(x,z,[[1.335,base,.087,.011],[1.354,base,.087,.011],
      [keyTop-.0005,top,.081,.010]],color)
    const half=top/2-.005
    quad([x-half,keyTop,z+.032],[x+half,keyTop,z+.032],[x+half,keyTop,z-.032],[x-half,keyTop,z-.032],
      '#ffffff',uv(atlasX+1,atlasY+1,width*48-2,32))
  }
  part('mouse')
  // A continuous touch surface arches gently toward the palm.
  const mouseX=.91,mouseZ=-.49
  function mouseSurface(t,a){
    const envelope=Math.max(0,Math.sin(t))**.74
    const x=mouseX+.115*envelope*Math.sin(a)
    const z=mouseZ-.19*Math.cos(t)
    const rise=.066+.012*Math.sin(t-.7)
    return [x,1.328+rise*envelope*Math.max(0,Math.cos(a))**.86,z]
  }
  const mouseRows=32,mouseCols=24
  const mouseMesh=Array.from({length:mouseRows+1},(_,i)=>
    Array.from({length:mouseCols+1},(_,j)=>{
      const t=Math.PI*i/mouseRows,a=Math.PI*(j/mouseCols-.5)
      const across=sub(mouseSurface(t,a+.001),mouseSurface(t,a-.001))
      const along=sub(mouseSurface(Math.min(Math.PI,t+.001),a),mouseSurface(Math.max(0,t-.001),a))
      return {point:mouseSurface(t,a),normal:i===0?[0,0,-1]:i===mouseRows?[0,0,1]:unit(cross(along,across))}
    }))
  for(let i=0;i<mouseRows;i++){
    for(let j=0;j<mouseCols;j++){
      const a=mouseMesh[i][j],b=mouseMesh[i+1][j],c=mouseMesh[i+1][j+1],d=mouseMesh[i][j+1]
      for(const face of [[a,b,c],[a,c,d]])tri(face.map(v=>v.point),'#ecebe2',face.map(v=>v.normal))
    }
    for(const j of [0,mouseCols]){
      const edge=[mouseMesh[i][j].point,mouseMesh[i+1][j].point]
      if(j===0)edge.reverse()
      let previous=edge
      for(const [y,scale,color] of [[1.324,.995,'#e1e1d8'],[1.321,.982,'#818682'],
        [1.312,.958,'#babdb9'],[1.306,.90,'#a0a5a1']]){
        const ring=edge.map(([x,,z])=>[mouseX+(x-mouseX)*scale,y,mouseZ+(z-mouseZ)*scale])
        quad(previous[0],previous[1],ring[1],ring[0],color)
        previous=ring
      }
    }
  }
  // The button split follows the crown and meets the recessed wheel surround.
  for(let i=1;i<14;i++){
    const center=mouseCols/2
    tube(mouseMesh[i][center].point,mouseMesh[i+1][center].point,.0016,.0016,'#95978f')
  }
  const [wheelX,wheelY,wheelZ]=mouseSurface(1.06,0)
  oval(wheelX,wheelY,wheelZ,.024,.003,.041,'#686e68',0,-.23)
  const axleY=wheelY-.024, radius=.038
  tube([wheelX-.016,axleY,wheelZ],[wheelX+.016,axleY,wheelZ],radius,radius,'#424843')
  for(let i=-3;i<=3;i++){
    const angle=i*.29
    const y=axleY+radius*Math.cos(angle), z=wheelZ+radius*Math.sin(angle)
    tube([wheelX-.014,y,z],[wheelX+.014,y,z],.0016,.0016,'#7c8179')
  }
  part('cup')
  const [cupX,liquidY,cupZ]=drinkSurface
  const cupProfile=[[.112,1.30],[.130,1.315],[.145,1.561],[.143,1.57],
    [.136,1.573],[.130,1.568],[.128,liquidY]]
  for(let i=0;i<48;i++){
    const ringPoint=(r,y,k)=>[cupX+r*Math.cos(k*TAU/48),y,cupZ+r*Math.sin(k*TAU/48)]
    for(let j=1;j<cupProfile.length;j++){
      const [r0,y0]=cupProfile[j-1],[r1,y1]=cupProfile[j]
      quad(ringPoint(r0,y0,i),ringPoint(r1,y1,i),ringPoint(r1,y1,i+1),ringPoint(r0,y0,i+1),
        j<3?'#e0ba83':'#f1d6ac')
    }
    // A narrow meniscus rises against the inner glaze.
    quad(ringPoint(.128,liquidY+.002,i),ringPoint(.122,liquidY,i),
      ringPoint(.122,liquidY,i+1),ringPoint(.128,liquidY+.002,i+1),'#aa7954')
    tri([[cupX,liquidY,cupZ],ringPoint(.122,liquidY,i+1),ringPoint(.122,liquidY,i)],'#734631')
  }
  oval(cupX-.045,liquidY+.001,cupZ-.032,.035,.0008,.007,'#be8962')
  const handleAngle=Math.PI/6
  function handlePoint(t){
    const radius=.13+.12*Math.sin(t)
    return [cupX+radius*Math.cos(handleAngle),1.44+.09*Math.cos(t),cupZ+radius*Math.sin(handleAngle)]
  }
  for(let i=0;i<12;i++){
    tube(handlePoint(i*Math.PI/12),handlePoint((i+1)*Math.PI/12),.027,.027,'#e0ba83')
  }
  part('lamp')
  buildTaskLamp({tri,tube,part})

  buildFloorObjects({part,tri})
  buildChair({part,tri,tube,shell})
  buildDeveloper({tri,oval,tube,shell,part})
  parts[parts.length-1].end=vertices.length
  return new Float32Array(vertices)
}
