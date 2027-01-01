/**
 * La répartition d'un Sort, jouée par le lancer : le lanceur désigne, une fois par tranche de DR, une cible de son choix parmi
 * celles que le Sort touche ou, sans zone, à sa portée. VDM 39 l.186 ; VDM 57 l.103 ; Lustria 78 l.77, l.105 ; #7548 #6198
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { flowSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { effectiveSpellOf } from './combat/surincantation';
import { spellFlowSection } from './codex/describe';
import { netDuTest } from './contre-sort.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { type BattleState } from './etatDeBataille';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { harmOfOps } from './monde/aiSpellValue';
import { spellActionValue } from './monde/valeurDUneManoeuvre';
import { PASSE } from './laissezPasser.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDuProcessus();
const CIBLES = ['c1', 'c2', 'c3'];

/** Un lanceur et trois combattants à sa portée ; `lancer` joue l'incantation réussie de `id` sur `surQui`. */
function auCombat({ lanceurEn = 'groupe', ciblesEn = 'ennemis', groupes = [], siege = 0 }: { lanceurEn?: 'groupe' | 'ennemis'; ciblesEn?: 'groupe' | 'ennemis'; groupes?: string[]; siege?: number | null } = {}) {
  const lanceur = combattantDeTest({ id: 'l', label: 'L', camp: lanceurEn, pos: { x: 4, y: 4, z: 0 }, characteristics: { 'force-mentale': 80, intelligence: 40, sociabilite: 40 }, wounds: blessuresDeBase(60) });
  const cibles = CIBLES.map((id, i) => combattantDeTest({ id, label: id.toUpperCase(), camp: ciblesEn, groups: groupes, pos: { x: 3 + i, y: 5, z: 0 }, wounds: blessuresDeBase(60) } as Partial<Combatant>));
  const tous = [lanceur, ...cibles];
  for (const c of tous) { poserLInventaire(c, [{ ...itemFromTrappingById('epee', idsDeTest, undefined, undefined, CAT)!, equipped: true }]); recomputeLoadout(c, CAT); }
  const order = tous.map((c) => c.id);
  const battle: BattleState = {
    combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('repartition'), metresPerTile: 2 }, battle, party: tous.filter((c) => c.camp === 'groupe'), net: { ...banc.getState().net, gmSeat: siege ?? undefined } });
  const qui = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  const etape = () => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]; };
  const designations = () => { while (etape() && etape()!.kind !== 'cibleRepartie') avanceEtapeCascade(banc.getState); return etape(); };
  const designer = (cle: string) => { expect(designations()?.options?.map((o) => o.key)).toContain(cle); avanceEtapeCascade(banc.getState, undefined, () => cle); };
  const lancer = (id: string, surQui: string[], sl: number, drDOption: number) => {
    const spell = effectiveSpellOf({ spellId: id }, qui('l'), CAT)!;
    const res = { cast: true, sl, roll: 12, target: 90, niRequired: 0, isCrit: false, isFumble: false } as unknown as CastResult;
    applyCast(banc.getState, banc.setState, PASSE, qui('l'), surQui.map(qui), spell, spell.missile ? evaluateMissile(qui('l'), qui(surQui[0]), spell, res, undefined, 0, CAT) : res, !!spell.missile, undefined, { drDOption });
  };
  return { banc, qui, etape, designations, designer, lancer };
}
const etats = (qui: (id: string) => Combatant, etat: string) => CIBLES.map((id) => stacks(qui(id), etat));
const indice = (c: Combatant) => (c.traits ?? []).filter((t) => t.id === 'protection').map((t) => t.value);
const PEAUX_VERTES: Parameters<typeof auCombat>[0] = { ciblesEn: 'groupe', groupes: ['orcs'] };

describe('Geyser : un État Sonné par tranche de +2 DR, sur les cibles de son choix (VDM 39 l.186)', () => {
  it.each([
    [['c1', 'c1'], [2, 0, 0]],
    [['c1', 'c3'], [1, 0, 1]],
  ])('à +4 DR, %j désignées : %j Sonné', (choix, attendu) => {
    const { qui, designer, designations, lancer } = auCombat();
    lancer('geyser', CIBLES, 12, 4);
    choix.forEach(designer);
    expect(designations()).toBeUndefined();
    expect(etats(qui, 'sonne')).toEqual(attendu);
    expect(etats(qui, 'a-terre')).toEqual([1, 1, 1]);
  });

  it('sans DR alloué, personne n’est désigné ni Sonné', () => {
    const { qui, designations, lancer } = auCombat();
    lancer('geyser', CIBLES, 12, 0);
    expect(designations()).toBeUndefined();
    expect(etats(qui, 'sonne')).toEqual([0, 0, 0]);
  });

  it('seules les cibles touchées se désignent, et passer abandonne le reste', () => {
    const { qui, designer, designations, lancer } = auCombat();
    lancer('geyser', ['c1', 'c2'], 12, 4);
    expect(designations()?.options?.map((o) => o.key)).toEqual(['c1', 'c2', 'passer']);
    designer('passer');
    expect(designations()).toBeUndefined();
    expect(etats(qui, 'sonne')).toEqual([0, 0, 0]);
  });
});

