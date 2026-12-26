// Full design implementation: 4x MSAA K-layer depth peeling with
// per-layer composition over the REAL farther layer. No segment sorting,
// no analytic-backdrop refraction, no post-tonemap white shoulder.
import { SURFACE, POST } from '../composer-ribbon-art-shaders.ts';
import { buildLayers } from './geometry.js';
import { composerProfile } from './profile.js';
import { RIBBON_GLASS } from '../../core/performance.ts';
import { RIBBON_FLOW } from '../../style/tokens.ts';
import { buildHdrMips, HDR_ENV_W, HDR_ENV_H, MIP_LEVELS } from './hdr-environment.js';

const UNIFORM_FLOATS = 52;
const UNIFORM_BYTES = 256;
const { layers: K, samples: MSAA, bloomLevels: BLOOM_LEVELS } = RIBBON_GLASS;
const TIME_MAX = RIBBON_FLOW.period;

// Immutable CPU inputs, shared across sessions. Never retain GPU resources here.
let assets;
function getAssets() {
  return assets ??= Promise.all([buildLayers(composerProfile), buildHdrMips()])
    .catch(error => { assets = undefined; throw error; });
}

export async function createGlass(canvas, failed) {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'low-power' });
  if (!adapter) return null;
  const context = canvas.getContext('webgpu');
  if (!context) return null;
  const device = await adapter.requestDevice();
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    device.removeEventListener('uncapturederror', fail);
    context.unconfigure();
    device.destroy();
  }
  function fail(error) {
    if (disposed) return;
    console.warn('[ratel-lumina] V57 WebGPU', error?.error ?? error);
    dispose();
    failed();
  }
  device.addEventListener('uncapturederror', fail);
  void device.lost.then(fail);
  try {
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({device, format, alphaMode: 'premultiplied'});
    const [surface, post, [grid, mips]] = await Promise.all([
      compileModule(device, SURFACE, 'V57 glass'), compileModule(device, POST, 'V57 bloom'), getAssets(),
    ]);
    if (disposed) return null;
    const draw = await prepare(device, context, format, {surface, post}, grid, mips);
    if (disposed) return null;
    let pending = false;
    return {
      dispose,
      draw(scene) {
        if (disposed || pending) return;
        try {
          draw(canvas.width, canvas.height, scene);
          // Bound the queue even when a single frame costs more than the frame budget.
          pending = true;
          device.queue.onSubmittedWorkDone().then(() => { pending = false; }, fail);
        } catch (error) { fail(error); }
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

async function prepare(device, context, format, modules, grid, mips) {
  const vertexBuffer = device.createBuffer({ size: grid.vertices.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST, label: 'silk vertices' });
  device.queue.writeBuffer(vertexBuffer, 0, grid.vertices);
  const indexBuffer = device.createBuffer({ size: grid.indices.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST, label: 'silk indices' });
  device.queue.writeBuffer(indexBuffer, 0, grid.indices);

  const sampler = device.createSampler({
    magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear',
    addressModeU: 'repeat', addressModeV: 'clamp-to-edge',
  });


  const envTexture = device.createTexture({
    size: [HDR_ENV_W, HDR_ENV_H], mipLevelCount: MIP_LEVELS,
    format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    label: 'hdr studio environment (mipped)',
  });
  for (let i = 0; i < mips.length; i++) {
    const w = Math.max(1, HDR_ENV_W >> i), h = Math.max(1, HDR_ENV_H >> i);
    device.queue.writeTexture({ texture: envTexture, mipLevel: i }, mips[i],
      { bytesPerRow: w * 8, rowsPerImage: h }, [w, h]);
  }
  const envView = envTexture.createView();

  const layerLayout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', minBindingSize: UNIFORM_FLOATS * 4 } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
    { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  ] });
  const peelLayout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', minBindingSize: UNIFORM_FLOATS * 4 } },
    { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth', multisampled: true } },
  ] });
  const postUniformLayout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', minBindingSize: UNIFORM_FLOATS * 4 } },
  ] });
  const postTextureLayout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  ] });
  const layerPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [layerLayout] });
  const peelPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [peelLayout] });
  const postPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [postUniformLayout, postTextureLayout] });

  const state = { width: 0, height: 0, visuals: null, pipelines: await createPipelines(format), uniformBuffers: null, bindGroups: null };

  async function createPipelines(targetFormat) {
    const base = {
      layout: layerPipelineLayout,
      vertex: { module: modules.surface, entryPoint: 'vsSheet', buffers: [{ arrayStride: 64, stepMode: 'vertex', attributes: [
        { shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' },
        { shaderLocation: 2, offset: 24, format: 'float32x3' }, { shaderLocation: 3, offset: 36, format: 'float32x4' },
        { shaderLocation: 4, offset: 52, format: 'float32x3' },
      ] }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      multisample: { count: MSAA },
    };
    const peelPipeline = (entryPoint) => device.createRenderPipelineAsync({
      ...base, layout: peelPipelineLayout, label: entryPoint,
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
      fragment: { module: modules.surface, entryPoint, targets: [] },
    });
    const peelFirst = peelPipeline('fsPeelFirst');
    const peel = peelPipeline('fsPeel');
    const silk = device.createRenderPipelineAsync({
      ...base, label: 'layer-silk',
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'equal' },
      fragment: { module: modules.surface, entryPoint: 'fsSilk', targets: [{ format: 'rgba16float' }] },
    });
    const full = (entryPoint, fmt, samples = 1) => device.createRenderPipelineAsync({
      layout: postPipelineLayout, label: entryPoint,
      vertex: { module: modules.post, entryPoint: 'vsFull' },
      fragment: { module: modules.post, entryPoint, targets: [{ format: fmt }] },
      primitive: { topology: 'triangle-list' },
      multisample: { count: samples },
      depthStencil: entryPoint === 'fsBlit'
        ? { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'always' }
        : undefined,
    });
    const pipelines = {
      peelFirst, peel, silk,
      background: full('fsBackground', 'rgba16float', MSAA),
      blit: full('fsBlit', 'rgba16float', MSAA),
      prefilter: full('fsPrefilter', 'rgba16float'),
      down: full('fsDown', 'rgba16float'),
      up: full('fsUp', 'rgba16float'),
      composite: full('fsComposite', targetFormat),
    };
    return Object.fromEntries(await Promise.all(Object.entries(pipelines).map(async ([key, p]) => [key, await p])));
  }

  function ensureUniformBuffers() {
    if (state.uniformBuffers) return;
    const usage = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST;
    const make = (label) => device.createBuffer({ size: UNIFORM_BYTES, usage, label });
    state.uniformBuffers = {
      scene: make('u-scene'), prefilter: make('u-prefilter'),
      down: Array.from({ length: BLOOM_LEVELS - 1 }, (_, i) => make(`u-down-${i + 1}`)),
      up: Array.from({ length: BLOOM_LEVELS - 1 }, (_, i) => make(`u-up-${i}`)),
    };
  }

  const data = new Float32Array(UNIFORM_FLOATS);
  function uploadUniform(buffer, width, height) {
    data.set([width, height, 1 / width, 1 / height], 28);
    device.queue.writeBuffer(buffer, 0, data);
  }

  // Crop the camera frustum, not the mesh, when the title bar or screen edge
  // cuts into the original DSH study's frame.
  let previousCrop, previousFrame;
  function uploadScene({frame, crop, box, time, dark}) {
    if (previousCrop !== crop || previousFrame !== frame) {
      previousCrop = crop;
      previousFrame = frame;
      const {viewProj, eye} = composerProfile.camera(frame.width / frame.height);
      const sx = frame.width / crop.width, sy = frame.height / crop.height;
      const dx = 2 * (frame.x - crop.x) / crop.width + sx - 1;
      const dy = 1 - sy - 2 * (frame.y - crop.y) / crop.height;
      for (let i = 0; i < 16; i += 4) {
        viewProj[i] = viewProj[i] * sx + viewProj[i+3] * dx;
        viewProj[i+1] = viewProj[i+1] * sy + viewProj[i+3] * dy;
      }
      data.set(viewProj);
      data.set([...eye, 1], 16);
      data.set([crop.x, crop.y, crop.width, crop.height], 36);
      data.set([frame.x, frame.y, frame.width, frame.height], 44);
    }
    data[20] = ((time + 2.6) % TIME_MAX) / TIME_MAX * 2 * Math.PI;
    data.set([1, 0, 0.55, 1.08, 0.065, 0.50, 1], 21);
    data.set([dark ? 3 : 0, frame.width / frame.height, 1.30 * Math.min(1, time / RIBBON_FLOW.reveal) - 0.1, 0.731], 32);
    data.set(box ? [box.x, box.y, box.width, box.height] : [0, 0, 0, 0], 40);
    data.set([0.34, 0, 1, 0], 48);
    uploadUniform(state.uniformBuffers.scene, state.width, state.height);
  }

  function destroyVisuals() {
    if (!state.visuals) return;
    const v = state.visuals;
    v.layerMsaa.destroy();
    v.layerResolved.forEach((t) => t.destroy());
    v.peelDepths.forEach((t) => t.destroy());
    v.down.forEach((t) => t.destroy());
    v.up.forEach((t) => t.destroy());
    state.visuals = null;
    state.bindGroups = null;
  }

  function buildBindGroups() {
    const v = state.visuals, u = state.uniformBuffers;
    const peelViews = v.peelDepths.map((t) => t.createView());
    v.msaaView = v.layerMsaa.createView();
    const resolved = v.layerResolved.map((t) => t.createView());
    const layerViews = Array.from({ length: K + 1 }, (_, i) => resolved[i % 2]);
    v.peelViews = peelViews; v.layerViews = layerViews;
    v.downViews = v.down.map((t) => t.createView());
    v.upViews = v.up.map((t) => t.createView());

    const post = (uniform, texA, texB) => ({
      u: device.createBindGroup({ layout: postUniformLayout, entries: [{ binding: 0, resource: { buffer: uniform } }] }),
      t: device.createBindGroup({ layout: postTextureLayout, entries: [
        { binding: 0, resource: sampler }, { binding: 1, resource: texA }, { binding: 2, resource: texB },
      ] }),
    });

    const peelBG = peelViews.slice(0,K).map((_, i) => device.createBindGroup({ layout: peelLayout, entries: [
      { binding: 0, resource: { buffer: u.scene } },
      { binding: 3, resource: peelViews[i === 0 ? 1 : i - 1] },
    ] }));
    const layerBG = layerViews.slice(0, K).map((_, i) => device.createBindGroup({ layout: layerLayout, entries: [
      { binding: 0, resource: { buffer: u.scene } },
      { binding: 1, resource: envView },
      { binding: 2, resource: sampler },
      { binding: 4, resource: layerViews[i + 1] },
    ] }));
    // The background shader does not sample, but its bindings cannot alias
    // either of the two alternating render targets.
    const bgBG = post(u.scene, v.downViews[0], v.downViews[0]);
    const blitBG = layerViews.slice(0, K).map((_, i) => post(u.scene, layerViews[i + 1], layerViews[i + 1]));
    const prefilterBG = post(u.prefilter, layerViews[0], layerViews[0]);
    const downBG = [];
    for (let i = 0; i < BLOOM_LEVELS - 1; i++) downBG[i] = post(u.down[i], v.downViews[i], v.downViews[i]);
    const upBG = [];
    for (let i = 0; i < BLOOM_LEVELS - 1; i++) {
      const base = v.downViews[i];
      const next = i === BLOOM_LEVELS - 2 ? v.downViews[i + 1] : v.upViews[i + 1];
      upBG[i] = post(u.up[i], base, next);
    }
    const compositeBG = post(u.scene, layerViews[0], v.upViews[0]);
    state.bindGroups = { peelBG, layerBG, bgBG, blitBG, prefilterBG, downBG, upBG, compositeBG };
  }

  function buildVisuals() {
    const { width, height } = state;
    destroyVisuals();
    ensureUniformBuffers();
    const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
    // MSAA render targets + 4x MSAA resolves for cross-layer sampling.
    // Each layer reads only its immediate predecessor. Alternate two resolves.
    const layerMsaa = device.createTexture({
      size: [width, height], format: 'rgba16float', sampleCount: MSAA,
      usage: GPUTextureUsage.RENDER_ATTACHMENT, label: 'layer-msaa',
    });
    const layerResolved = Array.from({ length: 2 }, (_, i) => device.createTexture({
      size: [width, height], format: 'rgba16float', usage, label: `layer-resolved-${i}`,
    }));
    const peelDepths = Array.from({ length: K }, (_, i) => device.createTexture({
      size: [width, height], format: 'depth32float', sampleCount: MSAA, usage, label: `peel-depth-${i}`,
    }));
    const down = [], up = [];
    let w = width, h = height;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      w = Math.max(1, Math.floor(w / 2)); h = Math.max(1, Math.floor(h / 2));
      down.push(device.createTexture({ size: [w, h], format: 'rgba16float', usage, label: `bloom-down-${i}` }));
      if (i < BLOOM_LEVELS - 1) up.push(device.createTexture({ size: [w, h], format: 'rgba16float', usage, label: `bloom-up-${i}` }));
    }
    state.visuals = { layerMsaa, layerResolved, peelDepths, down, up };
    const sizes = [];
    let bw = width, bh = height;
    for (let i = 0; i < BLOOM_LEVELS; i++) { bw = Math.max(1, Math.floor(bw / 2)); bh = Math.max(1, Math.floor(bh / 2)); sizes.push([bw, bh]); }
    uploadUniform(state.uniformBuffers.prefilter, sizes[0][0], sizes[0][1]);
    for (let i = 0; i < BLOOM_LEVELS - 1; i++) {
      uploadUniform(state.uniformBuffers.down[i], sizes[i + 1][0], sizes[i + 1][1]);
      uploadUniform(state.uniformBuffers.up[i], sizes[i][0], sizes[i][1]);
    }
    buildBindGroups();
  }

  return function render(width, height, scene) {
    if (state.width !== width || state.height !== height) {
      state.width = width;
      state.height = height;
      buildVisuals();
    }
    uploadScene(scene);
    const v = state.visuals;
    const encoder = device.createCommandEncoder();
    const fullPass = (pipeline, bindGroup, view, resolveTarget) => {
      const pass = encoder.beginRenderPass({ colorAttachments: [{
        view, resolveTarget, clearValue: { r: 0, g: 0, b: 0, a: 0 },
        loadOp: 'clear', storeOp: resolveTarget ? 'discard' : 'store',
      }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup.u);
      pass.setBindGroup(1, bindGroup.t);
      pass.draw(3);
      pass.end();
    };

    for (let i = 0; i < K; i++) {
      const desc = { colorAttachments: [], depthStencilAttachment: {
        view: v.peelViews[i], depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store',
      } };
      const pass = encoder.beginRenderPass(desc);
      pass.setPipeline(i === 0 ? state.pipelines.peelFirst : state.pipelines.peel);
      pass.setBindGroup(0, state.bindGroups.peelBG[i]);
      pass.setVertexBuffer(0, vertexBuffer); pass.setIndexBuffer(indexBuffer, 'uint32');
      pass.drawIndexed(grid.indexCount);
      pass.end();
    }

    // One MSAA attachment and two resolved textures cover every layer.
    // The depth equality test rejects hidden samples before shading.
    fullPass(state.pipelines.background, state.bindGroups.bgBG, v.msaaView, v.layerViews[K]);

    // Far-to-near composition. Each layer reads the previous resolved result.
    for (let i = K - 1; i >= 0; i--) {
      const pass = encoder.beginRenderPass({ colorAttachments: [{
        view: v.msaaView, resolveTarget: v.layerViews[i],
        clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: 'clear', storeOp: 'discard',
      }], depthStencilAttachment: { view: v.peelViews[i], depthReadOnly: true } });
      pass.setPipeline(state.pipelines.blit);
      pass.setBindGroup(0, state.bindGroups.blitBG[i].u);
      pass.setBindGroup(1, state.bindGroups.blitBG[i].t);
      pass.draw(3);
      pass.setBindGroup(0, state.bindGroups.layerBG[i]);
      pass.setVertexBuffer(0, vertexBuffer); pass.setIndexBuffer(indexBuffer, 'uint32');
      pass.setPipeline(state.pipelines.silk); pass.drawIndexed(grid.indexCount);
      pass.end();
    }

    // Bloom + composite.
    fullPass(state.pipelines.prefilter, state.bindGroups.prefilterBG, v.downViews[0]);
    for (let i = 0; i < BLOOM_LEVELS - 1; i++) fullPass(state.pipelines.down, state.bindGroups.downBG[i], v.downViews[i + 1]);
    for (let i = BLOOM_LEVELS - 2; i >= 0; i--) fullPass(state.pipelines.up, state.bindGroups.upBG[i], v.upViews[i]);
    const swapView = context.getCurrentTexture().createView();
    fullPass(state.pipelines.composite, state.bindGroups.compositeBG, swapView);
    device.queue.submit([encoder.finish()]);
  };
}

async function compileModule(device, code, label) {
  device.pushErrorScope('validation');
  const module = device.createShaderModule({ code, label });
  const [info, scoped] = await Promise.all([module.getCompilationInfo(), device.popErrorScope()]);
  const errors = info.messages.filter((m) => m.type === 'error');
  if (scoped) throw new Error(`${label} 着色器校验失败：${scoped.message}`);
  if (errors.length) throw new Error(`${label} WGSL 错误：${errors.map((e) => e.message).join(' | ')}`);
  return module;
}
