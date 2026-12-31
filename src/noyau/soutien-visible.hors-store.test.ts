import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, type Banc } from './banc.testkit';
import { runFlow } from './effets/effets';
import { cleDeFixture } from './noyau.testkit';
import { openPartyTest } from './rollSeam';
import { routeTriggeredTest } from './combat/triggeredTest';
import { refLabel } from '../data';
import { refDeRegle } from '../engine/reglesChiffrees';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { fixtureText } from '../i18n/fixtureText';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #1064 — le Soutien (LDB 12 l.187-200) est une DONNÉE du pending, pas un bonus fondu et muet : la
 * couture (`openSkillTest`, porte du seam `openPartyTest`) POSE `support {count,bonus}` à côté de la
 * valeur soutenue, et l'allègement de Difficulté (`FlowTest.easierIf`) POSE la raison qui l'a permis.
 * Sans ces champs, la modale n'a rien à afficher : c'est ici que le trou d'affichage se ferme.
 */
const skilled = (id: string, pos: { x: number; y: number } | undefined, skillId = 'perception', advances = 1, chars: Partial<Record<string, number>> = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, camp: 'groupe', pos,
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, ...chars },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
  skills: [{ id: skillId, characteristic: 'agilite', advances }], talents: [], weapons: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
}) as unknown as Combatant);

const battleOf = (combatants: Combatant[], turn = 0) => ({ combatants, order: combatants.map((c) => c.id), turn, round: 1, log: [], acted: false, action: null, movementUsed: 0, over: null } as never);

