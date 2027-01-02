/**
 * L'altitude d'un appareil et de son équipage au combat : portée, contact, aires, bord, scène et voyage.
 * LDB 85 l.437 ; LDB 13 l.114 ; LDB 15 l.12 ; #7421
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { nomDe } from '../engine/nom';
import type { ResolvedQuality } from '../engine/qualities/dispatch';
import { poserLEtat } from '../engine/poseDesEtats';
import type { SpellData } from '../data';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ShipPoste, Weapon } from '../engine/types';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { faitsDe } from '../engine/faits';
import { redigerLEntree } from '../hote/journal';
import { vehicleCombatant } from '../engine/vehicle';
import { lesDesA } from './battleRng.testkit';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { runCombatHooks } from './combatHooks';
import { wardedAgainst } from './combat/hitModifiers';
import { areaTargets } from './combatArea';
import { apportDeLaFoule } from './fouleDuDomaine';
import { armeALaBandeDuTir } from '../engine/toucheResolue';
import { reglesIgnorees } from '../engine/combatFeatures/dispatch';
import { donnerUnTourNeuf, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { applyEffects } from './effets/effets';
import { applyCast } from './combat/resolutionDuSort';
import { runEnemyAI } from './combat/tourDeLIA';
import { attackPlan } from './combat/resolution';
import { castTargetBlock } from './combat/incantation';
import { placedZoneValidAt } from './combat/poseDuSort';
import { overcastTargetCandidates } from './combat/ciblesDeSurincantation';
import { castWardLine } from './combat/contexteDuSort';
import { finalizeBattle } from './combat/victoire';
import { inFiringBand } from './combat/oups';
import { previewAttack } from './combat/apercu';
import { cibleDEcartDeTaille } from './effetsDeManoeuvre';
import { ciblesDeManoeuvre, resolveManeuver } from './combatManeuvers';
import { exposeAuxVents } from './combatOrParty';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { faitDuGainDeCorruption } from './corruptionFlow';
import { zonesQuiDurentEnVue } from './effetsDeLAppel';
import { souffleDuType } from '../engine/creatureAttacks';
import { fixtureText } from '../i18n/fixtureText';
import { moveEnv } from './monde/combatGeometry';
import { corpsInterposes, lineOfSightCover, losClear } from './monde/lineOfSight';
import { computeLightField } from './monde/vision';
import { freeTilesNear } from './summonFlow';
import { combattantEnVue } from './visionDuGroupe';
import { entreesDeLaVue, perceivedTiles } from './visionState';
import { voileDuLieu } from './meteoDuLieu';
import { applyZoneCrossings, displaceSmaller } from './combatPlacement';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { jouerLaFile, subirLesCritiques } from './critiqueDeNavire.testkit';
import { humanizeRefus } from './codex/refus';
import type { CampaignVessel } from './etat';
import { buildScene } from './mapSpec';
import { chooseEnemyAction } from './monde/ai';
import type { EnemyTurnInput } from './monde/ai/contrat';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { distanceDeContact } from './monde/footprint';
import type { Scene, SceneEntity } from './monde/scene';
import { poserLAltitude } from './monde/shipPostes';
import { canMount, nearestFreeFoot } from './mount';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { monterLesVagues } from './shipCrew';
import { stationsAPrendre } from './stationABord';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { batteryBlock } from './apercusDuCiblage';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const BLESSE: SpellData['effects'] = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }] } };
const AIRE = { kind: 'area', span: 'diameter', metres: 12 } as SpellData['target'];
const BOULE = sortDeTest('boule', { range: { kind: 'distance', value: 60, unite: 'm' }, target: AIRE, effects: BLESSE });
const TOUCHER = sortDeTest('toucher', { range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, effects: BLESSE });
const TRAIT = sortDeTest('trait', { missile: true, damage: 12, range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'count', n: 1 }, effects: { kind: 'sequence', etapes: [] } });
const CHAINE = sortDeTest('chaine', {
  missile: TRAIT.missile, damage: TRAIT.damage, range: TRAIT.range, target: TRAIT.target, effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'chain', when: { kind: 'always' }, maxBounces: 3, hopM: 8 }] } } as never,
});
const BRULURE = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }] } };
const NUAGE = sortDeTest('nuage', {
  range: BOULE.range, target: AIRE, duration: { kind: 'rounds', value: 3 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', onCross: BRULURE, perRound: BRULURE }] } } as never,
});
poserLesSorts(BOULE, TOUCHER, TRAIT, CHAINE, NUAGE);

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const HUMAIN = { type: 'statblock' as const, label: 'Aérostier', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 40 } };
const corps = (id: string, x: number, y: number, plus: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y }, ...plus }) as SceneEntity;
const ballon = (altitude?: number, type = 'ballon-de-guerre'): SceneEntity =>
  ({ id: 'ballon', kind: 'personnage', vehicule: { id: type }, label: 'Ballon', pos: { x: 5, y: 5 }, facing: 'E', equipage: personnagesDeScene('p', 'q'), ...(altitude === undefined ? {} : { altitude }) }) as SceneEntity;
const AU_PONT = { station: { id: 'pont' } } as Partial<SceneEntity>;
/** Le combat du groupe contre un appareil `type` à `altitude`, `p` à sa station, `q` de l'équipage sans station déclarée, `s` au sol à côté. */
function lancer(altitude?: number, camp?: 'groupe', membre: object = {}, avantLeCombat = () => {}, type?: string): Combatant {
  const entites = [ballon(altitude, type), corps('p', 5, 5, AU_PONT), corps('q', 6, 6), corps('s', 7, 5)];
  banc.setState({ party: [heroDuDuel()] });
  const scene = buildScene({
    id: 's', label: 'S', size: [60, 16], terrain: 'herbe', heroStart: { x: 12, y: 8 }, entities: [...entites, corps('adversaire', 50, 12)],
    encounters: [{ id: 'e', members: [...entites.map((e) => ({ entityId: { id: e.id }, ...(camp ? { camp } : {}), ...(e.id === 'ballon' ? membre : {}) })), { entityId: { id: 'adversaire' } }] }],
  } as never, cat());
  g().lancerLaScene(scene);
  avantLeCombat();
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
  return lu(g().party[0].id);
}
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const tous = () => g().battle!.combatants;
const altitudes = (...ids: string[]) => ids.map((id) => lu(id).altitude);
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const aCote = (c: Combatant): Combatant => { c.pos = { x: 7, y: 5 }; return c; };
const ARC: Weapon = { ...MELEE, label: 'Arc', type: 'distance', range: 20 } as Weapon;

