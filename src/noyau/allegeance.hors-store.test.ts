/** L'allégeance qu'un effet impose (op `allegeance`) : camp, conduite et fin de combat. LDB 47 l.61 ; LDB 48 l.68 */
import { beforeEach, describe, expect, it } from 'vitest';
import { findSpellById, type SpellData } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { buildActorView } from '../engine/actorView';
import { reserveOuVerse } from '../engine/advantagePool';
import type { Flow } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import { poserLEtat } from '../engine/poseDesEtats';
import { dissipateSpell } from '../engine/dispel';
import { engage } from '../engine/engagement';
import type { CastResult } from '../engine/magic';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { campOf } from '../engine/relations';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { humanizeOp } from './codex/humanize';
import { applyCast } from './combat/resolutionDuSort';
import { advanceTurn, maybeRunEnemyTurn } from './combat/passageDuTour';
import { checkBattleOver } from './combat/finDeCombat';
import { alliesAuContactParmi } from './combat/surnombre';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { butinDesVaincus, avantLesPertes, pertesDuCombat, vaincusADepouiller } from './effets/butin';
import { draineCascade } from './cascade.testkit';
import { combatReduit, donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { initialNet } from './etat';
import { aiDriven, controlsCombatant, intentAllowedFor, pilotedByHuman } from './netOwnership';
import { jetSurfaced, siegeDe } from './sieges';
import { applySummon } from './summonFlow';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';

const effet = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } }) as Flow;
const sort = (id: string, rounds: number, ...ops: GameOp[]): SpellData =>
  ({ ...findSpellById('alerte')!, id, label: id, duration: { kind: 'rounds', value: rounds }, effects: effet(...ops) }) as never;
const EMPRISE: GameOp = { op: 'allegeance', conduite: 'lanceur' };
const DE_LUI_MEME: GameOp = { op: 'allegeance', conduite: 'soi' };
const SORTS = [sort('emprise', 5, EMPRISE), sort('breve', 1, EMPRISE), sort('de-lui-meme', 5, DE_LUI_MEME)];
const CAT = catalogueAvec({ 'spells.json': SORTS });

let banc: Banc;
const s = () => banc.getState();
const lu = (id: string): Combatant => garanti(s().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const lancer = (id: string, de: string, sur: string): void => {
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(banc.getState, banc.setState, PASSE, lu(de), [lu(sur)], garanti(SORTS.find((x) => x.id === id), id, 'Sort du banc'), res, false, undefined, {});
};
/** Deux héros (`h1`, `h2`) face à deux ennemis, le tour à `h1`. */
let e1: string;
let e2: string;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  seedBattleRng(2);
  const party = ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id }));
  [e1, e2] = combatReduit(banc, testScene(), party, 2).E.map((c) => c.id);
  for (const c of s().battle!.combatants) poserLesBlessures(c, blessuresDeBase(200, 200, c));
});
const adversaires = (a: string, b: string) =>
  evalCondition({ kind: 'relation', who: 'target', is: 'adversaire' } as never, { caster: buildActorView(lu(a), CAT), target: buildActorView(lu(b), CAT) } as never, CAT);

describe('le camp', () => {
  it('est celui du lanceur tant que dure l’effet, la Condition `relation` et la réserve d’Avantage le suivent', () => {
    expect([campOf(lu(e1)), adversaires('h1', e1), adversaires(e2, e1)]).toEqual(['ennemis', true, false]);
    lancer('emprise', 'h1', e1);
    expect([campOf(lu(e1)), lu(e1).camp, adversaires('h1', e1), adversaires(e2, e1), reserveOuVerse({ groupe: 0, ennemis: 0 }, lu(e1))])
      .toEqual(['groupe', 'ennemis', false, true, 'groupe']);
    for (const { porteur, echus } of dissipateSpell(s().battle!.combatants, 'emprise', 'h1', [], CAT)) jouerLesFinsDEffet(banc.getState, banc.setState, porteur, echus);
    expect([campOf(lu(e1)), adversaires('h1', e1), reserveOuVerse({ groupe: 0, ennemis: 0 }, lu(e1))]).toEqual(['ennemis', true, 'ennemis']);
  });

  it('est rendu à l’expiration', () => {
    lancer('breve', 'h1', e1);
    expect(campOf(lu(e1))).toBe('groupe');
    for (let i = 0; i < 12 && campOf(lu(e1)) === 'groupe'; i++) {
      advanceTurn(banc.getState, banc.setState);
      if (s().pendingRoundStart) s().fenetreValider('debutDuRound');
      banc.abandonner();
    }
    expect([campOf(lu(e1)), lu(e1).activeEffects?.some((e) => e.allegeance) ?? false]).toEqual(['ennemis', false]);
  });

  it('la dernière allégeance posée l’emporte, la première reprend quand elle finit', () => {
    lancer('emprise', 'h1', e1);
    lancer('emprise', e2, e1);
    expect(campOf(lu(e1))).toBe('ennemis');
    dissipateSpell(s().battle!.combatants, 'emprise', e2, [], CAT);
    expect(campOf(lu(e1))).toBe('groupe');
  });

  it('lève les liens avec le camp rejoint et garde les autres, à la pose comme à la fin (LDB 13 l.169-171)', () => {
    engage(lu(e1), lu('h1'));
    engage(lu(e1), lu(e2));
    lancer('emprise', 'h1', e1);
    checkBattleOver(banc.getState, banc.setState);
    expect([lu(e1).engagedWith, lu('h1').engagedWith]).toEqual([[e2], []]);
    for (const { porteur, echus } of dissipateSpell(s().battle!.combatants, 'emprise', 'h1', [], CAT)) jouerLesFinsDEffet(banc.getState, banc.setState, porteur, echus);
    expect([lu(e1).engagedWith, lu(e2).engagedWith]).toEqual([[], []]);
  });
});

