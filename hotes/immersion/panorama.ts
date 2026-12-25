import { MathUtils, type PerspectiveCamera } from 'three';

type Point = [number, number, number];

/** Azimut a et élévation b en radians, rayon r en mètres, champ vertical en degrés. */
export interface Panorama {
  id: string;
  nom: string;
  centre: Point;
  a: number;
  b: number;
  r: number;
  champ: number;
  adapter: 'champ' | 'distance' | 'plan';
  rapport: number;
  pres: number;
  rayonMin: number;
  rayonMax: number;
  inclinaisonMin: number;
  plan?: { altitude: number; limitesX: [number, number]; limitesZ: [number, number] };
}

const touches = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyQ', 'KeyD', 'KeyW', 'KeyZ', 'KeyS', 'Minus', 'Equal', 'NumpadAdd', 'NumpadSubtract']);

function cadrage(vue: Panorama) {
  const [x, y, z] = vue.centre;
  return { x, y, z, a: vue.a, b: vue.b, r: vue.r };
}

export function piloterLePanorama(camera: PerspectiveCamera, toile: HTMLCanvasElement, initiale: Panorama, origine: { x: number; z: number }) {
  const vie = new AbortController();
  const { signal } = vie;
  const { touchAction, cursor } = toile.style;
  let vue = initiale, o = cadrage(vue);
  const tenues = new Set<string>();
  const doigts = new Map<number, PointerEvent>();
  const rapport = () => Math.max(1, vue.rapport / camera.aspect);
  const borner = () => {
    o.r = MathUtils.clamp(o.r, vue.rayonMin, vue.rayonMax);
    if (vue.plan) {
      o.x = MathUtils.clamp(o.x, ...vue.plan.limitesX);
      o.z = MathUtils.clamp(o.z, ...vue.plan.limitesZ);
    } else o.b = MathUtils.clamp(o.b, vue.inclinaisonMin, 1.53);
  };
  const zoomer = (delta: number) => { o.r *= Math.exp(delta * 0.00115); };
  const ecart = () => {
    const [a, b] = doigts.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  const liberer = () => {
    tenues.clear();
    for (const id of doigts.keys()) if (toile.hasPointerCapture(id)) toile.releasePointerCapture(id);
    doigts.clear();
    toile.style.cursor = 'grab';
  };
  toile.style.touchAction = 'none';
  toile.style.cursor = 'grab';
  toile.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || doigts.size >= 2) return;
    toile.setPointerCapture(e.pointerId);
    toile.style.cursor = 'grabbing';
    doigts.set(e.pointerId, e);
  }, { signal });
  toile.addEventListener('pointermove', (e) => {
    const avant = doigts.get(e.pointerId);
    if (!avant) return;
    const distance = doigts.size === 2 ? ecart() : 0;
    doigts.set(e.pointerId, e);
    if (distance > 0) o.r *= distance / Math.max(1, ecart());
    const dx = (e.clientX - avant.clientX) / doigts.size;
    const dy = (e.clientY - avant.clientY) / doigts.size;
    if (vue.plan) {
      const pas = o.r * rapport() / Math.max(1, toile.clientHeight);
      o.x -= dx * pas;
      o.z -= dy * pas;
    } else if (doigts.size === 1) {
      o.a += dx * 0.004;
      o.b += dy * 0.004;
    }
    borner();
  }, { signal });
  const lacher = (e: PointerEvent) => {
    doigts.delete(e.pointerId);
    if (!doigts.size) toile.style.cursor = 'grab';
  };
  toile.addEventListener('pointerup', lacher, { signal });
  toile.addEventListener('pointercancel', lacher, { signal });
  toile.addEventListener('lostpointercapture', lacher, { signal });
  toile.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomer(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? toile.clientHeight : 1));
    borner();
  }, { passive: false, signal });
  window.addEventListener('blur', liberer, { signal });
  window.addEventListener('keydown', (e) => {
    if (!toile.clientWidth || vue.rayonMin === vue.rayonMax || e.ctrlKey || e.metaKey || e.altKey || !touches.has(e.code)) return;
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    if (tenues.has(e.code)) return;
    tenues.add(e.code);
  }, { signal });
  window.addEventListener('keyup', (e) => { tenues.delete(e.code); }, { signal });
  const appui = (...codes: string[]) => Number(codes.some((code) => tenues.has(code)));
  return {
    /** Le point regardé, au plan du relevé. */
    centre: () => ({ x: o.x, y: o.z }),
    demonter() {
      vie.abort();
      liberer();
      toile.style.touchAction = touchAction;
      toile.style.cursor = cursor;
    },
    poser(suivante: Panorama) {
      liberer();
      vue = suivante;
      o = cadrage(vue);
    },
    avancer(dt: number) {
      if (!tenues.size) return;
      const droite = appui('ArrowRight', 'KeyD') - appui('ArrowLeft', 'KeyA', 'KeyQ');
      const haut = appui('ArrowUp') - appui('ArrowDown');
      const avant = appui('KeyW', 'KeyZ') - appui('KeyS');
      const zoom = appui('Minus', 'NumpadSubtract') - appui('Equal', 'NumpadAdd');
      if (vue.plan) {
        const pas = o.r * dt * 0.61;
        o.x += pas * droite;
        o.z -= pas * Math.sign(haut + avant);
        zoomer(610 * dt * zoom);
      } else {
        o.a += dt * 0.62 * droite;
        o.b += dt * 0.54 * haut;
        zoomer(610 * dt * Math.sign(zoom - avant));
      }
      borner();
    },
    cadrer() {
      const { y, r, a, b } = o;
      const x = o.x - origine.x, z = o.z - origine.z;
      camera.near = vue.pres;
      camera.fov = vue.champ;
      if (vue.plan) {
        const h = 0.5 * r * rapport(), l = h * camera.aspect;
        camera.position.set(x, vue.plan.altitude, z);
        camera.rotation.set(-Math.PI / 2, 0, 0, 'YXZ');
        camera.projectionMatrix.makeOrthographic(-l, l, h, -h, camera.near, camera.far);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      } else {
        if (vue.adapter === 'champ') camera.fov = Math.atan(Math.tan(vue.champ * Math.PI / 360) * rapport()) * 360 / Math.PI;
        const distance = vue.adapter === 'distance' ? r * rapport() : r;
        const horizontal = distance * Math.cos(b);
        camera.position.set(x - horizontal * Math.sin(a), y + distance * Math.sin(b), z + horizontal * Math.cos(a));
        camera.near = MathUtils.clamp(Math.floor((camera.position.y - 115) / 5), vue.pres, 90);
        camera.updateProjectionMatrix();
        camera.lookAt(x, y, z);
      }
      camera.updateMatrixWorld();
    },
  };
}
