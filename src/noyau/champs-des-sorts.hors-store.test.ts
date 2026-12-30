/**
 * Les champs que se partagent les Sorts et les Miracles, chacun joué sur une fixture par le flux du banc : téléportation
 * différée, États à l'arrivée d'une invocation, cible sans défense, Test du lanceur, ivresse, corps consacré, mur.
 * LDB 42 l.78, l.94, l.110 ; LDB 48 l.284, l.544, l.677, l.721 ; LDB 50 l.94-106 ; EDOC 104 l.183 ;
 * CRB 036 l.183 ; CRB 067 l.77, l.93, l.107 ; CRB 071 l.139, l.177, l.319, l.408, l.563 ; CRB 073 l.53 ; CRB 074 l.83
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, type PoseDe } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { openRoundEndCascade } from './combat/passageDuTour';
import { castTargetBlock } from './combat/incantation';
import { intentionDuClicDeCase } from './combatOrParty';
import { isNeutralized } from './monde/pesees';
import { spellActionValue, valeurNetteDeZone } from './monde/valeurDUneManoeuvre';
import { decayZones } from './monde/zones';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { chebyshev } from '../engine/grid';
import { isHelplessTarget } from '../engine/modificateursDAttaque';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { cannotDefend } from '../engine/porteeDUnTest';
import { poserLEtat } from '../engine/poseDesEtats';
import { EN_DECA_M, rayonDuCorps } from './monde/footprint';
import { EFFET_D_IVRESSE, porteurDIvresse } from '../engine/drunkenness';
import type { CastResult } from '../engine/magic';
import type { Coeur } from '../engine/modeleDeProgression';
import { overcastAxesFor } from '../engine/overcast';
import { sortDansSaZone, spellAffinity, spellIsOffensive } from '../engine/polariteDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const suite = (...etapes: object[]) => ({ kind: 'sequence', etapes }) as SpellData['effects'];
const fixture = (nom: string, effects: SpellData['effects'], champs: object = {}) => sortDeTest(nom, {
  range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'count', n: 1 }, effects, ...champs,
} as Partial<SpellData>);
const bond = (plus: object) => suite(ops('caster', { op: 'teleport', metres: 20, ...plus }));
const SOI = { range: { kind: 'self' }, target: { kind: 'self' } };
const CONSACRE = { op: 'consacrerLeCorps', domain: { id: 'necromancie' } };
const A_ZERO = { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '==', value: 0 };
const ADVERSAIRE = { kind: 'relation', who: 'target', is: 'adversaire' };
const TROIS_ROUNDS = { duration: { kind: 'rounds', value: 3 } };

const ERUPTION = fixture('eruption', bond({ auRoundSuivant: true, surLOccupant: { recul: 1, etats: ['a-terre'] } }), SOI);
const EMBUSCADE = fixture('embuscade', bond({ auRoundSuivant: true, surLesEngages: { arrivee: true, etats: ['surpris'] } }), SOI);
const SAUT = fixture('saut', bond({}), SOI);
const DEPART = fixture('depart', bond({ surLesEngages: { depart: true, etats: ['surpris'] } }), SOI);
const DEPART_ET_ARRIVEE = fixture('depart-et-arrivee', bond({ surLesEngages: { depart: true, arrivee: true, etats: ['surpris'] } }), SOI);
const APPEL = fixture('appel', suite(ops('caster', { op: 'summon', creature: { id: 'squelette' }, count: { sum: [1, { dr: true }] }, countParDR: { every: 2, amount: 1, de: 'option' }, etats: ['a-terre'], camp: 'lanceur' })), SOI);
const APPEL_DEBOUT = fixture('appel-debout', suite(ops('caster', { op: 'summon', creature: { id: 'squelette' }, count: 1, camp: 'lanceur' })), SOI);
const COCON = fixture('cocon', suite(ops('target', { op: 'sansDefense' })), TROIS_ROUNDS);
const CLARTE = fixture('clarte', suite({ kind: 'test', test: { skill: { id: 'focalisation', spec: 'lumiere' }, difficulty: 'tresDifficile', jeteur: 'auteur' },
  reussite: ops('target', { op: 'condition', id: { id: 'aveugle' } }), echec: ops('target', { op: 'condition', id: { id: 'sonne' } }) }, ops('target', { op: 'condition', id: { id: 'extenue' } })));
const SOBRE = fixture('sobre', suite(ops('target', { op: 'retirerLIvresse' })));
const TREPAS = fixture('trepas', suite({ kind: 'si', condition: A_ZERO, alors: ops('target', { op: 'kill' }, CONSACRE) }));
const REQUIEM = fixture('requiem', suite({ kind: 'si', condition: { kind: 'all', of: [ADVERSAIRE, { kind: 'has', who: 'target', what: 'trait', ref: { id: 'mort-vivant' } }] }, alors: ops('target', { op: 'kill' }) }, ops('target', CONSACRE)),
  { target: { kind: 'count', n: 1, morts: true } });
const VEILLE = fixture('veille', suite({ kind: 'si', condition: { kind: 'all', of: [A_ZERO, { kind: 'not', of: ADVERSAIRE }] }, alors: ops('target', { op: 'condition', id: { id: 'inconscient' } }, { op: 'deathWard' }) }), TROIS_ROUNDS);
const OSSUAIRE = fixture('ossuaire', suite(ops('target', { op: 'condition', id: { id: 'aveugle' } })), { domain: { id: 'necromancie' }, target: { kind: 'count', n: 1, morts: true } });
const mur = (plus: object = {}) => suite(ops('caster', { op: 'zone', shape: 'wall', longueurM: 4, onCross: ops('target', { op: 'wounds', amount: 10 }), perRound: ops('target', { op: 'wounds', amount: 10 }), ...plus }));
const MUR = fixture('mur', mur(), { ...TROIS_ROUNDS, target: { kind: 'special', texte: 'Spécial' } });
const MUR_AU_PRIX_DIT = fixture('mur-au-prix-dit', mur({ longueurParDR: { every: 2, formule: 4, de: 'option' } }), { ...TROIS_ROUNDS, target: { kind: 'special', texte: 'Spécial' } });
poserLesSorts(ERUPTION, EMBUSCADE, SAUT, DEPART, DEPART_ET_ARRIVEE, APPEL, APPEL_DEBOUT, COCON, CLARTE, SOBRE, TREPAS, REQUIEM, VEILLE, OSSUAIRE, MUR, MUR_AU_PRIX_DIT);

const COEURS: readonly Coeur[] = ['4e', '5e'];
const pion = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...over });

/** Le banc au cœur `coeur`, `tous` au combat, la main au premier. */
function combat(coeur: Coeur, tous: Combatant[]): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1 }, gameTime: 720, journal: [], pendingCascade: null, party: tous.filter((c) => c.camp === 'groupe'),
    battle: { combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: 'incantation', selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  return banc;
}
const relu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const etats = (banc: Banc, id: string): string[] => (relu(banc, id).conditions ?? []).map((c) => c.id);
const sort = (banc: Banc, s: { id: string }): SpellData => banc.getState().catalogue['spells.json']!.find((x) => x.id === s.id) as SpellData;
const incantation = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });

