/**
 * LE RETRAIT DU JEU qu'un Sort inflige : l'absent n'est ni visé ni compté vaincu, et revient à sa place au terme dit, par la dissipation,
 * l'incantation suivante ou la mort du lanceur. Sorts de fixture. VDM 06 l.403-405 ; VDM 07 l.260 ; VDM 09 l.383-391
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { findSpellById, type SpellData } from '../data';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { absentDuMonde, COND, hasCondition, isOutOfAction } from '../engine/conditions';
import type { Flow } from '../engine/flowCore';
import type { CastResult } from '../engine/magic';
import type { GameOp } from '../engine/ops';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { abattusParLeGroupe } from '../engine/abattus';
import { advanceTurn, applyCast, buildAiInput, checkBattleOver } from './combatFlow';
import { chooseEnemyAction } from './monde/ai';
import { emptyScene } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';

type Retrait = Extract<GameOp, { op: 'retirerDuJeu' }>;
const modele = garanti(findSpellById('alerte'), 'alerte', 'sort modèle');
const ops = (...liste: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const etats = (...ids: string[]): Flow => ops(...ids.map((id) => ({ op: 'condition', id: { id }, value: 1 }) as never));
const BLESSE: Flow = ops({ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true });
const sort = (id: string, retrait: Omit<Retrait, 'op'>): SpellData => ({
  ...modele, id, label: id, target: { kind: 'count', n: 1 }, range: { kind: 'distance', value: 40, unit: 'm' }, duration: { kind: 'instant' }, source: sourceDuCoeur('4e'),
  effects: ops({ op: 'retirerDuJeu', ...retrait }),
}) as never;
const DEUX_ROUNDS = sort('deux-rounds-du-banc', { durationRounds: 2, retour: BLESSE });
const FIN_DU_TOUR = sort('fin-du-tour-du-banc', { jusqua: 'finDuTour', retour: BLESSE });
const HEURES = sort('heures-du-banc', { durationHours: 3, retour: BLESSE });
const ARCHE = sort('arche-du-banc', { jusqua: 'prochaineIncantation', siLanceurMort: etats('sonne', 'a-terre') });
const CAT = catalogueAvec({ 'spells.json': [DEUX_ROUNDS, FIN_DU_TOUR, HEURES, ARCHE] } as never, { regles: SANS_DEROUTE, coeur: '4e' });

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const pion = (id: string, kind: 'heros' | 'ennemi', x: number, y: number): Combatant =>
  combattantDeTest({ id, label: id, kind, pos: { x, y }, movement: 4, fate: 0, wounds: blessuresDeBase(20) });
const lancer = (qui: string, s: SpellData, ...cibles: string[]): void => {
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(g, banc.setState, lu(qui), cibles.map(lu), s, res, false, undefined, {});
};
const passerLeRound = (): void => { franchirLeRound(banc, g().battle!.order); lancerLeRoundDu(banc); };
const presences = (id: string): string[] =>
  g().battle!.log.flatMap((l) => (l.entree?.sorte === 'fait' && l.entree.fait.genre === 'presence' && l.entree.fait.cible === id ? [l.entree.fait.raison] : []));

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true });
  poser(banc, [pion('mage', 'heros', 1, 1), pion('ami', 'heros', 2, 1), pion('brute', 'ennemi', 6, 1)], 'mage');
});

describe('l’absent', () => {
  it('n’est plus ni engagé, ni visé, ni abattu, et garde ses Blessures', () => {
    lu('mage').engagedWith = ['brute']; lu('brute').engagedWith = ['mage'];
    poser(banc, [pion('mage', 'heros', 1, 1), pion('ami', 'heros', 2, 1), pion('brute', 'ennemi', 6, 1)], 'brute');
    lu('ami').engagedWith = ['brute']; lu('brute').engagedWith = ['ami'];
    lancer('brute', DEUX_ROUNDS, 'ami');
    checkBattleOver(g, banc.setState);
    expect([absentDuMonde(lu('ami')), isOutOfAction(lu('ami'), CAT), lu('ami').wounds.current]).toEqual([true, true, 20]);
    expect([lu('ami').engagedWith, lu('brute').engagedWith]).toEqual([[], []]);
    expect(presences('ami')).toEqual(['horsDuMonde']);
    lu('mage').pos = { x: 20, y: 15 };
    const decision = chooseEnemyAction(buildAiInput(lu('brute'), g));
    expect(JSON.stringify(decision)).not.toContain('"ami"');
  });

  it('adverse, il n’est pas compté vaincu : ni crédit d’abattu, ni balayage des mises hors de combat', () => {
    lancer('mage', DEUX_ROUNDS, 'brute');
    checkBattleOver(g, banc.setState);
    expect([lu('brute').slainNotified, lu('brute').misHorsDeCombatPar ?? null, abattusParLeGroupe(g().battle!.combatants, true, CAT)]).toEqual([undefined, null, []]);
  });
});

describe('le combat attend qui revient en Rounds (VDM 09 l.385-391)', () => {
  it('seul adversaire absent deux Rounds : le combat dure, il revient à sa case et dans l’ordre du tour, puis subit le retour', () => {
    const ordre = [...g().battle!.order];
    lancer('mage', DEUX_ROUNDS, 'brute');
    expect([checkBattleOver(g, banc.setState), g().battle!.over]).toEqual([false, null]);
    passerLeRound();
    expect([absentDuMonde(lu('brute')), g().battle!.over]).toEqual([true, null]);
    passerLeRound();
    expect([absentDuMonde(lu('brute')), isOutOfAction(lu('brute'), CAT), lu('brute').pos, lu('brute').wounds.current]).toEqual([false, false, { x: 6, y: 1 }, 17]);
    expect(presences('brute')).toEqual(['horsDuMonde', 'retour']);
    expect(g().battle!.order).toEqual(ordre);
  });

  it('absent des heures, il ne retient pas le combat', () => {
    lancer('mage', HEURES, 'brute');
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over ?? g().pendingCascade?.purpose).toBeTruthy();
  });

  it('sa case prise, il revient à la plus proche libre', () => {
    lancer('mage', FIN_DU_TOUR, 'brute');
    lu('ami').pos = { x: 6, y: 1 };
    donnerUnTourNeuf(banc, 'ami');
    advanceTurn(g, banc.setState);
    lancerLeRoundDu(banc);
    expect(absentDuMonde(lu('brute'))).toBe(false);
    const { x, y } = lu('brute').pos!;
    expect(Math.max(Math.abs(x - 6), Math.abs(y - 1))).toBe(1);
    expect(lu('brute').wounds.current).toBe(17);
  });
});

describe('jusqu’à l’incantation suivante (VDM 07 l.260)', () => {
  it('le même lanceur relance le Sort : le premier retiré revient sans rien subir', () => {
    poser(banc, [pion('mage', 'heros', 1, 1), pion('un', 'ennemi', 6, 1), pion('deux', 'ennemi', 8, 1)], 'mage');
    lancer('mage', ARCHE, 'un');
    for (let i = 0; i < 2; i++) passerLeRound();
    expect(absentDuMonde(lu('un'))).toBe(true);
    lancer('mage', ARCHE, 'deux');
    expect([absentDuMonde(lu('un')), absentDuMonde(lu('deux')), lu('un').conditions]).toEqual([false, true, []]);
  });

  it('le lanceur meurt : le retiré revient, Sonné et À Terre', () => {
    poser(banc, [pion('mage', 'heros', 1, 1), pion('ami', 'heros', 2, 1), pion('un', 'ennemi', 6, 1), pion('deux', 'ennemi', 8, 1)], 'mage');
    lancer('mage', ARCHE, 'un');
    lu('mage').dead = true;
    checkBattleOver(g, banc.setState);
    expect([absentDuMonde(lu('un')), hasCondition(lu('un'), COND.sonne, CAT), hasCondition(lu('un'), COND.aTerre, CAT)]).toEqual([false, true, true]);
  });

  it('un autre lanceur du même Sort n’y change rien', () => {
    poser(banc, [pion('mage', 'heros', 1, 1), pion('ami', 'heros', 2, 1), pion('un', 'ennemi', 6, 1), pion('deux', 'ennemi', 8, 1), pion('trois', 'ennemi', 8, 4)], 'mage');
    lancer('mage', ARCHE, 'un');
    lancer('ami', ARCHE, 'deux');
    expect(absentDuMonde(lu('un'))).toBe(true);
    lu('ami').dead = true;
    checkBattleOver(g, banc.setState);
    expect([absentDuMonde(lu('un')), absentDuMonde(lu('deux'))]).toEqual([true, false]);
  });
});

describe('hors de la rencontre (VDM 06 l.405 ; VDM 09 l.390)', () => {
  const retenus = () => g().detenus.map((d) => [d.heros.id, 'horsDuMonde' in d, d.terme]);
  const enCampagne = (): void => banc.setState({ party: ['mage', 'ami'].map((id) => structuredClone(lu(id)) as Combatant), scene: emptyScene('scene-du-retrait', 12, 12) } as never);
  const finirLeCombat = (issue: 'victoire' | 'fuite'): void => { expect(g().battle!.over).toBe(issue); banc.actions.fenetreFermer(issue); };

  it('le héros absent pour des heures le reste après la victoire, et revient au groupe à son terme, où le retour se joue', () => {
    enCampagne();
    const debut = g().gameTime;
    lancer('brute', HEURES, 'ami');
    lu('brute').dead = true;
    checkBattleOver(g, banc.setState);
    finirLeCombat('victoire');
    expect([g().party.map((h) => h.id), retenus()]).toEqual([['mage'], [['ami', true, debut + 180]]]);
    g().avancerLeTemps(debut + 180 - g().gameTime - 1);
    expect(g().party.map((h) => h.id)).toEqual(['mage']);
    g().avancerLeTemps(1);
    expect([g().party.map((h) => h.id), retenus(), g().party.find((h) => h.id === 'ami')?.wounds.current]).toEqual([['mage', 'ami'], [], 17]);
  });

  it('toute la troupe absente : le groupe n’est pas anéanti, le temps avance jusqu’au premier retour', () => {
    enCampagne();
    const debut = g().gameTime;
    lancer('brute', HEURES, 'mage');
    lancer('brute', HEURES, 'ami');
    checkBattleOver(g, banc.setState);
    finirLeCombat('fuite');
    expect([g().partyWiped, g().party.map((h) => h.id).sort(), g().gameTime]).toEqual([false, ['ami', 'mage'], debut + 180]);
  });

  it('retiré hors combat, il quitte le groupe ; une sauvegarde le garde, et son terme le rend une seule fois', () => {
    enCampagne();
    const debut = g().gameTime;
    banc.setState({ battle: null, mode: 'exploration' } as never);
    const [mage, ami] = g().party;
    const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
    applyCast(g, banc.setState, mage, [ami], HEURES, res, false, undefined, {});
    expect([g().party.map((h) => h.id), retenus()]).toEqual([['mage'], [['ami', true, debut + 180]]]);
    const texte = sauverLeBanc(banc);
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true });
    chargerSurLeBanc(banc, texte);
    expect(retenus()).toEqual([['ami', true, debut + 180]]);
    g().avancerLeTemps(180);
    expect([g().party.map((h) => h.id), retenus()]).toEqual([['mage', 'ami'], []]);
  });
});
