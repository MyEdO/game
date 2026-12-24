/** L'issue d'un Test résolu sans fenêtre se joue une fois, sur les Crampes abdominales : MSRC 16 l.152-158. #7606 */
import { beforeEach, describe, expect, it } from 'vitest';
import { restRecovery, type RestRoll } from '../engine/rest';
import { forcedMarchTest } from '../engine/travel';
import { deFixe } from '../engine/dice.testkit';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import { hasCondition, stacks } from '../engine/conditions';
import { regimeDesBlessures } from '../engine/regimeDesBlessures';
import { poserLElan } from '../engine/elan';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { creatureAttacks } from '../engine/creatureAttacks';
import { resetCadence, setCadence } from '../engine/cadence';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { TESTE_DE_TEST } from './cascade.testkit';
import { crochetsDeCorruption } from './corruptionFlow';
import { testDePerteDeSang } from './combat/turnHooks';
import { issueSansFenetre, rollSansPilote } from './testSansFenetre';
import { resolveManeuver } from './combatManeuvers';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/test-fixture';

const COLIQUE = { id: 'colique', phase: 'active' as const, symptoms: [{ symptomId: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 };
const malade = (p: SurchargeDeCombattant = {}): Combatant => combattantDeTest({ id: 'm', label: 'M', kind: 'heros', diseases: [COLIQUE], ...p });
const sonnes = (a: readonly EntreeDuJournal[]) => a.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'sonne');

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() }); return resetCadence; });

describe('sans pilote', () => {
  beforeEach(() => setCadence('auto'));

  it('un Test raté de −2 DR ou moins rend l’issue, un Test réussi n’en rend pas', () => {
    const m = malade(); banc.setState({ party: [m] });
    expect(sonnes(rollSansPilote(banc.getState, m, TESTE_DE_TEST, 30, 'intermediaire', deFixe(90), () => []))).toHaveLength(1);
    expect(rollSansPilote(banc.getState, m, TESTE_DE_TEST, 30, 'intermediaire', deFixe(5), () => [])).toEqual([]);
  });

  it('un ennemi sans symptôme n’a pas d’issue', () => {
    const e = malade({ kind: 'ennemi', diseases: [] }); banc.setState({ party: [e] });
    expect(rollSansPilote(banc.getState, e, TESTE_DE_TEST, 30, 'intermediaire', deFixe(90), () => [])).toEqual([]);
  });

  it('la conséquence du Test se joue avant son issue', () => {
    const m = malade(); banc.setState({ party: [m] });
    let sonneAuDenouement = -1;
    rollSansPilote(banc.getState, m, TESTE_DE_TEST, 30, 'intermediaire', deFixe(90), () => { sonneAuDenouement = stacks(m, 'sonne'); return []; });
    expect([sonneAuDenouement, stacks(m, 'sonne')]).toEqual([0, 1]);
  });

  it('un porteur que la conséquence tue n’a plus d’issue', () => {
    const m = malade(); banc.setState({ party: [m] });
    expect(rollSansPilote(banc.getState, m, TESTE_DE_TEST, 30, 'intermediaire', deFixe(90), () => { m.dead = true; return []; })).toEqual([]);
  });

  it('la perte de sang ratée dit l’issue une fois, avec son jet', () => {
    const m = malade({ conditions: [{ id: 'hemorragique', value: 1 }], characteristics: { endurance: 1 } });
    m.wounds = { ...m.wounds, current: 0 };
    banc.setState({ party: [m] });
    seedBattleRng(1);
    const entrees = testDePerteDeSang(banc.getState, m, regimeDesBlessures(banc.getState().catalogue).regime as 'aa' | 'crb');
    expect(Array.isArray(entrees) && entrees[0]).toMatchObject({ sorte: 'jet', reussi: false });
    expect(sonnes(entrees as EntreeDuJournal[])).toHaveLength(1);
  });

  it('l’exposition à la Corruption ratée dit l’issue une fois, avec son jet', () => {
    const m = malade({ aiControlled: true, characteristics: { endurance: 1, 'force-mentale': 1 } });
    banc.setState({ party: [m] });
    seedBattleRng(1);
    const entrees = crochetsDeCorruption(banc.getState, banc.setState).onCorruptionExposure(m, { niveau: 'mineure', auteurId: null }, undefined, undefined);
    expect(entrees[0]).toMatchObject({ sorte: 'jet', reussi: false });
    expect(sonnes(entrees)).toHaveLength(1);
  });
});

