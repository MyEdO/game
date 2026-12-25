/**
 * Une Activité à dette `blocked` (`ActivityDef.blocked`) reste au catalogue, mais `activitiesFor` la retire de TOUS
 * les catalogues jouables : le filtre vit dans la porte, pas dans les appelants (#735). La garde du catalogue livré
 * (toute Activité proposée porte une issue) : `src/data/activities-donnee.test.ts`.
 */
import { describe, it, expect } from 'vitest';
import { activitiesFor, type ActivityContext } from './activities';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const CONTEXTS: ActivityContext[] = ['interlude', 'voyage', 'mer', 'bataille', 'bataille-round', 'auberge', 'convoi'];
const source = { book: 'livre-de-test', page: 1 };
const cat = catalogueDeTest({
  'activities.json': [
    { id: 'activite-ouverte', type: 'activities', label: 'Activité ouverte', icon: 'navigation/activite', contexts: [...CONTEXTS], resolver: 'income', source },
    {
      id: 'activite-bloquee', type: 'activities', label: 'Activité bloquée', icon: 'navigation/activite', contexts: [...CONTEXTS], resolver: 'income', source,
      blocked: { ticket: '#735', raison: 'Sous-système de la fixture non modélisé.' },
    },
  ],
});

describe('Activités — dette `blocked` (#735)', () => {
  it('CÂBLAGE : une Activité à dette `blocked` reste au catalogue mais n’est proposée dans AUCUN contexte', () => {
    expect(collectionDuCatalogue('activities', cat).map((a) => a.id)).toContain('activite-bloquee');
    for (const ctx of CONTEXTS) expect(activitiesFor(ctx, cat).map((a) => a.id), ctx).toEqual(['activite-ouverte']);
  });
});
