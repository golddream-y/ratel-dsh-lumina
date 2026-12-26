// Fixed camera. The framing follows the canvas aspect so the silk keeps a
// stable screen size; no orbit, no dolly, no animated camera.

export const FOV_Y = (30 * Math.PI) / 180;
export const VIEW_HEIGHT = 3.22;
export const MIN_VIEW_WIDTH = 8.15;

function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, far * nf, -1,
    0, 0, near * far * nf, 0,
  ]);
}

function lookAt(eye, target, up) {
  const zx = eye[0] - target[0];
  const zy = eye[1] - target[1];
  const zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  const z = [zx / len, zy / len, zz / len];
  let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]];
  len = Math.hypot(x[0], x[1], x[2]) || 1;
  x = [x[0] / len, x[1] / len, x[2] / len];
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
    -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
    -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
    1,
  ]);
}

function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

export function buildCamera(aspect, zoom = 1) {
  const viewHeight = Math.max(VIEW_HEIGHT, MIN_VIEW_WIDTH / Math.max(aspect, 0.2)) / zoom;
  const distance = viewHeight / 2 / Math.tan(FOV_Y / 2);
  const yaw = 0.30;
  const target = [0.38, -0.12, 0];
  const eye = [
    target[0] + Math.sin(yaw) * distance,
    target[1],
    target[2] + Math.cos(yaw) * distance,
  ];
  const view = lookAt(eye, target, [0, 1, 0]);
  const proj = perspective(FOV_Y, aspect, 0.1, 60);
  return {
    viewProj: multiply(proj, view),
    eye,
    target,
    distance,
    viewHeight,
    viewWidth: viewHeight * aspect,
  };
}
