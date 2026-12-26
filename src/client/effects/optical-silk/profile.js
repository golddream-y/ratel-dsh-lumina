import { buildCamera } from './camera.js';

// Keep the same perspective in the narrow space around the editor. Only the
// vertical field of view is cropped. The ribbon is built in 3D before lighting.
function camera(aspect) {
  const framing = 2.35;
  const model = buildCamera(framing, 1.085);
  for (let i = 1; i < 16; i += 4) model.viewProj[i] *= aspect / framing;
  return model;
}

export const composerProfile = { camera };
