/** L'issue d'un Test résolu sans fenêtre se joue une fois, sur les Crampes abdominales : MSRC 56 l.9-15. #7606 */
import { beforeEach, describe, expect, it } from 'vitest';
import { deDeLaPartie, deFixe, deMax } from '../engine/dice.testkit';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { TestDesigne } from '../engine/skills';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { regimeDesBlessures } from '../engine/regimeDesBlessures';
import { poserLElan } from '../engine/elan';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { creatureAttacks } from '../engine/creatureAttacks';
import { resetCadence, setCadence } from '../engine/cadence';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { TESTE_DE_TEST, draineEtapes } from './cascade.testkit';
import { crochetsDeCorruption } from './corruptionFlow';
import { testDePerteDeSang } from './combat/turnHooks';
import { jouerLIssueDuTest } from './declenchement';
import { resolveInlineFlowTest } from './testSansFenetre';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { jouerLaSequence } from './rollSeam';
import { EMPTY_FLOW, testFlow, type Flow } from '../engine/flowCore';
import { issueDeTest } from '../engine/issueDeTest';
import { rollTest } from '../engine/tests';
import { garanti } from '../lib/garanti';
import { resolveManeuver } from './combatManeuvers';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { testScene } from '../scenes/scene.testkit';
import { sleepParty } from './restFlow';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const COLIQUE = { id: 'colique-de-test', phase: 'active' as const, symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 };
const malade = (p: SurchargeDeCombattant = {}): Combatant => combattantDeTest({ id: 'm', label: 'M', camp: 'groupe', diseases: [COLIQUE], ...p });
const sonnes = (a: readonly EntreeDuJournal[]) => a.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'sonne');

const jetsDe = (a: readonly EntreeDuJournal[], skill: string) => a.filter((e) => e.sorte === 'jet' && 'teste' in e.camp.sujet && (e.camp.sujet.teste as TestDesigne).skill?.id === skill);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() }); return resetCadence; });

describe('sans pilote', () => {
  beforeEach(() => setCadence('auto'));

  /** Les entrées du Test qu'un effet demande à `m` sans fenêtre, dé tombé sur `de` ; `echec`, sa branche ratée. */
  const testEnLigne = (m: Combatant, de: number, echec: Flow = EMPTY_FLOW): EntreeDuJournal[] => {
    banc.setState({ party: [m] });
    poserBattleRng(deDeLaPartie(deFixe(de)));
    const epreuve = testFlow({ skill: { id: 'resistance' }, difficulty: 'intermediaire', label: 'Épreuve' }, EMPTY_FLOW, echec);
    return resolveInlineFlowTest(m, m, epreuve, { label: 'Épreuve', auteurId: null, idNeuf: idsDeTest, now: 0, catalogue: banc.getState().catalogue }, banc.getState);
  };

  it('un Test raté de −2 DR ou moins rend l’issue, un Test réussi n’en rend pas', () => {
    expect(sonnes(testEnLigne(malade(), 90))).toHaveLength(1);
    expect(sonnes(testEnLigne(malade(), 5))).toEqual([]);
  });

  it('un ennemi sans symptôme n’a pas d’issue', () => {
    expect(sonnes(testEnLigne(malade({ camp: 'ennemis', diseases: [] }), 90))).toEqual([]);
  });

  it('la conséquence du Test se joue avant son issue', () => {
    const aTerre: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' }, value: 1 }] } };
    const etats = testEnLigne(malade(), 90, aTerre).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' ? [e.fait.id] : []));
    expect(etats).toEqual(['a-terre', 'sonne', 'inconscient']);
  });

  it('un porteur que la conséquence tue n’a plus d’issue', () => {
    const m = malade({ dead: true }); banc.setState({ party: [m] });
    const jet = { porteur: m.id, teste: TESTE_DE_TEST };
    expect(jouerLIssueDuTest(banc.getState, m, { issue: issueDeTest(rollTest(jet, 30, 'intermediaire', deFixe(90)), { requis: 0 }, banc.getState().catalogue), de: 90, jet })).toEqual([]);
  });

  it('la perte de sang ratée dit l’issue une fois, avec son jet', () => {
    const m = malade({ conditions: [{ id: 'hemorragique', value: 1 }], characteristics: { endurance: 1 } });
    poserLesBlessures(m, { ...m.wounds, current: 0 });
    banc.setState({ party: [m], journal: [] });
    seedBattleRng(1);
    const etape = garanti(testDePerteDeSang(banc.getState, m, regimeDesBlessures(banc.getState().catalogue).regime as 'aa' | 'crb'), m.id, 'Test de perte de sang');
    expect(jouerLaSequence(banc.getState, banc.setState, { title: etape.label!, purpose: 'upkeep', steps: [etape] }), 'aucun siège ne l’attend').toBe(false);
    const { journal } = banc.getState();
    expect(jetsDe(journal, 'resistance')[0]).toMatchObject({ reussi: false });
    expect(sonnes(journal)).toHaveLength(1);
  });

  it('l’exposition à la Corruption ratée dit l’issue une fois, avec son jet', () => {
    const m = malade({ aiControlled: true, characteristics: { endurance: 1, 'force-mentale': 1 } });
    banc.setState({ party: [m], journal: [] });
    seedBattleRng(1);
    crochetsDeCorruption(banc.getState, banc.setState).onCorruptionExposure(m, { niveau: 'mineure', auteurId: null }, 'physique', undefined, []);
    const { journal } = banc.getState();
    expect(jetsDe(journal, 'resistance')[0]).toMatchObject({ reussi: false });
    expect(sonnes(journal)).toHaveLength(1);
  });
});

