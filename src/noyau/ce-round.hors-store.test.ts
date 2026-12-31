/**
 * « Ce Round » : la perte `loseTurn { ceRound }` ne déborde jamais sur le Round suivant, et `atExpiry { durationRounds }`
 * finit à son propre terme, quel que soit ce qui la pose. EERC 022 l.54, l.59
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { sceneMetresPerTile } from '../geometry/grid';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { combatReduit, heroDuDuel, reluDans } from './combatDeTest.testkit';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { sousLeBanc } from './persistance/save.testkit';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './index';
import { advanceTurn } from './combat/passageDuTour';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { marquesDuCombattant } from './marquesDesEtats';
import { humanizeOp } from './codex/humanize';
import { mountMovement, movementRemaining } from './mount';
import { seedBattleRng } from './battleRng';
import { stacks } from '../engine/pionsDEtat';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { testScene } from '../scenes/scene.testkit';
import type { Flow } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); seedBattleRng(7); });

const g = () => banc.getState();
const SOURCE = { kind: 'regle', id: 'maladresse-tableau-des-oups' } as const;
const CE_ROUND: GameOp = { op: 'loseTurn', ceRound: true };
const EXTENUE: Flow = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: COND.extenue } }] } };
const INVOQUER: Flow = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'summon', creature: { id: 'horreur-rose' }, count: 1, camp: 'lanceur' }] } };

const relu = (c: Combatant) => reluDans(banc.getState, c);
const jouer = (c: Combatant, ops: GameOp[], ctx: Partial<OpsCtx> = {}) =>
  applyOps(relu(c), ops, { auteurId: null, source: SOURCE, idNeuf: idsDeTest, ...ctx });
/** La fin d'un geste : la couture que joue chaque verbe (`partie.ts`, `appeler`) et chaque résolution (`checkBattleOver`). */
const finirLeGeste = () => constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
const plein = (c: Combatant) => mountMovement(g().battle!, relu(c), sceneMetresPerTile(g().scene));
const budget = () => { const b = g().battle!; return { actif: b.order[b.turn], round: b.round, acted: b.acted, movementUsed: b.movementUsed }; };
const passer = () => { advanceTurn(banc.getState, banc.setState); banc.abandonner(); };
const invoquees = () => g().battle!.combatants.filter((c) => c.summon);

/** Le Round 3, dans l'ordre A, H, B : A a déjà joué, H tient le tour, B n'a pas joué. */
function auRound3(): { A: Combatant; H: Combatant; B: Combatant } {
  const { H: [H], E: [A, B] } = combatReduit(banc, testScene(), [heroDuDuel()], 2);
  const order = [A.id, H.id, B.id];
  banc.setState({ battle: { ...g().battle!, order, baseOrder: order, turn: 1, round: 3 } });
  return { A, H, B };
}

/** Ferme le Round en cours depuis le dernier de l'ordre et ouvre le premier tour du suivant. */
function roundSuivant(): void {
  passer();
  lancerLeRoundDu(banc);
  banc.abandonner();
}

