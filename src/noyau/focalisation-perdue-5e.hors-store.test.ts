/**
 * La Focalisation perdue, gardée et relevée au cœur 5e, sur des tables et des règles de fixture : CRB 070 l.59, l.63,
 * l.65, l.127-129, l.184.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyMiscast, castSpell, checkFocusInterruption } from './combatFlow';
import { runCombatFlow } from './combat/triggeredTest';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { catalogueDeTest, livreDe, REGLES_DE_MAGIE, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, SORT_A, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { MELEE } from './combatDeTest.testkit';
import { emptyScene } from './monde/scene';
import type { BattleState } from './etat';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings';

const DU_CRB = { book: 'core-rulebook-5e', page: 236 } as const;
type Table = NonNullable<LivreDeTest['miscast.json']>[number];
/** Vingt bandes de cinq, la première et la dernière ouvertes ; les deux dernières mineures relancent, la première majeure
 *  pousse et invoque. */
const table = (id: string, pref: string, relances: boolean): Table => ({
  id, type: 'miscast', label: `Table ${id}`, die: { n: 1, sides: 100 }, source: DU_CRB,
  entries: Array.from({ length: 20 }, (_, i) => ({
    id: `${pref}-${i * 5 + 1}`, label: `${pref} ${i * 5 + 1}`, min: i === 0 ? null : i * 5 + 1, max: i === 19 ? null : i * 5 + 5,
    ...(relances && i === 18 ? { reroll: 'mineure-x2' as const } : {}), ...(relances && i === 19 ? { reroll: 'majeure' as const } : {}),
    ...(!relances && i === 0 ? { ops: [{ op: 'push' as const, meters: 3, direction: 'E' as const }, { op: 'summon' as const, creature: { id: 'rat-geant' }, count: 1, allyOfCaster: false }] } : {}),
  })),
});
type Regle = NonNullable<LivreDeTest['regles.json']>[number];
const DU_LDB = { book: 'livre-de-base', page: 237 } as const;
const testDe = (id: string, skill: 'calme' | 'resistance', difficulty: 'difficile' | 'accessible', source: typeof DU_CRB | typeof DU_LDB) =>
  ({ id, label: id, source, test: { skill: { id: skill }, difficulty } }) as const;
const REGLES: Regle[] = [
  ...REGLES_DE_MAGIE,
  { id: 'interruption-de-focalisation', type: 'regles', label: 'Interruption', desc: 'Interruption de fixture.', source: DU_LDB, etatInterrompt: false,
    tests: [testDe('maintenir', 'calme', 'difficile', DU_LDB)], variants: [{ when: { coeur: '5e' }, source: DU_CRB, etatInterrompt: true }] },
  { id: 'garde-de-la-focalisation', type: 'regles', label: 'Garde', desc: 'Garde de fixture.', source: DU_CRB, tests: [testDe('garder', 'resistance', 'accessible', DU_CRB)] },
];
type SortDeTest = NonNullable<LivreDeTest['spells.json']>[number];
/** Une touche qui inflige des Dégâts et un État. */
const SORT_QUI_FRAPPE: SortDeTest = { ...SORT_COMMUN, id: 'sort-qui-frappe-de-test', label: 'Sort qui frappe', cn: 0, missile: true,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'assourdi' }, value: 1 }] } } };

function catalogue(fond: Catalogue, coeur: '4e' | '5e'): Catalogue {
  const livre = livreDe(catalogueDesVents(fond, {}));
  const refaites = new Set(REGLES.map((r) => r.id));
  return catalogueDeTest({
    ...livre, coeur,
    'miscast.json': [table('miscast-mineure', 'mineure', true), table('miscast-majeure', 'majeure', false), table('miscast-mineure-crb', 'mineure', true), table('miscast-majeure-crb', 'majeure', false)],
    'regles.json': [...(livre['regles.json'] ?? []).filter((r) => !refaites.has(r.id)), ...REGLES],
    'spells.json': [...(livre['spells.json'] ?? []), SORT_QUI_FRAPPE],
  });
}

let banc: Banc;
let fond: Catalogue;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: false });
  fond = g().catalogue;
  banc.recomposer(catalogue(fond, '5e'));
});

const langue = { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 } as never;
const mage = (reserve: number): Combatant => combattantDeTest({
  id: 'w', label: 'W', kind: 'heros', characteristics: { 'force-mentale': 40, intelligence: 50 },
  skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 8 } as never, langue],
  spells: [SORT_A.id, SORT_COMMUN.id], weapons: [MELEE], pos: { x: 10, y: 10 }, wounds: blessuresDeBase(300),
  ...(reserve ? { focus: { spell: SORT_A.id, dr: reserve } } : {}),
});

