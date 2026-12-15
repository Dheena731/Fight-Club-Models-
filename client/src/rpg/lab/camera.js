import { MathUtils, Matrix4, OrthographicCamera, Vector3 } from 'three';

const initialYaw = Math.PI / 2 - 0.42;
const back = 1500;
const th = Math.tan(Math.PI / 9);

export function fieldCamera(canvas, changeZoom) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 3200);
  camera.up.set(0, 0, 1);
  const focus = new Vector3();
  const vp = new Matrix4();
  const inverse = new Matrix4();
  const forward = new Vector3();
  let yaw = initialYaw,
    pitch = 0.66,
    drag,
    press,
    lastTap,
    height,
    location;
  const controls = new AbortController();
  const on = (event, fn) => canvas.addEventListener(event, fn, { signal: controls.signal });
  on('pointerdown', e => {
    if (!e.isPrimary) return;
    drag = press = e;
    canvas.setPointerCapture(e.pointerId);
  });
  on('lostpointercapture', () => {
    drag = null;
  });
  on('pointermove', e => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    // Keep north at the top so world-relative movement still matches the D-pad.
    yaw = MathUtils.clamp(yaw - (e.clientX - drag.clientX) * 0.006, 0.9, Math.PI - 0.9);
    pitch = MathUtils.clamp(pitch + (e.clientY - drag.clientY) * 0.004, 0.54, 1.25);
    drag = e;
  });
  function resetAngle() {
    yaw = initialYaw;
    pitch = 0.66;
  }
  on('dblclick', resetAngle);
  on('pointerup', e => {
    if (e.pointerId !== press?.pointerId) return;
    const distance = point => Math.hypot(point.clientX - e.clientX, point.clientY - e.clientY);
    if (distance(press) > 8 || e.timeStamp - press.timeStamp > 350) {
      lastTap = null;
    } else if (lastTap && e.timeStamp - lastTap.timeStamp < 350 && distance(lastTap) < 15) {
      resetAngle();
      lastTap = null;
    } else lastTap = e;
    press = null;
  });
  let lastZoom = -Infinity;
  on('wheel', e => {
    if (e.ctrlKey) return;
    e.preventDefault();
    if (e.timeStamp - lastZoom < 220) return;
    changeZoom(Math.sign(-e.deltaY));
    lastZoom = e.timeStamp;
  });

  function aim(player, region, zoom, dt, reduced) {
    const aspect = canvas.width / canvas.height;
    const room = region.outdoor === false;
    const distance = ((room ? 152 : 216) * (aspect < 0.9 ? 0.87 : 1)) / [1, 1, 1.45, 2.02][zoom];
    const snap = reduced || location !== region.id || focus.distanceTo(player) > 35;
    location = region.id;
    const ease = snap ? 1 : 1 - Math.exp(-dt / 85);
    height = MathUtils.lerp(height ?? distance, distance, ease);
    focus.lerp(player, ease);
    const tilt = room ? Math.max(0.86, pitch) : pitch;
    const cp = Math.cos(tilt);
    const hh = height * th;
    Object.assign(camera, { top: hh, bottom: -hh, left: -hh * aspect, right: hh * aspect });
    camera.position
      .set(-cp * Math.cos(yaw), -cp * Math.sin(yaw), Math.sin(tilt))
      .multiplyScalar(back)
      .add(focus);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    inverse.copy(vp).invert();
    const axes = camera.matrixWorld.elements;
    return {
      cam: { dist: height, pitch: tilt, yaw, fov: (Math.PI * 2) / 9, mode: 'ortho' },
      matrices: {
        vp: vp.elements,
        inv: inverse.elements,
        eye: camera.position.toArray(),
        f: camera.getWorldDirection(forward).toArray(),
        r: axes.slice(0, 3),
        u: axes.slice(4, 7),
        ortho: true,
        th,
        cp,
        px: 1 / (hh * aspect),
        py: 1 / hh,
        back,
      },
    };
  }
  return { camera, aim, dispose: () => controls.abort() };
}