describe('Destin de Bjuna : une cible de plus par tranche de +2 DR, chacune une seule fois (VDM 57 l.103)', () => {
  it('à +4 DR, deux cibles distinctes font le Test de Force Mentale, et elles seules', () => {
    const { banc, designer, designations, lancer, etape } = auCombat({ ciblesEn: 'groupe' });
    lancer('destin-de-bjuna', CIBLES, 12, 4);
    designer('c1');
    const testes: (string | undefined)[] = [];
    while (etape()) {
      if (etape()!.kind === 'cibleRepartie') {
        expect(etape()!.options!.map((o) => o.key)).toEqual(['c2', 'c3', 'passer']);
        designer('c3');
      } else {
        testes.push(etape()!.actorId);
        avanceEtapeCascade(banc.getState, () => 1);
      }
    }
    expect(designations()).toBeUndefined();
    expect(testes).toEqual(['c1', 'c3']);
  });
});

describe('Mork, sauve-nous ! : une désignation par DR du Test (Lustria 78 l.105)', () => {
  it('Protection 10, puis 9, puis jamais sous 7', () => {
    const { qui, designer, designations, lancer } = auCombat(PEAUX_VERTES);
    lancer('mork-sauve-nous', ['c1'], 6, 0);
    expect(designations()?.options?.map((o) => o.key), 'le lanceur n’est pas son propre allié').toEqual([...CIBLES, 'passer']);
    designer('c1');
    expect(indice(qui('c1'))).toEqual([10]);
    designer('c1');
    expect(indice(qui('c1'))).toEqual([9]);
    designer('c2');
    expect(indice(qui('c2'))).toEqual([10]);
    for (let i = 0; i < 3; i++) designer('c1');
    expect(indice(qui('c1'))).toEqual([7]);
    expect(designations()).toBeUndefined();
  });

  it('un allié qui n’est pas Peau-Verte ne se désigne pas', () => {
    const { designations, lancer } = auCombat({ ...PEAUX_VERTES, groupes: [] });
    lancer('mork-sauve-nous', ['c1'], 6, 0);
    expect(designations()).toBeUndefined();
  });
});

describe('Cognez-les, les gars ! : un Avantage par DR, réparti (Lustria 78 l.77)', () => {
  it('à 3 DR : deux sur l’un, un sur l’autre', () => {
    const { qui, designer, lancer } = auCombat(PEAUX_VERTES);
    lancer('cognez-les-les-gars', ['c1'], 3, 0);
    ['c2', 'c1', 'c2'].forEach(designer);
    expect(CIBLES.map((id) => qui(id).advantage ?? 0)).toEqual([1, 2, 0]);
  });
});

