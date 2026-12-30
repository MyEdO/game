/** Les Vortex aléatoires et leurs cinq Sorts, joués depuis le livre. VDM 10 l.70-97 */
import { describe, expect, it } from 'vitest';
import { findSpellById } from '../data';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { crochetDePoussee } from './combat/poussee';
import { runEnemyAI } from './combat/tourDeLIA';
import { toucherLesCouverts } from './combat/sortSurCible';
import { castZoneSpell } from './combat/incantation';
import { poserLeRecul } from './combat/coup';
import { applyZoneCrossings, displaceSmaller, reculPerturbant } from './combatPlacement';
import { fireRoundStartTriggers } from './combat/roundHooks';
import { catalogueDuDestin } from './destin.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { netDuTest } from './contre-sort.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { lireSave, snapshotSave } from './persistance/save';
import { type BattleState } from './etatDeBataille';
import { runCombatHooks } from './combatHooks';
import { structureCombatant } from '../engine/structures';
import { manqueDAir } from '../engine/suffocation';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { bus, EVT } from './bus';
import { siegeDe, tenuParUnHumain } from './sieges';
import { touchActors } from './combatOrParty';
import { chooseEnemyAction } from './monde/ai';
import type { EnemyTurnInput } from './monde/ai/contrat';
import { decayZones, type BattleZone } from './monde/zones';
import { structureIsDown, wallBetween, type Scene } from './monde/scene';
import { rayonDuCorps } from './monde/footprint';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { PASSE } from './laissezPasser.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const GLOBE = 'globe-dore-de-gehenna';
const TORNADE = 'tornade-de-thorsen';
const CENDRE = 'cendre-et-poussiere';
const MAGMA = 'tempete-de-magma';
const VENTS = 'que-soufflent-les-quatre-vents';
const SORTS = [GLOBE, TORNADE, CENDRE, MAGMA, VENTS];

/** Le lanceur en (10,10), BFM 4 : sa Zone d'Effet a 8 m de diamètre, un rayon de 2 cases à 2 m. */
const heros = (id: string, x: number, y: number): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', pos: { x, y }, characteristics: { intelligence: 50, 'force-mentale': 40, endurance: 20 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], spells: SORTS,
});
const ennemi = (id: string, x: number, y: number, champs: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y }, characteristics: { endurance: 20, 'force-mentale': 20 }, ...champs });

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
  if (effet) jeu().jetRegler('cascade', 'effetAuChoix', effet, idDeLIncantation(jeu()));
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true, sl: 7 });
  if (drDOption) jeu().jetRegler('cascade', 'surincantationOption', drDOption, idDeLIncantation(jeu()));
  jeu().jetValider('cascade');
  const suite = jeu().pendingCascade;
  if (suite?.participants[suite.cursor].kind === 'deDuSort') { // VDM 33 l.72
    avanceEtapeCascade(jeu);
    jeu().jetValider('cascade');
  }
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

/** Trait de sauvegarde de fixture « 1d10 ≥ Indice ». LDB 85 l.98 */
const SAUVEGARDE = idDeFixture('trait', 'sauvegarde-du-vortex');
poserLeDataset('traits', (livre) => [...livre,
  { id: SAUVEGARDE, type: 'traits', label: 'Sauvegarde de fixture', desc: '', indice: { label: 'Indice' }, source: { book: 'livre-de-base', page: 1 }, capabilities: { wardSave: true } },
] as never);
poserLeDataset('spells', (livre) => livre.map((s) => (SORTS.includes(s.id) ? { ...s, cn: 2 } : s)));

