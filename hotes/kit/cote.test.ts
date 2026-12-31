// @vitest-environment jsdom
/** Le panorama de la colonie. MyEdO/game#6503, #6508 */
import { expect, it } from 'vitest';
import type { DomaineEnVue } from '../../src/hote/domaines';
import { panoramaDeLaColonie } from './cote';

const colonie: DomaineEnVue = {
  id: 'comptoir', nom: 'Le comptoir', ici: true, colonie: { ravitaillement: 1, stocks: [], paliers: [], menace: null }, faits: [],
  etablissements: ['premiere', 'seconde'].map((id, i) => ({
    id, nom: 'Ferme', icone: 'marchand/grain', sorte: 'Ferme', vacant: i === 1, faits: [], entreprise: false,
  })),
};

it('les deux fermes homonymes ont chacune leur enseigne et seule la seconde est vacante', () => {
  const page = document.createElement('main');
  page.innerHTML = panoramaDeLaColonie(colonie, 'seconde');
  const boutons = page.querySelectorAll('button[data-batiment]');
  expect([...boutons].map((b) => [b.getAttribute('data-batiment'), b.getAttribute('aria-pressed'), b.textContent?.trim()]))
    .toEqual([['premiere', 'false', 'Ferme'], ['seconde', 'true', 'FermeVacante']]);
  expect(boutons[1].getAttribute('data-bulle')).toBe('Ferme · Vacante');
});
