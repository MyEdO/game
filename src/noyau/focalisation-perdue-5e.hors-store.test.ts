/**
 * La Focalisation gagnée, perdue, gardée et relevée au cœur 5e, sur des tables et des règles de fixture : CRB 070 l.43,
 * l.59, l.63, l.65, l.127-129, l.184, l.193.
 */
import { TIME_COST } from '../engine/timeCost';
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyMiscast } from './combat/contrecoupDuSort';
import { buildAiInput } from './combat/vueIA';
import { castSpell, refusDuLancer } from './combat/incantation';
import { checkFocusInterruption } from './combat/focalisation';
import { runCombatFlow } from './combat/triggeredTest';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { deDeCombat, franchirLeRound, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { catalogueDeTest, livreDe, REGLES_DE_MAGIE, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, SORT_A, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { MELEE } from './combatDeTest.testkit';
import type { BattleState } from './etatDeBataille';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { ouvrirChute } from './effets/ops';
import type { CascadeStep } from './pendings/cascade';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const DU_LDB = { book: 'livre-de-base', page: 237 } as const;
const DU_CRB = { book: 'core-rulebook-5e', page: 236 } as const;
type Table = NonNullable<LivreDeTest['miscast.json']>[number];
const idDeTable = (gravite: 'mineure' | 'majeure', crb: boolean) => `miscast-${gravite}${crb ? '-crb' as const : '' as const}` as const;
/** Vingt bandes de cinq, la première et la dernière ouvertes ; les deux dernières mineures relancent, la première majeure
 *  pousse et invoque. */
const table = (gravite: 'mineure' | 'majeure', edition: Pick<Table, 'source' | 'aLaPlaceDe' | 'editionExclusive'> = { source: DU_LDB }): Table => ({
  id: idDeTable(gravite, !!edition.aLaPlaceDe), type: 'miscast', label: `Table ${gravite}`, die: { n: 1, sides: 100 }, gravite, ...edition,
  entries: Array.from({ length: 20 }, (_, i) => ({
    id: `${gravite}-${i * 5 + 1}`, label: `${gravite} ${i * 5 + 1}`, min: i === 0 ? null : i * 5 + 1, max: i === 19 ? null : i * 5 + 5,
    ...(gravite === 'mineure' && i === 18 ? { relance: { fois: 2, relancerDes: 91 } } : {}), ...(gravite === 'mineure' && i === 19 ? { relance: { gravite: 'majeure' as const } } : {}),
    ...(gravite === 'majeure' && i === 0 ? { ops: [{ op: 'push' as const, metres: 3, direction: 'E' as const }, { op: 'summon' as const, creature: { id: 'rat-geant' }, count: 1, camp: 'adverse' }] } : {}),
  })),
});
type Regle = NonNullable<LivreDeTest['regles.json']>[number];
const testDe = (id: string, skill: 'calme' | 'resistance', difficulty: 'difficile' | 'accessible', source: typeof DU_CRB | typeof DU_LDB) =>
  ({ id, label: id, source, test: { skill: { id: skill }, difficulty } }) as const;
const REGLES: Regle[] = [
  ...REGLES_DE_MAGIE,
  { id: 'interruption-de-focalisation', type: 'regles', label: 'Interruption', desc: 'Interruption de fixture.', source: DU_LDB, etatInterrompt: false,
    tests: [testDe('maintenir', 'calme', 'difficile', DU_LDB)], variants: [{ when: { coeur: '5e' }, source: DU_CRB, etatInterrompt: true }] },
  { id: 'garde-de-la-focalisation', type: 'regles', label: 'Garde', desc: 'Garde de fixture.', source: DU_CRB, tests: [testDe('garder', 'resistance', 'accessible', DU_CRB)] },
];
/** Le Talent de Magie des Arcanes qui ouvre le Sort du mage. */
const TALENT_ARCANE = { id: 'arcane-de-test', type: 'talents', label: 'Arcane de test', source: DU_CRB, max: null, test: null, combat: { castingKind: 'arcane' } } as unknown as NonNullable<LivreDeTest['talents.json']>[number];
type SortDeTest = NonNullable<LivreDeTest['spells.json']>[number];
/** Une touche qui inflige des Dégâts et un État. */
const SORT_QUI_FRAPPE: SortDeTest = { ...SORT_COMMUN, id: 'sort-qui-frappe-de-test', label: 'Sort qui frappe', cn: 0, missile: true,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'assourdi' }, value: 1 }] } } };

