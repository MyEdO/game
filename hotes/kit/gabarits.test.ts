import { expect, it } from 'vitest';
import type { DessinsDeLHote } from './elements';
import { barreDeLaVisite } from './barres';
import { monterLeGabarit, type EcranMonte } from './gabarits';

const DESSINS: DessinsDeLHote = { icone: () => ({ svg: '' }), fond: () => '', paysage: () => '', portrait: () => '', motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 1, hauteur: 1 } };

it('un écran monté se lit comme une chaîne ; ni une chaîne ni le retour d’une pièce n’en est un', () => {
  const chaine: string = monterLeGabarit('visite', { retour: 'En route', dit: null }, DESSINS);
  // @ts-expect-error — une chaîne n'est pas un écran monté
  const libre: EcranMonte = '<div></div>';
  // @ts-expect-error — une pièce ne monte aucun gabarit
  const nu: EcranMonte = barreDeLaVisite({ retour: 'En route', dit: null }, DESSINS);
  expect([chaine, libre, nu].every((x) => typeof x === 'string')).toBe(true);
});
