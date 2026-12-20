// @vitest-environment jsdom
/** La carte de la page de la colonie : la Lustrie par le dessin commun, le plan de Settler's Coast ouvert par son symbole,
 *  rendu par sa sortie ; un lieu se choisit sans partir. MyEdO/game#7024 */
import { afterEach, expect, it } from 'vitest';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from '../page';
import { reprendre } from '../partie';

const presser = (selecteur: string) => document.querySelector<HTMLElement | SVGElement>(selecteur)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
const lieux = () => [...document.querySelectorAll<SVGElement>('.tableau-colonie .carte-de-la-partie .lieux [data-lieu]')].map((l) => l.dataset.lieu).sort();
const sortie = () => document.querySelector<HTMLElement>('.tableau-colonie .carte-de-la-partie + .gestes [data-jeu]');

afterEach(() => { document.body.innerHTML = ''; });

it('l’onglet Carte s’ouvre sur le plan de Settler’s Coast où se tient la compagnie, sa sortie rend la Lustrie, le symbole de la côte rouvre son plan', () => {
  document.body.innerHTML = '<main id="jeu" data-theme="gestion"></main>';
  const stockage = stockageEnMemoire();
  demarrer(document.querySelector<HTMLElement>('#jeu')!, stockage, 7);
  presser('[data-colonie="fonder"]');
  presser('.navigation-colonie [data-k="carte"]');
  const plan = [
    'arche-des-fougeres', 'bassins-de-jade', 'citadelle-du-crepuscule', 'colonie-de-lustrie', 'piste-inconnue', 'port-reaver',
    'pyramides-des-lianes', 'sanctuaire-du-soleil', 'santa-magritta', 'skeggi', 'swamp-town', 'terrasses-vides',
    'terres-des-cendres', 'tours-brisees',
  ];
  expect([lieux(), sortie()?.textContent], 'le plan de la côte, et les lieux du monde qui le bordent').toEqual([plan, 'Sortir de Settler’s Coast']);
  presser('.carte-de-la-partie .lieux [data-lieu="pyramides-des-lianes"]');
  expect(document.querySelector('.carte-de-la-partie .lieux .choisi')?.getAttribute('data-lieu'), 'le lieu choisi, cerclé').toBe('pyramides-des-lianes');
  const partie = reprendre(stockage)!;
  try {
    expect(partie.partie.etat().travelPlan, 'aucun départ au premier clic').toBeFalsy();
  } finally { partie.partie.fermer(); }
  presser('.carte-de-la-partie + .gestes [data-jeu]');
  expect([lieux(), sortie()], 'la Lustrie, sans sortie').toEqual([['citadelle-du-crepuscule', 'santa-magritta', 'settlers-coast', 'skeggi'], null]);
  presser('.carte-de-la-partie .lieux [data-lieu="settlers-coast"][data-jeu]');
  expect([lieux(), sortie()?.textContent], 'le plan rouvert').toEqual([plan, 'Sortir de Settler’s Coast']);
});