describe('Vortex aléatoires : la pose et le premier déplacement', () => {
  it('le vortex naît au contact du lanceur sans le toucher, puis attend son Test (VDM 10 l.78)', () => {
    const { banc, vortex } = ouvrirLeCombat(ennemi('loin', 22, 22));
    lancer(banc, CENDRE);
    expect(avanceEtapeCascade(banc.getState, undefined, vers('E'))).toBe('vortexCap');
    const [v] = vortex();
    expect(v.vortex?.centre).toMatchObject({ x: 13, y: 10 });
    expect(v.tiles).toContainEqual(expect.objectContaining({ x: 11, y: 10 }));
    expect(v.tiles.some((t) => t.x === 10 && t.y === 10)).toBe(false);
    expect(banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor]).toMatchObject({ kind: 'vortexTrajectoire', difficulty: 'accessible' });
  });

  it('Test réussi : 2d10 m dans la direction choisie, chaque cible touchée une fois, le lanceur épargné (VDM 10 l.79)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('proche', 13, 10), ennemi('chemin', 16, 11), ennemi('hors', 10, 16));
    lancer(banc, CENDRE);
    const domaines: unknown[] = [];
    const off = bus.on(EVT.ANIM_AOE, (z) => { domaines.push(z.domaine); });
    jouer(banc);
    off();
    expect(domaines, 'son passage se peint au Domaine du Sort').toEqual([entreeDe('spells', CENDRE, banc.getState().catalogue)!.domain!.id]);
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 18, y: 10 });
    // 8 Dégâts, moins le Bonus d'Endurance 2.
    expect([perdu(lu('proche')), perdu(lu('chemin')), perdu(lu('hors')), perdu(lu('lanceur'))]).toEqual([6, 6, 0, 0]);
  });

  it('Test raté : la direction se tire au Tableau et ramène le vortex sur le lanceur (VDM 10 l.79)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('oppose', 6, 10));
    lancer(banc, CENDRE);
    jouer(banc, des({ test: 95, direction: 9 }));
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 8, y: 10 });
    expect([perdu(lu('lanceur')), perdu(lu('oppose'))]).toEqual([6, 6]);
  });

  it('sur une scène sans cases, il avance de sa distance exacte et touche ce que sa bande couvre (LDB 15 l.12 ; VDM 10 l.78-79)', () => {
    const cote = Math.SQRT1_2;
    /** Le point à `avant` unités du lanceur vers le nord-est, à `ecart` de l'axe. */
    const aLAxe = (avant: number, ecart: number) => [10 + (avant + ecart) * cote, 10 - (avant - ecart) * cote] as const;
    const depart = 2 + rayonDuCorps({}, 2) / 2;
    const entreDeuxPas = depart + 1.5;
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('dedans', ...aLAxe(entreDeuxPas, 1.97)), ennemi('dehors', ...aLAxe(entreDeuxPas, 2.03)));
    banc.setState({ scene: { ...banc.getState().scene!, deplacement: 'libre' } });
    lancer(banc, CENDRE);
    jouer(banc, des({ metres: 9 }), 'NE');
    const { centre } = vortex()[0].vortex!;
    expect(Math.hypot(centre.x - 10, centre.y - 10)).toBeCloseTo(depart + 4.5);
    expect(centre.x - 10).toBeCloseTo(10 - centre.y);
    expect([perdu(lu('dedans')), perdu(lu('dehors')), perdu(lu('lanceur'))]).toEqual([6, 0, 0]);
  });

  it.each([undefined, 'libre' as const])('hors de la carte, il disparaît (déplacement : %s)', (deplacement) => {
    const { banc, vortex } = ouvrirLeCombat(ennemi('loin', 2, 22));
    banc.setState({ scene: { ...banc.getState().scene!, ...(deplacement ? { deplacement } : {}) } });
    lancer(banc, CENDRE);
    jouer(banc, des({ metres: 20 }), 'E');
    expect(vortex()).toHaveLength(1);
    auRound(banc, 2);
    passer(banc);
    jouer(banc, des({ direction: 4 }));
    expect(vortex()).toHaveLength(0);
  });

  it('un Sort dissipé n’invoque aucun vortex (LDB 46 l.159)', () => {
    const { banc, vortex } = ouvrirLeCombat(ennemi('loin', 22, 22));
    const { getState: jeu } = banc;
    jeu().incanterLeSort('lanceur', CENDRE);
    jeterLIncantation(jeu());
    jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
    reglerLIncantation(banc.setState, (pc) => ({ result: { ...pc.result!, dispelled: true } }));
    jeu().jetValider('cascade');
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

  it('il ne se déplace pas de nouveau à la fin du tour où il est né (VDM 10 l.82)', () => {
    const { banc, vortex } = pose(CENDRE, ennemi('loin', 2, 22));
    passer(banc);
    expect(banc.getState().pendingCascade?.participants.some((e) => e.kind === 'vortexDirection') ?? false).toBe(false);
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 18, y: 10 });
  });

  it('à la fin du tour du lanceur, il part à la direction tirée (VDM 10 l.82)', () => {
    const { banc, lu, vortex } = pose(CENDRE, ennemi('sud', 18, 15));
    auRound(banc, 2);
    passer(banc);
    expect(banc.getState().pendingCascade?.participants[0]).toMatchObject({ kind: 'vortexDirection', actorId: 'lanceur' });
    avanceEtapeCascade(banc.getState, des({ direction: 7 }));
    avanceEtapeCascade(banc.getState, des({ metres: 6 }));
    expect(vortex()[0].vortex?.centre).toMatchObject({ x: 18, y: 13 });
    expect(perdu(lu('sud'))).toBe(6);
  });

  it.each([[1, 0, 0], [5, 1, 6]])('le Tableau à %i laisse %i vortex et inflige %i à celui qu’il couvre (VDM 10 l.88, l.92)', (de, reste, degats) => {
    const { banc, lu, vortex } = pose(CENDRE, ennemi('loin', 2, 22), ennemi('dedans', 18, 6));
    banc.setState({ battle: { ...banc.getState().battle!, combatants: banc.getState().battle!.combatants.map((c) => (c.id === 'dedans' ? { ...c, pos: { x: 18, y: 11 } } : c)) } });
    auRound(banc, 2);
    passer(banc);
    avanceEtapeCascade(banc.getState, des({ direction: de }));
    expect([vortex().length, perdu(lu('dedans'))]).toEqual([reste, degats]);
  });

  it('il dure les Rounds du Sort, puis se dissipe (VDM 57 l.62)', () => {
    const { banc, vortex } = pose(CENDRE, ennemi('loin', 2, 22));
    let zones = vortex();
    expect(zones[0].duration).toEqual({ scale: 'rounds', left: 4 });
    for (let i = 0; i < 3; i++) zones = decayZones(zones, 0).zones;
    expect(zones).toHaveLength(1);
    expect(decayZones(zones, 0).zones).toHaveLength(0);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('son lanceur mort, il se déplace encore, à la fin du Round (VDM 10 l.82)', () => {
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

  it('rechargé d’une sauvegarde, il reprend son déplacement et touche encore (VDM 10 l.82)', () => {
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
  it('la distance et le Test de trajectoire sont ceux du Tableau, jamais ceux d’un Sort (VDM 10 l.78-82)', () => {
    const { catalogue } = ouvrirLeBanc().getState();
    const effets = (plus: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', vortex: { mouvements: { id: 'vdm-mouvements-du-vortex' }, ...plus } }] } });
    expect(parserSousCatalogue(effetsDeSortSchema, effets({}), catalogue).success).toBe(true);
    expect(parserSousCatalogue(effetsDeSortSchema, effets({ distance: { n: 1, sides: 4 } }), catalogue).success).toBe(false);
  });

  it('le siège distant qui tient le lanceur choisit le cap (VDM 10 l.78)', () => {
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

  it('un Contre-sort qui l’emporte : aucun vortex (LDB 46 l.159)', () => {
    const rival = ennemi('rival', 14, 10, { characteristics: { intelligence: 90, 'force-mentale': 90, endurance: 20 } as never, spells: [CENDRE],
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }] as never });
    const { banc, vortex } = ouvrirLeCombat(rival);
    const { getState: jeu } = banc;
    jeu().incanterLeSort('lanceur', CENDRE);
    jeterLIncantation(jeu());
    jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
    expect(incantationEnCours(jeu())?.result?.cast).toBe(true);
    imposerLesD100(1);
    jeu().jetValider('cascade');
    const poser: PoseDe = (e) => (e.kind === 'contre-sort' ? 1 : undefined);
    expect(avanceEtapeCascade(jeu, poser, () => 'solo')).toBe('declaration-de-contre-sort');
    expect(avanceEtapeCascade(jeu, poser)).toBe('contre-sort');
    expect(incantationEnCours(jeu())?.result?.dispelled).toBe(true);
    jeu().jetValider('cascade');
    expect([incantationEnCours(jeu()), jeu().pendingCascade]).toEqual([null, null]);
    expect(vortex()).toHaveLength(0);
  });
});

describe('Vortex aléatoires : l’IA', () => {
  it('annonce la trajectoire du vortex, jamais un disque sur son lanceur (VDM 10 l.78-79)', () => {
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

  it('lancé sans siège, le vortex se dirige, se déplace et touche sans rien demander (VDM 10 l.78-79)', () => {
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('sorcier', 4, 10, {
      characteristics: { intelligence: 50, 'force-mentale': 40, endurance: 20 } as never, spells: SORTS,
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }] as never,
    }));
    banc.setState({ net: { ...banc.getState().net, gmSeat: undefined } });
    expect(tenuParUnHumain(banc.getState(), 'sorcier')).toBe(false);
    const sort = entreeDe('spells', CENDRE, banc.getState().catalogue)!;
    imposerLesD100(5, 50, 50);
    applyCast(banc.getState, banc.setState, PASSE, lu('sorcier'), [], sort, { cast: true, roll: 13, target: 85, sl: 7, niRequired: 0, isCritical: false, isFumble: false } as never, false);
    expect(draineEtapes(banc.getState).map((e) => [e.kind, e.de?.result !== undefined])).toEqual([['vortexTrajectoire', false]]);
    expect(vortex()[0].vortex?.centre.x).toBeGreaterThan(7);
    expect(perdu(lu('lanceur'))).toBe(6);
  });

  const decision = (heroes: Combatant[], squad: Combatant[]) => {
    const VORTEX = entreeDe('spells', CENDRE, ouvrirLeBanc().getState().catalogue)!;
    const enemy = ennemi('sorcier', 10, 10, { characteristics: { 'force-mentale': 70, endurance: 20 } as never });
    const input: EnemyTurnInput = {
      enemy, heroes, squad, scene: { ...emptyScene('ia', 24, 24), metresPerTile: 2 } as Scene, env: { blocked: new Set() }, movement: 0, manoeuvresSurSoiOffertes: [],
      spells: [{ id: CENDRE, data: VORTEX, range: null, shape: { area: { kind: 'disque', rayon: 2 } }, landProb: () => 1, focusState: 'none' }],
    };
    return chooseEnemyAction(input).kind;
  };
  it('lance le vortex vers les ennemis groupés, jamais quand il couvre d’abord les siens (VDM 10 l.72)', () => {
    const groupe = [heros('a', 15, 10), heros('b', 16, 10), heros('c', 15, 11)];
    expect(decision(groupe, [])).toBe('incantationDeZone');
    const siens = [[7, 10], [13, 10], [10, 7], [10, 13], [7, 7], [13, 13], [7, 13], [13, 7]].map(([x, y], i) => ennemi(`allie-${i}`, x, y));
    expect(decision([heros('seul', 22, 22)], siens)).not.toBe('incantationDeZone');
  });
});

describe('Vortex aléatoires : les cinq Sorts', () => {
  it('Globe doré de Gehenna : une cible balayée qui rate sa Force Mentale est statufiée (VDM 33 l.155)', () => {
    const { banc, lu } = ouvrirLeCombat(ennemi('statue', 15, 10), ennemi('hors', 10, 16));
    lancer(banc, GLOBE);
    jouer(banc);
    expect([lu('statue'), lu('hors')].map((c) => c.activeEffects?.some((e) => e.source?.kind === 'sort' && e.source.id === GLOBE) ?? false)).toEqual([true, false]);
  });

  it('Tornade de Thorsen : Projectile magique +8, puis projection et À Terre (VDM 45 l.256)', () => {
    const { banc, lu } = ouvrirLeCombat(ennemi('balaye', 15, 10, { wounds: blessuresDeBase(60) }));
    lancer(banc, TORNADE);
    const etapes = jouer(banc);
    // 8 + BFM 4 + 7 DR, moins le Bonus d'Endurance 2.
    expect(perdu(lu('balaye'))).toBe(17);
    expect(etapes.some((e) => e.table?.tableId === 'vdm-projection-de-la-tornade-de-thorsen')).toBe(true);
    expect(lu('balaye').conditions.map((c) => c.id)).toContain('a-terre');
  });

  it('Cendre et poussière : la Suffocation tient ceux qui sont dedans, plus après (VDM 57 l.64)', () => {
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
    banc.setState(touchActors(banc.getState()));
    finDuRound();
    expect([perdu(lu('etouffe')) - avant, manqueDAir(lu('etouffe'))]).toEqual([2, false]);
  });

  it.each([[0, []], [4, [['peur', 2]]]])('Cendre et poussière : %i DR à l’option, à la fin du Round ceux qui voient le Soleil, sous le nuage ou non, subissent %j (VDM 57 l.66)', (dr, attendu) => {
    const { banc, lu } = ouvrirLeCombat(ennemi('bord', 15, 12, { wounds: blessuresDeBase(60) }), ennemi('hors', 10, 16));
    lancer(banc, CENDRE, dr);
    jouer(banc);
    const peurs = () => [lu('bord'), lu('hors')].map((c) => (c.psychState ?? []).map((p) => [p.type, p.indice]));
    expect(peurs()).toEqual([[], []]);
    runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} } as never);
    expect(peurs()).toEqual([attendu, attendu]);
  });

  it.each([[0, false], [4, true]])('Cendre et poussière : %i DR à l’option, la porte que balaie le Soleil violet s’effondre : %s (VDM 57 l.66)', (dr, tombe) => {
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

  it.each([[0, false], [4, true]])('Cendre et poussière : %i DR à l’option, un mur nu et une porte nue que touche le Soleil violet se consument : %s (VDM 57 l.66)', (dr, tombe) => {
    const { banc } = ouvrirLeCombat(ennemi('loin', 2, 22));
    const walls = [{ x: 14, y: 10, side: 'E' as const }, { x: 16, y: 10, side: 'E' as const, door: true, closed: true }, { x: 14, y: 12, side: 'E' as const }];
    banc.setState({ scene: { ...banc.getState().scene!, walls } as Scene });
    const barre = () => walls.map((w) => wallBetween(banc.getState().scene!, w.x, w.y, w.x + 1, w.y));
    expect(barre()).toEqual([true, true, true]);
    lancer(banc, CENDRE, dr);
    jouer(banc);
    expect(barre()).toEqual([!tombe, !tombe, true]);
    expect(banc.getState().scene!.walls).toEqual(walls);
    expect(banc.getState().battle!.log.filter((e) => e.entree.sorte === 'effondrementDeStructure')).toHaveLength(tombe ? 2 : 0);
    expect(banc.getState().battle!.combatants.map((c) => c.id)).toEqual(['lanceur', 'loin']);
    const save = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-23T00:00:00.000Z')), null, banc.getState().catalogue);
    if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
    expect(walls.map((w) => structureIsDown(save.data.scene!, w))).toEqual([tombe, tombe, false]);
  });

  it.each([
    ['un Fabriqué, dont le Test est réussi d’office (LDB 85 l.142)', { traits: [{ id: 'fabrique' }] }, 0, false],
    ['une créature sans Force Mentale ni ce Trait', {}, 1, true],
  ] as const)('Cendre et poussière : au centre du Soleil violet, %s (VDM 57 l.66)', (_nom, champs, tests, meurt) => {
    const { banc, lu } = ouvrirLeCombat(ennemi('centre', 15, 10, { wounds: blessuresDeBase(60), characteristics: { endurance: 20, force: 30, 'force-mentale': 0 } as never, ...champs } as Partial<Combatant>));
    lancer(banc, CENDRE, 4);
    const etapes = jouer(banc);
    expect(etapes.filter((e) => e.kind === 'testDeclenche')).toHaveLength(tests);
    expect([perdu(lu('centre')) > 0, lu('centre').dead ?? false]).toEqual([true, meurt]);
  });

  it.each([[0, false], [4, true]])('Cendre et poussière : %i DR à l’option, le Soleil violet tue au centre : %s (VDM 57 l.66)', (dr, meurt) => {
    const { banc, lu } = ouvrirLeCombat(ennemi('centre', 15, 10, { wounds: blessuresDeBase(60) }), ennemi('bord', 15, 12, { wounds: blessuresDeBase(60) }));
    lancer(banc, CENDRE, dr);
    jouer(banc);
    expect(perdu(lu('bord'))).toBe(6);
    expect([lu('centre').dead ?? false, lu('bord').dead ?? false]).toEqual([meurt, false]);
  });

  it('Tempête de magma : Projectile +12 et 2 En flammes ; 4 DR et 8 m, deux petits vortex d’un déplacement (VDM 63 l.289-291)', () => {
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

  it('Tempête de magma : au-delà de 8 m, aucun petit vortex (VDM 63 l.291)', () => {
    const { banc } = ouvrirLeCombat(ennemi('loin', 2, 22));
    lancer(banc, MAGMA, 4);
    expect(jouer(banc, des({ metres: 9 })).map((e) => e.kind)).toEqual(['vortexCap', 'vortexTrajectoire', 'vortexDistance']);
  });

  it('Que soufflent les Quatre Vents ! : quatre vortex d’un déplacement, qui repoussent et mettent À Terre sans Dégâts (VDM 45 l.230)', () => {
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

  it('Que soufflent les Quatre Vents ! : quatre groupes, chacun repoussé et À Terre, une fois chacun (VDM 45 l.230)', () => {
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

  it('Que soufflent les Quatre Vents ! : couvert par deux groupes, repoussé une seule fois, l’option comprise (VDM 45 l.230)', () => {
    const { banc, lu } = ouvrirLeCombat(ennemi('a', 10, 6), ennemi('milieu', 11, 6), ennemi('b', 12, 6));
    lancer(banc, VENTS, 2, 'groupes');
    designer(banc, 'a', 'b');
    // BFM 4 m, et 4 m pour +2 DR : quatre cases de 2 m.
    expect(lu('milieu').pos).toMatchObject({ y: 2 });
    expect(lu('b').conditions.filter((c) => c.id === 'a-terre')).toHaveLength(1);
  });

  it('Que soufflent les Quatre Vents ! : l’IA prend le terme qui vaut le plus (VDM 45 l.230)', () => {
    const joues = (...places: [number, number][]) => {
      const cibles = places.map(([x, y], i) => heros(`h${i}`, x, y));
      const { banc, lu } = ouvrirLeCombat(ennemi('sorcier', 12, 12, { characteristics: { intelligence: 50, 'force-mentale': 40, endurance: 20 } as never, spells: SORTS,
        skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }] as never }), ...cibles);
      banc.setState({ net: { ...banc.getState().net, gmSeat: undefined } });
      banc.getState().battle!.combatants.find((c) => c.id === 'lanceur')!.pos = { x: 0, y: 23 };
      castZoneSpell(banc.getState, banc.setState, lu('sorcier'), VENTS, null);
      return incantationEnCours(banc.getState())?.effetAuChoix;
    };
    expect(joues([12, 2], [22, 12], [2, 12], [12, 22])).toBe('groupes');
    expect(joues([14, 12], [15, 12], [16, 12], [17, 12], [18, 12], [19, 12], [20, 12])).toBe('vortex');
  });
});

describe('Vortex aléatoires : le cœur suit le sort de la touche (CRB 025 l.25)', () => {
  /** Au cœur 5e, un héros à Destin au centre du nuage, le Soleil violet invoqué ; rend la main à sa fenêtre de Destin. */
  function sousLeSoleil() {
    const c = ouvrirLeCombat({ ...heros('h2', 15, 10), fate: 2, wounds: blessuresDeBase(60) } as Combatant, ennemi('loin', 2, 22));
    c.banc.setState({ catalogue: catalogueDuDestin('5e') });
    lancer(c.banc, CENDRE, 4);
    const etapes = jouer(c.banc).map((e) => e.kind);
    expect(c.banc.getState().pendingFateSave).toMatchObject({ heroId: 'h2', source: 'avantLesDegats' });
    return { ...c, etapes };
  }

  it('la fenêtre de Destin ouverte, le cœur attend : ni Test ni mort', () => {
    const { banc, lu, etapes } = sousLeSoleil();
    expect(etapes).toEqual(['vortexCap', 'vortexTrajectoire', 'vortexDistance']);
    expect([banc.getState().pendingCascade, banc.getState().fateSaveQueue, lu('h2').dead ?? false, perdu(lu('h2'))]).toEqual([null, [], false, 0]);
  });

  it('le Sort nié, le cœur ne frappe pas', () => {
    const { banc, lu } = sousLeSoleil();
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    jouer(banc);
    expect([lu('h2').dead ?? false, perdu(lu('h2')), lu('h2').fate, lu('h2').psychState ?? []]).toEqual([false, 0, 1, []]);
  });

  it('le Destin gardé, le cœur frappe une fois après les Dégâts, et le Destin sauve de la mort', () => {
    const { banc, lu } = sousLeSoleil();
    banc.getState().fenetreChoisir('destin', 'issue', 'accepter');
    const etapes = jouer(banc);
    expect(banc.getState().pendingFateSave, 'la mort du cœur offre le Destin').toMatchObject({ heroId: 'h2' });
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    expect(perdu(lu('h2'))).toBe(6);
    expect(etapes.filter((e) => e.kind === 'testDeclenche')).toHaveLength(1);
    expect([lu('h2').exitReason, lu('h2').fate]).toEqual(['destin', 1]);
  });

  /** Le Projectile d'un vortex à cœur, qui aveugle, touche `cible` hors de toute pose. */
  function projectileACoeur(cible: Combatant, critWound = false) {
    const c = ouvrirLeCombat(cible, ennemi('loin', 2, 22));
    lancer(c.banc, TORNADE);
    jouer(c.banc, des({ metres: 4 }), 'O');
    const { lancer: lance } = c.vortex()[0].vortex!;
    const coeur = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'aveugle' } }] } } as never;
    toucherLesCouverts(c.banc.getState, c.banc.setState, c.lu('lanceur'), { ...lance, critWound, spell: { ...lance.spell, effects: undefined } as never }, [c.lu(cible.id)], { effets: coeur, cibles: [c.lu(cible.id)] });
    return { ...c, aveugle: () => c.lu(cible.id).conditions.some((e) => e.id === 'aveugle') };
  }

  it.each([[1, false], [11, true]])('un Projectile attend la sauvegarde d’Indice %i, puis son cœur frappe : %s (LDB 85 l.98)', (indice, frappe) => {
    const { banc, aveugle } = projectileACoeur(ennemi('sauf', 18, 10, { wounds: blessuresDeBase(90), traits: [{ id: SAUVEGARDE, value: indice }] as never }));
    expect(banc.getState().pendingCascade?.participants.map((e) => e.kind)).toContain('sauvegarde');
    expect(aveugle()).toBe(false);
    jouer(banc);
    expect(aveugle()).toBe(frappe);
  });

  it('un Projectile critique attend les fenêtres du Critique, puis son cœur frappe une fois (LDB 63 l.30)', () => {
    const { banc, lu, aveugle } = projectileACoeur(ennemi('blesse', 18, 10, { wounds: blessuresDeBase(90) }), true);
    expect(banc.getState().pendingCascade?.participants.map((e) => e.kind)).toContain('localisationDuCoup');
    expect(aveugle()).toBe(false);
    jouer(banc);
    expect(aveugle()).toBe(true);
    expect(lu('blesse').conditions.find((c) => c.id === 'aveugle')?.value).toBe(1);
  });
});

describe('Vortex aléatoires : qui y entre est touché (VDM 45 l.256 ; VDM 57 l.64)', () => {
  /** Un vortex de `sort` centré en (18,10), de (16,8) à (20,12). */
  function pose(sort: string, drDOption: number, ...autres: Combatant[]) {
    const c = ouvrirLeCombat(...autres);
    lancer(c.banc, sort, drDOption);
    jouer(c.banc);
    expect(c.vortex()[0].vortex?.centre).toMatchObject({ x: 18, y: 10 });
    const marcher = (id: string, ...cases: [number, number][]) => {
      const path = cases.map(([x, y]) => ({ x, y }));
      const depart = c.lu(id).pos!;
      c.lu(id).pos = path[path.length - 1];
      applyZoneCrossings(c.banc.getState, c.banc.setState, c.lu(id), depart, path);
    };
    return { ...c, marcher };
  }

  it('à pied, une fois par déplacement du vortex, puis de nouveau au suivant', () => {
    const { banc, lu, marcher } = pose(CENDRE, 0, ennemi('marcheur', 18, 15, { wounds: blessuresDeBase(60) }), ennemi('loin', 2, 22));
    marcher('marcheur', [18, 14], [18, 13]);
    expect(perdu(lu('marcheur'))).toBe(0);
    marcher('marcheur', [18, 12], [18, 13], [18, 14]);
    expect(perdu(lu('marcheur'))).toBe(6);
    marcher('marcheur', [18, 13], [18, 12]);
    expect(perdu(lu('marcheur'))).toBe(6);
    auRound(banc, 2);
    passer(banc);
    avanceEtapeCascade(banc.getState, des({ direction: 5 }));
    expect(perdu(lu('marcheur'))).toBe(12);
    marcher('marcheur', [18, 13], [18, 12]);
    expect(perdu(lu('marcheur'))).toBe(12);
  });

  it('le geste de déplacement du joueur touche, et le journal garde la touche', () => {
    const { banc, lu } = pose(CENDRE, 0, { ...heros('marcheur', 18, 15), wounds: blessuresDeBase(60) } as Combatant, ennemi('loin', 2, 22));
    const { getState: jeu } = banc;
    banc.setState({ battle: { ...jeu().battle!, turn: 1, acted: false, movementUsed: 0 } });
    jeu().cliquerLaCaseDuCombat({ x: 18, y: 12 }, { confirm: true });
    expect(lu('marcheur').pos).toMatchObject({ x: 18, y: 12 });
    expect(perdu(lu('marcheur'))).toBe(6);
    expect(jeu().battle!.log.some((e) => e.entree.sorte === 'fait' && e.entree.fait.cible === 'marcheur')).toBe(true);
  });

  it('celui que le vortex a balayé en se déplaçant n’est pas touché de nouveau en y marchant', () => {
    const { lu, marcher } = pose(CENDRE, 0, ennemi('balaye', 18, 11, { wounds: blessuresDeBase(60) }), ennemi('loin', 2, 22));
    expect(perdu(lu('balaye'))).toBe(6);
    marcher('balaye', [18, 12], [18, 13], [18, 12]);
    expect(perdu(lu('balaye'))).toBe(6);
  });

  it('poussé dedans, il est touché (LDB 47 l.477)', () => {
    const { banc, lu } = pose(CENDRE, 0, ennemi('pousse', 18, 14, { wounds: blessuresDeBase(60) }), ennemi('loin', 2, 22));
    crochetDePoussee(banc.getState, banc.setState).onPoussee({ op: 'push', direction: 'N' } as never, 6, lu('pousse'), {} as never);
    expect(lu('pousse').pos).toMatchObject({ x: 18, y: 11 });
    expect(perdu(lu('pousse'))).toBe(6);
  });

  it('à la Course, il est touché (LDB 15 l.41)', () => {
    const { banc, lu } = pose(CENDRE, 0, { ...heros('coureur', 18, 17), wounds: blessuresDeBase(60) } as Combatant, ennemi('loin', 2, 22));
    const { getState: jeu } = banc;
    banc.setState({ battle: { ...jeu().battle!, turn: 1, acted: false, movementUsed: 0 } });
    jeu().ouvrirLaCourse({ x: 18, y: 12 });
    expect(avanceEtapeCascade(jeu, () => 5)).toBe('course');
    expect(lu('coureur').pos).toMatchObject({ x: 18, y: 12 });
    expect(perdu(lu('coureur'))).toBe(6);
  });

  it('au recul d’une arme Perturbante, il est touché (LDB 62 l.270-272)', () => {
    const { banc, lu } = pose(CENDRE, 0, ennemi('recule', 18, 14, { wounds: blessuresDeBase(60) }), heros('frappeur', 18, 15), ennemi('loin', 2, 22));
    const recul = reculPerturbant(banc.getState(), lu('frappeur'), lu('recule'), 6, banc.getState().catalogue);
    poserLeRecul(banc.getState, banc.setState, lu('recule'), recul!, 'repousse');
    expect(lu('recule').pos).toMatchObject({ x: 18, y: 11 });
    expect(perdu(lu('recule'))).toBe(6);
  });

  it.each([[12, false], [10, true]])('jusqu’à la rangée %i, le Soleil violet le tue : %s (VDM 57 l.66)', (y, meurt) => {
    const { banc, lu, marcher } = pose(CENDRE, 4, ennemi('marcheur', 18, 15, { wounds: blessuresDeBase(60) }), ennemi('loin', 2, 22));
    marcher('marcheur', ...[14, 13, 12, 11, 10].filter((r) => r >= y).map((r): [number, number] => [18, r]));
    jouer(banc);
    expect([perdu(lu('marcheur')) >= 6, lu('marcheur').dead ?? false]).toEqual([true, meurt]);
  });

  it.each([['à pied', false], ['poussé', true]])('déjà touché par le nuage, il entre au centre %s : le Soleil violet le tue sans que le nuage le retouche (VDM 57 l.66)', (_nom, pousse) => {
    const { banc, lu, marcher } = pose(CENDRE, 4, ennemi('bord', 18, 12, { wounds: blessuresDeBase(60) }), ennemi('loin', 2, 22));
    expect([perdu(lu('bord')), lu('bord').dead ?? false]).toEqual([6, false]);
    if (pousse) crochetDePoussee(banc.getState, banc.setState).onPoussee({ op: 'push', direction: 'N' } as never, 4, lu('bord'), {} as never);
    else marcher('bord', [18, 11], [18, 10]);
    const tests = jouer(banc).filter((e) => e.kind === 'testDeclenche');
    expect([tests.length, perdu(lu('bord')), lu('bord').dead ?? false]).toEqual([1, 6, true]);
  });

  it('un survivant du Soleil violet y repasse sans nouveau Test avant le prochain déplacement', () => {
    const { banc, marcher } = pose(CENDRE, 4, ennemi('marcheur', 18, 15, { wounds: blessuresDeBase(60) }), ennemi('loin', 2, 22));
    marcher('marcheur', [18, 11], [18, 10]);
    expect(jouer(banc, (e) => (e.kind === 'testDeclenche' ? 1 : undefined)).filter((e) => e.kind === 'testDeclenche')).toHaveLength(1);
    marcher('marcheur', [18, 11], [18, 10]);
    expect(jouer(banc).filter((e) => e.kind === 'testDeclenche')).toHaveLength(0);
  });

  it('le petit qu’un grand écarte dedans est touché (LDB 85 l.373-374)', () => {
    const { banc, lu } = pose(CENDRE, 0, ennemi('petit', 18, 13), ennemi('grand', 18, 13, { size: 'grande' } as never));
    poserLesBlessures(lu('petit'), blessuresDeBase(60));
    const mursAutour = [15, 16, 17, 18, 19, 20, 21].flatMap((x) => [{ x, y: 13 }, { x, y: 14 }, { x, y: 15 }]).filter((p) => !(p.x === 18 && p.y === 13));
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants, ...mursAutour.map((p, i) => ennemi(`g${i}`, p.x, p.y))] } });
    expect(displaceSmaller(banc.getState, banc.setState, lu('grand'))).toBe(true);
    expect(lu('petit').pos!.y).toBeLessThan(13);
    expect(perdu(lu('petit'))).toBe(6);
  });

  it('sur une scène sans cases, qui le traverse sans s’y arrêter est touché, un grand corps par son bord, et le cœur de même (LDB 15 l.12 ; VDM 57 l.66)', () => {
    const endurant = { wounds: blessuresDeBase(90) };
    const { banc, lu, vortex } = ouvrirLeCombat(ennemi('homme', 12, 22, endurant), ennemi('geant', 6, 22, { ...endurant, size: 'monstrueuse' } as never), ennemi('central', 2, 22, endurant));
    banc.setState({ scene: { ...banc.getState().scene!, deplacement: 'libre' } });
    lancer(banc, CENDRE, 4);
    jouer(banc);
    const { centre } = vortex()[0].vortex!;
    expect(centre.x).toBeCloseTo(10 + 2 + rayonDuCorps({}, 2) / 2 + 5);
    /** Longe le vortex d'ouest en est à `ecart` unités de son centre, sans point d'arrêt dedans. */
    const longer = (id: string, ecart: number) => applyZoneCrossings(banc.getState, banc.setState, lu(id), lu(id).pos!, [-5, 5].map((dx) => ({ x: centre.x + dx, y: centre.y + ecart })));
    // Le nuage a 2 unités de rayon ; un corps monstrueux dépasse celui d'un homme de 0,92 unité.
    for (const id of ['homme', 'geant']) longer(id, 2.95);
    expect([perdu(lu('homme')), perdu(lu('geant'))]).toEqual([0, 0]);
    for (const id of ['homme', 'geant']) longer(id, 2.9);
    expect([perdu(lu('homme')), perdu(lu('geant'))]).toEqual([0, 6]);
    longer('homme', 1.9);
    longer('central', 0);
    jouer(banc);
    expect([perdu(lu('homme')), lu('homme').dead ?? false, lu('central').dead ?? false]).toEqual([6, false, true]);
  });

  it('la Tornade projette hors d’elle ou dans elle sans retoucher ce qu’elle vient de balayer (VDM 45 l.256)', () => {
    const { lu } = pose(TORNADE, 0, ennemi('balaye', 18, 10, { wounds: blessuresDeBase(90) }), ennemi('loin', 2, 22));
    expect(perdu(lu('balaye'))).toBe(17);
  });
});