describe('l’altitude, de l’entité de scène au combattant', () => {
  it('tout l’équipage est à celle de l’appareil, station tenue ou non ; les autres au sol', () => {
    const hero = lancer(90);
    expect(altitudes('ballon', 'p', 'q', 's', hero.id)).toEqual([90, 90, 90, undefined, undefined]);
    expect(lu('p').pos?.h, 'jamais versée dans la hauteur du sol').toBeUndefined();
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(altitudes('ballon', 'p', 'q')).toEqual([undefined, undefined, undefined]);
  });

  it('le schéma l’admet d’un personnage, refuse une altitude négative', () => {
    expect(parserSousCatalogue(sceneEntitySchema, ballon(90), cat()).success).toBe(true);
    expect(parserSousCatalogue(sceneEntitySchema, ballon(-1), cat()).success).toBe(false);
  });

  it('la sauvegarde la garde', () => {
    lancer(90);
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect(relu.getState().battle!.combatants.filter((c) => c.altitude === 90).map((c) => c.id).sort()).toEqual(['ballon', 'p', 'q']);
  });
});

describe('la portée d’une cible en vol', () => {
  // 25 cases × 2 m = 50 m, Portée 20 m : Extrême au sol.
  const tir = (altitude?: number, tireurEnVol?: number) => {
    const hero = lancer(altitude);
    hero.pos = { x: 31, y: 5 };
    hero.weapons = [{ ...ARC, uid: 'arc' }];
    if (tireurEnVol) hero.altitude = tireurEnVol;
    return { bande: inFiringBand(() => undefined, g().scene, hero, lu('p'), hero.weapons[0], cat()), apercu: previewAttack(banc.getState, hero, lu('p'), undefined, { weaponUid: 'arc' }).inRange };
  };
  it('Extrême devient hors de portée du sol, l’aperçu comme la bande ; ordinaire d’un tireur en vol', () => {
    expect([tir(), tir(90), tir(90, 90), tir(90, 300)]).toEqual([
      { bande: true, apercu: true }, { bande: false, apercu: false }, { bande: true, apercu: true }, { bande: true, apercu: true },
    ]);
  });

  it('l’IA ne tire pas du sol à portée Extrême sur une cible en vol', () => {
    const hero = lancer(90);
    const tireur = { ...lu('s'), camp: 'ennemis', weapons: [ARC], pos: { x: 31, y: 5 } } as Combatant;
    const decision = (altitude?: number) => chooseEnemyAction({ enemy: tireur, heroes: [{ ...hero, pos: { x: 6, y: 5 }, altitude }], scene: g().scene!, env: { blocked: new Set() }, movement: 0, manoeuvresSurSoiOffertes: [], spells: [], catalogue: cat() } as EnemyTurnInput).kind;
    expect(decision(), 'témoin').toBe('tir');
    expect(decision(90)).not.toBe('tir');
  });

  it('le Tir de zone lit la bande montée : Longue devient Extrême, l’Indice s’ôte des Dégâts (AA 49 l.17)', () => {
    const ajout = (altitude?: number) => {
      const hero = lancer(altitude);
      const weapon = { ...ARC, qualities: [{ id: 'tir-de-zone', value: 2 }] } as Weapon;
      const tir = { distanceTiles: 15, rangeM: 20, metresPerTile: 2, ignorees: reglesIgnorees(hero, weapon, cat()), tireur: hero, cible: lu('p') };
      return armeALaBandeDuTir(weapon, tir, cat()).degatsDeBande;
    };
    expect([ajout(), ajout(90)]).toEqual([undefined, -2]);
  });

  it('la bordée prend le même cran', () => {
    const hero = lancer(90);
    const poste: ShipPoste = { side: 'tribord', item: { uid: 'canon', label: 'Canon', kind: 'distance', range: 20, qualities: [], enc: 0, equipped: true }, crewIds: [hero.id] };
    const navire = combattantDeTest({ ...lu('ballon'), id: 'navire', camp: 'groupe', creatureId: 'cogue', altitude: undefined, crewIds: [hero.id], postes: [poste], pos: { x: 31, y: 5 } });
    tous().push(navire);
    banc.setState({ battle: { ...g().battle! }, facing: { ...g().facing, navire: 'S' } });
    expect(batteryBlock(banc.getState, navire, lu('ballon'))).toMatchObject({ reason: 'range' });
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(batteryBlock(banc.getState, navire, lu('ballon'))).toHaveProperty('postes');
  });
});