describe('ce Round et sa fin', () => {
  it('le cas canonique : qui n’a pas joué perd son tour du Round 3, qui a joué joue au Round 4, chacun invoque une fois à la fin du Round 3', () => {
    const { A, B } = auRound3();
    for (const c of [A, B]) jouer(c, [CE_ROUND, { op: 'atExpiry', durationRounds: 1, flow: INVOQUER }]);
    finirLeGeste();
    passer();
    expect(budget()).toEqual({ actif: B.id, round: 3, acted: true, movementUsed: plein(B) });
    expect(invoquees()).toHaveLength(0);
    roundSuivant();
    expect(budget()).toEqual({ actif: A.id, round: 4, acted: false, movementUsed: 0 });
    expect(invoquees()).toHaveLength(2);
    expect([relu(A), relu(B)].flatMap((c) => [c.loseNextAction, c.loseNextMovement])).toEqual([undefined, undefined, undefined, undefined]);
    while (g().battle!.order[g().battle!.turn + 1]) passer();
    roundSuivant();
    expect(g().battle!.round).toBe(5);
    expect(invoquees(), 'une seule fois').toHaveLength(2);
  });

  for (const what of ['action', 'movement'] as const) {
    it(`l’actif perd ce qui lui reste de son tour : ${what} seul`, () => {
      const { H } = auRound3();
      jouer(H, [{ ...CE_ROUND, what } as GameOp]);
      finirLeGeste();
      const attendu = { actif: H.id, round: 3, acted: what === 'action', movementUsed: what === 'movement' ? plein(H) : 0 };
      expect(budget()).toEqual(attendu);
      finirLeGeste();
      expect(budget(), 'un second geste ne retire rien de plus').toEqual(attendu);
      passer();
      roundSuivant();
      passer();
      expect(budget(), 'son tour du Round 4 est entier').toEqual({ actif: H.id, round: 4, acted: false, movementUsed: 0 });
    });

    it(`à venir, ${what} seul : l’autre ressource reste`, () => {
      const { B } = auRound3();
      jouer(B, [{ ...CE_ROUND, what } as GameOp]);
      passer();
      expect(budget()).toEqual({ actif: B.id, round: 3, acted: what === 'action', movementUsed: what === 'movement' ? plein(B) : 0 });
    });
  }

  it('l’actif en Course n’a plus une case à parcourir ; son Action déjà prise ailleurs ne redevient pas tenue', () => {
    const { H } = auRound3();
    banc.setState({ battle: { ...g().battle!, acted: true, movementUsed: 2, runBudget: plein(H) + 5 } });
    jouer(H, [CE_ROUND]);
    finirLeGeste();
    expect(movementRemaining(g().battle!, relu(H), sceneMetresPerTile(g().scene))).toBe(0);
    expect(g().battle!.reserveTenue).toBeUndefined();
  });

  for (const [ordre, ops] of [['avant', [{ op: 'loseTurn' }, CE_ROUND]], ['après', [CE_ROUND, { op: 'loseTurn' }]]] as [string, GameOp[]][]) {
    it(`la dette du prochain tour, posée ${ordre} celle de ce Round, survit à la fin du Round : qui a joué et l’actif la paient au Round 4`, () => {
      const { A, H } = auRound3();
      for (const c of [A, H]) jouer(c, ops);
      finirLeGeste();
      expect(budget(), 'l’actif perd aussi ce qui lui reste').toMatchObject({ actif: H.id, acted: true, movementUsed: plein(H) });
      passer();
      roundSuivant();
      expect(budget()).toEqual({ actif: A.id, round: 4, acted: true, movementUsed: plein(A) });
      passer();
      expect(budget()).toEqual({ actif: H.id, round: 4, acted: true, movementUsed: plein(H) });
      expect([relu(A).loseNextAction, relu(H).loseNextMovement]).toEqual([undefined, undefined]);
    });
  }

  it('posée à l’ouverture du Round 4 (`onRoundStart`), la perte vaut pour le Round 4', () => {
    const { A } = auRound3();
    relu(A).activeEffects = [{ label: 'Ouverture', bonus: 0, duration: { scale: 'permanent' }, source: SOURCE,
      effects: [{ trigger: 'onRoundStart', on: 'soi', source: SOURCE, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [CE_ROUND] } } }] }];
    passer();
    roundSuivant();
    expect(budget()).toEqual({ actif: A.id, round: 4, acted: true, movementUsed: plein(A) });
  });

  it('posée par une fin d’effet du Round 3, la perte ne déborde pas sur le Round 4', () => {
    const { A } = auRound3();
    jouer(A, [{ op: 'atExpiry', durationRounds: 1, flow: { kind: 'effet', effet: { type: 'ops', ops: [CE_ROUND] } } }]);
    passer();
    roundSuivant();
    expect(budget()).toEqual({ actif: A.id, round: 4, acted: false, movementUsed: 0 });
  });

  it('annuler le déplacement ne rend pas le Mouvement perdu ce Round', () => {
    const { H } = auRound3();
    const depart = { ...relu(H).pos! };
    g().cliquerLaCase({ x: depart.x - 1, y: depart.y }, undefined, { confirm: true });
    expect(relu(H).pos, 'chemin : le pas est fait').not.toEqual(depart);
    jouer(H, [{ op: 'loseTurn', what: 'movement', ceRound: true }]);
    g().annulerLeDeplacement();
    finirLeGeste();
    expect(relu(H).pos).toEqual(depart);
    expect(budget()).toEqual({ actif: H.id, round: 3, acted: false, movementUsed: plein(H) });
  });

  it('la marque de la perte : absente chez qui a déjà joué, présente chez qui doit jouer', () => {
    const { A, B } = auRound3();
    for (const c of [A, B]) jouer(c, [CE_ROUND]);
    const pertes = (c: Combatant) => marquesDuCombattant(relu(c), g().battle, () => undefined, g().catalogue).filter((m) => m.perte).map((m) => [m.id, m.perte]);
    expect(pertes(A)).toEqual([]);
    expect(pertes(B)).toEqual([[SOURCE, 'tour']]);
  });
});