describe('Vortex aléatoires : une grande créature se touche par toute son empreinte (VDM 10 l.79 ; LDB 47 l.28)', () => {
  const grand = (x: number, y: number) => ennemi('grand', x, y, { size: 'monstrueuse', wounds: blessuresDeBase(90) } as never);

  it('le vortex la balaie par un bord, son ancre hors du chemin, et la frappe une fois', () => {
    const { banc, lu } = ouvrirLeCombat(grand(15, 5), ennemi('loin', 2, 22));
    lancer(banc, CENDRE);
    jouer(banc);
    expect(perdu(lu('grand'))).toBe(6);
  });

  it('elle étouffe au Round quand un bord est dans le nuage (VDM 57 l.64)', () => {
    const { banc, lu } = ouvrirLeCombat(grand(17, 5), ennemi('loin', 2, 22));
    lancer(banc, CENDRE);
    jouer(banc);
    const avant = perdu(lu('grand'));
    runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} } as never);
    expect(perdu(lu('grand'))).toBeGreaterThan(avant);
  });

  it('Que soufflent les Quatre Vents ! : le groupe d’un voisin la couvre par un bord (LDB 47 l.28)', () => {
    const { banc, lu } = ouvrirLeCombat(grand(9, 1), ennemi('n', 10, 5));
    lancer(banc, VENTS, 0, 'groupes');
    draineEtapes(banc.getState, 60, des(), (e) => (e.kind === 'cibleRepartie' ? 'n' : undefined));
    expect(lu('grand').conditions.map((c) => c.id)).toContain('a-terre');
  });
});

