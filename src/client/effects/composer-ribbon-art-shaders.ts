// Full design implementation: K-layer depth peeling + per-layer composition.
const GLOBALS = /* wgsl */ `
struct Globals {
  viewProj : mat4x4<f32>,
  cameraPos : vec4<f32>,   // xyz, exposure
  time : vec4<f32>,        // loop phase (radians), width, twist, tint
  mat : vec4<f32>,         // highlight, bloom, roughness, glass
  screen : vec4<f32>,      // w, h, 1/w, 1/h
  bg : vec4<f32>,          // mode, aspect, reveal front, dither seed
  crop : vec4<f32>,        // visible surface in CSS pixels
  box : vec4<f32>,         // composer in viewport space
  frame : vec4<f32>,       // uncropped glass surface
  env : vec4<f32>,         // envGain, stripRot, warmMul, diagnosticMode
};
@group(0) @binding(0) var<uniform> G : Globals;

fn softBand(x : f32, c : f32, w : f32) -> f32 {
  let d = (x - c) / w;
  return exp(-d * d);
}

fn backgroundColor(uv : vec2<f32>) -> vec3<f32> {
  let mode = u32(G.bg.x + 0.5);
  // Neutral graphite surface of the DSH scene study.
  if (mode == 3u) { return vec3<f32>(0.043, 0.044, 0.049); }
  return vec3<f32>(1.04);
}
`;

