/** La Détermination à la fiche d'un héros : « Retirer un État » au volet de l'État, hors combat. LDB 17 l.61 ; MyEdO/game#2998 */
import { expect, it } from 'vitest';
import { catalogueDu } from '../engine/catalogueDu';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { heroDuDuel } from '../noyau/combatDeTest.testkit';
import type { Jeu } from '../noyau/index';
import type { Bouton, Element } from './elements';
import { zonesDeLaFiche } from './fiche';
import { poserLEtat } from '../engine/poseDesEtats';

const boutons = (es: readonly Element[]): Bouton[] => es.flatMap((e) => (e.type === 'bouton' ? [e] : e.type === 'entite' ? boutons(e.elements) : []));

function fiche(resolve: number, objet?: string) {
  const banc = ouvrirLeBanc();
  const h = { ...heroDuDuel(), resolve, resilience: 2 };
  poserLEtat(h, 'extenue', 1, catalogueDu(banc.getState()));
  banc.setState({ party: [h], battle: null });
  const zones = (etat: Jeu, ouvert?: string) => Object.values(zonesDeLaFiche(etat, { porteur: h.id, ...(ouvert ? { objet: ouvert } : {}) })).flat() as Element[];
  return { banc, h, retrait: () => boutons(zones(banc.getState(), objet)).find((b) => b.id === 'determination') };
}

it('un Point rend le retrait possible ; le geste retire l’État et prend le Point', () => {
  const { banc, h, retrait } = fiche(1, 'etat/extenue');
  const geste = retrait()!;
  expect([geste.libelle, geste.refus]).toEqual(['Retirer un État · 1 Point de Détermination', null]);
  const { type, args } = geste.jeu as { type: 'depenserLaDetermination'; args: Parameters<ReturnType<typeof banc.getState>['depenserLaDetermination']> };
  banc.getState()[type](...args);
  const apres = banc.getState().party.find((c) => c.id === h.id)!;
  expect([apres.conditions.some((c) => c.id === 'extenue'), apres.resolve]).toEqual([false, 0]);
  expect(retrait()).toBeUndefined();
});

it('sans Point, le volet n’offre rien', () => {
  expect(fiche(0, 'etat/extenue').retrait()).toBeUndefined();
});
