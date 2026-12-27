/** Les gestes qu'un joueur demande à l'hôte, un à la fois (`gestesDuClic`). MyEdO/game#7875 */
import { expect, it } from 'vitest';
import { gestesDuClic } from './gestesDuClic';

const monter = () => {
  const partis: string[] = [];
  return { partis, ...gestesDuClic((action) => { partis.push(action); }) };
};

it('ceux d’un même clic partent l’un après l’autre, un autre clic attend que le geste parti soit joué', async () => {
  const g = monter();
  g.demander('choisir', []);
  g.demander('valider', []);
  await Promise.resolve();
  g.demander('double-clic', []);
  expect(g.partis).toEqual(['choisir']);
  g.joue();
  expect(g.partis).toEqual(['choisir', 'valider']);
  g.joue();
  g.demander('suivant', []);
  expect(g.partis).toEqual(['choisir', 'valider', 'suivant']);
});
it('le premier refusé, le reste du clic est oublié et le geste suivant part', () => {
  const g = monter();
  g.demander('choisir', []);
  g.demander('valider', []);
  g.oublier();
  g.demander('autre', []);
  expect(g.partis).toEqual(['choisir', 'autre']);
});