describe('le contact entre deux altitudes', () => {
  it('aucun du sol à l’appareil ni à son bord, ordinaire entre occupants', () => {
    const hero = aCote(lancer(90));
    const d = (a: Combatant, b: Combatant) => distanceDeContact(g().scene, a, b, cat());
    expect([d(hero, lu('ballon')), d(lu('ballon'), hero), d(lu('p'), lu('s')), d(lu('p'), lu('q')) <= 1]).toEqual([Infinity, Infinity, Infinity, true]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(d(hero, lu('ballon'))).toBe(1);
  });

  it('la frappe et la Charge du sol se refusent, « en vol »', () => {
    const hero = aCote(lancer(90));
    hero.weapons = [{ ...MELEE, uid: 'epee' }];
    aLui(hero.id);
    const refus = { motif: 'enVol', qui: 'Ballon' };
    expect(attackPlan(banc.getState, hero, lu('p'))).toMatchObject({ kind: 'bloque', reason: refus });
    expect(attackPlan(banc.getState, hero, lu('ballon'))).toMatchObject({ kind: 'bloque', reason: refus });
    hero.pos = { x: 10, y: 5 };
    expect(attackPlan(banc.getState, hero, lu('p')), 'à portée de Charge').toMatchObject({ kind: 'bloque', reason: refus });
    cliquerSurLeCombattant(banc.getState, 'q', { confirm: true });
    expect(attaqueEnCours(g())).toBeNull();
    expect(humanizeRefus({ motif: 'enVol', qui: nomDe(lu('ballon')) }, cat())).toContain('en vol');
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(attackPlan(banc.getState, hero, lu('p')).kind, 'posé').toBe('charge');
  });

  it('ni attaque gratuite de Taille, ni monte, ni prise de station depuis le sol', () => {
    lancer(90, 'groupe');
    const s = lu('s');
    const geant = { ...lu('adversaire'), id: 'geant', size: 'monstrueuse', pos: { x: 6, y: 5 } } as Combatant;
    const monture = { ...s, id: 'cheval', size: 'grande', pos: { x: 8, y: 5 }, altitude: 90, traits: [{ id: 'dresse-monture' }] } as Combatant;
    const gratuite = () => cibleDEcartDeTaille(g().scene, g().battle!, geant, 1, 'p', cat())?.id;
    const stations = () => stationsAPrendre(g().battle!, g().scene, s, cat()).map((x) => x.vehicule.id);
    expect([gratuite(), stations(), canMount(g().scene, s, monture)]).toEqual([undefined, [], false]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect([gratuite(), stations(), canMount(g().scene, s, { ...monture, altitude: undefined })]).toEqual(['p', ['ballon'], true]);
  });

  it('l’IA de mêlée ne frappe ni ne poursuit dans le vide', () => {
    const hero = lancer(90);
    const ennemi = { ...lu('s'), camp: 'ennemis', weapons: [MELEE], pos: { x: 7, y: 5 } } as Combatant;
    const cible = (altitude?: number) => ({ ...hero, pos: { x: 6, y: 5 }, altitude }) as Combatant;
    const decision = (altitude?: number) => chooseEnemyAction({ enemy: ennemi, heroes: [cible(altitude)], scene: g().scene!, env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [], catalogue: cat() } as EnemyTurnInput).kind;
    expect(decision(), 'témoin').toBe('melee');
    expect(decision(90)).toBe('fin');
  });
});

describe('les aires et l’altitude', () => {
  const touches = (hit: object) => areaTargets(g().scene, tous(), 2)({ def: {}, caps: { explosion: 'radius' }, indice: 4 } as unknown as ResolvedQuality)(hit as never, cat()).map((c) => c.id).sort();
  it('posée sur un corps en vol, elle prend le bord ; posée au sol, elle l’épargne', () => {
    lancer(90);
    expect(touches({ primaryTarget: lu('p') })).toEqual(['ballon', 'q']);
    expect(touches({ center: { x: 6, y: 5 } })).toEqual(['s']);
    expect(touches({ primaryTarget: lu('s') })).toEqual([]);
  });

  it('un souffle de scène, au sol, épargne le bord', () => {
    const hero = aCote(lancer(90));
    const avant = [lu('p'), lu('s')].map((c) => c.conditions.length);
    applyEffects(banc.getState, banc.setState, [{ type: 'zoneBlast', center: { x: 6, y: 5 }, radius: 4, ops: [{ op: 'condition', id: { id: 'assourdi' } }] } as never]);
    expect([lu('p'), lu('s')].map((c) => c.conditions.length)).toEqual([avant[0], avant[1] + 1]);
    expect(hero.altitude).toBeUndefined();
  });

  it('un Souffle ne vise pas à une autre altitude, même désigné', () => {
    lancer(90);
    const souffle = entreeDe('maneuvers', 'souffle', cat())!;
    const def = { ...souffle, ciblage: 'zone', range: { plus: 40 }, blast: { plus: 4 } } as never;
    const vises = () => ciblesDeManoeuvre(g().scene, g().battle!, voileDuLieu(g(), lu(g().party[0].id)), g().possessions, { ...lu(g().party[0].id), pos: { x: 8, y: 5 } }, def, lu('p'), cat());
    expect([vises().center?.id, vises().affected.map((c) => c.id)]).toEqual(['s', ['s']]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(vises().center?.id).toBe('p');
  });
});

describe('le bord d’un appareil', () => {
  it('le quitter en vol se refuse avec sa raison ; posé, on descend', () => {
    lancer(90, 'groupe');
    aLui('p');
    g().mettrePiedATerre();
    expect(g().refus?.raison).toMatchObject({ motif: 'enVol', qui: 'Ballon' });
    expect([lu('p').station, lu('p').altitude, lu('ballon').crewIds, g().battle!.movementUsed]).toEqual(['pont', 90, ['p', 'q'], 0]);
    poserLAltitude(tous(), lu('ballon'), 0);
    g().mettrePiedATerre();
    expect([lu('p').station, lu('ballon').crewIds]).toEqual([undefined, ['q']]);
  });

  it('y monter donne son altitude ; en être jeté rend au sol', () => {
    lancer(90, 'groupe');
    Object.assign(lu('s'), { altitude: 90, traits: [{ id: 'vol', value: 10 }] });
    aLui('s');
    g().prendreLaStation('ballon', 'pont');
    poserLAltitude(tous(), lu('ballon'), 60);
    expect(altitudes('ballon', 'p', 'q', 's')).toEqual([60, 60, 60, 60]);
    lu('s').camp = 'groupe';
    applyEffects(banc.getState, banc.setState, [{ type: 'fall', target: 'heros', heroId: 's', metres: 2, to: { x: 10, y: 10 } }]);
    expect(altitudes('p', 's')).toEqual([60, undefined]);
  });
});

describe('la vague qui monte à bord', () => {
  it('prend l’altitude de l’appareil', () => {
    lancer(90);
    Object.assign(lu('ballon'), { crewIds: ['p'], reserveDAbordage: { ref: 'humain', vague: 1, restant: 1 } });
    poserLEtat(lu('p'), 'inconscient', 1, cat(), { auteur: null });
    monterLesVagues(g(), g().battle!, g().scene!);
    const montes = lu('ballon').crewIds!.filter((id) => id !== 'p');
    expect([montes.length, ...altitudes(...montes)]).toEqual([1, 90]);
  });
});

describe('l’appareil du groupe, entre voyage et bataille', () => {
  it('il entre à l’altitude du vol, et la lui rend', () => {
    const vessel: CampaignVessel = { uid: 'aero', vehicleId: 'ballon-de-guerre', jauges: {} };
    const vehicle = vehicleCombatant(entreeDe('vehicles', vessel.vehicleId, cat())!, vessel.uid, 'aerien')!;
    lierLaCoqueDeCampagne(vehicle, vessel);
    const air = { windForce: 'calme', windDir: 'arriere', altitude: 300, minutesDeMarche: 0 };
    lancer(90, 'groupe', { navireDeCampagne: true }, () => banc.setState({ vessel, travelPlan: { vehicle, air } } as never));
    expect(altitudes('ballon', 'p', 'q', 's')).toEqual([300, 300, 300, undefined]);
    poserLAltitude(tous(), lu('ballon'), 40);
    finalizeBattle(banc.getState, banc.setState);
    expect(g().travelPlan?.air).toEqual({ ...air, altitude: 40 });
    expect(g().party[0].altitude).toBeUndefined();
  });
});

describe('un Critique en vol fait perdre de l’altitude (DPG 29 l.21 ; EER 014 l.103)', () => {
  const critiquer = (n = 1, altitude = 12) => subirLesCritiques(banc, { coqueId: 'ballon', file: Array.from({ length: n }, () => ({ id: 'ballon' })) }, { altitude });
  const pertes = () => faitsDe(g().battle!.log.map((l) => l.entree)).flatMap((f) => (f.genre === 'jauge' && f.jauge === 'altitude' ? [[f.valeur, f.total]] : []));

  beforeEach(() => mettreLeMJ(banc));

  it('l’appareil et tout son équipage descendent du dé tombé ; le journal le dit', () => {
    lancer(90);
    critiquer();
    expect(altitudes('ballon', 'p', 'q', 's')).toEqual([78, 78, 78, undefined]);
    expect(pertes()).toEqual([[-12, 78]]);
  });

  it('le dé est 2d10, un par Critique ; écrasé, l’appareil n’en demande plus', () => {
    lancer(90);
    ouvrirLesCritiques(banc.getState, banc.setState, { coqueId: 'ballon', file: [{ id: 'moteur' }, { id: 'moteur' }, { id: 'moteur' }] });
    expect(g().pendingCascade!.participants[g().pendingCascade!.cursor]).toMatchObject({ kind: 'altitudePerdue', actorId: 'ballon', de: { spec: { n: 2, sides: 10 } } });
    expect(draineCascade(banc.getState, 60, (e) => (e.kind === 'altitudePerdue' ? 20 : undefined)).filter((k) => k === 'altitudePerdue')).toHaveLength(2);
    expect(altitudes('ballon', 'p')).toEqual([undefined, undefined]);
    expect(pertes()).toEqual([[-20, 70], [-70, 0]]);
  });

  it('le plafond abaissé ramène l’appareil qui le dépasse', () => {
    lancer(6000);
    critiquer();
    expect(altitudes('ballon', 'p')).toEqual([4500, 4500]);
  });

  it('le quatrième Critique du ballon le pose, sans dé', () => {
    lancer(1000);
    critiquer(3, 10);
    expect(altitudes('ballon')).toEqual([970]);
    ouvrirLesCritiques(banc.getState, banc.setState, { coqueId: 'ballon', file: [{ id: 'ballon' }] });
    expect(g().pendingCascade).toBeNull();
    expect(altitudes('ballon', 'p', 'q')).toEqual([undefined, undefined, undefined]);
  });

  it('au sol, ni dé ni fait', () => {
    lancer();
    ouvrirLesCritiques(banc.getState, banc.setState, { coqueId: 'ballon', file: [{ id: 'ballon' }] });
    expect(g().pendingCascade).toBeNull();
    expect([lu('ballon').critEntriesSuffered, pertes()]).toEqual([['ballon-aerien'], []]);
  });
});

describe('les Sorts et l’altitude (LDB 85 l.437 ; LDB 47 l.28)', () => {
  const lanceur = (sort: { id: string }, altitude: number | undefined, x = 9): Combatant => {
    const hero = lancer(altitude);
    hero.pos = { x, y: 5 };
    hero.characteristics.intelligence = 60;
    hero.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }];
    hero.spells = [sort.id];
    return hero;
  };
  const du = (sort: { id: string }) => entreeDe('spells', sort.id, cat())!;
  const JET: CastResult = { cast: true, roll: 42, target: 90, sl: drFixe(4), isCritical: false, isFumble: false, niRequired: 0 };
  const blesses = () => tous().filter((c) => c.wounds.current < c.wounds.max).map((c) => c.id).sort();

  it.each([['au sol à côté de l’appareil', { x: 8, y: 5 }, ['s']], ['sur l’appareil', { x: 5, y: 5 }, ['ballon', 'p', 'q']]] as const)('une Boule de feu posée %s ne prend que cette altitude', (_, centre, touches) => {
    const hero = lanceur(BOULE, 90, 20);
    aLui(hero.id);
    g().incanterLeSort(hero.id, BOULE.id);
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 7, idDeLIncantation(g()));
    g().jetRegler('cascade', 'carte', 'zone', idDeLIncantation(g()));
    expect(incantationEnCours(g())?.zone?.placing).toBe(true);
    g().cliquerLaCaseDuCombat(centre);
    draineCascade(banc.getState);
    expect(incantationEnCours(g())).toBeNull();
    expect(blesses()).toEqual(touches);
  });

  it('un Sort de contact ne monte ni ne descend, et le dit ; posé, il touche ; à distance, il porte', () => {
    const hero = lanceur(TOUCHER, 90, 6);
    const refus = (c: Combatant, cible: string, sort = TOUCHER) => castTargetBlock(banc.getState, c, du(sort), lu(cible));
    expect(refus(hero, 'p')).toEqual({ reason: 'range', refus: { motif: 'enVol', qui: nomDe(lu('p')) } });
    expect(refus(lu('p'), hero.id)).toEqual({ reason: 'range', refus: { motif: 'enVol', qui: nomDe(lu('p')) } });
    expect(refus(hero, 'p', TRAIT)).toBeNull();
    const enPlus = () => overcastTargetCandidates(g().scene, tous(), hero, 's', du(TOUCHER), 0, undefined, cat()).map((c) => c.id).sort();
    expect(enPlus()).toEqual([]);
    aLui(hero.id);
    g().incanterLeSort(hero.id, TOUCHER.id);
    cliquerSurLeCombattant(banc.getState, 'p', { confirm: true });
    expect(g().refus?.raison).toMatchObject({ motif: 'enVol' });
    expect(incantationEnCours(g())).toBeNull();
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(refus(hero, 'p')).toBeNull();
    expect(enPlus()).toEqual(['ballon', 'p', 'q']);
  });

  it.each([['en vol, il reste à bord', 90, ['ballon', 'q']], ['posé, il descend au plus proche', undefined, ['ballon', 's', 'q']]] as const)('le rebond d’une chaîne : %s', (_, altitude, suite) => {
    const hero = lanceur(CHAINE, altitude);
    lu('q').pos = { x: 5, y: 8 };
    applyCast(banc.getState, banc.setState, PASSE, hero, [lu('p')], du(CHAINE), evaluateMissile(hero, lu('p'), du(CHAINE), JET, undefined, 0, cat()), true);
    draineCascade(banc.getState);
    expect(g().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'etapeDuSort' && e.etape.etape === 'rebond' ? [e.etape.cible.id] : []))).toEqual(suite);
  });

  it.each([['de flanc', { x: 5, y: 9 }, 'coque'], ['de face', { x: 9, y: 5 }, 'ballon'], ['de dos', { x: 1, y: 5 }, 'ballon']] as const)('un Projectile magique %s : le dé d’incantation inversé au côté du lanceur, au journal et au Critique (EER 014 l.49-58)', (_, pos, lieu) => {
    const hero = lanceur(TRAIT, 90);
    hero.pos = pos;
    poserLesBlessures(lu('ballon'), { ...lu('ballon').wounds, current: 0 });
    applyCast(banc.getState, banc.setState, PASSE, hero, [lu('ballon')], du(TRAIT), evaluateMissile(hero, lu('ballon'), du(TRAIT), { ...JET, roll: 17 }, undefined, 0, cat()), true);
    const genres = jouerLaFile(banc.getState, { altitude: 5 });
    expect(genres).not.toContain('localisationDeNavire');
    const entrees = g().battle!.log.map((l) => l.entree);
    expect(critiquesDeNavireDe(entrees).map((c) => c.localisation)).toEqual([lieu]);
    expect(entrees.flatMap((e) => (e.sorte === 'coup' && 'chiffres' in e ? [e.chiffres.emplacement] : []))).toEqual([{ id: lieu }]);
    expect(entrees.filter((e) => e.sorte === 'coup').map((e) => redigerLEntree(e)).join('\n')).toMatch(new RegExp(`\\(${lieu}\\)`, 'i'));
    expect(altitudes('ballon', 'p')).toEqual([85, 85]);
  });
});