it('un allié au contact est un combattant du camp courant (ZI 44 l.55)', () => {
  const allies = () => alliesAuContactParmi(s().scene, s().battle!.combatants, lu('h1'), CAT).map((c) => c.id);
  lu(e2).pos = { x: 11, y: 10 };
  lu(e1).pos = { x: 9, y: 10 };
  expect(allies()).toEqual([]);
  lancer('emprise', 'h1', e1);
  expect(allies()).toEqual([e1]);
});

describe('la conduite', () => {
  const coop = (gmSeat?: number) => banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat, seatNames: { 0: 'Hôte', 1: 'Antoine' }, ownership: { h2: 1 }, slots: [0, 1, 0, 0] } });

  it('solo : le joueur du lanceur tient le tour de l’ennemi retourné, l’IA celui du héros retourné', () => {
    lancer('emprise', 'h1', e1);
    lancer('emprise', e2, 'h2');
    expect([aiDriven(s(), lu(e1)), controlsCombatant(s(), lu(e1)), jetSurfaced(s(), lu(e1))]).toEqual([false, true, true]);
    expect([aiDriven(s(), lu('h2')), controlsCombatant(s(), lu('h2')), pilotedByHuman(s(), lu('h2'))], 'ses jets restent à son joueur').toEqual([true, false, true]);
  });

  it('solo : l’ennemi retourné frappe un adversaire au clic du joueur, l’IA ne joue pas son tour', () => {
    lancer('emprise', 'h1', e1);
    lu(e1).pos = { x: 12, y: 11 };
    donnerUnTourNeuf(banc, e1);
    maybeRunEnemyTurn(banc.getState, banc.setState);
    banc.avancer(30000);
    expect([s().battle!.order[s().battle!.turn], s().battle!.acted]).toEqual([e1, false]);
    s().cliquerLeCombattant(e2, { confirm: true });
    expect([attaqueEnCours(s())?.attackerId, attaqueEnCours(s())?.targetId]).toEqual([e1, e2]);
    expect(siegeDe(s(), e1)).toBe(0);
  });

  it('l’IA joue le tour d’un PNJ neutre et passe la main', () => {
    lu(e1).camp = 'neutre';
    donnerUnTourNeuf(banc, e1);
    maybeRunEnemyTurn(banc.getState, banc.setState);
    banc.jusquA((etat) => etat.battle!.order[etat.battle!.turn] !== e1, 60);
    expect(s().battle!.order[s().battle!.turn]).not.toBe(e1);
  });

  it('l’IA décide la frappe du héros retourné contre les siens, son joueur en tient le jet sans pouvoir l’annuler, et la main passe', () => {
    lancer('emprise', e2, 'h2');
    donnerUnTourNeuf(banc, 'h2');
    maybeRunEnemyTurn(banc.getState, banc.setState);
    banc.jusquA((etat) => !!attaqueEnCours(etat), 60);
    expect([attaqueEnCours(s())?.attackerId, attaqueEnCours(s())?.targetId, siegeDe(s(), 'h2')]).toEqual(['h2', 'h1', 0]);
    s().jetAnnuler('cascade');
    expect([!!attaqueEnCours(s()), s().refus?.raison.motif]).toEqual([true, 'pasLaMain']);
    for (let i = 0; i < 20 && s().battle!.order[s().battle!.turn] === 'h2'; i++) {
      if (attaqueEnCours(s())) { if (!attaqueEnCours(s())!.result) lancerLAttaque(s()); s().jetValider('cascade'); }
      if (defenseEnCours(s())) jouerLaDefense(s);
      draineCascade(banc.getState);
      banc.jusquALaProchaine();
    }
    expect(s().battle!.order[s().battle!.turn]).not.toBe('h2');
  });

  it('coop : le tour de l’ennemi retourné est au siège du lanceur, celui du héros retourné à l’IA, ses jets à son joueur', () => {
    coop();
    lancer('emprise', 'h2', e1);
    donnerUnTourNeuf(banc, e1);
    expect(siegeDe(s(), e1)).toBe(1);
    expect([intentAllowedFor(s(), 1, 'terminerLeTour', []), intentAllowedFor(s(), 0, 'terminerLeTour', []), controlsCombatant(s(), lu(e1))]).toEqual([true, false, false]);
    lancer('emprise', e2, 'h2');
    expect([aiDriven(s(), lu('h2')), siegeDe(s(), 'h2')]).toEqual([true, 1]);
  });

  it('coop : le héros qu’un autre joueur retourne joue son tour au siège de ce joueur, ses jets restent au sien', () => {
    coop();
    lancer('emprise', 'h1', 'h2');
    donnerUnTourNeuf(banc, 'h2');
    expect([siegeDe(s(), undefined), controlsCombatant(s(), lu('h2')), siegeDe(s(), 'h2')]).toEqual([0, true, 1]);
    expect(intentAllowedFor(s(), 1, 'terminerLeTour', [])).toBe(false);
  });

  it('lanceur hors d’état : l’IA conduit, le camp reste', () => {
    lancer('emprise', 'h1', e1);
    expect(aiDriven(s(), lu(e1))).toBe(false);
    poserLEtat(lu('h1'), 'inconscient', 1, CAT, { auteur: null });
    expect([aiDriven(s(), lu(e1)), controlsCombatant(s(), lu(e1)), campOf(lu(e1))]).toEqual([true, false, 'groupe']);
  });

  it('« de lui-même » : l’IA le joue, dans le camp du lanceur', () => {
    lancer('de-lui-meme', 'h1', e1);
    expect([aiDriven(s(), lu(e1)), campOf(lu(e1)), jetSurfaced(s(), lu(e1))]).toEqual([true, 'groupe', false]);
  });

  it('l’invoqué joue sous la main du lanceur, ou de lui-même (`summon.conduite`), et rejoint le camp courant du lanceur', () => {
    const invoquer = (de: string, conduite?: 'lanceur' | 'soi'): Combatant => {
      const avant = new Set(s().battle!.combatants.map((c) => c.id));
      applySummon(banc.getState, banc.setState, lu(de), { creature: { id: 'loup' as never }, count: 1, ...(conduite ? { conduite } : {}) }, {});
      return garanti(s().battle!.combatants.find((c) => !avant.has(c.id)), 'invoque', 'combattant');
    };
    expect([undefined, 'lanceur', 'soi'].map((c) => { const i = invoquer('h1', c as never); return [aiDriven(s(), i), campOf(i)]; }))
      .toEqual([[false, 'groupe'], [false, 'groupe'], [true, 'groupe']]);
    lancer('emprise', 'h1', e1);
    expect(campOf(invoquer(e1))).toBe('groupe');
  });
});

