// @vitest-environment jsdom
/** La page « Prisonniers » à la partie joueur : son outil l'ouvre quand le groupe garde des captifs ; il en relâche, tente d'en enrôler, et rachète un des siens ;
 *  sa fermeture rend le lieu. MyEdO/game#7707 ; MyEdO/game#7801 */
import { afterEach, expect, it } from 'vitest';
import { partieJoueurA, recruterUnPretire } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from '../page';
import { partie } from '../partie';

poserLEcranDeJsdom();
afterEach(() => document.body.replaceChildren());
const SAUVEGARDE = 'wfrp4.save.chroniques-joueur.auto';

it('à Kemperbad, sans captif nul outil ; ceux du groupe s’enrôlent ou se relâchent, le sien se rachète', () => {
  const stockage = stockageEnMemoire();
  const { page, $, clic } = partieJoueurA({ demarrer, partie }, 'Kemperbad', stockage);
  for (let n = 0; n < 2; n++) recruterUnPretire(page);
  clic('[data-geste=commencer]:enabled');
  expect($('[data-domaine=garder]')).toBeNull();
  page.remove();

  const save = JSON.parse(stockage.getItem(SAUVEGARDE)!);
  const { party, compagnieDuGroupe } = save.data;
  const [meneur, pris] = party;
  const gardien = { gardien: compagnieDuGroupe };
  save.data.party = [meneur];
  save.data.detenus = [
    { heros: { ...pris, id: 'otto', label: 'Otto Krebs' }, compagnie: save.data.compagnies.find((c: { pilotage?: unknown; id: string }) => c.pilotage).id, lieu: { lieu: 'kemperbad' }, geole: 'poste', gravite: 'mineur', depuis: save.gameTime, captif: gardien },
    { heros: pris, compagnie: compagnieDuGroupe, lieu: { lieu: 'altdorf' }, geole: 'poste', gravite: 'mineur', depuis: save.gameTime, amende: 1, captif: {} },
  ];
  stockage.setItem(SAUVEGARDE, JSON.stringify(save));
  const reprise = document.createElement('main');
  document.body.append(reprise);
  demarrer(reprise, stockage);
  const lu = (sel: string) => reprise.querySelector(sel)?.textContent ?? '';
  const presser = (sel: string) => {
    const e = reprise.querySelector<HTMLElement>(sel);
    expect(e, `${sel} — ${lu('.gs-domaine')}`).toBeTruthy();
    e!.click();
  };
  Array.from(reprise.querySelectorAll('button')).find((b) => b.textContent?.includes('Continuer'))!.click();
  presser('[data-domaine=tenir]');
  presser('[data-domaine=garder]');
  expect(lu('.gs-domaine .gs-rang')).toContain('Otto Krebs');
  presser('[data-commerce-voie=enrolement]');
  presser('.gs-domaine [data-jeu*="enrolement"]');
  for (const geste of ['jetLancer', 'jetValider']) presser(`[data-jeu*="${geste}"]:enabled`);
  expect(lu('.gs-domaine .gs-rang'), 'enrôlé, il n’est plus à garder').not.toContain('Otto Krebs');
  presser('.gs-domaine [data-jeu*="racheterLeSien"]');
  const { data } = JSON.parse(stockage.getItem(SAUVEGARDE)!);
  expect(data.detenus.filter((d: { heros: { id: string } }) => d.heros.id === pris.id), 'il est rentré').toEqual([]);
  expect(reprise.querySelector('.gs-domaine'), 'sans captif, la page se ferme').toBeNull();
}, 60000);
