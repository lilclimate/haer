import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const up = V(0,1,0)
const spin = (x=0,y=0,z=0) => new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
function random(seed:number) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
}

// Merge small parts once, then share the result across each flock or flower bed.
const cube = new T.BoxGeometry()
const orb = new T.SphereGeometry(1,10,7)
const nut = new T.IcosahedronGeometry(1,0)
const round = new T.IcosahedronGeometry(1,1)
const floret = new T.OctahedronGeometry(1)
const post = new T.CylinderGeometry(1,1,1,7)
const paint = new T.Color()
class Model {
  parts:T.BufferGeometry[] = []
  add(g:T.BufferGeometry, c:number, p:T.Vector3, s=V(1,1,1), q=spin()) {
    const h = g.index ? g.toNonIndexed() : g.clone()
    h.applyMatrix4(new T.Matrix4().compose(p,q,s))
    h.deleteAttribute('uv')
    const col = new Float32Array(h.attributes.position.count*3)
    paint.setHex(c)
    for (let j=0; j<col.length; j+=3) paint.toArray(col,j)
    h.setAttribute('color', new T.BufferAttribute(col,3))
    this.parts.push(h)
  }
  ball(c:number,p:T.Vector3,x:number,y=x,z=x,q=spin(),shape:T.BufferGeometry=orb) {
    this.add(shape,c,p,V(x,y,z),q)
  }
  box(c:number,p:T.Vector3,x:number,y:number,z:number,q=spin()) {
    this.add(cube,c,p,V(x,y,z),q)
  }
  link(c:number,a:T.Vector3,b:T.Vector3,r:number,end=r) {
    const d=b.clone().sub(a)
    const shape=end===r ? post : new T.CylinderGeometry(end/r,1,1,8)
    this.add(shape,c,a.clone().lerp(b,.5),V(r,d.length(),r),new T.Quaternion().setFromUnitVectors(up,d.normalize()))
  }
  geometry() {return mergeGeometries(this.parts)}
  build(parent:T.Object3D, shadows=true) {
    const mesh=new T.Mesh(this.geometry(),new T.MeshLambertMaterial({vertexColors:true}))
    mesh.castShadow=mesh.receiveShadow=shadows
    parent.add(mesh)
    return mesh
  }
}
type Batch = T.InstancedMesh<T.BufferGeometry,T.Material>
function batch(parent:T.Group,geometry:T.BufferGeometry,n:number,material:T.Material = new T.MeshLambertMaterial({vertexColors:!!geometry.attributes.color})) {
  const b:Batch = new T.InstancedMesh(geometry,material,n)
  b.frustumCulled=false
  b.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(b)
  return b
}
const tmpMatrix = new T.Matrix4()
function put(mesh:Batch,i:number,p:T.Vector3,q:T.Quaternion,s:number | T.Vector3,c?:number) {
  tmpMatrix.compose(p,q,typeof s==='number' ? V(s,s,s) : s)
  mesh.setMatrixAt(i,tmpMatrix)
  if(c!==undefined) mesh.setColorAt(i,paint.setHex(c))
}
function refresh(...all:Batch[]) {for(const b of all) b.instanceMatrix.needsUpdate=true}
function avoidBlocking(mesh:T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>,behind:boolean,dt:number) {
  const m=mesh.material
  const opacity=behind?.035:1
  m.opacity=dt>0 ? T.MathUtils.damp(m.opacity,opacity,10,dt) : opacity
  if(m.transparent !== (m.opacity<.99)){
    m.transparent=m.opacity<.99
    m.depthWrite=!m.transparent
    m.needsUpdate=true
  }
}
type Frame = {t:number,dt:number,x:number,z:number,yaw:number,elapsed:number,show:number}
type Site = (group:T.Group) => (f:Frame)=>void

export { V, up, spin, random, cube, orb, nut, round, floret, post, paint, Model, batch, put, refresh, avoidBlocking }
export type { Site, Frame }