/** Fait de `c` un sorcier qui ne connaît que `sort`, sûr de son Incantation. */
function sorcier(c: Combatant, sort: { id: string }): Combatant {
  c.characteristics.intelligence = 70;
  c.characteristics['force-mentale'] = 70;
  c.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }];
  c.spells = [sort.id];
  return c;
}
/** Les Blessures que `geste` ôte à chacun de `ids`. */
function pertesDe(ids: string[], geste: () => void): number[] {
  const avant = ids.map((id) => lu(id).wounds.current);
  geste();
  return ids.map((id, i) => avant[i] - lu(id).wounds.current);
}

describe('l’IA d’un sorcier au sol, face à un groupe en vol et un groupe au sol', () => {
  /** Le tour de l'adversaire, qui ne connaît que `sort`, posté en `x` ; un complice au sol sous le bord. */
  const tour = (sort: { id: string }, altitude: number | undefined, x: number): Combatant => {
    const hero = lancer(altitude, 'groupe');
    const mage = sorcier(lu('adversaire'), sort);
    Object.assign(mage, { pos: { x, y: 8 }, weapons: [], movement: 0 });
    tous().push({ ...structuredClone(mage), id: 'complice', spells: [], pos: { x: 6, y: 5 } });
    hero.pos = { x: 40, y: 15 };
    lu('s').pos = { x: 41, y: 15 };
    aLui('adversaire');
    return mage;
  };
  /** Mène l'incantation déclarée à son terme, chaque d100 à 7. */
  const jouer = () => lesDesA(1, 7, () => { do draineCascade(banc.getState); while (banc.reprendreLesEnAttente()); });
  const cible = () => {
    runEnemyAI(banc.getState, banc.setState, 'adversaire');
    return g().actorAoe?.cases ?? [];
  };

  it('compte sous la zone les seuls corps de son altitude : le complice au sol ne la retient pas du bord en vol', () => {
    tour(BOULE, 90, 12);
    const prises = cible();
    expect(prises.some((p) => p.x === 6 && p.y === 5), 'le bord est visé').toBe(true);
    expect(pertesDe(['p', 'q', 'complice', 's'], jouer)).toEqual([3, 3, 0, 0]);
  });

  it('posé, le même bord ne se compte plus sans le complice', () => {
    tour(BOULE, undefined, 12);
    tous().push(...[1, 2, 3].map((i) => ({ ...structuredClone(lu('complice')), id: `complice-${i}`, pos: { x: 5 + i, y: 6 } })));
    expect(cible().some((p) => p.x === 6 && p.y === 5)).toBe(false);
  });

  it('un Sort de Contact ne vise pas un corps en vol, vise le même posé', () => {
    const vise = (altitude?: number) => {
      tour(TOUCHER, altitude, 7);
      lu('adversaire').pos = { x: 7, y: 6 };
      lu('s').pos = { x: 8, y: 6 };
      runEnemyAI(banc.getState, banc.setState, 'adversaire');
      while (!incantationEnCours(g()) && banc.reprendreLesEnAttente());
      const visee = incantationEnCours(g())?.targetId;
      jouer();
      return visee;
    };
    expect([vise(90), vise()]).toEqual(['s', 'ballon']);
  });
});

