/** Les Vortex aléatoires et leurs cinq Sorts, joués depuis le livre. VDM 02 l.70-97 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { advanceTurn, applyCast, castZoneSpell, runEnemyAI } from './combatFlow';
import { imposerLesD100 } from './battleRng.testkit';
import { netDuTest } from './contre-sort.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { lireSave, snapshotSave } from './persistance/save';
import { etatInitialDuJeu, type BattleState } from './etat';
import { runCombatHooks } from './combatHooks';
import { structureCombatant } from '../engine/structures';
import { manqueDAir } from '../engine/suffocation';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { siegeDe, tenuParUnHumain } from './sieges';
import { chooseEnemyAction, type EnemyTurnInput } from './monde/ai';
import { decayZones, type BattleZone } from './monde/zones';
import { emptyScene, structureIsDown, type Scene } from './monde/scene';
import { entreeDe } from '../data/schemas/catalogue/catalogue';

const GLOBE = 'globe-dore-de-gehenna';
const TORNADE = 'tornade-de-thorsen';
const CENDRE = 'cendre-et-poussiere';
const MAGMA = 'tempete-de-magma';
const VENTS = 'que-soufflent-les-quatre-vents';
const SORTS = [GLOBE, TORNADE, CENDRE, MAGMA, VENTS];

/** Le lanceur en (10,10), BFM 4 : sa Zone d'Effet a 8 m de diamètre, un rayon de 2 cases à 2 m. */
const heros = (id: string, x: number, y: number): Combatant => combattantDeTest({
  id, label: id, kind: 'heros', pos: { x, y }, characteristics: { intelligence: 50, 'force-mentale': 40, endurance: 20 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], spells: SORTS,
});
const ennemi = (id: string, x: number, y: number, champs: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, kind: 'ennemi', pos: { x, y }, characteristics: { endurance: 20, 'force-mentale': 20 }, ...champs });

