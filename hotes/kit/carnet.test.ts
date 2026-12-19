// @vitest-environment jsdom
/** Le carnet du kit monté sans affaire d'enquête, sur les objectifs et les Ambitions du groupe (`objectif/<id>`,
 *  `ambition/<id>`, `zonesDuCarnet` de `src/hote/ecran.ts`), à la forme des états `objectifs` et `ambition` de la maquette
 *  `carnet` (`hotes/godot/cibles/propositions/sources/maquettes/carnet.ts`). MyEdO/game#7024 ; MyEdO/game#7025 */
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
    entite('objectif/garde', 'Tenir le poste', [
      { type: 'ligne', id: 'recit', ton: 'neutre', texte: 'Tenir le poste sept jours : la garnison paie.', detail: null, touche: null },
      puce('poseur', 'Poseur', 'Garnison'), puce('montant', 'Montant', '2 CO'), puce('echeance', 'Échéance', 'Festag · 23 Pflugzeit 2512 CI'),
      puce('restant', 'Reste', '24 jours'), puce('etat', 'En cours', null), puce('lieu', 'Lieu', 'Le Poste'),
    ]),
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

it('le rail range les objectifs et les Ambitions sous leur rubrique, chacun à son titre, l’ouvert armé', () => {
  const rail = monter().querySelector('#rail')!;
  expect([...rail.querySelectorAll('.rubrique-du-rail')].map((r) => [r.querySelector('.rub')!.textContent, [...r.querySelectorAll('.plaque')].map((p) => [p.getAttribute('data-id'), p.textContent, p.classList.contains('armee')])]))
    .toEqual([['Objectifs', [['objectif/garde', 'Tenir le poste', true]]], ['Ambitions', [['ambition/carte', 'Trouver une carte.', false]]]]);
});

it('l’objectif ouvert : son titre, puis son récit, son contrat (échéance et jours restants, état) et son lieu en trois blocs', () => {
  const page = monter().querySelector('#affaire')!;
  expect(page.querySelector('.titre')!.textContent).toBe('Tenir le poste');
  expect([...page.querySelectorAll('.blocs>.bloc')].map((b) => b.className)).toEqual(['bloc recit', 'bloc contrat', 'bloc lieu']);
  expect(page.querySelector('.bloc.recit')!.textContent).toBe('Tenir le poste sept jours : la garnison paie.');
  const contrat = page.querySelector('.bloc.contrat')!;
  expect(contrat.querySelector('.rub .etiquette')!.textContent).toBe('En cours');
  expect([...contrat.querySelectorAll('.libelle-valeur')].map((l) => [l.querySelector('.rub')!.textContent, l.querySelector('.valeur')!.textContent]))
    .toEqual([['Poseur', 'Garnison'], ['Montant', '2 CO'], ['Échéance', 'Festag · 23 Pflugzeit 2512 CI'], ['Reste', '24 jours']]);
  expect(page.querySelector('.bloc.lieu .nom-propre')!.textContent).toBe('Le Poste');
});

it('l’Ambition ouverte : son avancement, ses étapes en liste cochée, la franchie à la coche, l’autre à franchir', () => {
  const page = monter('ambition/carte').querySelector('#affaire')!;
  expect(page.querySelector('.titre')!.textContent).toBe('Trouver une carte.');
  expect(page.querySelector('.sous-titre')!.textContent).toBe('1/2 franchies');
  expect([...page.querySelectorAll('.etapes .ligne-de-liste')].map((e) => [e.getAttribute('data-id'), !!e.querySelector('.coche'), e.querySelector('.etiquette')!.textContent]))
    .toEqual([['etape/premiere', true, 'Franchie'], ['etape/seconde', false, 'À franchir']]);
});