describe('une zone qui dure garde l’altitude de sa pose', () => {
  /** Le nuage posé par le héros au point `pt`, l'appareil à 90 pieds. */
  const poser = (pt: { x: number; y: number }): void => {
    const hero = sorcier(lancer(90), NUAGE);
    hero.pos = { x: 14, y: 5 };
    aLui(hero.id);
    g().incanterLeSort(hero.id, NUAGE.id);
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 7, idDeLIncantation(g()));
    g().jetRegler('cascade', 'carte', 'zone', idDeLIncantation(g()));
    g().cliquerLaCaseDuCombat(pt);
    expect(g().battle!.zones).toHaveLength(1);
  };
  const finDuRound = () => runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: g().battle!, sink: () => {} });
  const traverser = (id: string) => () => applyZoneCrossings(banc.getState, banc.setState, lu(id), lu(id).pos!, [{ x: 20, y: 5 }, { x: 7, y: 6 }]);

  it('posée au sol sous l’appareil, elle épargne le bord, à la traversée comme en fin de Round', () => {
    poser({ x: 7, y: 5 });
    expect(g().battle!.zones![0].altitude).toBeUndefined();
    expect(pertesDe(['ballon', 'p', 'q', 's'], finDuRound)).toEqual([0, 0, 0, 3]);
    expect([pertesDe(['q'], traverser('q')), pertesDe(['s'], traverser('s'))]).toEqual([[0], [3]]);
  });

  it('posée sur l’appareil, elle prend le bord et épargne le sol ; l’appareil descendu, elle ne le suit pas', () => {
    poser({ x: 5, y: 5 });
    expect(g().battle!.zones![0].altitude).toBe(90);
    expect(pertesDe(['p', 'q', 's'], finDuRound)).toEqual([3, 3, 0]);
    expect([pertesDe(['q'], traverser('q')), pertesDe(['s'], traverser('s'))]).toEqual([[3], [0]]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(pertesDe(['p', 'q', 's'], finDuRound)).toEqual([0, 0, 0]);
  });
});

