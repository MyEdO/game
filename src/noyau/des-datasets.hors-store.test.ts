import { expect, it, vi } from 'vitest';
import { bibliothequeDe, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { rollTableStep } from './tableDEtape';
import { naturalRollForTableRow } from './naturelsDeTable';
import { lieuDeLaRoute } from '../engine/modeleDeProgression';
import { etapeDeRencontre, TABLES as RENCONTRES } from './rencontresDeVoyage';
import { buildStageSteps, TABLES } from './travelPostes';

it('l’agrégation de voyage fait tirer la Rencontre au dé authoré', () => {
  const banc = ouvrirLeBanc();
  const cat = banc.getState().catalogue;
  banc.recomposer(catalogueDeTest({
    ...bibliothequeDe(cat), regles: cat.composition.regles,
    'tables.json': cat['tables.json']!.map((t) => (t.kind === 'tiree' && t.id === 'rencontres-positives' ? { ...t, die: { n: 1, sides: 6 } } : t)),
  }));
  banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe' })], worldMap: { places: [], routes: [{ id: 'r', a: { id: 'pa' }, b: { id: 'pb' } }] } as never, travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { h: { activityId: 'etablir-cartes' } } } as never });
  const steps = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
  banc.getState().travelPlan!.stage!.results.push({ activityId: 'etablir-cartes', actorId: 'h', roll: 1, sl: 4, success: true, ops: [], extenue: false });
  const agg = steps.find((step) => step.kind === 'etapeBilan')!;
  const rencontre = TABLES.appliers.etapeBilan(banc.getState, banc.setState, agg)?.insert?.find((step) => step.kind === 'rencontreDeVoyage');
  expect(rencontre?.table?.tableId, 'la catégorie positive tire sa table').toBe('rencontres-positives');
  const int = vi.spyOn(battleRng(), 'int').mockReturnValue(3);
  rollTableStep(rencontre!.table!, battleRng());
  expect(int).toHaveBeenCalledExactlyOnceWith(1, 6);
});

it('un guet lourdement raté inverse le dé de la Rencontre de l’Étape ; Lustria 83 l.80', () => {
  const banc = ouvrirLeBanc();
  banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe' })], worldMap: { places: [], routes: [{ id: 'r', a: { id: 'pa' }, b: { id: 'pb' } }] } as never, travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { h: { activityId: 'rester-aux-aguets' } } } as never });
  const agg = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0).find((step) => step.kind === 'etapeBilan')!;
  banc.getState().travelPlan!.stage!.results.push({ activityId: 'guet', actorId: 'h', roll: 95, sl: -5, success: false, ops: [], extenue: true, stageOutcome: 'rencontreInversee' });
  const table = TABLES.appliers.etapeBilan(banc.getState, banc.setState, agg)?.insert?.find((step) => step.kind === 'rencontreDeVoyage')?.table;
  vi.spyOn(battleRng(), 'int').mockReturnValue(28);
  expect(rollTableStep(table!, battleRng())).toMatchObject({ roll: 28, die: 82 });
  const rangee = { min: 80, max: 89 } as never;
  expect(naturalRollForTableRow(table!, rangee), 'le dé naturel qui, inversé, atteint la rangée').toBe(8);
});

it('un d10 n’a ni dizaines ni unités à échanger : le guet raté laisse son dé à la Rencontre ; Lustria 83 l.80', () => {
  const banc = ouvrirLeBanc();
  banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe' })] });
  const table = (sides: number) => ({ ...banc.getState().catalogue['tables.json']!.find((x) => x.id === 'rencontres-positives')!, die: { n: 1, sides } }) as never;
  const inverse = (sides: number) => etapeDeRencontre(banc.getState, 'groupe', [table(sides)], 'r', true)?.table?.inverse;
  expect([inverse(100), inverse(10)]).toEqual([true, undefined]);
});

it('une Rencontre de voyage est une rencontre : elle rouvre au soin le voyageur déjà soigné ; LDB 09 l.260', () => {
  const banc = ouvrirLeBanc();
  const cat = banc.getState().catalogue;
  banc.recomposer(catalogueDeTest({
    ...bibliothequeDe(cat), regles: cat.composition.regles,
    'tables.json': cat['tables.json']!.map((x) => (x.id === 'rencontres-positives' ? { ...x, entries: [{ id: 'calme-de-fixture', label: 'Calme', min: 1, max: 100, ops: [] }] } : x)),
  }));
  banc.setState({ party: [{ ...combattantDeTest({ id: 'h', camp: 'groupe' }), soinRencontreUtilise: true }] });
  const table = entreeDe('effectTables', 'rencontres-positives', banc.getState().catalogue)!;
  const etape = etapeDeRencontre(banc.getState, 'groupe', [table], 'r')!;
  RENCONTRES.appliers.rencontreDeVoyage(banc.getState, banc.setState, { ...etape, table: { ...etape.table!, result: rollTableStep(etape.table!, battleRng()) } });
  expect(banc.getState().party[0].soinRencontreUtilise).toBe(false);
});

it('sur l’eau, plusieurs tables valent : le référent choisit, et des dés du monde jetés d’office tirent celle du lieu ; Lustria 83 l.131, MyEdO/game#7967', () => {
  const banc = ouvrirLeBanc();
  const cat = banc.getState().catalogue;
  banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe' })] });
  const bateau = cat['vehicles.json']!.find((v) => v.voies[0]?.voie.id === 'fluvial')!.id;
  expect([lieuDeLaRoute({}, cat), lieuDeLaRoute({}, cat, bateau)]).toEqual(['route', 'riviere']);
  const partout = cat['tables.json']!.find((x) => x.id === 'rencontres-positives')!;
  const tables = [partout, { ...partout, id: 'de-l-eau', lieu: { id: 'riviere' } }] as never;
  const etape = () => etapeDeRencontre(banc.getState, 'groupe', tables, 'r')!;
  expect(etape().options?.map((o) => o.key)).toEqual(['rencontres-positives', 'de-l-eau']);
  banc.setState({ reglageDuTour: { duree: MINUTES_PER_DAY, rencontre: 'rencontre', rencontres: 'jouees', desDuMondeDOffice: true } });
  expect([etape().options, etape().table?.tableId]).toEqual([undefined, 'de-l-eau']);
});