function ouvrirLeCombat(...autres: Combatant[]) {
  const lanceur = heros('lanceur', 10, 10);
  const participants = [lanceur, ...autres];
  const order = participants.map((c) => c.id);
  const battle: BattleState = {
    combatants: participants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const scene = { ...emptyScene('vortex', 24, 24), metresPerTile: 2 } as Scene;
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  const lu = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  return { banc, lu, vortex: () => vortexDe(banc) };
}
const vortexDe = (banc: Banc): BattleZone[] => (banc.getState().battle?.zones ?? []).filter((z) => z.vortex);

/** Lance `sort`, réussi, sans jouer les étapes du vortex ; `drDOption` DR de surplus vont à son option, `effet` est son terme. */
function lancer(banc: Banc, sort: string, drDOption = 0, effet?: string): void {
  const { getState: jeu } = banc;
  jeu().incanterLeSort('lanceur', sort);
  if (effet) jeu().jetRegler('incantation', 'effetAuChoix', effet);
  jeu().jetLancer('incantation');
  jeu().jetImposerLeResultat('incantation', 13);
  expect(jeu().pendingCast?.result).toMatchObject({ cast: true, sl: 7 });
  if (drDOption) jeu().jetRegler('incantation', 'surincantationOption', drDOption);
  jeu().jetValider('incantation');
}

/** Les dés du vortex : son Test (05 réussi, 95 raté), le Tableau de mouvements, les mètres ; les autres sont lancés, Test raté. */
const des = ({ test = 5, direction = 4, metres = 10 }: { test?: number; direction?: number; metres?: number } = {}): PoseDe => (e) => {
  if (e.kind === 'vortexTrajectoire') return test;
  if (e.kind === 'vortexDirection') return direction;
  if (e.kind === 'vortexDistance') return metres;
  return e.table || e.de ? undefined : 95;
};
const vers = (cap: string): ChoisitCle => (e) => (e.kind === 'vortexCap' ? cap : undefined);
const jouer = (banc: Banc, poses = des(), cap = 'E') => draineEtapes(banc.getState, 60, poses, vers(cap));
const passer = (banc: Banc): void => advanceTurn(banc.getState, banc.setState);
/** Repose la main au lanceur au Round `round`, sans jouer le tour des autres. */
const auRound = (banc: Banc, round: number): void => banc.setState({ battle: { ...banc.getState().battle!, round, turn: 0 } });
const perdu = (c: Combatant): number => c.wounds.max - c.wounds.current;

poserLeDataset('spells', (livre) => livre.map((s) => (SORTS.includes(s.id) ? { ...s, cn: 2 } : s)));

describe('Vortex aléatoires : la pose et le premier déplacement', () => {
  it('le vortex naît au contact du lanceur sans le toucher, puis attend son Test (VDM 02 l.80)', () => {
    const { banc, vortex } = ouvrirLeCombat(ennemi('loin', 22, 22));
    lancer(banc, CENDRE);
    expect(avanceEtapeCascade(banc.getState, undefined, vers('E'))).toBe('vortexCap');
    const [v] = vortex();
    expect(v.vortex?.centre).toMatchObject({ x: 13, y: 10 });
    expect(v.tiles).toContainEqual(expect.objectContaining({ x: 11, y: 10 }));
    expect(v.tiles.some((t) => t.x === 10 && t.y === 10)).toBe(false);
    expect(banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor]).toMatchObject({ kind: 'vortexTrajectoire', difficulty: 'accessible' });
  });

  it('Test réussi : 2d10 m dans la direction choisie, chaque cible touchée une fois, le lanceur épargné (VDM 02 l.81)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('proche', 13, 10), ennemi('chemin', 16, 11), ennemi('hors', 10, 16));
    lancer(banc, CENDRE);
    jouer(banc);
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 18, y: 10 });
    // 8 Dégâts, moins le Bonus d'Endurance 2.
    expect([perdu(lu('proche')), perdu(lu('chemin')), perdu(lu('hors')), perdu(lu('lanceur'))]).toEqual([6, 6, 0, 0]);
  });

  it('Test raté : la direction se tire au Tableau et ramène le vortex sur le lanceur (VDM 02 l.81)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('oppose', 6, 10));
    lancer(banc, CENDRE);
    jouer(banc, des({ test: 95, direction: 9 }));
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 8, y: 10 });
    expect([perdu(lu('lanceur')), perdu(lu('oppose'))]).toEqual([6, 6]);
  });

  it('hors de la carte, il disparaît', () => {
    const { banc, vortex } = ouvrirLeCombat(ennemi('loin', 2, 22));
    lancer(banc, CENDRE);
    jouer(banc, des({ metres: 20 }), 'E');
    expect(vortex()).toHaveLength(1);
    auRound(banc, 2);
    passer(banc);
    jouer(banc, des({ direction: 4 }));
    expect(vortex()).toHaveLength(0);
  });

  it('un Sort dissipé n’invoque aucun vortex (LDB 46 l.156)', () => {
    const { banc, vortex } = ouvrirLeCombat(ennemi('loin', 22, 22));
    const { getState: jeu } = banc;
    jeu().incanterLeSort('lanceur', CENDRE);
    jeu().jetLancer('incantation');
    jeu().jetImposerLeResultat('incantation', 13);
    banc.setState({ pendingCast: { ...jeu().pendingCast!, result: { ...jeu().pendingCast!.result!, dispelled: true } } });
    jeu().jetValider('incantation');
    expect([vortex().length, jeu().pendingCascade]).toEqual([0, null]);
  });
});