describe('une aura vaut à l’altitude de son porteur', () => {
  it('contre les Sorts et contre les tirs, le porteur au sol ne couvre que le sol, le porteur en vol que son bord', () => {
    const hero = lancer(90, 'groupe');
    hero.pos = { x: 30, y: 5 };
    const couverts = (porteur: string) => {
      for (const c of tous()) c.activeEffects = [];
      lu(porteur).activeEffects = [{ label: 'Aura', bonus: 0, duration: { scale: 'rounds', left: 5 }, castWard: { radiusM: 8, mod: -20 }, arrowWard: { radiusM: 8 } }] as Combatant['activeEffects'];
      return ['p', 'q', 's'].map((id) => [!!castWardLine(g(), lu(id), TRAIT), wardedAgainst(tous(), hero, lu(id), { ...ARC, organicProjectile: true }, g().scene, cat())]);
    };
    const [oui, non] = [[true, true], [false, false]];
    expect(couverts('s')).toEqual([non, non, oui]);
    expect(couverts('q')).toEqual([oui, oui, non]);
  });
});

describe('sous l’appareil en vol, le sol est libre (LDB 85 l.437)', () => {
  const env = (c: Combatant, libre?: 'libre') => moveEnv(libre ? { ...g().scene!, deplacement: libre } : g().scene, g().battle!, c, cat());

  it('un marcheur passe et s’arrête sous lui ; posé, l’appareil lui barre ses cases', () => {
    const marcher = (altitude?: number) => {
      const hero = lancer(altitude, 'groupe');
      lu('s').pos = { x: 40, y: 12 };
      hero.pos = { x: 5, y: 8 };
      aLui(hero.id);
      g().cliquerLaCase({ x: 5, y: 5 }, undefined, { confirm: true });
      draineCascade(banc.getState);
      return lu(hero.id).pos;
    };
    expect(marcher(90)).toMatchObject({ x: 5, y: 5 });
    expect(marcher()).toMatchObject({ x: 5, y: 8 });
  });

  it('le corps en vol ne se dégage ni ne se compte ; ceux de son bord se gênent encore', () => {
    const hero = lancer(90, 'groupe', {}, undefined, 'gyrocoptere'); // une place : `q` n'est pas logé
    lu('q').size = 'petite';
    const lus = () => [env(hero).blocked.has('5,5'), env(hero).noStop!.has('6,6'), env(hero, 'libre').corps!.length, env(hero, 'libre').corpsTraverses!.length];
    expect(lus()).toEqual([false, false, 2, 0]);
    expect(env(lu('q')).blocked.has('5,5')).toBe(true);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(lus()).toEqual([true, true, 4, 1]);
  });

  it('un grand corps qui arrive dessous ne pousse personne du bord', () => {
    lancer(90, undefined, {}, undefined, 'gyrocoptere');
    const geant = { ...lu('s'), id: 'geant', size: 'grande', pos: { x: 6, y: 6 } } as Combatant;
    tous().push(geant);
    lu('s').pos = { x: 40, y: 12 };
    expect([displaceSmaller(banc.getState, banc.setState, geant), lu('q').pos]).toEqual([false, expect.objectContaining({ x: 6, y: 6 })]);
    lu('q').altitude = undefined;
    expect(displaceSmaller(banc.getState, banc.setState, geant)).toBe(true);
  });

  it('l’invoqué et le cavalier démonté prennent une place sous lui', () => {
    const hero = lancer(90, 'groupe');
    const place = () => freeTilesNear(g().scene!, g().battle!, { x: 5, y: 4 }, 8, {}, cat()).filter((p) => p.y === 5 && (p.x === 5 || p.x === 6)).length;
    const bete = { ...lu('s'), id: 'bete', pos: { x: 7, y: 6 } } as Combatant;
    lu('s').pos = { x: 40, y: 12 };
    const pied = () => nearestFreeFoot(g().battle!, g().scene!, bete, hero);
    expect([place(), pied()]).toEqual([2, { x: 6, y: 5 }]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect([place(), pied()]).toEqual([0, { x: 7, y: 5 }]);
  });
});

describe('la fumée a l’altitude de sa pose (LDB 85 l.437 ; maison #7421)', () => {
  /** Une fumée à `fumee` pieds de x = 9 à x = 11, un corps à `de` pieds en x = `x`, l'autre à `a` pieds en x = 14. */
  const vue = (libre: boolean, fumee: number, de: number, a: number, x = 6) => {
    const scene = { ...g().scene!, ...(libre ? { deplacement: 'libre' as const } : {}) };
    const tiles = libre ? [{ x: 10, y: 5, forme: { kind: 'disque' as const, rayon: 1.5 } }] : [9, 10, 11].map((c) => ({ x: c, y: 5 }));
    const voile = voileDuLieu({ ...g(), battle: { ...g().battle!, zones: [{ label: fixtureText('Fumée'), tiles, duration: { scale: 'rounds', left: 3 }, blocksLoS: true, ...(fumee ? { altitude: fumee } : {}) }] } }, null);
    const [oeil, vise] = [{ x, y: 5, altitude: de }, { x: 14, y: 5, altitude: a }];
    return [losClear(scene, oeil, vise, voile, cat()), losClear(scene, vise, oeil, voile, cat())];
  };
  const [passe, coupe] = [[true, true], [false, false]];

  it.each([['sur une grille', false], ['au déplacement libre', true]] as const)('%s : entre deux corps à son altitude elle coupe la vue ; entre deux altitudes, seulement si celui de la sienne s’y tient', (_, libre) => {
    lancer(90);
    expect([vue(libre, 0, 0, 0), vue(libre, 90, 90, 90)], 'à son altitude').toEqual([coupe, coupe]);
    expect([vue(libre, 0, 0, 90), vue(libre, 0, 90, 0), vue(libre, 90, 90, 0), vue(libre, 90, 0, 0), vue(libre, 0, 90, 90)], 'entre les deux').toEqual([passe, passe, passe, passe, passe]);
    expect([vue(libre, 0, 0, 90, 10), vue(libre, 90, 90, 0, 10)], 'celui de son altitude s’y tient').toEqual([coupe, coupe]);
    expect([vue(libre, 0, 90, 0, 10), vue(libre, 90, 0, 90, 10)], 'l’autre la survole ou passe dessous').toEqual([passe, passe]);
  });

  /** Le combat, une fumée posée de x = 8 à x = 10 à `fumee` pieds, un soldat du sol en x = 14 face au ballon. */
  const enfumer = (fumee?: number) => {
    const hero = lancer(90);
    hero.pos = { x: 14, y: 5 };
    hero.weapons = [{ ...ARC, uid: 'arc' }];
    lu('s').pos = { x: 5, y: 9 };
    const tiles = [8, 9, 10].flatMap((x) => Array.from({ length: 16 }, (_, y) => ({ x, y })));
    banc.setState({ battle: { ...g().battle!, zones: [{ label: fixtureText('Fumée'), tiles, duration: { scale: 'rounds', left: 3 }, blocksLoS: true, rendu: { id: 'souffle-de-fumee' }, ...(fumee ? { altitude: fumee } : {}) }] } });
    return hero;
  };

  it('le tir, le Sort et la vue passent au-dessus ; vers qui est au sol derrière elle, non', () => {
    const hero = enfumer();
    const bloques = (de: Combatant, a: Combatant) => [previewAttack(banc.getState, de, a, undefined, { weaponUid: 'arc' }).blocked === 'ligneDeVue', castTargetBlock(banc.getState, de, entreeDe('spells', TRAIT.id, cat())!, a)?.reason === 'los'];
    expect([bloques(hero, lu('p')), bloques(hero, lu('s'))]).toEqual([[false, false], [true, true]]);
    lu('p').weapons = [{ ...ARC, uid: 'arc' }];
    expect(bloques(lu('p'), hero), 'du bord vers le sol').toEqual([false, false]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(bloques(hero, lu('p')), 'posé').toEqual([true, true]);
  });

  it('l’aperçu d’une zone vise comme sa pose : un sort le corps en vol qui tient la case, une pièce le sol dessous', () => {
    const hero = enfumer();
    const valide = (source: 'incantation' | 'siege', a: Combatant) => placedZoneValidAt(banc.getState, { source, casterId: hero.id, rangeTiles: null, aVue: true }, { x: a.pos!.x, y: a.pos!.y });
    expect([valide('incantation', lu('p')), valide('siege', lu('p')), valide('incantation', lu('s'))]).toEqual([true, false, false]);
  });

  it('le groupe et l’IA voient le bord par-dessus elle, pas le sol derrière', () => {
    const hero = enfumer();
    const enVue = () => [combattantEnVue(g(), lu('p')), combattantEnVue(g(), lu('s'))];
    expect(enVue()).toEqual([true, false]);
    const percu = (altitude?: number) => perceivedTiles(g(), lu('s'), altitude).has(`${hero.pos!.x},${hero.pos!.y},0`);
    expect([percu(90), percu()]).toEqual([true, false]);
    poserLAltitude(tous(), lu('ballon'), 0);
    banc.setState({ battle: { ...g().battle! } });
    expect(enVue()).toEqual([false, false]);
  });

  it('la lumière du sol ne s’arrête qu’à une fumée du sol', () => {
    const eclairee = (fumee?: number) => {
      enfumer(fumee);
      const eclat = (scene: Scene) => computeLightField(scene, 0, [{ pos: { x: 12, y: 5 }, radiusTiles: 6 }], entreesDeLaVue(g(), cat()).voile.fumee, undefined, cat()).sourceLit!.has('7,5,0');
      const surLaGrille = eclat(g().scene!);
      g().battle!.zones![0].tiles = [{ x: 9, y: 5, forme: { kind: 'disque', rayon: 1.5 } }];
      return [surLaGrille, eclat({ ...g().scene!, deplacement: 'libre' })];
    };
    expect([eclairee(), eclairee(90)]).toEqual([[false, false], [true, true]]);
  });

  it('l’écran reçoit la zone à son altitude', () => {
    enfumer(90);
    expect(zonesQuiDurentEnVue(g()).map((z) => z.altitude)).toEqual([90]);
    enfumer();
    expect(zonesQuiDurentEnVue(g()).map((z) => z.altitude)).toEqual([0]);
  });

  it('un corps interposé ne couvre que s’il est à l’altitude des deux bouts', () => {
    const hero = lancer(90);
    const couvert = (tireur?: number, obstacle?: number, cible?: number) => lineOfSightCover(g().scene!, { x: 6, y: 3, altitude: tireur }, { x: 14, y: 3, altitude: cible }, corpsInterposes([{ ...hero, pos: { x: 10, y: 3 }, altitude: obstacle }]), { fumee: [] }, cat()).cover;
    expect([couvert(), couvert(90, 90, 90)]).toEqual(['imparfaite', 'imparfaite']);
    expect([couvert(undefined, 90), couvert(90), couvert(undefined, undefined, 90), couvert(undefined, 90, 90)]).toEqual(['none', 'none', 'none', 'none']);
  });

  it('celle d’un Souffle lancé en vol reste en l’air', () => {
    const hero = lancer(90);
    Object.assign(hero, { altitude: 90, pos: { x: 8, y: 5 } });
    const souffle = { ...souffleDuType(entreeDe('maneuvers', 'souffle', cat())!, 'fumee', undefined, cat()), roundsDeFumee: 2 };
    resolveManeuver(banc.getState, banc.setState, PASSE, hero, souffle, 0, null, 0, lu('q'));
    expect(g().battle!.zones!.map((z) => z.altitude)).toEqual([90]);
    expect(voileDuLieu(g(), null).fumee.every((t) => t.altitude === 90)).toBe(true);
  });
});

describe('ce qui se compte à une altitude', () => {
  it('le pilonnage d’une case ne trouve de cible qu’au sol', () => {
    const viser = () => {
      const hero = lancer(90);
      const refus = () => { banc.setState({ battle: { ...g().battle!, acted: false }, pendingSiegeAim: { gunnerId: hero.id, weaponUid: hero.weapons[0].uid!, radius: 3, rangeTiles: 60 } as never }); g().poserLePointDImpact({ x: 5, y: 5 }); };
      aLui(hero.id);
      return refus;
    };
    viser()();
    expect(attaqueEnCours(g())?.targetId).toBe('s');
    const pilonner = viser();
    lu('s').pos = { x: 40, y: 12 };
    pilonner();
    expect([attaqueEnCours(g()), g().refus?.raison]).toEqual([null, expect.objectContaining({ motif: 'siegeSansCible' })]);
  });

  it('le Feu ne compte que les flammes de son altitude (LDB 48 l.201)', () => {
    lancer(90);
    for (const id of ['q', 's']) poserLEtat(lu(id), 'en-flammes', id === 'q' ? 1 : 2, cat(), { auteur: null });
    lu('p').characteristics['force-mentale'] = lu('s').characteristics['force-mentale'] = 60;
    const bonus = (id: string) => apportDeLaFoule(g(), lu(id), 'feu', 'incantation', cat()).mod;
    expect([bonus('p'), bonus('s')]).toEqual([10, 20]);
  });

  it('un objet qui attire les Vents n’atteint que les lanceurs de son altitude (ADE II 21 l.179)', () => {
    lancer(90);
    poserLInventaire(lu('s'), [{ uid: 'autel', label: 'Bâton', kind: 'divers', qualities: [{ id: 'vents-tourbillonnants' }] }] as never);
    lu('s').pos = { x: 6, y: 5 };
    const expose = () => [exposeAuxVents(g(), lu('p'), cat()), exposeAuxVents(g(), lu('s'), cat())];
    expect(expose()).toEqual([false, true]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(expose()).toEqual([true, true]);
  });

  it('une zone sans Corruption au sol ne protège pas qui la survole (LDB 48 l.391)', () => {
    const { id } = Object.assign(lancer(90), { altitude: 90, pos: { x: 5, y: 5 } });
    banc.setState({ battle: { ...g().battle!, zones: [{ label: fixtureText('Protection'), tiles: [{ x: 5, y: 5 }], duration: { scale: 'rounds', left: 3 }, noCorruption: true }] } });
    const gain = () => faitDuGainDeCorruption(g(), lu(id), 2, cat())?.valeur;
    expect(gain()).toBe(2);
    delete lu(id).altitude;
    expect(gain()).toBe(0);
  });
});

describe('une scène qui met en vol un véhicule qui ne vole pas', () => {
  it.each(['cogue', 'diligence'])('« %s » : refusée, avec sa raison ; la même au sol passe', (id) => {
    const entite = (altitude?: number) => ({ ...ballon(altitude), vehicule: { id } });
    const lue = parserSousCatalogue(sceneEntitySchema, entite(90), cat());
    expect(lue.success).toBe(false);
    expect(lue.error?.issues.map((i) => i.message).join(' ')).toContain('seul un véhicule qui voyage par les airs commence en vol');
    expect(parserSousCatalogue(sceneEntitySchema, entite(), cat()).success).toBe(true);
  });
});