/** `spell` lancé par `mage` sur `cible`, sa cascade jouée. */
function lancer(banc: Banc, cible: string, spell: { id: string }, dr = 0, extras: object = {}, poser?: PoseDe): string[] {
  applyCast(banc.getState, banc.setState, PASSE, relu(banc, 'mage'), [relu(banc, cible)], sort(banc, spell), incantation(dr), false, undefined, extras);
  return draineCascade(banc.getState, 40, poser);
}
/** Franchit une fin de Round, sa cascade jouée. */
function finDeRound(banc: Banc): string[] {
  banc.setState((s) => ({ battle: { ...s.battle!, zones: decayZones(s.battle!.zones, s.gameTime).zones } }) as never);
  openRoundEndCascade(banc.getState, banc.setState);
  return draineCascade(banc.getState, 60);
}
const engager = (a: Combatant, b: Combatant): void => { a.engagedWith = [b.id]; b.engagedWith = [a.id]; };

describe.each(COEURS)('téléportation (`teleport`), cœur %s', (coeur) => {
  it('sans délai, il arrive aussitôt : LDB 47 l.513', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 5), pion('a', 'ennemis', 30)]);
    lancer(banc, 'mage', SAUT);
    banc.getState().cliquerLaCase({ x: 12, y: 5 });
    expect(relu(banc, 'mage').pos).toMatchObject({ x: 12, y: 5 });
  });
  it('`auRoundSuivant` : il disparaît, nul ne le vise, puis il resurgit au Round suivant : LDB 48 l.721 ; CRB 071 l.319', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 5), pion('a', 'ennemis', 30)]);
    lancer(banc, 'mage', EMBUSCADE);
    banc.getState().cliquerLaCase({ x: 12, y: 5 });
    expect(relu(banc, 'mage').pos).toBeUndefined();
    expect(castTargetBlock(banc.getState, relu(banc, 'a'), sort(banc, COCON), relu(banc, 'mage'))).toMatchObject({ reason: 'los' });
    const attente = banc.getState().battle!.zones!;
    expect(JSON.parse(JSON.stringify(attente)), 'l’attente traverse la sauvegarde').toEqual(attente);
    finDeRound(banc);
    expect([relu(banc, 'mage').pos, banc.getState().battle!.zones]).toMatchObject([{ x: 12, y: 5 }, []]);
  });
  it('`surLOccupant` : qui se tient au point d’arrivée est rejeté, à terre ; l’arrivée ne dévie pas : CRB 071 l.319', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 5), pion('a', 'ennemis', 12), pion('b', 'ennemis', 14)]);
    lancer(banc, 'mage', ERUPTION);
    banc.getState().cliquerLaCase({ x: 12, y: 5 });
    expect([relu(banc, 'a').pos, etats(banc, 'a')]).toMatchObject([{ x: 12, y: 5 }, []]);
    finDeRound(banc);
    const a = relu(banc, 'a').pos!;
    expect([relu(banc, 'mage').pos, etats(banc, 'a'), etats(banc, 'b')]).toMatchObject([{ x: 12, y: 5 }, ['a-terre'], []]);
    expect(chebyshev(a, { x: 12, y: 5 })).toBe(1);
  });
  it('au déplacement libre, `surLOccupant` rejette le corps qu’il recouvre, hors du sien : CRB 071 l.319', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 5), pion('a', 'ennemis', 12), pion('b', 'ennemis', 14)]);
    banc.setState((s) => ({ scene: { ...s.scene!, deplacement: 'libre' } }));
    lancer(banc, 'mage', ERUPTION);
    banc.getState().cliquerLaCase({ x: 12.3, y: 5.2 });
    finDeRound(banc);
    const [mage, a] = [relu(banc, 'mage'), relu(banc, 'a')];
    expect([mage.pos, etats(banc, 'a'), etats(banc, 'b')]).toMatchObject([{ x: 12.3, y: 5.2 }, ['a-terre'], []]);
    expect(Math.hypot(a.pos!.x - 12.3, a.pos!.y - 5.2)).toBeGreaterThan(rayonDuCorps(mage, 1) + rayonDuCorps(a, 1) - EN_DECA_M);
  });
  it.each([[DEPART, ['surpris'], []], [DEPART_ET_ARRIVEE, ['surpris'], ['surpris']]] as const)('`surLesEngages` : ceux qu’il quitte, ceux qu’il rejoint, jamais les siens : LDB 48 l.677 ; CRB 071 l.563', (spell, quitte, rejoint) => {
    const banc = combat(coeur, [pion('mage', 'groupe', 5), pion('a', 'ennemis', 6), pion('b', 'ennemis', 13), pion('ami', 'groupe', 11)]);
    engager(relu(banc, 'mage'), relu(banc, 'a'));
    lancer(banc, 'mage', spell);
    banc.getState().cliquerLaCase({ x: 12, y: 5 });
    expect([etats(banc, 'a'), etats(banc, 'b'), etats(banc, 'ami')]).toEqual([quitte, rejoint, []]);
  });
  it('conduit par le moteur, il choisit sa case d’arrivée sans attendre de clic', () => {
    const banc = combat(coeur, [pion('mage', 'ennemis', 5), pion('a', 'groupe', 12)]);
    lancer(banc, 'mage', DEPART);
    expect([banc.getState().battle!.teleportes, relu(banc, 'mage').pos]).toEqual([undefined, expect.objectContaining({ y: expect.any(Number) })]);
  });
});