describe('Vortex aléatoires : les Rounds suivants', () => {
  /** Un vortex de `sort` lancé vers l'est, centré en (18,10) à la fin de son premier déplacement. */
  function pose(sort: string, ...autres: Combatant[]) {
    const c = ouvrirLeCombat(...autres);
    lancer(c.banc, sort);
    jouer(c.banc);
    expect(c.vortex()).toHaveLength(1);
    return c;
  }

  it('il ne se déplace pas de nouveau à la fin du tour où il est né (VDM 02 l.83)', () => {
    const { banc, vortex } = pose(CENDRE, ennemi('loin', 2, 22));
    passer(banc);
    expect(banc.getState().pendingCascade?.participants.some((e) => e.kind === 'vortexDirection') ?? false).toBe(false);
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 18, y: 10 });
  });

  it('à la fin du tour du lanceur, il part à la direction tirée (VDM 02 l.83)', () => {
    const { banc, lu, vortex } = pose(CENDRE, ennemi('sud', 18, 15));
    auRound(banc, 2);
    passer(banc);
    expect(banc.getState().pendingCascade?.participants[0]).toMatchObject({ kind: 'vortexDirection', actorId: 'lanceur' });
    avanceEtapeCascade(banc.getState, des({ direction: 7 }));
    avanceEtapeCascade(banc.getState, des({ metres: 6 }));
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 18, y: 13 });
    expect(perdu(lu('sud'))).toBe(6);
  });

  it.each([[1, 0, 0], [5, 1, 6]])('le Tableau à %i laisse %i vortex et inflige %i à celui qu’il couvre (VDM 02 l.88, l.92)', (de, reste, degats) => {
    const { banc, lu, vortex } = pose(CENDRE, ennemi('loin', 2, 22), ennemi('dedans', 18, 6));
    banc.setState({ battle: { ...banc.getState().battle!, combatants: banc.getState().battle!.combatants.map((c) => (c.id === 'dedans' ? { ...c, pos: { x: 18, y: 11 } } : c)) } });
    auRound(banc, 2);
    passer(banc);
    avanceEtapeCascade(banc.getState, des({ direction: de }));
    expect([vortex().length, perdu(lu('dedans'))]).toEqual([reste, degats]);
  });

  it('il dure les Rounds du Sort, puis se dissipe (VDM 09 l.299)', () => {
    const { banc, vortex } = pose(CENDRE, ennemi('loin', 2, 22));
    let zones = vortex();
    expect(zones[0].rounds).toBe(4);
    for (let i = 0; i < 3; i++) zones = decayZones(zones).zones;
    expect(zones).toHaveLength(1);
    expect(decayZones(zones).zones).toHaveLength(0);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('son lanceur mort, il se déplace encore, à la fin du Round (VDM 02 l.83)', () => {
    const { banc, lu, vortex } = pose(CENDRE, ennemi('loin', 2, 22));
    lu('lanceur').dead = true;
    banc.setState({ battle: { ...banc.getState().battle!, round: 2, turn: 1 } });
    passer(banc);
    expect(banc.getState().pendingCascade?.participants[0]?.kind).toBe('vortexDirection');
    avanceEtapeCascade(banc.getState, des({ direction: 7 }));
    avanceEtapeCascade(banc.getState, des({ metres: 4 }));
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 18, y: 12 });
  });

  it('son lanceur parti de la rencontre, il se dissipe', () => {
    const { banc, vortex } = pose(CENDRE, ennemi('loin', 2, 22), ennemi('autre', 2, 20));
    const battle = banc.getState().battle!;
    banc.setState({ battle: { ...battle, round: 2, turn: 1, order: ['loin', 'autre'], combatants: battle.combatants.filter((c) => c.id !== 'lanceur') } });
    passer(banc);
    expect(vortex()).toHaveLength(0);
  });

  it('rechargé d’une sauvegarde, il reprend son déplacement et touche encore (VDM 02 l.83)', () => {
    const { banc } = pose(CENDRE, ennemi('sud', 18, 15));
    auRound(banc, 2);
    const save = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-23T00:00:00.000Z')), null, banc.getState().catalogue);
    if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
    const autre = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: banc.getState().catalogue });
    autre.setState(save.data);
    passer(autre);
    avanceEtapeCascade(autre.getState, des({ direction: 7 }));
    avanceEtapeCascade(autre.getState, des({ metres: 6 }));
    expect(vortexDe(autre)[0].vortex?.centre).toMatchObject({ x: 18, y: 13 });
    expect(perdu(autre.getState().battle!.combatants.find((c) => c.id === 'sud')!)).toBe(6);
  });

  it('chaque étape d’un vortex revient au siège qui tient son lanceur', () => {
    const { banc } = ouvrirLeCombat(ennemi('loin', 2, 22));
    lancer(banc, CENDRE);
    banc.setState({ net: netDuTest('hote', 0, 'lanceur') });
    const etapes = draineEtapes(banc.getState, 1, des(), vers('E'));
    expect(etapes.map((e) => [e.kind, siegeDe(banc.getState(), e.actorId ?? '')])).toEqual([['vortexCap', 1]]);
  });
});

