// V57. Author the spine in image space so the folds meet the same composer
// corners at every zoom. Build the section itself in 3D, in camera basis.
import { RIBBON_GLASS } from '/__lumina/source/core/performance.js'

const { columns, rows } = RIBBON_GLASS
const { sin, cos, exp, tanh, PI, hypot } = Math
const add = (a,b) => a.map((v,i) => v+b[i])
const sub = (a,b) => a.map((v,i) => v-b[i])
const scale = (a,k) => a.map(v => v*k)
const unit = a => scale(a,1 / hypot(...a))
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a]
const bell = (x,w) => exp(-((x/w)**2))
const turn = (x,at,length) => .5 + .5*tanh((x-at)/length)

// Ice, a recessed return and a thinner gold face. The narrowest part of
// one sheet always falls on a broad face of another.
const folds = [
  { size:1, depth:0, shift:0, pitch:0 },
  { size:.88, depth:-.47, shift:.016, pitch:.48 },
  { size:.85, depth:.46, shift:-.017, pitch:-.43 },
]

function pose(x,layer) {
  const { depth, shift, pitch, size } = folds[layer]
  const valley = bell(x-.215,.177), scoop = bell(x-.654,.137)
  const lift = bell(x-1.12,.262)
  const spine = .006 + .087*valley + .028*scoop - .151*lift
  const arch = sin(12.4*x - 1.32)
  // Bring the two lower silhouettes tangent at the trough. The return
  // tucks behind the warm fold before the blue face opens out.
  const y = spine + [0, -.004*arch-.004*bell(x-.262,.071),
    .004*arch+.010*bell(x-.211,.066)][layer]
  const z = .19 + .21*sin(PI*x) + depth
  const a = x + shift
  const roll = pitch - 2.84 + 3.04*turn(a,.205,.165)
    + 2.62*turn(a,.475,.145) + 2.85*turn(a,.79,.136)
  const width = size*(.023 + .022*bell(x-.152,.21) + .018*bell(x-.82,.132)
    - .007*bell(x-.218,.064))
  return { y,z,roll,width }
}

function ridgeAt(x,layer) {
  return .35*sin(8*x+.75*layer)
}

function mesh(layer,model,vertices,indices) {
  const camera = unit(sub(model.eye,model.target))
  const up = [0,1,0], right = unit(cross(up,camera))
  const range = hypot(...sub(model.eye,model.target))
  const span = 2*range / hypot(model.viewProj[0],model.viewProj[8])
  const centers = [], points = []
  const stride = rows+1, start = layer*(columns+1)*stride
  let index = layer*columns*rows*6
  function spine(x) {
    const {y,z} = pose(x,layer)
    const length = span*(1-z/range)
    return add(add(model.target,scale(camera,z)), add(scale(right,(x-.5)*length),scale(up,-y*length)))
  }
  for (let i=0; i<=columns; i++) {
    const x = 1.08 - 1.16*i/columns
    const c = spine(x)
    const { roll,width } = pose(x,layer)
    const axis = unit(sub(spine(x-.0001),spine(x+.0001)))
    const w = unit(cross(axis,camera)), b = cross(axis,w)
    const section = [[0,0,0]]
    const bend = .30 + .30*cos(10*x - layer*.56)
    const ridge = ridgeAt(x,layer)
    // Integrating a unit tangent keeps the glass from swelling when it turns.
    for (let j=1; j<=rows; j++) {
      const u = (2*j-1)/rows-1
      const angle = roll + bend*u + .23*tanh((u-ridge)/.073) + .52*u**5
      const d = add(scale(w,cos(angle)),scale(b,sin(angle)))
      section.push(add(section[j-1],scale(d,2*span*width/rows)))
    }
    const origin = sub(c,section[rows/2])
    centers.push(c)
    for (const point of section) points.push(add(origin,point))
  }
  const at = (i,j) => points[Math.max(0,Math.min(columns,i))*stride + Math.max(0,Math.min(rows,j))]
  for (let i=0; i<=columns; i++) {
    const x = 1.08-1.16*i/columns
    const ridge = ridgeAt(x,layer)
    for (let j=0; j<=rows; j++) {
      const k = start+i*stride+j
      const tangent = unit(sub(at(i+1,j),at(i-1,j)))
      const normal = unit(cross(tangent,sub(at(i,j+1),at(i,j-1))))
      vertices.set([...at(i,j),...normal,...tangent, i/columns,2*j/rows-1,ridge,layer,...centers[i]],16*k)
      if (i===columns || j===rows) continue
      const next = k+stride
      indices.set([k,next,next+1,k,next+1,k+1],index)
      index += 6
    }
  }
}

export async function buildLayers(profile) {
  const vertices = new Float32Array(folds.length*(columns+1)*(rows+1)*16)
  const indices = new Uint32Array(folds.length*columns*rows*6)
  const model = profile.camera(3.28)
  for (let i=0; i<folds.length; i++) {
    await new Promise(resolve => setTimeout(resolve,0))
    mesh(i,model,vertices,indices)
  }
  return { vertices, indices, indexCount:indices.length }
}