describe('la fin du combat', () => {
  it('le dernier ennemi retourné est une victoire', () => {
    lu(e2).dead = true;
    lancer('emprise', 'h1', e1);
    checkBattleOver(banc.getState, banc.setState);
    expect(s().pendingCascade?.participants.map((e) => e.kind), 'sa bande défaite ne lui demande ni Test ni fuite').not.toContain('deroute');
    draineCascade(banc.getState);
    expect([s().battle?.over?.groupe, lu(e1).exitReason]).toEqual(['victoire', undefined]);
  });

  it('le seul héros debout retourné n’est pas une défaite', () => {
    lu('h2').dead = true;
    lancer('emprise', e1, 'h1');
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(false);
    expect(s().battle!.over).toBeNull();
  });

  it('le butin et les pertes lisent le camp de nature', () => {
    poserLInventaire(lu(e1), [{ uid: 'it-butin', trappingId: 'dague', qualities: [] }] as never);
    const butin = () => { let n = 0; return butinDesVaincus(vaincusADepouiller(s().battle!.combatants, ['ennemis'], new Set(), CAT), ((p: string) => `${p}-${n++}`) as never, CAT); };
    const pertes = () => pertesDuCombat(avantLesPertes([]), [{ ...lu('h2'), dead: true }], s().battle!.combatants, 'groupe', CAT);
    lu(e1).dead = true;
    const avant = [butin(), pertes()];
    expect(avant.map((x) => x.length)).toEqual([1, 1]);
    lu(e1).dead = false;
    lancer('emprise', 'h1', e1);
    lancer('emprise', e2, 'h2');
    expect([campOf(lu(e1)), campOf(lu('h2'))]).toEqual(['groupe', 'ennemis']);
    lu(e1).dead = true;
    expect([butin(), pertes()]).toEqual(avant);
  });
});

it('le Codex dit l’allégeance et la conduite', () => {
  expect([humanizeOp(EMPRISE), humanizeOp(DE_LUI_MEME)]).toEqual(['passe sous l’emprise du lanceur, qui joue son tour dans son camp', 'se range au camp du lanceur et agit de son propre chef']);
});