describe('Vortex aléatoires : la règle, le siège distant, le Contre-sort', () => {
  it('la distance et le Test de trajectoire sont ceux du Tableau, jamais ceux d’un Sort (VDM 02 l.80-83)', () => {
    const { catalogue } = ouvrirLeBanc().getState();
    const effets = (plus: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', vortex: { mouvements: { id: 'vdm-mouvements-du-vortex' }, ...plus } }] } });
    expect(parserSousCatalogue(effetsDeSortSchema, effets({}), catalogue).success).toBe(true);
    expect(parserSousCatalogue(effetsDeSortSchema, effets({ distance: { n: 1, sides: 4 } }), catalogue).success).toBe(false);
  });

  it('le siège distant qui tient le lanceur choisit le cap (VDM 02 l.80)', () => {
    const { banc, vortex } = ouvrirLeCombat(ennemi('loin', 2, 22));
    lancer(banc, CENDRE);
    banc.setState({ net: netDuTest('hote', 0, 'lanceur') });
    const chezLInvite = appliquerLInstantane(JSON.parse(JSON.stringify(instantaneDeLaCoop(banc.getState()))), { ...etatInitialDuJeu(), net: netDuTest('invite', 1, 'lanceur') }).etat;
    const { participants, cursor } = chezLInvite.pendingCascade!;
    expect(participants[cursor]).toMatchObject({ kind: 'vortexCap', actorId: 'lanceur' });
    const joue = (action: string, ...args: unknown[]) => appliquerLIntentionDUnSiege(banc.getState, 1, action, args);
    expect(joue('jetRegler', 'cascade', 'choix', 'S', participants[cursor].id)).toBe('appliquee');
    expect(joue('jetValider', 'cascade')).toBe('appliquee');
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 10, y: 13 });
  });

  it('un Contre-sort qui l’emporte : aucun vortex (LDB 46 l.156)', () => {
    const rival = ennemi('rival', 14, 10, { characteristics: { intelligence: 90, 'force-mentale': 90, endurance: 20 } as never, spells: [CENDRE],
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }] as never });
    const { banc, vortex } = ouvrirLeCombat(rival);
    const { getState: jeu } = banc;
    jeu().incanterLeSort('lanceur', CENDRE);
    jeu().jetLancer('incantation');
    jeu().jetImposerLeResultat('incantation', 13);
    expect(jeu().pendingCast?.result?.cast).toBe(true);
    imposerLesD100(1);
    jeu().jetValider('incantation');
    const poser: PoseDe = (e) => (e.kind === 'contre-sort' ? 1 : undefined);
    expect(avanceEtapeCascade(jeu, poser, () => 'solo')).toBe('declaration-de-contre-sort');
    expect(avanceEtapeCascade(jeu, poser)).toBe('contre-sort');
    expect(jeu().pendingCast?.result?.dispelled).toBe(true);
    jeu().jetValider('incantation');
    expect([jeu().pendingCast, jeu().pendingCascade]).toEqual([null, null]);
    expect(vortex()).toHaveLength(0);
  });
});