export const SURFACE = /* wgsl */ `
${GLOBALS}

@group(0) @binding(1) var envTex : texture_2d<f32>;
@group(0) @binding(2) var envSamp : sampler;
@group(0) @binding(3) var layerDepth : texture_depth_multisampled_2d;
@group(0) @binding(4) var behindTex : texture_2d<f32>;


const TAU : f32 = 6.28318530718;

// time.x is one loop in radians. s decreases as the silk crosses the frame.
// Every term makes a whole number of turns, including the travelling highlight.
fn motionRoll(s : f32, u : f32, layer : f32, phase : f32) -> f32 {
  let wave = phase + s * 4.6 - layer * 0.17;
  let slow = 0.24 * sin(wave) + 0.095 * sin(phase * 2.0 + s * 6.4);
  return sin(3.14159265 * s) * (slow + 0.04 * u * sin(wave + 0.4));
}

struct VSOut {
  @builtin(position) clip : vec4<f32>,
  @location(0) @interpolate(perspective, sample) world : vec3<f32>,
  @location(1) @interpolate(perspective, sample) nrm : vec3<f32>,
  @location(2) @interpolate(perspective, sample) tan : vec3<f32>,
  @location(3) @interpolate(perspective, sample) su : vec2<f32>,
  @location(4) @interpolate(perspective, sample) fold : f32,
  @location(5) @interpolate(flat) layer : f32,
  @location(6) @interpolate(linear, sample) sampleDepth : f32,
};

@vertex
fn vsSheet(@location(0) p0 : vec3<f32>, @location(1) n0 : vec3<f32>,
           @location(2) tang : vec3<f32>, @location(3) attr : vec4<f32>,
           @location(4) c : vec3<f32>) -> VSOut {
  let s = attr.x; let u = attr.y; let layer = attr.w;
  let delta = motionRoll(s, u, layer, G.time.x);
  let cd = cos(delta); let sd = sin(delta);
  let axis = normalize(tang);
  let r = p0 - c;
  let rp = r * cd + cross(axis, r) * sd + axis * dot(axis, r) * (1.0 - cd);
  let np = n0 * cd + cross(axis, n0) * sd + axis * dot(axis, n0) * (1.0 - cd);
  let p = c + rp;
  var o : VSOut;
  o.clip = G.viewProj * vec4<f32>(p, 1.0);
  // Position.z in a fragment can be evaluated at the pixel centre. Peel
  // against the interpolated depth of this MSAA sample, including at silhouettes.
  o.sampleDepth = o.clip.z / o.clip.w;
  o.world = p; o.nrm = normalize(np); o.tan = axis;
  o.su = vec2<f32>(s, u); o.fold = attr.z; o.layer = layer;
  return o;
}

// ---- depth-only peeling (per MSAA sample) ----
const DEPTH_EPSILON : f32 = 0.0000005;
@fragment
fn fsPeelFirst(in : VSOut) {}

@fragment
fn fsPeel(in : VSOut, @builtin(sample_index) sampleIndex : u32) {
  let prev = textureLoad(layerDepth, vec2<i32>(in.clip.xy), i32(sampleIndex));
  if (in.sampleDepth <= prev + DEPTH_EPSILON) { discard; }
}

fn equirectUV(R : vec3<f32>) -> vec2<f32> {
  return vec2<f32>(atan2(R.z, R.x) / TAU + 0.5,
                   acos(clamp(R.y, -1.0, 1.0)) / 3.14159265);
}

// The warp of a satin highlight is aligned with the long fibre direction.
// Use the already filtered environment for the broad, low frequency lobe.
fn environment(r : vec3<f32>, b : vec3<f32>) -> vec3<f32> {
  let lod = 1.0 + G.mat.z * 2.5;
  let blur = b * (0.055 + 0.25 * G.mat.z);
  let main = textureSampleLevel(envTex, envSamp, equirectUV(r), lod).rgb;
  let a = textureSampleLevel(envTex, envSamp, equirectUV(normalize(r - blur)), lod).rgb;
  let c = textureSampleLevel(envTex, envSamp, equirectUV(normalize(r + blur)), lod).rgb;
  return G.env.x * (main * 0.5 + (a + c) * 0.25);
}

// Project one short step inside a thin sheet. Sample only the resolved
// layers behind it. Clamp in screen space (the studio sampler wraps in U).
fn throughGlass(in: VSOut, v: vec3f, n: vec3f, thickness: f32, dispersion: f32) -> vec3f {
  let ray = refract(-v,n,1.0/1.48);
  let exitPoint = G.viewProj * vec4f(in.world + ray * thickness, 1.);
  let uv = in.clip.xy * G.screen.zw;
  let delta = vec2f(.5) + vec2f(.5,-.5)*exitPoint.xy/exitPoint.w - uv;
  let da = delta*dispersion;
  let p = clamp(uv+delta, abs(da)+G.screen.zw, vec2f(1.)-abs(da)-G.screen.zw);
  let red = textureSampleLevel(behindTex,envSamp,p-da,0.).r;
  let green = textureSampleLevel(behindTex,envSamp,p,0.).g;
  let blue = textureSampleLevel(behindTex,envSamp,p+da,0.).b;
  return vec3f(red,green,blue);
}

fn line(d: f32, width: f32, aa: f32) -> f32 {
  let r = sqrt(width*width+aa*aa);
  return softBand(d,0.,r)*width/r;
}

@fragment
fn fsSilk(in: VSOut) -> @location(0) vec4f {
  let u = in.su.y;
  let edge = 1.-abs(u);
  let d = u-in.fold;
  let phase = G.time.x;
  let x = (G.crop.x + in.clip.x * G.screen.z * G.crop.z - G.frame.x) / G.frame.z;
  let v = normalize(G.cameraPos.xyz-in.world);
  let n = faceForward(normalize(in.nrm), -v, in.nrm);
  let nv = saturate(dot(n,v));
  let grazing = 1.-nv;
  let fresnel = .037 + .963 * pow(grazing,5.);
  let r = reflect(-v,n);
  let aa = min(.25, .47*fwidth(u));
  let main = in.layer == 0.;
  let warm = in.layer == 2.;
  // Let the silver rear shoulder die into the clear window. The warm lip
  // rolls behind the blue face before its projected contour turns around.
  let window = softBand(x,.624,.114) * smoothstep(.25,.94,u);
  let tuck = softBand(x,.294,.067) * (1.-smoothstep(-.95,-.14,u));
  let strength = select(select(.62,.92,warm),1.,main)
               * (1.-.43*window) * (1.-select(.16,.89,warm)*tuck);
  let flank = u * (2.*smoothstep(-.17,.17,dot(normalize(in.nrm),v))-1.);

  // The travelling softbox meets different flanks of the rolled glass.
  // Near the left trough and the right upturn the edges catch fixed rim lights.
  let swing = TAU*(2.25*x+.035*u) - 5.*phase;
  let pool = exp(-2.25*(1.-cos(swing)));
  let beam = exp(-26.*(1.-cos(swing)));
  let key = softBand(x,.174+.026*sin(phase*2.)+.037*u,.009)
          + softBand(x,.822+.019*cos(phase*2.)-.043*u,.009);
  let ambientWarm = softBand(x,.129,.142) + softBand(x,.78,.12);
  let heated = select(.09*ambientWarm, .11+.88*ambientWarm,warm);
  let spectral = mix(vec3f(.042,.44,1.),vec3f(1.,.16,.027),heated);
  let silver = mix(vec3f(.87,.95,1.),vec3f(1.,.90,.72),heated);
  let body = mix(vec3f(1.37,1.03,.53),vec3f(.38,1.06,1.34),heated);

  // A broad window through the sheet with a darker, much narrower return.
  let facing = smoothstep(-.68,.41,r.y-.24*r.z);
  let mass = (.104+.13*grazing+.25*fresnel+.091*facing)
           + select(.115,.95,main)*softBand(d,.26,.35)*(.56+.44*facing)
           + .51*softBand(r.y,-.566,.20)*(.85-.62*pool);
  let bevel = softBand(edge,.056,.039+aa);
  let lip = softBand(d,.069,.084+aa);
  let ridge = line(d,.012,aa);
  let rim = line(edge-.016,.014,aa);
  let shoulder = softBand(d,-.15,.20);
  let returnSide = (1.21*bevel + .67*lip)*(.14+1.3*facing);
  let attenuation = strength*(body*mass+mix(vec3f(1.85,1.12,.53),vec3f(.38,1.37,1.92),heated)*returnSide);
  let depth = (.010+.033*bevel+.021*lip+.019*grazing)*smoothstep(0.,.28,nv);
  let transmitted = throughGlass(in,v,n,depth,.024+.11*bevel);
  let inside = transmitted*exp(-attenuation)*(1.-.60*fresnel*strength);

  // Narrow bar lights follow the actual reflected direction. The soft
  // shoulder and the sharp core share one axis, so the glint stays attached.
  let axis = dot(r,normalize(vec3f(.18,.88,-.40))) - .19*sin(6.*x-phase);
  let strip = line(axis,.051,min(.4,fwidth(axis)*.5));
  let band = softBand(axis,-.03,.24);
  let softbox = environment(r,normalize(cross(n,in.tan)));
  let studio = softbox*(.001+.012*fresnel) + silver*(.068*band+.125*strip)*(.44+pool);
  let spark = (1.75*rim + 1.2*ridge)*(.50+1.02*pool+3.*key+6.2*beam);
  // A second reflection inside the polished edge sweeps across the face
  // as the incidence angle changes. It leaves a narrow blue return beside it.
  let chord = u - sin(14.*x + .7*sin(phase*2.)+.66*in.layer);
  let gleam = line(chord,.008,aa);
  let echo = line(chord-.06,.038,aa);
  let prism = (vec3f(.86,.95,1.)*gleam*(1.2+6.6*pool+11.*key)
             + spectral*echo*(.22+1.42*pool))*(.10+.90*facing);
  let contact = key*(line(edge-.039,.023,aa) + .032*shoulder + .042*lip);
  let hot = smoothstep(-.6,.12,-flank) * ambientWarm;
  let gold = vec3f(1.,.135,.019)*line(edge-.049,.032,aa)*hot*(1.7+1.6*pool)
           + vec3f(1.,.89,.68)*rim*hot*(2.2+5.1*key);
  // Where the internal return meets the bevel, white light tapers into
  // an ice-blue blade. Only the front half of the section sees this light.
  let path = d + .23 - .72*sin(12.*x - 2.*phase + .85*in.layer);
  let blade = softBand(path,0.,.16)*softBand(d,.08,.46);
  let tip = line(path,.024,aa)*softBand(d,.24,.26);
  let glimmer = vec3f(.97,1.,1.)*(1.32*blade+5.4*tip) + vec3f(.015,.58,1.)*blade*1.3;
  let returnGlow = glimmer * (.16+pool) * select(.29,1.,main);
  let scatter = vec3f(.015,.49,1.)*softBand(d,.34,.35)*(.036+.26*pool);
  let backlight = select(vec3f(0.),mix(vec3f(.08,.18,.47),vec3f(.49,.15,.06),heated)*mass,G.bg.x>2.5);
  let flash = softBand(edge,.032,.070)*(.07+.8*pool+1.8*key+2.1*beam);
  let focus = (.18+.82*smoothstep(-.74,.32,flank))*(.22*key+.53*beam);
  // Grazing return of a narrow source inside the lip. Diagonal footprints
  // follow the two different depths; the brightest spot moves along a fold.
  let track = x - .029*u - .039*sin(phase*2.+4.*x);
  let lamp = softBand(track,.127,.018)+softBand(track,.78,.014);
  let ember = softBand(u,.91,.102+aa)*lamp;
  let joint = softBand(x,.211+.013*sin(phase*2.)+.026*d,.009);
  let core = select(0.,joint*(line(d,.052,aa)+.18*shoulder),warm);
  let pin = (line(edge-.043,.022,aa) + .36*line(d,.016,aa))*(key+beam);
  let caustic = vec3f(1.,.89,.68)*(14.*pin+7.5*ember+17.*core)
      + vec3f(1.,.19,.044)*lamp*softBand(u,.82,.32)*1.85;
  let glint = silver*(spark+focus*shoulder*2.9) + spectral*(flash+(.13+.72*pool)*shoulder)
            + prism + vec3f(1.,.65,.39)*contact*8. + gold + scatter + returnGlow + backlight + caustic;
  let result = inside + G.mat.x*strength*(studio+glint*strength);
  let below = textureLoad(behindTex, vec2i(in.clip.xy),0);
  return mix(below,vec4f(result,1.),smoothstep(0.,.017,edge));
}
`;