/** Le mage, sa réserve de `reserve` DR, à son tour face à un lanceur ennemi. */
function auCombat(reserve: number): { W: Combatant; E: Combatant } {
  const W = mage(reserve);
  const E = combattantDeTest({ id: 'e', label: 'E', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, pos: { x: 13, y: 10 }, weapons: [MELEE], skills: [langue], characteristics: { intelligence: 60 }, spells: [SORT_QUI_FRAPPE.id], wounds: blessuresDeBase(300) });
  const order = [W.id, E.id];
  const battle: BattleState = {
    combatants: [W, E], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.setState({ mode: 'battle', scene: emptyScene('perte', 24, 24), battle, party: [W], pendingCascade: null });
  return { W: vivant('w'), E: vivant('e') };
}
const vivant = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const etapes = (): CascadeStep[] => (g().pendingCascade?.participants ?? []) as CascadeStep[];
const imparfaites = (vues: readonly CascadeStep[]) => vues.filter((e) => e.kind === 'tableDIncantationImparfaite');

/** Les Tests déclenchés du mage (garde ou interruption) que la suite `vues` a joués. */
const testsDuMage = (vues: readonly CascadeStep[]) => vues.filter((e) => e.kind === 'testDeclenche' && e.actorId === 'w');

/** Les tirages d'Imparfaite de la séquence jouée jusqu'au bout : la table et la rangée atteinte. */
function tirages(): [string, string][] {
  const vus = new Map<string, [string, string]>();
  while (g().pendingCascade) {
    for (const e of imparfaites(etapes())) if (e.table?.result) vus.set(e.id, [e.table.tableId, e.table.result.id]);
    avanceEtapeCascade(banc.getState);
  }
  return [...vus.values()];
}

/** Le mage perd sa Focalisation par une interruption ratée, la perte tirée à `tire`. */
function interrompre(reserve: number, tire: number): CascadeStep {
  const { W } = auCombat(reserve);
  runCombatFlow({ get: banc.getState, set: banc.setState, target: W, caster: W, label: 'Interruption' as never },
    { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'interruptFocus' }] } });
  expect(etapes().map((e) => e.kind)).toEqual(['perteDeFocalisation']);
  avanceEtapeCascade(banc.getState, () => tire);
  return imparfaites(etapes())[0];
}

describe('la perte : 1d10 DR, au plus la réserve, et +10 au jet mineur par DR perdu (CRB 070 l.63, l.65)', () => {
  it.each([
    { reserve: 6, tire: 2, reste: 4, mod: 20 },
    { reserve: 3, tire: 8, reste: undefined, mod: 30 },
  ])('réserve $reserve, dé $tire : reste $reste, jet mineur à +$mod', ({ reserve, tire, reste, mod }) => {
    deDeCombat(tire);
    const etape = interrompre(reserve, tire);
    expect(vivant('w').focus?.dr).toBe(reste);
    expect(etape.incantationImparfaite).toMatchObject({ severity: 'mineure', mod });
    expect(etape.table).toMatchObject({ tableId: 'miscast-mineure-crb', mod });
  });

  it('la Maladresse d’un Test de Focalisation perd de même', () => {
    auCombat(6);
    g().focaliserLeSort('w', SORT_A.id);
    imposerLesD100(99);
    avanceEtapeCascade(banc.getState);
    expect(etapes().map((e) => e.kind)).toContain('perteDeFocalisation');
  });

  it('sous le cœur 4e, l’interruption vide la réserve et la table n’a pas de modificateur (LDB 46 l.144)', () => {
    banc.recomposer(catalogue(fond, '4e'));
    const { W } = auCombat(6);
    runCombatFlow({ get: banc.getState, set: banc.setState, target: W, caster: W, label: 'Interruption' as never },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'interruptFocus' }] } });
    expect(vivant('w').focus).toBeUndefined();
    const [etape] = imparfaites(etapes());
    expect(etape.incantationImparfaite).toMatchObject({ severity: 'mineure' });
    expect(etape.incantationImparfaite!.mod).toBeUndefined();
  });
});

describe('le débordement de la mineure se lit à la majeure (CRB 070 l.184)', () => {
  it('jet mineur 95 à +30 : rangée 21–25 de la majeure, sans dé neuf', () => {
    const { W } = auCombat(3);
    applyMiscast(banc.getState, banc.setState, W, 'mineure', { sort: SORT_A.id, mod: 30 });
    imposerLesD100(95);
    expect(tirages()).toEqual([['miscast-mineure-crb', 'mineure-96'], ['miscast-majeure-crb', 'majeure-21']]);
  });

  it('jet mineur 97 sans modificateur : la majeure tire son propre dé', () => {
    const { W } = auCombat(3);
    applyMiscast(banc.getState, banc.setState, W, 'mineure', { sort: SORT_A.id });
    imposerLesD100(97, 42);
    expect(tirages()).toEqual([['miscast-mineure-crb', 'mineure-96'], ['miscast-majeure-crb', 'majeure-41']]);
  });
});