describe('Vortex aléatoires : l’IA', () => {
  it('annonce la trajectoire du vortex, jamais un disque sur son lanceur (VDM 02 l.80-81)', () => {
    const { banc } = ouvrirLeCombat(ennemi('sorcier', 4, 10, {
      characteristics: { intelligence: 90, 'force-mentale': 40, endurance: 20 } as never, spells: [CENDRE], movement: 0,
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }] as never,
    }));
    banc.setState({ net: { ...banc.getState().net, gmSeat: undefined }, battle: { ...banc.getState().battle!, turn: 1 } });
    runEnemyAI(banc.getState, banc.setState, 'sorcier');
    const cases = banc.getState().actorAoe?.cases ?? [];
    expect(cases.some((c) => c.x === 4 && c.y === 10)).toBe(false);
    expect([5, 7, 10].map((x) => cases.some((c) => c.x === x && c.y === 10))).toEqual([true, true, true]);
  });

  it('lancé sans siège, le vortex se dirige, se déplace et touche sans rien demander (VDM 02 l.80-81)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('sorcier', 4, 10, {
      characteristics: { intelligence: 50, 'force-mentale': 40, endurance: 20 } as never, spells: SORTS,
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }] as never,
    }));
    banc.setState({ net: { ...banc.getState().net, gmSeat: undefined } });
    expect(tenuParUnHumain(banc.getState(), 'sorcier')).toBe(false);
    const sort = entreeDe('spells', CENDRE, banc.getState().catalogue)!;
    imposerLesD100(5, 50, 50);
    applyCast(banc.getState, banc.setState, lu('sorcier'), [], sort, { cast: true, roll: 13, target: 85, sl: 7, niRequired: 0, isCritical: false, isFumble: false } as never, false);
    expect(draineEtapes(banc.getState).map((e) => [e.kind, e.de?.result !== undefined])).toEqual([['vortexDistance', true]]);
    expect(vortex()[0].vortex?.centre.x).toBeGreaterThan(7);
    expect(perdu(lu('lanceur'))).toBe(6);
  });

  const decision = (heroes: Combatant[], squad: Combatant[]) => {
    const VORTEX = entreeDe('spells', CENDRE, ouvrirLeBanc().getState().catalogue)!;
    const enemy = ennemi('sorcier', 10, 10, { characteristics: { 'force-mentale': 70, endurance: 20 } as never });
    const input: EnemyTurnInput = {
      enemy, heroes, squad, scene: { ...emptyScene('ia', 24, 24), metresPerTile: 2 } as Scene, env: { blocked: new Set() }, movement: 0, manoeuvresSurSoiOffertes: [],
      spells: [{ id: CENDRE, data: VORTEX, range: null, shape: { area: { kind: 'disque', rayon: 2 } }, landProb: () => 1, focusState: 'none', active: false }],
    };
    return chooseEnemyAction(input).kind;
  };
  it('lance le vortex vers les ennemis groupés, jamais quand il couvre d’abord les siens (VDM 02 l.72)', () => {
    const groupe = [heros('a', 15, 10), heros('b', 16, 10), heros('c', 15, 11)];
    expect(decision(groupe, [])).toBe('incantationDeZone');
    const siens = [[7, 10], [13, 10], [10, 7], [10, 13], [7, 7], [13, 13], [7, 13], [13, 7]].map(([x, y], i) => ennemi(`allie-${i}`, x, y));
    expect(decision([heros('seul', 22, 22)], siens)).not.toBe('incantationDeZone');
  });
});