function catalogue(fond: Catalogue, coeur: '4e' | '5e'): Catalogue {
  const livre = livreDe(catalogueDesVents(fond, {}));
  const refaites = new Set(REGLES.map((r) => r.id));
  return catalogueDeTest({
    ...livre, coeur,
    'miscast.json': (['mineure', 'majeure'] as const).flatMap((g) => [table(g), table(g, { source: DU_CRB, aLaPlaceDe: { id: idDeTable(g, false) }, editionExclusive: true })]),
    'regles.json': [...(livre['regles.json'] ?? []).filter((r) => !refaites.has(r.id)), ...REGLES],
    'spells.json': [...(livre['spells.json'] ?? []), SORT_QUI_FRAPPE],
    'talents.json': [...(livre['talents.json'] ?? []), TALENT_ARCANE],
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
  id: 'w', label: 'W', camp: 'groupe', characteristics: { 'force-mentale': 40, intelligence: 50 },
  skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 8 } as never, langue],
  spells: [SORT_A.id, SORT_COMMUN.id], weapons: [MELEE], pos: { x: 10, y: 10 }, wounds: blessuresDeBase(300),
  ...(reserve ? { focus: { spell: SORT_A.id, dr: reserve } } : {}),
});

/** Le mage, sa réserve de `reserve` DR, à son tour face à un lanceur ennemi. */
function auCombat(reserve: number): { W: Combatant; E: Combatant } {
  const W = mage(reserve);
  const E = combattantDeTest({ id: 'e', label: 'E', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, pos: { x: 13, y: 10 }, weapons: [MELEE], skills: [langue], characteristics: { intelligence: 60 }, spells: [SORT_QUI_FRAPPE.id], wounds: blessuresDeBase(300) });
  const order = [W.id, E.id];
  const battle: BattleState = {
    combatants: [W, E], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.setState({ mode: 'battle', scene: emptyScene('perte', 24, 24), battle, party: [W], pendingCascade: null });
  return { W: vivant('w'), E: vivant('e') };
}
const vivant = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const etapes = (): CascadeStep[] => g().pendingCascade?.participants ?? [];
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

  it('sous le cœur 4e, l’interruption vide la réserve et la table n’a pas de modificateur (LDB 46 l.147)', () => {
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
  expect(g().battle!.combatants.filter((c) => c.id !== 'w' && c.id !== 'e').map((c) => c.camp)).toEqual(['ennemis']);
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

describe('la garde hors combat : le Test à chaque Round passé sans focaliser, jusqu’à la perte (CRB 070 l.59)', () => {
  it.each([{ de: 1, reste: 4, joues: 3 }, { de: 100, reste: undefined, joues: 1 }])('dé $de, 3 Rounds : $joues Test(s), reste $reste', ({ de, reste, joues }) => {
    banc.setState({ mode: 'exploration', battle: null, party: [mage(4)], pendingCascade: null });
    deDeCombat(de);
    g().avancerLeTemps(3 * TIME_COST.combatRound);
    const vues = draineEtapes(banc.getState);
    expect([testsDuMage(vues).length, g().party[0].focus?.dr, imparfaites(vues)]).toEqual([joues, reste, []]);
  });
});

describe('l’interruption par un État, un seul Test par touche (CRB 070 l.65)', () => {
  const frapper = (): CascadeStep[] => {
    const { E, W } = auCombat(4);
    deDeCombat(5);
    castSpell(banc.getState, banc.setState, E, W, SORT_QUI_FRAPPE.id, null);
    return draineEtapes(banc.getState, 40, undefined, () => 'passer');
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

  it('sous le cœur 4e, l’État n’interrompt pas (LDB 46 l.147)', () => {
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

describe('l’ingrédient abaisse d’un cran la table due, relevée une seule fois (CRB 070 l.43, l.127)', () => {
  it.each([
    { influence: true, due: 'mineure', table: 'mineure' }, { influence: true, due: 'majeure', table: 'mineure' },
    { influence: false, due: 'mineure', table: undefined }, { influence: false, due: 'majeure', table: 'mineure' },
  ] as const)('influence $influence, $due due : $table', ({ influence, due, table: attendue }) => {
    auCombat(3);
    if (influence) vivant('e').traits = [{ id: 'corruption', arg: 'mineure' }] as never;
    applyMiscast(banc.getState, banc.setState, vivant('w'), due, { sort: SORT_A.id, componentDowngrade: true });
    expect(imparfaites(etapes())[0]?.incantationImparfaite?.severity).toBe(attendue);
  });
});

describe('la réserve n’est pas un Test étendu (CRB 070 l.59, l.63)', () => {
  /** La réserve du mage après une Focalisation au d100 `de`, sa perte à 4 si le dé s'en ouvre. */
  const focaliser = (reserve: number, de: number): number | undefined => {
    auCombat(reserve);
    g().focaliserLeSort('w', SORT_A.id);
    imposerLesD100(de);
    avanceEtapeCascade(banc.getState);
    if (etapes().some((e) => e.kind === 'perteDeFocalisation')) avanceEtapeCascade(banc.getState, () => 4);
    return vivant('w').focus?.dr;
  };

  it.each([{ reserve: 5, de: 86 }, { reserve: 1, de: 95 }])('échec simple à $de : la réserve de $reserve reste', ({ reserve, de }) => {
    expect(focaliser(reserve, de)).toBe(reserve);
  });

  it('réussite : la réserve gagne les DR', () => {
    expect(focaliser(5, 21)).toBe(7);
  });

  it.each([{ reserve: 6, reste: 2 }, { reserve: 2, reste: undefined }])('échec double : $reserve perd 4, reste $reste', ({ reserve, reste }) => {
    expect(focaliser(reserve, 99)).toBe(reste);
  });

  it('sous le cœur 4e, l’échec retire ses DR (LDB 46 l.133)', () => {
    banc.recomposer(catalogue(fond, '4e'));
    expect(focaliser(5, 86)).toBeLessThan(5);
  });
});

describe('le Talent suspendu n’incante plus (CRB 070 l.193)', () => {
  const suspendre = (c: Combatant) => {
    c.talents = [{ talentId: TALENT_ARCANE.id, spec: DOMAINE_A.id, times: 1 }] as never;
    applyOps(c, [{ op: 'suppressTalents', talentDuSort: true, durationDays: 1 }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: g().catalogue, now: 0, sortDuContrecoup: SORT_A.id });
  };
  const refusDe = (lanceur: Combatant, cible: Combatant) => refusDuLancer(g(), lanceur, cible, entreeDe('spells', SORT_A.id, g().catalogue)!);

  it('le refus nomme le Talent, et le geste n’ouvre rien', () => {
    const { W, E } = auCombat(0);
    W.talents = [{ talentId: TALENT_ARCANE.id, spec: DOMAINE_A.id, times: 1 }] as never;
    expect(refusDe(W, E)).toBeNull();
    suspendre(W);
    expect(refusDe(W, E)).toMatchObject({ motif: 'talentSuspendu', talent: { id: TALENT_ARCANE.id } });
    castSpell(banc.getState, banc.setState, W, E, SORT_A.id, null);
    expect(incantationEnCours(g())).toBeNull();
  });

  it('l’IA n’a plus le Sort', () => {
    const { E } = auCombat(0);
    E.spells = [SORT_A.id];
    E.talents = [{ talentId: TALENT_ARCANE.id, spec: DOMAINE_A.id, times: 1 }] as never;
    expect(buildAiInput(E, banc.getState).spells.map((x) => x.id)).toContain(SORT_A.id);
    suspendre(E);
    expect(buildAiInput(E, banc.getState).spells.map((x) => x.id)).not.toContain(SORT_A.id);
  });

  it('un lanceur sans Talent de lanceur garde ses Sorts', () => {
    const { W, E } = auCombat(0);
    expect(refusDe(W, E)).toBeNull();
  });
});

describe('toute perte de Blessures éprouve la Focalisation, une fois par événement (LDB 46 l.147 ; CRB 070 l.65)', () => {
  const subir = (ops: GameOp[]) => {
    const W = vivant('w');
    runCombatFlow({ get: banc.getState, set: banc.setState, target: W, caster: W, label: 'Mal' as never }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
  };
  const BLESSURES: GameOp = { op: 'wounds', amount: 6, ignoreTB: true, ignoreAP: true };

  it.each(['4e', '5e'] as const)('op de Blessures sous le cœur %s, deux fois dans le même Tour : deux Tests', (coeur) => {
    banc.recomposer(catalogue(fond, coeur));
    auCombat(4);
    subir([BLESSURES]);
    expect(testsDuMage(etapes())).toHaveLength(1);
    subir([BLESSURES]);
    expect(testsDuMage(etapes())).toHaveLength(2);
  });

  it('Blessures et État d’un même effet : un seul Test', () => {
    auCombat(4);
    subir([BLESSURES, { op: 'condition', id: { id: 'assourdi' }, value: 1 }]);
    expect(testsDuMage(etapes())).toHaveLength(1);
  });

  it('l’Hémorragique de fin de Round', () => {
    auCombat(4);
    deDeCombat(1);
    Object.assign(vivant('w'), { conditions: [{ id: 'hemorragique', value: 2 }] });
    franchirLeRound(banc, ['e', 'w']);
    const vues = draineEtapes(banc.getState);
    expect(vivant('w').wounds.current).toBeLessThan(300);
    expect(testsDuMage(vues).filter((e) => e.teste?.skill?.id === 'calme')).toHaveLength(1);
  });

  it('une chute', () => {
    auCombat(4);
    ouvrirChute(banc.getState, banc.setState, vivant('w'), 6);
    const vues = draineEtapes(banc.getState);
    expect(vivant('w').wounds.current).toBeLessThan(300);
    expect(testsDuMage(vues).map((e) => e.teste?.skill?.id)).toContain('calme');
  });
});