describe('Qui désigne', () => {
  it('la fenêtre s’ouvre au siège du lanceur', () => {
    const { designations, lancer } = auCombat(PEAUX_VERTES);
    lancer('cognez-les-les-gars', ['c1'], 3, 0);
    expect(designations()).toMatchObject({ actorId: 'l', kind: 'cibleRepartie' });
  });

  it('le siège distant qui tient le lanceur la voit et désigne', () => {
    const { banc, qui, designations, lancer } = auCombat(PEAUX_VERTES);
    banc.setState({ net: netDuTest('hote', 0, 'l') });
    lancer('cognez-les-les-gars', ['c1'], 1, 0);
    const chezLInvite = appliquerLInstantane(JSON.parse(JSON.stringify(instantaneDeLaCoop(banc.getState()))), { ...etatInitialDuJeu(), net: netDuTest('invite', 1, 'l') }).etat;
    const { participants, cursor } = chezLInvite.pendingCascade!;
    expect(participants[cursor]).toMatchObject({ kind: 'cibleRepartie', actorId: 'l' });
    const joue = (action: string, ...args: unknown[]) => appliquerLIntentionDUnSiege(banc.getState, 1, action, args);
    expect(joue('jetRegler', 'cascade', 'choix', 'c2', participants[cursor].id)).toBe('appliquee');
    expect(joue('jetValider', 'cascade')).toBe('appliquee');
    expect(designations()).toBeUndefined();
    expect(qui('c2').advantage).toBe(1);
  });

  it('un ennemi lance : il désigne sans fenêtre, ses adversaires tour à tour, jamais son camp', () => {
    const { qui, designations, lancer } = auCombat({ lanceurEn: 'ennemis', ciblesEn: 'groupe', siege: null });
    lancer('geyser', ['c1', 'c2', 'l'], 12, 4);
    expect(designations()).toBeUndefined();
    expect(etats(qui, 'sonne')).toEqual([1, 1, 0]);
    expect(stacks(qui('l'), 'sonne')).toBe(0);
  });

  it('un ennemi dont toutes les cibles sont de son camp ne désigne personne', () => {
    const { qui, designations, lancer } = auCombat({ lanceurEn: 'ennemis', ciblesEn: 'ennemis', siege: null });
    lancer('geyser', CIBLES, 12, 4);
    expect(designations()).toBeUndefined();
    expect(etats(qui, 'sonne')).toEqual([0, 0, 0]);
  });

  it('l’IA compte le Sonné de Geyser par désignation, pas par cible', () => {
    const { qui } = auCombat({ lanceurEn: 'ennemis', ciblesEn: 'groupe' });
    const geyser = entreeDe('spells', 'geyser', CAT)!;
    const valeur = (covered: string[], drDOption: number) => spellActionValue(qui('l'), geyser, { kind: 'area', covered: covered.map(qui) }, { landProb: 1, refEnemy: null, horizon: 3, catalogue: CAT, drDOption });
    const sonne = harmOfOps(qui('l'), qui('c1'), [{ op: 'condition', id: { id: 'sonne' } }], CAT, undefined);
    expect(sonne).toBeGreaterThan(0);
    expect(valeur(CIBLES, 2) - valeur(CIBLES, 0)).toBeCloseTo(sonne);
    expect(valeur(CIBLES, 4) - valeur(CIBLES, 0)).toBeCloseTo(2 * sonne);
  });
});

describe('La grammaire et le Codex', () => {
  const REPARTITION = { kind: 'repartition', parDR: { every: 2, formule: 1, de: 'option' }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } };
  const VIDE = { kind: 'sequence', etapes: [] };
  const admis = (flow: unknown) => parserSousCatalogue(effetsDeSortSchema, flow, CAT).success;

  it('une répartition ne s’écrit que dans les effets d’un Sort, hors d’un Test, d’un choix par cible et d’une autre répartition', () => {
    expect(admis(REPARTITION)).toBe(true);
    expect(admis({ kind: 'sequence', etapes: [REPARTITION] })).toBe(true);
    expect(admis({ kind: 'choix', invite: 'Lequel ?', options: [{ id: 'a', label: 'A', flow: REPARTITION }, { id: 'b', label: 'B' }] })).toBe(true);
    expect(admis({ kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire' }, reussite: VIDE, echec: REPARTITION })).toBe(false);
    expect(admis({ kind: 'sequence', etapes: [{ kind: 'choix', invite: 'Lequel ?', options: [{ id: 'a', label: 'A', flow: REPARTITION }, { id: 'b', label: 'B' }] }] })).toBe(false);
    expect(admis({ ...REPARTITION, effects: REPARTITION })).toBe(false);
    const auRound = (flow: unknown) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'effetsDeclenches', effects: [{ trigger: 'onRoundStart', on: 'soi', flow }] }] } });
    expect(admis(auRound(REPARTITION.effects))).toBe(true);
    expect(admis(auRound(REPARTITION))).toBe(false);
    expect(parserSousCatalogue(flowSchema, REPARTITION, CAT).success).toBe(false);
  });

  it.each([
    ['geyser', /désigne des cibles \(\+1 par 2 DR de Surincantation\), la même autant de fois/],
    ['destin-de-bjuna', /désigne des cibles \(\+1 par 2 DR de Surincantation\), chacune une seule fois/],
    ['mork-sauve-nous', /désigne des cibles \(\+1 par DR du Test d’Incantation\) \(si .*au moins 7/],
  ])('%s se lit au Codex', (id, attendu) => {
    expect(JSON.stringify(spellFlowSection(entreeDe('spells', id, CAT)!.effects as never, []))).toMatch(attendu);
  });
});
