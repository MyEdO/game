import { expect, it, vi } from 'vitest';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { rollTableStep } from './cascade';
import { buildStageSteps, TABLES } from './travelPostes';

it('l’agrégation de voyage fait tirer la Rencontre au dé authoré', () => {
  const banc = ouvrirLeBanc();
  const cat = banc.getState().catalogue;
  banc.recomposer(catalogueDeTest({
    ...bibliothequeDe(cat), regles: cat.composition.regles,
    'tables.json': cat['tables.json']!.map((t) => (t.kind === 'tiree' && t.id === 'rencontres-positives' ? { ...t, die: { n: 1, sides: 6 } } : t)),
  }));
  banc.setState({ party: [], worldMap: { places: [], routes: [{ id: 'r', a: { id: 'pa' }, b: { id: 'pb' } }] } as never, travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { h: { activityId: 'etablir-cartes' } } } as never });
  const steps = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
  banc.getState().travelPlan!.stage!.results.push({ activityId: 'etablir-cartes', actorId: 'h', roll: 1, sl: 4, success: true, ops: [], extenue: false });
  const agg = steps.find((step) => step.kind === 'etapeBilan')!;
  const rencontre = TABLES.appliers.etapeBilan(banc.getState, banc.setState, agg)?.insert?.find((step) => step.kind === 'rencontreDeVoyage');
  expect(rencontre?.table?.tableId, 'la catégorie positive tire sa table').toBe('rencontres-positives');
  const int = vi.spyOn(battleRng(), 'int').mockReturnValue(3);
  rollTableStep(rencontre!.table!, battleRng());
  expect(int).toHaveBeenCalledExactlyOnceWith(1, 6);
});