describe('manœuvre', () => {
  it('la défense silencieuse perdue de la cible joue l’issue une fois', () => {
    banc.setState({ party: [combattantDeTest({ id: 'h', label: 'H', camp: 'groupe' })] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    const [e, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
    for (const a of autres) a.dead = true;
    h.traits = [{ id: 'souffle', value: 14, arg: 'feu' }]; poserLElan(h, 2);
    h.pos = { x: 5, y: 5 }; e.pos = { x: 5, y: 8 };
    poserLesBlessures(e, blessuresDeBase(80, 80, e)); e.characteristics.agilite = 1; e.skills = []; e.diseases = [COLIQUE];
    const souffle = creatureAttacks(h.traits, banc.getState().catalogue).find((a) => a.def.ciblage === 'zone')!;
    resolveManeuver(banc.getState, banc.setState, PASSE, h, souffle.def, 1, { roll: 11, target: 85, sl: drFixe(7), success: verdictFixe(true) } as never, 0, e);
    expect(stacks(banc.getState().battle!.combatants.find((c) => c.id === e.id)!, 'sonne')).toBe(1);
  });
});

/** Un dormeur blessé aux Crampes, dont la récupération se rate à −6 DR ou moins. */
const dormeur = (p: SurchargeDeCombattant = {}): Combatant => {
  const m = malade({ characteristics: { endurance: 1, 'force-mentale': 1 }, ...p });
  poserLesBlessures(m, { ...m.wounds, current: 1 });
  return m;
};

describe('la nuit sans joueur', () => {
  /** Les nuits de `m`, nourri, dont chaque dé tombe sur sa plus haute face. */
  const nuitsRatees = (m: Combatant, nuits: number): EntreeDuJournal[] => {
    setCadence('auto');
    banc.setState({ party: [m], journal: [], gameTime: 12 * 60, lastUpkeepDay: 0 });
    poserBattleRng(deDeLaPartie(deMax));
    sleepParty(banc.getState, banc.setState, nuits, { fedDaily: 'offert' });
    draineEtapes(banc.getState);
    return banc.getState().journal;
  };

  it('le Test de récupération et le cauchemar ratés jouent chacun leur issue', () => {
    expect(sonnes(nuitsRatees(dormeur({ nightmares: true }), 1))).toHaveLength(2);
  });

  it('la récupération ratée à −6 DR laisse Inconscient : l’issue suit le réveil', () => {
    nuitsRatees(dormeur(), 1);
    expect(hasCondition(banc.getState().party[0]!, 'inconscient', banc.getState().catalogue)).toBe(true);
  });

  it('deux nuits ratées : le Sonné de la première est passé avant la seconde. #6156', () => {
    nuitsRatees(dormeur(), 2);
    expect(stacks(banc.getState().party[0]!, 'sonne', banc.getState().catalogue)).toBe(1);
  });
});