describe.each(COEURS)('invocation (`summon`), cœur %s', (coeur) => {
  const invoques = (spell: { id: string }, dr: number, drDOption = 0): Combatant[] => {
    const banc = combat(coeur, [pion('mage', 'groupe', 5), pion('a', 'ennemis', 30)]);
    lancer(banc, 'mage', spell, dr, { drDOption });
    return banc.getState().battle!.combatants.filter((c) => !['mage', 'a'].includes(c.id));
  };
  it('`etats` posés à l’arrivée, aucun sans eux : LDB 50 l.106 ; CRB 073 l.53', () => {
    expect(invoques(APPEL, 0).map((c) => c.conditions?.map((e) => e.id))).toEqual([['a-terre']]);
    expect(invoques(APPEL_DEBOUT, 0).map((c) => c.conditions?.length ?? 0)).toEqual([0]);
  });
  it('1 + DR, et un de plus tous les 2 DR payés : CRB 073 l.53', () => {
    expect([invoques(APPEL, 0).length, invoques(APPEL, 3).length, invoques(APPEL, 3, 2).length]).toEqual([1, 4, 5]);
  });
});

describe.each(COEURS)('cible sans défense (`sansDefense`), cœur %s : CRB 036 l.183 ; EDOC 104 l.183 ; CRB 074 l.83', (coeur) => {
  it('elle ne se défend plus et se frappe comme telle, sans tomber hors de combat', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 0), pion('a', 'ennemis', 4), pion('b', 'ennemis', 5)]);
    lancer(banc, 'a', COCON);
    const cat = banc.getState().catalogue;
    expect(['a', 'b'].map((id) => [isHelplessTarget(relu(banc, id), cat), cannotDefend(relu(banc, id), cat)])).toEqual([[true, true], [false, false]]);
  });
  it('pour l’IA, à terre, à 0 Blessure ou tenu sans défense, il se frappe ; Brisé ou Inconscient, il est neutralisé', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 0), ...['a', 'b', 'c', 'd', 'e'].map((id, i) => pion(id, 'ennemis', 4 + i))]);
    const cat = banc.getState().catalogue;
    for (const [id, etat] of [['a', 'a-terre'], ['b', 'a-terre'], ['d', 'brise'], ['e', 'inconscient']]) poserLEtat(relu(banc, id), etat, 1, cat, { auteur: null });
    poserLesBlessures(relu(banc, 'c'), { ...relu(banc, 'c').wounds, current: 0 });
    lancer(banc, 'a', COCON);
    expect(['a', 'b', 'c', 'd', 'e'].map((id) => isNeutralized(relu(banc, id), cat))).toEqual([false, false, false, true, true]);
  });
});