describe('Tempête de magma : un vortex resté sur place ne produit rien (VDM 63 l.291)', () => {
  it('le Tableau à 5, aucun petit vortex, 4 DR à l’option', () => {
    const { banc, vortex } = ouvrirLeCombat(ennemi('loin', 2, 22));
    lancer(banc, MAGMA, 4);
    expect(jouer(banc, des({ test: 95, direction: 5 })).filter((e) => e.kind === 'vortexDirection')).toHaveLength(1);
    expect(vortex()).toHaveLength(1);
  });
});

describe('Globe doré de Gehenna : impacté comme par Contact doré (VDM 33 l.74, l.155)', () => {
  const effetsDe = (id: string) => findSpellById(id)!.effects as unknown as { etapes: { kind: string }[] };

  it('les deux Sorts écrivent les mêmes clauses', () => {
    const [clauses, zone] = effetsDe(GLOBE).etapes;
    const jouees = (flow: unknown) => JSON.parse(JSON.stringify(flow), (_cle, v) => (Array.isArray(v) ? v.filter((o) => o?.op !== 'narrative') : v));
    expect(JSON.stringify(jouees(clauses)).split(GLOBE).join('contact-dore')).toBe(JSON.stringify(jouees(effetsDe('contact-dore').etapes[0])));
    expect(zone).toMatchObject({ kind: 'effet' });
  });

  /** La cible `statufie` balayée par le Globe, son Test au dé `test`. */
  function sousLeGlobe(test: number, champs: Partial<Combatant> = {}) {
    const c = ouvrirLeCombat(ennemi('statufie', 15, 10, champs), ennemi('loin', 2, 22));
    lancer(c.banc, GLOBE);
    jouer(c.banc, (e) => (e.kind === 'testDeclenche' ? test : des()(e)));
    return { ...c, etats: () => c.lu('statufie').conditions.map((e) => e.id).sort() };
  }

  it('statue : ni vue ni ouïe, ni souffle, ni Action ni Mouvement, Round après Round', () => {
    const { banc, lu, etats } = sousLeGlobe(95);
    expect(etats()).toEqual(['assourdi', 'aveugle']);
    expect(effectiveChar(lu('statufie'), 'endurance', banc.getState().catalogue)).toBe(100);
    expect(lu('statufie').activeEffects?.some((e) => e.noBreath)).toBe(true);
    expect([!!lu('statufie').loseNextAction, !!lu('statufie').loseNextMovement]).toEqual([true, true]);
    lu('statufie').loseNextAction = lu('statufie').loseNextMovement = undefined;
    fireRoundStartTriggers(banc.getState, banc.setState, () => {}, 1);
    expect([!!lu('statufie').loseNextAction, !!lu('statufie').loseNextMovement]).toEqual([true, true]);
  });

  it('la statue dure les minutes de Contact doré, au-delà du Globe dissipé (VDM 33 l.72, l.155)', () => {
    const { banc, lu, vortex } = sousLeGlobe(95);
    const durees = (lu('statufie').activeEffects ?? []).map((e) => e.duration);
    expect(vortex()[0].duration).toEqual({ scale: 'rounds', left: 4 });
    expect(new Set(durees.map((d) => JSON.stringify(d))).size).toBe(1);
    const minutes = durees[0].scale === 'clock' ? durees[0].until - banc.getState().gameTime : 0;
    expect([minutes >= 40, minutes <= 400, minutes % 40]).toEqual([true, true, 0]); // Force Mentale 40 × 1d10
    for (let i = 0; i < 4; i++) { auRound(banc, 2 + i); banc.setState({ battle: { ...banc.getState().battle!, zones: decayZones(vortex(), 0).zones } }); }
    expect(vortex()).toHaveLength(0);
    expect(lu('statufie').activeEffects?.some((e) => e.noBreath)).toBe(true);
  });

  it('Test réussi : rien', () => {
    const { lu, etats } = sousLeGlobe(1);
    expect([etats(), lu('statufie').activeEffects ?? [], lu('statufie').loseNextAction]).toEqual([[], [], undefined]);
  });

  it.each(['fabrique', 'mort-vivant', 'demoniaque'])('%s : pas une créature vivante, aucun effet (VDM 33 l.74 ; VDM 39 l.7)', (trait) => {
    const { lu, etats } = sousLeGlobe(95, { traits: [{ id: trait }] as never });
    expect([etats(), lu('statufie').activeEffects ?? []]).toEqual([[], []]);
  });
});
