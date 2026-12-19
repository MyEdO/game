// @vitest-environment jsdom
/** Le carnet du kit monté sans affaire d'enquête, sur les objectifs et les Ambitions du groupe (`objectif/<id>`,
 *  `ambition/<id>`, `carnetEnVue` de `src/noyau/campagne.ts`), à la forme de l'état `objectifs` de la maquette `carnet`
 *  (`hotes/godot/cibles/propositions/sources/maquettes/carnet.ts`). MyEdO/game#7025 */
import { expect, it } from 'vitest';
import type { Element, Entite } from '../../src/hote/elements';
import { carnet } from './carnet';
import type { DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i class="portrait" data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const puce = (id: string, libelle: string, valeur: string | null): Element => ({ type: 'puce', id, ton: 'neutre', libelle, valeur, detail: null, jeu: null });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const zones = {
  'carnet.titre': [entite('carnet', 'Carnet d’enquête', [])],
  'carnet.affaires': [
    entite('objectif/chasse', 'Détenir un objet pris', [puce('poseur', 'Poseur', 'Bande du sterk'), puce('montant', 'Montant', '5 CO')]),
    entite('ambition/carte', 'Trouver une carte.', [
      entite('etape/premiere', 'Une carte en main.', [puce('franchie', 'Franchie', null)]),
      entite('etape/seconde', 'La cité trouvée.', []),
    ]),
  ],
};
const monter = (pressee?: string) => {
  document.body.innerHTML = carnet(zones, dessins, pressee ? { pressee } : {});
  return document.body;
};

it('sans affaire, le rail range les objectifs et les Ambitions sous leur rubrique, l’ouvert armé', () => {
  const rail = monter().querySelector('#rail')!;
  expect(rail.querySelector('.objectifs .rub')!.textContent).toBe('Objectifs');
  expect([...rail.querySelectorAll('.objectifs .plaque')].map((p) => [p.getAttribute('data-id'), p.classList.contains('armee')]))
    .toEqual([['objectif/chasse', true], ['ambition/carte', false]]);
});

it('l’objectif ouvert montre ses puces en étiquettes ; l’Ambition ouverte, ses étapes franchies ou à franchir', () => {
  const objectif = monter().querySelector('#affaire')!;
  expect(objectif.querySelector('.titre')!.textContent).toBe('Détenir un objet pris');
  expect([...objectif.querySelectorAll('.puces .etiquette')].map((e) => e.textContent)).toEqual(['PoseurBande du sterk', 'Montant5 CO']);
  const ambition = monter('ambition/carte').querySelector('#affaire')!;
  expect(ambition.querySelector('.titre')!.textContent).toBe('Trouver une carte.');
  expect([...ambition.querySelectorAll('.etape')].map((e) => [e.getAttribute('data-id'), e.querySelector('.etiquette')!.textContent]))
    .toEqual([['etape/premiere', 'Franchie'], ['etape/seconde', 'À franchir']]);
});
