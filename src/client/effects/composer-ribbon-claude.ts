import { RIBBON_GLASS } from '../core/performance.ts'
import { RIBBON_FLOW } from '../style/tokens.ts'
import type { RibbonRenderer } from './composer-ribbon-renderer.ts'

// Project three swathes of silk onto narrow strips. Compute the billow and twist
// at the mesh columns; the fragment shader only shades the region near the silk.
const vertex = `#version 300 es
precision highp float;
uniform vec4 frame;
uniform float phase;
uniform float sweep;
out vec4 fold;
out vec4 sheen;
flat out float layer;
void main() {
  float x = float(gl_VertexID / 2) / ${RIBBON_GLASS.columns}.0;
  float side = float(gl_VertexID % 2) * 2. - 1.;
  float n = float(gl_InstanceID) - 1.;
  float wave = x*8.4 - phase*3. + n*.58;
  float turn = x*9.5 - phase*2. - n*1.15;
  float billow = .058*sin(wave) + .019*sin(1.8*wave + phase*1.4);
  float y = .58 - .11*x + .104*sin(x*9.1-.36) + billow
          + n*(.066*cos(7.5*x - phase + .2) - .018);
  float roll = cos(turn);
  float halfWidth = (.028 + .083*roll*roll) * (1.-.33*abs(n));
  float light = 14.*x - phase*5. + n*.8;
  fold = vec4(x, side*(halfWidth+.046), halfWidth, roll);
  // A single moving reflection, slightly staggered across the three folds.
  float offset = x - mix(-.16, 1.16, sweep) + .046*n + .018*roll;
  float flash = sweep < 1. ? 1.-smoothstep(.008, .17, abs(offset)) : 0.;
  sheen = vec4(sin(turn+.45), .5+.5*cos(light), .5+.5*cos(16.*x-phase*7.-n), flash);
  layer = n;
  vec2 p = frame.xy + vec2(x, y + fold.y)*frame.zw;
  gl_Position = vec4(2.*p.x-1., 1.-2.*p.y, 0., 1.);
}`

const fragment = `#version 300 es
precision highp float;
in vec4 fold;
in vec4 sheen;
flat in float layer;
uniform vec3 clay;
uniform float dark;
uniform float reveal;
uniform vec4 card;
out vec4 color;

float lobe(float distance, float radius) {
  float z = distance/radius;
  return exp2(-z*z);
}
void main() {
  float x = fold.x, u = fold.y/fold.z;
  float aa = max(.002, fwidth(u));
  float ridge = u-.74*sheen.x;
  float rim = abs(u)-1.;
  float edge = 1.-smoothstep(-aa, aa, rim);
  float vein = lobe(ridge, .011+.53*aa);
  float lip = lobe(rim+.028, .017+.60*aa);
  float centre = lobe(ridge+.20*fold.w, .39);
  float glint = pow(sheen.y, 13.);
  float strip = lobe(ridge-.112*fold.w,.048+aa);
  float front = 1.-abs(layer);
  float shadow = smoothstep(-.8, .85, fold.w-.41*u+layer*.3);
  float pigment = .105 + .42*centre + .19*lobe(u+.5*fold.w,.22) + .34*lip + .24*strip;
  float gleam = .07*sheen.y + .86*vein + .33*glint + .5*lip*sheen.z;
  vec3 ink = mix(vec3(dot(clay,vec3(.3,.6,.1))),clay,.22);
  ink = ink.brg * vec3(.75,.54,1.22);
  vec3 body = mix(clay*vec3(1.07,.83,.78),ink,shadow*(.81-.17*layer));
  vec3 gold = sqrt(clay)*vec3(1.13,1.09,.83);
  vec3 dye = mix(body,gold,.36*sheen.z+.18*dark);
  float glow = sheen.w*(.58+.42*front);
  dye = mix(dye,mix(clay,gold,.42),glow*.84);
  gleam += glow*(.64*strip+.44*lip+.32*centre);
  vec3 tint = mix(dye, vec3(1.), min(1.,gleam));
  float density = (pigment + .17*gleam + glow*(.15+.27*centre)) * (.6+.4*front);
  float halo = lobe(max(0.,abs(fold.y)-fold.z),.019);
  float alpha = density*edge + halo*(.045*(.35+sheen.y)+.08*glow);
  float fade = smoothstep(.01,.21,x)*(1.-smoothstep(.78,1.,x));
  fade *= 1.-smoothstep(reveal-.35,reveal,x);
  vec2 delta = abs(gl_FragCoord.xy-card.xy)-card.zw;
  fade *= smoothstep(0., 7., max(delta.x,delta.y));
  alpha = min(1.,alpha * fade);
  color = vec4(tint*alpha,alpha);
}`

export function createClaudeRibbon(canvas: HTMLCanvasElement, failed: () => void): RibbonRenderer | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    powerPreference: 'low-power',
  })
  if (!gl || gl.isContextLost()) return null
  const program = gl.createProgram()
  if (!program) return null
  let disposed = false
  const lost = (event: Event) => { event.preventDefault(); failed() }
  const dispose = () => {
    if (disposed) return
    disposed = true
    canvas.removeEventListener('webglcontextlost', lost)
    gl.useProgram(null)
    gl.deleteProgram(program)
    canvas.width = canvas.height = 1
  }
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('Silk shader allocation failed')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Silk link failed')
    gl.useProgram(program)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const frame = uniform('frame'), phase = uniform('phase'), dark = uniform('dark')
    const tint = uniform('clay'), reveal = uniform('reveal'), card = uniform('card')
    const sweep = uniform('sweep')
    canvas.addEventListener('webglcontextlost', lost)
    canvas.style.color = 'var(--dsw-alias-brand-primary, var(--lumina-brand-deepseek))'
    let lastColor = ''
    return {
      dispose,
      refreshPalette() {
        const color = getComputedStyle(canvas).color
        if (color === lastColor) return false
        lastColor = color
        const rgb = color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/)
        if (rgb) gl.uniform3f(tint, Number(rgb[1])/255, Number(rgb[2])/255, Number(rgb[3])/255)
        return !!rgb
      },
      render(_width, _height, box, time, maskCard, bounds, isDark, progress = 1) {
        if (disposed || !bounds) return
        const { width, height, x, y, frame: f } = bounds
        const sx = canvas.width / width, sy = canvas.height / height
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.uniform4f(frame, (f.x-x)/width, (f.y-y)/height, f.width/width, f.height/height)
        gl.uniform4f(card, (box.x-x+box.width/2)*sx, (height+y-box.y-box.height/2)*sy,
          maskCard ? box.width*sx/2 : -8, maskCard ? box.height*sy/2 : -8)
        gl.uniform1f(phase, (time % RIBBON_FLOW.period) / RIBBON_FLOW.period * 2 * Math.PI)
        gl.uniform1f(reveal, Math.min(1, time / RIBBON_FLOW.reveal) * 1.35)
        gl.uniform1f(sweep, progress)
        gl.uniform1f(dark, isDark ? 1 : 0)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2*(RIBBON_GLASS.columns+1), 3)
      },
    }
  } catch (error) {
    dispose()
    throw error
  }
}