describe('`atExpiry` : sa durée propre, sinon celle du contexte', () => {
  it('la durée propre l’emporte sur celle du sort ; sans elle, celle du sort, et sans sort aucune échéance', () => {
    const { A, H, B } = auRound3();
    jouer(A, [{ op: 'atExpiry', durationRounds: 1, flow: EXTENUE }], { defaultDurationRounds: 5 });
    jouer(H, [{ op: 'atExpiry', flow: EXTENUE }], { defaultDurationRounds: 5 });
    jouer(B, [{ op: 'atExpiry', flow: EXTENUE }]);
    expect([A, H, B].map((c) => relu(c).activeEffects!.find((e) => e.flowAtExpiry)!.duration)).toEqual([{ scale: 'rounds', left: 1 }, { scale: 'rounds', left: 5 }, { scale: 'permanent' }]);
  });

  for (const [etat, sortir] of [
    ['mort', (c: Combatant) => { c.dead = true; }],
    ['Inconscient', (c: Combatant) => { poserLesBlessures(c, { ...c.wounds, current: 0 }); jouer(c, [{ op: 'condition', id: { id: COND.inconscient } }]); }],
    ['sorti de la rencontre', (c: Combatant) => { c.outOfRencontre = true; }],
  ] as [string, (c: Combatant) => void][]) {
    it(`le porteur ${etat} avant la fin du Round : la fin de son effet se joue, à durée propre comme à durée de sort`, () => {
      const { A } = auRound3();
      jouer(A, [{ op: 'atExpiry', durationRounds: 1, flow: EXTENUE }]);
      jouer(A, [{ op: 'atExpiry', flow: EXTENUE }], { defaultDurationRounds: 1 });
      sortir(relu(A));
      const avant = stacks(relu(A), COND.extenue);
      passer();
      passer();
      expect(relu(A).activeEffects?.some((e) => e.flowAtExpiry) ?? false).toBe(false);
      expect(stacks(relu(A), COND.extenue)).toBe(avant + 2);
    });
  }
});

it('le Codex dit l’échéance propre de chaque op', () => {
  expect(humanizeOp(CE_ROUND)).toBe('perd son Action et son Mouvement pour ce Round');
  expect(humanizeOp({ op: 'loseTurn' })).toBe('perd son Action et son Mouvement');
  const fin = (durationRounds?: number) => humanizeOp({ op: 'atExpiry', flow: EXTENUE, ...(durationRounds ? { durationRounds } : {}) }).split(' : ')[0];
  expect([fin(), fin(1), fin(3)]).toEqual(['à l’expiration de la durée', 'à la fin du Round', 'au bout de 3 Rounds']);
});

describe('hors du tour de combat', () => {
  it('une sauvegarde rouverte au milieu du Round garde la dette de ce Round et l’effet', () => {
    const { B } = auRound3();
    jouer(B, [CE_ROUND, { op: 'atExpiry', durationRounds: 1, flow: EXTENUE }]);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(sousLeBanc(g()), '2026-12-22T10:00:00.000Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    const rouvert = chargerLaSave(lue).etat.battle!.combatants.find((c) => c.id === B.id)!;
    expect(rouvert.loseNextAction).toEqual({ ...SOURCE, cause: 'perdue', ceRound: 'seule' });
    expect(rouvert.loseNextMovement).toEqual({ ...SOURCE, ceRound: 'seule' });
    expect(rouvert.activeEffects!.find((e) => e.flowAtExpiry)).toMatchObject({ duration: { scale: 'rounds', left: 1 }, flowAtExpiry: EXTENUE });
  });

  it('hors combat : la fin d’effet joue au premier Round d’horloge, la dette reste sans lecteur et l’entrée en combat la garde', () => {
    const h = heroDuDuel();
    banc.setState({ party: [h] });
    applyOps(g().party[0], [CE_ROUND, { op: 'atExpiry', durationRounds: 1, flow: EXTENUE }], { auteurId: null, source: SOURCE, idNeuf: idsDeTest });
    g().avancerLeTemps(1);
    expect(stacks(g().party[0], COND.extenue)).toBe(1);
    expect(g().party[0].loseNextAction).toEqual({ ...SOURCE, cause: 'perdue', ceRound: 'seule' });
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    expect(relu(h).loseNextAction, 'entrée en combat').toEqual({ ...SOURCE, cause: 'perdue', ceRound: 'seule' });
  });
});