describe.each(COEURS)('Test du lanceur (`jeteur`), cœur %s : CRB 071 l.408', (coeur) => {
  const duo = (fm: number) => combat(coeur, [pion('mage', 'groupe', 0, { characteristics: { 'force-mentale': fm } as never }), pion('ami', 'groupe', 3)]);
  it.each([[1, 'aveugle'], [100, 'sonne']] as const)('dé %i : la fenêtre est au lanceur, la branche et la suite à la cible', (de, etat) => {
    const banc = duo(80);
    applyCast(banc.getState, banc.setState, PASSE, relu(banc, 'mage'), [relu(banc, 'ami')], sort(banc, CLARTE), incantation(0), false);
    expect(banc.getState().pendingCascade!.participants.map((e) => [e.kind, e.actorId])).toEqual([['testDeclenche', 'mage']]);
    draineCascade(banc.getState, 40, () => de);
    expect([etats(banc, 'ami'), etats(banc, 'mage')]).toEqual([[etat, 'extenue'], []]);
  });
  it('conduit par le moteur, le lanceur jette sans fenêtre', () => {
    const banc = combat(coeur, [pion('mage', 'ennemis', 0), pion('ami', 'ennemis', 3)]);
    lancer(banc, 'ami', CLARTE);
    expect([etats(banc, 'ami').length, etats(banc, 'mage')]).toEqual([2, []]);
  });
});

