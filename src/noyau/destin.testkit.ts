/**
 * LE DESTIN DE FIXTURE d'un banc : le catalogue du banc au cœur demandé, sa réserve de Destin déclarée par le test.
 */
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { depense, reserve } from '../data/catalogueAvec.testkit';
import { catalogueDuBanc, SANS_DEROUTE } from './banc.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Jeu } from './etat';

/** Le réglage d'un jeu qui garde un Point de Destin au chef et aux lieutenants. */
export const DESTIN_GARDE = { duree: 480, rencontre: 'rencontre', rencontres: 'jouees', lieutenants: { max: 3, niveau: 1, destin: 1 } } as NonNullable<Jeu['reglageDuTour']>;

/** Le catalogue du banc au cœur `coeur`, son Destin de fixture : « survivre » à la mort ; « eviter » sous un coup mortel
 *  au LDB, avant les Dégâts au CRB. */
export function catalogueDuDestin(coeur: Coeur): Catalogue {
  const { regles: _, ...livre } = livreDe(catalogueDuBanc(SANS_DEROUTE));
  const vivantes = (livre['characteristics.json'] ?? []).filter((c) => c.id !== 'destin');
  const MORTS = ['hit', 'slow', 'immediate'] as const;
  const destin = reserve('destin',
    [depense('survivre', '4e', { moments: [...MORTS] }), depense('eviter', '4e', { moments: ['hit'] })],
    [depense('survivre', '5e', { moments: [...MORTS] }), depense('eviter', '5e', { moments: ['avantLesDegats'] })]);
  return composer({ ...livre, 'characteristics.json': [...vivantes, destin] }, { coeur, regles: SANS_DEROUTE });
}
