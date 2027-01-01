/**
 * LE RETRAIT DU JEU qu'un Sort inflige : l'absent n'est ni visé ni compté vaincu, et revient à sa place au terme dit, par la dissipation,
 * l'incantation suivante ou la mort du lanceur. Sorts de fixture. VDM 39 l.162-164 ; VDM 45 l.25 ; VDM 57 l.146-154
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { findSpellById, type SpellData } from '../data';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { chebyshev } from '../engine/grid';
import { absentDuMonde, hasCondition } from '../engine/conditions';
import { isOutOfAction } from '../engine/poseDesEtats';
import type { Flow } from '../engine/flowCore';
import type { CastResult } from '../engine/magic';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { abattusParLeGroupe } from '../engine/abattus';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { buildAiInput } from './combat/vueIA';
import { checkBattleOver } from './combat/finDeCombat';
import { chooseEnemyAction } from './monde/ai';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { PASSE } from './laissezPasser.testkit';
import { corruptionDue } from './corruptionDue.testkit';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

type Retrait = Extract<GameOp, { op: 'retirerDuJeu' }>;
const modele = garanti(findSpellById('alerte'), 'alerte', 'sort modèle');
const ops = (...liste: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const etats = (...ids: string[]): Flow => ops(...ids.map((id) => ({ op: 'condition', id: { id }, value: 1 }) as never));
const BLESSE: Flow = ops({ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true });
const sort = (id: string, retrait: Omit<Retrait, 'op'>): SpellData => ({
  ...modele, id, label: id, target: { kind: 'count', n: 1 }, range: { kind: 'distance', value: 40, unite: 'm' }, duration: { kind: 'instant' }, source: sourceDuCoeur('4e'),
  effects: ops({ op: 'retirerDuJeu', ...retrait }),
}) as never;
const DEUX_ROUNDS = sort('deux-rounds-du-banc', { durationRounds: 2, retour: BLESSE });
const FIN_DU_TOUR = sort('fin-du-tour-du-banc', { jusqua: 'finDuTour', retour: BLESSE });
const HEURES = sort('heures-du-banc', { durationHours: 3, retour: BLESSE });
const LABYRINTHE = sort('labyrinthe-du-banc', { jusqua: 'finDuTour', retour: ops({ op: 'rollTable', table: { id: 'sortie-du-labyrinthe-de-cristal' } } as never) });
const ARCHE = sort('arche-du-banc', { jusqua: 'prochaineIncantation', siLanceurMort: etats('sonne', 'a-terre') });
const CAT = catalogueAvec({ 'spells.json': [DEUX_ROUNDS, FIN_DU_TOUR, HEURES, ARCHE, LABYRINTHE] } as never, { regles: SANS_DEROUTE, coeur: '4e' });

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const pion = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y }, movement: 4, fate: 0, wounds: blessuresDeBase(20) });
const lancer = (qui: string, s: SpellData, ...cibles: string[]): void => {
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(g, banc.setState, PASSE, lu(qui), cibles.map(lu), s, res, false, undefined, {});
};
const passerLeRound = (): void => { franchirLeRound(banc, g().battle!.order); lancerLeRoundDu(banc); };
const presences = (id: string): string[] =>
  g().battle!.log.flatMap((l) => (l.entree?.sorte === 'fait' && l.entree.fait.genre === 'presence' && l.entree.fait.cible === id ? [l.entree.fait.raison] : []));

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true });
  poser(banc, [pion('mage', 'groupe', 1, 1), pion('ami', 'groupe', 2, 1), pion('brute', 'ennemis', 6, 1)], 'mage');
});

describe('l’absent', () => {
  it('n’est plus ni engagé, ni visé, ni abattu, et garde ses Blessures', () => {
    lu('mage').engagedWith = ['brute']; lu('brute').engagedWith = ['mage'];
    poser(banc, [pion('mage', 'groupe', 1, 1), pion('ami', 'groupe', 2, 1), pion('brute', 'ennemis', 6, 1)], 'brute');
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

describe('le combat attend qui revient en Rounds (VDM 57 l.148-154)', () => {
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
    expect(chebyshev(lu('brute').pos!, { x: 6, y: 1 })).toBe(1);
    expect(lu('brute').wounds.current).toBe(17);
  });
});

describe('jusqu’à l’incantation suivante (VDM 45 l.25)', () => {
  it('le même lanceur relance le Sort : le premier retiré revient sans rien subir', () => {
    poser(banc, [pion('mage', 'groupe', 1, 1), pion('un', 'ennemis', 6, 1), pion('deux', 'ennemis', 8, 1)], 'mage');
    lancer('mage', ARCHE, 'un');
    for (let i = 0; i < 2; i++) passerLeRound();
    expect(absentDuMonde(lu('un'))).toBe(true);
    lancer('mage', ARCHE, 'deux');
    expect([absentDuMonde(lu('un')), absentDuMonde(lu('deux')), lu('un').conditions]).toEqual([false, true, []]);
  });

  it('le lanceur meurt : le retiré revient, Sonné et À Terre', () => {
    poser(banc, [pion('mage', 'groupe', 1, 1), pion('ami', 'groupe', 2, 1), pion('un', 'ennemis', 6, 1), pion('deux', 'ennemis', 8, 1)], 'mage');
    lancer('mage', ARCHE, 'un');
    lu('mage').dead = true;
    checkBattleOver(g, banc.setState);
    expect([absentDuMonde(lu('un')), hasCondition(lu('un'), COND.sonne, CAT), hasCondition(lu('un'), COND.aTerre, CAT)]).toEqual([false, true, true]);
  });

  it('un autre lanceur du même Sort n’y change rien', () => {
    poser(banc, [pion('mage', 'groupe', 1, 1), pion('ami', 'groupe', 2, 1), pion('un', 'ennemis', 6, 1), pion('deux', 'ennemis', 8, 1), pion('trois', 'ennemis', 8, 4)], 'mage');
    lancer('mage', ARCHE, 'un');
    lancer('ami', ARCHE, 'deux');
    expect(absentDuMonde(lu('un'))).toBe(true);
    lu('ami').dead = true;
    checkBattleOver(g, banc.setState);
    expect([absentDuMonde(lu('un')), absentDuMonde(lu('deux'))]).toEqual([true, false]);
  });
});

describe('la sortie du Labyrinthe de Cristal (VDM 57 l.146-154)', () => {
  const detenus = () => g().detenus.map((d) => [d.heros.id, d.terme]);
  /** Le tour de la proie s'achève, et son d10 de sortie tombe à `d10`. */
  const sortir = (d10: number): void => lesDesA(d10, 50, () => { passerLeRound(); draineCascade(g, 20); });
  const corruption = () => [corruptionDue(g()) ?? []].flat().map((p) => p.heroId);

  it('le livre l’ouvre par le retrait jusqu’à la fin du tour, et sa table de sortie', () => {
    const op = JSON.stringify(garanti(findSpellById('le-labyrinthe-de-cristal'), 'labyrinthe', 'sort livré').effects);
    expect(op).toContain(JSON.stringify((LABYRINTHE.effects as { effet: { ops: Retrait[] } }).effet.ops[0]).slice(1, -1));
  });

  it('1 à 3 : elle revient à sa case', () => {
    lancer('mage', LABYRINTHE, 'brute');
    expect(absentDuMonde(lu('brute'))).toBe(true);
    sortir(3);
    expect([absentDuMonde(lu('brute')), lu('brute').pos, g().battle!.over]).toEqual([false, { x: 6, y: 1 }, null]);
  });

  it('4 à 6 : retirée encore un Round, puis un nouveau lancer', () => {
    lancer('mage', LABYRINTHE, 'brute');
    sortir(4);
    expect([absentDuMonde(lu('brute')), g().battle!.over]).toEqual([true, null]);
    sortir(6);
    expect(absentDuMonde(lu('brute'))).toBe(true);
    sortir(1);
    expect([absentDuMonde(lu('brute')), presences('brute')]).toEqual([false, ['horsDuMonde', 'retour', 'horsDuMonde', 'retour', 'horsDuMonde', 'retour']]);
  });

  it('10 : elle est perdue', () => {
    lancer('mage', LABYRINTHE, 'brute');
    sortir(10);
    expect([g().battle!.over?.groupe, isOutOfAction(lu('brute'), CAT), lu('brute').activeEffects?.filter((e) => e.retireDuJeu) ?? []]).toEqual(['victoire', true, []]);
  });

  it('7 à 9 : perdue 1d10 heures, l’Exposition ne vient qu’à son retour', () => {
    banc.setState({ party: ['mage', 'ami'].map((id) => structuredClone(lu(id)) as Combatant), scene: emptyScene('scene-du-retrait', 12, 12) } as never);
    lancer('brute', LABYRINTHE, 'ami');
    lesDesA(7, 50, () => { passerLeRound(); draineCascade(g, 20); });
    expect([absentDuMonde(lu('ami')), corruption()]).toEqual([true, []]);
    lu('brute').dead = true;
    checkBattleOver(g, banc.setState);
    draineCascade(g, 20);
    banc.actions.fenetreFermer('victoire');
    const [[qui, terme]] = detenus() as [string, number][];
    expect([qui, corruption()]).toEqual(['ami', []]);
    g().avancerLeTemps(terme - g().gameTime - 1);
    expect([detenus().length, corruption()]).toEqual([1, []]);
    g().avancerLeTemps(1);
    expect([detenus(), corruption()]).toEqual([[], ['ami']]);
  });

  it('le combat fini pendant son tour, son lancer se joue ; retirée encore, elle l’est un Round', () => {
    banc.setState({ party: ['mage', 'ami'].map((id) => structuredClone(lu(id)) as Combatant), scene: emptyScene('scene-du-retrait', 12, 12) } as never);
    lancer('brute', LABYRINTHE, 'ami');
    lu('brute').dead = true;
    checkBattleOver(g, banc.setState);
    lesDesA(5, 50, () => { banc.actions.fenetreFermer('victoire'); draineCascade(g, 20); });
    expect(detenus()).toEqual([['ami', g().gameTime + 1]]);
    lesDesA(2, 50, () => { g().avancerLeTemps(1); draineCascade(g, 20); });
    expect([detenus(), g().party.map((h) => h.id)]).toEqual([[], ['mage', 'ami']]);
  });
});

