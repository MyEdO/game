import { expect, it } from 'vitest';
import type { MomentTenu } from '../../../src/noyau/index';
import { allureDesPassants, type Marcheur, type Pas, type Posture } from './allure';

/** Une maison de deux niveaux, de x 0 à 10 : sa porte en x 0, sa volée de x 4 à x 7, montante, son étage à 3 m au-delà. */
const SEUIL = { x: 0, z: 0 }, HAUT_M = 3;
const volee = (x: number) => Math.max(0, Math.min(1, (x - 4) / 3)) * HAUT_M;
function maison(vu: (p: Pas) => boolean) {
  const cote = (x: number, depuis?: number) => (depuis !== undefined && Math.abs(volee(x) - depuis) < 0.5 ? volee(x) : x > 7 && depuis !== undefined && depuis > 2 ? HAUT_M : 0);
  const passe = (de: Pas, vers: Pas) => Math.abs(volee(vers.x) - volee(de.x)) < 0.4 && Math.abs(cote(vers.x, de.solM) - (vers.solM ?? 0)) < 0.6;
  return allureDesPassants({
    passe, vu, occupe: () => false, seuil: () => SEUIL, parLesRues: (de, vers) => [de, vers], sol: (x, _z, depuis) => cote(x, depuis),
    *chemin(de, vers) {
      const n = Math.ceil(Math.abs(vers.x - de.x) / 0.3), pas: Pas[] = [];
      for (let i = 1; i <= n; i++) {
        const x = de.x + (vers.x - de.x) * i / n;
        pas.push({ x, z: 0, solM: volee(x) });
        yield;
      }
      return pas;
    },
  });
}
const LIT: Posture = { x: 9, z: 0, cap: 0, solM: HAUT_M, couche: 0.5, local: 'maison' };
const marcheur = (position: Posture) => ({
  position, passant: { liens: { id: 'aubergiste' }, moment: { ou: { local: 'maison' } } as unknown as MomentTenu }, orientation: position.cap, route: [], attente: 0, bloque: 0,
}) as unknown as Marcheur;

/** Joue `secondes` de la marche de `m` jusqu'à `but` ; rend les cotes où il passe et son plus grand pas. */
function jouer(m: Marcheur, but: Posture, vu: (p: Pas) => boolean, secondes = 30) {
  const allure = maison(vu), cotes: (number | undefined)[] = [];
  let bond = 0;
  allure.partir(m, but);
  for (let t = 0; t < secondes; t += 0.1) {
    const avant = m.position.x;
    allure.marcher(m, 0.1);
    allure.chercher([m]);
    m.orientation = m.position.cap;
    bond = Math.max(bond, Math.abs(m.position.x - avant));
    cotes.push(m.position.solM);
  }
  return { cotes, bond };
}

it('qui est vu monte se coucher par l’escalier, marche à marche', () => {
  const m = marcheur({ x: 1, z: 0, cap: 0, solM: 0, local: 'maison' }), { cotes, bond } = jouer(m, LIT, () => true);
  expect(m.position).toMatchObject({ x: LIT.x, solM: HAUT_M, couche: LIT.couche });
  expect(cotes.some((c) => c! > 1 && c! < 2)).toBe(true);
  expect(bond).toBeLessThan(0.2);
});

it('qui rentre sous les yeux du visiteur passe sa porte et monte ; il redescend et sort de même', () => {
  const m = marcheur({ x: -3, z: 0, cap: 0 }), { cotes } = jouer(m, LIT, () => true);
  expect(m.position).toMatchObject({ x: LIT.x, solM: HAUT_M, local: 'maison' });
  expect(cotes.some((c) => c !== undefined && c > 1 && c < 2)).toBe(true);
  const sortie = jouer(m, { x: -6, z: 0, cap: 0 }, () => true);
  expect(m.position).toMatchObject({ x: -6, solM: undefined, local: undefined });
  expect(sortie.bond).toBeLessThan(0.2);
});

it('qui n’est pas vu est à sa place aussitôt', () => {
  const m = marcheur({ x: 1, z: 0, cap: 0, solM: 0, local: 'maison' });
  jouer(m, LIT, () => false, 0.2);
  expect(m.position).toMatchObject({ x: LIT.x, couche: LIT.couche });
});
