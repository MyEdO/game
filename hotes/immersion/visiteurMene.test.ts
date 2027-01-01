// @vitest-environment jsdom
/** L'œil du visiteur mené au doigt, à la souris et sous ses réglages de confort. MyEdO/game#7261 */
import { PerspectiveCamera } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { reglerLeRegard } from '../../src/noyau/regardDuVisiteur';
import { menerLOeil } from './oeil';

const oeils: { demonter(): void }[] = [];
afterEach(() => {
  oeils.splice(0).forEach((o) => o.demonter());
  reglerLeRegard({ vitesse: '1', inverse: false });
  document.body.replaceChildren();
});

function mener() {
  const element = document.createElement('div'), camera = new PerspectiveCamera();
  document.body.append(element);
  camera.rotation.order = 'YXZ';
  Object.assign(element, { setPointerCapture: () => {}, releasePointerCapture: () => {}, hasPointerCapture: () => false });
  const oeil = menerLOeil(camera, element, 1, 0, () => 1.7, () => true);
  oeils.push(oeil);
  /** Le doigt `id` glisse de `dx, dy` pixels. */
  const glisser = (id: number, dx: number, dy: number, isPrimary = true) => {
    const jouer = (type: string, x: number, y: number) => element.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary, pointerType: 'touch', clientX: x, clientY: y }));
    jouer('pointerdown', 0, 0);
    jouer('pointermove', dx, dy);
    jouer('pointerup', dx, dy);
  };
  return { camera, oeil, glisser };
}

describe('le visiteur mené', () => {
  it('marche au pouce, à la part de l’allure que dit sa course, et s’arrête quand il se lève', () => {
    const { camera, oeil } = mener();
    oeil.pousser(0, 0.5);
    oeil.avancer(0.1);
    expect(camera.position.z).toBeCloseTo(-0.15);
    oeil.pousser(0, 1);
    oeil.avancer(0.1);
    expect(camera.position.z).toBeCloseTo(-0.45);
    oeil.pousser(0, 0);
    oeil.avancer(0.1);
    expect(camera.position.z).toBeCloseTo(-0.45);
  });

  it('ne marche pas tant que la rue attend, ni ne repart seul après', () => {
    const { camera, oeil } = mener();
    oeil.pousser(0, 1);
    oeil.suspendre(true);
    oeil.pousser(0, 1);
    oeil.suspendre(false);
    oeil.avancer(0.1);
    expect(camera.position.z).toBe(0);
  });

  it('tourne les yeux d’un second doigt, l’autre au manche', () => {
    const { camera, glisser } = mener();
    glisser(2, 100, 0, false);
    expect(camera.rotation.y).toBeCloseTo(-0.4);
  });

  it('règle la vitesse et le sens de son regard', () => {
    const { camera, glisser } = mener();
    glisser(1, 0, 50);
    expect(camera.rotation.x).toBeCloseTo(-0.2);
    camera.rotation.x = 0;
    reglerLeRegard({ vitesse: '2', inverse: true });
    glisser(1, 0, 50);
    expect(camera.rotation.x).toBeCloseTo(0.4);
  });
});