it('le dénouement d’une rangée joue sa poussée et son invocation (CRB 070 l.192, l.202)', () => {
  const { W } = auCombat(0);
  applyMiscast(banc.getState, banc.setState, W, 'majeure', { sort: SORT_A.id });
  imposerLesD100(3);
  draineCascade(banc.getState);
  expect(vivant('w').pos!.x).toBeGreaterThan(10);
  expect(g().battle!.combatants.filter((c) => c.id !== 'w' && c.id !== 'e').map((c) => c.kind)).toEqual(['ennemi']);
});

describe('la garde : un Test d’Endurance à la fin d’un Tour sans Focalisation (CRB 070 l.59)', () => {
  it.each([{ de: 1, reste: 4 }, { de: 100, reste: undefined }])('dé $de : reste $reste, sans Incantation Imparfaite', ({ de, reste }) => {
    auCombat(4);
    deDeCombat(de);
    ouvrirLeTourSuivant(banc, 'w', 'e');
    const vues = draineEtapes(banc.getState);
    expect(testsDuMage(vues)).toHaveLength(1);
    expect(vivant('w').focus?.dr).toBe(reste);
    expect(imparfaites(vues)).toEqual([]);
  });

  it('un Tour passé à focaliser, ou sans réserve, ne la demande pas', () => {
    auCombat(4);
    banc.setState({ battle: { ...g().battle!, acted: true, reserveTenue: 'focalisation' } });
    deDeCombat(100);
    ouvrirLeTourSuivant(banc, 'w', 'e');
    draineCascade(banc.getState);
    expect(vivant('w').focus?.dr).toBe(4);
  });
});

describe('l’interruption par un État, un seul Test par touche (CRB 070 l.65)', () => {
  const frapper = (): CascadeStep[] => {
    const { E, W } = auCombat(4);
    deDeCombat(5);
    castSpell(banc.getState, banc.setState, E, W, SORT_QUI_FRAPPE.id);
    const vues: CascadeStep[] = [];
    while (g().pendingCascade) {
      const p = g().pendingCascade!;
      const courante = p.participants[p.cursor] as CascadeStep;
      vues.push(courante);
      if (courante.kind === 'incantation') g().jetValider('incantation');
      else avanceEtapeCascade(banc.getState, undefined, () => 'passer');
    }
    return vues;
  };

  it('un État seul fait jeter le Test', () => {
    const { W } = auCombat(4);
    runCombatFlow({ get: banc.getState, set: banc.setState, target: W, caster: W, label: 'État' as never },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'assourdi' }, value: 1 }] } });
    expect(testsDuMage(etapes())).toHaveLength(1);
  });

  it('Dégâts et État d’une même touche : un seul Test', () => {
    const vues = frapper();
    expect(vivant('w').wounds.current).toBeLessThan(300);
    expect(vivant('w').conditions.map((c) => c.id)).toContain('assourdi');
    expect(testsDuMage(vues)).toHaveLength(1);
  });

  it('sous le cœur 4e, l’État n’interrompt pas (LDB 46 l.144)', () => {
    banc.recomposer(catalogue(fond, '4e'));
    const { W } = auCombat(4);
    runCombatFlow({ get: banc.getState, set: banc.setState, target: W, caster: W, label: 'État' as never },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'assourdi' }, value: 1 }] } });
    expect(testsDuMage(etapes())).toEqual([]);
    checkFocusInterruption(banc.getState, banc.setState, W);
    expect(testsDuMage(etapes())).toHaveLength(1);
  });
});

describe('l’Influence corruptrice relève la mineure à la majeure (CRB 070 l.127-129)', () => {
  const CORRUPTEUR = [{ id: 'corruption', arg: 'mineure' }] as never;
  const gravite = (prepare: () => void, lanceur = 'w'): string | undefined => {
    auCombat(3);
    prepare();
    applyMiscast(banc.getState, banc.setState, vivant(lanceur), 'mineure', { sort: SORT_A.id });
    return imparfaites(etapes())[0]?.incantationImparfaite?.severity;
  };
  const influencer = () => { vivant('e').traits = CORRUPTEUR; };

  it('près d’une Influence, la mineure devient la majeure, à l’incantation comme à la perte de Focalisation', () => {
    expect(gravite(() => {})).toBe('mineure');
    expect(gravite(influencer)).toBe('majeure');
    const { W } = auCombat(3);
    influencer();
    runCombatFlow({ get: banc.getState, set: banc.setState, target: W, caster: W, label: 'Interruption' as never },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'interruptFocus' }] } });
    avanceEtapeCascade(banc.getState, () => 2);
    expect(imparfaites(etapes())[0].incantationImparfaite?.severity).toBe('majeure');
  });

  it('le lanceur ne se compte pas', () => {
    expect(gravite(influencer, 'e')).toBe('mineure');
  });

  it('sous le cœur 4e, la gravité reste', () => {
    banc.recomposer(catalogue(fond, '4e'));
    expect(gravite(influencer)).toBe('mineure');
  });
});
