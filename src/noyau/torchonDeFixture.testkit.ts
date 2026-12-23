/**
 * Le jeu à lanceurs de fixture et le catalogue de taverne qui le porte : la forme du Torchon trempé (NADJ 16 l.109-111),
 * à sa prose, ses rangées et sa sanction nommées en fixture.
 */
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue, Composition } from '../data/schemas/catalogue/catalogue';
import { TAVERN_GAMES } from '../data/index';
import { catalogueDuBanc } from './banc.testkit';

type JeuDeTaverneDeTest = NonNullable<LivreDeTest['tavernGames.json']>[number];

/** Le jeu à lanceurs de fixture : 12 lanceurs par camp, 11 danseurs, trois rangées de barème, la pinte du raté. */
export const TORCHON_DE_FIXTURE = {
  id: 'torchon-fixture', type: 'tavernGames', label: 'Torchon (fixture)', descRef: TAVERN_GAMES.find((g) => g.id === 'torchon')!.descRef, source: { book: 'nuits-agitees-et-dures-journees', page: 94 },
  roundShape: 'thrower', skill: { id: 'projectiles', spec: 'lancer' }, mode: 'oppose', team: { size: 12 }, dancers: 11, campScore: 'sum',
  table: [
    { min: 0, max: 2, points: 1, label: 'Bas (fixture)' },
    { min: 3, max: 5, points: 2, label: 'Milieu (fixture)' },
    { min: 6, max: null, points: 3, label: 'Haut (fixture)' },
  ],
  throwerPenalty: {
    test: { skill: { id: 'resistance-a-l-alcool' }, difficulty: 'intermediaire' }, label: 'Vider la chope (fixture)', points: 1,
    ops: [{ op: 'intoxicate' }], sobrietyPoints: 1,
  },
} as const satisfies JeuDeTaverneDeTest;

/** Le catalogue du banc sous les règles maison `regles`, jeux de taverne ouverts, dont le document des jeux de taverne
 *  porte `TORCHON_DE_FIXTURE` et `autres`. */
export function catalogueDeTaverne(regles: Composition['regles'] = {}, autres: readonly JeuDeTaverneDeTest[] = []): Catalogue {
  return catalogueDeTest({
    ...livreDe(catalogueDuBanc({ 'jeux-de-taverne': true, ...regles })),
    'tavernGames.json': [TORCHON_DE_FIXTURE, ...autres],
  });
}