describe('manœuvre', () => {
  it('la défense silencieuse perdue de la cible joue l’issue une fois', () => {
    banc.setState({ party: [combattantDeTest({ id: 'h', label: 'H', kind: 'heros' })] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.kind === 'heros')!;
    const [e, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
    for (const a of autres) a.dead = true;
    h.traits = [{ id: 'souffle', value: 14, arg: 'feu' }]; poserLElan(h, 2);
    h.pos = { x: 5, y: 5 }; e.pos = { x: 5, y: 8 };
    e.wounds = blessuresDeBase(80, 80, e); e.characteristics.agilite = 1; e.skills = []; e.diseases = [COLIQUE];
    const souffle = creatureAttacks(h.traits, banc.getState().catalogue).find((a) => a.def.ciblage === 'zone')!;
    resolveManeuver(banc.getState, banc.setState, h, souffle.def, 1, { roll: 11, target: 85, sl: drFixe(7), success: verdictFixe(true) } as never, 0, e);
    expect(stacks(banc.getState().battle!.combatants.find((c) => c.id === e.id)!, 'sonne')).toBe(1);
  });
});

/** Un dormeur blessé aux Crampes, dont la récupération se rate à −6 DR ou moins. */
const dormeur = (p: SurchargeDeCombattant = {}): Combatant => {
  const m = malade({ characteristics: { endurance: 1, 'force-mentale': 1 }, ...p });
  m.wounds = { ...m.wounds, current: 1 };
  return m;
};

describe('moteur pur', () => {
  it('la nuit : le Test de récupération et le cauchemar ratés jouent chacun leur issue', () => {
    const { catalogue } = banc.getState();
    const m = dormeur({ nightmares: true });
    banc.setState({ party: [m] });
    const journal = restRecovery(m, deFixe(99), issueSansFenetre(banc.getState), [{ jour: 0 }], undefined, catalogue);
    expect(sonnes(journal)).toHaveLength(2);
  });

  it('la nuit ratée à −6 DR laisse Inconscient : l’issue suit le réveil', () => {
    const { catalogue } = banc.getState();
    const m = dormeur(); banc.setState({ party: [m] });
    restRecovery(m, deFixe(99), issueSansFenetre(banc.getState), [{ jour: 0 }], undefined, catalogue);
    expect(hasCondition(m, 'inconscient', catalogue)).toBe(true);
  });

  it('deux nuits ratées : le Sonné de la première est passé avant la seconde. #6156', () => {
    const { catalogue } = banc.getState();
    const m = dormeur(); banc.setState({ party: [m] });
    const bilan = { jets: [] as RestRoll[], constats: [] };
    restRecovery(m, deFixe(99), issueSansFenetre(banc.getState), [{ jour: 0 }, { jour: 1 }], bilan, catalogue);
    expect(stacks(m, 'sonne', catalogue)).toBe(1);
    expect(bilan.jets.map((j) => j.target)).toEqual([bilan.jets[0].target, bilan.jets[0].target]);
  });

  it('la marche forcée ratée joue l’issue une fois, en plus de l’Exténué', () => {
    const { catalogue } = banc.getState();
    const m = malade(); banc.setState({ party: [m] });
    const r = forcedMarchTest(m, deFixe(90), issueSansFenetre(banc.getState), catalogue)!;
    expect(sonnes(r.issue)).toHaveLength(1);
    expect(r.applique).toHaveLength(1);
  });
});