export const POST = /* wgsl */ `
${GLOBALS}

@group(1) @binding(0) var samp : sampler;
@group(1) @binding(1) var src : texture_2d<f32>;
@group(1) @binding(2) var src2 : texture_2d<f32>;

@vertex
fn vsFull(@builtin(vertex_index) i : u32) -> @builtin(position) vec4<f32> {
  var p = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -3.0), vec2<f32>(-1.0, 1.0), vec2<f32>(3.0, 1.0)
  );
  return vec4<f32>(p[i], 0.0, 1.0);
}

@fragment
fn fsBlit(@builtin(position) pos : vec4<f32>) -> @location(0) vec4<f32> {
  let uv = pos.xy * G.screen.zw;
  return textureSampleLevel(src, samp, uv, 0.0);
}

@fragment
fn fsBackground(@builtin(position) pos : vec4<f32>) -> @location(0) vec4<f32> {
  let uv = pos.xy * G.screen.zw;
  return vec4<f32>(backgroundColor(uv), 0.0);
}

@fragment
fn fsPrefilter(@builtin(position) pos : vec4<f32>) -> @location(0) vec4<f32> {
  let uv = pos.xy * G.screen.zw;
  // White pages must not act as a light source. Preserve the chroma of
  // the HDR reflections before they roll off to white in the final pass.
  let sample = textureSample(src, samp, uv);
  let excess = max(sample.rgb - vec3f(select(1.045, 0.62, G.bg.x > 2.5)), vec3f(0.));
  return vec4f(min(excess, vec3f(10.)) * sample.a, 1.0);
}

@fragment
fn fsDown(@builtin(position) pos : vec4<f32>) -> @location(0) vec4<f32> {
  let uv = pos.xy * G.screen.zw;
  let ts = vec2<f32>(1.0 / f32(textureDimensions(src).x), 1.0 / f32(textureDimensions(src).y));
  var c = textureSample(src, samp, uv + vec2<f32>(-ts.x, -ts.y)).rgb;
  c += textureSample(src, samp, uv + vec2<f32>( ts.x, -ts.y)).rgb;
  c += textureSample(src, samp, uv + vec2<f32>(-ts.x,  ts.y)).rgb;
  c += textureSample(src, samp, uv + vec2<f32>( ts.x,  ts.y)).rgb;
  return vec4<f32>(c * 0.25, 1.0);
}

@fragment
fn fsUp(@builtin(position) pos : vec4<f32>) -> @location(0) vec4<f32> {
  let uv = pos.xy * G.screen.zw;
  let ts = vec2<f32>(1.0 / f32(textureDimensions(src2).x), 1.0 / f32(textureDimensions(src2).y));
  var c = textureSample(src2, samp, uv).rgb * 4.0;
  c += textureSample(src2, samp, uv + vec2<f32>(-ts.x, 0.0)).rgb * 2.0;
  c += textureSample(src2, samp, uv + vec2<f32>( ts.x, 0.0)).rgb * 2.0;
  c += textureSample(src2, samp, uv + vec2<f32>(0.0, -ts.y)).rgb * 2.0;
  c += textureSample(src2, samp, uv + vec2<f32>(0.0,  ts.y)).rgb * 2.0;
  c += textureSample(src2, samp, uv + vec2<f32>(-ts.x, -ts.y)).rgb;
  c += textureSample(src2, samp, uv + vec2<f32>( ts.x, -ts.y)).rgb;
  c += textureSample(src2, samp, uv + vec2<f32>(-ts.x,  ts.y)).rgb;
  c += textureSample(src2, samp, uv + vec2<f32>( ts.x,  ts.y)).rgb;
  let base = textureSample(src, samp, uv).rgb;
  return vec4<f32>(base + c * (1.0 / 16.0), 1.0);
}

fn tonemapNeutral(c : vec3<f32>) -> vec3<f32> {
  let startCompression = 0.93;
  let desaturation = 0.55;
  var col = c;
  let x = min(col.r, min(col.g, col.b));
  let offset = select(0.04, x - 6.25 * x * x, x < 0.08);
  col = col - vec3<f32>(offset);
  let peak = max(col.r, max(col.g, col.b));
  if (peak < startCompression) {
    return col;
  }
  let d = 1.0 - startCompression;
  let newPeak = 1.0 - d * d / (peak + d - startCompression);
  col = col * (newPeak / peak);
  let g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(col, vec3<f32>(newPeak), g);
}

fn toSrgb(c : vec3<f32>) -> vec3<f32> {
  let lo = c * 12.92;
  let hi = 1.055 * pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.4)) - 0.055;
  return select(hi, lo, c <= vec3<f32>(0.0031308));
}

fn hash2(p : vec2<f32>) -> f32 {
  var p3 = fract(vec3<f32>(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

@fragment
fn fsComposite(@builtin(position) pos : vec4<f32>) -> @location(0) vec4<f32> {
  let uv = pos.xy * G.screen.zw;
  let layer = textureSample(src, samp, uv);
  let scene = layer.rgb;
  let bloom = textureSample(src2, samp, uv).rgb;
  var c = scene + bloom * G.mat.y * layer.a;
  c = c * G.cameraPos.w;
  c = tonemapNeutral(c);
  c = toSrgb(c);
  let dither = (hash2(uv * G.screen.xy + vec2<f32>(G.bg.w, G.bg.w)) - 0.5) * (1.0 / 255.0);
  c = clamp(c + vec3<f32>(dither), vec3<f32>(0.0), vec3<f32>(1.0));
  // The study draws over a flat backdrop. Remove its contribution outside
  // the sheets, retaining MSAA coverage and light spilling onto dark themes.
  let dark = G.bg.x > 2.5;
  let power = max(bloom.r, max(bloom.g, bloom.b));
  let halo = .225 * (1. - exp(-power*G.mat.y*9.0));
  let hue = bloom / max(0.001, power);
  let spill = select(mix(vec3f(1., .77, .70), pow(hue,vec3f(1.6)), .80), hue, dark);
  let page = select(vec3f(1.), vec3f(28.,29.,36.) / 255., dark);
  let surface = min(vec3f(1.), c * select(1.016, 1., dark));
  let alpha = layer.a + (1. - layer.a) * halo;
  let premul = clamp(surface - page * (1. - layer.a), vec3f(0.), vec3f(layer.a))
             + spill * (1. - layer.a) * halo;
  let world = G.crop.xy + uv * G.crop.zw;
  let st = (world - G.frame.xy) / G.frame.zw;
  let q = abs(world - G.box.xy - G.box.zw * .5) - (G.box.zw * .5 + vec2f(3.)) + 28.;
  let distanceToBox = length(max(q,vec2f(0.))) + min(max(q.x,q.y),0.) - 28.;
  let ends = saturate(st.x / .16) * saturate((1. - st.x) / .21);
  let vertical = saturate(st.y / .17) * saturate((1. - st.y) / .12);
  let reveal = 1. - smoothstep(G.bg.z - .20, G.bg.z + .10, st.x);
  let mask = select(1., smoothstep(0.,1.5,distanceToBox) * reveal, G.box.z > 0.);
  return vec4f(premul, alpha) * (ends * vertical * mask * select(.96, .82, dark));
}
`;