describe.each(COEURS)('ivresse (`retirerLIvresse`), cœur %s : CRB 071 l.408', (coeur) => {
  it('les effets de l’alcool quittent la cible ; un sobre n’y perd rien, dit sans objet', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 0), pion('ivre', 'groupe', 3), pion('b', 'groupe', 4)]);
    relu(banc, 'ivre').activeEffects = [{ label: 'Ivresse', bonus: 0, effectId: EFFET_D_IVRESSE, ivre: { echecs: 0 }, duration: { scale: 'clock', until: 9999 } }];
    expect(porteurDIvresse(relu(banc, 'ivre'))).toBeDefined();
    lancer(banc, 'ivre', SOBRE);
    expect(porteurDIvresse(relu(banc, 'ivre'))).toBeUndefined();
    lancer(banc, 'b', SOBRE);
    expect(JSON.stringify(banc.getState().battle!.log)).toContain('retirerLIvresse');
  });
});

describe.each(COEURS)('corps consacré (`consacrerLeCorps`), cœur %s', (coeur) => {
  const trio = () => combat(coeur, [pion('mage', 'groupe', 0), pion('a', 'ennemis', 4, { wounds: blessuresDeBase(60, 0) }), pion('b', 'ennemis', 5)]);
  it('la cible à 0 Blessure meurt consacrée ; à 1 Blessure, rien : LDB 48 l.544 ; CRB 071 l.139', () => {
    const banc = trio();
    lancer(banc, 'a', TREPAS);
    lancer(banc, 'b', TREPAS);
    expect(['a', 'b'].map((id) => [!!relu(banc, id).dead, relu(banc, id).corpsConsacre])).toEqual([[true, ['necromancie']], [false, undefined]]);
  });
  it('aucun Sort de Nécromancie ne vise un corps consacré ; un autre Domaine le peut : LDB 42 l.110 ; CRB 067 l.93', () => {
    const banc = trio();
    const vise = (s: { id: string }) => castTargetBlock(banc.getState, relu(banc, 'mage'), sort(banc, s), relu(banc, 'a'))?.refus ?? null;
    relu(banc, 'a').dead = true;
    expect(vise(OSSUAIRE)).toBeNull();
    lancer(banc, 'a', REQUIEM);
    expect(relu(banc, 'a').corpsConsacre).toEqual(['necromancie']);
    expect([vise(OSSUAIRE), vise(REQUIEM)]).toMatchObject([{ motif: 'corpsConsacre' }, null]);
  });
  it('le clic de la case d’un mort le désigne au seul Sort qui vise les morts : LDB 42 l.110', () => {
    const banc = trio();
    relu(banc, 'a').dead = true;
    const clic = (s: { id: string }) => {
      banc.setState((e) => ({ battle: { ...e.battle!, action: 'incantation', selectedSpellId: s.id } }) as never);
      return intentionDuClicDeCase(banc.getState, { x: 4, y: 5 })?.kind;
    };
    expect([clic(REQUIEM), clic(COCON)]).toEqual(['combattant', 'case']);
  });
  it('un adversaire Inconscient reste désignable au Sort, celui qui a quitté la rencontre non : LDB 48 l.544 ; CRB 071 l.139', () => {
    const banc = trio();
    poserLEtat(relu(banc, 'a'), 'inconscient', 1, banc.getState().catalogue, { auteur: null });
    const clic = () => {
      banc.setState((e) => ({ battle: { ...e.battle!, action: 'incantation', selectedSpellId: TREPAS.id } }) as never);
      return intentionDuClicDeCase(banc.getState, { x: 4, y: 5 })?.kind;
    };
    expect(clic()).toBe('combattant');
    relu(banc, 'a').outOfRencontre = true;
    expect(clic()).toBe('case');
  });
  it('un adversaire mort-vivant est détruit ; un vivant, un allié mort-vivant non : LDB 42 l.110', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 0), pion('spectre', 'ennemis', 4, { traits: [{ id: 'mort-vivant' }] }), pion('ami', 'groupe', 5, { traits: [{ id: 'mort-vivant' }] }), pion('vif', 'ennemis', 6)]);
    for (const id of ['spectre', 'ami', 'vif']) lancer(banc, id, REQUIEM);
    expect(['spectre', 'ami', 'vif'].map((id) => !!relu(banc, id).dead)).toEqual([true, false, false]);
  });
});