describe('#1064 — le pending PORTE le détail du Soutien (couture)', () => {
  it('Test de scène/dialogue soutenu : `support` = {count, bonus} à côté de la valeur soutenue', () => {
    const leader = skilled('h1', undefined, 'perception', 5); // Ag 30 + 5 → 35
    const help1 = skilled('h2', undefined);
    const help2 = skilled('h3', undefined);
    banc.setState({ party: [leader, help1, help2] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'perception' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = testOuvert(banc.getState())!;
    expect(pt.skillValue).toBe(55); // 35 + 2×10 (Soutien FONDU, inchangé)
    // …et DÉTAILLÉ pour l'affichage, NOMS COMPRIS (`ids` : la provenance de la chip « +20 Soutien »).
    expect(pt.support).toEqual({ count: 2, bonus: 20, ids: ['h2', 'h3'] });
    // Le détail suit les participants retenus (réglage `test.participants`), sa ligne nommant ses seuls aidants.
    banc.getState().jetRegler('cascade', 'participants', ['h1', 'h3'], idDuTest(banc.getState()));
    const retenus = testOuvert(banc.getState())!;
    expect([retenus.skillValue, retenus.support]).toEqual([45, { count: 1, bonus: 10, ids: ['h3'] }]);
    expect(retenus.mods?.find((m) => m.ref?.id === 'soutien')?.by).toEqual([{ id: 'h3' }]);
  });

  it('Test NON soutenu : aucun détail inventé (pas de ligne « Soutien +0 »)', () => {
    const leader = skilled('h1', undefined, 'perception', 5);
    banc.setState({ party: [leader] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'perception' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(testOuvert(banc.getState())!.support).toBeUndefined();
  });

  it('Difficulté ALLÉGÉE (`easierIf`) : la Difficulté adoucie est celle de l’étape', () => {
    const leader = skilled('h1', undefined, 'perception', 5);
    const crocheteur = skilled('h2', undefined, 'crochetage', 3);
    banc.setState({ party: [leader, crocheteur] });
    runFlow(banc.getState, banc.setState, testFlow(
      { skill: { id: 'perception' }, drRequis: 0, difficulty: 'intermediaire', easierIf: { hasSkill: { id: 'crochetage' }, steps: 1 } },
      EMPTY_FLOW, EMPTY_FLOW,
    ));
    const pt = testOuvert(banc.getState())!;
    expect(pt.difficulty).toBe('accessible'); // allégée d'un cran
  });

  it('Difficulté NON allégée (personne ne porte la compétence)', () => {
    const leader = skilled('h1', undefined, 'perception', 5);
    banc.setState({ party: [leader] });
    runFlow(banc.getState, banc.setState, testFlow(
      { skill: { id: 'perception' }, drRequis: 0, difficulty: 'intermediaire', easierIf: { hasSkill: { id: 'crochetage' }, steps: 1 } },
      EMPTY_FLOW, EMPTY_FLOW,
    ));
    expect(testOuvert(banc.getState())!.difficulty).toBe('intermediaire');
  });

  it('ÉCRÊTAGE de cible : `clamped` est MESURÉ, jamais déduit d’une cible qui vaut 99', () => {
    // Cible calculée 135 (Ag 30 + 105 Augmentations) → bornée à 99 : l'écrêtage réel est −36.
    const colosse = skilled('h1', undefined, 'perception', 105);
    banc.setState({ party: [colosse] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'perception' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = testOuvert(banc.getState())!;
    expect(pt.target).toBe(99);
    expect(pt.clamped).toBe(-36); // 99 − 135

    // Cible qui VAUT 99 sans aucun bornage : rien à nommer.
    const juste = skilled('h2', undefined, 'perception', 69);
    banc.setState({ party: [juste], pendingCascade: null });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'perception' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(testOuvert(banc.getState())!.target).toBe(99);
    expect(testOuvert(banc.getState())!.clamped).toBeUndefined();
  });

  it('PORTE du seam (`openPartyTest`) : base NUE + Soutien en ligne de mod NOMMÉE, cible soutenue', () => {
    const leader = skilled('h1', undefined, 'perception', 5);
    const help = skilled('h2', undefined);
    banc.setState({ party: [leader, help] });
    openPartyTest(banc.getState, banc.setState, { skill: { id: 'perception' }, actionLabel: fixtureText('Fouiller la pièce'), difficulty: 'intermediaire', stake: { key: { dataset: 'combat', kind: 'mutation' } } }, cleDeFixture('testSoutienSeam'));
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.base).toBe(35); // Niveau de Compétence NU du meneur (Ag 30 + 5), LDB 09 l.17
    expect(step.target).toBe(45); // …le Soutien reste un MODIFICATEUR compris dans la cible (l.189-190)
    expect(step.mods).toEqual([{ label: refLabel('regles', refDeRegle('soutien')), value: 10, famille: 'jet', ref: refDeRegle('soutien'), by: [{ id: 'h2' }] }]);
  });
});

describe('#1064 — Cumuler l’Avantage passe par la COUTURE (LDB 09 l.303-306)', () => {
  it('`gagnerLAvantage` ouvre le Test par `openSkillTest` : acteur IMPOSÉ, octroi porté, Test PERSONNEL', () => {
    const observer = skilled('h1', { x: 5, y: 5 }, 'intuition', 5, { intelligence: 40 });
    const help = skilled('h2', { x: 6, y: 5 }, 'intuition', 2, { intelligence: 40 }); // adjacent + Augmentation
    banc.setState({ battle: battleOf([observer, help]), party: [observer, help] });
    banc.getState().gagnerLAvantage('intuition');
    const pt = testOuvert(banc.getState())!;
    expect(pt.actorId).toBe('h1'); // l'observateur reste l'acteur imposé
    expect(candidatsDuTest(banc.getState())).toEqual([]); // …aucun autre candidat n'est offert
    expect(pt.combatAdvantage?.combatantId).toBe('h1'); // l'octroi d'Avantage voyage par le pending
    expect(pt.annulable).toEqual({}); // Action pas encore dépensée
    // Test PERSONNEL (LDB 09 l.306) : aucun Soutien, même avec un camarade adjacent et capable.
    expect(pt.support).toBeUndefined();
    expect(pt.skillValue).toBe(35); // Ag 30 + 5 Augmentations, rien d'autre
  });
});

describe('LDB 12 l.197 — un Test SUBI ne se soutient pas (défaut de la VOIE, tri-état authoré)', () => {
  /** Effet DÉCLENCHÉ hors combat (Venin/Crampes/zone franchie) : `routeTriggeredTest` ouvre la modale
   *  du sujet — les camarades ne peuvent pas résister à sa place. */
  const subi = (test: Parameters<typeof routeTriggeredTest>[4] extends never ? never : { skill?: { id: string }; characteristic?: string; noSupport?: boolean }) =>
    ({ kind: 'test' as const, test: test as never, reussite: EMPTY_FLOW, echec: EMPTY_FLOW });

  it('Test de Résistance déclenché : AUCUN Soutien, même avec 2 camarades capables et adjacents', () => {
    const victime = skilled('h1', undefined, 'resistance', 5);
    const a = skilled('h2', undefined, 'resistance', 2);
    const b = skilled('h3', undefined, 'resistance', 2);
    banc.setState({ party: [victime, a, b] });
    routeTriggeredTest(banc.getState, banc.setState, victime, victime, subi({ skill: { id: 'resistance' } }));
    const pt = testOuvert(banc.getState())!;
    expect(pt.support).toBeUndefined();
    expect(pt.skillValue).toBe(35); // base seule (Ag 30 + 5), pas 55
  });

  it('OPT-IN par la DONNÉE (`noSupport:false`) : un Test déclenché soutenable l’est vraiment', () => {
    const soigne = skilled('h1', undefined, 'guerison', 5);
    const aide = skilled('h2', undefined, 'guerison', 2);
    banc.setState({ party: [soigne, aide] });
    routeTriggeredTest(banc.getState, banc.setState, soigne, soigne, subi({ skill: { id: 'guerison' }, noSupport: false }));
    expect(testOuvert(banc.getState())!.support).toEqual({ count: 1, bonus: 10, ids: ['h2'] });
  });
});