describe('hors de la rencontre (VDM 39 l.164 ; VDM 57 l.153)', () => {
  const retenus = () => g().detenus.map((d) => [d.heros.id, 'horsDuMonde' in d, d.terme]);
  const enCampagne = (): void => banc.setState({ party: ['mage', 'ami'].map((id) => structuredClone(lu(id)) as Combatant), scene: emptyScene('scene-du-retrait', 12, 12) } as never);
  const finirLeCombat = (issue: 'victoire' | 'fuite'): void => { expect(g().battle!.over?.groupe).toBe(issue); banc.actions.fenetreFermer(issue); };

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

  it('le combat fini avant la fin de son tour, l’absent revient aussitôt et subit son retour, une fois', () => {
    enCampagne();
    lancer('brute', FIN_DU_TOUR, 'ami');
    lu('brute').dead = true;
    checkBattleOver(g, banc.setState);
    finirLeCombat('victoire');
    const ami = () => g().party.find((h) => h.id === 'ami');
    expect([g().party.map((h) => h.id), retenus(), ami()?.wounds.current, ami()?.activeEffects ?? []]).toEqual([['mage', 'ami'], [], 17, []]);
    g().avancerLeTemps(3);
    expect(ami()?.wounds.current).toBe(17);
  });

  it('hors combat, l’absence jusqu’à la fin d’un tour dure un Round', () => {
    enCampagne();
    const debut = g().gameTime;
    banc.setState({ battle: null, mode: 'exploration' } as never);
    const [mage, ami] = g().party;
    applyCast(g, banc.setState, PASSE, mage, [ami], FIN_DU_TOUR, { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false }, false, undefined, {});
    expect(retenus()).toEqual([['ami', true, debut + 1]]);
    g().avancerLeTemps(1);
    expect([g().party.map((h) => [h.id, h.wounds.current]), retenus()]).toEqual([[['mage', 20], ['ami', 17]], []]);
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
    applyCast(g, banc.setState, PASSE, mage, [ami], HEURES, res, false, undefined, {});
    expect([g().party.map((h) => h.id), retenus()]).toEqual([['mage'], [['ami', true, debut + 180]]]);
    const texte = sauverLeBanc(banc);
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true });
    chargerSurLeBanc(banc, texte);
    banc.setState({ tailleDuGroupe: 4 });
    expect(retenus()).toEqual([['ami', true, debut + 180]]);
    g().avancerLeTemps(180);
    expect([g().party.map((h) => h.id), retenus()]).toEqual([['mage', 'ami'], []]);
  });
});