describe('Vortex aléatoires : les cinq Sorts', () => {
  it('Globe doré de Gehenna : une cible balayée qui rate sa Force Mentale est statufiée (VDM 05 l.387)', () => {
    const { banc, lu } = ouvrirLeCombat(ennemi('statue', 15, 10), ennemi('hors', 10, 16));
    lancer(banc, GLOBE);
    jouer(banc);
    expect([lu('statue'), lu('hors')].map((c) => c.activeEffects?.some((e) => e.source?.kind === 'sort' && e.source.id === GLOBE) ?? false)).toEqual([true, false]);
  });

  it('Tornade de Thorsen : Projectile magique +8, puis projection et À Terre (VDM 07 l.491)', () => {
    const { banc, lu } = ouvrirLeCombat(ennemi('balaye', 15, 10, { wounds: blessuresDeBase(60) }));
    lancer(banc, TORNADE);
    const etapes = jouer(banc);
    // 8 + BFM 4 + 7 DR, moins le Bonus d'Endurance 2.
    expect(perdu(lu('balaye'))).toBe(17);
    expect(etapes.some((e) => e.table?.tableId === 'vdm-projection-de-la-tornade-de-thorsen')).toBe(true);
    expect(lu('balaye').conditions.map((c) => c.id)).toContain('a-terre');
  });

  it('Cendre et poussière : la Suffocation tient ceux qui sont dedans, plus après (VDM 09 l.301)', () => {
    const { banc, lu } = ouvrirLeCombat(ennemi('etouffe', 18, 11, { wounds: blessuresDeBase(60) }), ennemi('dehors', 2, 22));
    lancer(banc, CENDRE);
    jouer(banc);
    const finDuRound = (): void => { runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} } as never); };
    const avant = perdu(lu('etouffe'));
    finDuRound();
    expect([perdu(lu('etouffe')) - avant, perdu(lu('dehors'))]).toEqual([1, 0]);
    finDuRound();
    expect(perdu(lu('etouffe')) - avant).toBe(2);
    lu('etouffe').pos = { x: 2, y: 2 };
    finDuRound();
    expect([perdu(lu('etouffe')) - avant, manqueDAir(lu('etouffe'))]).toEqual([2, false]);
  });

  it.each([[0, []], [4, [['peur', 2]]]])('Cendre et poussière : %i DR à l’option, ceux que couvre le nuage subissent %j (VDM 09 l.303)', (dr, attendu) => {
    const { banc, lu } = ouvrirLeCombat(ennemi('bord', 15, 12, { wounds: blessuresDeBase(60) }), ennemi('hors', 10, 16));
    lancer(banc, CENDRE, dr);
    jouer(banc);
    expect([lu('bord'), lu('hors')].map((c) => (c.psychState ?? []).map((p) => [p.type, p.indice]))).toEqual([attendu, []]);
  });

  it.each([[0, false], [4, true]])('Cendre et poussière : %i DR à l’option, la porte que balaie le Soleil violet s’effondre : %s (VDM 09 l.303)', (dr, tombe) => {
    const { banc, lu } = ouvrirLeCombat(ennemi('loin', 2, 22));
    const { catalogue } = banc.getState();
    const mur = (x: number, y: number) => ({ x, y, side: 'E' as const, structure: 'porte-blindee' });
    const walls = [mur(14, 10), mur(14, 12)];
    const structures = walls.map((w) => {
      const c = structureCombatant(entreeDe('structures', 'porte-blindee', catalogue)!, `structure-${w.x}-${w.y}`, catalogue);
      return Object.assign(c, { pos: { x: w.x, y: w.y }, structureEdge: { x: w.x, y: w.y, side: w.side, z: 0 } });
    });
    const s = banc.getState();
    banc.setState({ scene: { ...s.scene!, walls } as Scene, battle: { ...s.battle!, combatants: [...s.battle!.combatants, ...structures] } });
    lancer(banc, CENDRE, dr);
    jouer(banc);
    expect(walls.map((w) => structureIsDown(banc.getState().scene!, w))).toEqual([tombe, false]);
    expect(lu('structure-14-10') === undefined).toBe(tombe);
  });

  it.each([[0, false], [4, true]])('Cendre et poussière : %i DR à l’option, le Soleil violet tue au centre : %s (VDM 09 l.303)', (dr, meurt) => {
    const { banc, lu } = ouvrirLeCombat(ennemi('centre', 15, 10, { wounds: blessuresDeBase(60) }), ennemi('bord', 15, 12, { wounds: blessuresDeBase(60) }));
    lancer(banc, CENDRE, dr);
    jouer(banc);
    expect(perdu(lu('bord'))).toBe(6);
    expect([lu('centre').dead ?? false, lu('bord').dead ?? false]).toEqual([meurt, false]);
  });

  it('Tempête de magma : Projectile +12 et 2 En flammes ; 4 DR et 8 m, deux petits vortex d’un déplacement (VDM 10 l.540-542)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('balaye', 15, 10, { wounds: blessuresDeBase(90) }));
    lancer(banc, MAGMA, 4);
    const etapes = jouer(banc, des({ metres: 8, direction: 9 }));
    expect(etapes.filter((e) => e.kind === 'vortexDirection')).toHaveLength(2);
    expect(vortex()).toHaveLength(1);
    // 12 + 4 + 7 - 2 du grand, puis 4 + 4 + 7 - 2 de chaque petit, qui revient à l'ouest.
    expect(perdu(lu('balaye'))).toBe(21 + 2 * 13);
    // 2, puis 1 par petit vortex, et l'attribut du Domaine du Feu à chacune des trois touches.
    expect(lu('balaye').conditions.find((c) => c.id === 'en-flammes')?.value).toBe(2 + 2 + 3);
  });

  it('Tempête de magma : au-delà de 8 m, aucun petit vortex (VDM 10 l.542)', () => {
    const { banc } = ouvrirLeCombat(ennemi('loin', 2, 22));
    lancer(banc, MAGMA, 4);
    expect(jouer(banc, des({ metres: 9 })).map((e) => e.kind)).toEqual(['vortexCap', 'vortexTrajectoire', 'vortexDistance']);
  });

  it('Que soufflent les Quatre Vents ! : quatre vortex d’un déplacement, qui repoussent et mettent À Terre sans Dégâts (VDM 07 l.465)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('balaye', 14, 10));
    lancer(banc, VENTS, 0, 'vortex');
    const caps = ['E', 'N', 'S', 'O'];
    const etapes = draineEtapes(banc.getState, 60, des(), (e) => (e.kind === 'vortexCap' ? caps.shift() : undefined));
    expect(etapes.filter((e) => e.kind === 'vortexCap')).toHaveLength(4);
    expect(vortex()).toHaveLength(0);
    expect(lu('balaye').pos).toMatchObject({ x: 16, y: 10 });
    expect([perdu(lu('balaye')), lu('balaye').conditions.map((c) => c.id)]).toEqual([0, ['a-terre']]);
  });

  /** Désigne `ids` tour à tour, puis passe ; rend les cibles offertes à chaque étape. */
  const designer = (banc: Banc, ...ids: string[]): string[][] => {
    const etapes = draineEtapes(banc.getState, 60, des(), (e) => (e.kind === 'cibleRepartie' ? ids.shift() ?? 'passer' : undefined));
    return etapes.filter((e) => e.kind === 'cibleRepartie').map((e) => (e.options ?? []).map((o) => o.key));
  };

  it('Que soufflent les Quatre Vents ! : quatre groupes, chacun repoussé et À Terre, une fois chacun (VDM 07 l.465)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(
      ennemi('n1', 10, 5), ennemi('n2', 11, 5), ennemi('n3', 12, 5), ennemi('s', 10, 15), ennemi('e', 15, 10), ennemi('o', 5, 10), ennemi('reste', 15, 15), ennemi('loin', 10, 34));
    lancer(banc, VENTS, 0, 'groupes');
    const offertes = designer(banc, 'n2', 's', 'e', 'o');
    expect(vortex()).toHaveLength(0);
    expect(offertes).toHaveLength(4);
    expect(offertes[0]).toEqual(['n1', 'n2', 'n3', 's', 'e', 'o', 'reste', 'passer']);
    expect(offertes[1]).toEqual(['s', 'e', 'o', 'reste', 'passer']);
    expect(['n1', 's', 'e', 'o'].map((id) => { const { x, y } = lu(id).pos!; return [x, y]; })).toEqual([[10, 3], [10, 17], [17, 10], [3, 10]]);
    expect(['n1', 'n2', 'n3', 's', 'e', 'o', 'reste'].map((id) => lu(id).conditions.filter((c) => c.id === 'a-terre').length)).toEqual([1, 1, 1, 1, 1, 1, 0]);
  });

  it('Que soufflent les Quatre Vents ! : couvert par deux groupes, repoussé une seule fois, l’option comprise (VDM 07 l.465)', () => {
    const { banc, lu } = ouvrirLeCombat(ennemi('a', 10, 6), ennemi('milieu', 11, 6), ennemi('b', 12, 6));
    lancer(banc, VENTS, 2, 'groupes');
    designer(banc, 'a', 'b');
    // BFM 4 m, et 4 m pour +2 DR : quatre cases de 2 m.
    expect(lu('milieu').pos).toMatchObject({ y: 2 });
    expect(lu('b').conditions.filter((c) => c.id === 'a-terre')).toHaveLength(1);
  });

  it('Que soufflent les Quatre Vents ! : l’IA prend le terme qui vaut le plus (VDM 07 l.465)', () => {
    const joues = (...places: [number, number][]) => {
      const cibles = places.map(([x, y], i) => heros(`h${i}`, x, y));
      const { banc, lu } = ouvrirLeCombat(ennemi('sorcier', 12, 12, { characteristics: { intelligence: 50, 'force-mentale': 40, endurance: 20 } as never, spells: SORTS,
        skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }] as never }), ...cibles);
      banc.setState({ net: { ...banc.getState().net, gmSeat: undefined } });
      banc.getState().battle!.combatants.find((c) => c.id === 'lanceur')!.pos = { x: 0, y: 23 };
      castZoneSpell(banc.getState, banc.setState, lu('sorcier'), VENTS);
      return banc.getState().pendingCast?.effetAuChoix;
    };
    expect(joues([12, 2], [22, 12], [2, 12], [12, 22])).toBe('groupes');
    expect(joues([14, 12], [15, 12], [16, 12], [17, 12], [18, 12], [19, 12], [20, 12])).toBe('vortex');
  });
});