describe.each(COEURS)('l’IA et les Conditions d’un sort qui tue ou suspend la mort, cœur %s', (coeur) => {
  it('la mise à mort vaut là où elle s’ouvre, la veille n’est offensive pour personne', () => {
    const banc = combat(coeur, [pion('mage', 'groupe', 0), pion('a', 'ennemis', 4, { wounds: blessuresDeBase(60, 0) }), pion('b', 'ennemis', 5), pion('ami', 'groupe', 6, { wounds: blessuresDeBase(60, 0) })]);
    const cat = banc.getState().catalogue;
    const valeur = (s: { id: string }, id: string) => spellActionValue(relu(banc, 'mage'), sort(banc, s), { kind: 'unit', subject: relu(banc, id) }, { landProb: 1, refEnemy: null, horizon: 1, catalogue: cat });
    expect([valeur(TREPAS, 'a') > 0, valeur(TREPAS, 'b')]).toEqual([true, 0]);
    expect([valeur(VEILLE, 'ami') > 0, valeur(VEILLE, 'a')]).toEqual([true, 0]);
    expect([VEILLE, TREPAS, REQUIEM].map((s) => [spellIsOffensive(sort(banc, s), cat), spellAffinity(sort(banc, s), cat)])).toEqual([[false, 'allie'], [true, 'tout'], [true, 'tout']]);
  });
});

describe('mur (`longueurM`) : LDB 48 l.284 ; CRB 071 l.177', () => {
  it.each(COEURS)('sa longueur est la Zone que la Surincantation allonge, sauf quand le Sort en dit le prix, cœur %s', (coeur) => {
    const banc = combat(coeur, [pion('mage', 'groupe', 0)]);
    const cat = banc.getState().catalogue;
    expect([MUR, MUR_AU_PRIX_DIT].map((s) => overcastAxesFor(sort(banc, s), false, cat).includes('zone'))).toEqual([true, false]);
  });
  it('l’IA le compte offensif, une seule fois par adversaire couvert, et en perte sur les siens', () => {
    const banc = combat('5e', [pion('mage', 'ennemis', 0), pion('a', 'groupe', 4), pion('ami', 'ennemis', 5)]);
    const cat = banc.getState().catalogue;
    const s = sortDansSaZone(sort(banc, MUR));
    expect([spellIsOffensive(sort(banc, MUR), cat), spellIsOffensive(s, cat)]).toEqual([false, true]);
    const valeur = (siens: Combatant[]) => valeurNetteDeZone(relu(banc, 'mage'), s, [relu(banc, 'a')], siens, { landProb: 1, refEnemy: null, horizon: 1, catalogue: cat });
    expect(valeur([relu(banc, 'ami')])).toBeLessThan(valeur([]));
  });
});
